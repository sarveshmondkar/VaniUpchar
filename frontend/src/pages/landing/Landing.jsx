import { Link } from "react-router-dom";
import { AudioLines, ShieldCheck, Github, Sun, Moon } from "lucide-react";
import { useTheme } from "@/context/ThemeContext";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// The clinical cycle, drawn as a speech waveform: each step is one cluster of bars.
const JOURNEY = [
  { step: "Register", detail: "Coordinator records the patient and the complaint", bars: [18, 30, 22] },
  { step: "Allocate", detail: "A therapist and a supervisor take the case", bars: [34, 48, 38] },
  { step: "Plan", detail: "Goals with a baseline, a target and a cue level", bars: [52, 70, 58] },
  { step: "Review", detail: "The supervisor approves or asks for changes", bars: [44, 62, 50], accent: true },
  { step: "Sessions", detail: "Trials and correct answers logged per goal", bars: [76, 96, 84] },
  { step: "Report", detail: "Drafted from the session data, not from memory", bars: [60, 82, 66] },
  { step: "Evaluate", detail: "Supervisor feedback and a clinical rating", bars: [46, 64, 50], accent: true },
  { step: "Close", detail: "Marked improved or discontinued, history kept", bars: [26, 36, 20] },
];

const ROLES = [
  { name: "Coordinators", text: "Register patients, open cases and balance each therapist's caseload before allocating.", bar: "bg-violet-500" },
  { name: "Therapists", text: "Write measurable plans, log every session against its goals, and book visits inside their working hours.", bar: "bg-primary" },
  { name: "Supervisors", text: "Work through one review queue of plans and reports, oldest first, then rate the therapist's work.", bar: "bg-accent" },
  { name: "Admins", text: "Set roles and permissions, decide how many sessions trigger a report, and read the audit log.", bar: "bg-slate-500" },
];

const FEATURES = [
  ["Progress you can see", "Every session records trials and correct answers per goal, so accuracy is charted against the baseline and the target."],
  ["Reports drafted from the data", "When a report is due, the goal outcomes and attendance are already filled in. The approved version is frozen and exports to PDF."],
  ["A calendar that knows the clinic", "Weekly visits are booked all at once, only inside the therapist's working hours, with a reminder the day before."],
  ["Conversations next to the case", "Therapists and supervisors chat in real time and share recordings, PDFs and images."],
];

// Spreads a step's three heights into seven thin bars so the row reads as a voice waveform.
const wave = ([a, b, c]) => [a * 0.55, a, (a + b) / 2, b, (b + c) / 2, c, c * 0.6];

// Accuracy across sessions for one goal; the illustration beside the features.
const SAMPLE = [30, 40, 45, 50, 60, 70, 80, 90];

function Wordmark({ className }) {
  return (
    <Link to="/" className={cn("flex items-center gap-2.5", className)}>
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
        <AudioLines className="h-5 w-5" />
      </span>
      <span className="text-lg font-extrabold tracking-tight">VaniUpchar</span>
    </Link>
  );
}

function SampleChart() {
  const W = 320;
  const H = 180;
  const x = (i) => 24 + (i / (SAMPLE.length - 1)) * (W - 40);
  const y = (v) => 12 + ((100 - v) / 100) * (H - 36);
  const path = SAMPLE.map((v, i) => `${i ? "L" : "M"}${x(i)},${y(v)}`).join(" ");
  return (
    <figure className="rounded-3xl bg-secondary/60 p-6">
      <p className="text-sm font-semibold">Produces /s/ in words</p>
      <p className="text-xs text-muted-foreground">Accuracy per session</p>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-3 h-auto w-full" role="img" aria-label="Sample goal: accuracy rises from 30% to 90% over eight sessions, passing the 80% target">
        <line x1="24" x2={W - 16} y1={y(30)} y2={y(30)} className="stroke-muted-foreground" strokeDasharray="4 4" />
        <text x={W - 16} y={y(30) + 14} textAnchor="end" className="fill-muted-foreground text-[10px]">Baseline 30%</text>
        <line x1="24" x2={W - 16} y1={y(80)} y2={y(80)} className="stroke-accent" strokeDasharray="4 4" />
        <text x="24" y={y(80) - 6} className="fill-accent text-[10px] font-semibold">Target 80%</text>
        <path d={path} fill="none" className="stroke-primary" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
        {SAMPLE.map((v, i) => (
          <circle key={i} cx={x(i)} cy={y(v)} r="4" className={v >= 80 ? "fill-accent" : "fill-primary"} />
        ))}
        <text x={x(0)} y={H - 4} textAnchor="start" className="fill-muted-foreground text-[10px]">Session 1</text>
        <text x={x(SAMPLE.length - 1)} y={H - 4} textAnchor="end" className="fill-muted-foreground text-[10px]">Session 8</text>
      </svg>
    </figure>
  );
}

