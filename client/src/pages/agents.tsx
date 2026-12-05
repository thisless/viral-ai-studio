import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Loader2, Pencil, Plus, Trash2, Users } from "lucide-react";
import { api, usePrompts, useRoles } from "@/lib/api";
import { useWorkspace } from "@/lib/workspace";
import { Eyebrow, PageHeader } from "@/components/bits";
import type { Role } from "@/lib/types";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";

export default function AgentsPage() {
  const { currentId, current } = useWorkspace();
  const roles = useRoles(currentId ?? undefined);
  const prompts = usePrompts(currentId ?? undefined);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [editing, setEditing] = useState<Role | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ name: "", description: "" });
  const [busy, setBusy] = useState(false);

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ["/api/workspaces", currentId, "roles"] });
    await queryClient.invalidateQueries({ queryKey: ["/api/workspaces", currentId, "prompts"] });
  };

  const openEdit = (role: Role) => {
    setEditing(role);
    setForm({ name: role.name, description: role.description });
  };

  const openCreate = () => {
    setCreating(true);
    setForm({ name: "", description: "" });
  };

  const save = async () => {
    if (!currentId || !form.name.trim()) return;
    setBusy(true);
    try {
      if (editing) {
        await api(`/api/roles/${editing.id}`, { method: "PUT", body: form });
      } else {
        await api(`/api/workspaces/${currentId}/roles`, {
          method: "POST",
          body: { name: form.name.trim(), description: form.description.trim() },
        });
      }
      await invalidate();
      setEditing(null);
      setCreating(false);
    } catch (err) {
      toast({ title: "Could not save agent", description: err instanceof Error ? err.message : "Unknown error", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const move = async (role: Role, direction: "up" | "down") => {
    if (!currentId) return;
    await api(`/api/roles/${role.id}/move`, { method: "POST", body: { direction } });
    await invalidate();
  };

  const remove = async (role: Role) => {
    if (!currentId) return;
    await api(`/api/roles/${role.id}`, { method: "DELETE" });
    await invalidate();
    toast({ title: "Agent removed", description: `${role.name} and its prompts were deleted.` });
  };

  const list = roles.data ?? [];

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow={`Agents — ${current?.name ?? ""}`}
        title="The handoff chain."
        description="Each agent receives the previous agent's output, adds one layer, and passes it on. Order defines the SOP; rename or extend the chain per workspace."
        actions={
          <button
            type="button"
            onClick={openCreate}
            data-testid="button-add-agent"
            className="inline-flex items-center gap-1.5 rounded-[5px] bg-primary px-3 py-2 text-[12.5px] font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            <Plus className="h-3.5 w-3.5" /> Add agent
          </button>
        }
      />

      {roles.isLoading ? (
        <div className="space-y-2">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="h-[86px] animate-pulse rounded-md border border-border bg-white/[0.02]" />
          ))}
        </div>
      ) : list.length === 0 ? (
        <div className="rounded-md border border-dashed border-border px-6 py-14 text-center">
          <Users className="mx-auto mb-3 h-5 w-5 text-muted-foreground" />
          <p className="font-display text-[14px]">No agents in this workspace.</p>
          <p className="mt-1 text-[12.5px] text-muted-foreground">Add a role to rebuild the chain.</p>
        </div>
      ) : (
        <ol className="divide-y divide-border overflow-hidden rounded-md border border-border bg-card/40">
          {list.map((role, index) => {
            const count = new Set((prompts.data ?? []).filter((p) => p.roleId === role.id).map((p) => p.title)).size;
            return (
              <li
                key={role.id}
                data-testid={`row-agent-${role.id}`}
                className="group grid grid-cols-[28px_minmax(0,1fr)_auto] items-start gap-3 px-4 py-4 transition-colors hover:bg-white/[0.02] sm:items-center"
              >
                <span className="mono mt-0.5 text-[12px] text-muted-foreground sm:mt-0">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                    <h3 className="font-display text-[14px] font-medium text-foreground">{role.name}</h3>
                    <span className="font-mono text-[12px] uppercase tracking-[0.1em] text-muted-foreground">
                      {role.kind}
                    </span>
                    <span className="font-mono text-[12px] text-muted-foreground/40">·</span>
                    <span className="font-mono text-[12px] uppercase tracking-[0.1em] text-muted-foreground/60">
                      {count} {count === 1 ? "prompt" : "prompts"}
                    </span>
                  </div>
                  <p className="mt-1 max-w-[72ch] text-[12.5px] leading-relaxed text-muted-foreground">{role.description}</p>
                </div>
                <div className="flex items-center gap-0.5 opacity-100 sm:opacity-40 sm:transition-opacity sm:group-hover:opacity-100">
                  <button
                    type="button"
                    onClick={() => move(role, "up")}
                    disabled={index === 0}
                    aria-label={`Move ${role.name} up`}
                    data-testid={`button-move-up-${role.id}`}
                    className="rounded p-1.5 text-muted-foreground transition-colors hover:bg-white/5 hover:text-foreground disabled:opacity-30"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => move(role, "down")}
                    disabled={index === list.length - 1}
                    aria-label={`Move ${role.name} down`}
                    data-testid={`button-move-down-${role.id}`}
                    className="rounded p-1.5 text-muted-foreground transition-colors hover:bg-white/5 hover:text-foreground disabled:opacity-30"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(role)}
                    aria-label={`Edit ${role.name}`}
                    data-testid={`button-edit-agent-${role.id}`}
                    className="rounded p-1.5 text-muted-foreground transition-colors hover:bg-white/5 hover:text-foreground"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(role)}
                    aria-label={`Delete ${role.name}`}
                    data-testid={`button-delete-agent-${role.id}`}
                    className="rounded p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          ["Input", "One creative brief, one platform, one tone."],
          ["Handoff", "Structured output per stage, no free-form chat."],
          ["Output", "Character bible, scripts, cuts, plan, QA sign-off."],
        ].map(([label, body]) => (
          <div key={label} className="rounded-md border border-border bg-white/[0.015] p-4">
            <Eyebrow>{label}</Eyebrow>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted-foreground">{body}</p>
          </div>
        ))}
      </div>

      <Dialog
        open={!!editing || creating}
        onOpenChange={(open) => {
          if (!open) {
            setEditing(null);
            setCreating(false);
          }
        }}
      >
        <DialogContent className="max-w-md border-border bg-card">
          <DialogHeader>
            <DialogTitle className="font-display text-[17px]">{editing ? "Edit agent" : "Add agent"}</DialogTitle>
            <DialogDescription className="text-[12.5px] text-muted-foreground">
              The name appears in the handoff chain and on every package the agent touches.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <label htmlFor="agent-name" className="eyebrow">
                Name
              </label>
              <input
                id="agent-name"
                data-testid="input-agent-name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="mt-1.5 w-full rounded-[4px] border border-border bg-transparent px-2.5 py-2 text-[13px] focus-visible:border-primary focus-visible:outline-none"
                placeholder="Continuity Editor"
              />
            </div>
            <div>
              <label htmlFor="agent-description" className="eyebrow">
                Responsibility
              </label>
              <textarea
                id="agent-description"
                data-testid="input-agent-description"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                rows={3}
                className="mt-1.5 w-full resize-none rounded-[4px] border border-border bg-transparent px-2.5 py-2 text-[13px] focus-visible:border-primary focus-visible:outline-none"
                placeholder="Checks continuity between episodes…"
              />
            </div>
          </div>
          <DialogFooter>
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setCreating(false);
              }}
              className="rounded border border-border px-3 py-1.5 text-[12.5px] text-muted-foreground transition-colors hover:text-foreground"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={save}
              disabled={busy || !form.name.trim()}
              data-testid="button-save-agent"
              className="inline-flex items-center gap-1.5 rounded-[4px] bg-primary px-3 py-1.5 text-[12.5px] font-medium text-primary-foreground disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
              {editing ? "Save changes" : "Add agent"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
