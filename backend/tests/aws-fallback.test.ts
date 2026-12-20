import test from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"

test("DynamoDB outage leaves recipes and memo updates available in SQLite", async () => {
  const dir = mkdtempSync(path.join(tmpdir(), "daadi-aws-test-"))
  process.env.SQLITE_PATH = path.join(dir, "test.db")
  process.env.MONGODB_URI = ""
  process.env.AWS_DYNAMODB_MEMOS_TABLE = "test-memos"
  process.env.AWS_DYNAMODB_RECIPES_TABLE = "test-recipes"
  const dynamo = await import("../src/lib/dynamodb")
  const client = dynamo.getDynamoClient()
  client.send = (async () => { throw new Error("Simulated offline state") }) as typeof client.send
  const db = await import("../src/lib/db")
  const sqlite = await import("../src/lib/sqlite")
  const replica = await import("../src/lib/dynamo-replica")
  try {
    await db.createMemo({ _id: "m", storedPath: "memo.wav", originalName: "memo.wav", mimeType: "audio/wav", byteSize: 1, keyterms: [], status: "uploaded" })
    await db.updateMemo("m", { status: "ready", recipeId: "r" })
    await db.createRecipe({ _id: "r", memoId: "m", title: "Halwa", tags: [], ingredients: [], steps: [], tips: [] })
    assert.equal((await db.getMemoById("m"))?.status, "ready")
    assert.equal((await db.getRecipeById("r"))?.title, "Halwa")
    await replica.syncDynamoReplica()
    const count = sqlite.getSqliteDb().prepare("SELECT COUNT(*) AS n FROM aws_outbox").get() as { n: number }
    assert.equal(count.n, 3)
  } finally {
    sqlite.getSqliteDb().close()
    rmSync(dir, { recursive: true, force: true })
  }
})
