import * as React from "react"
import {
  IconMicrophone,
  IconPlayerStop,
} from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

interface SpeechRecognitionAlternative {
  transcript: string
}

interface SpeechRecognitionResult {
  isFinal: boolean
  0: SpeechRecognitionAlternative
}

interface SpeechRecognitionEvent {
  resultIndex: number
  results: ArrayLike<SpeechRecognitionResult>
}

interface SpeechRecognitionInstance {
  continuous: boolean
  interimResults: boolean
  lang: string
  onresult: ((event: SpeechRecognitionEvent) => void) | null
  onerror: ((event: { error: string }) => void) | null
  start: () => void
  stop: () => void
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance

function getSpeechRecognition(): SpeechRecognitionConstructor | null {
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor
    webkitSpeechRecognition?: SpeechRecognitionConstructor
  }
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null
}

function formatDuration(seconds: number) {
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`
}

export function LiveRecorder({
  onRecorded,
  disabled,
}: {
  onRecorded: (file: File) => void
  disabled?: boolean
}) {
  const [isRecording, setIsRecording] = React.useState(false)
  const [elapsed, setElapsed] = React.useState(0)
  const [lang, setLang] = React.useState("hi-IN")
  const [finalTranscript, setFinalTranscript] = React.useState("")
  const [interimTranscript, setInterimTranscript] = React.useState("")
  const [error, setError] = React.useState<string | null>(null)
  const [mode, setMode] = React.useState<"audio" | "video">("audio")
  const previewRef = React.useRef<HTMLVideoElement>(null)

  const mediaRecorderRef = React.useRef<MediaRecorder | null>(null)
  const streamRef = React.useRef<MediaStream | null>(null)
  const recognitionRef = React.useRef<SpeechRecognitionInstance | null>(null)
  const chunksRef = React.useRef<BlobPart[]>([])
  const timerRef = React.useRef<number | null>(null)

  const speechSupported = React.useMemo(() => Boolean(getSpeechRecognition()), [])

  React.useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current)
      recognitionRef.current?.stop()
      streamRef.current?.getTracks().forEach((t) => t.stop())
    }
  }, [])

  async function startRecording() {
    setError(null)
    setFinalTranscript("")
    setInterimTranscript("")
    setElapsed(0)
    chunksRef.current = []

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: mode === "video" })
      streamRef.current = stream
      if (previewRef.current && mode === "video") previewRef.current.srcObject = stream

      const formats = mode === "video" ? ["video/webm;codecs=vp8,opus", "video/webm", "video/mp4"] : ["audio/webm;codecs=opus", "audio/mp4"]
      const mimeType = formats.find((format) => MediaRecorder.isTypeSupported(format)) ?? ""

      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream)

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data)
        }
      }

      recorder.onstop = () => {
        const type = recorder.mimeType || "audio/webm"
        const ext = type.includes("mp4") ? (mode === "video" ? "mp4" : "m4a") : "webm"
        const blob = new Blob(chunksRef.current, { type })
        const file = new File([blob], `dadi-recording-${Date.now()}.${ext}`, {
          type,
        })
        onRecorded(file)
        stream.getTracks().forEach((t) => t.stop())
      }

      recorder.start(500)
      mediaRecorderRef.current = recorder
      setIsRecording(true)

      let seconds = 0
      timerRef.current = window.setInterval(() => {
        seconds += 1
        setElapsed(seconds)
        if (mode === "video" && seconds >= 60) stopRecording()
      }, 1000)

      const SpeechRec = getSpeechRecognition()
      if (SpeechRec) {
        const recognition = new SpeechRec()
        recognition.continuous = true
        recognition.interimResults = true
        recognition.lang = lang

        recognition.onresult = (event) => {
          let nextFinal = ""
          let nextInterim = ""
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const result = event.results[i]
            const text = result[0]?.transcript ?? ""
            if (result.isFinal) {
              nextFinal += `${text} `
            } else {
              nextInterim += text
            }
          }
          if (nextFinal) {
            setFinalTranscript((prev) => `${prev}${nextFinal}`)
          }
          setInterimTranscript(nextInterim)
        }

        recognition.onerror = () => {
          // Live transcript is best-effort; audio recording still continues.
        }

        recognition.start()
        recognitionRef.current = recognition
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not access microphone. Please allow mic permission."
      )
    }
  }

  function stopRecording() {
    if (timerRef.current) {
      window.clearInterval(timerRef.current)
      timerRef.current = null
    }
    recognitionRef.current?.stop()
    recognitionRef.current = null
    setInterimTranscript("")

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop()
    }
    setIsRecording(false)
  }

  const liveText = `${finalTranscript}${interimTranscript}`.trim()

  return (
    <div className="space-y-4 rounded-2xl border border-border bg-card p-5">
      <div className="flex gap-2" aria-label="Recording format">
        {(["audio", "video"] as const).map((format) => <Button key={format} type="button" variant={mode === format ? "secondary" : "outline"} disabled={isRecording || disabled} onClick={() => setMode(format)}>{format === "audio" ? "Audio" : "Video"}</Button>)}
      </div>
      {mode === "video" ? <video ref={previewRef} autoPlay muted playsInline className={`max-h-64 w-full rounded-xl bg-black object-contain ${isRecording ? "" : "hidden"}`} /> : null}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {isRecording ? (
            <Button
              type="button"
              variant="destructive"
              onClick={stopRecording}
              disabled={disabled}
            >
              <IconPlayerStop className="size-4" aria-hidden />
              Stop Recording
            </Button>
          ) : (
            <Button
              type="button"
              onClick={startRecording}
              disabled={disabled}
            >
              <IconMicrophone className="size-4" aria-hidden />
              {mode === "video" ? "Record Dadi Video" : "Record Dadi Live"}
            </Button>
          )}

          <span className="font-mono text-sm font-semibold tabular-nums">
            {isRecording ? (
              <span className="inline-flex items-center gap-2 text-destructive">
                <span className="size-2.5 animate-pulse rounded-full bg-destructive" />
                {formatDuration(elapsed)}
              </span>
            ) : (
              <span className="text-muted-foreground">{formatDuration(elapsed)}</span>
            )}
          </span>
        </div>

        <Select
          value={lang}
          onValueChange={(value) => {
            if (value) setLang(value)
          }}
          disabled={isRecording || disabled}
        >
          <SelectTrigger className="w-[150px]">
            <SelectValue placeholder="Language" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="hi-IN">Hindi (hi-IN)</SelectItem>
            <SelectItem value="en-IN">English (en-IN)</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {error ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : null}

      <div className="min-h-[96px] rounded-xl border border-border bg-background p-3 text-sm leading-relaxed">
        {liveText ? (
          <p className="whitespace-pre-wrap">
            <span>{finalTranscript}</span>
            <span className="text-muted-foreground">{interimTranscript}</span>
          </p>
        ) : (
          <p className="text-muted-foreground">
            {isRecording
              ? speechSupported
                ? "Listening… Dadi's words will appear here in real time."
                : "Recording audio… (live browser preview unavailable in this browser)"
              : "Press Record Dadi Live to capture audio and see real-time transcription."}
          </p>
        )}
      </div>
    </div>
  )
}

