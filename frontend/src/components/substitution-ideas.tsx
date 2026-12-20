import type { Ingredient, RecipeData } from "@/lib/schema"
import { suggestedSwap } from "@/lib/cooking-guide"

export function SubstitutionIdeas({ ingredients, substitutions, factor = 1 }: {
  ingredients: Ingredient[]; substitutions?: RecipeData["substitutions"]; factor?: number
}) {
  const options = ingredients.flatMap((item) => {
    const swap = suggestedSwap(item.name)
    return swap ? [{ name: item.name, ...swap }] : []
  })
  if (!options.length && !substitutions?.length) return null
  return <details className="vayu-card">
    <summary className="cursor-pointer font-semibold">Ingredient substitution ideas</summary>
    <p className="vayu-muted my-2 text-sm">Optional alternatives can change taste and texture. Check allergies and the recipe before substituting.</p>
    <ul className="space-y-2">{options.map((item, i) => <li key={i} className="rounded-xl border p-3 text-sm">
      <strong>{item.name} · {item.alternative}</strong><p>{item.note}</p>
    </li>)}</ul>
    {!!substitutions?.length && <ul className="mt-2 space-y-2">{substitutions.map((swap, i) => {
      const original = ingredients.find((item) => item.name.toLowerCase().includes(swap.insteadOf.toLowerCase()))
      const qty = original?.unit === "g" ? Number(original.qty) : NaN
      const grams = Number.isFinite(qty) && qty > 0 && swap.gramsPerGram ? Math.round(qty * factor * swap.gramsPerGram * 10) / 10 : null
      return <li key={i} className="rounded-xl border p-3 text-sm">
        <strong>{swap.insteadOf} → {swap.use}</strong> <span className="vayu-tag">{swap.diet}</span>
        {grams != null && <p>Approximate replacement · {grams} g</p>}
        {swap.tip && <p>{swap.tip}</p>}<p className="vayu-muted text-xs">Decent Cookbooks suggestion</p>
      </li>
    })}</ul>}
  </details>
}
