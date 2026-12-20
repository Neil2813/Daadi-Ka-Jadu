import { z } from "zod"

export const LANGUAGES = ["en", "hi", "kn", "te", "ta", "ml", "mr", "or", "bn", "gu", "ur"] as const
export const languageSchema = z.enum(LANGUAGES)
export type Language = z.infer<typeof languageSchema>
export const languageNames: Record<Language, string> = {
  en: "English", hi: "Hindi", kn: "Kannada", te: "Telugu", ta: "Tamil",
  ml: "Malayalam", mr: "Marathi", or: "Odia", bn: "Bengali", gu: "Gujarati", ur: "Urdu",
}
export const localizationSchema = z.object({
  title: z.string().min(1),
  ingredients: z.array(z.object({ name: z.string().min(1), unit: z.string().nullable() })),
  steps: z.array(z.object({ instruction: z.string().min(1), sensoryCue: z.string().nullable() })),
})
export type Localization = z.infer<typeof localizationSchema>
