import { useEffect, useRef, useState } from "react"
import type { Language } from "@/lib/schema"
import { commandExamples, matchVoiceCommand, speechLocales, type VoiceCommand } from "@/lib/voice-commands"

type ResultEvent = { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }
type Recognition = {
  lang: string; continuous: boolean; interimResults: boolean
  onresult: ((event: ResultEvent) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  start: () => void; abort: () => void
}
type SpeechWindow = Window & { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition }

export function HandsFreeControls({ language, paused, onCommand }: {
  language: Language; paused: boolean; onCommand: (command: VoiceCommand) => void
}) {
  const [enabled, setEnabled] = useState(false)
  const [status, setStatus] = useState("")
  const callback = useRef(onCommand)
  callback.current = onCommand
  const Constructor = (window as SpeechWindow).SpeechRecognition ?? (window as SpeechWindow).webkitSpeechRecognition
  useEffect(() => {
    if (!enabled || paused || !Constructor) return
    const recognition = new Constructor()
    let active = true
    let timer: number | undefined
    recognition.lang = speechLocales[language]
    recognition.continuous = true
    recognition.interimResults = false
    recognition.onresult = (event) => {
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (!event.results[i].isFinal) continue
        const command = matchVoiceCommand(event.results[i][0].transcript, language)
        if (command) { setStatus("Command received"); callback.current(command) }
      }
    }
    recognition.onerror = (event) => {
      if (event.error === "aborted" || event.error === "no-speech") return
      active = false
      setStatus("Microphone or speech recognition unavailable: " + event.error)
      setEnabled(false)
    }
    const start = () => {
      if (!active) return
      try { recognition.start(); setStatus("Listening") } catch {
        active = false; setEnabled(false); setStatus("Could not start speech recognition.")
      }
    }
    recognition.onend = () => { if (active) timer = window.setTimeout(start, 300) }
    start()
    return () => { active = false; window.clearTimeout(timer); recognition.abort() }
  }, [enabled, paused, language, Constructor])
  const examples = commandExamples(language)
  return <section className="vayu-card space-y-2">
    <div className="flex flex-wrap items-center gap-3">
      <strong>Hands-free commands</strong>
      <button className="vayu-pill" disabled={!Constructor} onClick={() => { setStatus(""); setEnabled(!enabled) }}>
        {enabled ? "Stop listening" : "Start listening"}
      </button>
    </div>
    <p className="vayu-muted text-sm">{Constructor ? 'Say “' + examples.next + '”, “' + examples.repeat + '” or “' + examples.ingredients + '”. Your browser may use an online speech service.' : "Speech recognition is unavailable in this browser."}</p>
    {enabled && paused ? <p role="status" className="text-sm">Listening pauses during narration.</p> : status && <p role="status" className="text-sm">{status}</p>}
  </section>
}
