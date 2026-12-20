export type CheckState = "On track" | "Too thick" | "Too dry" | "Still firm"

export function checkpointAdvice(state: CheckState, instruction: string): string {
  const simmering = /simmer|boil|gravy|sauce|dal|reduce|stew|milk/i.test(instruction)
  if (state === "On track") return "Continue when the recipe’s sensory cue is reached."
  if (state === "Still firm") return "Keep cooking as directed and check again. Follow the recipe’s safe doneness guidance for meat and eggs."
  if (state === "Too thick" || state === "Too dry") {
    return simmering
      ? "If the recipe allows it, stir in a small splash of its cooking liquid, then reassess."
      : "Pause and check the recipe before adding liquid. The right adjustment depends on the dish."
  }
  return ""
}

const swaps: Array<{ match: RegExp; alternative: string; note: string }> = [
  { match: /\bghee\b/i, alternative: "Neutral oil", note: "Use a little at a time. The flavour will be milder." },
  { match: /\bpaneer\b/i, alternative: "Firm tofu", note: "Contains soy. Texture and browning may differ." },
  { match: /\bcoriander leaves|\bcilantro\b/i, alternative: "Mint leaves", note: "Use a smaller amount first. The aroma is different." },
  { match: /\bbutter\b/i, alternative: "Neutral oil", note: "Suitable for many savoury dishes. Baking ratios may change." },
  { match: /\byogurt|\bcurd|\bdahi\b/i, alternative: "Plain unsweetened plant yogurt", note: "Check the label for allergens and added sugar." },
]

export function suggestedSwap(name: string) {
  return swaps.find((swap) => swap.match.test(name)) ?? null
}

export function isSeasoning(name: string) {
  return /\b(salt|namak|chilli powder|chili powder|garam masala|turmeric powder)\b/i.test(name)
}

export function seasoningFactor(name: string, factor: number, gentle: boolean) {
  return gentle && factor !== 1 && isSeasoning(name) ? factor * 0.75 : factor
}

export function onionCheckpoint(instruction: string) {
  return /onion|pyaaz|pyaz/i.test(instruction) && /fry|sauté|saute|brown|golden|cook/i.test(instruction)
}
