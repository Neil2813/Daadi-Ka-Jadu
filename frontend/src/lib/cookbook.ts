export const COOKBOOK_API = "https://decentespresso.com/cookbooks/api/indian"

export type CookbookRecipe = {
  slug: string
  name: string
  subtitle?: string
  kind?: string
  diet?: string
  heat_level?: number
  kcal_per_portion?: number
  image_url?: string
  prep_time?: string | number
  cook_time?: string | number
  chapter?: string
  main_ingredients?: string[]
  method?: unknown[]
  masalas?: unknown[]
  ingredients?: unknown[]
}

type Details = { minutes: number | null; level: "Easy" | "Medium" | "Advanced" | null; chapter?: string; main_ingredients?: string[] }
const DETAILS_KEY = "daadi-cookbook-details-v1"
const VIEWS_KEY = "daadi-cookbook-views-v1"
let requests: number[] = []

export function readStored<T>(key: string, fallback: T): T {
  try { return JSON.parse(localStorage.getItem(key) ?? "null") as T ?? fallback } catch { return fallback }
}

function storeValue(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* Storage may be unavailable. */ }
}

// The public API allows 60 requests per minute. Leave room for other requests.
export async function cookbookFetch(url: string, signal?: AbortSignal): Promise<Response> {
  while (true) {
    if (signal?.aborted) throw new DOMException("Aborted", "AbortError")
    const now = Date.now()
    requests = requests.filter((time) => now - time < 60_000)
    if (requests.length < 45) { requests.push(now); break }
    await new Promise<void>((resolve, reject) => {
      const onAbort = () => { window.clearTimeout(timer); reject(new DOMException("Aborted", "AbortError")) }
      const timer = window.setTimeout(() => { signal?.removeEventListener("abort", onAbort); resolve() }, Math.max(100, 60_000 - (now - requests[0]) + 100))
      signal?.addEventListener("abort", onAbort, { once: true })
    })
  }
  const response = await fetch(url, { signal })
  if (response.status === 429) throw new Error("Cookbook rate limit reached. Try again in a minute.")
  if (!response.ok) throw new Error(`Cookbook API returned ${response.status}`)
  return response
}

export function summaries(payload: any): CookbookRecipe[] {
  const body = payload?.data ?? payload
  const list = Array.isArray(body) ? body : body?.items ?? body?.recipes ?? body?.results ?? []
  return list.map((item: any) => {
    const r = item.recipe ?? item
    const slug = r.slug ?? r.id ?? (typeof r.api_url === "string" ? r.api_url.split("/").filter(Boolean).at(-1) : null) ?? r.name
    return { ...r, slug, name: r.name ?? r.title ?? String(slug).replace(/-/g, " "), image_url: r.image_url ?? r.images?.thumb }
  }).filter((r: CookbookRecipe) => r.slug)
}

function minutes(value: string | number | undefined): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null
  if (!value) return null
  const text = value.toLowerCase().trim()
  if (/^\d+(\.\d+)?$/.test(text)) return Number(text)
  const hours = text.match(/(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)\b/)
  const mins = text.match(/(\d+(?:\.\d+)?)\s*(?:minutes?|mins?|m)\b/)
  return hours || mins ? Number(hours?.[1] ?? 0) * 60 + Number(mins?.[1] ?? 0) : null
}

export function recipeDetails(recipe: CookbookRecipe): Details {
  const prep = minutes(recipe.prep_time)
  const cook = minutes(recipe.cook_time)
  const total = prep == null && cook == null ? null : (prep ?? 0) + (cook ?? 0)
  const steps = recipe.method?.length
  const mixes = recipe.masalas?.length ?? 0
  // A transparent estimate based on the number of steps and separate spice mixes.
  const level = steps == null ? null : steps >= 10 || mixes >= 3 ? "Advanced" : steps >= 6 || mixes >= 2 ? "Medium" : "Easy"
  return { minutes: total, level, chapter: recipe.chapter, main_ingredients: recipe.main_ingredients }
}

export function readDetails(): Record<string, Details> { return readStored(DETAILS_KEY, {}) }
export function saveDetails(details: Record<string, Details>) { storeValue(DETAILS_KEY, details) }
export function readViews(): Record<string, number> { return readStored(VIEWS_KEY, {}) }
export function recordView(slug: string) {
  const views = readViews()
  views[slug] = (views[slug] ?? 0) + 1
  storeValue(VIEWS_KEY, views)
}

// Recognizable dishes provide an editorial starting order until local views accumulate.
const popular = ["butter chicken", "biryani", "dal makhani", "paneer tikka", "chana masala", "samosa", "palak paneer", "tandoori chicken", "dosa", "rajma", "aloo gobi", "masala chai", "kheer", "pani puri", "roti", "khichdi"]
export function popularityScore(recipe: CookbookRecipe, views: Record<string, number>) {
  const name = `${recipe.name} ${recipe.subtitle ?? ""}`.toLowerCase()
  const index = popular.findIndex((namePart) => name.includes(namePart))
  return (views[recipe.slug] ?? 0) * 100 + (index < 0 ? 0 : popular.length - index)
}

export function mealCategory(recipe: CookbookRecipe, details?: Details): string {
  const text = `${recipe.chapter ?? details?.chapter ?? ""} ${recipe.name} ${recipe.subtitle ?? ""}`.toLowerCase()
  if (/blend|paste/.test(recipe.kind ?? "")) return "Spice blends & pastes"
  if (/drink|beverage|chai|lassi|juice|sherbet/.test(text)) return "Drinks"
  if (/chutney|pickle|relish|achar/.test(text)) return "Chutneys & pickles"
  if (/dessert|sweet|kheer|halwa|laddu|ladoo|kulfi|barfi|jalebi/.test(text)) return "Sweets"
  if (/snack|starter|samosa|pakora|puri|chaat|bhajiya/.test(text)) return "Snacks & starters"
  if (/bread|roti|naan|paratha|chapati|kulcha/.test(text)) return "Breads"
  if (/rice|biryani|pulao|pilaf|khichdi/.test(text)) return "Rice"
  if (/soup|rasam|shorba/.test(text)) return "Soups"
  if (/fish|prawn|shrimp|crab|seafood|lobster|mackerel|salmon/.test(text)) return "Seafood"
  if (/\bdal\b|\bdhal\b|lentil|chana|rajma|lentils/.test(text)) return "Lentils & legumes"
  return "Main dishes"
}
