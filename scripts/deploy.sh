#!/usr/bin/env bash
# Compila la imagen en este Mac y la publica en el VPS, que nunca compila nada.
#
#   ./scripts/deploy.sh             publica main
#   ./scripts/deploy.sh --check     comprueba requisitos y servidor sin cambiar nada
#   ./scripts/deploy.sh --rollback  vuelve a la imagen anterior (no toca la base de datos)
set -Eeuo pipefail

DEPLOY_HOST="${DEPLOY_HOST:-root@45.79.31.20}"
DEPLOY_PATH="${DEPLOY_PATH:-/root/docker/gym-ai-web}"
DEPLOY_URL="${DEPLOY_URL:-https://adamdev.me/gym-ai-web/}"
SSH_KEY="${SSH_KEY:-$HOME/.ssh/gym_deploy}"
KEEP_BACKUPS="${KEEP_BACKUPS:-10}"
MIN_FREE_MB="${MIN_FREE_MB:-1500}"
HEALTH_ATTEMPTS="${HEALTH_ATTEMPTS:-30}"
# Mismo nombre que `image:` en compose.production.yml.
IMAGE=gym-ai-web

step() { printf '\n==> %s\n' "$*"; }
die() { printf 'ERROR: %s\n' "$*" >&2; exit 1; }

MODE=deploy
case "${1:-}" in
  "") ;;
  --check) MODE=check ;;
  --rollback) MODE=rollback ;;
  *) die "Opción desconocida: $1 (usa --check o --rollback)" ;;
esac

[[ "$DEPLOY_PATH" =~ ^/[A-Za-z0-9._/-]+$ ]] || die "DEPLOY_PATH contiene caracteres no admitidos: $DEPLOY_PATH"
[[ "$KEEP_BACKUPS" =~ ^[1-9][0-9]*$ ]] || die "KEEP_BACKUPS debe ser un número mayor que 0"
[[ "$MIN_FREE_MB" =~ ^[0-9]+$ ]] || die "MIN_FREE_MB debe ser un número"

cd "$(dirname "${BASH_SOURCE[0]}")/.."

# --- Conexión ----------------------------------------------------------------
CONTROL_DIR="$(mktemp -d "/tmp/gym-deploy.XXXXXX")"
SSH=(ssh -S "$CONTROL_DIR/ssh")
cleanup() {
  "${SSH[@]}" -O exit "$DEPLOY_HOST" >/dev/null 2>&1 || true
  rm -rf "$CONTROL_DIR"
}
trap cleanup EXIT

connect() {
  step "Conectando con $DEPLOY_HOST"
  [[ -f "$SSH_KEY" ]] || die "No existe la clave $SSH_KEY"
  # BatchMode: sin contraseñas interactivas; si la clave no vale, falla al momento.
  ssh -i "$SSH_KEY" -o IdentitiesOnly=yes -o BatchMode=yes -o ConnectTimeout=15 \
    -o ServerAliveInterval=15 -M -S "$CONTROL_DIR/ssh" -o ControlPersist=600 -fNT "$DEPLOY_HOST" \
    || die "SSH falló. Si la clave no está autorizada, ejecuta: ssh-copy-id -i $SSH_KEY.pub $DEPLOY_HOST"
}

# Ejecuta en el servidor el script recibido por stdin, con las variables y
# funciones comunes. Dentro, los comandos que leen stdin necesitan </dev/null.
remote() {
  { cat <<REMOTE
set -Eeuo pipefail
APP_DIR='$DEPLOY_PATH'
BACKUP_DIR='$DEPLOY_PATH-backups'
IMAGE='$IMAGE'
VERSION='${VERSION:-}'
KEEP_BACKUPS='$KEEP_BACKUPS'
MIN_FREE_MB='$MIN_FREE_MB'
REMOTE
    cat <<'REMOTE'
cd "$APP_DIR"
compose() { docker compose -f docker-compose.yml -f compose.production.yml "$@" </dev/null; }
running_image() {
  local id
  id="$(compose ps -q app)"
  [ -z "$id" ] || docker inspect -f '{{.Image}}' "$id"
}
REMOTE
    cat
  } | "${SSH[@]}" "$DEPLOY_HOST" bash -s
}

