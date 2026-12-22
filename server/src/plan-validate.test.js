import assert from "node:assert/strict";
import test from "node:test";
import { validatePlan } from "./plan-validate.js";
import { DEFAULT_PLAN } from "../../client/src/planData.js";

const copy = () => structuredClone(DEFAULT_PLAN);

test("the default plan is valid", () => {
  assert.doesNotThrow(() => validatePlan(copy()));
});

test("duplicate exercise ids are rejected", () => {
  const plan = copy();
  const [first, second] = plan.blocks.A.days[0].exercises;
  second.id = first.id;
  assert.throws(() => validatePlan(plan));
});

test("a week that points to an unknown workout is rejected", () => {
  const plan = copy();
  plan.week[0].dayId = "missing";
  assert.throws(() => validatePlan(plan));
});
