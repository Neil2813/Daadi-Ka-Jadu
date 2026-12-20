import test from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { PutCommand, ScanCommand } from "@aws-sdk/lib-dynamodb"

test("DynamoDB replica imports cloud records and drains local writes", async () => {
  const dir = mkdtempSync(path.join(tmpdir(), "daadi-replica-"))
  process.env.SQLITE_PATH = path.join(dir, "test.db")
  process.env.MONGODB_URI = ""
  process.env.AWS_DYNAMODB_MEMOS_TABLE = "memos"
  process.env.AWS_DYNAMODB_RECIPES_TABLE = "recipes"
  const tables: Record<string, Map<string, Record<string, any>>> = {
    memos: new Map(),
    recipes: new Map([["cloud", { _id: "cloud", memoId: "m", title: "Halwa", tags: [],
      ingredients: [], steps: [], tips: [], createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z" }]]),
  }
  const dynamo = await import("../src/lib/dynamodb")
  const client = dynamo.getDynamoClient()
  client.send = (async (command: PutCommand | ScanCommand) => {
    if (command instanceof PutCommand) {
      const item = command.input.Item!
      tables[command.input.TableName!].set(String(item._id), item)
      return {}
    }
    if (command instanceof ScanCommand) return { Items: [...tables[command.input.TableName!].values()] }
    throw new Error("Unexpected command")
  }) as typeof client.send
  const db = await import("../src/lib/db")
  const sqlite = await import("../src/lib/sqlite")
  const replica = await import("../src/lib/dynamo-replica")
  try {
    await replica.syncDynamoReplica()
    assert.equal((await db.getRecipeById("cloud"))?.title, "Halwa")
    await db.createMemo({ _id: "m", storedPath: "memo.wav", originalName: "memo.wav", mimeType: "audio/wav", byteSize: 1, keyterms: [], status: "uploaded" })
    await replica.syncDynamoReplica()
    assert.equal(tables.memos.get("m")?.status, "uploaded")
    const count = sqlite.getSqliteDb().prepare("SELECT COUNT(*) AS n FROM aws_outbox").get() as { n: number }
    assert.equal(count.n, 0)
  } finally {
    sqlite.getSqliteDb().close()
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
  }
})