// Public home page for visitors who aren't signed in.
export default function Landing() {
  const { theme, toggleTheme } = useTheme();
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
        <Wordmark />
        <nav className="flex items-center gap-2">
          <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"} title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}>
            {theme === "dark" ? <Sun className="h-5 w-5 text-amber-400" /> : <Moon className="h-5 w-5" />}
          </Button>
          <Button asChild variant="ghost">
            <Link to="/login">Sign in</Link>
          </Button>
          <Button asChild className="hidden sm:inline-flex">
            <Link to="/register">Register your institute</Link>
          </Button>
        </nav>
      </header>

      <main>
        <section className="relative mx-auto max-w-6xl overflow-hidden px-4 pb-10 pt-10 sm:px-6 sm:pt-16">
          <p
            lang="hi"
            aria-hidden="true"
            className="pointer-events-none absolute -right-6 top-0 select-none whitespace-nowrap text-[7rem] font-semibold leading-none text-primary/[0.07] sm:text-[11rem] lg:text-[15rem]"
            style={{ fontFamily: '"Noto Sans Devanagari", sans-serif' }}
          >
            वाणी उपचार
          </p>
          <div className="relative max-w-2xl">
            <p className="text-sm font-medium text-muted-foreground">
              <span lang="hi" style={{ fontFamily: '"Noto Sans Devanagari", sans-serif' }}>वाणी उपचार</span>, speech therapy
            </p>
            <h1 className="mt-3 text-4xl font-extrabold leading-[1.08] tracking-tight text-foreground sm:text-6xl">
              Every speech therapy case, from first visit to discharge, in one record.
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted-foreground">
              VaniUpchar helps rehabilitation institutes run the clinical cycle: student therapists plan and log sessions, supervisors review on time, and progress is measured instead of guessed.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link to="/register">Register your institute</Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link to="/login">Sign in</Link>
              </Button>
            </div>
          </div>
        </section>

        <section aria-labelledby="journey-title" className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
          <h2 id="journey-title" className="sr-only">How a case moves through the clinic</h2>
          <ol className="grid grid-cols-4 gap-x-3 gap-y-8 lg:grid-cols-8">
            {JOURNEY.map((j, i) => (
              <li key={j.step} className="flex flex-col">
                <div className="flex h-28 items-end justify-between gap-0.5 border-b-2 border-border pb-1 pr-2" aria-hidden="true">
                  {wave(j.bars).map((h, k) => (
                    <span
                      key={k}
                      className={cn("w-1.5 origin-bottom rounded-full motion-safe:animate-grow sm:w-2", j.accent ? "bg-accent" : "bg-primary")}
                      style={{ height: `${h}%`, animationDelay: `${i * 90 + k * 25}ms` }}
                    />
                  ))}
                </div>
                <p className="mt-3 text-sm font-bold">{j.step}</p>
                <p className="mt-1 text-xs leading-snug text-muted-foreground">{j.detail}</p>
              </li>
            ))}
          </ol>
          <p className="mt-6 text-sm text-muted-foreground">
            <span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full bg-accent align-middle" aria-hidden="true" />
            The two supervisor checkpoints. Nothing moves on until a supervisor has looked at it.
          </p>
        </section>

        <section className="bg-secondary/40 py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <h2 className="max-w-xl text-3xl font-extrabold tracking-tight text-foreground">Each person in the clinic sees their own work first</h2>
            <dl className="mt-10 grid gap-x-12 gap-y-8 sm:grid-cols-2">
              {ROLES.map((r) => (
                <div key={r.name} className="flex gap-4">
                  <span className={cn("w-1 shrink-0 rounded-full", r.bar)} aria-hidden="true" />
                  <div>
                    <dt className="text-lg font-bold">{r.name}</dt>
                    <dd className="mt-1 leading-relaxed text-muted-foreground">{r.text}</dd>
                  </div>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-20 sm:px-6 lg:grid-cols-[1fr_380px]">
          <div>
            <h2 className="max-w-xl text-3xl font-extrabold tracking-tight text-foreground">Measured progress, not a pile of notes</h2>
            <div className="mt-8 grid gap-8 sm:grid-cols-2">
              {FEATURES.map(([title, text]) => (
                <div key={title}>
                  <h3 className="font-bold">{title}</h3>
                  <p className="mt-1.5 leading-relaxed text-muted-foreground">{text}</p>
                </div>
              ))}
            </div>
          </div>
          <SampleChart />
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
          <div className="flex flex-col gap-6 rounded-3xl bg-primary px-6 py-10 text-primary-foreground sm:flex-row sm:items-center sm:justify-between sm:px-10">
            <div className="flex max-w-2xl gap-4">
              <ShieldCheck className="mt-1 h-7 w-7 shrink-0" aria-hidden="true" />
              <div>
                <h2 className="text-2xl font-extrabold tracking-tight text-inherit">Each institute's records stay with that institute</h2>
                <p className="mt-2 leading-relaxed opacity-85">
                  Every record is scoped to the institute and to the person's role, every change is written to an audit log, and a therapist only ever sees their own cases.
                </p>
              </div>
            </div>
            <Button asChild size="lg" variant="secondary" className="shrink-0">
              <Link to="/register">Register your institute</Link>
            </Button>
          </div>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>Built for Smart India Hackathon 2024, problem statement SIH1714, Ministry of Social Justice and Empowerment.</p>
          <a href="https://github.com/sarveshmondkar/VaniUpchar" className="flex items-center gap-1.5 font-medium hover:text-foreground">
            <Github className="h-4 w-4" aria-hidden="true" /> Source on GitHub
          </a>
        </div>
      </footer>
    </div>
  );
}
