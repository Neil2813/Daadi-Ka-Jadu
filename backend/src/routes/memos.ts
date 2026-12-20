import { randomUUID } from "node:crypto"
import { readFile } from "node:fs/promises"

import { Router } from "express"
import multer from "multer"

import { ACCEPTED_AUDIO_MIME_TYPES } from "@/lib/audio"
import { describeError, sendError } from "@/lib/api"
import {
  createMemo,
  deleteRecipesByMemoId,
  getMemoById,
  listMemos,
  updateMemo,
} from "@/lib/db"
import { env } from "@/lib/env"
import { runPipeline } from "@/lib/pipeline"
import { uploadFieldsSchema } from "@/lib/schema"
import { readMemoAudio, saveUpload } from "@/lib/storage"

const upload = multer({ storage: multer.memoryStorage() })

export const memosRouter = Router()

async function receiveMemo(input: { bytes: Uint8Array; mimeType: string; originalName: string; keyterms: string[] }) {
  const memoId = randomUUID()
  const storedPath = await saveUpload({ memoId, mimeType: input.mimeType, bytes: input.bytes })
  const memo = await createMemo({
    _id: memoId, storedPath, originalName: input.originalName,
    mimeType: input.mimeType, byteSize: input.bytes.byteLength,
    keyterms: input.keyterms, status: "uploaded",
  })
  void runPipeline(memoId).catch((error) => console.error("Pipeline failed", error))
  return memo
}

memosRouter.post("/sample", async (_req, res) => {
  try {
    const bytes = await readFile(new URL("../../assets/sample-dadi.wav", import.meta.url))
    const memo = await receiveMemo({ bytes, mimeType: "audio/wav", originalName: "Sample Dadi memo.wav", keyterms: ["paneer bhurji", "jeera", "haldi"] })
    res.status(202).json({ memoId: memo._id, status: memo.status })
  } catch (error) {
    sendError(res, describeError(error), 500)
  }
})

memosRouter.get("/", async (_req, res) => {
  try {
    const memos = await listMemos(25)
    res.json({ memos })
  } catch (error) {
    sendError(res, describeError(error), 500)
  }
})

memosRouter.post("/", upload.single("file"), async (req, res) => {
  try {
    const file = req.file
    if (!file) {
      return sendError(res, "No audio file was attached")
    }

  const mimeType = (file.mimetype || "").toLowerCase().split(";")[0].trim()
    if (!ACCEPTED_AUDIO_MIME_TYPES.includes(mimeType as never)) {
      return sendError(
        res,
        `Unsupported media type "${file.mimetype || "unknown"}". Accepted: m4a, mp3, wav, ogg, webm, aac, mp4`
      )
    }

    const maxBytes = env.maxUploadBytes()
    if (file.size > maxBytes) {
      return sendError(
        res,
        `File is ${(file.size / 1024 / 1024).toFixed(1)} MB. The limit is ${(maxBytes / 1024 / 1024).toFixed(0)} MB.`
      )
    }

    const { keyterms } = uploadFieldsSchema.parse({
      keyterms: req.body?.keyterms ?? undefined,
    })

    const memo = await receiveMemo({ bytes: new Uint8Array(file.buffer), mimeType, originalName: file.originalname || "Memo", keyterms })

    res.status(202).json({ memoId: memo._id, status: memo.status })

  } catch (error) {
    sendError(res, describeError(error), 500)
  }
})

memosRouter.get("/:id", async (req, res) => {
  try {
    const { id } = req.params
    const memo = await getMemoById(id)
    if (!memo) {
      return sendError(res, "Memo not found", 404)
    }

    res.json({
      id: memo._id,
      status: memo.status,
      originalName: memo.originalName,
      detectedLang: memo.detectedLang ?? null,
      transcriptionProvider: memo.transcriptionProvider ?? null,
      transcript: memo.transcript ?? null,
      recipeId: memo.recipeId ?? null,
      error: memo.error ?? null,
      failedStage: memo.failedStage ?? null,
      createdAt: memo.createdAt,
    })
  } catch (error) {
    sendError(res, describeError(error), 500)
  }
})

memosRouter.post("/:id", async (req, res) => {
  try {
    const { id } = req.params
    const memo = await getMemoById(id)
    if (!memo) {
      return sendError(res, "Memo not found", 404)
    }

    if (["transcribing", "extracting", "translating", "validating", "saving"].includes(memo.status)) {
      return sendError(res, "This memo is already being processed", 409)
    }

    if (memo.status === "ready" && memo.recipeId) {
      return sendError(res, "This memo already produced a recipe", 409)
    }

    await deleteRecipesByMemoId(id)
    await updateMemo(id, { status: "uploaded", error: null })

    res.status(202).json({ id: memo._id, status: "uploaded" })

    void runPipeline(memo._id).catch((error) => {
      console.error("Retry pipeline failed", describeError(error))
    })
  } catch (error) {
    sendError(res, describeError(error), 500)
  }
})

memosRouter.get("/:id/audio", async (req, res) => {
  try {
    const { id } = req.params
    const memo = await getMemoById(id)
    if (!memo) {
      return sendError(res, "Memo not found", 404)
    }

    try {
      const audio = await readMemoAudio(memo.storedPath)
      res.setHeader("Content-Type", memo.mimeType)
      res.setHeader("Content-Length", String(audio.byteLength))
      res.setHeader("Cache-Control", "private, max-age=3600")
      res.send(Buffer.from(audio))
    } catch {
      return sendError(res, "The original audio is no longer on disk", 410)
    }
  } catch (error) {
    sendError(res, describeError(error), 500)
  }
})

