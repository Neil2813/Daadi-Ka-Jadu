import type { Ingredient } from "@/lib/schema"
import { kitchenEquivalent, quantityProvenance } from "@/lib/kitchen-units"
import { scaledQuantity } from "@/components/servings"

export function IngredientQuantity({ ingredient, factor = 1, displayName, displayUnit }: {
  ingredient: Ingredient; factor?: number; displayName?: string; displayUnit?: string | null
}) {
  const qty = scaledQuantity(ingredient.qty, factor)
  const equivalent = kitchenEquivalent(qty, ingredient.unit, ingredient.name)
  const provenance = quantityProvenance(ingredient)
  return <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
    <strong>{[qty, displayUnit === undefined ? ingredient.unit : displayUnit].filter(Boolean).join(" ") || "To taste"}</strong>
    {displayName && <span>{displayName}</span>}
    {equivalent && <span className="text-sm text-muted-foreground" title="Approximate kitchen measure. A katori is assumed to hold 150 ml.">{equivalent}</span>}
    <span className="rounded-full border border-current/25 px-2 py-0.5 text-xs font-medium text-muted-foreground" title={provenance.detail}>{provenance.label}</span>
    {ingredient.sourcePhrase && <span className="text-xs italic text-muted-foreground">
      {provenance.label === "Exact" && ingredient.reviewStatus !== "confirmed" ? "from" : "original words"} “{ingredient.sourcePhrase}”
    </span>}
    {ingredient.quantitySource && <span className="text-xs text-muted-foreground">{ingredient.quantitySource}</span>}
    {ingredient.startSec != null && ingredient.sourcePhrase && <span className="rounded-full border border-current/25 px-2 py-0.5 text-xs text-muted-foreground">Live recording</span>}
  </span>
}
