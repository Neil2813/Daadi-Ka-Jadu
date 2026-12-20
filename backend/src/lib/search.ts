import { listRecipeCollection, listSqliteTags } from "@/lib/db"
import { expandSearchQuery } from "@/lib/groq"
import { isUsingSqlite } from "@/lib/mongo"
import { Recipe } from "@/models/recipe"

export type SearchMode = "hybrid" | "keyword" | "all"
export type SearchOptions = { q: string; tags: string[]; limit: number }
export type SearchHit = {
  _id: string; title: string; summary: string; story: string | null
  servings: number | null; prepMin: number | null; cookMin: number | null
  tags: string[]; ingredientNames: string[]; memoId: string; extractedBy: string | null
  createdAt: Date; matchReason: "keyword" | "semantic" | "both"; score: number
}
export type SearchOutcome = { hits: SearchHit[]; mode: SearchMode; degradedReason: string | null }

const stopWords = new Set("a an and any are as at be but by can could do does for from get have how i if in is it make me of on or please show something that the to want what whats which with would you".split(" "))
function terms(text: string) {
  return [...new Set(text.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [])]
    .filter((word) => word.length > 1 && !stopWords.has(word)).slice(0, 20)
}

const expansionCache = new Map<string, { expires: number; keywords: string[] }>()
async function expandedTerms(query: string) {
  const key = query.toLowerCase()
  const cached = expansionCache.get(key)
  if (cached && cached.expires > Date.now()) return cached.keywords
  const expansion = await expandSearchQuery(query)
  const keywords = [...expansion.keywords, ...expansion.tags]
  if (expansionCache.size >= 200) expansionCache.delete(expansionCache.keys().next().value!)
  expansionCache.set(key, { keywords, expires: Date.now() + 300_000 })
  return keywords
}

/** Groq expands natural-language queries. Both storage modes rank the same recipe fields. */
export async function searchRecipes(options: SearchOptions): Promise<SearchOutcome> {
  const query = options.q.trim()
  let expanded: string[] = []
  let mode: SearchMode = query ? "keyword" : "all"
  let degradedReason: string | null = null
  if (query.length >= 3) {
    try { expanded = await expandedTerms(query); mode = "hybrid" }
    catch { degradedReason = "Groq query expansion is unavailable. Showing keyword matches." }
  }
  const direct = terms(query)
  const related = terms(expanded.join(" ")).filter((word) => !direct.includes(word))
  const requiredTags = options.tags.map((tag) => tag.toLowerCase())
  const rows = await listRecipeCollection()
  const hits: SearchHit[] = []
  for (const recipe of rows) {
    if (!requiredTags.every((tag) => recipe.tags.some((t) => t.toLowerCase() === tag))) continue
    const fields = [recipe.title, recipe.ingredients.map((i) => i.name).join(" "), recipe.tags.join(" "), recipe.summary ?? ""]
      .map((field) => field.toLowerCase())
    const scoreTerms = (words: string[]) => words.reduce((score, word) =>
      score + fields.reduce((sum, field, index) => sum + (field.includes(word) ? [4, 3, 2, 1][index] : 0), 0), 0)
    const directScore = scoreTerms(direct)
    const relatedScore = scoreTerms(related)
    if (query && !directScore && !relatedScore) continue
    hits.push({
      _id: recipe._id, title: recipe.title, summary: recipe.summary ?? "", story: recipe.story ?? null,
      servings: recipe.servings ? Number(recipe.servings) : null, prepMin: recipe.prepMin ?? null,
      cookMin: recipe.cookMin ?? null, tags: recipe.tags, ingredientNames: recipe.ingredients.map((i) => i.name),
      memoId: recipe.memoId, extractedBy: recipe.extractedBy ?? null,
      createdAt: recipe.createdAt ? new Date(recipe.createdAt) : new Date(),
      matchReason: directScore && relatedScore ? "both" : relatedScore ? "semantic" : "keyword",
      score: directScore * 2 + relatedScore,
    })
  }
  if (query) hits.sort((a, b) => b.score - a.score || b.createdAt.getTime() - a.createdAt.getTime())
  return { hits: hits.slice(0, options.limit), mode, degradedReason }
}

export async function listAllTags() {
  if (isUsingSqlite()) return listSqliteTags()
  return (await Recipe.distinct("tags")).filter((tag): tag is string => typeof tag === "string").sort()
}
