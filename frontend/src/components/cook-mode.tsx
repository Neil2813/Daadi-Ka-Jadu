import { useEffect, useMemo, useRef, useState } from "react"
import { Link } from "react-router-dom"
import { ArrowLeft } from "lucide-react"
import { LANGUAGES, type Language, type Localization, type RecipeData } from "@/lib/schema"
import { Button } from "@/components/ui/button"
import { baseServings, scaledQuantity, ServingControl } from "@/components/servings"
import { IngredientQuantity } from "@/components/ingredient-quantity"
import { stepSensoryCue } from "@/lib/sensory-cue"
import { seasoningFactor } from "@/lib/cooking-guide"
import { CookingCheckpoint } from "@/components/cooking-checkpoint"
import { SubstitutionIdeas } from "@/components/substitution-ideas"
import { CookingJournal } from "@/components/cooking-journal"
import { JournalSuggestions } from "@/components/journal-suggestions"
import { HandsFreeControls } from "@/components/hands-free-controls"
import { saveCook, savedCooks } from "@/lib/offline-cooks"

type Scope = "step" | "ingredients" | "recipe" | "original"

function CookBackLink({ to }: { to: string }) {
  return <Link className="cook-back-link" to={to}>
    <span className="cook-back-icon" aria-hidden="true"><ArrowLeft size={16} strokeWidth={2} /></span>
    <span>Back to recipe</span>
  </Link>
}

