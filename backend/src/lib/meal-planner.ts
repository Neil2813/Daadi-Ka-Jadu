import { normalizeIngredient } from "@/lib/collection"

export const units = ["g", "kg", "ml", "l", "tsp", "tbsp", "cup", "piece"] as const
export type PantryUnit = typeof units[number]
export type PantryItem = { name: string; qty: number | null; unit: PantryUnit }
const measures: Record<PantryUnit, [string, number]> = {
  g: ["mass", 1], kg: ["mass", 1000], ml: ["volume", 1], l: ["volume", 1000],
  tsp: ["volume", 5], tbsp: ["volume", 15], cup: ["volume", 240], piece: ["count", 1],
}
function unitOf(value: string | null | undefined): PantryUnit | null {
  const s = (value ?? "").trim().toLowerCase().replace(/\.$/, "")
  const aliases: Record<string, PantryUnit> = {
    gram: "g", grams: "g", gm: "g", kilogram: "kg", kilograms: "kg",
    milliliter: "ml", milliliters: "ml", litre: "l", liter: "l", litres: "l", liters: "l",
    teaspoon: "tsp", teaspoons: "tsp", tablespoon: "tbsp", tablespoons: "tbsp",
    cups: "cup", pieces: "piece", pc: "piece", pcs: "piece", each: "piece",
  }
  return units.includes(s as PantryUnit) ? s as PantryUnit : aliases[s] ?? (!s ? "piece" : null)
}
function quantity(value: number | string | null | undefined): number | null {
  if (typeof value === "number") return Number.isFinite(value) && value > 0 ? value : null
  const s = String(value ?? "").trim()
  const fraction = s.match(/^(\d+)\s*\/\s*(\d+)$/)
  const n = fraction ? Number(fraction[1]) / Number(fraction[2]) : /^\d+(\.\d+)?$/.test(s) ? Number(s) : NaN
  return Number.isFinite(n) && n > 0 ? n : null
}
const round = (n: number) => Math.round(n * 100) / 100
export type PlanningRecipe = { _id: string; title: string; servings?: number | string | null; ingredients: Array<{ name: string; qty?: number | string | null; unit?: string | null }> }
export function planRecipe(recipe: PlanningRecipe, pantry: PantryItem[], servings: number) {
  const base = quantity(recipe.servings)
  const stock = pantry.map((p) => ({ ...p, nameKey: normalizeIngredient(p.name), remaining: p.qty }))
  const requirements = recipe.ingredients.map((i) => {
    const nameKey = normalizeIngredient(i.name)
    const matches = stock.filter((p) => p.nameKey === nameKey)
    const unit = unitOf(i.unit)
    const q = quantity(i.qty)
    const requiredQty = q == null || base == null ? null : q * servings / base
    let missingQty: number | null = null
    let status: "available" | "missing" | "check" = "check"
    if (!matches.length) {
      status = "missing"
      missingQty = requiredQty == null ? null : round(requiredQty)
    } else if (requiredQty != null && unit) {
      let needed = requiredQty * measures[unit][1]
      for (const item of matches) {
        if (item.remaining == null || measures[unit][0] !== measures[item.unit][0]) continue
        const take = Math.min(needed, item.remaining * measures[item.unit][1])
        needed -= take
        item.remaining -= take / measures[item.unit][1]
      }
      const uncertain = matches.some((item) => item.remaining == null || measures[unit][0] !== measures[item.unit][0])
      missingQty = round(Math.max(0, needed) / measures[unit][1])
      status = missingQty === 0 ? "available" : uncertain ? "check" : "missing"
    }
    return { name: i.name, requiredQty: requiredQty == null ? null : round(requiredQty), unit: unit ?? i.unit ?? null, missingQty, status }
  })
  const available = requirements.filter((r) => r.status === "available").length
  const missing = requirements.filter((r) => r.status === "missing").length
  const matched = recipe.ingredients.filter((i) => stock.some((p) => p.nameKey === normalizeIngredient(i.name))).length
  return { id: recipe._id, title: recipe.title, servings, requirements, score: requirements.length ? available / requirements.length : 0, missing, matched }
}
