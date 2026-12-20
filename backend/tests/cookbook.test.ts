import test from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { DatabaseSync } from "node:sqlite"
import { attachEvidence } from "../src/lib/provenance"
import { pantryMatch } from "../src/lib/collection"
import type { RecipeShape } from "../src/lib/schema"

const recipe: RecipeShape = {
  title: "Dal", summary: "", tags: [], tips: [],
  ingredients: [
    { name: "onion", qty: "2", sourcePhrase: "do pyaaz" },
    { name: "salt", qty: "0.5", sourcePhrase: "thoda sa namak" },
  ],
  steps: [{ instruction: "Cook the onion", sourcePhrase: "do pyaaz" }],
}

test("links verbatim evidence and keeps vague quantities estimated", () => {
  const words = ["do", "pyaaz", "thoda", "sa", "namak"].map((text, i) => ({ text, start: i, end: i + 0.8 }))
  const result = attachEvidence(recipe, "do pyaaz thoda sa namak", words)
  assert.equal(result.ingredients[0].quantityType, "exact")
  assert.equal(result.ingredients[0].startSec, 0)
  assert.equal(result.ingredients[1].quantityType, "estimated")
  assert.equal(result.steps[0].endSec, 1.8)
  assert.equal(attachEvidence(recipe, "different words", []).ingredients[0].sourcePhrase, null)
})

test("pantry matches common Hindi ingredient names", () => {
  const match = pantryMatch({ ...recipe, _id: "r", memoId: "m" }, ["pyaaz"])
  assert.deepEqual(match.matched, ["onion"])
  assert.deepEqual(match.missing, ["salt"])
})

test("SQLite upgrades existing tables and preserves review metadata", async () => {
  const dir = mkdtempSync(path.join(tmpdir(), "daadi-test-"))
  const file = path.join(dir, "test.db")
  const old = new DatabaseSync(file)
  old.exec("CREATE TABLE memos (_id TEXT PRIMARY KEY, storedPath TEXT, originalName TEXT, mimeType TEXT, byteSize INTEGER, keyterms TEXT, status TEXT, detectedLang TEXT, transcript TEXT, recipeId TEXT, error TEXT, createdAt TEXT, updatedAt TEXT); CREATE TABLE recipes (_id TEXT PRIMARY KEY, memoId TEXT, title TEXT, summary TEXT, story TEXT, servings TEXT, prepMin INTEGER, cookMin INTEGER, tags TEXT, ingredients TEXT, steps TEXT, tips TEXT, taughtBy TEXT, embedding TEXT, createdAt TEXT, updatedAt TEXT)")
  old.close()
  process.env.MONGODB_URI = ""
  process.env.SQLITE_PATH = file
  const db = await import("../src/lib/db")
  const sqlite = await import("../src/lib/sqlite")
  try {
    await db.createMemo({ _id: "m", storedPath: "memo", originalName: "memo.wav", mimeType: "audio/wav", byteSize: 1, keyterms: [], status: "uploaded" })
    await db.updateMemo("m", { transcript: "do pyaaz", words: [{ text: "do", start: 0, end: 0.3 }], draft: recipe, draftModel: "test" })
    await db.createRecipe({ ...recipe, _id: "r", memoId: "m", taughtBy: "Daadi", region: "Punjab", occasion: "Diwali", diet: "vegetarian" })
    await db.updateRecipe("r", { ingredients: [{ ...recipe.ingredients[0], reviewStatus: "confirmed", startSec: 0 }] })
    assert.equal((await db.getMemoById("m"))?.words?.[0].text, "do")
    assert.equal((await db.getRecipeById("r"))?.region, "Punjab")
    assert.equal((await db.getRecipeById("r"))?.ingredients[0].reviewStatus, "confirmed")
  } finally {
    sqlite.getSqliteDb().close()
    rmSync(dir, { recursive: true, force: true })
  }
})
