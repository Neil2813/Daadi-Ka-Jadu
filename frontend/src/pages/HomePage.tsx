import { Link } from "react-router-dom"
import { IconBook, IconChefHat, IconMicrophone } from "@tabler/icons-react"

export function HomePage() {
  return (
    <div className="landing-page min-h-screen bg-[#F5F3EF] text-[#08090B]">
      <section className="landing-hero relative flex min-h-screen w-full flex-col overflow-hidden border-b border-[#E2DFD9]">
        <div className="landing-intro relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-4 py-16 sm:px-6">
          <div className="max-w-xl space-y-5 rounded-2xl border border-[#E2DFD9] bg-[#F5F3EF]/95 p-6 shadow-[0_1px_2px_rgb(8_9_11/0.06)] sm:p-8">
            <span className="inline-block rounded-full border border-[#08090B]/15 bg-[#FFC900]/25 px-3 py-1 text-xs font-semibold text-[#08090B]">Voice memos to structured recipes</span>
            <h1 className="text-4xl font-extrabold leading-[1.08] tracking-[-0.02em] text-[#08090B] sm:text-5xl">Daadi Ka Jadu</h1>
            <p className="max-w-md text-base leading-relaxed text-[#08090B]/75 sm:text-lg">Turn your grandma&apos;s kitchen wisdom into step-by-step recipes for everyone.</p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link to="/upload" className="landing-button inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#FFC900] px-5 py-2.5 text-sm font-bold text-[#08090B] hover:bg-[#e6b500]"><IconMicrophone className="size-4" aria-hidden /> Record or Upload</Link>
              <Link to="/recipes" className="landing-button inline-flex min-h-[44px] items-center rounded-full border border-[#08090B]/20 bg-[#08090B] px-5 py-2.5 text-sm font-semibold text-[#F5F3EF] hover:bg-[#08090B]/90">Explore Recipes</Link>
            </div>
          </div>
        </div>
      </section>
      <main className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="landing-cards grid gap-4 md:grid-cols-3">
          {([
            { to: "/upload", icon: IconMicrophone, title: "Record or Upload", description: "Upload recorded video or audio, or record Dadi live with real-time transcription.", action: "Open Studio" },
            { to: "/old-cookbook", icon: IconChefHat, title: "Daadi Ki Rasoi", description: "Browse Daadi's Old Cookbook, classic Indian dishes from the archive.", action: "Browse Archive" },
            { to: "/recipes", icon: IconBook, title: "The Family Recipe Book", description: "Search and cook from your family's saved voice-memo recipes.", action: "View Recipes" },
          ] as const).map(({ to, icon: Icon, title, description, action }) => (
            <Link key={to} to={to} className="landing-card group flex flex-col justify-between rounded-2xl border border-[#E2DFD9] bg-white p-6 shadow-[0_1px_2px_rgb(8_9_11/0.06)] hover:border-[#08090B]/30">
              <div className="space-y-3">
                <span className="inline-flex size-10 items-center justify-center rounded-full bg-[#FFC900]/25 text-[#08090B]"><Icon className="size-5" aria-hidden /></span>
                <h2 className="text-xl font-bold tracking-[-0.02em] text-[#08090B]">{title}</h2>
                <p className="text-sm leading-relaxed text-[#08090B]/70">{description}</p>
              </div>
              <span className="mt-6 text-sm font-semibold text-[#08090B] group-hover:underline">{action} →</span>
            </Link>
          ))}
        </div>
        <div className="mt-6 flex flex-wrap gap-3" aria-label="Kitchen tools">
          <Link className="vayu-pill" to="/meal-planner">Pantry meal planner →</Link>
          <Link className="vayu-pill" to="/meal-planner?tab=festival">Festival planner →</Link>
          <Link className="vayu-pill" to="/offline">Offline recipes →</Link>
          <Link className="vayu-pill" to="/winter-kitchen">Explore Winter Kitchen →</Link>
        </div>
      </main>
    </div>
  )
}
