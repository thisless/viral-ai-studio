import { useMemo, useRef, useState } from "react";
import { Link, useLocation, useParams } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  CalendarPlus,
  Check,
  CheckCircle2,
  Download,
  Loader2,
  Minus,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { api, exportUrl, useRun, useSchedules } from "@/lib/api";
import { parsePackage } from "@/lib/types";
import { CopyButton, Eyebrow } from "@/components/bits";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

const STAGES = [
  { key: "director", n: "01", agent: "Creative Director", deliverable: "Character bible" },
  { key: "scripts", n: "02", agent: "Prompt Engineer", deliverable: "Three scripts" },
  { key: "editor", n: "03", agent: "Editor", deliverable: "Platform cuts" },
  { key: "strategist", n: "04", agent: "Social Strategist", deliverable: "Launch plan" },
  { key: "qa", n: "05", agent: "QA Agent", deliverable: "Sign-off" },
];

function StageHeader({ n, agent, deliverable }: { n: string; agent: string; deliverable: string }) {
  return (
    <div className="mb-5">
      <div className="flex items-center gap-3">
        <span className="flex h-6 w-6 items-center justify-center rounded-full border border-primary/40 font-mono text-[12px] text-primary">
          {n}
        </span>
        <Eyebrow className="text-foreground/70">{agent}</Eyebrow>
        <span className="h-px flex-1 bg-border" />
        <span className="mono text-[12px] uppercase tracking-[0.12em] text-muted-foreground">{deliverable}</span>
      </div>
    </div>
  );
}

function ScoreBar({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <Eyebrow>{label}</Eyebrow>
        <span className="mono text-[14px] text-foreground">{value}</span>
      </div>
      <div className="mt-2 h-[3px] w-full bg-white/[0.07]">
        <div
          className="h-full bg-primary"
          style={{ width: `${value}%`, opacity: value >= 90 ? 1 : value >= 80 ? 0.8 : 0.6 }}
        />
      </div>
    </div>
  );
}

