import test from "node:test"
import assert from "node:assert/strict"
import { attachEvidence } from "../src/lib/provenance"
import { recipeShapeSchema } from "../src/lib/schema"
import { kitchenEquivalent, quantityProvenance } from "../../frontend/src/lib/kitchen-units"
import { stepSensoryCue } from "../../frontend/src/lib/sensory-cue"
import { checkpointAdvice, onionCheckpoint, seasoningFactor, suggestedSwap } from "../../frontend/src/lib/cooking-guide"

test("vague amounts stay estimated or unknown in valid recipe JSON", () => {
  const recipe = recipeShapeSchema.parse({
    title: "Dal", summary: "", tags: [], tips: [],
    ingredients: [
      { name: "salt", qty: "thoda sa", sourcePhrase: "thoda sa namak" },
      { name: "water", qty: "jitna chahiye", sourcePhrase: "jitna chahiye paani" },
    ],
    steps: [{ instruction: "Cook until soft" }],
  })
  const result = recipeShapeSchema.parse(JSON.parse(JSON.stringify(
    attachEvidence(recipe, "thoda sa namak jitna chahiye paani", [])
  )))
  assert.equal(result.ingredients[0].qty, "0.5")
  assert.equal(result.ingredients[0].quantityType, "estimated")
  assert.equal(result.ingredients[1].qty, null)
  assert.equal(result.ingredients[1].quantityType, "unknown")
})

test("kitchen measures and provenance do not imply unsupported precision", () => {
  assert.equal(kitchenEquivalent(15, "g", "ghee"), "~1 tbsp")
  assert.equal(kitchenEquivalent(100, "g", "rice"), "~¾ katori")
  assert.equal(kitchenEquivalent("10–20", "g", "rice"), null)
  assert.equal(kitchenEquivalent(100, "g", "unknown mixture"), null)
  assert.equal(quantityProvenance({ name: "salt", qty: 2 }).label, "Assumed")
  assert.equal(quantityProvenance({ name: "salt", qty: 2, quantityType: "estimated", sourcePhrase: "thoda sa" }).label, "Estimated")
  assert.equal(quantityProvenance({ name: "onion", qty: 2, quantityType: "exact", sourcePhrase: "do pyaaz" }).label, "Exact")
})

test("sensory cues are drawn from the recipe or its instruction", () => {
  assert.equal(stepSensoryCue("Fry until the onions turn golden.")?.text, "until the onions turn golden")
  assert.equal(stepSensoryCue("Cook for five minutes"), null)
  assert.equal(stepSensoryCue("Stir", "Listen for the cumin to crackle")?.source, "Recipe cue")
})

test("cooking guidance keeps adjustments and substitutions explicit", () => {
  assert.equal(seasoningFactor("salt", 2, true), 1.5)
  assert.equal(seasoningFactor("rice", 2, true), 2)
  assert.equal(seasoningFactor("salt", 2, false), 2)
  assert.equal(onionCheckpoint("Fry onions until golden"), true)
  assert.match(checkpointAdvice("Too thick", "Simmer the gravy"), /small splash/)
  assert.match(checkpointAdvice("Too thick", "Bake the cake"), /check the recipe/)
  assert.equal(suggestedSwap("paneer")?.alternative, "Firm tofu")
  assert.equal(suggestedSwap("unknown ingredient"), null)
})
