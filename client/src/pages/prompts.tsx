import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { FilePlus2, Loader2, Save, Trash2 } from "lucide-react";
import { api, usePrompts, useRoles } from "@/lib/api";
import { useWorkspace } from "@/lib/workspace";
import { Eyebrow, PageHeader } from "@/components/bits";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

export default function PromptsPage() {
  const { currentId, current } = useWorkspace();
  const roles = useRoles(currentId ?? undefined);
  const prompts = usePrompts(currentId ?? undefined);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [roleId, setRoleId] = useState<number | null>(null);
  const [promptId, setPromptId] = useState<number | null>(null);
  const [draft, setDraft] = useState({ title: "", content: "", parameters: "{}" });
  const [busy, setBusy] = useState<"save" | "publish" | "new" | null>(null);

  const roleList = roles.data ?? [];
  const allPrompts = prompts.data ?? [];

  useEffect(() => {
    if (roleList.length === 0) return;
    if (!roleId || !roleList.some((r) => r.id === roleId)) setRoleId(roleList[0].id);
  }, [roleList, roleId]);

  const rolePrompts = useMemo(
    () => allPrompts.filter((p) => p.roleId === roleId).sort((a, b) => b.version - a.version || b.id - a.id),
    [allPrompts, roleId],
  );

  useEffect(() => {
    if (rolePrompts.length === 0) {
      setPromptId(null);
      return;
    }
    if (!promptId || !rolePrompts.some((p) => p.id === promptId)) setPromptId(rolePrompts[0].id);
  }, [rolePrompts, promptId]);

  const selected = rolePrompts.find((p) => p.id === promptId) ?? null;

  useEffect(() => {
    if (selected) {
      setDraft({ title: selected.title, content: selected.content, parameters: selected.parameters });
    }
  }, [selected?.id]);

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["/api/workspaces", currentId, "prompts"] });

  const save = async (bump: boolean) => {
    if (!selected) return;
    setBusy(bump ? "publish" : "save");
    try {
      const saved = await api<{ id: number }>(`/api/prompts/${selected.id}`, {
        method: "PUT",
        body: { ...draft, bumpVersion: bump },
      });
      await invalidate();
      if (bump && saved?.id) setPromptId(saved.id);
      toast({
        title: bump ? `Published v${selected.version + 1}` : "Draft saved",
        description: bump ? "The new version is now the active prompt." : "Content updated without a version bump.",
      });
    } catch (err) {
      toast({ title: "Could not save", description: err instanceof Error ? err.message : "Unknown error", variant: "destructive" });
    } finally {
      setBusy(null);
    }
  };

  const createPrompt = async () => {
    if (!currentId || !roleId) return;
    setBusy("new");
    try {
      const role = roleList.find((r) => r.id === roleId);
      const created = await api<{ id: number }>(`/api/workspaces/${currentId}/prompts`, {
        method: "POST",
        body: {
          roleId,
          title: `New ${role?.name ?? "agent"} prompt`,
          content: "Describe the instruction this agent should follow.\n\n- Input\n- Constraints\n- Output format",
          parameters: "{}",
        },
      });
      await invalidate();
      setPromptId(created.id);
      toast({ title: "Prompt created", description: "Start writing, then publish v1." });
    } catch (err) {
      toast({ title: "Could not create prompt", description: err instanceof Error ? err.message : "Unknown error", variant: "destructive" });
    } finally {
      setBusy(null);
    }
  };

  const removePrompt = async () => {
    if (!selected) return;
    await api(`/api/prompts/${selected.id}`, { method: "DELETE" });
    await invalidate();
    toast({ title: "Prompt deleted", description: selected.title });
  };

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow={`Prompts — ${current?.name ?? ""}`}
        title="Instructions the agents run on."
        description="Every agent owns a prompt. Edits save in place; publishing bumps the version so you can see what changed and when."
        actions={
          <button
            type="button"
            onClick={createPrompt}
            disabled={!roleId || busy === "new"}
            data-testid="button-new-prompt"
            className="inline-flex items-center gap-1.5 rounded-[5px] border border-border px-3 py-2 text-[12.5px] text-foreground transition-colors hover:border-white/25 disabled:opacity-50"
          >
            {busy === "new" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FilePlus2 className="h-3.5 w-3.5" />}
            New prompt
          </button>
        }
      />

      <div className="page-grid grid gap-5 lg:grid-cols-[268px_minmax(0,1fr)]">
        <div className="space-y-5">
          <div>
            <Eyebrow className="px-1">Agents</Eyebrow>
            <div className="mt-2 space-y-0.5">
              {roleList.map((role, i) => {
                const count = new Set(allPrompts.filter((p) => p.roleId === role.id).map((p) => p.title)).size;
                return (
                  <button
                    key={role.id}
                    type="button"
                    onClick={() => setRoleId(role.id)}
                    data-testid={`button-prompt-role-${role.id}`}
                    className={cn(
                      "flex w-full items-center gap-2.5 rounded-[4px] px-2 py-2 text-left transition-colors",
                      roleId === role.id ? "bg-white/[0.06] text-foreground" : "text-muted-foreground hover:bg-white/[0.03]",
                    )}
                  >
                    <span className="mono text-[12px] text-muted-foreground">{String(i + 1).padStart(2, "0")}</span>
                    <span className="min-w-0 flex-1 truncate text-[12.5px]">{role.name}</span>
                    <span className="mono text-[12px] text-muted-foreground/70">{count}</span>
                  </button>
                );
              })}
              {roleList.length === 0 ? (
                <p className="px-2 py-2 text-[12px] text-muted-foreground">No agents yet.</p>
              ) : null}
            </div>
          </div>

          <div className="border-t border-border pt-4">
            <Eyebrow className="px-1">Versions</Eyebrow>
            <div className="mt-2 space-y-1">
              {rolePrompts.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPromptId(p.id)}
                  data-testid={`button-prompt-${p.id}`}
                  className={cn(
                    "flex w-full items-start gap-2 rounded-[4px] border px-2.5 py-2 text-left transition-colors",
                    promptId === p.id
                      ? "border-primary/35 bg-primary/[0.06]"
                      : "border-transparent hover:border-border hover:bg-white/[0.02]",
                  )}
                >
                  <span className="mono mt-[1px] shrink-0 rounded-sm border border-border px-1 text-[12px] text-muted-foreground">
                    v{p.version}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[12px] text-foreground/90">{p.title}</span>
                    <span className="mono block text-[12px] uppercase tracking-[0.08em] text-muted-foreground/70">
                      {new Date(p.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                    </span>
                  </span>
                </button>
              ))}
              {rolePrompts.length === 0 ? (
                <p className="px-2 py-2 text-[12px] text-muted-foreground">No prompts for this agent.</p>
              ) : null}
            </div>
          </div>
        </div>

        <div className="min-w-0">
          {!selected ? (
            <div className="rounded-md border border-dashed border-border px-6 py-16 text-center">
              <p className="font-display text-[14px]">No prompt selected.</p>
              <p className="mt-1 text-[12.5px] text-muted-foreground">Create one to give this agent its instructions.</p>
            </div>
          ) : (
            <div className="panel overflow-hidden">
              <div className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-3">
                <span className="mono rounded-sm border border-primary/30 bg-primary/10 px-1.5 py-0.5 text-[12px] text-primary">
                  v{selected.version}
                </span>
                <span className="mono text-[12px] uppercase tracking-[0.1em] text-muted-foreground">
                  {roleList.find((r) => r.id === selected.roleId)?.name}
                </span>
                <span className="mono ml-auto text-[12px] text-muted-foreground/70">
                  Created {new Date(selected.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
                </span>
                <button
                  type="button"
                  onClick={removePrompt}
                  aria-label="Delete prompt"
                  data-testid="button-delete-prompt"
                  className="rounded p-1 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="space-y-4 p-4">
                <div>
                  <label htmlFor="prompt-title" className="eyebrow">
                    Title
                  </label>
                  <input
                    id="prompt-title"
                    data-testid="input-prompt-title"
                    value={draft.title}
                    onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                    className="mt-1.5 w-full rounded-[4px] border border-border bg-transparent px-2.5 py-2 font-display text-[14px] focus-visible:border-primary focus-visible:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="prompt-content" className="eyebrow">
                    Instruction
                  </label>
                  <textarea
                    id="prompt-content"
                    data-testid="input-prompt-content"
                    value={draft.content}
                    onChange={(e) => setDraft({ ...draft, content: e.target.value })}
                    rows={16}
                    className="scroll-slim mono mt-1.5 w-full resize-y rounded-[4px] border border-border bg-[#0f0d0b] px-3 py-3 text-[12px] leading-relaxed text-foreground/80 focus-visible:border-primary focus-visible:outline-none"
                  />
                  <div className="mt-1 flex justify-between font-mono text-[12px] uppercase tracking-[0.1em] text-muted-foreground/60">
                    <span>{draft.content.length} chars</span>
                    <span>{draft.content.split(/\s+/).filter(Boolean).length} words</span>
                  </div>
                </div>
                <div>
                  <label htmlFor="prompt-params" className="eyebrow">
                    Parameters (JSON)
                  </label>
                  <input
                    id="prompt-params"
                    data-testid="input-prompt-parameters"
                    value={draft.parameters}
                    onChange={(e) => setDraft({ ...draft, parameters: e.target.value })}
                    className="mono mt-1.5 w-full rounded-[4px] border border-border bg-transparent px-2.5 py-2 text-[12px] text-foreground/70 focus-visible:border-primary focus-visible:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-border bg-white/[0.015] px-4 py-3">
                <button
                  type="button"
                  onClick={() => save(false)}
                  disabled={busy !== null}
                  data-testid="button-save-draft"
                  className="inline-flex items-center gap-1.5 rounded-[4px] border border-border px-3 py-1.5 text-[12.5px] text-foreground transition-colors hover:border-white/25 disabled:opacity-50"
                >
                  {busy === "save" ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
                  Save draft
                </button>
                <button
                  type="button"
                  onClick={() => save(true)}
                  disabled={busy !== null}
                  data-testid="button-publish-prompt"
                  className="inline-flex items-center gap-1.5 rounded-[4px] bg-primary px-3 py-1.5 text-[12.5px] font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
                >
                  {busy === "publish" ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
                  Publish v{selected.version + 1}
                </button>
                <span className="mono ml-auto text-[12px] uppercase tracking-[0.1em] text-muted-foreground/60">
                  Publishing keeps the old versions in history
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
