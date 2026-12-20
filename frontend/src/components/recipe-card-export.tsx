import type { RecipeData } from "@/lib/schema"
import { quantityProvenance } from "@/lib/kitchen-units"
import { createPortal } from "react-dom"

export function RecipeCardExport({ recipe, sourceCredit }: { recipe: RecipeData; sourceCredit?: string }) {
  return <>
    <button type="button" className="vayu-pill" onClick={() => window.print()}>Print / save recipe card</button>
    {createPortal(<article className="print-recipe-card">
      <p>Daadi Ka Jadu · Family recipe card</p>
      <h1>{recipe.title}</h1>
      {recipe.summary && <p>{recipe.summary}</p>}
      <p>{[recipe.servings && `Servings · ${recipe.servings}`, recipe.taughtBy && `Taught by ${recipe.taughtBy}`].filter(Boolean).join(" · ")}</p>
      {recipe.story && <p>{recipe.story}</p>}
      <h2>Ingredients</h2>
      <ul>{recipe.ingredients.map((item, i) => <li key={i}>
        {[item.qty, item.unit, item.name].filter(Boolean).join(" ")} · {quantityProvenance(item).label}
        {item.sourcePhrase ? ` · “${item.sourcePhrase}”` : ""}
      </li>)}</ul>
      <h2>Method</h2><ol>{recipe.steps.map((step, i) => <li key={i}>{step.instruction}{step.sensoryCue ? ` · ${step.sensoryCue}` : ""}</li>)}</ol>
      {!!recipe.tips.length && <><h2>Tips</h2><ul>{recipe.tips.map((tip, i) => <li key={i}>{tip}</li>)}</ul></>}
      {sourceCredit && <p className="mt-4 text-sm">{sourceCredit}</p>}
    </article>, document.body)}
  </>
}
