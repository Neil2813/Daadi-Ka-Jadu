import { createHash } from "node:crypto"
import { mkdir, readFile, writeFile } from "node:fs/promises"
import path from "node:path"

import { extensionForMime } from "@/lib/audio"
import { env } from "@/lib/env"
import { downloadFromS3, isS3Enabled, uploadToS3 } from "@/lib/s3"

const uploadRoot = path.resolve(
  /* turbopackIgnore: true */ process.cwd(),
  env.uploadDir()
)
const ttsCacheRoot = path.resolve(
  /* turbopackIgnore: true */ process.cwd(),
  env.ttsCacheDir()
)

export async function saveUpload(options: {
  memoId: string
  mimeType: string
  bytes: Uint8Array
}) {
  const extension = extensionForMime(options.mimeType) || ".bin"
  const key = `uploads/${options.memoId}${extension}`
  await mkdir(uploadRoot, { recursive: true })
  const storedPath = path.join(uploadRoot, `${options.memoId}${extension}`)
  await writeFile(storedPath, options.bytes)

  if (isS3Enabled()) {
    try {
      return await uploadToS3({
        key,
        body: options.bytes,
        contentType: options.mimeType,
      })
    } catch (error) {
      console.warn("S3 upload unavailable, using local disk.")
    }
  }

  return storedPath
}

export async function readMemoAudio(storedPath: string) {
  if (storedPath.startsWith("s3://")) {
    const withoutPrefix = storedPath.slice(5)
    const slashIdx = withoutPrefix.indexOf("/")
    const key = slashIdx >= 0 ? withoutPrefix.slice(slashIdx + 1) : withoutPrefix
    const local = path.join(uploadRoot, path.basename(key))
    try { return await readFile(local) } catch { /* fetch the cloud copy */ }
    const bytes = await downloadFromS3(key)
    await mkdir(uploadRoot, { recursive: true })
    await writeFile(local, bytes)
    return bytes
  }
  return readFile(/* turbopackIgnore: true */ storedPath)
}

export async function resolveMemoAudioPath(storedPath: string): Promise<string> {
  if (!storedPath.startsWith("s3://")) return storedPath
  await readMemoAudio(storedPath)
  return path.join(uploadRoot, path.basename(storedPath))
}

export function ttsCachePath(
  recipeId: string,
  stepIndex: number,
  text: string,
  language = "en"
) {
  const hash = createHash("sha256").update(["elevenlabs-grams-v1", env.elevenLabsTtsModelId(), process.env.ELEVENLABS_VOICE_ID ?? "", language, text].join("\n")).digest("hex").slice(0, 16)
  return path.join(ttsCacheRoot, `${recipeId}-${stepIndex}-${hash}.mp3`)
}

export async function readCachedNarration(filePath: string) {
  try {
    return await readFile(/* turbopackIgnore: true */ filePath)
  } catch {
    return null
  }
}

export async function writeCachedNarration(
  filePath: string,
  bytes: Uint8Array
) {
  await mkdir(/* turbopackIgnore: true */ path.dirname(filePath), {
    recursive: true,
  })
  await writeFile(/* turbopackIgnore: true */ filePath, bytes)
}
