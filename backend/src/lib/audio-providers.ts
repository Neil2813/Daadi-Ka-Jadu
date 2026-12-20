import { readFile } from "node:fs/promises"
import { env } from "@/lib/env"
import { urduForHindiVoice } from "@/lib/groq"
import type { WordTiming } from "@/lib/db"
import type { Language } from "@/lib/languages"
import { expandGramUnit } from "@/lib/speech-units"

export type AudioProvider = "elevenlabs" | "sarvam"
export type Transcription = {
  text: string; languageCode: string | null; durationSec: number | null
  words: WordTiming[]; provider: AudioProvider
}
export type Narration = { audio: Uint8Array; provider: AudioProvider; spokenLanguage: Language }

const eleven = "https://api.elevenlabs.io/v1"
const sarvam = "https://api.sarvam.ai"
const timeout = () => AbortSignal.timeout(120_000)

async function checked(response: Response, provider: string) {
  if (!response.ok) throw new Error(`${provider} returned HTTP ${response.status}`)
  return response
}

function wordsFrom(words: Array<{ text?: string; start?: number | null; end?: number | null; type?: string }> = []) {
  return words.flatMap((word) => typeof word.text === "string" && (!word.type || word.type === "word") &&
    typeof word.start === "number" && typeof word.end === "number" && word.start >= 0 && word.end >= word.start
    ? [{ text: word.text, start: word.start, end: word.end }] : [])
}

async function elevenTranscription(options: { filePath: string; mimeType: string; keyterms?: string[] }): Promise<Transcription> {
  const form = new FormData()
  form.append("file", new Blob([new Uint8Array(await readFile(options.filePath))], { type: options.mimeType }),
    options.filePath.split(/[\\/]/).pop() ?? "memo.wav")
  form.append("model_id", env.elevenLabsSttModelId())
  form.append("timestamps_granularity", "word")
  for (const term of (options.keyterms ?? []).slice(0, 100)) form.append("keyterms", term)
  const response = await checked(await fetch(`${eleven}/speech-to-text`, {
    method: "POST", headers: { "xi-api-key": env.elevenLabsApiKey() }, body: form, signal: timeout(),
  }), "ElevenLabs transcription")
  const data = await response.json() as {
    text?: string; language_code?: string; words?: Array<{ text?: string; start?: number; end?: number; type?: string }>
  }
  if (!data.text?.trim()) throw new Error("ElevenLabs returned an empty transcript")
  const words = wordsFrom(data.words)
  return { text: data.text.trim(), languageCode: data.language_code ?? null,
    durationSec: words.at(-1)?.end ?? null, words, provider: "elevenlabs" }
}

async function sarvamJson<T>(route: string, body?: unknown, method = "POST"): Promise<T> {
  const response = await checked(await fetch(`${sarvam}${route}`, {
    method, headers: { "api-subscription-key": env.sarvamApiKey(), "Content-Type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }), signal: timeout(),
  }), "Sarvam")
  return await response.json() as T
}

type SarvamTranscript = { transcript?: string; language_code?: string; words?: Array<{ text?: string; start?: number; end?: number }> }
async function sarvamTranscription(options: { filePath: string; mimeType: string; keyterms?: string[] }): Promise<Transcription> {
  const filename = options.filePath.split(/[\\/]/).pop() ?? "memo.wav"
  const job = await sarvamJson<{ job_id: string; storage_container_type?: string }>("/speech-to-text/job/v1", {
    job_parameters: { model: env.sarvamSttModelId(), mode: "transcribe", timestamp_granularity: "word",
      ...(options.keyterms?.length ? { keyterms: options.keyterms.slice(0, 50).map((term) => term.slice(0, 64)) } : {}) },
  })
  if (!job.job_id) throw new Error("Sarvam did not return a job ID")
  const links = await sarvamJson<{ upload_urls: Record<string, { file_url: string }> }>(
    "/speech-to-text/job/v1/upload-files", { job_id: job.job_id, files: [filename] })
  const url = links.upload_urls?.[filename]?.file_url
  if (!url) throw new Error("Sarvam did not return an upload URL")
  const upload = await fetch(url, {
    method: "PUT", headers: { "Content-Type": options.mimeType,
      ...(job.storage_container_type?.startsWith("Azure") ? { "x-ms-blob-type": "BlockBlob" } : {}) },
    body: new Uint8Array(await readFile(options.filePath)), signal: timeout(),
  })
  await checked(upload, "Sarvam upload")
  await sarvamJson(`/speech-to-text/job/v1/${encodeURIComponent(job.job_id)}/start`)
  const deadline = Date.now() + 600_000
  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 5000))
    const status = await sarvamJson<{ job_state: string; job_details?: Array<{
      state?: string; outputs?: Array<{ file_name: string }>
    }> }>(`/speech-to-text/job/v1/${encodeURIComponent(job.job_id)}/status`, undefined, "GET")
    if (status.job_state === "Failed") throw new Error("Sarvam transcription job failed")
    if (status.job_state !== "Completed") continue
    const file = status.job_details?.find((detail) => detail.state === "Success")?.outputs?.[0]?.file_name
    if (!file) throw new Error("Sarvam transcription produced no output")
    const downloads = await sarvamJson<{ download_urls: Record<string, { file_url: string }> }>(
      "/speech-to-text/job/v1/download-files", { job_id: job.job_id, files: [file] })
    const downloadUrl = downloads.download_urls?.[file]?.file_url
    if (!downloadUrl) throw new Error("Sarvam did not return a download URL")
    const response = await checked(await fetch(downloadUrl, { signal: timeout() }), "Sarvam download")
    const data = await response.json() as SarvamTranscript
    if (!data.transcript?.trim()) throw new Error("Sarvam returned an empty transcript")
    const words = wordsFrom(data.words)
    return { text: data.transcript.trim(), languageCode: data.language_code ?? null,
      durationSec: words.at(-1)?.end ?? null, words, provider: "sarvam" }
  }
  throw new Error("Sarvam transcription timed out")
}

