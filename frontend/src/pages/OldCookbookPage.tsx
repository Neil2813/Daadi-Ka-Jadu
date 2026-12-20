import { OldCookbook } from "@/components/old-cookbook"

export function OldCookbookPage() {
  return (
    <main className="vayu-page">
      <div className="vayu-container space-y-4">
      <header className="vayu-heading">
        <h1>Daadi Ki Rasoi</h1>
        <p>
          Daadi&apos;s Old Cookbook, classic Indian dishes from the archive.
        </p>
      </header>
      <OldCookbook />
      </div>
    </main>
  )
}

