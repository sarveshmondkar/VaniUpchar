import { Link, Outlet } from "react-router-dom";
import { AudioLines } from "lucide-react";

// Decorative speech-wave bars (pure CSS animation).
const BARS = [28, 54, 36, 78, 48, 92, 60, 40, 72, 30, 56, 44];

export default function AuthLayout() {
  return (
    <div className="flex min-h-screen w-full bg-background">
      <div className="auth-backdrop hidden w-1/2 flex-col justify-between p-12 text-primary-foreground lg:flex">
        <Link to="/" className="flex w-fit items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 backdrop-blur">
            <AudioLines className="h-6 w-6" />
          </div>
          <div>
            <p className="text-2xl font-extrabold tracking-tight text-white">VaniUpchar</p>
            <p className="text-xs font-medium text-white/70">वाणी उपचार · Speech-Language Therapy</p>
          </div>
        </Link>

        <div className="max-w-md">
          <div className="mb-8 flex h-24 items-end gap-1.5" aria-hidden="true">
            {BARS.map((h, i) => (
              <span
                key={i}
                className="w-2.5 origin-bottom animate-wave rounded-full bg-white/80"
                style={{ height: `${h}%`, animationDelay: `${i * 0.12}s`, background: i % 5 === 3 ? "hsl(12 88% 64%)" : undefined }}
              />
            ))}
          </div>
          <h1 className="text-4xl font-extrabold leading-tight tracking-tight text-white">
            Every session documented. Every plan reviewed.
          </h1>
          <p className="mt-4 text-white/75">
            From case allocation to supervisor evaluation and clinical rating — one workspace that keeps student therapists and
            supervisors in step, so patients get prompt care.
          </p>
        </div>

        <p className="text-xs text-white/50">Smart India Hackathon 2024 · Ministry of Social Justice and Empowerment · PS 1714</p>
      </div>

      <div className="flex w-full flex-col items-center justify-center p-6 lg:w-1/2">
        <Link to="/" className="mb-8 flex items-center gap-2 lg:hidden">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <AudioLines className="h-5 w-5" />
          </div>
          <p className="text-xl font-extrabold tracking-tight text-primary">VaniUpchar</p>
        </Link>
        <div className="w-full max-w-md">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
