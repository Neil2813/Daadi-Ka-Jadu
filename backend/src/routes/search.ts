import { Router } from "express"
import { z, ZodError } from "zod"

import { describeError, sendError, sendZodError } from "@/lib/api"
import { connectToMongo } from "@/lib/mongo"
import { listAllTags, searchRecipes } from "@/lib/search"

const bodySchema = z.object({
  q: z.string().trim().min(1),
  tags: z.array(z.string()).default([]),
  limit: z.coerce.number().int().positive().max(50).default(24),
})

export const searchRouter = Router()

searchRouter.post("/", async (req, res) => {
  try {
    await connectToMongo()

    let parsed: ReturnType<typeof bodySchema.parse>
    try {
      parsed = bodySchema.parse(req.body)
    } catch (error) {
      if (error instanceof ZodError) {
        return sendZodError(res, error)
      }
      return sendError(res, "Expected a JSON body with a `q` field")
    }

    const allTags = await listAllTags()
    const outcome = await searchRecipes(parsed)

    res.json({
      recipes: outcome.hits,
      tags: allTags,
      mode: outcome.mode,
      expanded: outcome.mode === "hybrid",
      appliedTags: parsed.tags,
      expansionNote: outcome.degradedReason,
      degradedReason: outcome.degradedReason,
    })
  } catch (error) {
    sendError(res, describeError(error), 500)
  }
})

