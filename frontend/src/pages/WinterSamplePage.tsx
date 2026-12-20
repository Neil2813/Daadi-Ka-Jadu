import { Link } from "react-router-dom"
import { ArrowLeft, ChefHat } from "lucide-react"
import { CookMode } from "@/components/cook-mode"
import { IngredientQuantity } from "@/components/ingredient-quantity"
import { winterSample, winterTranscript } from "@/lib/winter-sample"
import { CookingJournal } from "@/components/cooking-journal"
import { RecipeCardExport } from "@/components/recipe-card-export"

export function WinterSamplePage({ cook = false }: { cook?: boolean }) {
  if (cook) return <CookMode recipe={winterSample} archive backPath="/winter-sample" />
  return <main className="vayu-page"><article className="vayu-container space-y-5 py-6">
    <Link to="/" className="vayu-pill"><ArrowLeft size={18} /> Home</Link>
    <header className="vayu-heading">
      <span className="vayu-tag">Winter sample · authored example</span>
      <h1>{winterSample.title}</h1><p>{winterSample.summary}</p>
    </header>
    <RecipeCardExport recipe={winterSample} />
    <section className="vayu-hero vayu-level-1">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2>Cook along, one cue at a time</h2><p>4 servings · about 60 minutes</p></div>
        <Link className="vayu-action" to="/winter-sample/cook"><ChefHat size={18} /> Start Cook Mode</Link>
      </div>
    </section>
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <section className="vayu-card space-y-3"><h2>Example Hinglish transcript</h2>
        <p className="leading-7">{winterTranscript}</p>
        <p className="vayu-muted text-sm">This illustrative transcript is written for the walkthrough. Record a memo to process your own family recipe.</p>
        <Link to="/upload" className="vayu-pill">Record a family memo</Link>
      </section>
      <section className="vayu-card space-y-3"><h2>Structured ingredients</h2>
        <ul className="space-y-3">{winterSample.ingredients.map((ingredient) => <li key={ingredient.name}>
          <IngredientQuantity ingredient={ingredient} displayName={ingredient.name} />
        </li>)}</ul>
      </section>
    </div>
    <section className="vayu-card"><h2>Method</h2><ol className="mt-3 list-decimal space-y-2 pl-5">
      {winterSample.steps.map((step) => <li key={step.instruction}>{step.instruction}</li>)}
    </ol></section>
    <CookingJournal recipeKey="sample:winter-sample" />
  </article></main>
}
