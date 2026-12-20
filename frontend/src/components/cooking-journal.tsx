import { useEffect, useState } from "react"

export type JournalEntry = { id: string; outcome: string; notes: string; adjustments?: string | null; servings: number | null; createdAt: string }
type Entry = JournalEntry

export function CookingJournal({ recipeKey, servings }: { recipeKey: string; servings?: number }) {
  const [entries, setEntries] = useState<Entry[]>([])
  const [outcome, setOutcome] = useState("Still learning")
  const [notes, setNotes] = useState("")
  const [adjustments, setAdjustments] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const url = `/api/journal/${encodeURIComponent(recipeKey)}`
  useEffect(() => {
    const controller = new AbortController()
    setEntries([]); setError("")
    fetch(url, { signal: controller.signal }).then(async (response) => {
      if (!response.ok) throw new Error("Could not load the cooking journal.")
      return response.json() as Promise<{ entries: Entry[] }>
    }).then((data) => { if (!controller.signal.aborted) setEntries(data.entries) })
      .catch((err) => { if (!controller.signal.aborted) setError(err.message) })
    return () => controller.abort()
  }, [url])
  async function save(event: React.FormEvent) {
    event.preventDefault()
    if (!notes.trim()) return
    setBusy(true); setError("")
    try {
      const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ outcome, notes, adjustments, servings: servings && Number.isInteger(servings) && servings <= 100 ? servings : null }) })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error ?? "Could not save the journal.")
      setEntries((previous) => [data.entry, ...previous]); setNotes(""); setAdjustments("")
    } catch (err) { setError(err instanceof Error ? err.message : "Could not save the journal.") }
    finally { setBusy(false) }
  }
  return <section className="vayu-card space-y-3">
    <h2>Cooking journal</h2>
    <p className="vayu-muted text-sm">Save what worked, what changed and what to try next time.</p>
    <form className="grid gap-3" onSubmit={(event) => void save(event)}>
      <label className="text-sm font-semibold">How did it turn out?
        <select className="mt-1 block rounded-lg border bg-card p-2" value={outcome} onChange={(e) => setOutcome(e.target.value)}>
          {["Loved it", "Needs adjustment", "Still learning"].map((value) => <option key={value}>{value}</option>)}
        </select></label>
      <label className="text-sm font-semibold">Notes
        <textarea className="mt-1 block w-full rounded-lg border bg-card p-2" maxLength={2000} required value={notes}
          onChange={(e) => setNotes(e.target.value)} placeholder="What did you change or notice?" /></label>
      <label className="text-sm font-semibold">Adjustments to try next time
        <textarea className="mt-1 block w-full rounded-lg border bg-card p-2" maxLength={1000} value={adjustments}
          onChange={(e) => setAdjustments(e.target.value)} placeholder="For example, toast the cumin for less time." /></label>
      <button className="vayu-action justify-self-start" disabled={busy || !notes.trim()}>Save journal entry</button>
    </form>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {!!entries.length && <ul className="space-y-2">{entries.map((entry) => <li key={entry.id} className="rounded-xl border p-3 text-sm">
      <strong>{entry.outcome}</strong> · {new Date(entry.createdAt).toLocaleDateString()}{entry.servings ? ` · ${entry.servings} servings` : ""}
      <p className="mt-1 whitespace-pre-wrap">{entry.notes}</p>
      {entry.adjustments && <p className="mt-1 whitespace-pre-wrap"><strong>Next time</strong> · {entry.adjustments}</p>}
    </li>)}</ul>}
  </section>
}
