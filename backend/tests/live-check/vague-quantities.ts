import assert from "node:assert/strict"
import { extractRecipe } from "../../src/lib/groq"
import { attachEvidence } from "../../src/lib/provenance"
import { recipeShapeSchema } from "../../src/lib/schema"

const transcript = "Dal banao. Thoda sa namak daalo. Jitna chahiye paani daalo. Cook until soft."
const { recipe } = await extractRecipe(transcript)
const result = attachEvidence(recipe, transcript, [])
const decoded = recipeShapeSchema.parse(JSON.parse(JSON.stringify(result)))
assert.ok(decoded.ingredients.length > 0 && decoded.steps.length > 0)
assert.ok(decoded.ingredients.some((ingredient) => /salt|namak|नमक/i.test(ingredient.name)))
for (const ingredient of decoded.ingredients) {
  assert.notEqual(ingredient.quantityType, "exact", "Vague amounts must not be labelled exact")
}
console.log("PASS live Groq extraction produces valid JSON with non-exact vague quantities")
