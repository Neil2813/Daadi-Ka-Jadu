export function stepSensoryCue(instruction: string, supplied?: string | null): { text: string; source: string } | null {
  if (supplied?.trim()) return { text: supplied.trim(), source: "Recipe cue" }
  const match = instruction.match(/\b(?:until|when|once|till)\s+[^.!?;]+/i)
  if (!match || !/\b(?:golden|brown|clear|soft|crisp|crackle\w*|sizzl\w*|fragrant|aroma|smell\w*|separat\w*|thick\w*|smooth|bubble\w*|translucent|dry|tender|pink|red|steam\w*)\b/i.test(match[0])) return null
  return { text: match[0], source: "From step" }
}
