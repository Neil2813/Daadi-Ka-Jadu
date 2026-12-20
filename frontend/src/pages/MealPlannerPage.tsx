import { useEffect, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { archiveForPantry, parseMinutes, searchDishes, type DishHit } from "@/lib/planner-recipes"
import { COOKBOOK_API, cookbookFetch } from "@/lib/cookbook"
import { buildSchedule, type PlanDish } from "@/lib/festival-schedule"

const units = ["g", "kg", "ml", "l", "tsp", "tbsp", "cup", "piece"] as const
type PantryRow = { name: string; qty: string; unit: typeof units[number] }
type Requirement = { name: string; requiredQty: number | null; unit: string | null; missingQty: number | null; status: "available" | "missing" | "check" }
type Plan = { id: string; title: string; servings: number; requirements: Requirement[]; score: number; missing: number }
const festivals = {
  "Makar Sankranti": ["til ladoo", "khichdi", "jaggery"],
  Lohri: ["makki", "sarson", "gajar halwa"],
  "Family gathering": ["biryani", "paneer", "kheer"],
}
function dishPath(id: string) {
  return id.startsWith("archive:") ? "/old-cookbook/" + encodeURIComponent(id.slice(8)) : "/recipes/" + encodeURIComponent(id)
}
export function MealPlannerPage() {
  const [params, setParams] = useSearchParams()
  const festivalTab = params.get("tab") === "festival"
  return <main className="vayu-page"><div className="vayu-container space-y-5 py-6">
    <header className="vayu-heading"><h1>Meal planner</h1><p>Plan a meal from your pantry or coordinate a celebration.</p></header>
    <nav className="flex gap-2" aria-label="Planner type">
      <button className={festivalTab ? "vayu-pill" : "vayu-action"} onClick={() => setParams({ tab: "pantry" })}>Pantry planner</button>
      <button className={festivalTab ? "vayu-action" : "vayu-pill"} onClick={() => setParams({ tab: "festival" })}>Festival planner</button>
    </nav>
    {festivalTab ? <FestivalPlanner /> : <PantryPlanner />}
  </div></main>
}
function PantryPlanner() {
  const [rows, setRows] = useState<PantryRow[]>([{ name: "", qty: "", unit: "g" }])
  const [servings, setServings] = useState(4)
  const [plans, setPlans] = useState<Plan[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  function update(index: number, patch: Partial<PantryRow>) { setRows((old) => old.map((r, i) => i === index ? { ...r, ...patch } : r)) }
  async function plan(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError(""); setPlans(null)
    const pantry = rows.filter((r) => r.name.trim()).map((r) => ({ name: r.name.trim(), qty: r.qty ? Number(r.qty) : null, unit: r.unit }))
    if (!pantry.length || pantry.some((r) => r.qty !== null && (!Number.isFinite(r.qty) || r.qty <= 0))) {
      setError("Enter an ingredient and a positive quantity, or leave quantity blank."); setBusy(false); return
    }
    let archive: Awaited<ReturnType<typeof archiveForPantry>> = []
    let archiveError = false
    try { archive = await archiveForPantry(pantry.map((r) => r.name)) } catch { archiveError = true }
    try {
      const response = await fetch("/api/recipes/plan/pantry", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pantry, servings, archive }) })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error ?? "Could not plan meals.")
      setPlans(data.plans)
      if (archiveError) setError("The archive was unavailable. Showing saved family recipes only.")
    } catch (err) { setError(err instanceof Error ? err.message : "Could not plan meals.") }
    finally { setBusy(false) }
  }
  return <section className="vayu-card space-y-4">
    <h2>What is in your pantry?</h2>
    <p className="vayu-muted text-sm">Enter ingredients and amounts. Leave amounts blank when you are unsure. Archive suggestions are shortlisted from the cookbook’s main ingredients.</p>
    <form className="space-y-3" onSubmit={(e) => void plan(e)}>
      {rows.map((row, i) => <div key={i} className="grid grid-cols-[1fr_5rem_5rem_auto] gap-2">
        <input aria-label="Ingredient name" className="min-w-0 rounded-lg border bg-card p-2" placeholder="e.g. onion" value={row.name} onChange={(e) => update(i, { name: e.target.value })} />
        <input aria-label="Available quantity" type="number" min="0.01" step="any" className="min-w-0 rounded-lg border bg-card p-2" placeholder="Qty" value={row.qty} onChange={(e) => update(i, { qty: e.target.value })} />
        <select aria-label="Unit" className="rounded-lg border bg-card p-2" value={row.unit} onChange={(e) => update(i, { unit: e.target.value as PantryRow["unit"] })}>{units.map((u) => <option key={u}>{u}</option>)}</select>
        <button type="button" className="vayu-pill" onClick={() => setRows(rows.filter((_, j) => i !== j))} aria-label="Remove ingredient">×</button>
      </div>)}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="vayu-pill" onClick={() => setRows([...rows, { name: "", qty: "", unit: "g" }])}>Add ingredient</button>
        <label className="text-sm">Servings <input type="number" min={1} max={100} className="ml-2 w-16 rounded-lg border p-2" value={servings} onChange={(e) => setServings(Number(e.target.value))} /></label>
        <button className="vayu-action" disabled={busy}>{busy ? "Finding meals…" : "Suggest meals"}</button>
      </div>
    </form>
    {error && <p role="status" className="text-sm text-destructive">{error}</p>}
    {plans && <div className="space-y-3"><h2>Suggested meals</h2>
      {!plans.length && <p>No matching recipes found. Try another ingredient.</p>}
      {plans.map((p) => <article key={p.id} className="rounded-xl border p-3 space-y-2">
        <Link className="font-bold underline" to={dishPath(p.id)}>{p.title}</Link>
        <p className="vayu-muted text-sm">{Math.round(p.score * 100)}% of ingredients available · {p.missing} missing or short · {p.servings} servings</p>
        <ul className="text-sm">{p.requirements.map((r, i) => <li key={i}>
          {r.name} · {r.status === "available" ? "Available" : r.status === "check" ? "Check quantity or unit" : "Need " + (r.missingQty != null ? r.missingQty + " " + (r.unit ?? "") : "quantity unspecified")}
        </li>)}</ul>
      </article>)}
    </div>}
  </section>
}
function FestivalPlanner() {
  const [festival, setFestival] = useState<keyof typeof festivals>(() => {
    try {
      const saved = localStorage.getItem("daadi-festival-occasion-v1")
      return saved && saved in festivals ? saved as keyof typeof festivals : "Makar Sankranti"
    } catch { return "Makar Sankranti" }
  })
  const [query, setQuery] = useState("")
  const [hits, setHits] = useState<DishHit[]>([])
  const [dishes, setDishes] = useState<PlanDish[]>(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem("daadi-festival-dishes-v1") ?? "[]")
      return Array.isArray(saved) ? saved.filter((d): d is PlanDish => d && typeof d.id === "string" &&
        typeof d.title === "string" && typeof d.path === "string" && d.path.startsWith("/") && !d.path.startsWith("//") &&
        Number.isFinite(d.prep) && d.prep >= 0 && Number.isFinite(d.cook) && d.cook >= 0) : []
    } catch { return [] }
  })
  const [serveAt, setServeAt] = useState(() => {
    try {
      const saved = localStorage.getItem("daadi-festival-time-v1")
      if (saved && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(saved) && Number.isFinite(new Date(saved).getTime())) return saved
    } catch { /* Browser storage may be disabled. */ }
    const d = new Date(); d.setHours(13, 0, 0, 0)
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
  })
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const [adding, setAdding] = useState<string | null>(null)
  useEffect(() => {
    try { localStorage.setItem("daadi-festival-dishes-v1", JSON.stringify(dishes)) } catch { /* Browser storage may be disabled. */ }
  }, [dishes])
  useEffect(() => {
    try {
      localStorage.setItem("daadi-festival-occasion-v1", festival)
      localStorage.setItem("daadi-festival-time-v1", serveAt)
    } catch { /* Browser storage may be disabled. */ }
  }, [festival, serveAt])
  useEffect(() => {
    if (!query.trim()) { setHits([]); return }
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      setLoading(true); setError("")
      searchDishes(query, controller.signal).then((r) => { if (!controller.signal.aborted) setHits(r) })
        .catch((err) => { if (!controller.signal.aborted) setError(err.message) })
        .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    }, 300)
    return () => { controller.abort(); window.clearTimeout(timer) }
  }, [query])
  async function add(hit: DishHit) {
    if (dishes.some((d) => d.id === hit.id)) return
    setAdding(hit.id)
    let { prep, cook } = hit
    if (hit.id.startsWith("archive:") && (prep == null || cook == null)) {
      try {
        const response = await cookbookFetch(COOKBOOK_API + "/recipes/" + encodeURIComponent(hit.id.slice(8)))
        const data = await response.json()
        const recipe = data.recipe ?? data.data ?? data
        prep = parseMinutes(recipe.prep_time)
        cook = parseMinutes(recipe.cook_time)
      } catch { setError("Recipe timing unavailable. Starting estimates can be edited below.") }
    }
    setDishes((old) => old.some((d) => d.id === hit.id) ? old : [...old, { ...hit, prep: prep ?? 15, cook: cook ?? 20 }])
    setAdding(null)
  }
  function update(id: string, field: "prep" | "cook", value: number) {
    setDishes((old) => old.map((d) => d.id === id ? { ...d, [field]: Math.max(0, Math.min(1440, value || 0)) } : d))
  }
  function move(index: number, direction: number) {
    setDishes((old) => {
      const next = [...old]
      const target = index + direction
      if (target < 0 || target >= next.length) return old
      ;[next[index], next[target]] = [next[target], next[index]]
      return next
    })
  }
  const time = new Date(serveAt).getTime()
  const tasks = Number.isFinite(time) ? buildSchedule(dishes, time) : []
  return <section className="vayu-card space-y-4">
    <h2>Festival meal planner</h2>
    <label className="block text-sm">Occasion
      <select className="ml-2 rounded-lg border bg-card p-2" value={festival} onChange={(e) => { setFestival(e.target.value as keyof typeof festivals); setQuery("") }}>
        {Object.keys(festivals).map((f) => <option key={f}>{f}</option>)}
      </select>
    </label>
    <div className="flex flex-wrap gap-2">{festivals[festival].map((term) => <button key={term} className="vayu-pill" onClick={() => setQuery(term)}>Find {term}</button>)}</div>
    <label className="block text-sm">Search dishes
      <input className="mt-1 block w-full rounded-lg border bg-card p-2" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search family recipes and the archive" />
    </label>
    {loading && <p role="status">Searching…</p>}
    {error && <p role="alert">{error}</p>}
    <div className="flex flex-wrap gap-2">{hits.map((hit) => <button key={hit.id} className="vayu-pill" disabled={adding !== null || dishes.some((d) => d.id === hit.id)} onClick={() => void add(hit)}>{adding === hit.id ? "Adding…" : "+ " + hit.title}</button>)}</div>
    <h2>Meal and timing</h2>
    {!dishes.length && <p className="vayu-muted text-sm">Choose a dish above to build your schedule.</p>}
    {dishes.map((dish, index) => <div key={dish.id} className="flex flex-wrap items-center gap-3 rounded-xl border p-3">
      <Link className="font-semibold underline" to={dish.path}>{dish.title}</Link>
      {(["prep", "cook"] as const).map((field) => <label key={field} className="text-sm">{field} min
        <input type="number" min={0} max={1440} className="ml-1 w-16 rounded border p-1" value={dish[field]} onChange={(e) => update(dish.id, field, Number(e.target.value))} /></label>)}
      <button className="vayu-pill" disabled={index === 0} onClick={() => move(index, -1)} aria-label={"Move " + dish.title + " earlier"}>↑</button>
      <button className="vayu-pill" disabled={index === dishes.length - 1} onClick={() => move(index, 1)} aria-label={"Move " + dish.title + " later"}>↓</button>
      <button className="vayu-pill" onClick={() => setDishes(dishes.filter((d) => d.id !== dish.id))}>Remove</button>
    </div>)}
    <label className="block text-sm">Serve at <input type="datetime-local" className="ml-2 rounded-lg border bg-card p-2" value={serveAt} onChange={(e) => setServeAt(e.target.value)} /></label>
    {!!tasks.length && <div className="space-y-2"><h2>Preparation schedule</h2>
      <p className="vayu-muted text-sm">Assumes one cook working sequentially. Missing timings start at 15 minutes prep and 20 minutes cooking. Adjust the minutes and use the arrows to change dish order. The plan is saved in this browser.</p>
      <ol className="space-y-1">{tasks.map((task, i) => <li key={i} className="rounded-lg border p-2 text-sm">
        {new Date(task.start).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })} – {new Date(task.end).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} · {task.task} {task.dish}
      </li>)}</ol>
    </div>}
  </section>
}
