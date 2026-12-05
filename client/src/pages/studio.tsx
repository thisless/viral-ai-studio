import { useMemo, useState } from "react";
import { Link, useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowRight, ArrowUpRight, Download, Loader2, Sparkles } from "lucide-react";
import { api, exportUrl, useEngine, useRuns, useRoles, useSchedules } from "@/lib/api";
import { useWorkspace } from "@/lib/workspace";
import { parsePackage } from "@/lib/types";
import { CopyButton, Eyebrow, PageHeader } from "@/components/bits";
import { cn } from "@/lib/utils";

const PLATFORMS = ["TikTok", "Reels", "Shorts"] as const;
const PLATFORM_LABEL: Record<string, string> = { TikTok: "TikTok", Reels: "Reels", Shorts: "Shorts" };
const TONES = [
  { short: "Witty & sarcastic", full: "Witty, self-aware, slightly sarcastic" },
  { short: "Deadpan & dry", full: "Deadpan and dry" },
  { short: "Warm & messy", full: "Warm, confessional, a little messy" },
  { short: "Chaotic & unhinged", full: "Chaotic, high-energy, unhinged" },
  { short: "Cinematic & serious", full: "Cinematic and serious" },
];

export default function StudioPage() {
  const { current, currentId } = useWorkspace();
  const runs = useRuns(currentId ?? undefined);
  const roles = useRoles(currentId ?? undefined);
  const schedules = useSchedules(currentId ?? undefined);
  const engine = useEngine(currentId ?? undefined);
  const queryClient = useQueryClient();
  const [, navigate] = useLocation();

  const [brief, setBrief] = useState("");
  const [platform, setPlatform] = useState("TikTok");
  const [tone, setTone] = useState(TONES[0].full);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const seededBrief = current?.brief ?? "";
  const value = brief || seededBrief;

  const nextDrop = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return (schedules.data ?? []).filter((s) => s.date >= today).sort((a, b) => a.date.localeCompare(b.date))[0];
  }, [schedules.data]);

  const runPipeline = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentId) return;
    if (value.trim().length < 8) {
      setError("Give the studio a little more to work with — at least a sentence.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const run = await api<{ id: number }>(`/api/workspaces/${currentId}/runs`, {
        method: "POST",
        body: { brief: value.trim(), platform, tone },
      });
      await queryClient.invalidateQueries({ queryKey: ["/api/workspaces", currentId, "runs"] });
      navigate(`/runs/${run.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The pipeline failed.");
    } finally {
      setBusy(false);
    }
  };

  const runRows = (runs.data ?? []).map((run) => {
    let pkg;
    try {
      pkg = parsePackage(run);
    } catch {
      pkg = null;
    }
    return { run, pkg };
  });

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={`Studio — ${current?.name ?? "loading"}`}
        title="From brief to publishable package."
        description="Write one line. Five agents hand the work down the line and return a character bible, three scripts, platform cuts, a posting plan and a QA sign-off."
        actions={
          <>
            <a
              href={currentId ? exportUrl(currentId, "json") : "#"}
              className="inline-flex items-center gap-1.5 rounded border border-border px-2.5 py-1.5 font-mono text-[12px] uppercase tracking-[0.12em] text-muted-foreground transition-colors hover:border-white/25 hover:text-foreground"
              data-testid="link-export-json"
            >
              <Download className="h-3 w-3" /> Export JSON
            </a>
            <Link
              href="/calendar"
              className="inline-flex items-center gap-1.5 rounded border border-border px-2.5 py-1.5 font-mono text-[12px] uppercase tracking-[0.12em] text-muted-foreground transition-colors hover:border-white/25 hover:text-foreground"
              data-testid="link-open-calendar"
            >
              Calendar <ArrowUpRight className="h-3 w-3" />
            </Link>
          </>
        }
      />

      <div className="page-grid grid gap-6 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <div className="space-y-8">
          <section aria-labelledby="composer-heading">
            <div className="mb-3 flex items-baseline justify-between">
              <h2 id="composer-heading" className="font-display text-[15px] font-medium">
                New content package
              </h2>
              <span className="flex items-center gap-2 font-mono text-[12px] uppercase tracking-[0.12em] text-muted-foreground">
                <span
                  className={cn(
                    "h-1.5 w-1.5 rounded-full",
                    engine.data?.mode === "model" ? "bg-[#7fae6a]" : "bg-border",
                  )}
                  aria-hidden
                />
                {engine.data?.mode === "model" ? `Live model · ${engine.data.model}` : "Local engine"}
              </span>
            </div>
            <form onSubmit={runPipeline} className="panel p-4 sm:p-5">
              <label htmlFor="brief" className="eyebrow">
                Creative brief
              </label>
              <textarea
                id="brief"
                data-testid="input-brief"
                value={value}
                onChange={(e) => setBrief(e.target.value)}
                rows={3}
                placeholder="Create a gothic vampire influencer who goes viral on TikTok…"
                className="mt-2 w-full resize-none border-0 bg-transparent p-0 font-display text-[16px] leading-snug text-foreground placeholder:text-muted-foreground/50 focus:outline-none sm:text-[17px]"
              />
              <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-3 border-t border-border pt-3">
                <div className="flex items-center gap-1 rounded-[5px] border border-border p-0.5" role="group" aria-label="Platform">
                  {PLATFORMS.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPlatform(p)}
                      data-testid={`button-platform-${p.toLowerCase()}`}
                      aria-pressed={platform === p}
                      className={cn(
                        "rounded-[3px] px-2.5 py-1 font-mono text-[12px] uppercase tracking-[0.1em] transition-colors",
                        platform === p
                          ? "bg-white/[0.08] text-foreground"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {PLATFORM_LABEL[p]}
                    </button>
                  ))}
                </div>
                <select
                  value={tone}
                  onChange={(e) => setTone(e.target.value)}
                  data-testid="select-tone"
                  aria-label="Tone"
                  className="h-[30px] max-w-[240px] truncate rounded-[5px] border border-border bg-transparent px-2 font-mono text-[12px] uppercase tracking-[0.1em] text-muted-foreground focus:outline-none focus-visible:border-primary"
                >
                  {TONES.map((t) => (
                    <option key={t.full} value={t.full} className="bg-card text-foreground">
                      {t.short}
                    </option>
                  ))}
                </select>
                <div className="ml-auto flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={busy}
                    data-testid="button-run-pipeline"
                    className="inline-flex items-center gap-2 rounded-[5px] bg-primary px-3.5 py-2 text-[12.5px] font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60"
                  >
                    {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                    {busy ? "Running agents" : "Run pipeline"}
                  </button>
                </div>
              </div>
              {error ? (
                <p className="mt-2 text-[12px] text-destructive" role="alert">
                  {error}
                </p>
              ) : null}
            </form>
          </section>

          <section aria-labelledby="packages-heading">
            <div className="mb-3 flex items-baseline justify-between">
              <h2 id="packages-heading" className="font-display text-[15px] font-medium">
                Packages
              </h2>
              <span className="mono text-[12px] uppercase tracking-[0.12em] text-muted-foreground">
                {runRows.length} total
              </span>
            </div>
            {runs.isLoading ? (
              <div className="space-y-2">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-[74px] animate-pulse rounded-md border border-border bg-white/[0.02]" />
                ))}
              </div>
            ) : runRows.length === 0 ? (
              <div className="rounded-md border border-dashed border-border px-6 py-12 text-center">
                <p className="font-display text-[14px]">No packages yet.</p>
                <p className="mt-1 text-[12.5px] text-muted-foreground">
                  Run the pipeline above to create your first character.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-border overflow-hidden rounded-md border border-border bg-card/40">
                {runRows.map(({ run, pkg }) => (
                  <li key={run.id}>
                    <Link
                      href={`/runs/${run.id}`}
                      data-testid={`row-run-${run.id}`}
                      className="group flex items-center gap-4 px-4 py-3.5 transition-colors hover:bg-white/[0.025]"
                    >
                      <span className="hidden w-[58px] shrink-0 font-mono text-[12px] uppercase tracking-[0.1em] text-muted-foreground sm:block">
                        {new Date(run.createdAt).toLocaleDateString(undefined, { month: "short", day: "2-digit" })}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-baseline gap-x-2">
                          <span className="font-display text-[14px] font-medium text-foreground">
                            {pkg?.director.characterName ?? "Untitled character"}
                          </span>
                          <span className="font-mono text-[12px] uppercase tracking-[0.1em] text-muted-foreground">
                            {pkg?.director.handle}
                          </span>
                        </span>
                        <span className="mt-0.5 block truncate text-[12.5px] text-muted-foreground">{run.brief}</span>
                      </span>
                      <span className="hidden shrink-0 font-mono text-[12px] uppercase tracking-[0.1em] text-muted-foreground sm:block">
                        {run.platform}
                      </span>
                      <span className="shrink-0 font-mono text-[12px] text-muted-foreground">
                        {pkg ? `${pkg.scripts.length} scripts` : ""}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="space-y-4">
          <div className="panel overflow-hidden">
            <div className="border-b border-border px-4 py-3">
              <Eyebrow>Studio state</Eyebrow>
            </div>
            <dl className="grid grid-cols-3 divide-x divide-border border-b border-border">
              {[
                { label: "Agents", value: roles.data?.length ?? 0 },
                { label: "Packages", value: runRows.length },
                { label: "Scheduled", value: (schedules.data ?? []).filter((s) => s.status !== "posted").length },
              ].map((stat) => (
                <div key={stat.label} className="px-3 py-3">
                  <dd className="font-display text-[20px] leading-none text-foreground">{stat.value}</dd>
                  <dt className="mt-1.5 font-mono text-[12px] uppercase tracking-[0.12em] text-muted-foreground">
                    {stat.label}
                  </dt>
                </div>
              ))}
            </dl>
            <div className="px-4 py-3">
              <Eyebrow>Next drop</Eyebrow>
              {nextDrop ? (
                <div className="mt-1.5">
                  <p className="text-[12.5px] leading-snug text-foreground">{nextDrop.title}</p>
                  <p className="mt-1 font-mono text-[12px] uppercase tracking-[0.1em] text-muted-foreground">
                    {new Date(`${nextDrop.date}T12:00:00`).toLocaleDateString(undefined, {
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                    })}{" "}
                    · {nextDrop.platform}
                  </p>
                </div>
              ) : (
                <p className="mt-1.5 text-[12.5px] text-muted-foreground">Nothing scheduled yet.</p>
              )}
            </div>
          </div>

          <div className="panel overflow-hidden">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <Eyebrow>Handoff chain</Eyebrow>
              <Link
                href="/agents"
                className="font-mono text-[12px] uppercase tracking-[0.12em] text-muted-foreground transition-colors hover:text-foreground"
              >
                Edit
              </Link>
            </div>
            <ol className="px-4 py-3">
              {(roles.data ?? []).map((role, i, arr) => (
                <li key={role.id} className="relative flex gap-3 pb-3 last:pb-0">
                  {i < arr.length - 1 ? (
                    <span className="absolute left-[9px] top-5 h-[calc(100%-12px)] w-px bg-border" aria-hidden />
                  ) : null}
                  <span className="relative z-[1] mt-0.5 flex h-[19px] w-[19px] shrink-0 items-center justify-center rounded-full border border-border bg-card font-mono text-[12px] text-muted-foreground">
                    {i + 1}
                  </span>
                  <span className="min-w-0">
                    <span className="block font-display text-[12.5px] font-medium text-foreground">{role.name}</span>
                    <span className="block truncate-text text-[12px] leading-snug text-muted-foreground">
                      {role.description}
                    </span>
                  </span>
                </li>
              ))}
              {(roles.data ?? []).length === 0 ? (
                <li className="py-2 text-[12px] text-muted-foreground">No agents configured.</li>
              ) : null}
            </ol>
          </div>

          {current?.brief ? (
            <div className="rounded-md border border-border bg-white/[0.015] p-4">
              <div className="flex items-center justify-between">
                <Eyebrow>Workspace brief</Eyebrow>
                <CopyButton value={current.brief} label="Copy" />
              </div>
              <p className="mt-2 text-[12.5px] leading-relaxed text-muted-foreground">{current.brief}</p>
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
