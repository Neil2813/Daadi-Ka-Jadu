import { useEffect, useRef, useState } from "react"
import { Link, useParams } from "react-router-dom"
import { ArrowLeft, ChefHat } from "lucide-react"
import { CookMode } from "@/components/cook-mode"
import { IngredientQuantity } from "@/components/ingredient-quantity"
import type { Ingredient, RecipeData } from "@/lib/schema"
import { CookingJournal } from "@/components/cooking-journal"
import { RecipeCardExport } from "@/components/recipe-card-export"
import { CookbookPhoto } from "@/components/cookbook-photo"
import { SubstitutionIdeas } from "@/components/substitution-ideas"
import { COOKBOOK_API, cookbookFetch, readDetails, recipeDetails, recordView, saveDetails } from "@/lib/cookbook"

type CookbookRecipe = Record<string, any>

function useCookbookRecipe(slug?: string) {
  const [recipe, setRecipe] = useState<CookbookRecipe | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    if (!slug) return
    const controller = new AbortController()
    setRecipe(null)
    setError(null)
    cookbookFetch(`${COOKBOOK_API}/recipes/${encodeURIComponent(slug)}`, controller.signal)
      .then(async (response) => {
        if (!response.ok) throw new Error(`Cookbook API returned ${response.status}`)
        const data = await response.json()
        return data.recipe ?? data.data ?? data
      })
      .then((data) => {
        if (controller.signal.aborted) return
        saveDetails({ ...readDetails(), [slug]: recipeDetails(data) })
        setRecipe(data)
      })
      .catch((err: Error) => { if (!controller.signal.aborted) setError(err.message) })
    return () => controller.abort()
  }, [slug])
  return { recipe, error }
}

function amount(ingredient: CookbookRecipe) {
  return ingredient.grams != null
    ? `${ingredient.grams}${ingredient.grams_max != null ? `–${ingredient.grams_max}` : ""} g${ingredient.estimate ? " (estimated)" : ""}`
    : ingredient.book_amount ?? ""
}

function stepText(step: any): string {
  return typeof step === "string" ? step : step?.text ?? step?.instruction ?? ""
}

function archiveIngredient(ing: CookbookRecipe): Ingredient {
  return {
    name: [ing.name, ing.prep].filter(Boolean).join(", "),
    qty: ing.grams != null ? (ing.grams_max != null ? `${ing.grams}–${ing.grams_max}` : ing.grams) : ing.book_amount ?? null,
    unit: ing.grams != null ? "g" : null,
    quantityType: ing.grams != null ? (ing.estimate || ing.grams_max != null ? "estimated" : "exact") : "unknown",
    quantitySource: ing.grams != null ? "Decent Cookbooks · published quantity" : "Decent Cookbooks · original measure",
  }
}

