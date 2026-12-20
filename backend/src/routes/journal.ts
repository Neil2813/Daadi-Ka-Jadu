import { randomUUID } from "node:crypto"
import { Router } from "express"
import { z } from "zod"
import { getSqliteDb } from "@/lib/sqlite"
import { sendError, sendZodError } from "@/lib/api"

export const journalRouter = Router()
const keySchema = z.string().regex(/^(family|archive|sample):[a-zA-Z0-9_-]{1,180}$/)
const entrySchema = z.object({
  outcome: z.enum(["Loved it", "Needs adjustment", "Still learning"]),
  notes: z.string().trim().min(1).max(2000),
  adjustments: z.string().trim().max(1000).optional().default(""),
  servings: z.number().int().positive().max(100).nullable().optional(),
})

journalRouter.get("/:key", (req, res) => {
  const key = keySchema.safeParse(req.params.key)
  if (!key.success) return sendZodError(res, key.error)
  const entries = getSqliteDb().prepare("SELECT * FROM cooking_journal WHERE recipeKey = ? ORDER BY createdAt DESC LIMIT 100").all(key.data)
  res.json({ entries })
})

journalRouter.post("/:key", (req, res) => {
  const key = keySchema.safeParse(req.params.key)
  const body = entrySchema.safeParse(req.body)
  if (!key.success) return sendZodError(res, key.error)
  if (!body.success) return sendZodError(res, body.error)
  const entry = { id: randomUUID(), recipeKey: key.data, ...body.data, servings: body.data.servings ?? null, createdAt: new Date().toISOString() }
  getSqliteDb().prepare("INSERT INTO cooking_journal (id, recipeKey, outcome, notes, adjustments, servings, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .run(entry.id, entry.recipeKey, entry.outcome, entry.notes, entry.adjustments, entry.servings, entry.createdAt)
  res.status(201).json({ entry })
})
