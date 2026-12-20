import type { RecipeRecord } from "@/lib/db"

const aliases: Record<string, string> = {
  onions: "onion", tomatoes: "tomato", potatoes: "potato", aloo: "potato",
  pyaaz: "onion", pyaz: "onion", tamatar: "tomato", jeera: "cumin", dhania: "coriander",
  haldi: "turmeric", ghee: "ghee", chilies: "chilli", chili: "chilli", chillies: "chilli",
  paneer: "paneer", peas: "pea", garlic: "garlic", ginger: "ginger",
}

export function normalizeIngredient(value: string) {
  return value.toLowerCase().normalize("NFKC").replace(/[^\p{L}\p{M}\p{N} ]/gu, " ")
    .trim().split(/\s+/).map((word) => aliases[word] ?? word).join(" ")
    .replace(/\s+/g, " ")
}

export function pantryMatch(recipe: RecipeRecord, pantry: string[]) {
  const available = pantry.map(normalizeIngredient).filter(Boolean)
  const missing: string[] = []
  const matched: string[] = []
  for (const ingredient of recipe.ingredients) {
    const name = normalizeIngredient(ingredient.name)
    const found = available.some((item) => name === item || name.split(" ").includes(item) || item.split(" ").includes(name))
    ;(found ? matched : missing).push(ingredient.name)
  }
  return { matched, missing, score: recipe.ingredients.length ? matched.length / recipe.ingredients.length : 0 }
}
