import type { Ingredient } from "@/lib/schema"

const nameKey = (name: string) => name.toLowerCase().normalize("NFKC").trim().replace(/\s+/g, " ")
const amount = (i?: Ingredient) => i ? [i.qty, i.unit].filter((v) => v != null && v !== "").join(" ") || "Amount unspecified" : "Not included"
export function compareIngredients(left: Ingredient[], right: Ingredient[]) {
  const grouped = new Map<string, { left: Ingredient[]; right: Ingredient[] }>()
  for (const [side, items] of [["left", left], ["right", right]] as const) {
    for (const item of items) {
      const key = nameKey(item.name)
      if (!grouped.has(key)) grouped.set(key, { left: [], right: [] })
      grouped.get(key)![side].push(item)
    }
  }
  return [...grouped.values()].map((group) => {
    const a = group.left.map(amount).join(" + ") || "Not included"
    const b = group.right.map(amount).join(" + ") || "Not included"
    return { name: (group.left[0] ?? group.right[0]).name, left: a, right: b,
      difference: !group.left.length ? "Only in second version" : !group.right.length ? "Only in first version" : a !== b ? "Amount differs" : "Same amount" }
  }).sort((a, b) => Number(a.difference === "Same amount") - Number(b.difference === "Same amount"))
}
