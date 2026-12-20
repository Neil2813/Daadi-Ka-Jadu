import { useEffect, useState } from "react"
import { Link, useParams } from "react-router-dom"
import {
  IconArrowLeft,
  IconChefHat,
  IconClock,
  IconUsers,
} from "@tabler/icons-react"

import { AudioPlayer } from "@/components/audio-player"
import { RecipeEditor } from "@/components/recipe-editor"
import { IngredientReview } from "@/components/ingredient-review"
import { FamilyDetails } from "@/components/family-details"
import { EvidenceTimeline } from "@/components/evidence-timeline"
import { CookingJournal } from "@/components/cooking-journal"
import { FamilyVariations } from "@/components/family-variations"
import { RecipeCardExport } from "@/components/recipe-card-export"
import { baseServings, ServingControl } from "@/components/servings"
import type { Ingredient, RecipeData } from "@/lib/schema"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"

type RecipeDetail = RecipeData

interface MemoDetail {
  originalName: string
  mimeType?: string
  transcript?: string | null
  detectedLang?: string | null
}

export function RecipePage() {
  const { id } = useParams<{ id: string }>()
  const [recipe, setRecipe] = useState<RecipeDetail | null>(null)
  const [memo, setMemo] = useState<MemoDetail | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [selectedServings, setSelectedServings] = useState<number | null>(null)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    setSelectedServings(null)
    setError(null)
    fetch(`/api/recipes/${id}`)
      .then(async (res) => {
        if (!res.ok) throw new Error("Recipe not found")
        return res.json()
      })
      .then((data) => {
        if (!cancelled) {
          setRecipe(data.recipe)
          setMemo(data.memo ?? null)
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
      <main className="mx-auto w-full max-w-3xl px-4 py-12 text-muted-foreground">
        Loading recipe…
      </main>
    )
  }

  if (error || !recipe) {
    return (
      <main className="mx-auto flex w-full max-w-3xl flex-col items-start gap-4 px-4 py-12">
        <p className="text-muted-foreground">{error ?? "Recipe not found"}</p>
        <Button variant="ghost" size="sm" nativeButton={false} render={<Link to="/" />}>
          <IconArrowLeft className="size-4" aria-hidden />
          All recipes
        </Button>
      </main>
    )
  }

  const totalTime = (recipe.prepMin ?? 0) + (recipe.cookMin ?? 0)
  const base = baseServings(recipe.servings)
  const servings = selectedServings ?? base
  async function saveIngredients(ingredients: Ingredient[]) {
    const response = await fetch(`/api/recipes/${recipe!._id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ingredients }),
    })
    const data = await response.json()
    if (!response.ok) throw new Error(data.error ?? "Could not save ingredients.")
    setRecipe(data.recipe)
  }

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:py-12">
      <Button
        variant="ghost"
        size="sm"
        nativeButton={false}
        render={<Link to="/" />}
      >
        <IconArrowLeft className="size-4" aria-hidden />
        All recipes
      </Button>

      <header className="mt-4 space-y-3">
        <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
          {recipe.title}
        </h1>
        {recipe.summary ? (
          <p className="text-lg text-muted-foreground">{recipe.summary}</p>
        ) : null}
        <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
          {totalTime > 0 ? (
            <span className="flex items-center gap-1.5">
              <IconClock className="size-4" aria-hidden />
              {totalTime} min
            </span>
          ) : null}
          {recipe.servings ? (
            <span className="flex items-center gap-1.5">
              <IconUsers className="size-4" aria-hidden />
              {recipe.servings}
            </span>
          ) : null}
          {recipe.taughtBy ? <span>Taught by {recipe.taughtBy}</span> : null}
        </div>
        {recipe.tags.length > 0 ? (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {recipe.tags.map((tag) => (
              <Badge key={tag} variant="secondary">
                {tag}
              </Badge>
            ))}
          </div>
        ) : null}
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <Button nativeButton={false} render={<Link to={`/cook/${recipe._id}`} />}>
            <IconChefHat className="size-4" aria-hidden />
            Start Cook Mode
          </Button>
          <RecipeEditor recipe={recipe} />
          <RecipeCardExport recipe={recipe} />
        </div>
      </header>

      <Separator className="my-8" />

      <div className="grid items-start gap-6 lg:grid-cols-[0.9fr_1.4fr]">
        <aside className="vayu-card space-y-3 lg:sticky lg:top-20">
          <h2 className="font-serif text-xl font-bold">Dadi&apos;s original words</h2>
          {memo ? <>
            <p className="text-sm text-muted-foreground">{memo.originalName}{memo.detectedLang ? ` · ${memo.detectedLang}` : ""}</p>
            {memo.mimeType?.startsWith("video/") ? <video controls playsInline preload="metadata" src={`/api/memos/${recipe.memoId}/audio`} className="w-full rounded-xl" /> : <AudioPlayer src={`/api/memos/${recipe.memoId}/audio`} />}
            {memo.transcript ? <p className="whitespace-pre-wrap text-sm leading-7">{memo.transcript}</p> : <p className="text-sm text-muted-foreground">No transcript was saved for this memo.</p>}
          </> : <p className="text-sm text-muted-foreground">No original memo is available.</p>}
        </aside>
      <div className="space-y-8">
        <h2 className="font-serif text-2xl font-bold">Structured recipe</h2>
        <FamilyDetails recipe={recipe} onSave={setRecipe} />
        <EvidenceTimeline recipe={recipe} mimeType={memo?.mimeType} onSave={saveIngredients} />
        {recipe.story ? (
          <Card>
            <CardHeader>
              <CardTitle>The story</CardTitle>
              <CardDescription>Kept in the words it was told</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="whitespace-pre-line leading-relaxed text-foreground/90">
                {recipe.story}
              </p>
            </CardContent>
          </Card>
        ) : null}

        <ServingControl value={servings} onChange={setSelectedServings} />
        <IngredientReview ingredients={recipe.ingredients} recipeId={recipe._id} memoId={recipe.memoId}
          mimeType={memo?.mimeType} factor={servings / base} onSave={saveIngredients} />

        <section className="space-y-3">
          <h2 className="font-heading text-xl font-semibold">Steps</h2>
          <ol className="space-y-4">
            {recipe.steps.map((step, idx) => (
              <li key={idx} className="flex gap-4 rounded-lg border bg-card p-4">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                  {idx + 1}
                </span>
                <div className="space-y-1">
                  <p className="leading-relaxed">{step.instruction}</p>
                  {step.durationHint ? (
                    <p className="text-xs text-muted-foreground">
                      {step.durationHint}
                    </p>
                  ) : null}
                  {step.sensoryCue && <p className="text-sm text-muted-foreground">Look or smell for · {step.sensoryCue}</p>}
                </div>
              </li>
            ))}
          </ol>
        </section>

        {recipe.tips.length > 0 ? (
          <section className="space-y-3">
            <h2 className="font-heading text-xl font-semibold">Tips</h2>
            <ul className="list-disc space-y-1.5 pl-5 text-sm sm:text-base">
              {recipe.tips.map((tip, idx) => (
                <li key={idx}>{tip}</li>
              ))}
            </ul>
          </section>
        ) : null}
        <FamilyVariations key={recipe._id} recipe={recipe} />
        <CookingJournal recipeKey={`family:${recipe._id}`} servings={servings} />

      </div>
      </div>
    </main>
  )
}

