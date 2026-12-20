import test from "node:test"
import assert from "node:assert/strict"
import { planRecipe } from "../src/lib/meal-planner"
import { buildSchedule } from "../../frontend/src/lib/festival-schedule"
import { matchVoiceCommand } from "../../frontend/src/lib/voice-commands"
import { compareIngredients } from "../../frontend/src/lib/compare-recipes"

test("pantry planner scales quantities and respects compatible units", () => {
  const recipe = { _id: "a", title: "Dal", servings: 2, ingredients: [
    { name: "onion", qty: 2, unit: "piece" }, { name: "ghee", qty: 2, unit: "tbsp" },
    { name: "cumin", qty: 5, unit: "g" }, { name: "salt", qty: "to taste" },
  ] }
  const plan = planRecipe(recipe, [
    { name: "pyaaz", qty: 3, unit: "piece" }, { name: "ghee", qty: 20, unit: "ml" },
    { name: "cumin", qty: 1, unit: "tsp" }, { name: "salt", qty: null, unit: "g" },
  ], 4)
  assert.equal(plan.requirements[0].missingQty, 1)
  assert.equal(plan.requirements[1].missingQty, 2.67)
  assert.equal(plan.requirements[2].status, "check")
  assert.equal(plan.requirements[3].status, "check")
})
test("festival tasks run sequentially and finish at serving time", () => {
  const tasks = buildSchedule([{ id: "a", title: "Dal", path: "/a", prep: 10, cook: 20 },
    { id: "b", title: "Rice", path: "/b", prep: 5, cook: 15 }], 3600000)
  assert.equal(tasks[0].start, 600000)
  assert.equal(tasks[3].end, 3600000)
  assert.ok(tasks.every((task, i) => i === 0 || task.start === tasks[i - 1].end))
})
test("voice commands recognize selected language and reject unrelated speech", () => {
  assert.equal(matchVoiceCommand("अगला कदम", "hi"), "next")
  assert.equal(matchVoiceCommand("Read ingredients.", "kn"), "ingredients")
  assert.equal(matchVoiceCommand("ಮುಂದಿನ ಹಂತ", "kn"), "next")
  assert.equal(matchVoiceCommand("please add salt", "en"), null)
})
test("comparison highlights missing ingredients and differing amounts", () => {
  const rows = compareIngredients([{ name: "Onion", qty: 2 }, { name: "salt", qty: 1, unit: "g" }],
    [{ name: "onion", qty: 3 }, { name: "ghee", qty: 1, unit: "tbsp" }])
  assert.deepEqual(rows.map((r) => r.difference).sort(), ["Amount differs", "Only in first version", "Only in second version"].sort())
})
