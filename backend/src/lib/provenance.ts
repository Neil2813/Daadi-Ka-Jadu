import type { WordTiming } from "@/lib/db"
import type { Ingredient, RecipeShape } from "@/lib/schema"

const tokens = (text: string) => text.toLowerCase().match(/[\p{N}]+(?:\.[\p{N}]+)?|[\p{L}\p{M}]+/gu) ?? []
const numbers: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  ek: 1, do: 2, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5, che: 6,
  aadha: 0.5, adha: 0.5, half: 0.5, "एक": 1, "दो": 2, "तीन": 3, "चार": 4,
  "पांच": 5, "पाँच": 5, "आधा": 0.5,
}

function locate(phrase: string | null | undefined, transcript: string, words: WordTiming[]) {
  if (!phrase) return null
  const needle = tokens(phrase)
  const transcriptTokens = tokens(transcript)
  const matches = (haystack: string[]) => haystack.flatMap((_, index) =>
    needle.every((token, offset) => haystack[index + offset] === token) ? [index] : [])
  if (!needle.length || !matches(transcriptTokens).length) return null
  const timed = words.flatMap((word) => tokens(word.text).map((token) => ({ token, ...word })))
  const hits = matches(timed.map((word) => word.token))
  if (hits.length !== 1) return { startSec: null, endSec: null }
  return { startSec: timed[hits[0]].start, endSec: timed[hits[0] + needle.length - 1].end }
}

function statedQuantity(phrase: string, qty: string | null | undefined) {
  if (!qty || !/^\d+(\.\d+)?$/.test(qty)) return false
  if (/thod|jitna|swaad|taste|little|some|handful|pinch|mutthi|muthi|स्वाद|थोड़ा|जितना|मुट्ठी|चुटकी/i.test(phrase)) return false
  const values = tokens(phrase).map((token) => /^\d+(\.\d+)?$/.test(token) ? Number(token) : numbers[token])
    .filter((value) => value !== undefined)
  return values.length === 1 && values[0] === Number(qty)
}

const vagueQuantity = /thod[aaie]?|jitna|swaad|swad|taste|some\b|a little|handful|pinch|mutthi|muthi|थोड़|थोड|जितन|स्वाद|चुटकी|मुट्ठी/i

// Conservative starting points for common seasonings. Other amounts stay unknown.
export function normalizeVagueQuantity(ingredient: Ingredient): Ingredient {
  const qty = ingredient.qty?.trim()
  const phrase = ingredient.sourcePhrase ?? ""
  if (qty && !vagueQuantity.test(qty)) return ingredient
  if (!vagueQuantity.test(qty ?? "") && !vagueQuantity.test(phrase)) return ingredient
  const isSeasoning = /\b(salt|namak|turmeric|haldi|chilli powder|chili powder|jeera|cumin|garam masala)\b|नमक|हल्दी|जीरा/i.test(ingredient.name)
  const toTaste = /jitna|swaad|swad|to taste|जितन|स्वाद/i.test(`${qty ?? ""} ${phrase}`)
  return {
    ...ingredient,
    qty: isSeasoning && !toTaste ? "0.5" : null,
    unit: isSeasoning && !toTaste ? "tsp" : null,
    quantityType: isSeasoning && !toTaste ? "estimated" : "unknown",
  }
}

export function attachEvidence(recipe: RecipeShape, transcript: string, words: WordTiming[]): RecipeShape {
  return {
    ...recipe,
    ingredients: recipe.ingredients.map((ingredient) => {
      const location = locate(ingredient.sourcePhrase, transcript, words)
      const sourcePhrase = location ? ingredient.sourcePhrase : null
      const normalized = normalizeVagueQuantity({ ...ingredient, sourcePhrase })
      const quantityType = !normalized.qty ? "unknown" :
        sourcePhrase && statedQuantity(sourcePhrase, normalized.qty) ? "exact" : "estimated"
      return {
        ...normalized, quantityType,
        startSec: location?.startSec ?? null, endSec: location?.endSec ?? null,
        visualStartSec: null, visualEndSec: null, reviewStatus: "pending", history: [],
      }
    }),
    steps: recipe.steps.map((step) => {
      const location = locate(step.sourcePhrase, transcript, words)
      return { ...step, sourcePhrase: location ? step.sourcePhrase : null,
        startSec: location?.startSec ?? null, endSec: location?.endSec ?? null }
    }),
  }
}
