import { useState } from "react"

export function baseServings(value: number | string | null | undefined) {
  const n = Number(value)
  return Number.isFinite(n) && n > 0 ? n : 1
}

export function scaledQuantity(qty: string | number | null | undefined, factor: number) {
  if (qty == null || qty === "") return ""
  if (factor === 1) return String(qty)
  const text = String(qty).trim()
  const range = text.match(/^(\d+(?:\.\d+)?)\s*[–-]\s*(\d+(?:\.\d+)?)$/)
  if (range) return range.slice(1).map((part) => String(Math.round(Number(part) * factor * 100) / 100)).join("–")
  const fraction = text.match(/^(?:(\d+)\s+)?(\d+)\s*\/\s*(\d+)$/)
  const n = fraction && Number(fraction[3]) !== 0
    ? Number(fraction[1] || 0) + Number(fraction[2]) / Number(fraction[3])
    : /^\d+(\.\d+)?$/.test(text) ? Number(text) : NaN
  return Number.isFinite(n) ? String(Math.round(n * factor * 100) / 100) : text
}

export function ServingControl({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-card px-4 py-3">
    <span className="text-sm font-medium">Servings</span>
    <button type="button" className="vayu-tag" aria-label="Fewer servings" disabled={value <= 1} onClick={() => onChange(value - 1)}>−</button>
    <span className="min-w-5 text-center tabular-nums">{value}</span>
    <button type="button" className="vayu-tag" aria-label="More servings" disabled={value >= 100} onClick={() => onChange(value + 1)}>+</button>
  </div>
}

export function useServings(original: number | string | null | undefined) {
  const base = baseServings(original)
  const [servings, setServings] = useState(base)
  return { servings, setServings, factor: servings / base }
}
