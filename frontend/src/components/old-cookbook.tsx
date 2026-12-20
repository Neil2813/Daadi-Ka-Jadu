import { useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { ChevronDown, CookingPot, Fish, Flame, Leaf, Search, SlidersHorizontal, Soup, Wheat, Wine } from "lucide-react"
import { CookbookPhoto } from "@/components/cookbook-photo"
import {
  COOKBOOK_API, cookbookFetch, mealCategory, popularityScore, readDetails,
  readViews, recipeDetails, saveDetails, summaries,
  type CookbookRecipe,
} from "@/lib/cookbook"

const CATEGORIES = ["Main dishes", "Snacks & starters", "Breads", "Rice", "Soups", "Seafood", "Lentils & legumes", "Chutneys & pickles", "Sweets", "Drinks", "Spice blends & pastes"]
const DIETS = ["Herbivorous", "Vegetarian", "Vegan", "Pescatarian", "Non vegetarian"]
const TIMES = ["Under 15 min", "15–30 min", "30–60 min", "Over 60 min"]
const LEVELS = ["Easy", "Medium", "Advanced"]
const TILES = [
  { label: "Main dishes", icon: CookingPot }, { label: "Herbivorous", icon: Leaf },
  { label: "Rice", icon: Wheat }, { label: "Chutneys & pickles", icon: Soup },
  { label: "Drinks", icon: Wine },
]

function dietMatches(diet: string | undefined, filter: string) {
  if (!filter) return true
  const value = (diet ?? "").toLowerCase()
  if (filter === "Herbivorous") return value === "vegetarian" || value === "vegan"
  if (filter === "Vegetarian") return value === "vegetarian" || value === "vegan"
  if (filter === "Pescatarian") return ["pescatarian", "vegetarian", "vegan"].includes(value)
  if (filter === "Non vegetarian") return ["omnivore", "pescatarian", "non-vegetarian", "non vegetarian"].includes(value)
  return value === filter.toLowerCase()
}

function timeMatches(minutes: number | null | undefined, filter: string) {
  if (!filter) return true
  if (minutes == null) return false
  if (filter === "Under 15 min") return minutes < 15
  if (filter === "15–30 min") return minutes >= 15 && minutes <= 30
  if (filter === "30–60 min") return minutes > 30 && minutes <= 60
  return minutes > 60
}

export function OldCookbook() {
  const [recipes, setRecipes] = useState<CookbookRecipe[]>([])
  const [details, setDetails] = useState(readDetails)
  const [views, setViews] = useState(readViews)
  const [sharedViews, setSharedViews] = useState(false)
  const [query, setQuery] = useState(() => new URLSearchParams(window.location.search).get("q") ?? "")
  const [suggestionsOpen, setSuggestionsOpen] = useState(false)
  const [filterOpen, setFilterOpen] = useState(false)
  const [diet, setDiet] = useState("")
  const [category, setCategory] = useState("")
  const [time, setTime] = useState("")
  const [level, setLevel] = useState("")
  const [sort, setSort] = useState("Popular picks")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [detailError, setDetailError] = useState<string | null>(null)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [visibleCount, setVisibleCount] = useState(50)
  const [reload, setReload] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    fetch("/api/cookbook/popularity", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Popularity unavailable")
        return response.json() as Promise<{ views: Record<string, number> }>
      })
      .then((data) => { if (!controller.signal.aborted) { setViews(data.views); setSharedViews(true) } })
      .catch(() => { if (!controller.signal.aborted) setSharedViews(false) })
    return () => controller.abort()
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError(null)
    setRecipes([])
    async function loadCatalog() {
      let url: string | null = `${COOKBOOK_API}/recipes?offset=0&limit=50`
      const seenPages = new Set<string>()
      try {
        while (url && !seenPages.has(url)) {
          seenPages.add(url)
          const response = await cookbookFetch(url, controller.signal)
          const data = await response.json()
          const body = data.data ?? data
          const page = summaries(body)
          if (controller.signal.aborted) return
          setRecipes((current) => {
            const merged = new Map(current.map((recipe) => [recipe.slug, recipe]))
            page.forEach((recipe) => merged.set(recipe.slug, recipe))
            return [...merged.values()]
          })
          const next = body.next
          url = next == null || next === false ? null : typeof next === "number"
            ? `${COOKBOOK_API}/recipes?offset=${next}&limit=50`
            : new URL(String(next), `${COOKBOOK_API}/recipes`).href
        }
      } catch (err) {
        if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Could not load cookbook")
      } finally { if (!controller.signal.aborted) setLoading(false) }
    }
    void loadCatalog()
    return () => controller.abort()
  }, [reload])

  const candidates = useMemo(() => {
    const q = query.trim().toLowerCase()
    return recipes.filter((recipe) => {
      const text = `${recipe.name} ${recipe.subtitle ?? ""} ${(recipe.main_ingredients ?? []).join(" ")} ${(details[recipe.slug]?.main_ingredients ?? []).join(" ")}`.toLowerCase()
      return (!q || text.includes(q)) && dietMatches(recipe.diet, diet) && (!category || mealCategory(recipe, details[recipe.slug]) === category)
    })
  }, [recipes, query, diet, category, details])

  // Time and cooking level are available on the full recipe. Fetch only when needed.
  const needsDetails = Boolean(time || level || sort === "Quickest first")
  const candidateSlugs = useMemo(() => candidates.map((recipe) => recipe.slug), [candidates])
  const slugKey = candidateSlugs.join("\n")
  useEffect(() => {
    if (!needsDetails || loading) { setProgress(null); return }
    const controller = new AbortController()
    const cache = readDetails()
    const slugs = slugKey ? slugKey.split("\n") : []
    const pending = slugs.filter((slug) => !cache[slug])
    let done = slugs.length - pending.length
    let failed = false
    setDetailError(null)
    setProgress({ done, total: slugs.length })
    async function enrich() {
      for (let i = 0; i < pending.length && !controller.signal.aborted; i += 4) {
        const batch = pending.slice(i, i + 4)
        await Promise.all(batch.map(async (slug) => {
          try {
            const response = await cookbookFetch(`${COOKBOOK_API}/recipes/${encodeURIComponent(slug)}`, controller.signal)
            const data = await response.json()
            cache[slug] = recipeDetails(data.recipe ?? data.data ?? data)
          } catch { if (!controller.signal.aborted) failed = true }
          done += 1
        }))
        if (controller.signal.aborted) return
        saveDetails(cache)
        setDetails({ ...cache })
        setProgress({ done, total: slugs.length })
      }
      if (!controller.signal.aborted && failed) setDetailError("Some recipe details could not be loaded. Change the filters to retry.")
    }
    void enrich()
    return () => controller.abort()
  }, [needsDetails, loading, slugKey])

  const results = useMemo(() => {
    return candidates.filter((recipe) => {
      const detail = details[recipe.slug]
      return timeMatches(detail?.minutes, time) && (!level || detail?.level === level)
    }).sort((a, b) => {
      if (sort === "Quickest first") {
        const diff = (details[a.slug]?.minutes ?? Infinity) - (details[b.slug]?.minutes ?? Infinity)
        if (Number.isFinite(diff) && diff !== 0) return diff
        if (details[a.slug]?.minutes != null && details[b.slug]?.minutes == null) return -1
        if (details[a.slug]?.minutes == null && details[b.slug]?.minutes != null) return 1
      }
      if (sort === "A to Z") return a.name.localeCompare(b.name)
      return popularityScore(b, views) - popularityScore(a, views) || a.name.localeCompare(b.name)
    })
  }, [candidates, details, time, level, sort, views])
  const suggestions = query.trim() ? recipes.filter((recipe) => `${recipe.name} ${recipe.subtitle ?? ""}`.toLowerCase().includes(query.trim().toLowerCase())).sort((a, b) => popularityScore(b, views) - popularityScore(a, views)).slice(0, 8) : []
  const featured = [...recipes].sort((a, b) => popularityScore(b, views) - popularityScore(a, views) || a.name.localeCompare(b.name)).slice(0, 4)
  const active = [diet, category, time, level].filter(Boolean).length

  function clearFilters() { setDiet(""); setCategory(""); setTime(""); setLevel(""); setVisibleCount(50) }
  function changeCategory(value: string) { setCategory(value); setVisibleCount(50) }

  return <div className="space-y-5">
    <div className="relative flex flex-wrap gap-3">
      <div className="relative min-w-0 flex-1" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setSuggestionsOpen(false) }}>
        <Search className="pointer-events-none absolute left-4 top-3 size-5 text-[#5f6e82]"/>
        <input type="search" aria-label="Search recipes" value={query} onChange={(event) => { setQuery(event.target.value); setSuggestionsOpen(true); setVisibleCount(50) }} onFocus={() => setSuggestionsOpen(true)} onKeyDown={(event) => { if (event.key === "Escape") setSuggestionsOpen(false) }} placeholder="Search Indian recipes" className="h-11 w-full rounded-full border border-[#dfe6ef] bg-white pr-4 pl-12 text-[#3d4a5c]"/>
        {suggestionsOpen && suggestions.length > 0 && <ul className="vayu-card absolute z-30 mt-2 max-h-80 w-full overflow-auto !p-1">{suggestions.map((recipe) => <li key={recipe.slug}><Link to={"/old-cookbook/" + encodeURIComponent(recipe.slug)} className="block rounded-xl px-3 py-2 hover:bg-[#f4f7fb]">{recipe.name}<span className="ml-2 text-xs text-[#5f6e82]">{recipe.subtitle}</span></Link></li>)}</ul>}
      </div>
      <button type="button" aria-expanded={filterOpen} onClick={() => setFilterOpen(!filterOpen)} className="vayu-pill"><SlidersHorizontal size={18}/> Filter {active ? "(" + active + ")" : ""} <ChevronDown size={16}/></button>
      {filterOpen && <div className="vayu-card absolute right-0 top-14 z-20 grid w-full max-w-xl gap-4 shadow-lg sm:grid-cols-2">
        {([{ label: "Diet", value: diet, options: DIETS, set: setDiet }, { label: "Dish type", value: category, options: CATEGORIES, set: setCategory }, { label: "Total time", value: time, options: TIMES, set: setTime }, { label: "Cooking level", value: level, options: LEVELS, set: setLevel }]).map((field) => <label key={field.label} className="space-y-1 text-sm font-semibold">{field.label}<select value={field.value} onChange={(event) => { field.set(event.target.value); setVisibleCount(50) }} className="mt-1 block w-full rounded-xl border border-[#dfe6ef] bg-white px-3 py-2 font-normal"><option value="">Any {field.label.toLowerCase()}</option>{field.options.map((option) => <option key={option}>{option}</option>)}</select></label>)}
        <div className="flex justify-between sm:col-span-2"><button className="vayu-pill" onClick={clearFilters}>Clear filters</button><button className="vayu-action" onClick={() => setFilterOpen(false)}>Done</button></div>
      </div>}
    </div>
    {error && <div role="alert" className="vayu-card"><p>{error}</p><button className="vayu-pill mt-3" onClick={() => setReload(reload + 1)}>Retry</button></div>}
    {featured.length > 0 && !query && !active && <section className="grid gap-4 lg:grid-cols-[1.55fr_1fr]">
      <Link to={"/old-cookbook/" + encodeURIComponent(featured[0].slug)} className="vayu-hero">
        <div className="flex items-center gap-4">
          {featured[0].kcal_per_portion != null && <div className="vayu-hero-badge shrink-0"><strong>{featured[0].kcal_per_portion}</strong><span>kcal / portion</span></div>}
          <div className="min-w-0"><p className="text-sm font-semibold">Featured recipe</p><h2 className="mt-1">{featured[0].name}</h2><p className="mt-1 text-sm">{featured[0].subtitle}</p></div>
        </div>
        <div className="vayu-hero-footer flex flex-wrap items-center justify-between gap-2 text-sm"><span className="font-semibold capitalize">{featured[0].diet ?? "Indian recipe"}</span><span>Open recipe →</span></div>
      </Link>
      <section className="vayu-card"><h2>Daadi&apos;s recommendations</h2><div className="mt-3 grid gap-2">{featured.slice(1).map((recipe) => <Link key={recipe.slug} to={"/old-cookbook/" + encodeURIComponent(recipe.slug)} className="flex items-center gap-3 rounded-xl border border-[#dfe6ef] p-3 hover:bg-[#f4f7fb]"><span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#eef7e3] text-[#334155]"><Soup size={22}/></span><span className="min-w-0 flex-1"><strong className="block truncate">{recipe.name}</strong><span className="block truncate text-sm text-[#5f6e82]">{recipe.subtitle}</span></span><span className="text-[#5f6e82]">›</span></Link>)}</div></section>
    </section>}
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-end gap-3"><select aria-label="Sort recipes" value={sort} onChange={(event) => { setSort(event.target.value); setVisibleCount(50) }} className="vayu-pill">{["Popular picks", "Quickest first", "A to Z"].map((option) => <option key={option}>{option}</option>)}</select></div>
      <div className="flex flex-wrap gap-2">{TILES.map(({ label, icon: TileIcon }) => <button key={label} aria-pressed={diet === label || category === label} onClick={() => { if (label === "Herbivorous") setDiet(diet === label ? "" : label); else changeCategory(category === label ? "" : label); setVisibleCount(50) }} className="vayu-pill"><TileIcon size={18}/>{label}</button>)}</div>
      {active > 0 && <div className="flex flex-wrap gap-2">{[diet, category, time, level].filter(Boolean).map((value) => <span key={value} className="vayu-tag">{value}</span>)}<button onClick={clearFilters} className="text-sm underline">Clear all</button></div>}
      {needsDetails && <p role="status" className="text-sm text-[#5f6e82]">{progress && progress.done < progress.total ? "Loading cooking details " + progress.done + " of " + progress.total + ". Results update as details arrive." : "Cooking details loaded where available."} Cooking level is estimated from steps and masala mixes.</p>}
      {detailError && <p role="alert">{detailError}</p>}
      <p className="text-sm text-[#5f6e82]">{results.length.toLocaleString()} recipes {loading ? "found so far" : "found"}</p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{results.slice(0, visibleCount).map((recipe) => {
        const heat = Math.max(0, Math.min(5, Math.round(recipe.heat_level ?? 0)))
        return <Link key={recipe.slug} to={"/old-cookbook/" + encodeURIComponent(recipe.slug)} className={"vayu-recipe-card vayu-level-" + heat}>
          <CookbookPhoto slug={recipe.slug} src={recipe.image_url} name={recipe.name} />
          <div className="flex items-start justify-between gap-2"><span className="text-lg font-extrabold tracking-tight">{recipe.name}</span><Soup size={22} className="shrink-0"/></div>
          <p className="text-sm">{recipe.subtitle}</p>
          <div className="mt-auto flex flex-wrap items-center gap-2"><span className="vayu-tag capitalize">{recipe.diet ?? "Diet unavailable"}</span>{recipe.heat_level != null && <span className="vayu-tag"><Flame size={14} className="mr-1"/> Heat {recipe.heat_level}/5</span>}</div>
          <div className="vayu-hero-footer flex flex-wrap justify-between gap-2 text-sm"><span className="vayu-number">{recipe.kcal_per_portion != null ? recipe.kcal_per_portion + " kcal" : ""}</span><span>{details[recipe.slug]?.minutes != null ? details[recipe.slug].minutes + " min" : ""}{details[recipe.slug]?.level ? " · " + details[recipe.slug].level : ""}</span></div>
        </Link>
      })}</div>
      {!results.length && !loading && !error && <p className="vayu-card text-sm">No recipes match the current filters or search.</p>}
      {loading && <p role="status" className="text-sm text-[#5f6e82]">Loading the full cookbook…</p>}
      {visibleCount < results.length && <button onClick={() => setVisibleCount(visibleCount + 50)} className="vayu-pill mx-auto">Show more</button>}
      <p className="text-xs text-[#5f6e82]">Recipes from <a className="underline" href="https://decentespresso.com/cookbooks/" target="_blank" rel="noreferrer">Decent Cookbooks</a></p>
    </section>
  </div>
}
