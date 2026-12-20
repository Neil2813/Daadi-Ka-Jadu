import { Router } from "express"
import { ZodError } from "zod"

import { describeError, sendError, sendZodError } from "@/lib/api"
import { getMemoById, getRecipeById, updateRecipe, listRecipeCollection } from "@/lib/db"
import { pantryMatch } from "@/lib/collection"
import { planRecipe, units } from "@/lib/meal-planner"
import { configureDns } from "@/lib/dns"
import { synthesizeSpeech } from "@/lib/audio-providers"
import { estimateVisualQuantity, translateSteps, localizeRecipe } from "@/lib/groq"
import { languageSchema } from "@/lib/languages"
import { z } from "zod"
import { connectToMongo } from "@/lib/mongo"
import { narrateBodySchema, recipePatchSchema, searchQuerySchema } from "@/lib/schema"
import { listAllTags, searchRecipes } from "@/lib/search"
import { readCachedNarration, ttsCachePath, writeCachedNarration } from "@/lib/storage"

export const recipesRouter = Router()

recipesRouter.post("/plan/pantry", async (req, res) => {
  const parsed = z.object({
    pantry: z.array(z.object({
      name: z.string().trim().min(1).max(100),
      qty: z.number().finite().positive().nullable(),
      unit: z.enum(units),
    })).min(1).max(100),
    servings: z.number().int().min(1).max(100).default(4),
    archive: z.array(z.object({
      _id: z.string().min(1).max(180), title: z.string().min(1).max(300),
      servings: z.union([z.number(), z.string()]).nullable().optional(),
      ingredients: z.array(z.object({ name: z.string().max(200), qty: z.union([z.number(), z.string()]).nullable().optional(), unit: z.string().nullable().optional() })).max(200),
    })).max(30).default([]),
  }).safeParse(req.body)
  if (!parsed.success) return sendZodError(res, parsed.error)
  try {
    const recipes = await listRecipeCollection()
    const plans = [...recipes, ...parsed.data.archive].map((recipe) => planRecipe(recipe, parsed.data.pantry, parsed.data.servings))
      .filter((plan) => plan.matched > 0)
      .sort((a, b) => b.score - a.score || a.missing - b.missing)
    res.json({ plans: plans.slice(0, 50), total: plans.length })
  } catch (error) { sendError(res, describeError(error), 500) }
})

recipesRouter.get("/collection", async (req, res) => {
  try {
    const query = z.object({
      q: z.string().default(""), family: z.string().default(""), region: z.string().default(""),
      occasion: z.string().default(""), diet: z.string().default(""), pantry: z.string().default(""),
      offset: z.coerce.number().int().nonnegative().default(0),
    }).parse(req.query)
    const all = await listRecipeCollection()
    const facets = {
      family: all.map((r) => r.taughtBy), region: all.map((r) => r.region),
      occasion: all.map((r) => r.occasion), diet: all.map((r) => r.diet),
    }
    const unique = (values: Array<string | null | undefined>) => [...new Set(values.filter((v): v is string => !!v))].sort()
    const pantry = query.pantry.split(",").map((s) => s.trim()).filter(Boolean)
    const contains = (value: string | null | undefined, search: string) => !search || (value ?? "").toLowerCase().includes(search.toLowerCase())
    const hits = all.filter((r) => contains(r.taughtBy, query.family) && contains(r.region, query.region)
      && contains(r.occasion, query.occasion) && contains(r.diet, query.diet)
      && (!query.q || contains([r.title, r.summary, ...r.tags, ...r.ingredients.map((i) => i.name)].join(" "), query.q)))
      .map((r) => ({ recipe: r, match: pantry.length ? pantryMatch(r, pantry) : null }))
      .filter(({ match }) => !match || match.matched.length > 0)
    if (pantry.length) hits.sort((a, b) => (b.match?.score ?? 0) - (a.match?.score ?? 0) || (a.match?.missing.length ?? 0) - (b.match?.missing.length ?? 0))
    const page = hits.slice(query.offset, query.offset + 24)
    res.json({
      recipes: page.map(({ recipe: r, match }) => ({
        _id: r._id, title: r.title, summary: r.summary ?? "", story: r.story ?? null,
        servings: r.servings ? Number(r.servings) : null, prepMin: r.prepMin, cookMin: r.cookMin,
        tags: r.tags, ingredientNames: r.ingredients.map((i) => i.name), pantryMatch: match,
      })),
      facets: { family: unique(facets.family), region: unique(facets.region), occasion: unique(facets.occasion), diet: unique(facets.diet) },
      total: hits.length, nextOffset: query.offset + page.length < hits.length ? query.offset + page.length : null,
    })
  } catch (error) {
    if (error instanceof ZodError) return sendZodError(res, error)
    sendError(res, describeError(error), 500)
  }
})

