import { useState } from "react"
import { Soup } from "lucide-react"

export function CookbookPhoto({ slug, src, name, large = false }: { slug: string; src?: string | null; name: string; large?: boolean }) {
  const [failed, setFailed] = useState(false)
  const url = src || `https://fast.decentespresso.com/cookbooks/img/dishes/${large ? "" : "t/"}${slug.replace(/-/g, "_")}.jpg`
  return <div className={`flex w-full items-center justify-center overflow-hidden rounded-xl bg-[#f5efe5] ${large ? "aspect-[16/9] max-h-[440px]" : "aspect-[4/3]"}`}>
    {failed ? <div className="flex h-full items-center justify-center text-[#765d40]" aria-label={`No image for ${name}`}><Soup size={32} /></div>
      : <img src={url} alt={large ? name : ""} loading={large ? "eager" : "lazy"} decoding="async"
        className="block h-full w-full object-contain object-center" onError={() => setFailed(true)} />}
  </div>
}
