import { useEffect, useState } from "react"
import type { JournalEntry } from "@/components/cooking-journal"

export function JournalSuggestions({ recipeKey }: { recipeKey: string }) {
  const [entries, setEntries] = useState<JournalEntry[]>([])
  const [dismissed, setDismissed] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    setEntries([]); setDismissed(false)
    fetch("/api/journal/" + encodeURIComponent(recipeKey), { signal: controller.signal })
      .then((r) => r.ok ? r.json() : null)
      .then((data) => { if (data && !controller.signal.aborted) setEntries(data.entries.filter((entry: JournalEntry) => entry.adjustments?.trim())) })
      .catch(() => undefined)
    return () => controller.abort()
  }, [recipeKey])
  const latest = entries[0]
  if (!latest || dismissed) return null
  return <section className="vayu-card space-y-2">
    <h2>From your last cook</h2>
    <p className="vayu-muted text-sm">{new Date(latest.createdAt).toLocaleDateString()}{latest.servings ? " · " + latest.servings + " servings" : ""}</p>
    <p className="whitespace-pre-wrap">{latest.adjustments}</p>
    <button className="vayu-pill" onClick={() => setDismissed(true)}>Dismiss suggestion</button>
  </section>
}