recipesRouter.get("/", async (req, res) => {
  await connectToMongo()

  try {
    const rawTags = req.query.tag
    const tags = Array.isArray(rawTags)
      ? rawTags.map(String)
      : typeof rawTags === "string"
        ? [rawTags]
        : []

    const parsed = searchQuerySchema.parse({
      q: typeof req.query.q === "string" ? req.query.q : "",
      tags,
      limit: typeof req.query.limit === "string" ? req.query.limit : undefined,
    })

    const [outcome, allTags] = await Promise.all([
      searchRecipes(parsed),
      listAllTags(),
    ])

    res.json({
      recipes: outcome.hits,
      tags: allTags,
      mode: outcome.mode,
      degradedReason: outcome.degradedReason,
    })
  } catch (error) {
    if (error instanceof ZodError) {
      return sendZodError(res, error)
    }
    console.error("Recipe search failed", describeError(error))
    return sendError(res, `Search failed: ${describeError(error)}`, 500)
  }
})

recipesRouter.get("/old-cookbook", async (req, res) => {
  const q = typeof req.query.q === "string" ? req.query.q.trim() : ""

  try {
    configureDns()
    const decentUrl = q
      ? `https://decentespresso.com/cookbooks/api/indian/search?q=${encodeURIComponent(q)}`
      : "https://decentespresso.com/cookbooks/api/indian/recipes?limit=50"

    const response = await fetch(decentUrl, {
      signal: AbortSignal.timeout(15000),
    })

    if (!response.ok) {
      return sendError(
        res,
        `Decent Cookbooks API returned ${response.status} ${response.statusText}`,
        502
      )
    }

    type ArchiveItem = {
        slug: string
        name?: string
        title?: string
        subtitle?: string
        kind?: string
        diet?: string
        heat_level?: number
        images?: { thumb?: string; jpg?: string }
      }
    const data = (await response.json()) as { recipes?: ArchiveItem[]; items?: ArchiveItem[]; next?: string | null; total?: number }

    const results = (data.recipes ?? data.items ?? []).map((r) => {
      const title = r.name || r.title || r.slug.replace(/-/g, " ")
      const imgName = r.slug.replace(/-/g, "_")
      const thumb =
        r.images?.thumb ||
        `https://fast.decentespresso.com/cookbooks/img/dishes/t/${imgName}.jpg`

      return {
        id: r.slug,
        title,
        category: r.diet || r.kind || "Indian",
        area: "Indian",
        thumb,
        source: "Decent Cookbooks · Indian Cooking",
      }
    })

    return res.json({ recipes: results, next: data.next ?? null, total: data.total ?? results.length })
  } catch (error) {
    return sendError(
      res,
      `Failed to reach Recipe API: ${describeError(error)}`,
      502
    )
  }
})

recipesRouter.get("/:id", async (req, res) => {
  try {
    const { id } = req.params
    const recipe = await getRecipeById(id)
    if (!recipe) {
      return sendError(res, "Recipe not found", 404)
    }

    const memo = await getMemoById(recipe.memoId)

    res.json({
      recipe: { ...recipe, embedding: undefined },
      memo: memo
        ? {
            id: memo._id,
            originalName: memo.originalName,
            mimeType: memo.mimeType,
            transcript: memo.transcript ?? null,
            detectedLang: memo.detectedLang ?? null,
            transcriptionProvider: memo.transcriptionProvider ?? null,
          }
        : null,
    })
  } catch (error) {
    sendError(res, describeError(error), 500)
  }
})

recipesRouter.patch("/:id", async (req, res) => {
  try {
    const { id } = req.params
    await connectToMongo()

    let parsed: ReturnType<typeof recipePatchSchema.parse>
    try {
      parsed = recipePatchSchema.parse(req.body)
    } catch (error) {
      if (error instanceof ZodError) {
        return sendZodError(res, error)
      }
      return sendError(res, describeError(error))
    }

    const patch = Object.fromEntries(
      Object.entries(parsed).filter(([, value]) => value !== undefined)
    ) as typeof parsed

    const existing = await getRecipeById(id)
    if (!existing) {
      return sendError(res, "Recipe not found", 404)
    }

    const updated = await updateRecipe(id, {
      ...patch,
      ...("title" in patch || "ingredients" in patch || "steps" in patch ? { localizations: {} } : {}),
    } as Record<string, unknown>)


    res.json({ recipe: updated ? { ...updated, embedding: undefined } : null })
  } catch (error) {
    sendError(res, describeError(error), 500)
  }
})