export default function RunPage() {
  const params = useParams<{ id: string }>();
  const runId = Number(params.id);
  const { data: run, isLoading, error } = useRun(runId);
  const { data: schedules } = useSchedules(run?.workspaceId);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [, navigate] = useLocation();

  const [activeStage, setActiveStage] = useState("director");
  const [scriptIndex, setScriptIndex] = useState(0);
  const [adding, setAdding] = useState<string | null>(null);
  const [bulkAdding, setBulkAdding] = useState(false);
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});

  const pkg = useMemo(() => {
    if (!run) return null;
    try {
      return parsePackage(run);
    } catch {
      return null;
    }
  }, [run]);

  const goTo = (key: string) => {
    setActiveStage(key);
    sectionRefs.current[key]?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const addSlot = async (slot: { date: string; title: string; time: string; format: string }) => {
    if (!run) return;
    setAdding(`${slot.date}-${slot.title}`);
    try {
      await api(`/api/workspaces/${run.workspaceId}/schedules`, {
        method: "POST",
        body: {
          date: slot.date,
          title: slot.title,
          platform: run.platform,
          status: "scheduled",
          notes: `${slot.time} · ${slot.format}`,
        },
      });
      await queryClient.invalidateQueries({ queryKey: ["/api/workspaces", run.workspaceId, "schedules"] });
      toast({ title: "Added to calendar", description: `${slot.date} · ${slot.time}` });
    } catch (err) {
      toast({ title: "Could not schedule", description: err instanceof Error ? err.message : "Unknown error", variant: "destructive" });
    } finally {
      setAdding(null);
    }
  };

  const addAll = async () => {
    if (!run || !pkg) return;
    setBulkAdding(true);
    try {
      const pending = pkg.strategist.slots.filter((slot) => !scheduledKeys.has(`${slot.date}|${slot.title}`));
      await Promise.all(
        pending.map((slot) =>
          api(`/api/workspaces/${run.workspaceId}/schedules`, {
            method: "POST",
            body: {
              date: slot.date,
              title: slot.title,
              platform: run.platform,
              status: "scheduled",
              notes: `${slot.time} · ${slot.format}`,
            },
          }),
        ),
      );
      await queryClient.invalidateQueries({ queryKey: ["/api/workspaces", run.workspaceId, "schedules"] });
      toast({ title: "Plan added to calendar", description: `${pending.length} slots scheduled.` });
    } catch (err) {
      toast({ title: "Could not schedule", description: err instanceof Error ? err.message : "Unknown error", variant: "destructive" });
    } finally {
      setBulkAdding(false);
    }
  };

  const [confirmDelete, setConfirmDelete] = useState(false);

  const removeRun = async () => {
    if (!run) return;
    await api(`/api/runs/${run.id}`, { method: "DELETE" });
    await queryClient.invalidateQueries({ queryKey: ["/api/workspaces", run.workspaceId, "runs"] });
    navigate("/studio");
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-6 w-32 animate-pulse rounded bg-white/5" />
        <div className="h-10 w-2/3 animate-pulse rounded bg-white/5" />
        <div className="h-[420px] animate-pulse rounded-md border border-border bg-white/[0.02]" />
      </div>
    );
  }

  if (error || !run || !pkg) {
    return (
      <div className="mx-auto max-w-md py-24 text-center">
        <p className="font-display text-[16px]">This package could not be loaded.</p>
        <p className="mt-1 text-[13px] text-muted-foreground">
          {error instanceof Error ? error.message : "It may have been deleted."}
        </p>
        <Link href="/studio" className="mt-4 inline-flex text-[12.5px] text-primary">
          Back to the studio
        </Link>
      </div>
    );
  }

  const scheduledKeys = new Set((schedules ?? []).map((s) => `${s.date}|${s.title}`));
  const pendingSlots = (pkg?.strategist.slots ?? []).filter((s) => !scheduledKeys.has(`${s.date}|${s.title}`));
  const activeEditor = pkg.editor.scripts[scriptIndex] ?? pkg.editor.scripts[0];
  const activeScript = pkg.scripts[scriptIndex] ?? pkg.scripts[0];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <Link
          href="/studio"
          className="inline-flex items-center gap-1.5 font-mono text-[12px] uppercase tracking-[0.12em] text-muted-foreground transition-colors hover:text-foreground"
          data-testid="link-back-studio"
        >
          <ArrowLeft className="h-3 w-3" /> Studio
        </Link>
        <div className="flex items-center gap-2">
          <a
            href={exportUrl(run.workspaceId, "json", run.id)}
            data-testid="link-export-package-json"
            className="inline-flex items-center gap-1.5 rounded border border-border px-2 py-1 font-mono text-[12px] uppercase tracking-[0.12em] text-muted-foreground transition-colors hover:border-white/25 hover:text-foreground"
          >
            <Download className="h-3 w-3" /> JSON
          </a>
          <a
            href={exportUrl(run.workspaceId, "csv", run.id)}
            data-testid="link-export-package-csv"
            className="inline-flex items-center gap-1.5 rounded border border-border px-2 py-1 font-mono text-[12px] uppercase tracking-[0.12em] text-muted-foreground transition-colors hover:border-white/25 hover:text-foreground"
          >
            <Download className="h-3 w-3" /> CSV
          </a>
          {confirmDelete ? (
            <span className="flex items-center gap-1">
              <button
                type="button"
                onClick={removeRun}
                data-testid="button-confirm-delete-run"
                className="rounded-[3px] border border-destructive/40 bg-destructive/15 px-2 py-1 text-[12px] font-medium text-destructive transition-colors hover:bg-destructive/25"
              >
                Delete?
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="rounded px-1.5 py-1 text-[12px] text-muted-foreground transition-colors hover:text-foreground"
              >
                Cancel
              </button>
            </span>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              aria-label="Delete package"
              data-testid="button-delete-run"
              className="rounded border border-border p-1 text-muted-foreground transition-colors hover:border-destructive/50 hover:text-destructive"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      <header>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[12px] uppercase tracking-[0.12em] text-muted-foreground">
          <span>Package #{String(run.id).padStart(3, "0")}</span>
          <span className="text-border">/</span>
          <span>{new Date(run.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}</span>
          <span className="text-border">/</span>
          <span>{run.platform}</span>
          <span className="text-border">/</span>
          <span>{pkg.themeLabel}</span>
          <span className="text-border">/</span>
          <span
            data-testid="badge-engine"
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5",
              pkg.engine === "model"
                ? "border-[#7fae6a]/40 bg-[#7fae6a]/10 text-[#a9cf98]"
                : "border-border bg-white/[0.03] text-muted-foreground",
            )}
            title={pkg.modelName ? `Written by ${pkg.modelName}` : "Deterministic studio engine"}
          >
            <span className={cn("h-1 w-1 rounded-full", pkg.engine === "model" ? "bg-[#7fae6a]" : "bg-border")} />
            {pkg.engine === "model" ? "Live model" : "Local engine"}
          </span>
        </div>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
          <h1 className="text-[30px] font-semibold leading-none text-foreground sm:text-[34px]">
            {pkg.director.characterName}
          </h1>
          <span className="mono pb-1 text-[12px] text-muted-foreground">{pkg.director.handle}</span>
        </div>
        <p className="mt-2 max-w-[74ch] text-[13px] leading-relaxed text-muted-foreground">
          <span className="text-foreground/80">Brief:</span> {run.brief} · <span className="text-foreground/80">Tone:</span>{" "}
          {run.tone}
        </p>
      </header>

      <nav className="no-scrollbar -mx-4 flex gap-1 overflow-x-auto border-y border-border px-4 py-2 sm:mx-0 sm:px-0">
        {STAGES.map((stage) => (
          <button
            key={stage.key}
            type="button"
            onClick={() => goTo(stage.key)}
            data-testid={`tab-stage-${stage.key}`}
            className={cn(
              "flex shrink-0 items-center gap-1.5 rounded px-2.5 py-1.5 font-mono text-[12px] uppercase tracking-[0.1em] transition-colors",
              activeStage === stage.key
                ? "bg-white/[0.07] text-foreground"
                : "text-muted-foreground hover:bg-white/[0.03] hover:text-foreground",
            )}
          >
            <span className={activeStage === stage.key ? "text-primary" : "text-muted-foreground/60"}>{stage.n}</span>
            {stage.agent}
          </button>
        ))}
      </nav>

      <div className="space-y-10">
        {/* 01 */}
        <section
          ref={(el) => (sectionRefs.current.director = el)}
          id="director"
          className="scroll-mt-24 rise"
          aria-labelledby="director-title"
        >
          <StageHeader {...STAGES[0]} />
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
            <div className="min-w-0">
              <h2 id="director-title" className="text-[19px] font-medium leading-snug text-foreground">
                {pkg.director.logline}
              </h2>
              <p className="mt-3 max-w-[70ch] text-[13.5px] leading-relaxed text-foreground/75">{pkg.director.bio}</p>

              <div className="mt-6">
                <Eyebrow>Visual identity</Eyebrow>
                <div className="mt-2 grid grid-cols-4 gap-2">
                  {pkg.director.palette.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      onClick={() => navigator.clipboard?.writeText(c.hex)}
                      title={`Copy ${c.hex}`}
                      className="group text-left"
                    >
                      <span className="block h-11 w-full rounded-[3px] border border-white/10" style={{ background: c.hex }} />
                      <span className="mt-1.5 block truncate text-[12px] text-foreground/80">{c.name}</span>
                      <span className="mono block text-[12px] uppercase tracking-[0.08em] text-muted-foreground">{c.hex}</span>
                    </button>
                  ))}
                </div>
              </div>

              <dl className="mt-6 grid gap-x-6 gap-y-5 sm:grid-cols-2">
                {[
                  ["Wardrobe", pkg.director.wardrobe],
                  ["Camera", pkg.director.camera],
                  ["Recurring set", pkg.director.sets],
                  ["Audience", pkg.director.audience],
                ].map(([label, text]) => (
                  <div key={label} className="min-w-0 border-t border-border pt-3">
                    <Eyebrow>{label}</Eyebrow>
                    <dd className="mt-1 text-[12.5px] leading-relaxed text-foreground/80">{text}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="space-y-6">
              <div className="rounded-md border border-border bg-white/[0.015] p-4">
                <Eyebrow>Arc</Eyebrow>
                <p className="mt-1.5 border-l-2 border-primary/60 pl-3 font-display text-[13.5px] leading-relaxed text-foreground/90">
                  {pkg.director.arc}
                </p>
              </div>
              <div>
                <Eyebrow>Tone rules</Eyebrow>
                <ol className="mt-2 space-y-2">
                  {pkg.director.toneRules.map((rule, i) => (
                    <li key={i} className="flex gap-2.5 text-[12.5px] leading-relaxed text-foreground/80">
                      <span className="mono mt-[2px] text-[12px] text-muted-foreground">{String(i + 1).padStart(2, "0")}</span>
                      <span className="min-w-0">{rule}</span>
                    </li>
                  ))}
                </ol>
              </div>
              <div>
                <Eyebrow>Continuity checklist</Eyebrow>
                <ul className="mt-2 space-y-1.5">
                  {pkg.director.consistency.map((item, i) => (
                    <li key={i} className="flex gap-2 text-[12px] leading-relaxed text-muted-foreground">
                      <Check className="mt-[3px] h-3 w-3 shrink-0 text-primary/70" />
                      <span className="min-w-0">{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* 02 */}
        <section
          ref={(el) => (sectionRefs.current.scripts = el)}
          id="scripts"
          className="scroll-mt-24 border-t border-border pt-8"
          aria-labelledby="scripts-title"
        >
          <StageHeader {...STAGES[1]} />
          <div className="mb-5 flex flex-wrap items-center gap-2">
            {pkg.scripts.map((s, i) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setScriptIndex(i)}
                data-testid={`button-script-${i + 1}`}
                className={cn(
                  "max-w-full truncate rounded-[4px] border px-3 py-1.5 text-left text-[12px] transition-colors",
                  i === scriptIndex
                    ? "border-primary/40 bg-primary/[0.07] text-foreground"
                    : "border-border text-muted-foreground hover:border-white/20 hover:text-foreground",
                )}
              >
                <span className="mono mr-2 text-[12px] text-muted-foreground">0{i + 1}</span>
                {s.title}
              </button>
            ))}
            <span className="mono ml-auto text-[12px] uppercase tracking-[0.12em] text-muted-foreground">
              {activeScript.duration}s target
            </span>
          </div>

          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div className="min-w-0">
              <h2 id="scripts-title" className="text-[18px] font-medium leading-snug text-foreground">
                {activeScript.title}
              </h2>
              <div className="mt-4 overflow-hidden rounded-md border border-border">
                <table className="w-full">
                  <thead className="bg-white/[0.02]">
                    <tr>
                      {["Time", "Beat", "Action", "On-screen"].map((h) => (
                        <th
                          key={h}
                          className="px-3 py-2 text-left font-mono text-[12px] font-normal uppercase tracking-[0.12em] text-muted-foreground"
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {activeScript.beats.map((beat) => (
                      <tr key={beat.time} className="align-top">
                        <td className="mono whitespace-nowrap px-3 py-2.5 text-[12px] text-muted-foreground">{beat.time}</td>
                        <td className="px-3 py-2.5 text-[12px] text-foreground/85">{beat.label}</td>
                        <td className="px-3 py-2.5 text-[12px] leading-relaxed text-foreground/75">
                          {beat.action}
                          <span className="mt-1 block font-mono text-[12px] text-muted-foreground/70">{beat.broll}</span>
                        </td>
                        <td className="px-3 py-2.5 text-[12px] italic leading-snug text-foreground/60">“{beat.caption}”</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-4">
                <Eyebrow>Alternative hooks</Eyebrow>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {activeScript.hookVariants.map((h) => (
                    <span key={h} className="rounded border border-border px-2 py-1 text-[12px] text-muted-foreground">
                      {h}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="min-w-0 space-y-4">
              <div className="rounded-md border border-border bg-[#0f0d0b] p-3">
                <div className="flex items-center justify-between">
                  <Eyebrow>Video generation prompt</Eyebrow>
                  <CopyButton value={activeScript.veoPrompt} label="Copy" />
                </div>
                <p className="mono mt-2 text-[12px] leading-relaxed text-foreground/60">{activeScript.veoPrompt}</p>
              </div>
              <div className="rounded-md border border-border p-3">
                <Eyebrow>Audio</Eyebrow>
                <p className="mt-1.5 text-[12px] text-foreground/80">{activeScript.audio}</p>
              </div>
              <div className="rounded-md border border-border p-3">
                <Eyebrow>Closing CTA</Eyebrow>
                <p className="mt-1.5 text-[12px] text-foreground/80">{activeScript.cta}</p>
              </div>
            </div>
          </div>
        </section>

        {/* 03 */}
        <section
          ref={(el) => (sectionRefs.current.editor = el)}
          id="editor"
          className="scroll-mt-24 border-t border-border pt-8"
          aria-labelledby="editor-title"
        >
          <StageHeader {...STAGES[2]} />
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 id="editor-title" className="text-[16px] font-medium text-foreground">
                  {activeEditor.title}
                </h2>
                <span className="mono text-[12px] uppercase tracking-[0.1em] text-muted-foreground">
                  Cut {String(scriptIndex + 1).padStart(2, "0")} / 0{pkg.editor.scripts.length}
                </span>
              </div>
              <div className="mt-3 divide-y divide-border rounded-md border border-border">
                {activeEditor.beats.map((beat) => (
                  <div key={beat.time} className="grid grid-cols-[86px_minmax(0,1fr)] gap-3 px-3 py-2.5">
                    <span className="mono text-[12px] text-muted-foreground">{beat.time}</span>
                    <div className="min-w-0">
                      <p className="text-[12.5px] text-foreground/85">{beat.caption}</p>
                      <p className="mt-0.5 font-mono text-[12px] text-muted-foreground/70">{beat.note}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="min-w-0 space-y-5">
              <div>
                <Eyebrow>Edit notes</Eyebrow>
                <ul className="mt-2 space-y-2">
                  {activeEditor.cutNotes.map((note, i) => (
                    <li key={i} className="flex gap-2 text-[12px] leading-relaxed text-foreground/75">
                      <Minus className="mt-[5px] h-3 w-3 shrink-0 text-primary/60" />
                      <span className="min-w-0">{note}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <Eyebrow>Delivery checklist</Eyebrow>
                <ul className="mt-2 space-y-1.5">
                  {pkg.editor.checklist.map((item) => (
                    <li key={item} className="flex gap-2 text-[12px] text-muted-foreground">
                      <Check className="mt-[3px] h-3 w-3 shrink-0 text-primary/70" />
                      <span className="min-w-0">{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* 04 */}
        <section
          ref={(el) => (sectionRefs.current.strategist = el)}
          id="strategist"
          className="scroll-mt-24 border-t border-border pt-8"
          aria-labelledby="strategy-title"
        >
          <StageHeader {...STAGES[3]} />
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div className="min-w-0">
              <div className="flex items-baseline justify-between gap-3">
                <h2 id="strategy-title" className="text-[16px] font-medium text-foreground">
                  Launch calendar
                </h2>
                <CopyButton value={pkg.strategist.hashtags.join(" ")} label="Copy hashtags" />
              </div>
              <p className="mt-2 text-[12.5px] leading-relaxed text-muted-foreground">{pkg.strategist.cadence}</p>

              <div className="mt-3 overflow-hidden rounded-md border border-border">
                <table className="w-full">
                  <thead className="bg-white/[0.02]">
                    <tr>
                      {["Date", "Slot", "Post", "Format", ""].map((h) => (
                        <th
                          key={h}
                          className="px-3 py-2 text-left font-mono text-[12px] font-normal uppercase tracking-[0.12em] text-muted-foreground"
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {pkg.strategist.slots.map((slot) => {
                      const key = `${slot.date}|${slot.title}`;
                      const added = scheduledKeys.has(key);
                      const busy = adding === `${slot.date}-${slot.title}`;
                      return (
                        <tr key={key} className="align-middle">
                          <td className="mono whitespace-nowrap px-3 py-2.5 text-[12px] text-foreground/80">
                            {new Date(`${slot.date}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                          </td>
                          <td className="mono px-3 py-2.5 text-[12px] text-muted-foreground">{slot.time}</td>
                          <td className="max-w-[260px] px-3 py-2.5 text-[12px] leading-snug text-foreground/80">{slot.title}</td>
                          <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[12px] uppercase tracking-[0.08em] text-muted-foreground">
                            {slot.format}
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => addSlot(slot)}
                              disabled={added || busy}
                              data-testid={`button-add-slot-${slot.date}`}
                              className={cn(
                                "inline-flex items-center gap-1 rounded border px-1.5 py-1 font-mono text-[12px] uppercase tracking-[0.08em] transition-colors",
                                added
                                  ? "border-transparent text-[#7fae6a]"
                                  : "border-border text-muted-foreground hover:border-white/25 hover:text-foreground",
                              )}
                            >
                              {busy ? (
                                <Loader2 className="h-2.5 w-2.5 animate-spin" />
                              ) : added ? (
                                <Check className="h-2.5 w-2.5" />
                              ) : (
                                <CalendarPlus className="h-2.5 w-2.5" />
                              )}
                              {added ? "Added" : "Add"}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {pkg.strategist.thumbnails.map((t) => (
                  <div key={t.overlay} className="rounded-md border border-border p-3">
                    <Eyebrow>Thumbnail</Eyebrow>
                    <p className="mt-1.5 font-display text-[13px] text-foreground">“{t.overlay}”</p>
                    <p className="mt-1 text-[12px] text-muted-foreground">{t.concept}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="min-w-0 space-y-5">
              <div>
                <Eyebrow>Hashtags</Eyebrow>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {pkg.strategist.hashtags.map((h) => (
                    <span key={h} className="rounded-full border border-border px-2 py-0.5 font-mono text-[12px] text-foreground/80">
                      {h}
                    </span>
                  ))}
                </div>
              </div>
              <div>
                <Eyebrow>Captions</Eyebrow>
                <ul className="mt-2 space-y-2">
                  {pkg.strategist.captions.map((c, i) => (
                    <li key={i} className="flex gap-2 text-[12px] leading-relaxed text-foreground/75">
                      <span className="mono text-[12px] text-muted-foreground">{String(i + 1).padStart(2, "0")}</span>
                      <span className="min-w-0">{c}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <Eyebrow>Engagement loops</Eyebrow>
                <ul className="mt-2 space-y-2">
                  {pkg.strategist.hooks.map((h, i) => (
                    <li key={i} className="text-[12px] leading-relaxed text-foreground/75">
                      {h}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-md border border-border bg-white/[0.015] p-3">
                <Eyebrow>Comment bait</Eyebrow>
                <p className="mt-1.5 text-[12px] italic text-foreground/80">{pkg.strategist.commentBait}</p>
              </div>
            </div>
          </div>
        </section>

        {/* 05 */}
        <section
          ref={(el) => (sectionRefs.current.qa = el)}
          id="qa"
          className="scroll-mt-24 border-t border-border pt-8"
          aria-labelledby="qa-title"
        >
          <StageHeader {...STAGES[4]} />
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
            <div className="min-w-0 rounded-md border border-border p-4">
              <h2 id="qa-title" className="text-[15px] font-medium text-foreground">
                Review scores
              </h2>
              <div className="mt-4 space-y-4">
                <ScoreBar label="Originality" value={pkg.qa.originality} />
                <ScoreBar label="Consistency" value={pkg.qa.consistency} />
                <ScoreBar label="Compliance" value={pkg.qa.compliance} />
              </div>
              <div className="mt-5 flex items-start gap-2 border-t border-border pt-4">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#7fae6a]" />
                <p className="text-[12.5px] leading-relaxed text-foreground/85">{pkg.qa.verdict}</p>
              </div>
              <button
                type="button"
                onClick={addAll}
                disabled={bulkAdding || pendingSlots.length === 0}
                data-testid="button-approve-schedule-all"
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-[5px] bg-primary px-3 py-2 text-[12.5px] font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:bg-white/10 disabled:text-foreground/60"
              >
                {bulkAdding ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : pendingSlots.length === 0 ? (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                ) : (
                  <CalendarPlus className="h-3.5 w-3.5" />
                )}
                {pendingSlots.length === 0
                  ? "All drops scheduled"
                  : `Approve & schedule ${pendingSlots.length} ${pendingSlots.length === 1 ? "drop" : "drops"}`}
              </button>
            </div>
            <div className="min-w-0">
              <Eyebrow>Findings</Eyebrow>
              <ul className="mt-2 divide-y divide-border rounded-md border border-border">
                {pkg.qa.findings.map((f) => (
                  <li key={f.label} className="flex items-start gap-3 px-3 py-2.5">
                    {f.status === "pass" ? (
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#7fae6a]" />
                    ) : (
                      <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#d8a44a]" />
                    )}
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-medium text-foreground/90">{f.label}</p>
                      <p className="mt-0.5 text-[12px] leading-relaxed text-muted-foreground">{f.note}</p>
                    </div>
                    <span className="mono ml-auto shrink-0 text-[12px] uppercase tracking-[0.1em] text-muted-foreground">
                      {f.status}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mono mt-3 text-[12px] leading-relaxed text-muted-foreground/70">
                Generated by the studio pipeline. Originality and compliance checks are structural, not legal advice.
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
