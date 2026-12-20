import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import type { RecipeData } from "@/lib/schema"
import { IngredientQuantity } from "@/components/ingredient-quantity"
import { compareIngredients } from "@/lib/compare-recipes"

type Hit = { _id: string; title: string }

export function FamilyVariations({ recipe }: { recipe: RecipeData }) {
  const [query, setQuery] = useState(recipe.title)
  const [hits, setHits] = useState<Hit[]>([])
  const [other, setOther] = useState<RecipeData | null>(null)
  const [error, setError] = useState("")
  useEffect(() => {
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      fetch(`/api/recipes/collection?q=${encodeURIComponent(query)}`, { signal: controller.signal })
        .then(async (res) => { if (!res.ok) throw new Error("Could not search family recipes."); return res.json() as Promise<{ recipes: Hit[] }> })
        .then((data) => { if (!controller.signal.aborted) setHits(data.recipes.filter((item) => item._id !== recipe._id)) })
        .catch((err) => { if (!controller.signal.aborted) setError(err.message) })
    }, 250)
    return () => { window.clearTimeout(timer); controller.abort() }
  }, [query, recipe._id])
  async function compare(id: string) {
    setError("")
    try {
      const res = await fetch(`/api/recipes/${encodeURIComponent(id)}`)
      if (!res.ok) throw new Error("Could not load this variation.")
      setOther((await res.json()).recipe)
    } catch (err) { setError(err instanceof Error ? err.message : "Could not load this variation.") }
  }
  return <section className="vayu-card space-y-3">
    <h2>Compare family variations</h2>
    <p className="vayu-muted text-sm">Find another saved version to compare ingredients and family notes.</p>
    <label className="block text-sm">Search family recipes
      <input className="mt-1 block w-full rounded-lg border bg-card p-2" value={query} onChange={(e) => { setQuery(e.target.value); setError("") }} />
    </label>
    {!!hits.length ? <div className="flex flex-wrap gap-2">{hits.map((hit) =>
      <button key={hit._id} className="vayu-pill" onClick={() => void compare(hit._id)}>{hit.title}</button>)}</div>
      : <p className="vayu-muted text-sm">No other saved versions found. Try a shorter dish name.</p>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {other && <><div className="overflow-x-auto"><table className="w-full text-left text-sm">
      <thead><tr><th className="p-2">Ingredient</th><th className="p-2">{recipe.title}</th><th className="p-2">{other.title}</th><th className="p-2">Difference</th></tr></thead>
      <tbody>{compareIngredients(recipe.ingredients, other.ingredients).map((row, i) => <tr key={i} className="border-t">
        <th className="p-2">{row.name}</th><td className="p-2">{row.left}</td><td className="p-2">{row.right}</td>
        <td className="p-2">{row.difference !== "Same amount" ? <span className="vayu-tag">{row.difference}</span> : row.difference}</td>
      </tr>)}</tbody>
    </table></div>
    <div className="grid gap-3 sm:grid-cols-2">{[recipe, other].map((version, i) => <div key={i} className="rounded-xl border p-3">
      <h3 className="font-bold">{version.title}</h3><p className="vayu-muted text-sm">{version.taughtBy ?? "Family version"}</p>
      {version.story && <p className="my-2 text-sm">{version.story}</p>}
      <ul className="my-3 space-y-2">{version.ingredients.map((item, j) => <li key={j}><IngredientQuantity ingredient={item} displayName={item.name} /></li>)}</ul>
      <Link className="text-sm underline" to={`/recipes/${version._id}`}>Open version</Link>
    </div>)}</div></>}
  </section>
}
