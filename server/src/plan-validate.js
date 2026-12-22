// Comprueba la forma y los límites de un plan antes de guardarlo.
export function validatePlan(plan) {
  const encoded = JSON.stringify(plan);
  if (!plan || typeof plan !== "object" || encoded.length > 180_000) throw new Error("Invalid plan");
  if (!plan.blocks || !plan.week || !plan.nutrition) throw new Error("Plan has an incomplete plan");
  if (!plan.blocks[plan.activeBlock]) throw new Error("Plan has an invalid active block");
  if (!Array.isArray(plan.week) || plan.week.length < 1 || plan.week.length > 14) throw new Error("Plan has an invalid week");
  if (Array.isArray(plan.blocks) || Object.keys(plan.blocks).length < 1 || Object.keys(plan.blocks).length > 10) throw new Error("Plan has invalid blocks");
  const exerciseIds = new Set();
  const addId = (id, collection) => {
    if (typeof id !== "string" || !id || id.length > 100 || collection.has(id)) throw new Error("Plan has invalid plan identifiers");
    collection.add(id);
  };
  for (const block of Object.values(plan.blocks)) {
    if (!Array.isArray(block?.days) || block.days.length > 14) throw new Error("Plan has an invalid block");
    const dayIds = new Set();
    for (const day of block.days) {
      addId(day?.id, dayIds);
      if (typeof day?.title !== "string" || day.title.length > 120 || typeof day?.subtitle !== "string" || day.subtitle.length > 200) throw new Error("Plan has an invalid training day");
      if (!Array.isArray(day?.exercises) || day.exercises.length > 20) throw new Error("Plan has an invalid workout");
      for (const exercise of day.exercises) {
        addId(exercise?.id, exerciseIds);
        if (!Number.isFinite(Number(exercise?.sets)) || Number(exercise.sets) < 1 || Number(exercise.sets) > 20) throw new Error("Plan has invalid exercise sets");
        if (!["string", "number"].includes(typeof exercise?.reps) || String(exercise.reps).length > 40) throw new Error("Plan has invalid exercise reps");
        if (!Array.isArray(exercise?.alternatives) || exercise.alternatives.length < 1 || exercise.alternatives.length > 8) throw new Error("Plan has invalid exercise alternatives");
        for (const alternative of exercise.alternatives) {
          if (typeof alternative?.name !== "string" || !alternative.name.trim() || alternative.name.length > 120) throw new Error("Plan has an invalid exercise name");
          if (typeof alternative?.search !== "string" || !alternative.search.trim() || alternative.search.length > 120) throw new Error("Plan has an invalid exercise search");
        }
      }
    }
  }
  const activeDayIds = new Set(plan.blocks[plan.activeBlock].days.map((day) => day.id));
  const weekIds = new Set();
  for (const item of plan.week) {
    addId(item?.id, weekIds);
    if (typeof item?.label !== "string" || !item.label.trim() || item.label.length > 50) throw new Error("Plan has an invalid week label");
    if (typeof item?.activity !== "string" || !item.activity.trim() || item.activity.length > 160) throw new Error("Plan has an invalid week activity");
    if (item.dayId != null && !activeDayIds.has(item.dayId)) throw new Error("The week points to an unknown workout");
    if (item.type != null && !["cardio", "rest", "training"].includes(item.type)) throw new Error("Plan has an invalid activity type");
  }
  const nutrition = plan.nutrition;
  if (!Number.isFinite(Number(nutrition.proteinTarget)) || Number(nutrition.proteinTarget) < 0 || Number(nutrition.proteinTarget) > 1000) throw new Error("Plan has an invalid protein target");
  if (!Number.isFinite(Number(nutrition.calorieTarget)) || Number(nutrition.calorieTarget) < 0 || Number(nutrition.calorieTarget) > 10000) throw new Error("Plan has an invalid calorie target");
  if (!Array.isArray(nutrition.foods) || nutrition.foods.length > 100) throw new Error("Plan has invalid foods");
  const foodIds = new Set();
  for (const food of nutrition.foods) {
    addId(food?.id, foodIds);
    if (typeof food?.name !== "string" || !food.name.trim() || food.name.length > 120) throw new Error("Plan has invalid food data");
    if (![food.protein, food.calories].every((value) => Number.isFinite(Number(value)) && Number(value) >= 0 && Number(value) <= 10000)) throw new Error("Plan has invalid food macros");
  }
}
