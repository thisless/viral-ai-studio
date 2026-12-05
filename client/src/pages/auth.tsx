import { useState } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import { useSession } from "@/lib/session";

const CHAIN = [
  ["01", "Creative Director", "Character, palette, tone"],
  ["02", "Prompt Engineer", "Three scripts, generation prompts"],
  ["03", "Editor", "Cuts, captions, safe zones"],
  ["04", "Social Strategist", "Hashtags, cadence, calendar"],
  ["05", "QA Agent", "Originality and sign-off"],
];

export default function AuthPage() {
  const { enterDemo, login, register } = useSession();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState<"demo" | "form" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy("form");
    setError(null);
    try {
      if (mode === "in") await login(email, password);
      else await register(email, name, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(null);
    }
  };

  const demo = async () => {
    setBusy("demo");
    setError(null);
    try {
      await enterDemo();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not open the demo studio.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <div className="relative hidden flex-col justify-between overflow-hidden border-r border-border p-10 lg:flex">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-[5px] bg-primary text-[13px] font-bold text-primary-foreground">
            V
          </span>
          <span className="font-display text-[14px] font-semibold tracking-tight">Viral AI Studio</span>
        </div>

        <div className="max-w-[30ch]">
          <p className="eyebrow">Multi-agent content desk</p>
          <h1 className="mt-4 text-[34px] font-semibold leading-[1.08] text-foreground">
            One brief in.
            <br />
            A whole studio out.
          </h1>
          <p className="mt-4 max-w-[42ch] text-[13.5px] leading-relaxed text-muted-foreground">
            Five specialist agents pass the work down the line — character bible, three scripts, platform cuts, launch
            plan, QA sign-off — and hand back a package you can schedule and export.
          </p>
        </div>

        <ol className="max-w-[380px] space-y-0">
          {CHAIN.map(([n, agent, deliverable], i) => (
            <li key={n} className="relative flex gap-3 pb-3.5 last:pb-0">
              {i < CHAIN.length - 1 ? (
                <span className="absolute left-[11px] top-5 h-full w-px bg-border" aria-hidden />
              ) : null}
              <span className="relative z-[1] flex h-[23px] w-[23px] shrink-0 items-center justify-center rounded-full border border-border bg-background font-mono text-[12px] text-muted-foreground">
                {n}
              </span>
              <span className="min-w-0">
                <span className="block text-[12.5px] font-medium text-foreground/90">{agent}</span>
                <span className="block text-[12px] text-muted-foreground">{deliverable}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>

      <div className="flex items-center justify-center px-5 py-12 sm:px-10">
        <div className="w-full max-w-[360px]">
          <div className="mb-7 lg:hidden">
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-[5px] bg-primary text-[13px] font-bold text-primary-foreground">
                V
              </span>
              <span className="font-display text-[14px] font-semibold tracking-tight">Viral AI Studio</span>
            </div>
          </div>

          <h2 className="font-display text-[22px] font-semibold text-foreground">Open the desk</h2>
          <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
            The demo studio is preloaded with a seeded workspace, five agents and a finished package.
          </p>

          <button
            type="button"
            onClick={demo}
            disabled={busy !== null}
            data-testid="button-enter-demo"
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-[5px] bg-primary px-3 py-2.5 text-[13px] font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60"
          >
            {busy === "demo" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
            Enter the demo studio
            <ArrowRight className="h-3.5 w-3.5" />
          </button>

          <div className="my-6 flex items-center gap-3">
            <span className="h-px flex-1 bg-border" />
            <span className="mono text-[12px] uppercase tracking-[0.14em] text-muted-foreground">or use an account</span>
            <span className="h-px flex-1 bg-border" />
          </div>

          <div className="flex gap-1 rounded-[4px] border border-border p-0.5">
            {[
              ["in", "Sign in"],
              ["up", "Create account"],
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setMode(key as "in" | "up")}
                data-testid={`button-auth-${key}`}
                className={
                  mode === key
                    ? "flex-1 rounded-[3px] bg-white/[0.07] py-1.5 font-mono text-[12px] uppercase tracking-[0.1em] text-foreground"
                    : "flex-1 rounded-[3px] py-1.5 font-mono text-[12px] uppercase tracking-[0.1em] text-muted-foreground hover:text-foreground"
                }
              >
                {label}
              </button>
            ))}
          </div>

          <form onSubmit={submit} className="mt-4 space-y-3">
            {mode === "up" ? (
              <div>
                <label htmlFor="auth-name" className="eyebrow">
                  Name
                </label>
                <input
                  id="auth-name"
                  data-testid="input-auth-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1.5 w-full rounded-[4px] border border-border bg-transparent px-2.5 py-2 text-[13px] focus-visible:border-primary focus-visible:outline-none"
                />
              </div>
            ) : null}
            <div>
              <label htmlFor="auth-email" className="eyebrow">
                Email
              </label>
              <input
                id="auth-email"
                type="email"
                required
                autoComplete="email"
                data-testid="input-auth-email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 w-full rounded-[4px] border border-border bg-transparent px-2.5 py-2 text-[13px] focus-visible:border-primary focus-visible:outline-none"
              />
            </div>
            <div>
              <label htmlFor="auth-password" className="eyebrow">
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                required
                autoComplete={mode === "in" ? "current-password" : "new-password"}
                data-testid="input-auth-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1.5 w-full rounded-[4px] border border-border bg-transparent px-2.5 py-2 text-[13px] focus-visible:border-primary focus-visible:outline-none"
              />
            </div>
            {error ? (
              <p className="text-[12px] text-destructive" role="alert">
                {error}
              </p>
            ) : null}
            <button
              type="submit"
              disabled={busy !== null}
              data-testid="button-auth-submit"
              className="inline-flex w-full items-center justify-center gap-2 rounded-[4px] border border-border px-3 py-2 text-[12.5px] text-foreground transition-colors hover:border-white/25 disabled:opacity-60"
            >
              {busy === "form" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
              {mode === "in" ? "Sign in" : "Create studio account"}
            </button>
          </form>
          <p className="mt-4 text-[12px] leading-relaxed text-muted-foreground/70">
            Accounts are stored server-side with scrypt password hashing. Session tokens live in this browser tab only.
          </p>
        </div>
      </div>
    </div>
  );
}
