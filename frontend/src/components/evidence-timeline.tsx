import { useEffect, useMemo, useRef, useState } from "react"
import type { Ingredient, RecipeData } from "@/lib/schema"

type Event = { time: number; end?: number | null; label: string; ingredient?: number; vague?: boolean }
type Estimate = { qty: string | null; unit: string | null; explanation: string; time: number; gestureVisible?: boolean | null }

function captureFrame(video: HTMLVideoElement) {
  if (!video.videoWidth) throw new Error("The video frame is not ready.")
  const canvas = document.createElement("canvas")
  canvas.width = Math.min(video.videoWidth, 768)
  canvas.height = Math.round(canvas.width * video.videoHeight / video.videoWidth)
  const context = canvas.getContext("2d")
  if (!context) throw new Error("Could not capture this frame.")
  context.drawImage(video, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL("image/jpeg", 0.8)
}

function seekFrame(video: HTMLVideoElement, seconds: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) { reject(new Error("Scan cancelled.")); return }
    if (Math.abs(video.currentTime - seconds) < 0.01 && video.readyState >= 2) { resolve(); return }
    const finish = (error?: Error) => {
      window.clearTimeout(timer); video.removeEventListener("seeked", ready); signal.removeEventListener("abort", abort)
      if (error) reject(error); else resolve()
    }
    const ready = () => finish()
    const abort = () => finish(new Error("Scan cancelled."))
    const timer = window.setTimeout(() => finish(new Error("Video seek timed out.")), 8000)
    video.addEventListener("seeked", ready, { once: true })
    signal.addEventListener("abort", abort, { once: true })
    video.currentTime = seconds
  })
}

