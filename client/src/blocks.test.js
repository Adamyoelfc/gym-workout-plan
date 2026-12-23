import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_PLAN, EXERCISE_MEDIA } from "./planData.js";
import { archiveBlock, autoNextBlock, blockSummary, buildNextBlock, completedSessions, isFinished, lastSession, pastBlocks, planDays, programWeek, suggestedCalories } from "./blocks.js";

const set = (w, r, a) => ({ w, r, a, done: true });
const next = (plan, goal, startDate = "2026-12-28") => buildNextBlock(plan, { goal, startDate, calories: suggestedCalories(plan, goal), version: 3 });
const sets = (plan, id) => planDays(plan).flatMap((day) => day.exercises).find((item) => item.id === id)?.sets;

test("el bloque termina el lunes siguiente a la semana 8", () => {
  assert.equal(isFinished(DEFAULT_PLAN, "2026-12-20"), false);
  assert.equal(isFinished(DEFAULT_PLAN, "2026-12-21"), true);
});

test("la semana cambia en lunes aunque haya cambio de hora", () => {
  process.env.TZ = "America/New_York";
  const plan = { startDate: "2027-03-08", totalWeeks: 8 };
  assert.equal(programWeek(plan, "2027-03-14"), 1);
  assert.equal(programWeek(plan, "2027-03-15"), 2);
});

test("el resumen compara la misma variante e ignora la descarga", () => {
  const log = {
    "2026-10-26": { "d1-press": [set(135, 6, "smith bench press")] },
    "2026-11-02": { "d1-press": [set(50, 8, "dumbbell bench press")] },
    "2026-12-07": { "d1-press": [set(155, 6, "smith bench press")] },
    "2026-12-14": { "d1-press": [set(95, 6, "smith bench press")] },
  };
  const summary = blockSummary(DEFAULT_PLAN, { log });
  const press = summary.main.find((item) => item.exercise.id === "d1-press");
  assert.equal(press.first.best.w, 135);
  assert.equal(press.last.best.w, 155);
  assert.equal(Math.round(press.change), 15);
  assert.equal(summary.sessions, 4);
  assert.equal(summary.planned, 32);
  const last = (options) => lastSession(log, press.exercise, "2026-12-28", { plans: [DEFAULT_PLAN], ...options })?.date;
  assert.equal(last(), "2026-12-07");
  assert.equal(last({ search: "dumbbell bench press" }), "2026-11-02");
  assert.equal(last({ search: "lever chest press" }), undefined);
});

test("el peso se compara por medias semanales", () => {
  const checkins = { "2026-10-26": { weight: "186", waist: 92 }, "2026-10-28": { weight: "184" }, "2026-12-16": { weight: "180" }, "2026-12-18": { weight: "178", waist: 88 } };
  const { measures } = blockSummary(DEFAULT_PLAN, { log: {}, checkins });
  const weight = measures.find((item) => item.key === "weight");
  assert.deepEqual([weight.first, weight.last], [185, 179]);
  assert.equal(measures.find((item) => item.key === "waist").last, 88);
});

test("el siguiente bloque conserva ids y no acumula series al encadenar", () => {
  const cut = next(DEFAULT_PLAN, "definicion");
  assert.equal(cut.nutrition.calorieTarget, 2350);
  assert.equal(sets(cut, "d1-press"), 3);
  assert.equal(sets(cut, "d4-crunch"), 3);
  assert.equal(sets(cut, "core-side-plank"), 2);
  assert.equal(sets(next(cut, "definicion"), "d4-crunch"), 3);
  const bulk = next(cut, "volumen");
  assert.equal(sets(bulk, "d1-press"), 4);
  assert.equal(sets(bulk, "d4-crunch"), 2);
  assert.equal(sets(bulk, "core-side-plank"), undefined);
  assert.equal(bulk.nutrition.calorieTarget, 2950);
  assert.equal(sets(DEFAULT_PLAN, "d4-crunch"), 2);
});

test("archivar conserva el resumen y deshacer no duplica el bloque", () => {
  const log = { "2026-10-26": { "d1-press": [set(135, 6)] } };
  const blocks = archiveBlock(archiveBlock([], DEFAULT_PLAN, "2026-12-28"), DEFAULT_PLAN, "2026-12-28");
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0].endDate, "2026-12-21");
  assert.deepEqual(blockSummary(blocks[0], { log }).perWeek, blockSummary(DEFAULT_PLAN, { log }).perWeek);
  assert.equal(pastBlocks({ blocks }, DEFAULT_PLAN).length, 0);
  const early = archiveBlock([], DEFAULT_PLAN, "2026-11-09")[0];
  assert.equal(completedSessions(early, { "2026-11-10": { "d1-press": [set(135, 6)] } }, 3).size, 0);
});

test("la rutina nueva cambia los ejercicios y se alterna con la anterior", () => {
  const options = { goal: "definicion", startDate: "2026-12-28", calories: 2350, version: 3, routine: "nueva" };
  const fresh = buildNextBlock(DEFAULT_PLAN, options);
  const ids = planDays(fresh).flatMap((day) => day.exercises.map(({ id }) => id));
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.every((id) => id.startsWith("n")));
  assert.ok(planDays(fresh).every((day) => day.exercises.every((exercise) => exercise.alternatives.every(({ search }) => EXERCISE_MEDIA[search]))));
  assert.equal(sets(fresh, "n2-kneeraise"), 3);
  assert.equal(sets(fresh, "n4-sideplank"), 2);
  assert.equal(sets(next(fresh, "definicion"), "n2-kneeraise"), 3);
  assert.equal(sets(next(fresh, "volumen"), "n2-kneeraise"), 2);
  assert.equal(sets(buildNextBlock(fresh, options), "d1-press"), 3);
});

test("el arranque automático archiva el bloque completo y respeta lo hecho el lunes", () => {
  const log = { "2026-10-27": { "d2-squat": [set(135, 8)] }, "2026-12-21": { "d1-press": [set(155, 6)] } };
  const saved = { ...DEFAULT_PLAN, startDate: "2026-11-02" };
  const auto = autoNextBlock(saved, { log, blocks: [] }, "2026-12-22", 3);
  assert.equal(auto.plan.startDate, "2026-12-21");
  assert.equal(programWeek(auto.plan, "2026-12-22"), 1);
  assert.deepEqual([...completedSessions(auto.plan, log, 1)], ["d1"]);
  assert.equal(completedSessions(auto.plan, log, 2).size, 0);
  assert.deepEqual(auto.progress.blocks.map((item) => [item.startDate, item.endDate]), [["2026-10-26", "2026-12-22"]]);
  assert.equal(blockSummary(auto.progress.blocks[0], auto.progress).sets, 2);
  assert.equal(auto.progress.log, log);
  assert.equal(autoNextBlock(auto.plan, auto.progress, "2026-12-22", 3), null);
  assert.equal(autoNextBlock({ ...saved, sample: true }, { log }, "2026-12-22", 3), null);
  assert.equal(autoNextBlock({ ...saved, source: "import" }, { log }, "2026-12-22", 3), null);
  assert.equal(autoNextBlock(saved, { log, skipAutoBlock: true }, "2026-12-22", 3), null);
});
