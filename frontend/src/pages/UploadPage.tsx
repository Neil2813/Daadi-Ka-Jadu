import { UploadPanel } from "@/components/upload-panel"

export function UploadPage() {
  return (
    <main className="vayu-page"><div className="vayu-container space-y-4">
      <header className="vayu-heading">
        <h1>
          Add a Dadi memo
        </h1>
        <p>
          Record or upload audio or video. We transcribe it, pull
          out the recipe, and keep the story behind it exactly as it was told.
        </p>
      </header>
      <div className="vayu-card"><UploadPanel /></div>
    </div></main>
  )
}

