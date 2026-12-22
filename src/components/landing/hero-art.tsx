/**
 * The hero illustration: a made-up app window on a gradient, tilted, with a step marker, an
 * arrow and a pixelated region. It is plain markup, so it costs nothing to load.
 */
export function HeroArt() {
  return (
    <div
      className="relative overflow-hidden rounded-3xl border border-black/5 shadow-2xl shadow-fuchsia-500/20 dark:border-white/10"
      role="img"
      aria-label="Example: a screenshot in a browser frame on a gradient background, with a numbered step, an arrow and a pixelated region"
    >
      <div className="aspect-[16/11] bg-[linear-gradient(135deg,#f0abfc,#a78bfa_55%,#60a5fa)] p-[8%] [perspective:1400px]">
        <div className="relative h-full [transform:rotateY(-14deg)_rotateX(6deg)_rotate(-1deg)] overflow-hidden rounded-xl bg-white shadow-[0_40px_70px_-20px_rgba(30,27,75,0.65)]">
          {/* Browser bar */}
          <div className="flex h-[11%] items-center gap-[2%] border-b border-zinc-200 bg-zinc-100 px-[3%]">
            <span className="aspect-square h-[30%] rounded-full bg-zinc-300" />
            <span className="aspect-square h-[30%] rounded-full bg-zinc-300" />
            <span className="aspect-square h-[30%] rounded-full bg-zinc-300" />
            <span className="mx-auto flex h-[58%] w-[46%] items-center justify-center rounded-md bg-white font-mono text-[clamp(7px,1vw,11px)] text-zinc-500">
              app.northwind.example
            </span>
          </div>
          {/* Page */}
          <div className="grid h-[89%] grid-cols-[22%_1fr]">
            <div className="space-y-[7%] border-r border-zinc-100 bg-zinc-50 p-[10%]">
              <div className="h-[6%] w-3/4 rounded bg-fuchsia-600" />
              <div className="h-[4%] rounded bg-fuchsia-100" />
              <div className="h-[4%] w-5/6 rounded bg-zinc-200" />
              <div className="h-[4%] w-4/6 rounded bg-zinc-200" />
              <div className="h-[4%] w-5/6 rounded bg-zinc-200" />
            </div>
            <div className="space-y-[4%] p-[5%]">
              <div className="h-[7%] w-1/3 rounded bg-zinc-800" />
              <div className="grid h-[22%] grid-cols-3 gap-[4%]">
                <div className="rounded-lg border border-zinc-200 p-[10%]">
                  <div className="h-1/4 w-1/2 rounded bg-zinc-200" />
                  <div className="mt-[12%] h-1/3 w-3/4 rounded bg-zinc-800" />
                </div>
                <div className="rounded-lg border border-zinc-200 p-[10%]">
                  <div className="h-1/4 w-1/2 rounded bg-zinc-200" />
                  <div className="mt-[12%] h-1/3 w-2/3 rounded bg-zinc-800" />
                </div>
                <div className="rounded-lg border-2 border-rose-500 p-[10%]">
                  <div className="h-1/4 w-1/2 rounded bg-zinc-200" />
                  <div className="mt-[12%] h-1/3 w-3/4 rounded bg-emerald-500" />
                </div>
              </div>
              <div className="flex h-[36%] items-end gap-[3%] rounded-lg border border-zinc-200 p-[4%]">
                {[40, 62, 48, 75, 58, 88, 70, 96, 82].map((h, i) => (
                  <span key={i} className="flex-1 rounded-t bg-gradient-to-t from-violet-600 to-violet-400" style={{ height: `${h}%` }} />
                ))}
              </div>
              <div className="flex h-[10%] items-center gap-[3%]">
                <div className="h-1/2 w-1/4 rounded bg-zinc-200" />
                {/* Pixelated value */}
                <div className="grid h-[70%] w-[34%] grid-cols-8 grid-rows-2 overflow-hidden rounded-sm">
                  {["#a1a1aa", "#d4d4d8", "#71717a", "#e4e4e7", "#a1a1aa", "#52525b", "#d4d4d8", "#a1a1aa", "#e4e4e7", "#71717a", "#d4d4d8", "#a1a1aa", "#52525b", "#e4e4e7", "#71717a", "#d4d4d8"].map((c, i) => (
                    <span key={i} style={{ backgroundColor: c }} />
                  ))}
                </div>
              </div>
            </div>
          </div>
          {/* Annotations */}
          <span className="absolute top-[19%] right-[4%] flex aspect-square w-[6.5%] items-center justify-center rounded-full bg-rose-500 font-heading text-[clamp(9px,1.3vw,15px)] font-bold text-white ring-2 ring-white">
            1
          </span>
          <svg viewBox="0 0 100 60" className="absolute top-[46%] left-[38%] w-[30%] overflow-visible" aria-hidden="true">
            <path d="M4 54 C 30 50, 60 34, 86 10" fill="none" stroke="#f43f5e" strokeWidth="5" strokeLinecap="round" />
            <path d="M96 2 L70 6 L88 24 Z" fill="#f43f5e" />
          </svg>
        </div>
      </div>
    </div>
  );
}
