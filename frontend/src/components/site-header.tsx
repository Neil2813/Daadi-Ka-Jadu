import { Link, NavLink } from "react-router-dom"
import { IconBook2, IconMicrophone } from "@tabler/icons-react"

import { Button } from "@/components/ui/button"

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-[#dfe6ef] bg-white">
      <div className="mx-auto flex w-full max-w-[1168px] flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2.5 sm:px-6">
        <Link to="/"
          className="flex items-center gap-2 text-lg font-extrabold tracking-[-0.02em] text-[#3d4a5c]"
        >
          <img src="/logo.png" alt="Daadi Ka Jadu" className="size-7 rounded-full object-cover" />
          Daadi Ka Jadu
        </Link>
        <nav aria-label="Main navigation" className="flex flex-wrap items-center gap-1 text-sm font-semibold">
          {[["/", "Home"], ["/old-cookbook", "Daadi Ki Rasoi"], ["/recipes", "Family recipes"], ["/meal-planner", "Meal planner"], ["/offline", "Offline"], ["/winter-kitchen", "Winter Kitchen"]].map(([to, label]) =>
            <NavLink key={to} end={to === "/"} to={to} className={({ isActive }) =>
              `rounded-full px-3 py-2 ${isActive ? "bg-[#e8eef5] text-[#334155]" : "text-[#5f6e82] hover:bg-[#f4f7fb]"}`
            }>{label}</NavLink>)}
        </nav>
        <Button
          size="sm"
          nativeButton={false}
          render={<Link to="/upload" />}
          className="min-h-11 rounded-full bg-[#3d4a5c] px-5 text-white hover:bg-[#334155]"
        >
          <IconMicrophone className="size-4" aria-hidden />
          Add voice memo
        </Button>
      </div>
    </header>
  )
}
