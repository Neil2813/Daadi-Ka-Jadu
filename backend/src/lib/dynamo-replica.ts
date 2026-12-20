import { env } from "@/lib/env"
import { getDynamoClient, isDynamoEnabled, PutCommand, ScanCommand } from "@/lib/dynamodb"
import { getSqliteDb } from "@/lib/sqlite"
import type { MemoRecord, RecipeRecord } from "@/lib/db"

type Entity = "memos" | "recipes"
type RecordData = (MemoRecord | RecipeRecord) & { _deleted?: boolean; updatedAt?: Date | string }
let syncing: Promise<void> | null = null
let timer: ReturnType<typeof setInterval> | undefined
let lastPull = 0
let lastFailure = 0

const tableFor = (entity: Entity) => entity === "memos" ? env.awsDynamoMemosTable() : env.awsDynamoRecipesTable()

// The local commit is immediately usable. Failed cloud writes remain queued across restarts.
export function queueReplica(entity: Entity, record: RecordData) {
  if (!isDynamoEnabled()) return
  getSqliteDb().prepare("INSERT INTO aws_outbox (entity, payload) VALUES (?, ?)").run(entity, JSON.stringify(record))
  void syncDynamoReplica()
}

function restore(entity: Entity, item: Record<string, any>) {
  if (typeof item._id !== "string" || !item._id) return
  const db = getSqliteDb()
  const existing = db.prepare(`SELECT updatedAt FROM ${entity} WHERE _id = ?`).get(item._id) as { updatedAt?: string } | undefined
  const time = (value: unknown) => typeof value === "string" ? Date.parse(value) || 0 : 0
  if (existing && time(existing.updatedAt) >= time(item.updatedAt)) return
  if (item._deleted) { db.prepare(`DELETE FROM ${entity} WHERE _id = ?`).run(item._id); return }
  const fields = entity === "memos"
    ? ["_id", "storedPath", "originalName", "mimeType", "byteSize", "keyterms", "status", "detectedLang", "transcript", "recipeId", "error", "words", "failedStage", "draft", "draftModel", "transcriptionProvider", "createdAt", "updatedAt"]
    : ["_id", "memoId", "title", "summary", "story", "servings", "prepMin", "cookMin", "tags", "ingredients", "steps", "tips", "taughtBy", "embedding", "region", "occasion", "diet", "extractedBy", "localizations", "createdAt", "updatedAt"]
  const json = new Set(["keyterms", "words", "draft", "tags", "ingredients", "steps", "tips", "embedding", "localizations"])
  const defaults: Record<string, unknown> = { keyterms: [], words: [], tags: [], ingredients: [], steps: [], tips: [], embedding: [], localizations: {} }
  if (entity === "memos" && (!item.storedPath || !item.originalName || !item.mimeType || item.byteSize == null || !item.status)) return
  if (entity === "recipes" && (!item.memoId || !item.title)) return
  const values = fields.map((field) => {
    const value = item[field] ?? defaults[field] ?? null
    if (json.has(field)) return value == null ? null : JSON.stringify(value)
    if (field === "createdAt" || field === "updatedAt") return value ?? new Date(0).toISOString()
    return value
  })
  db.prepare(`INSERT OR REPLACE INTO ${entity} (${fields.join(",")}) VALUES (${fields.map(() => "?").join(",")})`).run(...values as any[])
}

async function sync() {
  const db = getSqliteDb()
  const pending = db.prepare("SELECT sequence, entity, payload FROM aws_outbox ORDER BY sequence").all() as Array<{ sequence: number; entity: Entity; payload: string }>
  for (const entry of pending) {
    const item = JSON.parse(entry.payload) as Record<string, any>
    try {
      await getDynamoClient().send(new PutCommand({
        TableName: tableFor(entry.entity), Item: item,
        ConditionExpression: "attribute_not_exists(#id) OR attribute_not_exists(#updated) OR #updated <= :updated",
        ExpressionAttributeNames: { "#id": "_id", "#updated": "updatedAt" },
        ExpressionAttributeValues: { ":updated": item.updatedAt },
      }), { abortSignal: AbortSignal.timeout(5000) })
    } catch (error) {
      if (!(error instanceof Error) || error.name !== "ConditionalCheckFailedException") throw error
    }
    db.prepare("DELETE FROM aws_outbox WHERE sequence = ?").run(entry.sequence)
  }
  if (Date.now() - lastPull < 60_000) return
  for (const entity of ["memos", "recipes"] as const) {
    let cursor: Record<string, any> | undefined
    do {
      const result = await getDynamoClient().send(new ScanCommand({
        TableName: tableFor(entity), ExclusiveStartKey: cursor,
      }), { abortSignal: AbortSignal.timeout(5000) })
      for (const item of result.Items ?? []) {
        // A new local write may have arrived while the cloud scan was running.
        const queued = db.prepare("SELECT payload FROM aws_outbox WHERE entity = ?").all(entity) as Array<{ payload: string }>
        if (!queued.some((entry) => JSON.parse(entry.payload)._id === item._id)) restore(entity, item)
      }
      cursor = result.LastEvaluatedKey
    } while (cursor)
  }
  lastPull = Date.now()
}

export function syncDynamoReplica(): Promise<void> {
  if (!isDynamoEnabled()) return Promise.resolve()
  if (!timer) { timer = setInterval(() => void syncDynamoReplica(), 60_000); timer.unref() }
  if (Date.now() - lastFailure < 15_000) return Promise.resolve()
  syncing ??= sync().catch((error: unknown) => {
    lastFailure = Date.now()
    console.warn(`DynamoDB sync unavailable; SQLite remains active (${error instanceof Error ? error.name : "error"}).`)
  }).finally(() => { syncing = null })
  return syncing
}
