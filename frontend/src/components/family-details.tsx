import { useState } from "react"
import type { RecipeData } from "@/lib/schema"
import { Button } from "@/components/ui/button"

export function FamilyDetails({ recipe, onSave }: { recipe: RecipeData; onSave: (recipe: RecipeData) => void }) {
  const [editing, setEditing] = useState(false)
  const [values, setValues] = useState({ taughtBy: "", region: "", occasion: "", diet: "" })
  const [error, setError] = useState("")
  const [saving, setSaving] = useState(false)
  const fields = [
    ["taughtBy", "Family member"], ["region", "Region"], ["occasion", "Occasion"], ["diet", "Diet"],
  ] as const
  function start() {
    setValues({ taughtBy: recipe.taughtBy ?? "", region: recipe.region ?? "", occasion: recipe.occasion ?? "", diet: recipe.diet ?? "" })
    setError(""); setEditing(true)
  }
  async function save() {
    setSaving(true); setError("")
    try {
      const response = await fetch(`/api/recipes/${recipe._id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(Object.entries(values).map(([key, value]) => [key, value.trim() || null]))),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error ?? "Could not save details.")
      onSave(data.recipe); setEditing(false)
    } catch (err) { setError(err instanceof Error ? err.message : "Could not save details.") }
    finally { setSaving(false) }
  }
  return <section className="vayu-card space-y-3">
    <h2 className="font-heading text-xl font-semibold">Family cookbook details</h2>
    {editing ? <>
      <div className="grid gap-3 sm:grid-cols-2">{fields.map(([key, label]) => <label key={key} className="space-y-1 text-sm">
        <span>{label}</span>
        <input className="w-full rounded-lg border bg-card p-2" value={values[key]} onChange={(e) => setValues({ ...values, [key]: e.target.value })} />
      </label>)}</div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex gap-2"><Button disabled={saving} onClick={() => void save()}>Save details</Button><Button variant="ghost" onClick={() => setEditing(false)}>Cancel</Button></div>
    </> : <>
      <div className="flex flex-wrap gap-2">{fields.filter(([key]) => recipe[key]).map(([key, label]) =>
        <span key={key} className="vayu-tag">{label} · {recipe[key]}</span>)}</div>
      <Button variant="outline" onClick={start}>Edit details</Button>
    </>}
  </section>
}
