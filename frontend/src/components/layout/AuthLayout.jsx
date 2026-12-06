import { Link, Outlet } from "react-router-dom";
import BrandMark from "@/components/layout/BrandMark";

// A spoken phrase drawn as a static waveform: quiet bars with one stressed syllable in coral.
const WAVE = [6, 10, 16, 12, 22, 30, 18, 26, 38, 30, 20, 12, 8, 14, 24, 34, 46, 40, 28, 18, 10, 6, 12, 20, 16, 10, 6, 4];
const STRESS = new Set([15, 16, 17]);

function Waveform() {
  return (
    <svg viewBox={`0 0 ${WAVE.length * 10} 60`} className="h-16 w-full max-w-sm" aria-hidden="true" preserveAspectRatio="xMinYMid meet">
      {WAVE.map((h, i) => (
        <rect key={i} x={i * 10} y={30 - h / 2} width="4" height={h} rx="2" className={STRESS.has(i) ? "fill-[hsl(12_85%_64%)]" : "fill-white/50"} />
      ))}
    </svg>
  );
}

export default function AuthLayout() {
  return (
    <div className="flex min-h-screen w-full bg-background">
      <aside className="hidden w-[44%] max-w-[640px] flex-col justify-between bg-[hsl(182_45%_14%)] p-12 lg:flex">
        <Link to="/" className="w-fit rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60">
          <BrandMark inverted />
        </Link>

        <div className="max-w-md">
          <Waveform />
          <h1 className="mt-8 text-[32px] font-semibold leading-[1.15] text-white">Every session documented. Every plan reviewed.</h1>
          <p className="mt-4 text-[15px] leading-relaxed text-white/70">
            From case allocation to supervisor evaluation and clinical rating, one workspace keeps student therapists and supervisors in step, so
            patients get prompt care.
          </p>
        </div>

        <p className="text-xs text-white/45">Smart India Hackathon 2024 · Ministry of Social Justice and Empowerment · PS 1714</p>
      </aside>

      <main className="flex w-full flex-1 flex-col items-center justify-center px-4 py-10 sm:px-6">
        <Link to="/" className="mb-10 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden">
          <BrandMark />
        </Link>
        <div className="w-full max-w-[400px]">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
