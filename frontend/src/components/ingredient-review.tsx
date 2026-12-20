import { useRef, useState } from "react"
import type { Ingredient } from "@/lib/schema"
import { IngredientQuantity } from "@/components/ingredient-quantity"
import { Button } from "@/components/ui/button"

type Estimate = { qty: string | null; unit: string | null; explanation: string }

export function IngredientReview({ ingredients, recipeId, memoId, mimeType, factor, onSave }: {
  ingredients: Ingredient[]; recipeId: string; memoId: string; mimeType?: string; factor: number;
  onSave: (ingredients: Ingredient[]) => Promise<void>
}) {
  const [selected, setSelected] = useState<number | null>(null)
  const [qty, setQty] = useState("")
  const [unit, setUnit] = useState("")
  const [exact, setExact] = useState(false)
  const [frame, setFrame] = useState<number | null>(null)
  const [estimate, setEstimate] = useState<Estimate | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const media = useRef<HTMLMediaElement | null>(null)
  const clipEnd = useRef<number | null>(null)
  const isVideo = mimeType?.startsWith("video/") ?? false
  const current = selected === null ? null : ingredients[selected]

  function open(index: number) {
    const ing = ingredients[index]
    setSelected(index); setQty(String(ing.qty ?? "")); setUnit(ing.unit ?? "")
    setExact(ing.quantityType === "exact"); setFrame(ing.visualStartSec ?? null)
    setEstimate(null); setError("")
  }
  function seekSource() {
    if (!media.current || current?.startSec == null) return
    media.current.currentTime = current.startSec
    clipEnd.current = current.endSec ?? null
    void media.current.play().catch(() => setError("Playback could not start."))
  }
  async function analyzeFrame() {
    const video = media.current as HTMLVideoElement | null
    if (!video?.videoWidth || selected === null) { setError("Play or seek to a video frame first."); return }
    setBusy(true); setError(""); setEstimate(null)
    try {
      video.pause()
      const time = video.currentTime
      const canvas = document.createElement("canvas")
      canvas.width = Math.min(video.videoWidth, 768)
      canvas.height = Math.round(canvas.width * video.videoHeight / video.videoWidth)
      const ctx = canvas.getContext("2d")
      if (!ctx) throw new Error("Could not capture the frame.")
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
      const response = await fetch(`/api/recipes/${recipeId}/visual-estimate`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ingredientIndex: selected, time, image: canvas.toDataURL("image/jpeg", 0.8) }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error ?? "Frame estimate failed.")
      setFrame(time); setEstimate(data as Estimate)
    } catch (err) { setError(err instanceof Error ? err.message : "Frame estimate failed.") }
    finally { setBusy(false) }
  }
  async function save() {
    if (selected === null || !current || !qty.trim()) return
    const updated = ingredients.map((ing, index) => index !== selected ? ing : {
      ...ing, qty: qty.trim(), unit: unit.trim() || null,
      quantityType: exact ? "exact" as const : "estimated" as const,
      reviewStatus: "confirmed" as const,
      visualStartSec: frame, visualEndSec: frame,
      history: [...(ing.history ?? []), { qty: String(ing.qty ?? ""), unit: ing.unit,
        quantityType: ing.quantityType, changedAt: new Date().toISOString(),
        evidence: frame != null ? `Cook reviewed video at ${frame.toFixed(1)}s` : "Cook reviewed quantity" }],
    })
    setBusy(true); setError("")
    try { await onSave(updated); setSelected(null) }
    catch (err) { setError(err instanceof Error ? err.message : "Could not save the quantity.") }
    finally { setBusy(false) }
  }

  return <section className="space-y-3">
    <h2 className="font-heading text-xl font-semibold">Ingredients</h2>
    <ul className="space-y-3 rounded-xl border bg-card p-4">
      {ingredients.map((ing, index) => <li key={index} className="flex flex-wrap items-center gap-2 text-sm sm:text-base">
        <IngredientQuantity ingredient={ing} factor={factor} displayName={ing.name} />
        {ing.reviewStatus === "confirmed" && <span className="vayu-tag">Cook reviewed</span>}
        {ing.startSec != null && <span className="text-xs text-muted-foreground">at {ing.startSec.toFixed(1)}s</span>}
        {ing.note && <span className="text-sm text-muted-foreground">({ing.note})</span>}
        <button type="button" className="ml-auto text-sm underline" onClick={() => open(index)}>Review</button>
        {!!ing.history?.length && <details className="w-full text-xs text-muted-foreground">
          <summary>Quantity history</summary>
          <ul>{ing.history.map((entry, i) => <li key={i}>
            Previously {[entry.qty, entry.unit].filter(Boolean).join(" ") || "unknown"} · {entry.evidence ?? "Edited"} · {new Date(entry.changedAt).toLocaleDateString()}
          </li>)}</ul>
        </details>}
      </li>)}
    </ul>
    {factor !== 1 && <p className="text-xs text-muted-foreground">Quantities are scaled from the original servings. Check seasoning to taste.</p>}
    {current && <div className="vayu-card space-y-3">
      <h3 className="font-semibold">Review {current.name}</h3>
      {current.sourcePhrase && <p className="text-sm">Original words · “{current.sourcePhrase}”</p>}
      {isVideo ? <video ref={(el) => { media.current = el }} onTimeUpdate={() => { if (clipEnd.current != null && media.current && media.current.currentTime >= clipEnd.current) { media.current.pause(); clipEnd.current = null } }} controls playsInline preload="metadata" className="max-h-64 w-full rounded-lg" src={`/api/memos/${memoId}/audio`} />
        : <audio ref={(el) => { media.current = el }} onTimeUpdate={() => { if (clipEnd.current != null && media.current && media.current.currentTime >= clipEnd.current) { media.current.pause(); clipEnd.current = null } }} controls preload="metadata" className="w-full" src={`/api/memos/${memoId}/audio`} />}
      {current.startSec != null && <button className="underline text-sm" onClick={seekSource}>Play source phrase</button>}
      {isVideo && <div className="space-y-2">
        <p className="text-sm text-muted-foreground">Seek to the ingredient in the video. A frame will be sent to Groq for a rough estimate.</p>
        <Button variant="outline" disabled={busy} onClick={() => void analyzeFrame()}>{busy ? "Estimating…" : "Estimate from this frame"}</Button>
        {estimate && <div className="space-y-2 text-sm">
          <p>{estimate.qty ? `${estimate.qty} ${estimate.unit ?? ""}` : "No reliable quantity found."} · {estimate.explanation}</p>
          {estimate.qty && <button className="underline" onClick={() => { setQty(estimate.qty ?? ""); setUnit(estimate.unit ?? ""); setExact(false) }}>Use estimate</button>}
        </div>}
      </div>}
      <div className="flex gap-2">
        <input aria-label="Quantity" className="min-w-0 rounded-lg border p-2" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="Quantity" />
        <input aria-label="Unit" className="min-w-0 rounded-lg border p-2" value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="Unit" />
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={exact} onChange={(e) => setExact(e.target.checked)} /> I know this is an exact quantity</label>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex gap-2">
        <Button disabled={!qty.trim() || busy} onClick={() => void save()}>Confirm quantity</Button>
        <Button variant="ghost" onClick={() => setSelected(null)}>Cancel</Button>
      </div>
    </div>}
  </section>
}
