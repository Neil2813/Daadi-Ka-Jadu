import assert from "node:assert/strict"
import { attachEvidence } from "../../src/lib/provenance"
import { recipeShapeSchema } from "../../src/lib/schema"

const base = (process.env.SMOKE_BASE_URL ?? "http://localhost:4000").replace(/\/$/, "")
let failures = 0

async function check(name: string, run: () => Promise<void> | void) {
  try { await run(); console.log(`PASS ${name}`) }
  catch (error) {
    failures++
    console.error(`FAIL ${name} · ${error instanceof Error ? error.message : String(error)}`)
  }
}

for (const route of ["/api/health", "/api/recipes", "/api/recipes/old-cookbook"]) {
  await check(route, async () => {
    const response = await fetch(base + route, { signal: AbortSignal.timeout(25000) })
    assert.equal(response.status, 200, `HTTP ${response.status}`)
    const body = await response.json() as { ok?: boolean; recipes?: unknown[] }
    if (route === "/api/health") assert.equal(body.ok, true)
    else {
      assert.ok(Array.isArray(body.recipes), "Expected a recipes array")
      if (route === "/api/recipes/old-cookbook") assert.ok(body.recipes.length > 0, "Expected cookbook recipes")
    }
  })
}

await check("vague quantities produce valid structured JSON", () => {
  const input = recipeShapeSchema.parse({
    title: "Dal", summary: "", tags: [], tips: [],
    ingredients: [
      { name: "salt", qty: "thoda sa", sourcePhrase: "thoda sa namak" },
      { name: "water", qty: "jitna chahiye", sourcePhrase: "jitna chahiye water" },
    ],
    steps: [{ instruction: "Cook the dal" }],
  })
  const result = attachEvidence(input, "thoda sa namak jitna chahiye water", [])
  const decoded = recipeShapeSchema.parse(JSON.parse(JSON.stringify(result)))
  assert.equal(decoded.ingredients[0].qty, "0.5")
  assert.equal(decoded.ingredients[0].quantityType, "estimated")
  assert.equal(decoded.ingredients[1].qty, null)
  assert.equal(decoded.ingredients[1].quantityType, "unknown")
})

if (process.env.SMOKE_WRITE_TESTS === "1") {
  await check("pantry planner reports missing quantities", async () => {
    const response = await fetch(base + "/api/recipes/plan/pantry", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ servings: 4, pantry: [{ name: "onion", qty: 1, unit: "piece" }],
        archive: [{ _id: "archive:smoke", title: "Onion dal", servings: 2,
          ingredients: [{ name: "onion", qty: 2, unit: "piece" }] }] }),
    })
    assert.equal(response.status, 200)
    const data = await response.json() as { plans: Array<{ id: string; requirements: Array<{ missingQty: number | null }> }> }
    assert.equal(data.plans.find((p) => p.id === "archive:smoke")?.requirements[0].missingQty, 3)
  })
}

if (process.env.SMOKE_WRITE_TESTS === "1") {
  await check("cooking journal saves and reloads", async () => {
    const url = base + "/api/journal/sample:smoke"
    const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ outcome: "Loved it", notes: "Used less salt", adjustments: "Toast cumin briefly", servings: 4 }) })
    assert.equal(response.status, 201)
    const entries = await (await fetch(url)).json() as { entries: Array<{ notes: string; adjustments: string }> }
    assert.equal(entries.entries[0]?.notes, "Used less salt")
    assert.equal(entries.entries[0]?.adjustments, "Toast cumin briefly")
  })
}

if (failures) process.exitCode = 1
