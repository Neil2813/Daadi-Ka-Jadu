export type MemoStatus =
  | "uploaded"
  | "transcribing"
  | "extracting"
  | "translating"
  | "validating"
  | "saving"
  | "ready"
  | "error"

export interface Ingredient {
  qty?: number | string | null
  unit?: string | null
  name: string
  note?: string | null
  quantityType?: "exact" | "estimated" | "unknown" | null
  sourcePhrase?: string | null
  quantitySource?: string | null
  startSec?: number | null
  endSec?: number | null
  visualStartSec?: number | null
  visualEndSec?: number | null
  reviewStatus?: "pending" | "confirmed" | null
  history?: Array<{ qty?: string | null; unit?: string | null; quantityType?: "exact" | "estimated" | "unknown" | null; changedAt: string; evidence?: string | null }> | null
}

export interface Step {
  instruction: string
  durationHint?: string | null
  sensoryCue?: string | null
  sourcePhrase?: string | null
  startSec?: number | null
  endSec?: number | null
  translations?: { en?: string | null; hi?: string | null; hinglish?: string | null } | null
}

export interface RecipeShape {
  title: string
  summary?: string | null
  story?: string | null
  servings?: number | string | null
  prepMin?: number | null
  cookMin?: number | null
  tags: string[]
  ingredients: Ingredient[]
  steps: Step[]
  tips: string[]
  taughtBy?: string | null
  region?: string | null
  occasion?: string | null
  diet?: string | null
}

export interface RecipeData extends RecipeShape {
  _id: string
  memoId: string
  localizations?: Partial<Record<Language, Localization>> | null
  substitutions?: Array<{ diet: string; insteadOf: string; use: string; gramsPerGram?: number; tip?: string }>
}

export const LANGUAGES = [
  ["en", "English"], ["hi", "हिंदी · Hindi"], ["kn", "ಕನ್ನಡ · Kannada"],
  ["te", "తెలు�-ు · Telugu"], ["ta", "தமிழ் · Tamil"], ["ml", "മലയാളം · Malayalam"],
  ["mr", "मराठी · Marathi"], ["or", "ଓଡ଼ିଆ · Odia"], ["bn", "বাংলা · Bengali"],
  ["gu", "�-ુજરાતી · Gujarati"], ["ur", "اردو · Urdu"],
] as const
export type Language = typeof LANGUAGES[number][0]
export type Localization = {
  title: string
  ingredients: Array<{ name: string; unit: string | null }>
  steps: Array<{ instruction: string; sensoryCue: string | null }>
}
