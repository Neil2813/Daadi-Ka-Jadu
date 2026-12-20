import { useState } from "react"
import { Link, useParams } from "react-router-dom"
import { CookMode } from "@/components/cook-mode"
import { removeCook, savedCooks } from "@/lib/offline-cooks"

export function OfflinePage() {
  const [items, setItems] = useState(savedCooks)
  const [error, setError] = useState("")
  return <main className="vayu-page"><div className="vayu-container space-y-4 py-6">
    <header className="vayu-heading"><h1>Offline Cook Mode</h1><p>Recipes saved in this browser are available without a connection.</p></header>
    {!items.length && <p className="vayu-card">Open a recipe in Cook Mode while online and choose Save offline.</p>}
    {items.map((item) => <section key={item.key} className="vayu-card flex flex-wrap items-center justify-between gap-3">
      <div><h2>{item.recipe.title}</h2><p className="vayu-muted text-sm">Saved {new Date(item.savedAt).toLocaleDateString()}</p></div>
      <div className="flex gap-2"><Link className="vayu-action" to={"/offline-cook/" + encodeURIComponent(item.key)}>Start cooking</Link>
        <button className="vayu-pill" onClick={() => { try { removeCook(item.key); setItems(savedCooks()) } catch { setError("Could not remove this saved recipe.") } }}>Remove</button></div>
    </section>)}
    {error && <p role="alert">{error}</p>}
  </div></main>
}
export function OfflineCookPage() {
  const { key } = useParams()
  const item = savedCooks().find((entry) => entry.key === key)
  if (!item) return <main className="vayu-page"><div className="vayu-container py-6"><p>Saved recipe not found.</p><Link className="vayu-pill" to="/offline">Offline recipes</Link></div></main>
  return <CookMode recipe={item.recipe} archive={item.archive} heat={item.heat} backPath="/offline" offline />
}
