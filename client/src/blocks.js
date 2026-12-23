// Lógica de bloques: fechas, cierre de un bloque, resumen y creación del siguiente.
// Funciones puras (sin React) para poder probarlas con `npm test`.

import { DEFAULT_PLAN, ROUTINES } from "./planData.js";

export const GOALS = {
  mantenimiento: {
    label: "Mantenimiento",
    subtitle: "Peso estable y cargas subiendo.",
    pitch: "Comes cerca de tu gasto. Sirve para recuperar energía tras un déficit y volver a subir pesos.",
    calorieOffset: 0,
    note: "Punto de partida para mantener el peso. Si tu media semanal sube o baja más de un 0,25 % por semana durante 2–3 semanas, ajusta 100–150 kcal.",
    success: "Buen resultado = peso medio y cintura estables, con más carga o reps en los ejercicios base que al empezar el bloque.",
    phases: [
      { from: 1, to: 2, title: "Retomar cargas", rir: "RIR 2–3", detail: "Vuelve a los pesos de antes de la descarga. Sube solo si completas los rangos.", cardio: "30 min en tus días de cardio, a ritmo de poder hablar.", cardioMinutes: 30, steps: "7.000–8.000" },
      { from: 3, to: 5, title: "Progresar", rir: "RIR 1–2", detail: "Doble progresión en todos los básicos: primero reps, luego carga.", cardio: "30 min en tus días de cardio.", cardioMinutes: 30, steps: "7.000–8.000" },
      { from: 6, to: 7, title: "Apretar los básicos", rir: "RIR 1", detail: "Busca tus mejores series en los ejercicios base; los accesorios, igual.", cardio: "30 min en tus días de cardio.", cardioMinutes: 30, steps: "7.000–8.000" },
      { from: 8, to: 8, title: "Descarga y medición", rir: "RIR 3–4", detail: "50–60 % de las series. Revisa peso medio, medidas y cargas.", cardio: "30 min suaves en tus días de cardio.", cardioMinutes: 30, steps: "7.000–8.000", deload: true },
    ],
  },
  volumen: {
    label: "Volumen ligero",
    subtitle: "Ganar músculo y fuerza con poco superávit.",
    pitch: "Pequeño superávit y una serie más en cada ejercicio base. Es normal que suba algo la cintura.",
    calorieOffset: 250,
    note: "Superávit pequeño. Busca subir ≈0,25 % del peso por semana; si subes más del 0,5 % durante 2–3 semanas, quita 100–150 kcal.",
    success: "Buen resultado = cargas claramente más altas, peso subiendo despacio y la cintura casi igual.",
    phases: [
      { from: 1, to: 2, title: "Retomar cargas", rir: "RIR 2–3", detail: "Vuelve a los pesos de antes de la descarga y acostúmbrate a la serie extra.", cardio: "25 min en tus días de cardio, a ritmo de poder hablar.", cardioMinutes: 25, steps: "6.500–7.500" },
      { from: 3, to: 5, title: "Acumular", rir: "RIR 1–2", detail: "Completa todas las series. Primero reps, luego carga.", cardio: "25 min en tus días de cardio.", cardioMinutes: 25, steps: "6.500–7.500" },
      { from: 6, to: 7, title: "Apretar los básicos", rir: "RIR 1", detail: "Busca tus mejores series en los ejercicios base.", cardio: "25 min en tus días de cardio.", cardioMinutes: 25, steps: "6.500–7.500" },
      { from: 8, to: 8, title: "Descarga y medición", rir: "RIR 3–4", detail: "50–60 % de las series. Revisa peso medio, medidas y cargas.", cardio: "25 min suaves en tus días de cardio.", cardioMinutes: 25, steps: "6.500–7.500", deload: true },
    ],
  },
  definicion: {
    label: "Definición",
    subtitle: "Menos grasa abdominal, sin perder músculo ni fuerza.",
    pitch: "Déficit suave, 4 días de pesas, más cardio semana a semana y más trabajo de abdomen y costados.",
    calorieOffset: -350,
    note: "Déficit suave. Busca bajar ≈0,25–0,5 % del peso por semana; si caen la fuerza, el sueño o la energía, revisa primero la recuperación y el déficit.",
    success: "Buen resultado = cintura y abdomen bajo menores, con la fuerza mantenida o mejor, con o sin gran caída en la báscula.",
    phases: [
      { from: 1, to: 2, title: "Retomar cargas", rir: "RIR 2–3", detail: "Vuelve a los pesos de antes de la descarga. No busques récords todavía.", cardio: "2 sesiones de 35 min + 4 caminatas rápidas de 15 min = 130 min/semana.", cardioMinutes: 35, walkMinutes: 15, steps: "8.000–9.000" },
      { from: 3, to: 4, title: "Subir el cardio", rir: "RIR 1–2", detail: "Mismas series. En déficit, mantener la carga ya es un buen resultado.", cardio: "2 sesiones de 40 min + 4 caminatas rápidas de 20 min = 160 min/semana.", cardioMinutes: 40, walkMinutes: 20, steps: "8.000–10.000" },
      { from: 5, to: 7, title: "Máximo esfuerzo", rir: "RIR 1–2", detail: "Aquí se aprieta: última serie de los aislados a RIR 0–1 y todo el cardio. Los básicos, sin llegar al fallo.", cardio: "2 sesiones de 45 min + 4 caminatas rápidas de 30 min = 210 min/semana. Si bajan fuerza o sueño, vuelve a 160.", cardioMinutes: 45, walkMinutes: 30, steps: "9.000–10.000" },
      { from: 8, to: 8, title: "Descarga y medición", rir: "RIR 3–4", detail: "50–60 % de las series. Revisa cintura, peso medio y cargas.", cardio: "2 sesiones suaves de 35 min + 4 caminatas de 15 min.", cardioMinutes: 35, walkMinutes: 15, steps: "8.000–9.000", deload: true },
    ],
  },
};
export const DEFAULT_GOAL = "definicion";
export const planGoal = (plan) => plan.goal || (plan.source === "import" ? null : "definicion");

