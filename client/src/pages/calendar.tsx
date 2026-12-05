import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CalendarPlus, ChevronLeft, ChevronRight, Loader2, Trash2 } from "lucide-react";
import { api, useSchedules } from "@/lib/api";
import { useWorkspace } from "@/lib/workspace";
import { Eyebrow, PageHeader, StatusPill } from "@/components/bits";
import type { ScheduleItem } from "@/lib/types";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const PLATFORMS = ["TikTok", "Reels", "Shorts"];
const STATUSES = ["draft", "scheduled", "posted"];

function ymd(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function monthMatrix(base: Date) {
  const first = new Date(base.getFullYear(), base.getMonth(), 1);
  const startOffset = (first.getDay() + 6) % 7;
  const start = new Date(first);
  start.setDate(first.getDate() - startOffset);
  const daysInMonth = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
  const cells = Math.ceil((startOffset + daysInMonth) / 7) * 7;
  return Array.from({ length: cells }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return d;
  });
}

const emptyForm = { date: ymd(new Date()), title: "", platform: "TikTok", status: "scheduled", notes: "" };

export default function CalendarPage() {
  const { currentId, current } = useWorkspace();
  const schedules = useSchedules(currentId ?? undefined);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [cursor, setCursor] = useState(() => new Date());
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);

  const days = useMemo(() => monthMatrix(cursor), [cursor]);
  const items = schedules.data ?? [];
  const today = ymd(new Date());

  const byDate = useMemo(() => {
    const map = new Map<string, ScheduleItem[]>();
    items.forEach((item) => {
      const arr = map.get(item.date) ?? [];
      arr.push(item);
      map.set(item.date, arr);
    });
    return map;
  }, [items]);

  const upcoming = useMemo(
    () => items.filter((s) => s.date >= today).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 5),
    [items, today],
  );

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["/api/workspaces", currentId, "schedules"] });

  const openNew = (date?: string) => {
    setEditingId(null);
    setForm({ ...emptyForm, date: date ?? ymd(new Date()) });
    setOpen(true);
  };

  const openEdit = (item: ScheduleItem) => {
    setEditingId(item.id);
    setForm({ date: item.date, title: item.title, platform: item.platform, status: item.status, notes: item.notes });
    setOpen(true);
  };

  const save = async () => {
    if (!currentId || !form.title.trim()) return;
    setBusy(true);
    try {
      if (editingId) {
        await api(`/api/schedules/${editingId}`, { method: "PUT", body: form });
      } else {
        await api(`/api/workspaces/${currentId}/schedules`, { method: "POST", body: form });
      }
      await invalidate();
      setOpen(false);
      toast({ title: editingId ? "Drop updated" : "Drop scheduled", description: `${form.date} · ${form.platform}` });
    } catch (err) {
      toast({ title: "Could not save", description: err instanceof Error ? err.message : "Unknown error", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!editingId) return;
    await api(`/api/schedules/${editingId}`, { method: "DELETE" });
    await invalidate();
    setOpen(false);
    toast({ title: "Drop removed" });
  };

  const monthLabel = cursor.toLocaleDateString(undefined, { month: "long", year: "numeric" });

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow={`Calendar — ${current?.name ?? ""}`}
        title="The publishing grid."
        description="Every package lands here as drops. Draft, scheduled and posted states share one calendar, so the cadence stays visible."
        actions={
          <button
            type="button"
            onClick={() => openNew()}
            data-testid="button-add-drop"
            className="inline-flex items-center gap-1.5 rounded-[5px] bg-primary px-3 py-2 text-[12.5px] font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            <CalendarPlus className="h-3.5 w-3.5" /> Schedule a drop
          </button>
        }
      />

      <div className="page-grid grid gap-6 lg:grid-cols-[minmax(0,1fr)_264px]">
        <div className="min-w-0">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-[15px] font-medium">{monthLabel}</h2>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Previous month"
                data-testid="button-prev-month"
                onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}
                className="rounded border border-border p-1.5 text-muted-foreground transition-colors hover:text-foreground"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setCursor(new Date())}
                data-testid="button-today"
                className="rounded border border-border px-2 py-1 font-mono text-[12px] uppercase tracking-[0.1em] text-muted-foreground transition-colors hover:text-foreground"
              >
                Today
              </button>
              <button
                type="button"
                aria-label="Next month"
                data-testid="button-next-month"
                onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}
                className="rounded border border-border p-1.5 text-muted-foreground transition-colors hover:text-foreground"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="overflow-hidden rounded-md border border-border">
            <div className="grid grid-cols-7 border-b border-border bg-white/[0.02]">
              {WEEKDAYS.map((d) => (
                <div
                  key={d}
                  className="px-1.5 py-2 text-center font-mono text-[12px] uppercase tracking-[0.1em] text-muted-foreground"
                >
                  {d}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {days.map((day, i) => {
                const key = ymd(day);
                const inMonth = day.getMonth() === cursor.getMonth();
                const dayItems = byDate.get(key) ?? [];
                return (
                  <div
                    key={key + i}
                    className={cn(
                      "group relative min-h-[58px] border-b border-r border-border p-1.5 last:border-r-0 sm:min-h-[104px]",
                      !inMonth && "bg-black/20",
                      (i + 1) % 7 === 0 && "border-r-0",
                      i >= days.length - 7 && "border-b-0",
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={cn(
                          "mono flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[12px]",
                          key === today
                            ? "bg-primary text-primary-foreground"
                            : inMonth
                              ? "text-foreground/70"
                              : "text-muted-foreground/40",
                        )}
                      >
                        {day.getDate()}
                      </span>
                      <button
                        type="button"
                        onClick={() => openNew(key)}
                        aria-label={`Schedule on ${key}`}
                        data-testid={`button-day-add-${key}`}
                        className="rounded p-0.5 text-muted-foreground opacity-0 transition-opacity hover:text-primary focus-visible:opacity-100 group-hover:opacity-100"
                      >
                        <CalendarPlus className="h-3 w-3" />
                      </button>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-0.5 sm:hidden">
                      {dayItems.slice(0, 4).map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => openEdit(item)}
                          aria-label={`Edit ${item.title}`}
                          className={cn(
                            "h-2 w-2 rounded-full",
                            item.status === "posted" ? "bg-[#7fae6a]" : item.status === "scheduled" ? "bg-[#d8a44a]" : "bg-foreground/40",
                          )}
                        />
                      ))}
                    </div>
                    <div className="mt-1 hidden space-y-1 sm:block">
                      {dayItems.slice(0, 2).map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => openEdit(item)}
                          data-testid={`chip-schedule-${item.id}`}
                          className={cn(
                            "block w-full truncate rounded-[2px] border-l-2 px-1.5 py-1 text-left text-[12px] leading-tight transition-colors",
                            item.status === "posted"
                              ? "border-l-[#7fae6a] bg-[#7fae6a]/10 text-foreground/75"
                              : item.status === "scheduled"
                                ? "border-l-[#d8a44a] bg-[#d8a44a]/10 text-foreground/85"
                                : "border-l-border bg-white/[0.03] text-muted-foreground",
                          )}
                        >
                          {item.title}
                        </button>
                      ))}
                      {dayItems.length > 2 ? (
                        <span className="mono block pl-1 text-[12px] text-muted-foreground">+{dayItems.length - 2} more</span>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-4">
            {[
              ["draft", "bg-border"],
              ["scheduled", "bg-[#d8a44a]"],
              ["posted", "bg-[#7fae6a]"],
            ].map(([label, color]) => (
              <span key={label} className="flex items-center gap-1.5 font-mono text-[12px] uppercase tracking-[0.1em] text-muted-foreground">
                <span className={cn("h-1.5 w-1.5 rounded-full", color)} /> {label}
              </span>
            ))}
          </div>
        </div>

        <aside className="space-y-4">
          <div className="panel overflow-hidden">
            <div className="border-b border-border px-4 py-3">
              <Eyebrow>Upcoming</Eyebrow>
            </div>
            {upcoming.length === 0 ? (
              <p className="px-4 py-5 text-[12.5px] text-muted-foreground">Nothing ahead. Schedule a drop to fill the grid.</p>
            ) : (
              <ul className="divide-y divide-border">
                {upcoming.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => openEdit(item)}
                      data-testid={`row-upcoming-${item.id}`}
                      className="block w-full px-4 py-3 text-left transition-colors hover:bg-white/[0.025]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="mono text-[12px] uppercase tracking-[0.1em] text-muted-foreground">
                          {new Date(`${item.date}T12:00:00`).toLocaleDateString(undefined, {
                            weekday: "short",
                            month: "short",
                            day: "numeric",
                          })}
                        </span>
                        <StatusPill status={item.status} />
                      </div>
                      <p className="mt-1.5 text-[12.5px] leading-snug text-foreground/90">{item.title}</p>
                      <p className="mono mt-1 text-[12px] uppercase tracking-[0.1em] text-muted-foreground">{item.platform}</p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-md border border-border bg-white/[0.015] p-4">
            <Eyebrow>Cadence</Eyebrow>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted-foreground">
              Three drops a week, one of them long-form. The strategist plans four weeks ahead; a package's full plan can
              be added from its strategy stage in one click.
            </p>
          </div>
        </aside>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md border-border bg-card">
          <DialogHeader>
            <DialogTitle className="font-display text-[17px]">{editingId ? "Edit drop" : "Schedule a drop"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="drop-date" className="eyebrow">
                  Date
                </label>
                <input
                  id="drop-date"
                  type="date"
                  data-testid="input-drop-date"
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                  className="mt-1.5 w-full rounded-[4px] border border-border bg-transparent px-2.5 py-2 text-[13px] [color-scheme:dark] focus-visible:border-primary focus-visible:outline-none"
                />
              </div>
              <div>
                <label htmlFor="drop-platform" className="eyebrow">
                  Platform
                </label>
                <select
                  id="drop-platform"
                  data-testid="select-drop-platform"
                  value={form.platform}
                  onChange={(e) => setForm({ ...form, platform: e.target.value })}
                  className="mt-1.5 w-full rounded-[4px] border border-border bg-transparent px-2.5 py-2 text-[13px] focus-visible:border-primary focus-visible:outline-none"
                >
                  {PLATFORMS.map((p) => (
                    <option key={p} value={p} className="bg-card">
                      {p}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="drop-title" className="eyebrow">
                Post
              </label>
              <input
                id="drop-title"
                data-testid="input-drop-title"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="POV: your vampire roommate won't stop filming at 3AM"
                className="mt-1.5 w-full rounded-[4px] border border-border bg-transparent px-2.5 py-2 text-[13px] focus-visible:border-primary focus-visible:outline-none"
              />
            </div>
            <div>
              <span className="eyebrow">Status</span>
              <div className="mt-1.5 flex gap-1 rounded-[4px] border border-border p-0.5">
                {STATUSES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setForm({ ...form, status: s })}
                    data-testid={`button-status-${s}`}
                    aria-pressed={form.status === s}
                    className={cn(
                      "flex-1 rounded-[3px] py-1 font-mono text-[12px] uppercase tracking-[0.1em] transition-colors",
                      form.status === s ? "bg-white/[0.08] text-foreground" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label htmlFor="drop-notes" className="eyebrow">
                Notes
              </label>
              <input
                id="drop-notes"
                data-testid="input-drop-notes"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="23:30 · prime slot"
                className="mt-1.5 w-full rounded-[4px] border border-border bg-transparent px-2.5 py-2 text-[13px] focus-visible:border-primary focus-visible:outline-none"
              />
            </div>
          </div>
          <DialogFooter className="sm:justify-between">
            {editingId ? (
              <button
                type="button"
                onClick={remove}
                data-testid="button-delete-drop"
                className="inline-flex items-center gap-1.5 rounded border border-transparent px-2 py-1.5 text-[12px] text-muted-foreground transition-colors hover:text-destructive"
              >
                <Trash2 className="h-3 w-3" /> Delete
              </button>
            ) : (
              <span />
            )}
            <button
              type="button"
              onClick={save}
              disabled={busy || !form.title.trim()}
              data-testid="button-save-drop"
              className="inline-flex items-center gap-1.5 rounded-[4px] bg-primary px-3 py-1.5 text-[12.5px] font-medium text-primary-foreground disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
              {editingId ? "Save changes" : "Add to calendar"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
