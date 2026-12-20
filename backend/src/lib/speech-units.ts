import type { Language } from "@/lib/languages"

const gram: Record<Language, string> = {
  en: "gram", hi: "ग्राम", kn: "ಗ್ರಾಂ", te: "గ్రాములు", ta: "கிராம்",
  ml: "ഗ്രാം", mr: "ग्रॅम", or: "ଗ୍ରାମ", bn: "গ্রাম", gu: "ગ્રામ", ur: "گرام",
}

// Expand the unit only after a number so ordinary letters and words stay intact.
export function expandGramUnit(text: string, language: Language): string {
  return text.replace(/(?<![\p{L}\p{M}\p{N}])(\p{N}+(?:[.,٫]\p{N}+)?(?:\s*[–—-]\s*\p{N}+(?:[.,٫]\p{N}+)?)?)\s*g(?![\p{L}\p{M}\p{N}])/giu,
    (_, amount: string) => amount + " " + gram[language])
}
