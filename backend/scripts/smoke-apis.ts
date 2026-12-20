import { env } from "@/lib/env"
import { extractRecipe, translateSteps } from "@/lib/groq"
import { synthesizeSpeech, transcribeAudio } from "@/lib/audio-providers"

async function main() {
  const { recipe, modelId } = await extractRecipe("Fry two onions in oil until golden. Add one teaspoon of cumin.")
  console.log(`Extraction ${modelId}: ${recipe.title}, ${recipe.steps.length} steps`)
  const translations = await translateSteps(recipe.steps.map((step) => step.instruction))
  console.log(`Translation ${env.groqTranslationModelId()}: ${translations.length} steps`)
  const narration = await synthesizeSpeech("Fry the onions until golden.", "en")
  console.log(`Speech ${narration.provider}: ${narration.audio.length} MP3 bytes`)
  const filePath = process.argv[2]
  if (filePath) {
    const result = await transcribeAudio({ filePath, mimeType: "audio/wav" })
    console.log(`Transcription ${result.provider}: ${result.words.length} timed words`)
  } else console.log("Pass an audio file path to test transcription.")
}

void main().catch((error) => { console.error(error); process.exitCode = 1 })
