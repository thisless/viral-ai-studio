import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Check, Download, Loader2, Plus, Trash2 } from "lucide-react";
import { api, exportUrl, useRuns, useSchedules } from "@/lib/api";
import { useWorkspace } from "@/lib/workspace";
import { useEngine } from "@/lib/api";
import { useSession } from "@/lib/session";
import { Eyebrow, PageHeader } from "@/components/bits";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

const PROVIDER_OPTIONS = [
  { id: "openai", label: "OpenAI", defaultModel: "gpt-4.1", keyHint: "sk-…" },
  { id: "anthropic", label: "Anthropic", defaultModel: "claude-sonnet-4-5", keyHint: "sk-ant-…" },
  { id: "openrouter", label: "OpenRouter", defaultModel: "anthropic/claude-sonnet-4.5", keyHint: "sk-or-…" },
  { id: "groq", label: "Groq", defaultModel: "llama-3.3-70b-versatile", keyHint: "gsk_…" },
  { id: "google", label: "Google AI", defaultModel: "gemini-2.5-flash", keyHint: "AIza…" },
];

export default function SettingsPage() {
  const { workspaces, current, currentId, setCurrentId, refresh } = useWorkspace();
  const engine = useEngine(currentId ?? undefined);
  const runs = useRuns(currentId ?? undefined);
  const schedules = useSchedules(currentId ?? undefined);
  const queryClient = useQueryClient();
  const { demo, logout } = useSession();
  const { toast } = useToast();

  const [name, setName] = useState("");
  const [brief, setBrief] = useState("");
  const [saving, setSaving] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newWs, setNewWs] = useState({ name: "", brief: "" });
  const [provider, setProvider] = useState("openai");
  const [apiKey, setApiKey] = useState("");
  const [keyBusy, setKeyBusy] = useState(false);
  const [engineNote, setEngineNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [wsProvider, setWsProvider] = useState("");
  const [wsModel, setWsModel] = useState("");
  const [prefsBusy, setPrefsBusy] = useState(false);
  const [prefsNote, setPrefsNote] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    setWsProvider(current?.modelProvider ?? "");
    setWsModel(current?.modelName ?? "");
    setPrefsNote(null);
  }, [current?.id, current?.modelProvider, current?.modelName]);

  const live = engine.data?.mode === "model";
  const activeProvider = PROVIDER_OPTIONS.find((p) => p.id === provider) ?? PROVIDER_OPTIONS[0];
  const wsModelPlaceholder =
    (PROVIDER_OPTIONS.find((p) => p.id === wsProvider) ?? PROVIDER_OPTIONS[0]).defaultModel;

  async function saveModel(e: React.FormEvent) {
    e.preventDefault();
    if (!currentId || prefsBusy) return;
    setPrefsBusy(true);
    setPrefsNote(null);
    try {
      await api(`/api/workspaces/${currentId}/engine`, {
        method: "PUT",
        body: { provider: wsProvider || null, model: wsModel.trim() || null },
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["/api/engine"] }),
        queryClient.invalidateQueries({ queryKey: ["/api/workspaces"] }),
      ]);
      setPrefsNote({
        ok: true,
        text: wsProvider
          ? `${PROVIDER_OPTIONS.find((p) => p.id === wsProvider)?.label} is now this studio's model.`
          : "This studio follows the server default again.",
      });
    } catch (err) {
      setPrefsNote({ ok: false, text: err instanceof Error ? err.message : "Could not save the model." });
    } finally {
      setPrefsBusy(false);
    }
  }

  async function connect(e: React.FormEvent) {
    e.preventDefault();
    if (!apiKey.trim() || keyBusy) return;
    setKeyBusy(true);
    setEngineNote(null);
    try {
      const res = await api<{ message?: string }>("/api/engine/key", {
        method: "POST",
        body: { provider, key: apiKey.trim() },
      });
      setApiKey("");
      setEngineNote({ ok: true, text: res.message ?? "Key connected. New runs use the live model." });
      await queryClient.invalidateQueries({ queryKey: ["/api/engine"] });
      toast({ description: "Live model connected. New runs will be written by the model." });
    } catch (err) {
      setEngineNote({ ok: false, text: err instanceof Error ? err.message : "Could not connect that key." });
    } finally {
      setKeyBusy(false);
    }
  }

  async function disconnect(id: string) {
    setKeyBusy(true);
    try {
      await api(`/api/engine/key?provider=${id}`, { method: "DELETE" });
      setEngineNote({ ok: true, text: "Key removed from this session." });
      await queryClient.invalidateQueries({ queryKey: ["/api/engine"] });
    } catch (err) {
      setEngineNote({ ok: false, text: err instanceof Error ? err.message : "Could not remove the key." });
    } finally {
      setKeyBusy(false);
    }
  }

  useEffect(() => {
    setName(current?.name ?? "");
    setBrief(current?.brief ?? "");
  }, [current?.id]);

  const save = async () => {
    if (!currentId) return;
    setSaving(true);
    try {
      await api(`/api/workspaces/${currentId}`, { method: "PUT", body: { name, brief } });
      await queryClient.invalidateQueries({ queryKey: ["/api/workspaces"] });
      refresh();
      toast({ title: "Workspace saved" });
    } catch (err) {
      toast({ title: "Could not save", description: err instanceof Error ? err.message : "Unknown error", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const create = async () => {
    if (!newWs.name.trim()) return;
    setCreating(true);
    try {
      const ws = await api<{ id: number }>("/api/workspaces", {
        method: "POST",
        body: { name: newWs.name.trim(), brief: newWs.brief.trim() },
      });
      await queryClient.invalidateQueries({ queryKey: ["/api/workspaces"] });
      setCurrentId(ws.id);
      setNewWs({ name: "", brief: "" });
      toast({ title: "Workspace created", description: "Five agents were provisioned." });
    } catch (err) {
      toast({ title: "Could not create workspace", description: err instanceof Error ? err.message : "Unknown error", variant: "destructive" });
    } finally {
      setCreating(false);
    }
  };

  const [confirmId, setConfirmId] = useState<number | null>(null);

  const remove = async (id: number) => {
    setConfirmId(null);
    await api(`/api/workspaces/${id}`, { method: "DELETE" });
    await queryClient.invalidateQueries({ queryKey: ["/api/workspaces"] });
    toast({ title: "Workspace deleted" });
  };

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Settings"
        title="Workspace and account."
        description="Each workspace keeps its own agents, prompts, packages and calendar. Export is per workspace, in JSON or flat CSV."
      />

      <div className="page-grid grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          <section className="panel p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <Eyebrow>Current workspace</Eyebrow>
              <span className="mono text-[12px] uppercase tracking-[0.1em] text-muted-foreground/60">
                {runs.data?.length ?? 0} packages · {schedules.data?.length ?? 0} drops
              </span>
            </div>
            <div className="mt-3 space-y-3">
              <div>
                <label htmlFor="ws-name" className="eyebrow">
                  Name
                </label>
                <input
                  id="ws-name"
                  data-testid="input-workspace-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1.5 w-full rounded-[4px] border border-border bg-transparent px-2.5 py-2 font-display text-[14px] focus-visible:border-primary focus-visible:outline-none"
                />
              </div>
              <div>
                <label htmlFor="ws-brief" className="eyebrow">
                  Standing brief
                </label>
                <textarea
                  id="ws-brief"
                  data-testid="input-workspace-brief"
                  value={brief}
                  onChange={(e) => setBrief(e.target.value)}
                  rows={3}
                  className="mt-1.5 w-full resize-none rounded-[4px] border border-border bg-transparent px-2.5 py-2 text-[13px] leading-relaxed focus-visible:border-primary focus-visible:outline-none"
                />
                <p className="mt-1.5 text-[12px] text-muted-foreground">
                  Prefilled into the composer so a new package starts from the same character.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
                <button
                  type="button"
                  onClick={save}
                  disabled={saving || !currentId}
                  data-testid="button-save-workspace"
                  className="inline-flex items-center gap-1.5 rounded-[4px] bg-primary px-3 py-1.5 text-[12.5px] font-medium text-primary-foreground disabled:opacity-50"
                >
                  {saving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
                  Save workspace
                </button>
                <a
                  href={currentId ? exportUrl(currentId, "json") : "#"}
                  data-testid="link-settings-export-json"
                  className="inline-flex items-center gap-1.5 rounded-[4px] border border-border px-2.5 py-1.5 font-mono text-[12px] uppercase tracking-[0.1em] text-muted-foreground transition-colors hover:text-foreground"
                >
                  <Download className="h-3 w-3" /> JSON
                </a>
                <a
                  href={currentId ? exportUrl(currentId, "csv") : "#"}
                  data-testid="link-settings-export-csv"
                  className="inline-flex items-center gap-1.5 rounded-[4px] border border-border px-2.5 py-1.5 font-mono text-[12px] uppercase tracking-[0.1em] text-muted-foreground transition-colors hover:text-foreground"
                >
                  <Download className="h-3 w-3" /> CSV
                </a>
              </div>
            </div>
          </section>

          <section>
            <Eyebrow>All workspaces</Eyebrow>
            <ul className="mt-2 divide-y divide-border overflow-hidden rounded-md border border-border">
              {workspaces.map((ws) => (
                <li key={ws.id} className="flex items-center gap-3 px-4 py-3">
                  <button
                    type="button"
                    onClick={() => setCurrentId(ws.id)}
                    data-testid={`button-switch-workspace-${ws.id}`}
                    className="min-w-0 flex-1 text-left"
                  >
                    <span className="flex items-center gap-2">
                      <span
                        className={cn(
                          "h-1.5 w-1.5 shrink-0 rounded-full",
                          currentId === ws.id ? "bg-primary" : "bg-border",
                        )}
                      />
                      <span className="truncate text-[13px] text-foreground">{ws.name}</span>
                    </span>
                    <span className="mt-0.5 block truncate pl-3.5 text-[12px] text-muted-foreground">
                      {ws.brief || "No standing brief"}
                    </span>
                  </button>
                  {currentId === ws.id ? (
                    <span className="mono shrink-0 text-[12px] uppercase tracking-[0.1em] text-primary">Active</span>
                  ) : null}
                  {confirmId === ws.id ? (
                    <span className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => remove(ws.id)}
                        data-testid={`button-confirm-delete-workspace-${ws.id}`}
                        className="rounded-[3px] bg-destructive/15 px-1.5 py-1 text-[12px] font-medium text-destructive transition-colors hover:bg-destructive/25"
                      >
                        Delete?
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmId(null)}
                        data-testid={`button-cancel-delete-workspace-${ws.id}`}
                        className="rounded px-1 py-1 text-[12px] text-muted-foreground transition-colors hover:text-foreground"
                      >
                        Cancel
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmId(ws.id)}
                      disabled={workspaces.length <= 1}
                      aria-label={`Delete ${ws.name}`}
                      data-testid={`button-delete-workspace-${ws.id}`}
                      className="rounded p-1 text-muted-foreground transition-colors hover:text-destructive disabled:opacity-25"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
            <p className="mono mt-3 text-[12px] leading-relaxed text-muted-foreground/60">
              Deleting a workspace removes its agents, prompts, packages and calendar drops.
            </p>
          </section>
        </div>

        <div className="space-y-5">
          <section className="rounded-md border border-border bg-white/[0.015] p-4">
            <Eyebrow>New workspace</Eyebrow>
            <div className="mt-3 space-y-2.5">
              <input
                data-testid="input-new-workspace-name"
                value={newWs.name}
                onChange={(e) => setNewWs({ ...newWs, name: e.target.value })}
                placeholder="Studio name"
                className="w-full rounded-[4px] border border-border bg-transparent px-2.5 py-2 text-[13px] placeholder:text-muted-foreground/50 focus-visible:border-primary focus-visible:outline-none"
              />
              <textarea
                data-testid="input-new-workspace-brief"
                value={newWs.brief}
                onChange={(e) => setNewWs({ ...newWs, brief: e.target.value })}
                rows={2}
                placeholder="Standing brief (optional)"
                className="w-full resize-none rounded-[4px] border border-border bg-transparent px-2.5 py-2 text-[13px] placeholder:text-muted-foreground/50 focus-visible:border-primary focus-visible:outline-none"
              />
              <button
                type="button"
                onClick={create}
                disabled={creating || !newWs.name.trim()}
                data-testid="button-create-workspace"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-[4px] border border-white/15 bg-white/[0.04] px-3 py-2 text-[12.5px] text-foreground transition-colors hover:border-white/30 hover:bg-white/[0.07] disabled:opacity-40"
              >
                {creating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                Create workspace
              </button>
            </div>
          </section>

          <section className="rounded-md border border-border bg-white/[0.015] p-4">
            <Eyebrow>Account</Eyebrow>
            <p className="mt-1.5 text-[13px] text-foreground">Alexander Caudle</p>
            <p className="mono mt-0.5 text-[12px] uppercase tracking-[0.1em] text-muted-foreground">
              {demo ? "Demo session · shared studio data" : "Studio account"}
            </p>
            <p className="mt-2 text-[12px] leading-relaxed text-muted-foreground">
              {demo
                ? "This is the seeded demo studio. Packages, prompts and drops are stored on the server and survive a refresh."
                : "Your workspace data is stored server-side and scoped to your account."}
            </p>
            <button
              type="button"
              onClick={logout}
              data-testid="button-logout"
              className="mt-3 w-full rounded-[4px] border border-border px-3 py-2 text-[12.5px] text-muted-foreground transition-colors hover:border-white/25 hover:text-foreground"
            >
              Sign out
            </button>
          </section>

          <section className="rounded-md border border-border p-4" data-testid="panel-engine">
            <div className="flex items-center justify-between gap-3">
              <Eyebrow>Generation engine</Eyebrow>
              <span
                data-testid="status-engine"
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[12px] uppercase tracking-[0.1em]",
                  live
                    ? "border-[#7fae6a]/40 bg-[#7fae6a]/10 text-[#a9cf98]"
                    : "border-border bg-white/[0.03] text-muted-foreground",
                )}
              >
                <span className={cn("h-1 w-1 rounded-full", live ? "bg-[#7fae6a]" : "bg-border")} />
                {live ? "Live model" : "Local"}
              </span>
            </div>
            <p className="mt-2 text-[12px] leading-relaxed text-muted-foreground" data-testid="text-engine-summary">
              {live
                ? `Character bibles and scripts for this studio are written by ${engine.data?.provider} · ${engine.data?.model}. Editor cuts, the posting plan and QA stay deterministic, and any provider error falls back to the local engine.`
                : engine.data?.note ?? "Character bibles and scripts come from the built-in lexicon."}
            </p>

            <div className="mt-3 border-t border-border/70 pt-3">
              <div className="flex items-center justify-between gap-2">
                <span className="mono text-[12px] uppercase tracking-[0.1em] text-muted-foreground">Studio model</span>
                <span className="text-[12px] text-muted-foreground/60">Saved per studio</span>
              </div>
              <form onSubmit={saveModel} className="mt-2 grid gap-2 sm:grid-cols-2">
                <label className="block">
                  <span className="mono block text-[12px] uppercase tracking-[0.1em] text-muted-foreground/70">
                    Provider
                  </span>
                  <select
                    value={wsProvider}
                    onChange={(e) => setWsProvider(e.target.value)}
                    data-testid="select-workspace-provider"
                    className="mt-1 w-full rounded-[4px] border border-border bg-transparent px-2.5 py-2 text-[12.5px] text-foreground outline-none transition-colors focus:border-primary/50"
                  >
                    <option value="" className="bg-[#111214]">
                      Server default
                    </option>
                    {PROVIDER_OPTIONS.map((p) => (
                      <option key={p.id} value={p.id} className="bg-[#111214]">
                        {p.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mono block text-[12px] uppercase tracking-[0.1em] text-muted-foreground/70">
                    Model
                  </span>
                  <input
                    value={wsModel}
                    onChange={(e) => setWsModel(e.target.value)}
                    placeholder={wsModelPlaceholder}
                    data-testid="input-workspace-model"
                    className="mt-1 w-full rounded-[4px] border border-border bg-transparent px-2.5 py-2 text-[12.5px] text-foreground outline-none transition-colors placeholder:text-muted-foreground/40 focus:border-primary/50"
                  />
                </label>
                <div className="sm:col-span-2 flex flex-wrap items-center gap-2">
                  <button
                    type="submit"
                    disabled={prefsBusy || !currentId}
                    data-testid="button-save-workspace-model"
                    className="inline-flex items-center gap-1.5 rounded-[4px] border border-border px-3 py-1.5 text-[12.5px] text-foreground transition-colors hover:border-primary/50 disabled:opacity-40"
                  >
                    {prefsBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                    Save for this studio
                  </button>
                  <span className="text-[12px] text-muted-foreground/70">
                    Keys stay with your session, so another studio can use a different provider.
                  </span>
                </div>
              </form>
              {prefsNote ? (
                <p
                  data-testid="text-workspace-model-note"
                  className={cn("mt-2 text-[12px]", prefsNote.ok ? "text-[#a9cf98]" : "text-destructive")}
                >
                  {prefsNote.text}
                </p>
              ) : null}
            </div>

            <div className="mt-3 border-t border-border/70 pt-3">
              <div className="flex items-center justify-between gap-2">
                <span className="mono text-[12px] uppercase tracking-[0.1em] text-muted-foreground">Your keys</span>
                <span className="text-[12px] text-muted-foreground/60">Session only</span>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5" data-testid="list-connected-keys">
                {PROVIDER_OPTIONS.map((p) => {
                  const on = engine.data?.connected?.includes(p.id);
                  return (
                    <span
                      key={p.id}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-[3px] border px-1.5 py-1 font-mono text-[12px]",
                        on
                          ? "border-[#7fae6a]/35 bg-[#7fae6a]/10 text-[#a9cf98]"
                          : "border-border/70 text-muted-foreground/50",
                      )}
                    >
                      {p.label}
                      {on ? (
                        <button
                          type="button"
                          onClick={() => disconnect(p.id)}
                          disabled={keyBusy}
                          data-testid={`button-disconnect-${p.id}`}
                          aria-label={`Disconnect ${p.label}`}
                          className="ml-0.5 text-muted-foreground transition-colors hover:text-destructive disabled:opacity-40"
                        >
                          ×
                        </button>
                      ) : null}
                    </span>
                  );
                })}
              </div>
              <form onSubmit={connect} className="mt-2 grid gap-2 sm:grid-cols-2">
                <label className="block">
                  <span className="mono block text-[12px] uppercase tracking-[0.1em] text-muted-foreground/70">
                    Provider
                  </span>
                  <select
                    value={provider}
                    onChange={(e) => setProvider(e.target.value)}
                    data-testid="select-engine-provider"
                    className="mt-1 w-full rounded-[4px] border border-border bg-transparent px-2.5 py-2 text-[12.5px] text-foreground outline-none transition-colors focus:border-primary/50"
                  >
                    {PROVIDER_OPTIONS.map((p) => (
                      <option key={p.id} value={p.id} className="bg-[#111214]">
                        {p.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mono block text-[12px] uppercase tracking-[0.1em] text-muted-foreground/70">
                    API key
                  </span>
                  <input
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    type="password"
                    autoComplete="off"
                    spellCheck={false}
                    placeholder={activeProvider.keyHint}
                    data-testid="input-engine-key"
                    className="mt-1 w-full rounded-[4px] border border-border bg-transparent px-2.5 py-2 font-mono text-[12.5px] text-foreground outline-none transition-colors placeholder:text-muted-foreground/40 focus:border-primary/50"
                  />
                </label>
                <div className="sm:col-span-2 flex flex-wrap items-center gap-2">
                  <button
                    type="submit"
                    disabled={keyBusy || apiKey.trim().length < 12}
                    data-testid="button-engine-connect"
                    className="inline-flex items-center gap-1.5 rounded-[4px] bg-primary px-3 py-1.5 text-[12.5px] font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-40"
                  >
                    {keyBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                    {keyBusy ? "Checking key" : "Connect key"}
                  </button>
                  <span className="text-[12px] text-muted-foreground/70">
                    Held in this server session only, never written to the database.
                  </span>
                </div>
              </form>
              {engineNote ? (
                <p
                  data-testid="text-engine-note"
                  className={cn("mt-2 text-[12px] leading-relaxed", engineNote.ok ? "text-[#a9cf98]" : "text-destructive")}
                >
                  {engineNote.text}
                </p>
              ) : null}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
