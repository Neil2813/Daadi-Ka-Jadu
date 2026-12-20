import { useEffect, useState } from "react"
import { RecipeCard, type RecipeCardData } from "@/components/recipe-card"
import { Button } from "@/components/ui/button"

type Facet = "family" | "region" | "occasion" | "diet"
type Filters = Record<Facet, string> & { pantry: string; q: string }
type Result = {
  recipes: Array<RecipeCardData & { pantryMatch: { matched: string[]; missing: string[]; score: number } | null }>
  facets: Record<Facet, string[]>; total: number; nextOffset: number | null
}
const empty: Filters = { family: "", region: "", occasion: "", diet: "", pantry: "", q: "" }
const facets: Array<[Facet, string]> = [["family", "Family member"], ["region", "Region"], ["occasion", "Occasion"], ["diet", "Diet"]]

export function CollectionBrowser() {
  const [draft, setDraft] = useState<Filters>(empty)
  const [filters, setFilters] = useState<Filters>(empty)
  const [result, setResult] = useState<Result | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [offset, setOffset] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    const params = new URLSearchParams({ ...filters, offset: String(offset) })
    setLoading(true); setError("")
    fetch(`/api/recipes/collection?${params}`, { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json()
        if (!response.ok) throw new Error(data.error ?? "Could not load the collection.")
        return data as Result
      })
      .then((data) => { if (!controller.signal.aborted) setResult(data) })
      .catch((err) => { if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Could not load the collection.") })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [filters, offset])
  function apply() { setOffset(0); setFilters({ ...draft }) }
  return <div className="space-y-5">
    <form className="vayu-card space-y-4" onSubmit={(e) => { e.preventDefault(); apply() }}>
      <h2 className="font-serif text-xl font-bold">Family collections & pantry</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {facets.map(([key, label]) => <label key={key} className="space-y-1 text-sm">
          <span>{label}</span>
          <input list={`facet-${key}`} className="w-full rounded-lg border bg-card p-2" value={draft[key]}
            placeholder={`Any ${label.toLowerCase()}`} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })} />
          <datalist id={`facet-${key}`}>{result?.facets[key].map((v) => <option key={v} value={v} />)}</datalist>
        </label>)}
      </div>
      <label className="block space-y-1 text-sm"><span>Ingredients in your pantry</span>
        <input className="w-full rounded-lg border bg-card p-2" value={draft.pantry} placeholder="Onion, paneer, cumin"
          onChange={(e) => setDraft({ ...draft, pantry: e.target.value })} />
      </label>
      <label className="block space-y-1 text-sm"><span>Search this collection</span>
        <input className="w-full rounded-lg border bg-card p-2" value={draft.q} placeholder="Recipe or ingredient"
          onChange={(e) => setDraft({ ...draft, q: e.target.value })} />
      </label>
      <div className="flex gap-2"><Button type="submit">Find recipes</Button>
        <Button type="button" variant="ghost" onClick={() => { setDraft(empty); setFilters({ ...empty }); setOffset(0) }}>Clear</Button></div>
    </form>
    {error && <p role="alert" className="text-destructive">{error}</p>}
    {loading ? <p className="text-muted-foreground">Loading collection…</p> : result && <>
      <p className="text-sm text-muted-foreground">{result.total} recipes found</p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{result.recipes.map((recipe) =>
        <div key={recipe._id} className="space-y-2"><RecipeCard recipe={recipe} />
          {recipe.pantryMatch && <div className="px-2 text-sm text-muted-foreground">
            <p>{recipe.pantryMatch.matched.length} ingredients matched</p>
            <p>{recipe.pantryMatch.missing.length ? `Still needed · ${recipe.pantryMatch.missing.join(", ")}` : "All listed ingredients matched"}</p>
          </div>}
        </div>)}</div>
      <div className="flex gap-3">
        <Button variant="outline" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - 24))}>Previous</Button>
        <Button variant="outline" disabled={result.nextOffset == null} onClick={() => setOffset(result.nextOffset ?? 0)}>Next</Button>
      </div>
    </>}
  </div>
}
