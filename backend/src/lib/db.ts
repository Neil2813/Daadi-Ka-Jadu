import { queueReplica } from "@/lib/dynamo-replica"
import { env } from "@/lib/env"
import { connectToMongo, isUsingSqlite } from "@/lib/mongo"
import { getSqliteDb } from "@/lib/sqlite"
import { Memo } from "@/models/memo"
import { Recipe } from "@/models/recipe"
import type { Ingredient, Step, MemoStatus } from "@/lib/schema"
import type { RecipeShape } from "@/lib/schema"
import type { Language, Localization } from "@/lib/languages"

export type WordTiming = { text: string; start: number; end: number }

export interface MemoRecord {
  _id: string
  storedPath: string
  originalName: string
  mimeType: string
  byteSize: number
  keyterms: string[]
  status: MemoStatus
  words?: WordTiming[] | null
  failedStage?: string | null
  transcriptionProvider?: "elevenlabs" | "sarvam" | null
  draft?: RecipeShape | null
  draftModel?: string | null
  detectedLang?: string | null
  transcript?: string | null
  recipeId?: string | null
  error?: string | null
  createdAt: Date | string
  updatedAt?: Date | string
}

export interface RecipeRecord {
  _id: string
  memoId: string
  title: string
  summary?: string | null
  story?: string | null
  servings?: number | string | null
  prepMin?: number | null
  cookMin?: number | null
  tags: string[]
  ingredients: Array<Omit<Ingredient, "qty"> & { qty?: string | number | null }>
  steps: Step[]
  tips: string[]
  taughtBy?: string | null
  region?: string | null
  occasion?: string | null
  diet?: string | null
  localizations?: Partial<Record<Language, Localization>> | null
  extractedBy?: string | null
  embedding?: number[]
  createdAt?: Date | string
  updatedAt?: Date | string
}

function parseJson<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== "string") return fallback
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function rowToMemo(row: Record<string, unknown>): MemoRecord {
  return {
    _id: String(row._id),
    storedPath: String(row.storedPath),
    originalName: String(row.originalName),
    mimeType: String(row.mimeType),
    byteSize: Number(row.byteSize),
    keyterms: parseJson<string[]>(row.keyterms, []),
    status: String(row.status) as MemoRecord["status"],
    detectedLang: row.detectedLang ? String(row.detectedLang) : null,
    transcript: row.transcript ? String(row.transcript) : null,
    words: parseJson<WordTiming[]>(row.words, []),
    failedStage: row.failedStage ? String(row.failedStage) : null,
    transcriptionProvider: row.transcriptionProvider as MemoRecord["transcriptionProvider"] ?? null,
    draft: parseJson<RecipeShape | null>(row.draft, null),
    draftModel: row.draftModel ? String(row.draftModel) : null,
    recipeId: row.recipeId ? String(row.recipeId) : null,
    error: row.error ? String(row.error) : null,
    createdAt: String(row.createdAt),
    updatedAt: row.updatedAt ? String(row.updatedAt) : undefined,
  }
}

function rowToRecipe(row: Record<string, unknown>): RecipeRecord {
  return {
    _id: String(row._id),
    memoId: String(row.memoId),
    title: String(row.title),
    summary: row.summary ? String(row.summary) : null,
    story: row.story ? String(row.story) : null,
    servings: row.servings ? String(row.servings) : null,
    prepMin: row.prepMin != null ? Number(row.prepMin) : null,
    cookMin: row.cookMin != null ? Number(row.cookMin) : null,
    tags: parseJson<string[]>(row.tags, []),
    ingredients: parseJson(row.ingredients, []),
    steps: parseJson(row.steps, []),
    tips: parseJson<string[]>(row.tips, []),
    taughtBy: row.taughtBy ? String(row.taughtBy) : null,
    region: row.region ? String(row.region) : null,
    occasion: row.occasion ? String(row.occasion) : null,
    diet: row.diet ? String(row.diet) : null,
    localizations: parseJson(row.localizations, {}),
    extractedBy: row.extractedBy ? String(row.extractedBy) : null,
    embedding: parseJson<number[]>(row.embedding, []),
    createdAt: row.createdAt ? String(row.createdAt) : undefined,
    updatedAt: row.updatedAt ? String(row.updatedAt) : undefined,
  }
}

export async function listMemos(limit = 25): Promise<MemoRecord[]> {
  await connectToMongo()
  if (!isUsingSqlite()) {
    const docs = await Memo.find(
      {},
      { originalName: 1, status: 1, recipeId: 1, error: 1, createdAt: 1, keyterms: 1 }
    )
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean()
    return docs as unknown as MemoRecord[]
  }

  const db = getSqliteDb()
  const rows = db
    .prepare("SELECT * FROM memos ORDER BY createdAt DESC LIMIT ?")
    .all(limit) as Record<string, unknown>[]
  return rows.map(rowToMemo)
}