export function EvidenceTimeline({ recipe, mimeType, onSave }: {
  recipe: RecipeData; mimeType?: string; onSave: (ingredients: Ingredient[]) => Promise<void>
}) {
  const media = useRef<HTMLMediaElement | null>(null)
  const [duration, setDuration] = useState(0)
  const [time, setTime] = useState(0)
  const [selected, setSelected] = useState<number | null>(null)
  const [estimate, setEstimate] = useState<Estimate | null>(null)
  const [busy, setBusy] = useState(false)
  const [scanProgress, setScanProgress] = useState<string | null>(null)
  const [scanResult, setScanResult] = useState("")
  const [matches, setMatches] = useState<Array<{ ingredient: number; estimate: Estimate }>>([])
  const scanRequest = useRef<AbortController | null>(null)
  useEffect(() => () => scanRequest.current?.abort(), [])
  const [error, setError] = useState("")
  const events = useMemo(() => [
    ...recipe.ingredients.flatMap((item, i): Event[] => item.startSec == null ? [] : [{
      time: item.startSec, end: item.endSec, label: item.name, ingredient: i,
      vague: /thod|itna|jitna|swaad|taste|little|handful|chutki|थोड़|इतना|जितन|स्वाद|चुटकी/i.test(item.sourcePhrase ?? ""),
    }]),
    ...recipe.steps.flatMap((step, i): Event[] => step.startSec == null ? [] : [{
      time: step.startSec, end: step.endSec, label: `Step ${i + 1}`,
    }]),
  ].sort((a, b) => a.time - b.time), [recipe])
  const video = mimeType?.startsWith("video/") ?? false
  const limit = Math.max(duration, ...events.map((event) => event.end ?? event.time), 0)
  const active = selected ?? events.find((event) => event.ingredient != null && time >= event.time && time <= (event.end ?? event.time + 1))?.ingredient ?? null

  function seek(seconds: number, ingredient?: number) {
    if (media.current) { media.current.pause(); media.current.currentTime = seconds }
    setTime(seconds); setSelected(ingredient ?? null); setEstimate(null); setError("")
  }
  function metadata() {
    if (media.current && Number.isFinite(media.current.duration)) setDuration(media.current.duration)
  }
  function updateTime() {
    if (!media.current) return
    setTime(media.current.currentTime)
    if (!media.current.paused) { setSelected(null); setEstimate(null) }
  }
  async function inspect() {
    const element = media.current as HTMLVideoElement | null
    if (!element?.videoWidth || active == null) { setError("Select an ingredient and wait for the video frame to load."); return }
    setBusy(true); setError(""); setEstimate(null)
    try {
      element.pause()
      const response = await fetch(`/api/recipes/${recipe._id}/visual-estimate`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ingredientIndex: active, time: element.currentTime, image: captureFrame(element) }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error ?? "Frame estimate failed.")
      setEstimate(data as Estimate)
    } catch (err) { setError(err instanceof Error ? err.message : "Frame estimate failed.") }
    finally { setBusy(false) }
  }
  async function scanGestures() {
    const element = media.current as HTMLVideoElement | null
    if (!element?.videoWidth) { setError("Wait for the video to load."); return }
    const candidates = events.filter((event) => event.vague && event.ingredient != null).slice(0, 6)
    if (!candidates.length) { setError("No timed vague phrases were found."); return }
    const controller = new AbortController()
    scanRequest.current = controller
    element.pause(); setMatches([]); setError(""); setEstimate(null); setScanResult("")
    let found = 0
    try {
      for (const [i, event] of candidates.entries()) {
        setScanProgress(`Checking ${i + 1} of ${candidates.length} frames`)
        await seekFrame(element, event.time, controller.signal)
        const response = await fetch(`/api/recipes/${recipe._id}/visual-estimate`, {
          method: "POST", headers: { "Content-Type": "application/json" }, signal: controller.signal,
          body: JSON.stringify({ ingredientIndex: event.ingredient, time: event.time, image: captureFrame(element) }),
        })
        const result = await response.json() as Estimate & { error?: string }
        if (!response.ok) throw new Error(result.error ?? "Frame scan failed.")
        if (result.gestureVisible && event.ingredient != null) {
          found++
          setMatches((old) => [...old, { ingredient: event.ingredient!, estimate: { ...result, time: event.time } }])
        }
      }
      setScanResult(found ? `${found} possible gesture moments found. Review each frame.` : "No visible gestures found in the checked frames.")
    } catch (err) {
      if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Frame scan failed.")
    } finally {
      if (scanRequest.current === controller) { scanRequest.current = null; setScanProgress(null) }
    }
  }
  async function confirm() {
    if (active == null || !estimate?.qty) return
    setBusy(true); setError("")
    try {
      await onSave(recipe.ingredients.map((item, i) => i !== active ? item : {
        ...item, qty: estimate.qty, unit: estimate.unit, quantityType: "estimated", reviewStatus: "confirmed",
        visualStartSec: estimate.time, visualEndSec: estimate.time,
        history: [...(item.history ?? []), { qty: String(item.qty ?? ""), unit: item.unit, quantityType: item.quantityType,
          changedAt: new Date().toISOString(), evidence: `Cook confirmed frame estimate at ${estimate.time.toFixed(1)}s` }],
      }))
      setEstimate(null)
    } catch (err) { setError(err instanceof Error ? err.message : "Could not save the estimate.") }
    finally { setBusy(false) }
  }
  if (!mimeType || !recipe.memoId) return null
  const src = `/api/memos/${recipe.memoId}/audio`
  const scanning = scanProgress !== null
  const props = { controls: !scanning, preload: "metadata" as const, src, onLoadedMetadata: metadata, onTimeUpdate: updateTime }
  return <section className="vayu-card space-y-3">
    <h2>Recipe evidence timeline</h2>
    <p className="vayu-muted text-sm">Scrub the recording or choose a spoken ingredient. Vague phrases flag moments to inspect.</p>
    {video ? <video {...props} ref={(el) => { media.current = el }} playsInline className="max-h-80 w-full rounded-xl bg-[#334155]" />
      : <audio {...props} ref={(el) => { media.current = el }} className="w-full" />}
    {limit > 0 && <label className="block text-sm">Recording position · {time.toFixed(1)}s
      <input disabled={scanning} className="block w-full accent-primary" type="range" min={0} max={limit} step={0.1} value={time}
        onChange={(e) => seek(Number(e.target.value))} /></label>}
    <div className="flex flex-wrap gap-2">{events.map((event, i) => <button disabled={scanning} key={i} type="button" className="vayu-pill"
      onClick={() => seek(event.time, event.ingredient)}>{event.time.toFixed(1)}s · {event.label}{event.vague ? " · Vague phrase" : ""}</button>)}</div>
    {!events.length && <p className="vayu-muted text-sm">No aligned timestamps are available for this recording.</p>}
    {video && events.some((event) => event.vague) && <div className="space-y-2">
      <button className="vayu-pill" disabled={scanning} onClick={() => void scanGestures()}>Find possible gestures</button>
      <p className="vayu-muted text-xs">Checks up to six frames near vague phrases with Groq. Review every match.</p>
      {scanProgress && <div className="flex items-center gap-2"><p role="status" className="text-sm">{scanProgress}</p>
        <button className="vayu-pill" onClick={() => scanRequest.current?.abort()}>Cancel scan</button></div>}
      {scanResult && <p role="status" className="text-sm">{scanResult}</p>}
      {matches.map((match, i) => <button key={i} disabled={scanning} className="vayu-pill" onClick={() => {
        seek(match.estimate.time, match.ingredient); setEstimate(match.estimate)
      }}>Inspect {recipe.ingredients[match.ingredient]?.name} · {match.estimate.time.toFixed(1)}s</button>)}
    </div>}
    {video && active != null && <div className="space-y-2">
      <p className="text-sm">Inspect the frame for {recipe.ingredients[active]?.name}. A visual estimate needs a visible scale.</p>
      <button className="vayu-pill" disabled={busy || scanning} onClick={() => void inspect()}>{busy ? "Inspecting…" : "Estimate from frame"}</button>
      {estimate && <p className="text-sm">{estimate.qty ? `${estimate.qty} ${estimate.unit ?? ""} · ` : "No reliable quantity · "}{estimate.explanation}</p>}
      {estimate?.qty && <button className="vayu-action" disabled={busy} onClick={() => void confirm()}>Confirm as estimate</button>}
    </div>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
  </section>
}
