import { randomUUID } from "node:crypto"

import { createRecipe, getMemoById, updateMemo } from "@/lib/db"
import { transcribeAudio } from "@/lib/audio-providers"
import { extractRecipe, translateSteps } from "@/lib/groq"
import { connectToMongo } from "@/lib/mongo"
import { attachEvidence } from "@/lib/provenance"
import { resolveMemoAudioPath } from "@/lib/storage"
import { ZodError } from "zod"

/**
 * Memo -> Recipe pipeline (PLAN.MD §6 F1).
 *
 * uploaded -> transcribing -> extracting -> ready | error
 *
 * Runs detached from the request that created the memo; the /upload screen polls
 * GET /api/memos/:id for `status`, `error` and the eventual `recipeId`.
 */
export async function runPipeline(memoId: string) {
  await connectToMongo()
  const memo = await getMemoById(memoId)
  if (!memo) {
    throw new Error(`Memo ${memoId} no longer exists`)
  }

  let stage = "transcribing"
  try {
    let transcript = memo.transcript
    let words = memo.words ?? []
    if (!transcript) {
      await updateMemo(memoId, { status: "transcribing", error: null, failedStage: null })
      const transcription = await transcribeAudio({
        filePath: await resolveMemoAudioPath(memo.storedPath), mimeType: memo.mimeType, keyterms: memo.keyterms ?? [],
      })
      transcript = transcription.text
      words = transcription.words
      await updateMemo(memoId, { transcript, words, detectedLang: transcription.languageCode, transcriptionProvider: transcription.provider })
    }
    let extracted = memo.draft
    let modelId = memo.draftModel ?? "unknown"
    if (!extracted) {
      stage = "extracting"
      await updateMemo(memoId, { status: "extracting", error: null, failedStage: null })
      const options = { keyterms: [...(memo.keyterms ?? [])] }
      const result = await extractRecipe(transcript, options).catch((error: unknown) => {
        if (!(error instanceof ZodError) && !(error instanceof SyntaxError)) throw error
        return extractRecipe(transcript, { ...options, repairHint: String(error).slice(0, 1200) })
      })
      extracted = result.recipe
      modelId = result.modelId
      await updateMemo(memoId, { draft: extracted, draftModel: modelId })
    }

    if (extracted.steps.length && extracted.steps.some((step) => !step.translations?.hi || !step.translations?.hinglish || !step.translations?.en)) {
      stage = "translating"
      await updateMemo(memoId, { status: "translating" })
      const translations = await translateSteps(extracted.steps.map((step) => step.instruction))
      extracted = { ...extracted, steps: extracted.steps.map((step, index) => ({ ...step, translations: translations[index] })) }
      await updateMemo(memoId, { draft: extracted, draftModel: modelId })
    }

    stage = "validating"
    await updateMemo(memoId, { status: "validating" })
    const verified = attachEvidence(extracted, transcript, words)
    if (!verified.title || !verified.steps.length || !verified.ingredients.length) {
      await updateMemo(memoId, { draft: null, draftModel: null })
      throw new Error("The extracted recipe needs a title, ingredients and steps. Please retry extraction.")
    }
    stage = "saving"
    await updateMemo(memoId, { status: "saving" })
    const recipe = await createRecipe({
      _id: randomUUID(),
      memoId: memo._id,
      extractedBy: modelId,
      ...verified,
    })

    await updateMemo(memoId, { status: "ready", recipeId: recipe._id, error: null, failedStage: null, draft: null, draftModel: null })
    return recipe
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Pipeline failed unexpectedly"
    await updateMemo(memoId, { status: "error", failedStage: stage, error: message.slice(0, 600) })
    throw error
  }
}

