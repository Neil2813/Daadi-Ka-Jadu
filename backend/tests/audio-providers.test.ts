import test from "node:test"
import assert from "node:assert/strict"
import { mkdtemp, writeFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import { synthesizeSpeech, transcribeAudio } from "../src/lib/audio-providers"

function configureMocks() {
  const keys = ["ELEVENLABS_API_KEY", "ELEVENLABS_VOICE_ID", "SARVAM_API_KEY"]
  const old = keys.map((key) => process.env[key])
  keys.forEach((key) => { process.env[key] = "test-only" })
  const fetchOriginal = globalThis.fetch
  return () => {
    globalThis.fetch = fetchOriginal
    keys.forEach((key, i) => { if (old[i] === undefined) delete process.env[key]; else process.env[key] = old[i] })
  }
}

test("uses ElevenLabs first and falls back to Sarvam with the correct language code", async () => {
  const restore = configureMocks()
  let fallback = false
  globalThis.fetch = async (url, init) => {
    if (String(url).includes("elevenlabs")) {
      assert.equal(JSON.parse(String(init?.body)).language_code, "or")
      return fallback ? new Response("", { status: 503 }) : new Response(new Uint8Array([1, 2]))
    }
    const body = JSON.parse(String(init?.body))
    assert.equal(body.language_code, "od-IN")
    assert.equal(body.output_audio_codec, "mp3")
    return Response.json({ audios: [Buffer.from([3, 4]).toString("base64")] })
  }
  try {
    assert.equal((await synthesizeSpeech("ଓଡ଼ିଆ", "or")).provider, "elevenlabs")
    fallback = true
    const result = await synthesizeSpeech("ଓଡ଼ିଆ", "or")
    assert.equal(result.provider, "sarvam")
    assert.deepEqual([...result.audio], [3, 4])
  } finally { restore() }
})

test("falls back to Sarvam batch transcription with word timings", async () => {
  const restore = configureMocks()
  const dir = await mkdtemp(path.join(tmpdir(), "daadi-audio-"))
  const file = path.join(dir, "memo.wav")
  await writeFile(file, new Uint8Array([1, 2, 3]))
  globalThis.fetch = async (url, init) => {
    const target = String(url)
    if (target.includes("elevenlabs")) return new Response("", { status: 503 })
    if (target.endsWith("/upload-files")) return Response.json({ upload_urls: { "memo.wav": { file_url: "https://storage.example/upload" } } })
    if (target.endsWith("/upload")) { assert.equal(init?.method, "PUT"); return new Response() }
    if (target.endsWith("/start")) return Response.json({ job_state: "Running" })
    if (target.endsWith("/status")) return Response.json({ job_state: "Completed", job_details: [{ state: "Success", outputs: [{ file_name: "0.json" }] }] })
    if (target.endsWith("/download-files")) return Response.json({ download_urls: { "0.json": { file_url: "https://storage.example/result" } } })
    if (target.endsWith("/result")) return Response.json({ transcript: "दो प्याज़", language_code: "hi-IN", words: [{ text: "दो", start: 0, end: 0.4 }] })
    const body = JSON.parse(String(init?.body))
    assert.equal(body.job_parameters.timestamp_granularity, "word")
    return Response.json({ job_id: "job", storage_container_type: "Azure_V1" })
  }
  try {
    const result = await transcribeAudio({ filePath: file, mimeType: "audio/wav" })
    assert.equal(result.provider, "sarvam")
    assert.equal(result.words[0].text, "दो")
  } finally { restore(); await rm(dir, { recursive: true, force: true }) }
})
