import { z } from "zod"

import { env, GROQ_BASE_URL } from "@/lib/env"
import { extractedRecipeSchema, type RecipeShape } from "@/lib/schema"
import { languageNames, localizationSchema, type Language } from "@/lib/languages"

const SYSTEM_PROMPT = `You are a careful family-cookbook archivist.
Given a raw transcript of someone describing how to cook a dish (often in Hindi, Hinglish, or English, with vague quantities like "thoda sa", "jitna chahiye", "ek mutthi", "swaad anusaar"), extract a structured JSON recipe with:
- title (string)
- summary (1-2 sentence string)
- story (string or null: preserve any family/cultural story)
- servings (number or null)
- prepMin (number or null)
- cookMin (number or null)
- tags (string[])
- taughtBy, region, occasion, diet (strings or null). Only record family names and occasions when stated. Diet may be vegetarian, non-vegetarian, vegan or unknown based on ingredients.
- ingredients: array of { qty: string|null, unit: string|null, name: string, note: string|null, quantityType: "exact"|"estimated"|"unknown", sourcePhrase: string|null }. Copy a short verbatim phrase containing the ingredient and its quantity into sourcePhrase. Mark quantities explicitly stated as exact. Convert vague phrases like "thoda sa" or "jitna chahiye" into practical estimates and mark them estimated. Use unknown when no useful quantity can be inferred.
- steps: array of { instruction: string, durationHint: string|null, sensoryCue: string|null, sourcePhrase: string|null }. Write instructions in English. Give practical visual, smell or texture cues when useful. Copy sourcePhrase verbatim from the transcript where possible.
- tips: string[]
- taughtBy (string or null)

Respond with valid JSON only.`

async function callGroqJson(messages: Array<{ role: "system" | "user"; content: string }>, model = env.groqModelId()) {
  const response = await fetch(`${GROQ_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.groqApiKey()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.2,
      response_format: { type: "json_object" },
    }),
    signal: AbortSignal.timeout(120_000),
  })

  if (!response.ok) {
    const body = await response.text().catch(() => "")
    throw new Error(`Groq ${model} failed (${response.status}): ${body}`)
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>
  }
  const content = data.choices?.[0]?.message?.content
  if (!content) {
    throw new Error(`Groq ${model} returned an empty response`)
  }
  return { content, model }
}

export async function extractRecipe(
  transcript: string,
  options?: { keyterms?: string[]; repairHint?: string }
): Promise<{ recipe: RecipeShape; modelId: string }> {
  const hints = options?.keyterms?.length
    ? `\nDish/ingredient hints: ${options.keyterms.join(", ")}`
    : ""
  const repair = options?.repairHint
    ? `\nFix this JSON validation error from your previous attempt: ${options.repairHint}`
    : ""

  const { content, model } = await callGroqJson([
    { role: "system", content: SYSTEM_PROMPT },
    { role: "user", content: `Transcript:\n${transcript}${hints}${repair}` },
  ])

  const parsed = extractedRecipeSchema.parse(JSON.parse(content))
  return { recipe: parsed, modelId: model }
}

const searchExpansionSchema = z.object({
  keywords: z.array(z.string()).default([]),
  tags: z.array(z.string()).default([]),
})

const visualEstimateSchema = z.object({
  qty: z.string().nullable(),
  unit: z.string().nullable(),
  explanation: z.string(),
  gestureVisible: z.boolean().nullable().optional(),
})

export async function estimateVisualQuantity(image: string, ingredient: string) {
  const response = await fetch(`${GROQ_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env.groqApiKey()}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: env.groqVisionModelId(),
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages: [{
        role: "user",
        content: [
          { type: "text", text: `Inspect this cooking frame for a hand showing ${ingredient}. Return JSON with gestureVisible (boolean or null if unclear), qty (string or null), unit (string or null), explanation (string). If the ingredient or scale cannot be identified, return null quantities. Never infer a weight without a visible scale. This is a rough estimate for human confirmation.` },
          { type: "image_url", image_url: { url: image } },
        ],
      }],
    }),
    signal: AbortSignal.timeout(60000),
  })
  if (!response.ok) throw new Error(`Visual estimate provider returned ${response.status}`)
  const data = await response.json() as { choices?: Array<{ message?: { content?: string } }> }
  return visualEstimateSchema.parse(JSON.parse(data.choices?.[0]?.message?.content ?? "{}"))
}

const translationsSchema = z.object({
  steps: z.array(z.object({ en: z.string().min(1), hi: z.string().min(1), hinglish: z.string().min(1) })),
})

export async function translateSteps(instructions: string[]) {
  const { content } = await callGroqJson([
    { role: "system", content: "Translate each cooking instruction into English, Hindi in Devanagari, and Roman Hindi. Preserve quantities and order. Return JSON {steps:[{en,hi,hinglish}]}." },
    { role: "user", content: JSON.stringify(instructions) },
  ], env.groqTranslationModelId())
  const { steps } = translationsSchema.parse(JSON.parse(content))
  if (steps.length !== instructions.length) throw new Error("Translation count did not match the recipe")
  return steps
}

export async function localizeRecipe(recipe: {
  title: string; ingredients: Array<{ name: string; unit?: string | null }>
  steps: Array<{ instruction: string; sensoryCue?: string | null }>
}, language: Language) {
  const { content } = await callGroqJson([
    { role: "system", content: `Translate this cooking recipe into ${languageNames[language]}. Use its native script, including Urdu script for Urdu. Preserve order, quantities and culinary meaning. Return JSON with title, ingredients [{name,unit}], steps [{instruction,sensoryCue}]. Keep null fields null. IMPORTANT: You MUST return the EXACT same number of ingredients (${recipe.ingredients.length}) and steps (${recipe.steps.length}) in the exact same order.` },
    { role: "user", content: JSON.stringify({ title: recipe.title,
      ingredients: recipe.ingredients.map(({ name, unit }) => ({ name, unit: unit ?? null })),
      steps: recipe.steps.map(({ instruction, sensoryCue }) => ({ instruction, sensoryCue: sensoryCue ?? null })),
    }) },
  ], env.groqTranslationModelId())
  const result = localizationSchema.parse(JSON.parse(content))
  return {
    title: result.title,
    ingredients: recipe.ingredients.map((orig, i) => result.ingredients[i] ?? { name: orig.name, unit: orig.unit ?? null }),
    steps: recipe.steps.map((orig, i) => result.steps[i] ?? { instruction: orig.instruction, sensoryCue: orig.sensoryCue ?? null }),
  }
}

export async function urduForHindiVoice(text: string) {
  const { content } = await callGroqJson([
    { role: "system", content: "Transliterate Urdu into Devanagari for a Hindi speech voice. Preserve Urdu words, meaning, numbers and pronunciation. Return JSON {text: string}." },
    { role: "user", content: text },
  ], env.groqTranslationModelId())
  return z.object({ text: z.string().min(1) }).parse(JSON.parse(content)).text
}

export async function expandSearchQuery(query: string) {
  const { content } = await callGroqJson([
    {
      role: "system",
      content:
        'Expand a natural-language Indian recipe search into JSON: { "keywords": string[], "tags": string[] }. Include likely dish names, ingredient synonyms, and Hindi/English spellings. Keep terms short and specific. Respond with JSON only.',
    },
    { role: "user", content: query },
  ], env.groqSearchModelId())

  return searchExpansionSchema.parse(JSON.parse(content))
}