export function CookMode({ recipe, mimeType, archive = false, backPath, heat = 0, offline = false }: {
  recipe: RecipeData; mimeType?: string; archive?: boolean; backPath?: string; heat?: number; offline?: boolean
}) {
  const [index, setIndex] = useState(0)
  const [language, setLanguage] = useState<Language>("en")
  const [translations, setTranslations] = useState<Partial<Record<Language, Localization>>>(recipe.localizations ?? {})
  const [servings, setServings] = useState(baseServings(recipe.servings))
  const [gentleSeasoning, setGentleSeasoning] = useState(false)
  const [adjustment, setAdjustment] = useState<{ step: number; advice: string } | null>(null)
  const [translating, setTranslating] = useState(false)
  const [translationAttempt, setTranslationAttempt] = useState(0)
  const [preparing, setPreparing] = useState<Scope | null>(null)
  const [playing, setPlaying] = useState<Scope | null>(null)
  const [autoRead, setAutoRead] = useState(false)
  const [error, setError] = useState("")
  const [provider, setProvider] = useState("")
  const [saveStatus, setSaveStatus] = useState("")
  const [savingOffline, setSavingOffline] = useState(false)
  const recipeKey = recipe._id === "winter-sample" ? "sample:winter-sample" : `${archive ? "archive" : "family"}:${recipe._id}`
  const offlineKey = recipeKey.replace(":", "-")
  const audio = useRef<HTMLAudioElement | null>(null)
  const request = useRef<AbortController | null>(null)
  const objectUrl = useRef<string | null>(null)
  const clipEnd = useRef<number | null>(null)
  const original = useMemo<Localization>(() => ({
    title: recipe.title,
    ingredients: recipe.ingredients.map(({ name, unit }) => ({ name, unit: unit ?? null })),
    steps: recipe.steps.map(({ instruction, sensoryCue }) => ({ instruction, sensoryCue: sensoryCue ?? null })),
  }), [recipe])
  const localized = language === "en" ? original : translations[language]
  const step = localized?.steps[index]
  const sourceStep = recipe.steps[index]
  const cue = step ? stepSensoryCue(step.instruction, step.sensoryCue) : null
  const factor = servings / baseServings(recipe.servings)
  const languageName = LANGUAGES.find(([code]) => code === language)?.[1] ?? language

  useEffect(() => {
    if (localized) { setTranslating(false); return }
    if (offline) { setTranslating(false); return }
    const controller = new AbortController()
    setTranslating(true); setError("")
    fetch(archive ? "/api/cookbook/localize" : `/api/recipes/${recipe._id}/localize`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(archive ? { language, recipe: original } : { language }), signal: controller.signal,
    }).then(async (response) => {
      const data = await response.json()
      if (!response.ok) throw new Error(data.error ?? "Translation failed.")
      if (!controller.signal.aborted) setTranslations((old) => ({ ...old, [language]: data.localization }))
    }).catch((err) => {
      if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Translation failed.")
    }).finally(() => { if (!controller.signal.aborted) setTranslating(false) })
    return () => controller.abort()
  }, [language, localized, recipe._id, archive, original, translationAttempt, offline])

  function stop() {
    request.current?.abort()
    audio.current?.pause()
    if (offline && "speechSynthesis" in window) window.speechSynthesis.cancel()
    if (objectUrl.current) { URL.revokeObjectURL(objectUrl.current); objectUrl.current = null }
    setPlaying(null); setPreparing(null); clipEnd.current = null
  }

  function narrationText(scope: Exclude<Scope, "original">) {
    if (!localized || !step) return ""
    const ingredients = localized.ingredients.map((item, i) =>
      [scaledQuantity(recipe.ingredients[i]?.qty, seasoningFactor(recipe.ingredients[i]?.name ?? "", factor, gentleSeasoning)), item.unit, item.name].filter(Boolean).join(" ")).join(". ")
    const instructions = localized.steps.map((s) => [s.instruction, s.sensoryCue].filter(Boolean).join(". ")).join(". ")
    if (scope === "ingredients") return ingredients
    if (scope === "recipe") return [localized.title, ingredients, instructions].join(". ")
    return [step.instruction, step.sensoryCue].filter(Boolean).join(". ")
  }

  async function narrate(scope: Exclude<Scope, "original">) {
    stop(); setError(""); setProvider("")
    const text = narrationText(scope)
    if (!text) return
    if (offline) {
      if (!("speechSynthesis" in window)) { setError("Local narration is unavailable on this device."); return }
      const voice = window.speechSynthesis.getVoices().find((v) => v.localService && v.lang.toLowerCase().split("-")[0] === language)
      if (!voice) { setError("No local voice is installed for this language."); return }
      const utterance = new SpeechSynthesisUtterance(text)
      utterance.voice = voice
      utterance.lang = voice.lang
      utterance.onend = () => setPlaying(null)
      utterance.onerror = (event) => {
        setPlaying(null)
        if (event.error !== "canceled" && event.error !== "interrupted") setError("Local narration failed.")
      }
      setProvider("Local device voice"); setPlaying(scope)
      window.speechSynthesis.speak(utterance)
      return
    }
    if (!audio.current) return
    const controller = new AbortController()
    request.current = controller
    setPreparing(scope)
    try {
      const response = await fetch(archive ? "/api/cookbook/narrate" : `/api/recipes/${recipe._id}/narrate`, {
        method: "POST", headers: { "Content-Type": "application/json" }, signal: controller.signal,
        body: JSON.stringify({ step: index, text, language }),
      })
      if (!response.ok) {
        const data = await response.json().catch(() => ({}))
        throw new Error(data.error ?? "Narration is unavailable.")
      }
      const blob = await response.blob()
      if (controller.signal.aborted || !audio.current) return
      const who = response.headers.get("X-Audio-Provider") ?? "elevenlabs"
      const spoken = response.headers.get("X-Spoken-Language") ?? language
      setProvider(who === "sarvam" && spoken === "hi" && language === "ur"
        ? "Sarvam · Hindi pronunciation approximation for Urdu" : who === "sarvam" ? "Sarvam fallback" : "ElevenLabs")
      objectUrl.current = URL.createObjectURL(blob)
      audio.current.src = objectUrl.current
      setPlaying(scope)
      await audio.current.play()
    } catch (err) {
      if (!controller.signal.aborted) { setPlaying(null); setError(err instanceof Error ? err.message : "Could not play narration.") }
    } finally { if (!controller.signal.aborted) setPreparing(null) }
  }

  useEffect(() => {
    stop(); setProvider(""); setError("")
    if (autoRead && localized) void narrate("step")
    return () => { request.current?.abort(); audio.current?.pause()
      if (offline && "speechSynthesis" in window) window.speechSynthesis.cancel()
      if (objectUrl.current) { URL.revokeObjectURL(objectUrl.current); objectUrl.current = null } }
    // Refresh narration when the selected step or language changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, language, localized, autoRead])

  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      if (["INPUT", "SELECT", "TEXTAREA", "BUTTON"].includes((event.target as HTMLElement)?.tagName)) return
      if (event.key === "ArrowRight") setIndex((i) => Math.min(i + 1, recipe.steps.length - 1))
      if (event.key === "ArrowLeft") setIndex((i) => Math.max(i - 1, 0))
    }
    window.addEventListener("keydown", keydown)
    return () => window.removeEventListener("keydown", keydown)
  }, [recipe.steps.length])

  function playOriginal() {
    if (playing === "original") { stop(); return }
    stop(); setError(""); setProvider("Original recording")
    if (!audio.current || sourceStep?.startSec == null) return
    audio.current.src = `/api/memos/${recipe.memoId}/audio`
    audio.current.currentTime = sourceStep.startSec
    clipEnd.current = sourceStep.endSec ?? null
    setPlaying("original")
    void audio.current.play().catch(() => { setPlaying(null); setError("Original recording could not be played.") })
  }

  if (!sourceStep) return <main className="vayu-page"><div className="vayu-container space-y-3 py-6"><CookBackLink to={backPath ?? `/recipes/${recipe._id}`} /><p>This recipe has no steps.</p></div></main>
  return <main className="vayu-page"><div className={archive ? "vayu-container flex flex-col gap-4 py-6" : "mx-auto flex min-h-[85vh] w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:px-8"}>
    <header className="space-y-3">
      <CookBackLink to={backPath ?? `/recipes/${recipe._id}`} />
      <h1 className="font-serif text-3xl font-bold">{localized?.title ?? recipe.title}</h1>
      <div className="flex flex-wrap items-center gap-3">
        <label className="text-sm">Cooking language <select className="ml-2 rounded-lg border bg-card p-2" value={language} onChange={(e) => setLanguage(e.target.value as Language)}>
          {LANGUAGES.filter(([code]) => !offline || code === "en" || translations[code]).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
        </select></label>
        {!offline && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={autoRead} onChange={(e) => setAutoRead(e.target.checked)} /> Auto-read</label>}
      </div>
      {offline ? <p className="text-xs text-muted-foreground">Offline recipe. Only saved translations and installed device voices are available.</p> : <>
        <p className="text-xs text-muted-foreground">Narration uses ElevenLabs with Sarvam fallback. Urdu fallback uses a Hindi pronunciation approximation.</p>
        <button className="vayu-pill" disabled={savingOffline} onClick={async () => {
          setSavingOffline(true); setSaveStatus("")
          try {
            await saveCook({ key: offlineKey, recipe: { ...recipe, localizations: translations }, archive, heat, backPath })
            setSaveStatus("Saved. Open Offline recipes to cook without a connection.")
          } catch (err) { setSaveStatus(err instanceof Error ? err.message : "Could not save offline.") }
          finally { setSavingOffline(false) }
        }}>{savingOffline ? "Saving…" : savedCooks().some((r) => r.key === offlineKey) ? "Update offline copy" : "Save offline"}</button>
        {saveStatus && <p role="status" className="text-sm">{saveStatus}</p>}
      </>}
    </header>
    <section aria-label="Step scrubber" className="space-y-2">
      <div className="flex justify-between text-sm text-muted-foreground"><label htmlFor="step-scrubber">Cooking progress</label><span>Step {index + 1} of {recipe.steps.length}</span></div>
      <input id="step-scrubber" type="range" min={0} max={Math.max(0, recipe.steps.length - 1)} value={index}
        aria-valuetext={`Step ${index + 1} of ${recipe.steps.length}`} onChange={(e) => setIndex(Number(e.target.value))}
        className="w-full accent-primary" />
    </section>
    <section className={archive ? `vayu-hero vayu-level-${heat} space-y-4` : "vayu-card space-y-4"}>
      <p className="vayu-tag inline-block">Step {index + 1} of {recipe.steps.length}</p>
      {translating ? <p>Translating to {languageName}…</p> : step ? <>
        <p className="font-serif text-3xl leading-snug sm:text-4xl">{step.instruction}</p>
        <p className="rounded-xl bg-muted/50 p-3 text-sm"><strong>Sensory cue</strong> · {cue
          ? <>{cue.text} <span className="text-xs text-muted-foreground">({cue.source})</span></>
          : "No cue recorded for this step."}</p>
      </> : <>
        <p className="text-sm">Translation unavailable. Showing English.</p>
        <p className="font-serif text-3xl leading-snug sm:text-4xl">{sourceStep.instruction}</p>
        {sourceStep.sensoryCue && <p className="rounded-xl bg-muted/50 p-3 text-sm">{sourceStep.sensoryCue}</p>}
        {!offline && <button className="text-sm underline" onClick={() => setTranslationAttempt((n) => n + 1)}>Retry translation</button>}
      </>}
      <div className="flex flex-wrap gap-2">
        {(["step", "ingredients", "recipe"] as const).map((scope) => <Button key={scope} variant={scope === "step" ? "default" : "outline"}
          disabled={!localized || translating || preparing !== null} onClick={() => { if (playing === scope) stop(); else void narrate(scope) }}>
          {preparing === scope ? "Preparing…" : playing === scope ? "Stop audio" : scope === "step" ? "Read step" : scope === "ingredients" ? "Read ingredients" : "Read full recipe"}
        </Button>)}
        {!offline && !archive && sourceStep.startSec != null && <Button variant="outline" onClick={playOriginal}>{playing === "original" ? "Stop original" : "Play original words"}</Button>}
      </div>
      {provider && <p className="text-xs text-muted-foreground">{provider}</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </section>
    <audio ref={audio} onEnded={() => setPlaying(null)} onTimeUpdate={() => {
      if (clipEnd.current != null && audio.current && audio.current.currentTime >= clipEnd.current) { audio.current.pause(); clipEnd.current = null; setPlaying(null) }
    }} />
    <HandsFreeControls language={language} paused={playing !== null || preparing !== null} onCommand={(command) => {
      if (command === "next") setIndex((i) => Math.min(i + 1, recipe.steps.length - 1))
      else void narrate(command === "repeat" ? "step" : "ingredients")
    }} />
    {mimeType?.startsWith("video/") && <details className="text-sm"><summary>Original cooking video</summary><video controls playsInline className="mt-2 max-h-64 w-full" src={`/api/memos/${recipe.memoId}/audio`} /></details>}
    <ServingControl value={servings} onChange={setServings} />
    {factor !== 1 && <label className="vayu-card flex items-start gap-3 text-sm">
      <input type="checkbox" checked={gentleSeasoning} onChange={(e) => setGentleSeasoning(e.target.checked)} />
      <span><strong>Start seasoning gently</strong><br />Use 75% of the scaled salt and ground spices as a starting point, then adjust to taste.</span>
    </label>}
    {factor !== 1 && <p className="vayu-muted text-sm">Cooking time may change with pan size and volume. Check the sensory cue before advancing.</p>}
    {adjustment && index > adjustment.step && <section className="vayu-card space-y-2" role="status">
      <h2>Adjustment from step {adjustment.step + 1}</h2><p className="text-sm">{adjustment.advice}</p>
      <button className="vayu-pill" onClick={() => setAdjustment(null)}>Adjustment done</button>
    </section>}
    {!offline && <CookingCheckpoint key={index} instruction={sourceStep.instruction}
      onAdjustment={(advice) => setAdjustment(advice ? { step: index, advice } : null)} />}
    {!offline && index === 0 && <JournalSuggestions recipeKey={recipeKey} />}
    <section className="vayu-card space-y-2">
      <h2 className="font-semibold">Ingredients</h2>
      <ul className="grid gap-3 sm:grid-cols-2">{(localized?.ingredients ?? original.ingredients).map((item, i) => recipe.ingredients[i] && <li key={i}>
        <IngredientQuantity ingredient={seasoningFactor(recipe.ingredients[i].name, factor, gentleSeasoning) !== factor
          ? { ...recipe.ingredients[i], quantityType: "unknown", quantitySource: "Adjusted starting amount" } : recipe.ingredients[i]}
          factor={seasoningFactor(recipe.ingredients[i].name, factor, gentleSeasoning)} displayName={item.name} displayUnit={item.unit} />
      </li>)}</ul>
    </section>
    <SubstitutionIdeas ingredients={recipe.ingredients} substitutions={recipe.substitutions} factor={factor} />
    <nav className="flex items-center justify-between gap-3">
      <Button variant="outline" disabled={index === 0} onClick={() => setIndex(index - 1)}>← Previous</Button>
      {index < recipe.steps.length - 1 ? <Button onClick={() => setIndex(index + 1)}>Next →</Button> :
        <Button nativeButton={false} render={<Link to={backPath ?? `/recipes/${recipe._id}`} />}>Finish</Button>}
    </nav>
    {!offline && index === recipe.steps.length - 1 && <CookingJournal recipeKey={recipeKey} servings={servings} />}
  </div></main>
}
