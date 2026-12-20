import { useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { ArrowRight, CookingPot, Leaf, Search, Snowflake, Soup, Sparkles, Wheat, Wine } from "lucide-react"

const dishes = [
  { name: "Gajar ka Halwa", search: "halwa carrot sweet", category: "Sweets", note: "Slow-cooked carrots, milk and ghee make a warming winter classic.", time: "45 min", icon: Sparkles, sample: true },
  { name: "Sarson ka Saag", search: "sarson mustard greens vegetarian", category: "Main dishes", note: "Mustard greens simmered gently with ginger, garlic and spices.", time: "60 min", icon: Leaf },
  { name: "Makai ki Roti", search: "makai maize corn bread vegetarian", category: "Breads", note: "Rustic maize flatbread, perfect alongside a bowl of saag.", time: "30 min", icon: Wheat },
  { name: "Til Ladoo", search: "til sesame ladoo sweet", category: "Sweets", note: "Toasted sesame and jaggery rolled into festive winter bites.", time: "25 min", icon: Sparkles },
  { name: "Masala Chai", search: "chai tea drink", category: "Drinks", note: "A fragrant cup of tea with warming ginger and whole spices.", time: "15 min", icon: Wine },
]

const categories = [
  { label: "Main dishes", icon: CookingPot }, { label: "Vegetarian", icon: Leaf },
  { label: "Breads", icon: Wheat }, { label: "Sweets", icon: Sparkles }, { label: "Drinks", icon: Wine },
]

export function WinterKitchenPage() {
  const [query, setQuery] = useState("")
  const [category, setCategory] = useState("")
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return dishes.filter((dish) => (!q || `${dish.name} ${dish.search} ${dish.note}`.toLowerCase().includes(q)) && (!category || dish.category === category || (category === "Vegetarian" && ["Main dishes", "Breads"].includes(dish.category))))
  }, [query, category])
  const featured = dishes[0]

  return <main className="vayu-page"><div className="vayu-container space-y-5 py-6">
    <header className="vayu-heading !pt-4">
      <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-[#536843]"><Snowflake size={17}/> Seasonal collection</p>
      <h1>Winter <span className="text-[#d95a12]">Kitchen</span></h1>
      <p>Daadi’s comforting winter favourites — made for chilly evenings, festive tables and slow afternoons.</p>
      <div className="mt-4 h-1.5 w-16 rounded-full bg-[#e36a16]"/>
    </header>

    <div className="relative">
      <Search className="pointer-events-none absolute left-4 top-3 size-5 text-[#5f6e82]"/>
      <input aria-label="Search winter recipes" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search winter recipes…" className="h-12 w-full rounded-full border border-[#d9c9b9] bg-white/80 pr-4 pl-12 text-[#3d4a5c] outline-none focus:border-[#e36a16] focus:ring-2 focus:ring-[#e36a16]/15"/>
    </div>

    {!query && !category && <section className="grid gap-4 lg:grid-cols-[1.55fr_1fr]">
      <article className="vayu-hero min-h-[270px] !content-between bg-gradient-to-br from-[#f7d98c] to-[#efb654] p-6 sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div><span className="vayu-tag border-white/80 bg-white/70 text-[#a9410c]">Daadi’s winter pick</span><h2 className="mt-5 !text-3xl sm:!text-4xl">{featured.name}</h2><p className="mt-2 max-w-md text-[#59432c]">{featured.note}</p></div>
          <span className="hidden rounded-3xl bg-white/45 p-5 text-[#c95d12] sm:block"><Soup size={56}/></span>
        </div>
        <div className="vayu-hero-footer flex flex-wrap items-center justify-between gap-3 !border-[#9d641f]/25">
          <span className="text-sm font-semibold">{featured.time} <span className="px-2">·</span> Vegetarian <span className="px-2">·</span> Comfort food</span>
          <Link className="vayu-action" to="/winter-sample">Explore recipe <ArrowRight size={16}/></Link>
        </div>
      </article>
      <section className="vayu-card !rounded-[24px] !p-5 sm:!p-6">
        <h2 className="!text-xl">Daadi’s recommendations</h2><p className="vayu-muted mt-1 text-sm">A little warmth for the season</p>
        <div className="mt-4 grid gap-2">{dishes.slice(1, 4).map((dish) => <Link key={dish.name} to={`/old-cookbook?q=${encodeURIComponent(dish.name)}`} className="flex items-center gap-3 rounded-2xl bg-[#fff6ed] p-3 transition hover:bg-[#ffedda]">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-white text-[#d95a12]"><dish.icon size={22}/></span><span className="min-w-0 flex-1"><strong className="block truncate">{dish.name}</strong><span className="block truncate text-sm text-[#697281]">{dish.note}</span></span><span className="text-[#d95a12]">›</span>
        </Link>)}</div>
      </section>
    </section>}

    <section className="space-y-4 pt-1">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-2xl font-extrabold tracking-tight">Explore winter recipes</h2><p className="vayu-muted mt-1 text-sm">Seasonal dishes gathered from Daadi’s kitchen.</p></div><span className="text-sm text-[#5f6e82]"><strong className="text-[#d95a12]">{filtered.length}</strong> recipes</span></div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">{categories.map(({ label, icon: Icon }) => <button key={label} aria-pressed={category === label} onClick={() => setCategory(category === label ? "" : label)} className={`vayu-pill min-h-14 justify-center rounded-2xl !border-[#f0ddca] !bg-[#fff5e9] ${category === label ? "!border-[#dd6418] !bg-[#ffe6cb]" : ""}`}><Icon size={18} className="text-[#d95a12]"/>{label}</button>)}</div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{filtered.map((dish) => <article key={dish.name} className="vayu-recipe-card !min-h-[220px] !rounded-[22px] border border-[#f0ddca] bg-white/90">
        <div className="flex items-start justify-between gap-3"><span className="vayu-tag border-[#f0ddca] bg-[#fff6ed] text-[#b54c12]">{dish.category}</span><span className="flex size-10 items-center justify-center rounded-xl bg-[#fff2e2] text-[#d95a12]"><dish.icon size={21}/></span></div>
        <h3 className="text-xl font-extrabold tracking-tight">{dish.name}</h3><p className="vayu-muted text-sm leading-relaxed">{dish.note}</p>
        <div className="vayu-hero-footer mt-auto flex items-center justify-between gap-2 !border-[#f0ddca] text-sm"><span className="text-[#697281]">{dish.time}</span><Link className="font-semibold text-[#c45110] hover:underline" to={dish.sample ? "/winter-sample" : `/old-cookbook?q=${encodeURIComponent(dish.name)}`}>{dish.sample ? "View walkthrough" : "Find in cookbook"} →</Link></div>
      </article>)}</div>
      {filtered.length === 0 && <p className="vayu-card text-sm">No winter recipes match. Try another search or category.</p>}
    </section>
  </div></main>
}
