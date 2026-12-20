import type { RecipeData } from "@/lib/schema"

export type SavedCook = { key: string; recipe: RecipeData; archive: boolean; heat: number; savedAt: string; backPath?: string }
const STORAGE = "daadi-offline-cooks-v1"
export function savedCooks(): SavedCook[] {
  try { return JSON.parse(localStorage.getItem(STORAGE) ?? "[]") as SavedCook[] } catch { return [] }
}
export function removeCook(key: string) {
  localStorage.setItem(STORAGE, JSON.stringify(savedCooks().filter((item) => item.key !== key)))
}
export async function saveCook(item: Omit<SavedCook, "savedAt">) {
  if (!("serviceWorker" in navigator)) throw new Error("This browser does not support offline storage.")
  const registration = await navigator.serviceWorker.register("/sw.js")
  await navigator.serviceWorker.ready
  const worker = registration.active ?? registration.waiting ?? registration.installing
  if (!worker) throw new Error("Offline storage could not be started.")
  const urls = ["/", ...performance.getEntriesByType("resource").map((entry) => entry.name)]
  await new Promise<void>((resolve, reject) => {
    const channel = new MessageChannel()
    const timer = window.setTimeout(() => reject(new Error("Offline preparation timed out.")), 30000)
    channel.port1.onmessage = (event) => {
      window.clearTimeout(timer)
      if (event.data.ok) resolve()
      else reject(new Error("Some app files could not be saved. Try again while online."))
    }
    worker.postMessage({ type: "CACHE_SHELL", urls }, [channel.port2])
  })
  const items = savedCooks().filter((entry) => entry.key !== item.key)
  localStorage.setItem(STORAGE, JSON.stringify([{ ...item, savedAt: new Date().toISOString() }, ...items]))
}
