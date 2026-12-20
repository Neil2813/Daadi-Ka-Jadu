import { BrowserRouter, Outlet, Route, Routes } from "react-router-dom"
import { lazy, Suspense } from "react"

import { SiteHeader } from "@/components/site-header"
import { Toaster } from "@/components/ui/sonner"
import { HomePage } from "@/pages/HomePage"
import { OfflinePage, OfflineCookPage } from "@/pages/OfflinePage"
import { MealPlannerPage } from "@/pages/MealPlannerPage"

const CookPage = lazy(() => import("@/pages/CookPage").then((m) => ({ default: m.CookPage })))
const OldCookbookPage = lazy(() => import("@/pages/OldCookbookPage").then((m) => ({ default: m.OldCookbookPage })))
const OldRecipePage = lazy(() => import("@/pages/OldRecipePage").then((m) => ({ default: m.OldRecipePage })))
const RecipePage = lazy(() => import("@/pages/RecipePage").then((m) => ({ default: m.RecipePage })))
const RecipesPage = lazy(() => import("@/pages/RecipesPage").then((m) => ({ default: m.RecipesPage })))
const UploadPage = lazy(() => import("@/pages/UploadPage").then((m) => ({ default: m.UploadPage })))
const WinterSamplePage = lazy(() => import("@/pages/WinterSamplePage").then((m) => ({ default: m.WinterSamplePage })))
const WinterKitchenPage = lazy(() => import("@/pages/WinterKitchenPage").then((m) => ({ default: m.WinterKitchenPage })))

function SiteLayout() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <div className="flex-1">
        <Outlet />
      </div>
    </div>
  )
}

export function App() {
  return (
    <>
      <BrowserRouter>
        <Suspense fallback={<main className="vayu-page"><p className="vayu-container py-8" role="status">Loading kitchen…</p></main>}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route element={<SiteLayout />}>
            <Route path="/winter-sample" element={<WinterSamplePage />} />
            <Route path="/winter-kitchen" element={<WinterKitchenPage />} />
            <Route path="/upload" element={<UploadPage />} />
            <Route path="/recipes" element={<RecipesPage />} />
            <Route path="/meal-planner" element={<MealPlannerPage />} />
            <Route path="/offline" element={<OfflinePage />} />
            <Route path="/old-cookbook" element={<OldCookbookPage />} />
            <Route path="/old-cookbook/:slug" element={<OldRecipePage />} />
            <Route path="/recipes/:id" element={<RecipePage />} />
          </Route>
          <Route path="/winter-sample/cook" element={<WinterSamplePage cook />} />
          <Route path="/cook/:id" element={<CookPage />} />
          <Route path="/offline-cook/:key" element={<OfflineCookPage />} />
          <Route path="/old-cookbook/:slug/cook" element={<OldRecipePage cook />} />
        </Routes>
        </Suspense>
      </BrowserRouter>
      <Toaster richColors />
    </>
  )
}

