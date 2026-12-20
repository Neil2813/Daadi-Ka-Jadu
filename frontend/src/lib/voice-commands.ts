import type { Language } from "@/lib/schema"

export type VoiceCommand = "next" | "repeat" | "ingredients"
export const speechLocales: Record<Language, string> = {
  en: "en-IN", hi: "hi-IN", kn: "kn-IN", te: "te-IN", ta: "ta-IN", ml: "ml-IN",
  mr: "mr-IN", or: "or-IN", bn: "bn-IN", gu: "gu-IN", ur: "ur-PK",
}
const phrases: Record<Language, Record<VoiceCommand, string>> = {
  en: { next: "next step", repeat: "repeat", ingredients: "read ingredients" },
  hi: { next: "अगला कदम", repeat: "दोहराओ", ingredients: "सामग्री पढ़ो" },
  kn: { next: "ಮುಂದಿನ ಹಂತ", repeat: "ಮತ್ತೆ ಹೇಳಿ", ingredients: "ಪದಾರ್ಥಗಳನ್ನು ಓದಿ" },
  te: { next: "తదుపరి దశ", repeat: "మళ్లీ చెప్పండి", ingredients: "పదార్థాలు చదవండి" },
  ta: { next: "அடுத்த படி", repeat: "மீண்டும் சொல்லுங்கள்", ingredients: "பொருட்களை படியுங்கள்" },
  ml: { next: "അടുത്ത ഘട്ടം", repeat: "വീണ്ടും പറയൂ", ingredients: "ചേരുവകൾ വായിക്കുക" },
  mr: { next: "पुढची पायरी", repeat: "पुन्हा सांगा", ingredients: "साहित्य वाचा" },
  or: { next: "ପରବର୍ତ୍ତୀ ପଦକ୍ଷେପ", repeat: "ପୁଣି କୁହନ୍ତୁ", ingredients: "ଉପାଦାନ ପଢ଼ନ୍ତୁ" },
  bn: { next: "পরের ধাপ", repeat: "আবার বলুন", ingredients: "উপকরণ পড়ুন" },
  gu: { next: "આગળનું પગલું", repeat: "ફરી કહો", ingredients: "સામગ્રી વાંચો" },
  ur: { next: "اگلا قدم", repeat: "دہرائیں", ingredients: "اجزاء پڑھیں" },
}
export const commandExamples = (language: Language) => phrases[language]
const clean = (s: string) => s.toLowerCase().normalize("NFKC").replace(/[\p{P}\p{S}]/gu, " ").replace(/\s+/g, " ").trim()
export function matchVoiceCommand(text: string, language: Language): VoiceCommand | null {
  const value = clean(text)
  const english = phrases.en
  for (const command of ["next", "repeat", "ingredients"] as const) {
    if ([phrases[language][command], english[command]].some((phrase) => clean(phrase) === value)) return command
  }
  return null
}