# --- Comprobaciones ----------------------------------------------------------
check_git() {
  step "Comprobando Git"
  [[ "$(git symbolic-ref --quiet --short HEAD)" == main ]] || die "Solo se publica desde main"
  [[ -z "$(git status --porcelain)" ]] || die "Hay cambios sin commit"
  git fetch --quiet origin main
  [[ "$(git rev-parse HEAD)" == "$(git rev-parse FETCH_HEAD)" ]] || die "main no coincide con GitHub (haz push o pull)"
  git log -1 --format='%h %s'
}

check_docker() {
  step "Comprobando Docker"
  if ! docker info >/dev/null 2>&1; then
    [[ "$(uname)" == Darwin ]] || die "Docker no está en marcha"
    echo "Abriendo Docker Desktop"
    open -a Docker
    for _ in {1..60}; do
      docker info >/dev/null 2>&1 && break
      sleep 2
    done
    docker info >/dev/null 2>&1 || die "Docker Desktop no arrancó"
  fi
  docker buildx version
}

check_server() {
  step "Comprobando el servidor"
  remote <<'REMOTE'
[ -f .env ] || { echo "Falta $APP_DIR/.env" >&2; exit 1; }
free -m 2>/dev/null || true
free_mb="$(df -Pm "$APP_DIR" | awk 'NR==2 {print $4}')"
echo "Disco libre: ${free_mb} MB"
[ "$free_mb" -ge "$MIN_FREE_MB" ] || { echo "Hacen falta al menos ${MIN_FREE_MB} MB libres" >&2; exit 1; }
[ -n "$(compose ps -q db)" ] || { echo "La base de datos no está en marcha; no se puede hacer la copia" >&2; exit 1; }
compose ps
REMOTE
}

# --- Pasos -------------------------------------------------------------------
build_image() {
  step "Compilando $IMAGE:$VERSION para linux/amd64"
  local base_path
  base_path="$(sed -n 's/^ *VITE_BASE_PATH: *//p' compose.production.yml)"
  [[ -n "$base_path" ]] || die "No encuentro VITE_BASE_PATH en compose.production.yml"
  docker buildx build --platform linux/amd64 --provenance=false --load \
    --build-arg "VITE_BASE_PATH=$base_path" -t "$IMAGE:$VERSION" .
}