export async function markInterruptedMemos() {
  await connectToMongo()
  const active: MemoStatus[] = ["uploaded", "transcribing", "extracting", "translating", "validating", "saving"]
  const ids = !isUsingSqlite()
    ? (await Memo.find({ status: { $in: active } }, { _id: 1 }).lean()).map((memo) => String(memo._id))
    : (getSqliteDb().prepare("SELECT _id FROM memos WHERE status IN ('uploaded', 'transcribing', 'extracting', 'translating', 'validating', 'saving')").all() as Array<{ _id: string }>).map((memo) => memo._id)
  for (const id of ids) {
    const memo = await getMemoById(id)
    if (memo) await updateMemo(id, { status: "error", failedStage: memo.status,
      error: "Processing was interrupted when the server restarted. Retry to resume." })
  }
}

export async function createMemo(
  data: Omit<MemoRecord, "createdAt" | "updatedAt">
): Promise<MemoRecord> {
  await connectToMongo()
  if (!isUsingSqlite()) {
    const doc = await Memo.create({ ...data, words: data.words ?? [], failedStage: data.failedStage ?? undefined })
    return doc.toObject() as unknown as MemoRecord
  }

  const db = getSqliteDb()
  const now = new Date().toISOString()
  db.prepare(
    `INSERT INTO memos (_id, storedPath, originalName, mimeType, byteSize, keyterms, status, detectedLang, transcript, recipeId, error, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    data._id,
    data.storedPath,
    data.originalName,
    data.mimeType,
    data.byteSize,
    JSON.stringify(data.keyterms ?? []),
    data.status,
    data.detectedLang ?? null,
    data.transcript ?? null,
    data.recipeId ?? null,
    data.error ?? null,
    now,
    now
  )
  const result = { ...data, createdAt: now, updatedAt: now }
  queueReplica("memos", result)
  return result
}

export async function getMemoById(id: string): Promise<MemoRecord | null> {
  await connectToMongo()
  if (!isUsingSqlite()) {
    const doc = await Memo.findById(id).lean()
    return (doc as unknown as MemoRecord) ?? null
  }

  const db = getSqliteDb()
  const row = db.prepare("SELECT * FROM memos WHERE _id = ?").get(id) as
    | Record<string, unknown>
    | undefined
  return row ? rowToMemo(row) : null
}

export async function updateMemo(
  id: string,
  patch: Partial<MemoRecord>
): Promise<MemoRecord | null> {
  await connectToMongo()
  if (!isUsingSqlite()) {
    const doc = await Memo.findByIdAndUpdate(id, { $set: patch }, { new: true }).lean()
    return (doc as unknown as MemoRecord) ?? null
  }

  const existing = await getMemoById(id)
  if (!existing) return null
  const merged = { ...existing, ...patch, updatedAt: new Date().toISOString() }
  const db = getSqliteDb()
  db.prepare(
    `UPDATE memos SET status = ?, detectedLang = ?, transcript = ?, recipeId = ?, error = ?, words = ?, failedStage = ?, draft = ?, draftModel = ?, transcriptionProvider = ?, updatedAt = ? WHERE _id = ?`
  ).run(
    merged.status,
    merged.detectedLang ?? null,
    merged.transcript ?? null,
    merged.recipeId ?? null,
    merged.error ?? null,
    JSON.stringify(merged.words ?? []),
    merged.failedStage ?? null,
    merged.draft ? JSON.stringify(merged.draft) : null,
    merged.draftModel ?? null,
    merged.transcriptionProvider ?? null,
    merged.updatedAt,
    id
  )
  queueReplica("memos", merged)
  return merged
}

export async function deleteRecipesByMemoId(memoId: string): Promise<void> {
  await connectToMongo()
  if (!isUsingSqlite()) {
    await Recipe.deleteMany({ memoId }).catch(() => undefined)
    return
  }

  const db = getSqliteDb()
  const rows = db.prepare("SELECT _id FROM recipes WHERE memoId = ?").all(memoId) as Array<{ _id: string }>
  db.prepare("DELETE FROM recipes WHERE memoId = ?").run(memoId)
  for (const row of rows) queueReplica("recipes", { _id: row._id, _deleted: true, updatedAt: new Date().toISOString() } as RecipeRecord & { _deleted: boolean })
}

export async function getRecipeById(id: string): Promise<RecipeRecord | null> {
  await connectToMongo()
  if (!isUsingSqlite()) {
    const doc = await Recipe.findById(id).lean()
    return (doc as unknown as RecipeRecord) ?? null
  }

  const db = getSqliteDb()
  const row = db.prepare("SELECT * FROM recipes WHERE _id = ?").get(id) as
    | Record<string, unknown>
    | undefined
  return row ? rowToRecipe(row) : null
}

export async function createRecipe(data: RecipeRecord): Promise<RecipeRecord> {
  await connectToMongo()
  if (!isUsingSqlite()) {
    const doc = await Recipe.create({ ...data, summary: data.summary ?? "" } as any)
    return doc.toObject() as unknown as RecipeRecord
  }
  const now = new Date().toISOString()
  getSqliteDb().prepare(`INSERT INTO recipes (_id, memoId, title, summary, story, servings, prepMin, cookMin, tags, ingredients, steps, tips, taughtBy, embedding, region, occasion, diet, extractedBy, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
    data._id, data.memoId, data.title, data.summary ?? null, data.story ?? null,
    data.servings ?? null, data.prepMin ?? null, data.cookMin ?? null,
    JSON.stringify(data.tags), JSON.stringify(data.ingredients), JSON.stringify(data.steps),
    JSON.stringify(data.tips), data.taughtBy ?? null, JSON.stringify(data.embedding ?? []),
    data.region ?? null, data.occasion ?? null, data.diet ?? null, data.extractedBy ?? null, now, now
  )
  const result = { ...data, createdAt: now, updatedAt: now }
  queueReplica("recipes", result)
  return result
}

export async function updateRecipe(
  id: string,
  patch: Partial<RecipeRecord>
): Promise<RecipeRecord | null> {
  await connectToMongo()
  if (!isUsingSqlite()) {
    const doc = await Recipe.findByIdAndUpdate(id, { $set: patch }, { new: true }).lean()
    return (doc as unknown as RecipeRecord) ?? null
  }

  const existing = await getRecipeById(id)
  if (!existing) return null
  const merged = { ...existing, ...patch, updatedAt: new Date().toISOString() }
  const db = getSqliteDb()
  db.prepare(
    `UPDATE recipes SET title = ?, summary = ?, story = ?, servings = ?, prepMin = ?, cookMin = ?, tags = ?, ingredients = ?, steps = ?, tips = ?, taughtBy = ?, embedding = ?, region = ?, occasion = ?, diet = ?, localizations = ?, updatedAt = ? WHERE _id = ?`
  ).run(
    merged.title,
    merged.summary ?? null,
    merged.story ?? null,
    merged.servings ?? null,
    merged.prepMin ?? null,
    merged.cookMin ?? null,
    JSON.stringify(merged.tags ?? []),
    JSON.stringify(merged.ingredients ?? []),
    JSON.stringify(merged.steps ?? []),
    JSON.stringify(merged.tips ?? []),
    merged.taughtBy ?? null,
    JSON.stringify(merged.embedding ?? []),
    merged.region ?? null,
    merged.occasion ?? null,
    merged.diet ?? null,
    JSON.stringify(merged.localizations ?? {}),
    merged.updatedAt,
    id
  )
  queueReplica("recipes", merged)
  return merged
}

export async function listSqliteTags(): Promise<string[]> {
  const db = getSqliteDb()
  const rows = db.prepare("SELECT tags FROM recipes").all() as Array<{ tags: string }>
  const tagSet = new Set<string>()
  for (const row of rows) {
    for (const tag of parseJson<string[]>(row.tags, [])) {
      tagSet.add(tag)
    }
  }
  return Array.from(tagSet).sort()
}

export async function listRecipeCollection(): Promise<RecipeRecord[]> {
  await connectToMongo()
  if (!isUsingSqlite()) {
    return await Recipe.find({}).select("-embedding").sort({ createdAt: -1 }).lean() as unknown as RecipeRecord[]
  }
  const rows = getSqliteDb().prepare("SELECT * FROM recipes ORDER BY createdAt DESC").all() as Record<string, unknown>[]
  return rows.map(rowToRecipe)
}

export async function searchSqliteRecipes(params: {
  q: string
  tags: string[]
  limit: number
}): Promise<RecipeRecord[]> {
  const db = getSqliteDb()
  const rows = db
    .prepare("SELECT * FROM recipes ORDER BY createdAt DESC")
    .all() as Record<string, unknown>[]
  const qLower = params.q.trim().toLowerCase()
  const requiredTags = params.tags.map((t) => t.toLowerCase())

  return rows
    .map(rowToRecipe)
    .filter((recipe) => {
      if (
        requiredTags.length > 0 &&
        !requiredTags.every((t) => recipe.tags.some((rt) => rt.toLowerCase() === t))
      ) {
        return false
      }
      if (!qLower) return true
      const haystack = [
        recipe.title,
        recipe.summary ?? "",
        recipe.story ?? "",
        recipe.taughtBy ?? "",
        ...recipe.tags,
        ...recipe.ingredients.map((i) => i.name),
      ]
        .join(" ")
        .toLowerCase()
      return haystack.includes(qLower)
    })
    .slice(0, params.limit)
}

