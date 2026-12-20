import { Gallery } from "@/components/gallery"
import { CollectionBrowser } from "@/components/collection-browser"
import { useState } from "react"

export function RecipesPage() {
  const [collection, setCollection] = useState(false)
  return (
    <main className="vayu-page"><div className="vayu-container space-y-4">
      <header className="vayu-heading">
        <h1>
          The family recipe book
        </h1>
        <p className="max-w-2xl">
          Every dish here started as someone talking, often for minutes, often
          off-topic. The words stay exactly as they were said.
        </p>
      </header>
      <div className="vayu-card">
        <div className="mb-5 flex flex-wrap gap-3">
          <button className={collection ? "text-sm underline" : "text-sm font-semibold"} onClick={() => setCollection(false)}>Recipe search</button>
          <button className={collection ? "text-sm font-semibold" : "text-sm underline"} onClick={() => setCollection(true)}>Family collections & pantry</button>
        </div>
        {collection ? <CollectionBrowser /> : <Gallery />}
      </div>
    </div></main>
  )
}

