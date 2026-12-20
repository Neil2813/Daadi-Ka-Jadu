import { Router } from "express"
import mongoose from "mongoose"
import { connectToMongo, isUsingSqlite } from "@/lib/mongo"
import { getSqliteDb } from "@/lib/sqlite"
import { z, ZodError } from "zod"
import { localizeRecipe } from "@/lib/groq"
import { languageSchema } from "@/lib/languages"
import { synthesizeSpeech } from "@/lib/audio-providers"
import { describeError, sendError, sendZodError } from "@/lib/api"

const viewSchema = new mongoose.Schema({ _id: String, views: { type: Number, default: 0 } }, { versionKey: false })
const CookbookView = mongoose.models.CookbookView ?? mongoose.model("CookbookView", viewSchema)

export const cookbookRouter = Router()

const archiveRecipeSchema = z.object({
  title: z.string().min(1).max(300),
  ingredients: z.array(z.object({ name: z.string().min(1).max(300), unit: z.string().max(100).nullable().optional() })).max(200),
  steps: z.array(z.object({ instruction: z.string().min(1).max(4000), sensoryCue: z.string().max(1000).nullable().optional() })).min(1).max(200),
})

cookbookRouter.post("/localize", async (req, res) => {
  try {
    const { recipe, language } = z.object({ recipe: archiveRecipeSchema, language: languageSchema }).parse(req.body)
    res.json({ localization: await localizeRecipe(recipe, language) })
  } catch (error) {
    if (error instanceof ZodError) return sendZodError(res, error)
    sendError(res, describeError(error), 502)
  }
})

cookbookRouter.post("/narrate", async (req, res) => {
  try {
    const { text, language } = z.object({ text: z.string().min(1).max(16000), language: languageSchema }).parse(req.body)
    const result = await synthesizeSpeech(text, language)
    res.setHeader("Content-Type", "audio/mpeg")
    res.setHeader("X-Audio-Provider", result.provider)
    res.setHeader("X-Spoken-Language", result.spokenLanguage)
    res.send(Buffer.from(result.audio))
  } catch (error) {
    if (error instanceof ZodError) return sendZodError(res, error)
    sendError(res, describeError(error), 502)
  }
})

cookbookRouter.get("/popularity", async (_req, res) => {
  try {
    await connectToMongo()
    const rows = isUsingSqlite()
      ? getSqliteDb().prepare("SELECT slug AS id, views FROM cookbook_views").all() as Array<{ id: string; views: number }>
      : (await CookbookView.find({}).lean()).map((row) => ({ id: String(row._id), views: row.views }))
    res.json({ views: Object.fromEntries(rows.map((row) => [row.id, row.views])) })
  } catch {
    res.status(500).json({ error: "Could not load cookbook popularity" })
  }
})

cookbookRouter.post("/:slug/view", async (req, res) => {
  const { slug } = req.params
  if (!/^[a-zA-Z0-9_-]{1,180}$/.test(slug)) return res.status(400).json({ error: "Invalid recipe slug" })
  try {
    await connectToMongo()
    if (isUsingSqlite()) {
      getSqliteDb().prepare("INSERT INTO cookbook_views (slug, views) VALUES (?, 1) ON CONFLICT(slug) DO UPDATE SET views = views + 1").run(slug)
    } else {
      await CookbookView.updateOne({ _id: slug }, { $inc: { views: 1 } }, { upsert: true })
    }
    res.status(204).end()
  } catch {
    res.status(500).json({ error: "Could not record recipe view" })
  }
})
