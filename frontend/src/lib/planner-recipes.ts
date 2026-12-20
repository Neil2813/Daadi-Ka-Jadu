import { COOKBOOK_API, cookbookFetch, summaries, type CookbookRecipe } from "@/lib/cookbook"

export type DishHit = { id: string; title: string; path: string; prep: number | null; cook: number | null }
export async function searchDishes(query: string, signal?: AbortSignal): Promise<DishHit[]> {
  const [family, archive] = await Promise.allSettled([
    fetch("/api/recipes/collection?q=" + encodeURIComponent(query), { signal }).then(async (r) => {
      if (!r.ok) throw new Error("Family search unavailable")
      const data = await r.json() as { recipes: Array<{ _id: string; title: string; prepMin?: number; cookMin?: number }> }
      return data.recipes.map((r) => ({ id: "family:" + r._id, title: r.title, path: "/recipes/" + encodeURIComponent(r._id), prep: r.prepMin ?? null, cook: r.cookMin ?? null }))
    }),
    cookbookFetch(COOKBOOK_API + "/search?q=" + encodeURIComponent(query), signal).then(async (r) =>
      summaries(await r.json()).slice(0, 12).map((item) => ({ id: "archive:" + item.slug, title: item.name, path: "/old-cookbook/" + encodeURIComponent(item.slug), prep: parseMinutes(item.prep_time), cook: parseMinutes(item.cook_time) }))),
  ])
  if (family.status === "rejected" && archive.status === "rejected") throw new Error("Recipe search is unavailable.")
  return [...(family.status === "fulfilled" ? family.value : []), ...(archive.status === "fulfilled" ? archive.value : [])]
}
export function parseMinutes(value: CookbookRecipe["prep_time"]): number | null {
  if (typeof value === "number") return value >= 0 ? value : null
  if (!value) return null
  if (/^\d+$/.test(value.trim())) return Number(value)
  const h = value.match(/(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)\b/i)
  const m = value.match(/(\d+(?:\.\d+)?)\s*(?:minutes?|mins?|m)\b/i)
  return h || m ? Math.round(Number(h?.[1] ?? 0) * 60 + Number(m?.[1] ?? 0)) : null
}
export type ArchivePlanRecipe = { _id: string; title: string; servings: number | string | null; ingredients: Array<{ name: string; qty: number | string | null; unit: string | null }> }
export async function archiveForPantry(names: string[], signal?: AbortSignal): Promise<ArchivePlanRecipe[]> {
  // Search indexes ingredients, while catalog summaries omit ingredient lists.
  const terms = [...new Set(names.map((n) => n.trim().toLowerCase()).filter(Boolean))].slice(0, 8)
  const candidates = new Map<string, { recipe: CookbookRecipe; score: number }>()
  for (const term of terms) {
    const response = await cookbookFetch(COOKBOOK_API + "/search?q=" + encodeURIComponent(term), signal)
    for (const recipe of summaries(await response.json()).slice(0, 40)) {
      if (recipe.kind && recipe.kind !== "dish") continue
      const previous = candidates.get(recipe.slug)
      candidates.set(recipe.slug, { recipe, score: (previous?.score ?? 0) + 1 })
    }
  }
  const shortlist = [...candidates.values()].sort((a, b) => b.score - a.score).slice(0, 24)
  const results: ArchivePlanRecipe[] = []
  for (const { recipe: r } of shortlist) {
    const response = await cookbookFetch(COOKBOOK_API + "/recipes/" + encodeURIComponent(r.slug), signal)
    const payload = await response.json()
    const detail = payload.recipe ?? payload.data ?? payload
    results.push({ _id: "archive:" + r.slug, title: r.name, servings: detail.feeds ?? detail.serves ?? detail.servings ?? null,
      ingredients: (detail.ingredients ?? []).map((i: { name: string; grams?: number; grams_max?: number | null; book_amount?: string }) => ({
        name: i.name, qty: i.grams_max != null ? null : i.grams ?? i.book_amount ?? null, unit: i.grams != null ? "g" : null,
      })) })
  }
  return results
}
