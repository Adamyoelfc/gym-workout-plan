# Seguridad

## Controles implementados

- La clave opcional de ExerciseDB existe solo en el contenedor del servidor.
- La sesión usa una cookie `HttpOnly`, `SameSite=Strict` y `Secure` en producción; el JWT ya no vive en `localStorage`.
- Registro, login y GIFs tienen rate limits separados.
- Cada cambio de plan aplicado conserva una copia antes/después y se puede deshacer.
- Express oculta `X-Powered-By` y envía CSP, HSTS en producción, anti-frame, `nosniff`, política de referrer y Permissions Policy.
- PostgreSQL no publica ningún puerto en `docker-compose`.

## Antes de publicar

1. Genera secretos reales:

   ```bash
   openssl rand -hex 32
   openssl rand -base64 32
   ```

2. Usa una contraseña única para PostgreSQL y un `JWT_SECRET` distinto.
3. Activa HTTPS y configura `PUBLIC_URL=https://tu-dominio`.
4. Configura SMTP; sin él, los links de verificación solo aparecen en logs.
5. Restringe firewall a 80/443; no expongas PostgreSQL ni el puerto 8080 directamente a Internet.
6. Automatiza backups cifrados del volumen `db_data` y prueba su restauración.
7. Mantén Docker, Node y dependencias actualizados y revisa `plan_changes`.

## Límites conocidos

- No hay 2FA, passkeys, recuperación de contraseña terminada ni panel administrativo.
- Los rate limits viven en memoria del proceso; si replicas el servidor, usa un store compartido como Redis.
- La verificación de email reduce abuso, pero no sustituye CAPTCHA/Turnstile para un registro público.

Para una app personal, una opción todavía más segura es desactivar registro público tras crear tu cuenta o proteger el sitio completo con Cloudflare Access/Tailscale.
