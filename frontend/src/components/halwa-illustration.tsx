export function HalwaIllustration() {
  return <svg viewBox="0 0 520 320" role="img" aria-label="Illustration of warm carrot halwa in a serving bowl" className="h-full w-full">
    <defs>
      <linearGradient id="bowl" x1="0" y1="0" x2="0" y2="1">
        <stop stopColor="#f6e8cf"/><stop offset="1" stopColor="#c9a37b"/>
      </linearGradient>
      <linearGradient id="halwa" x1="0" y1="0" x2="0.8" y2="1">
        <stop stopColor="#ffb14e"/><stop offset=".55" stopColor="#e77429"/><stop offset="1" stopColor="#b84c1d"/>
      </linearGradient>
      <pattern id="carrots" width="36" height="23" patternUnits="userSpaceOnUse" patternTransform="rotate(-9)">
        <path d="M2 5l13 3m7-5l10 3M7 17l14-4m5 7l8-4" fill="none" stroke="#f99c44" strokeWidth="3" strokeLinecap="round"/>
        <path d="M0 12l8 2m12-5l11 3" stroke="#b84b1f" strokeWidth="2" strokeLinecap="round"/>
      </pattern>
      <clipPath id="food"><ellipse cx="265" cy="174" rx="164" ry="55"/></clipPath>
    </defs>
    <ellipse cx="266" cy="278" rx="187" ry="20" fill="#795e40" opacity=".15"/>
    <path d="M100 175q12 95 88 107 77 16 152 0 77-15 91-107z" fill="url(#bowl)" stroke="#a9835e" strokeWidth="2"/>
    <path d="M127 225q138 48 277 0M143 244q121 39 244 0" fill="none" stroke="#b58e69" strokeWidth="2" opacity=".8"/>
    <ellipse cx="265" cy="175" rx="169" ry="60" fill="#f3ddbe" stroke="#aa815a" strokeWidth="2"/>
    <ellipse cx="265" cy="174" rx="164" ry="55" fill="url(#halwa)"/>
    <rect x="95" y="112" width="340" height="123" fill="url(#carrots)" clipPath="url(#food)" opacity=".82"/>
    {[[159,162,-28],[198,187,25],[240,150,-18],[272,188,20],[314,153,35],[356,179,-30],[384,161,15],[229,199,-22],[294,167,-25]].map(([x,y,r], i) =>
      <ellipse key={i} cx={x} cy={y} rx="12" ry="4.5" transform={`rotate(${r} ${x} ${y})`} fill={i % 3 ? "#f6d492" : "#b9cf80"} stroke="#a7793c" strokeWidth="1.2"/>)}
    <g fill="none" stroke="#ad7650" strokeWidth="4" strokeLinecap="round" opacity=".65">
      <path d="M205 112c-21-21 24-30 8-54"/><path d="M266 105c-26-25 25-39 8-70"/><path d="M322 111c-18-18 19-29 11-48"/>
    </g>
    <g transform="translate(39 212) rotate(-24)">
      <path d="M0 0q19-13 53 0Q28 14 0 0" fill="#e4772c" stroke="#b95c24" strokeWidth="2"/>
      <path d="M50 0q13-14 24-12M51 0q17-3 25 4M51 0q15 6 21 15" fill="none" stroke="#718951" strokeWidth="4" strokeLinecap="round"/>
    </g>
    <g transform="translate(444 228) rotate(24)">
      <path d="M0 0q16-12 42 0Q20 11 0 0" fill="#e4772c" stroke="#b95c24" strokeWidth="2"/>
      <path d="M39 0q14-12 21-9M40 0q15 0 21 8" fill="none" stroke="#718951" strokeWidth="4" strokeLinecap="round"/>
    </g>
  </svg>
}
