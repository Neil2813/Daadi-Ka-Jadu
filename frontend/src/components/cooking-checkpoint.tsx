import { useState } from "react"
import { checkpointAdvice, onionCheckpoint, type CheckState } from "@/lib/cooking-guide"

export function CookingCheckpoint({ instruction, onAdjustment }: {
  instruction: string; onAdjustment: (advice: string | null) => void
}) {
  const [state, setState] = useState<CheckState | string>("")
  const onions = onionCheckpoint(instruction)
  const options = onions ? ["Pale", "Golden", "Dark"] : ["On track", "Too thick", "Too dry", "Still firm"]
  function advice(choice: string) {
    if (onions) {
      if (choice === "Pale") return "Continue cooking gently and stir as directed. Check again for the colour in the recipe."
      if (choice === "Golden") return "If this matches the recipe’s cue, continue to the next step."
      return "Lower the heat or take the pan off the heat. Check for scorching before continuing."
    }
    return checkpointAdvice(choice as CheckState, instruction)
  }
  return <section className="vayu-card space-y-2">
    <h2>Taste check</h2>
    <p className="vayu-muted text-sm">{onions ? "What colour are the onions?" : "How does this step look or feel?"}</p>
    <div className="flex flex-wrap gap-2">{options.map((option, i) => <button key={option} type="button"
      className="vayu-pill" aria-pressed={state === option} onClick={() => {
        setState(option)
        onAdjustment(option === "On track" || option === "Golden" ? null : advice(option))
      }}>
      {onions && <span aria-hidden className="size-6 rounded-full border border-black/10"
        style={{ background: ["#e9dcc4", "#c58a38", "#65432b"][i] }} />}{option}
    </button>)}</div>
    {state && <p role="status" className="rounded-xl bg-muted p-3 text-sm">{advice(state)}</p>}
  </section>
}