export async function transcribeAudio(options: { filePath: string; mimeType: string; keyterms?: string[] }) {
  try { return await elevenTranscription(options) }
  catch (primary) {
    try { return await sarvamTranscription(options) }
    catch (fallback) {
      throw new Error(`Audio transcription failed. ${message(primary)}. ${message(fallback)}`)
    }
  }
}

function message(error: unknown) { return error instanceof Error ? error.message : "Audio provider failed" }

function speechChunks(text: string) {
  const chunks: string[] = []
  let remaining = text.trim()
  while (remaining.length > 2200) {
    const boundary = Math.max(remaining.lastIndexOf(" ", 2200), remaining.lastIndexOf("\n", 2200))
    const cut = boundary > 1100 ? boundary : 2200
    chunks.push(remaining.slice(0, cut)); remaining = remaining.slice(cut).trimStart()
  }
  if (remaining) chunks.push(remaining)
  if (!chunks.length) throw new Error("Speech text is empty")
  return chunks
}

export async function synthesizeSpeech(text: string, language: Language): Promise<Narration> {
  const chunks = speechChunks(expandGramUnit(text, language))
  try {
    const voice = env.elevenLabsVoiceId()
    const audio: Buffer[] = []
    for (const chunk of chunks) {
      const response = await checked(await fetch(`${eleven}/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_44100_128`, {
        method: "POST", headers: { "xi-api-key": env.elevenLabsApiKey(), "Content-Type": "application/json" },
        body: JSON.stringify({ text: chunk, model_id: env.elevenLabsTtsModelId(), language_code: language }),
        signal: timeout(),
      }), "ElevenLabs narration")
      audio.push(Buffer.from(await response.arrayBuffer()))
    }
    return { audio: Buffer.concat(audio), provider: "elevenlabs", spokenLanguage: language }
  } catch (primary) {
    try {
      // Bulbul has no Urdu voice. Use a clearly labelled Hindi pronunciation approximation.
      const spokenLanguage = language === "ur" ? "hi" : language
      const fallbackText = language === "ur"
        ? expandGramUnit(await urduForHindiVoice(expandGramUnit(text, "ur")), "hi")
        : expandGramUnit(text, spokenLanguage)
      const audio: Buffer[] = []
      for (const chunk of speechChunks(fallbackText)) {
        const result = await sarvamJson<{ audios?: string[] }>("/text-to-speech", {
          text: chunk, language_code: `${spokenLanguage === "or" ? "od" : spokenLanguage}-IN`,
          model: env.sarvamTtsModelId(), speaker: env.sarvamSpeaker(), output_audio_codec: "mp3",
          ...(env.sarvamTtsModelId() === "bulbul:v3" ? { pace: 0.9 } : {}),
        })
        if (!result.audios?.length) throw new Error("Sarvam returned no audio")
        audio.push(...result.audios.map((part) => Buffer.from(part, "base64")))
      }
      return { audio: Buffer.concat(audio), provider: "sarvam", spokenLanguage }
    } catch (fallback) {
      throw new Error(`Audio narration failed. ${message(primary)}. ${message(fallback)}`)
    }
  }
}