recipesRouter.post("/:id/visual-estimate", async (req, res) => {
  try {
    const input = z.object({
      ingredientIndex: z.number().int().nonnegative(),
      image: z.string().max(2_000_000).regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/),
      time: z.number().nonnegative(),
    }).parse(req.body)
    const recipe = await getRecipeById(req.params.id)
    if (!recipe || !recipe.ingredients[input.ingredientIndex]) return sendError(res, "Ingredient not found", 404)
    const memo = await getMemoById(recipe.memoId)
    if (!memo?.mimeType.startsWith("video/")) return sendError(res, "A video memo is required")
    const estimate = await estimateVisualQuantity(input.image, recipe.ingredients[input.ingredientIndex].name)
    res.json({ ...estimate, time: input.time })
  } catch (error) {
    if (error instanceof ZodError) return sendZodError(res, error)
    sendError(res, describeError(error), 502)
  }
})

recipesRouter.post("/:id/translate", async (req, res) => {
  try {
    const recipe = await getRecipeById(req.params.id)
    if (!recipe) return sendError(res, "Recipe not found", 404)
    const translations = await translateSteps(recipe.steps.map((step) => step.instruction))
    const steps = recipe.steps.map((step, index) => ({ ...step, translations: translations[index] }))
    await updateRecipe(recipe._id, { steps })
    res.json({ steps })
  } catch (error) {
    sendError(res, describeError(error), 502)
  }
})

recipesRouter.post("/:id/localize", async (req, res) => {
  try {
    const language = languageSchema.parse(req.body?.language)
    const recipe = await getRecipeById(req.params.id)
    if (!recipe) return sendError(res, "Recipe not found", 404)
    const cached = recipe.localizations?.[language]
    if (cached) return res.json({ localization: cached })
    const localization = await localizeRecipe(recipe, language)
    await updateRecipe(recipe._id, { localizations: { ...recipe.localizations, [language]: localization } })
    res.json({ localization })
  } catch (error) {
    if (error instanceof ZodError) return sendZodError(res, error)
    sendError(res, describeError(error), 502)
  }
})

recipesRouter.post("/:id/narrate", async (req, res) => {
  try {
    const { id } = req.params
    const recipe = await getRecipeById(id)
    if (!recipe) {
      return sendError(res, "Recipe not found", 404)
    }

    let parsed: ReturnType<typeof narrateBodySchema.parse>
    try {
      parsed = narrateBodySchema.parse(req.body)
    } catch (error) {
      if (error instanceof ZodError) {
        return sendZodError(res, error)
      }
      return sendError(res, describeError(error))
    }

    const step = recipe.steps[parsed.step]
    if (!step && !parsed.text) {
      return sendError(res, `Step ${parsed.step} does not exist on this recipe`, 404)
    }

    const spokenText = parsed.text || `${recipe.title}. Step: ${step?.instruction ?? ""}`

    const cachePath = ttsCachePath(id, parsed.step, spokenText, parsed.language)
    const cached = await readCachedNarration(cachePath)

    if (cached) {
      res.setHeader("Content-Type", "audio/mpeg")
      res.setHeader("X-Audio-Provider", "elevenlabs")
      res.setHeader("X-Spoken-Language", parsed.language)
      res.setHeader("Content-Length", String(cached.byteLength))
      res.setHeader("X-Tts-Cache", "hit")
      res.setHeader("Cache-Control", "private, max-age=86400")
      return res.send(Buffer.from(cached))
    }

    try {
      const result = await synthesizeSpeech(spokenText, parsed.language)
      if (result.provider === "elevenlabs") await writeCachedNarration(cachePath, result.audio)
      res.setHeader("Content-Type", "audio/mpeg")
      res.setHeader("X-Audio-Provider", result.provider)
      res.setHeader("X-Spoken-Language", result.spokenLanguage)
      res.setHeader("Content-Length", String(result.audio.byteLength))
      res.setHeader("X-Tts-Cache", "miss")
      res.setHeader("Cache-Control", "private, max-age=86400")
      return res.send(Buffer.from(result.audio))
    } catch (error) {
      console.error("Narration failed", describeError(error))
      return sendError(res, `Narration failed: ${describeError(error)}`, 502)
    }
  } catch (error) {
    sendError(res, describeError(error), 500)
  }
})

