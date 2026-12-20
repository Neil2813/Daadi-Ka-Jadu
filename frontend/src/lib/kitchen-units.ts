import type { Ingredient } from "@/lib/schema"

// Approximate grams per millilitre. A katori here means a 150 ml bowl.
// Only suggest conversions for ingredients with a known approximate density.
const densities: Array<[RegExp, number]> = [
  [/\b(salt)\b/i, 1.2],
  [/\b(sugar)\b/i, 0.85],
  [/\b(oil|ghee)\b/i, 0.9],
  [/\b(water|milk|yogurt|curd|dahi)\b/i, 1],
  [/\b(flour|atta|maida|besan)\b/i, 0.55],
  [/\b(rice)\b/i, 0.8],
  [/\b(cumin|jeera|mustard seeds)\b/i, 0.45],
  [/\b(turmeric|haldi|coriander powder|chilli powder|chili powder|garam masala)\b/i, 0.5],
]

export function quantityProvenance(ingredient: Ingredient): { label: "Exact" | "Estimated" | "Assumed"; detail: string } {
  const evidence = ingredient.sourcePhrase || ingredient.quantitySource
  if (ingredient.reviewStatus === "confirmed" && ingredient.quantityType === "exact") {
    return { label: "Exact", detail: "Confirmed by the cook" }
  }
  if (ingredient.quantityType === "exact" && (evidence || ingredient.reviewStatus === "confirmed")) {
    return { label: "Exact", detail: evidence || "Confirmed by the cook" }
  }
  if (ingredient.quantityType === "estimated" && (evidence || ingredient.reviewStatus === "confirmed")) {
    return { label: "Estimated", detail: evidence || "Reviewed estimate" }
  }
  return { label: "Assumed", detail: evidence || "No verified quantity source" }
}

export function kitchenEquivalent(qty: string | number | null | undefined, unit: string | null | undefined, name: string): string | null {
  if (qty == null || !unit || !/^\d+(?:\.\d+)?$/.test(String(qty).trim())) return null
  const normalized = unit.trim().toLowerCase()
  const grams = Number(qty) * (["g", "gram", "grams"].includes(normalized) ? 1 : ["kg", "kilogram", "kilograms"].includes(normalized) ? 1000 : NaN)
  if (!Number.isFinite(grams) || grams <= 0) return null
  const density = densities.find(([pattern]) => pattern.test(name))?.[1]
  if (!density) return null
  const ml = grams / density
  const size = ml >= 75 ? 150 : ml >= 12 ? 15 : 5
  const amount = ml / size
  if (amount < 0.1) return null
  const rounded = Math.round(amount * 4) / 4
  if (rounded <= 0) return null
  const fraction: Record<number, string> = { 0.25: "¼", 0.5: "½", 0.75: "¾" }
  const whole = Math.floor(rounded)
  const part = fraction[rounded - whole] ?? ""
  const value = `${whole || (part ? "" : 0)}${part}`
  const measure = size === 150 ? "katori" : size === 15 ? "tbsp" : "tsp"
  return `~${value} ${measure}${measure === "katori" && rounded > 1 ? "s" : ""}`
}