export const MEASURES = [
  { key: "weight", label: "Peso", hint: "En ayunas, 3–5 mañanas por semana", step: 0.5, start: { lb: 185, kg: 84 } },
  { key: "waist", label: "Cintura", hint: "A la altura del ombligo, sin apretar", unit: "cm", step: 0.5, start: 85 },
  { key: "lowerWaist", label: "Abdomen bajo", hint: "Unos 4 cm por debajo del ombligo, incluye los costados", unit: "cm", step: 0.5, start: 88 },
  { key: "chest", label: "Pecho", hint: "Por la línea de los pezones, al soltar el aire", unit: "cm", step: 0.5, start: 100 },
  { key: "hip", label: "Cadera", hint: "Por la parte más ancha", unit: "cm", step: 0.5, start: 100 },
  { key: "arm", label: "Brazo", hint: "Siempre el mismo brazo, contraído", unit: "cm", step: 0.5, start: 35 },
  { key: "thigh", label: "Muslo", hint: "Siempre la misma pierna, a media altura", unit: "cm", step: 0.5, start: 55 },
];

// --- Fechas ---------------------------------------------------------------
export function localDate(date = new Date()) { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`; }
export function addDays(date, amount) { const value = new Date(`${date}T12:00:00`); value.setDate(value.getDate() + amount); return localDate(value); }
export function mondayOf(date) { return addDays(date, -((new Date(`${date}T12:00:00`).getDay() + 6) % 7)); }
function daysBetween(from, to) { return Math.round((new Date(`${to}T12:00:00`) - new Date(`${from}T12:00:00`)) / 86_400_000); }

export function programWeek(plan, today) {
  const week = Math.floor(daysBetween(plan.startDate || today, today) / 7) + 1;
  return Math.min(plan.totalWeeks || 8, Math.max(1, week));
}
export function weekRange(plan, week) { return [addDays(plan.startDate, (week - 1) * 7), addDays(plan.startDate, week * 7)]; }
// Primer día que ya no pertenece al bloque.
export function blockEnd(plan) { return plan.endDate || addDays(plan.startDate, (plan.totalWeeks || 8) * 7); }
export function isFinished(plan, today) { return Boolean(plan.startDate) && today >= blockEnd(plan); }
export const planDays = (plan) => plan.days || plan.blocks?.[plan.activeBlock]?.days || [];

export function completedSessions(plan, log = {}, week) {
  const [from, weekEnd] = weekRange(plan, week);
  const to = plan.endDate && plan.endDate < weekEnd ? plan.endDate : weekEnd;
  // Sesiones de la semana 1 ya hechas con la rutina anterior.
  const done = new Set(week === 1 ? plan.doneBefore || [] : []);
  for (const day of planDays(plan)) {
    const hit = Object.entries(log).some(([date, entries]) => date >= from && date < to && day.exercises.some(({ id }) => (entries?.[id] || []).some((row) => row?.done)));
    if (hit) done.add(day.id);
  }
  return done;
}

export function isDeloadDate(date, plans) {
  return plans.some((plan) => plan?.startDate && date >= plan.startDate && date < blockEnd(plan)
    && (plan.phases || []).some((phase) => phase.deload && programWeek(plan, date) >= phase.from && programWeek(plan, date) <= phase.to));
}

// --- Historial --------------------------------------------------------------
export function isTimed(reps) { return /\d\s*s\b/.test(String(reps)); }
export function exerciseHistory(exercise, log = {}) {
  const timed = isTimed(exercise.reps);
  return Object.keys(log).sort().map((date) => {
    const rows = (log[date]?.[exercise.id] || []).filter((row) => row?.done);
    if (!rows.length) return null;
    const best = timed ? null : rows.map((row) => ({ w: Number(row.w) || 0, r: Number(row.r) || 0, e1rm: (Number(row.w) || 0) * (1 + (Number(row.r) || 0) / 30) })).sort((a, b) => b.e1rm - a.e1rm)[0];
    const top = Math.max(...rows.map((row) => Number(timed ? row.r : row.w) || 0));
    return { date, rows, top, best, variant: rows.find((row) => row.a)?.a };
  }).filter(Boolean);
}

// Cada variante (Smith, mancuernas, máquina) tiene sus propias cargas. Las filas sin `a` son de la principal.
export function sameVariant(row, exercise, search) { return (row.a || exercise.alternatives[0].search) === search; }
// Última sesión con esa variante. Prefiere una que no sea de descarga (sus pesos son más bajos a
// propósito) y, si el plan nuevo cambió los ids, busca el mismo movimiento por su `search`.
export function lastSession(log = {}, exercise, before, { search = exercise.alternatives[0].search, plans = [] } = {}) {
  const dates = Object.keys(log).filter((date) => date < before).sort().reverse();
  const pick = (rowsOf) => {
    const hits = dates.map((date) => ({ date, rows: rowsOf(log[date] || {}) })).filter(({ rows }) => rows?.some((row) => row?.done));
    return hits.find(({ date }) => !isDeloadDate(date, plans)) || hits[0] || null;
  };
  return pick((entries) => (entries[exercise.id] || []).map((row) => (row?.done && sameVariant(row, exercise, search) ? row : null)))
    || pick((entries) => Object.values(entries).find((rows) => Array.isArray(rows) && rows.some((row) => row?.done && row.a === search))?.map((row) => (row?.a === search ? row : null)));
}

// --- Cierre y archivo ---------------------------------------------------------
// Guarda lo mínimo para volver a dibujar el resumen aunque el plan cambie después.
export function archiveBlock(blocks = [], plan, nextStart) {
  if (!plan?.startDate) return blocks;
  const planned = blockEnd(plan);
  const entry = {
    startDate: plan.startDate,
    endDate: nextStart && nextStart < planned ? nextStart : planned,
    totalWeeks: plan.totalWeeks || 8,
    name: plan.name,
    goal: planGoal(plan),
    cardioDays: (plan.week || []).filter((item) => item.type === "cardio").length,
    phases: (plan.phases || []).map(({ from, to, deload }) => ({ from, to, ...(deload ? { deload } : {}) })),
    days: planDays(plan).map(({ id, title, exercises }) => ({
      id, title,
      exercises: exercises.map(({ id: exerciseId, sets, reps, main, tag, alternatives }) => ({ id: exerciseId, sets, reps, ...(main ? { main } : {}), ...(tag ? { tag } : {}), alternatives })),
    })),
  };
  return [...blocks.filter((item) => item.startDate !== plan.startDate), entry].sort((a, b) => a.startDate.localeCompare(b.startDate));
}
export function hasSets(plan, log = {}, until = blockEnd(plan)) {
  // Solo los ejercicios de este plan: el día del cambio puede tener series de la rutina anterior.
  const ids = planDays(plan).flatMap((day) => day.exercises.map(({ id }) => id));
  return Object.entries(log).some(([date, entries]) => date >= plan.startDate && date < until && ids.map((id) => entries?.[id]).some((rows) => Array.isArray(rows) && rows.some((row) => row?.done)));
}
// Al deshacer un cambio de bloque, el plan activo puede estar también en el archivo: no lo repetimos.
export function pastBlocks(progress, plan) { return (progress.blocks || []).filter((item) => item.startDate !== plan.startDate); }

// --- Resumen --------------------------------------------------------------------
export function measureSeries(checkins = {}, key, from = "", to = "9999") {
  return Object.keys(checkins).filter((date) => date >= from && date < to && Number(checkins[date]?.[key]) > 0).sort().map((date) => ({ date, value: Number(checkins[date][key]) }));
}
const mean = (items) => items.reduce((sum, item) => sum + item.value, 0) / items.length;

// Compara la primera y la última sesión normal con la MISMA variante (Smith y mancuernas no son comparables).
export function exerciseChange(exercise, block, log) {
  const history = exerciseHistory(exercise, log).filter((item) => item.date >= block.startDate && item.date < blockEnd(block));
  const normal = history.filter((item) => !isDeloadDate(item.date, [block]));
  const groups = {};
  for (const item of normal) (groups[item.variant || exercise.alternatives[0].search] ||= []).push(item);
  const main = Object.values(groups).sort((a, b) => b.length - a.length || b.at(-1).date.localeCompare(a.at(-1).date))[0];
  const variant = main?.[0].variant;
  const name = (exercise.alternatives.find((item) => item.search === variant) || exercise.alternatives[0]).name;
  if (!main || main.length < 2) return { exercise, name, sessions: history.length, change: null };
  const timed = isTimed(exercise.reps);
  const first = main[0]; const last = main.at(-1);
  // Sin carga (peso corporal) comparamos reps; con carga, el 1RM estimado de la mejor serie.
  const loaded = !timed && first.best.w > 0 && last.best.w > 0;
  const score = (item) => timed ? item.top : loaded ? item.best.e1rm : Math.max(...item.rows.map((row) => Number(row.r) || 0));
  const from = score(first); const to = score(last);
  return { exercise, name, sessions: history.length, first, last, timed, change: from > 0 ? ((to - from) / from) * 100 : null };
}

export function blockSummary(block, progress) {
  const log = progress.log || {};
  const days = planDays(block);
  const from = block.startDate; const to = blockEnd(block);
  const totalWeeks = block.totalWeeks || 8;
  const perWeek = Array.from({ length: totalWeeks }, (_, index) => completedSessions(block, log, index + 1).size);
  const exercises = days.flatMap((day) => day.exercises);
  const inside = Object.keys(log).filter((date) => date >= from && date < to);
  const sets = inside.reduce((sum, date) => sum + exercises.reduce((total, { id }) => total + (log[date]?.[id] || []).filter((row) => row?.done).length, 0), 0);
  const changes = exercises.map((exercise) => exerciseChange(exercise, block, log));
  const measures = MEASURES.map((measure) => {
    const series = measureSeries(progress.checkins, measure.key, from, to);
    if (series.length < 2) return { ...measure, count: series.length, value: series[0]?.value };
    if (measure.key !== "weight") return { ...measure, count: series.length, first: series[0].value, last: series.at(-1).value };
    // El peso oscila cada día: comparamos la media de la primera y la última semana registradas.
    const early = series.filter((item) => item.date < addDays(series[0].date, 7));
    const late = series.filter((item) => item.date > addDays(series.at(-1).date, -7));
    return daysBetween(series[0].date, series.at(-1).date) < 7
      ? { ...measure, count: series.length, value: mean(series) }
      : { ...measure, count: series.length, first: mean(early), last: mean(late), averaged: true };
  });
  return {
    from, to, totalWeeks, perWeek, sets,
    sessions: perWeek.reduce((a, b) => a + b, 0),
    planned: totalWeeks * days.length,
    fullWeeks: days.length ? perWeek.filter((count) => count === days.length).length : 0,
    cardio: Object.entries(progress.cardio || {}).filter(([date, minutes]) => date >= from && date < to && Number(minutes) > 0).length,
    main: changes.filter((item) => item.exercise.main),
    other: changes.filter((item) => !item.exercise.main),
    measures,
  };
}

// --- Siguiente bloque -------------------------------------------------------------
export function suggestedCalories(plan, goal) {
  const current = GOALS[planGoal(plan)]?.calorieOffset ?? 0;
  return Math.round((Number(plan.nutrition?.calorieTarget || 2200) - current + GOALS[goal].calorieOffset) / 50) * 50;
}
// En definición damos una serie más al abdomen; en volumen, a los ejercicios base.
const boosts = (exercise, goal) => goal === "volumen" ? exercise.main : goal === "definicion" && exercise.tag === "core";
const SIDE_PLANK = { id: "core-side-plank", sets: 2, reps: "20–40 s/lado", rest: 45, cue: "Cadera alta y cuerpo en línea; no gires el tronco", alternatives: [{ name: "Plancha lateral", search: "side plank" }], tag: "core" };
function setsForGoal(exercise, goal) {
  const { baseSets, ...rest } = exercise;
  // Si el bloque anterior añadió una serie y nadie la cambió a mano, partimos de la cifra original.
  const base = baseSets && Number(rest.sets) === baseSets + 1 ? baseSets : Number(rest.sets);
  return boosts(rest, goal) && base <= 3 ? { ...rest, sets: base + 1, baseSets: base } : { ...rest, sets: base };
}
// Conserva ejercicios e ids (así "Última vez" y el historial continúan) y cambia objetivo, fases y calorías.
// `routine: "nueva"` cambia los ejercicios por los de la otra rutina.
export const nextRoutine = (plan) => plan.routine === "B" ? "A" : "B";
export function buildNextBlock(plan, { goal, startDate, calories, version, routine = "misma" }) {
  const fresh = routine === "nueva" ? nextRoutine(plan) : null;
  const target = GOALS[goal];
  const { importedFrom: _importedFrom, sample: _sample, doneBefore: _doneBefore, previousStart: _previousStart, ...rest } = plan;
  const days = structuredClone(fresh ? ROUTINES[fresh] : planDays(plan)).map((day) => ({ ...day, exercises: day.exercises.filter(({ id }) => id !== SIDE_PLANK.id).map((exercise) => setsForGoal(exercise, goal)) }));
  if (goal === "definicion") {
    // La plancha lateral va al final de la última sesión que ya trabaja abdomen.
    const day = days.filter((item) => item.exercises.some((exercise) => exercise.tag === "core")).at(-1);
    if (day && !day.exercises.some((exercise) => /side plank/i.test(exercise.alternatives[0].search))) day.exercises.push(structuredClone(SIDE_PLANK));
  }
  return {
    ...rest,
    ...(plan.sample ? { sample: true } : {}),
    version,
    source: plan.source === "import" && !fresh ? "import" : "block",
    ...(fresh ? { routine: fresh, week: DEFAULT_PLAN.week, warmup: DEFAULT_PLAN.warmup } : {}),
    goal, startDate, totalWeeks: 8,
    name: target.label,
    subtitle: target.subtitle,
    phases: target.phases,
    blocks: { ...plan.blocks, [plan.activeBlock]: { ...plan.blocks[plan.activeBlock], label: `8 semanas · ${target.label}`, days } },
    nutrition: { ...plan.nutrition, calorieTarget: calories, note: target.note },
  };
}

// Adam pidió arrancar la rutina nueva el lunes 21 dic 2026 sin tener que pulsar nada. Se aplica una vez al
// plan de fábrica guardado; ni a planes de ejemplo, importados o ya creados como bloque.
export const AUTO_START = "2026-12-21";
export function autoNextBlock(plan, progress, today, version) {
  if (!plan?.blocks || plan.source || plan.sample || progress.skipAutoBlock || today < AUTO_START || plan.startDate >= AUTO_START) return null;
  const log = progress.log || {};
  // Las flechas de semana pudieron mover `startDate`: el bloque real empezó en la fecha de fábrica.
  const previous = { ...plan, startDate: DEFAULT_PLAN.startDate, totalWeeks: 8 };
  const ids = new Set(planDays(plan).flatMap((day) => day.exercises.map(({ id }) => id)));
  const late = Object.keys(log).filter((date) => date >= AUTO_START && Object.entries(log[date] || {}).some(([id, rows]) => ids.has(id) && (rows || []).some((row) => row?.done))).sort();
  const next = buildNextBlock(plan, { goal: DEFAULT_GOAL, startDate: AUTO_START, calories: suggestedCalories(plan, DEFAULT_GOAL), version, routine: "nueva" });
  // Lo entrenado desde el lunes con la rutina vieja sigue en el bloque viejo y cuenta como hecho en el nuevo.
  const done = planDays(plan).filter((day) => late.some((date) => day.exercises.some(({ id }) => (log[date][id] || []).some((row) => row?.done)))).map((day) => day.id);
  const [entry] = archiveBlock([], previous);
  entry.endDate = late.length ? addDays(late.at(-1), 1) : AUTO_START;
  return {
    plan: { ...next, previousStart: previous.startDate, ...(done.length ? { doneBefore: done } : {}) },
    progress: hasSets(entry, log) ? { ...progress, blocks: [...(progress.blocks || []).filter((item) => item.startDate !== entry.startDate), entry] } : progress,
  };
}