backup_db() {
  step "Copia de seguridad de la base de datos"
  remote <<'REMOTE'
umask 077
mkdir -p "$BACKUP_DIR"
file="$BACKUP_DIR/$VERSION.dump"
trap 'rm -f "$file.tmp"' EXIT
compose exec -T db sh -c 'pg_dump -Fc -U "$POSTGRES_USER" "$POSTGRES_DB"' > "$file.tmp"
# Un volcado cortado no se puede listar: así no se da por buena una copia rota.
docker compose -f docker-compose.yml -f compose.production.yml exec -T db pg_restore --list < "$file.tmp" >/dev/null
mv "$file.tmp" "$file"
ls -lh "$file"
ls -1t "$BACKUP_DIR"/*.dump | tail -n "+$((KEEP_BACKUPS + 1))" | while read -r old; do rm -f "$old"; done
REMOTE
}

send_image() {
  step "Enviando la imagen"
  docker save "$IMAGE:$VERSION" | gzip | "${SSH[@]}" "$DEPLOY_HOST" "docker load"
  # El servidor solo necesita la configuración de Compose, no el código.
  git archive --format=tar HEAD docker-compose.yml compose.production.yml scripts/prod-compose.sh server/db/init.sql \
    | "${SSH[@]}" "$DEPLOY_HOST" "tar -xf - -C '$DEPLOY_PATH'"
}

activate() {
  step "Activando $VERSION"
  remote <<'REMOTE'
old="$(running_image)"
# Provisional: solo pasa a `previous` cuando la versión nueva responde.
if [ -n "$old" ]; then docker tag "$old" "$IMAGE:rollback"; fi
docker tag "$IMAGE:$VERSION" "$IMAGE:latest"
compose up -d --no-build --remove-orphans
REMOTE
}

undo_activate() {
  remote <<'REMOTE'
docker tag "$IMAGE:rollback" "$IMAGE:latest"
compose up -d --no-build
docker image rm "$IMAGE:rollback" "$IMAGE:$VERSION" >/dev/null
REMOTE
}

swap_previous() {
  remote <<'REMOTE'
docker image inspect "$IMAGE:previous" >/dev/null 2>&1 || { echo "No hay imagen anterior" >&2; exit 1; }
old="$(running_image)"
docker tag "$IMAGE:previous" "$IMAGE:latest"
if [ -n "$old" ]; then docker tag "$old" "$IMAGE:previous"; fi
compose up -d --no-build
REMOTE
}

healthy() {
  step "Esperando a ${DEPLOY_URL%/}/api/health"
  local attempt
  for ((attempt = 1; attempt <= HEALTH_ATTEMPTS; attempt++)); do
    if curl --fail --silent --max-time 10 "${DEPLOY_URL%/}/api/health" 2>/dev/null | grep -q '"ok":true'; then
      echo "Responde correctamente"
      return 0
    fi
    sleep 2
  done
  return 1
}

show_logs() {
  remote <<'REMOTE' || true
compose ps
compose logs --tail=100 app
REMOTE
}

finish_images() {
  # Conserva la versión activa y la anterior; el resto solo ocupa disco.
  remote <<'REMOTE' || echo "Aviso: no se pudieron ordenar las imágenes del servidor" >&2
if docker image inspect "$IMAGE:rollback" >/dev/null 2>&1; then
  if [ "$(docker image inspect -f '{{.Id}}' "$IMAGE:rollback")" != "$(docker image inspect -f '{{.Id}}' "$IMAGE:latest")" ]; then
    docker tag "$IMAGE:rollback" "$IMAGE:previous"
  fi
  docker image rm "$IMAGE:rollback" >/dev/null
fi
keep=" $(docker image inspect -f '{{.Id}}' "$IMAGE:latest") $(docker image inspect -f '{{.Id}}' "$IMAGE:previous" 2>/dev/null || true) "
docker image ls --no-trunc --format '{{.Tag}} {{.ID}}' "$IMAGE" | while read -r tag id; do
  case "$keep" in *" $id "*) ;; *) docker image rm "$IMAGE:$tag" >/dev/null </dev/null ;; esac
done
REMOTE
  docker image ls --format '{{.Tag}}' "$IMAGE" | while read -r tag; do
    [[ "$tag" != deploy-* || "$tag" == "$VERSION" ]] || docker image rm "$IMAGE:$tag" >/dev/null 2>&1 || true
  done
}

tag_release() {
  step "Marcando la versión en Git"
  git tag -a "$VERSION" -m "Publicado en $DEPLOY_URL"
  git push --quiet origin "refs/tags/$VERSION" \
    || echo "Aviso: publicado, pero el tag no se subió. Ejecuta: git push origin $VERSION" >&2
}

# --- Ejecución ---------------------------------------------------------------
if [[ "$MODE" == rollback ]]; then
  connect
  step "Volviendo a la imagen anterior"
  swap_previous
  healthy || { show_logs; die "La imagen anterior tampoco responde"; }
  exit 0
fi

check_git
check_docker
connect
check_server
if [[ "$MODE" == check ]]; then
  step "Todo listo para publicar. No se ha cambiado nada."
  exit 0
fi

VERSION="deploy-$(date +%Y%m%d-%H%M%S)-$(git rev-parse --short HEAD)"
build_image
backup_db
send_image
if ! activate || ! healthy; then
  show_logs
  step "La versión nueva no funciona: volviendo a la anterior"
  undo_activate || die "No se pudo volver atrás. La copia de la base de datos está en $DEPLOY_PATH-backups/$VERSION.dump"
  healthy || die "La versión anterior tampoco responde. Revisa los logs de arriba"
  die "No se publicó $VERSION. Sigue activa la versión anterior"
fi
finish_images
tag_release
step "Publicado: $VERSION en $DEPLOY_URL"
