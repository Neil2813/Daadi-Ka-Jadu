import { useEffect, useState } from "react"
import { Link, useParams } from "react-router-dom"

import { CookMode } from "@/components/cook-mode"
import { Button } from "@/components/ui/button"
import type { RecipeData } from "@/lib/schema"

export function CookPage() {
  const { id } = useParams<{ id: string }>()
  const [recipe, setRecipe] = useState<RecipeData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [mimeType, setMimeType] = useState<string>()

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    fetch(`/api/recipes/${id}`)
      .then(async (res) => {
        if (!res.ok) throw new Error("Recipe not found")
        return res.json()
      })
      .then((data) => {
        if (!cancelled) {
          setRecipe(data.recipe)
          setMimeType(data.memo?.mimeType)
          setLoading(false)
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load recipe")
          setLoading(false)
        }
      })
    return () => {
      cancelled = true
    }
  }, [id])

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-muted-foreground">
        Loading recipe…
      </div>
    )
  }

  if (error || !recipe) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4">
        <p className="text-muted-foreground">{error ?? "Recipe not found"}</p>
        <Button render={<Link to="/" />} nativeButton={false}>
          Back to recipes
        </Button>
      </div>
    )
  }

  return (
    <CookMode recipe={recipe} mimeType={mimeType} />
  )
}