export function OldRecipePage({ cook = false }: { cook?: boolean }) {
  const { slug } = useParams<{ slug: string }>()
  const { recipe, error } = useCookbookRecipe(slug)
  const countedSlug = useRef<string | null>(null)
  useEffect(() => {
    if (cook || !recipe || !slug || countedSlug.current === slug) return
    countedSlug.current = slug
    recordView(slug)
    void fetch(`/api/cookbook/${encodeURIComponent(slug)}/view`, { method: "POST", keepalive: true }).catch(() => undefined)
  }, [cook, recipe, slug])
  const detailPath = `/old-cookbook/${encodeURIComponent(slug ?? "")}`

  if (!recipe) return <main className="mx-auto max-w-4xl p-6"><Link className="underline" to="/old-cookbook">Back to cookbook</Link><p className="mt-5" role={error ? "alert" : "status"}>{error ?? "Loading recipe…"}</p></main>

  const steps: any[] = recipe.method ?? []
  const heat = Math.max(0, Math.min(5, Math.round(recipe.heat?.level ?? 0)))
  const mappedRecipe: RecipeData = {
    _id: slug ?? "archive", memoId: "", title: recipe.name ?? "Cookbook recipe",
    tags: [], tips: [], servings: recipe.serves ?? recipe.servings ?? null,
    ingredients: (recipe.ingredients ?? []).map(archiveIngredient),
    steps: steps.map((step) => ({ instruction: stepText(step), sensoryCue: typeof step === "object" ? step?.sensoryCue ?? step?.sensory_cue ?? null : null })),
    substitutions: Object.entries(recipe.diet_swaps ?? {}).flatMap(([diet, swaps]) =>
      Array.isArray(swaps) ? swaps.filter((swap) => typeof swap.instead_of === "string" && typeof swap.use === "string")
        .map((swap) => ({ diet, insteadOf: swap.instead_of, use: swap.use, gramsPerGram: swap.grams_per_gram, tip: swap.tip })) : []),
  }
  if (cook) return <CookMode archive heat={heat} backPath={detailPath} recipe={mappedRecipe} />

  return <main className="vayu-page"><article className="vayu-container space-y-4 py-6">
    <Link to="/old-cookbook" className="vayu-pill"><ArrowLeft size={18}/> Back to cookbook</Link>
    <header className="vayu-heading"><h1>{recipe.name}</h1><p>{recipe.subtitle ?? "Daadi's Old Cookbook"}</p></header>
    {slug && <figure>
      <CookbookPhoto key={slug} slug={slug} src={recipe.images?.jpg ?? recipe.image_url} name={recipe.name} large />
      <figcaption className="mt-1 text-xs text-muted-foreground"><a className="underline" href="https://decentespresso.com/cookbooks/" target="_blank" rel="noreferrer">Decent Cookbooks</a> · CC BY 4.0</figcaption>
    </figure>}
    <RecipeCardExport recipe={mappedRecipe} sourceCredit={`Decent Cookbooks · CC BY 4.0 · ${recipe.web_url ?? "https://decentespresso.com/cookbooks/"}`} />
    <section className={"vayu-hero vayu-level-" + heat}>
      <div className="flex flex-wrap items-center gap-4">
        {recipe.nutrition?.kcal_per_portion != null && <div className="vayu-hero-badge"><strong>{recipe.nutrition.kcal_per_portion}</strong><span>kcal / portion</span></div>}
        <div className="flex-1"><h2>{recipe.name}</h2><p>{recipe.description}</p></div>
      </div>
      <div className="vayu-hero-footer flex flex-wrap items-center gap-2">{[recipe.diet, recipe.prep_time && "Prep " + recipe.prep_time, recipe.cook_time && "Cook " + recipe.cook_time, recipe.heat && "Heat " + (recipe.heat.label ?? recipe.heat.level), recipe.fragrance && "Fragrance " + (recipe.fragrance.label ?? recipe.fragrance.level)].filter(Boolean).map((label) => <span key={String(label)} className="vayu-tag">{label}</span>)}
        <Link to={detailPath + "/cook"} className="vayu-action ml-auto"><ChefHat size={18}/> Start Cook Mode</Link>
      </div>
    </section>
    <div className="grid items-start gap-4 lg:grid-cols-[1.55fr_1fr]">
      <div className="grid gap-4">
        <section className="vayu-card"><h2>Method</h2><ol className="mt-3 space-y-3">{steps.map((step, i) => <li key={i} className="flex gap-3"><span className="vayu-tag h-7 shrink-0">{i + 1}</span><span>{stepText(step)}</span></li>)}</ol></section>
        {!!recipe.masalas?.length && <section className="vayu-card"><h2>Masala breakdowns</h2><div className="mt-3 grid gap-3">{recipe.masalas.map((mix: CookbookRecipe, i: number) => <div key={i} className="rounded-xl border border-[#dfe6ef] p-3"><h3 className="font-bold">{mix.name} {mix.total_grams != null ? "· " + mix.total_grams + " g" : ""}</h3>{mix.when && <p className="vayu-muted text-sm">{mix.when}</p>}{mix.finish && <p className="mt-1 text-sm">{mix.finish}</p>}<ul className="mt-2 text-sm">{(recipe.ingredients ?? []).filter((ing: CookbookRecipe) => ing.masala === mix.name || ing.masala === mix.number).map((ing: CookbookRecipe, j: number) => <li key={j}>{ing.name} · {amount(ing)}</li>)}</ul></div>)}</div></section>}
      </div>
      <section className="vayu-card"><h2>Weighed ingredients</h2><ul className="mt-3 divide-y divide-[#dfe6ef]">{(recipe.ingredients ?? []).map((ing: CookbookRecipe, i: number) => <li key={i} className="py-3 text-sm"><IngredientQuantity ingredient={archiveIngredient(ing)} displayName={ing.optional ? `${archiveIngredient(ing).name} (optional)` : archiveIngredient(ing).name} /></li>)}</ul></section>
    </div>
    <SubstitutionIdeas ingredients={mappedRecipe.ingredients} substitutions={mappedRecipe.substitutions} />
    <p className="vayu-muted text-sm"><a className="underline" href={recipe.web_url ?? "https://decentespresso.com/cookbooks/"} target="_blank" rel="noreferrer">Decent Cookbooks</a> · {recipe.source_book?.title ?? recipe.book ?? "Indian cooking collection"} · CC BY 4.0 where applicable</p>
    {slug && <CookingJournal recipeKey={`archive:${slug}`} />}
  </article></main>
}
