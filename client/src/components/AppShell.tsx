import { Link, useLocation } from "wouter";
import {
  CalendarDays,
  Check,
  ChevronsUpDown,
  FileText,
  LayoutDashboard,
  LogOut,
  Plus,
  Settings,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/lib/workspace";
import { useSession } from "@/lib/session";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const NAV = [
  { href: "/studio", label: "Studio", icon: LayoutDashboard },
  { href: "/agents", label: "Agents", icon: Users },
  { href: "/prompts", label: "Prompts", icon: FileText },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/settings", label: "Settings", icon: Settings },
];

function wordmark() {
  return (
    <Link href="/studio" className="group flex items-center gap-2.5">
      <span className="flex h-7 w-7 items-center justify-center rounded-[5px] bg-primary text-[13px] font-bold text-primary-foreground">
        V
      </span>
      <span className="min-w-0">
        <span className="block font-display text-[14px] font-semibold leading-none tracking-tight text-foreground">
          Viral AI Studio
        </span>
        <span className="mt-1 block font-mono text-[12px] uppercase leading-none tracking-[0.18em] text-muted-foreground">
          content desk
        </span>
      </span>
    </Link>
  );
}

export function WorkspaceSwitcher({ compact = false }: { compact?: boolean }) {
  const { workspaces, current, setCurrentId } = useWorkspace();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          data-testid="button-workspace-switcher"
          className={cn(
            "flex w-full items-center justify-between gap-2 rounded-[5px] border border-border bg-white/[0.02] px-2.5 py-2 text-left transition-colors hover:border-white/20 hover:bg-white/[0.04]",
            compact && "max-w-[220px]",
          )}
        >
          <span className="min-w-0">
            <span className="block truncate text-[12.5px] font-medium text-foreground">
              {current?.name ?? "No studio yet"}
            </span>
            <span className="mt-0.5 block font-mono text-[12px] uppercase tracking-[0.14em] text-muted-foreground">
              {workspaces.length} {workspaces.length === 1 ? "workspace" : "workspaces"}
            </span>
          </span>
          <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-[248px]">
        <DropdownMenuLabel className="font-mono text-[12px] uppercase tracking-[0.14em] text-muted-foreground">
          Workspaces
        </DropdownMenuLabel>
        {workspaces.map((w) => (
          <DropdownMenuItem
            key={w.id}
            data-testid={`menu-workspace-${w.id}`}
            onClick={() => setCurrentId(w.id)}
            className="gap-2"
          >
            <Check className={cn("h-3.5 w-3.5 shrink-0", current?.id === w.id ? "text-primary" : "opacity-0")} />
            <span className="min-w-0 flex-1 truncate text-[12.5px]">{w.name}</span>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/settings" className="flex cursor-pointer items-center gap-2 text-[12.5px]">
            <Plus className="h-3.5 w-3.5" /> New workspace
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { demo, logout } = useSession();

  return (
    <div className="min-h-dvh lg:pl-[248px]">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] flex-col border-r border-sidebar-border bg-sidebar/80 backdrop-blur lg:flex">
        <div className="px-4 pb-4 pt-5">{wordmark()}</div>
        <div className="px-3 pb-5">
          <WorkspaceSwitcher />
        </div>
        <div className="px-3">
          <div className="eyebrow px-2 pb-2">Desk</div>
          <nav className="flex flex-col gap-0.5">
            {NAV.map((item) => {
              const active = location === item.href || (item.href === "/studio" && location.startsWith("/runs"));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  data-testid={`link-nav-${item.label.toLowerCase()}`}
                  className={cn(
                    "group relative flex items-center gap-2.5 rounded-[4px] px-2 py-[7px] text-[12.5px] transition-colors",
                    active
                      ? "bg-white/[0.055] text-foreground"
                      : "text-muted-foreground hover:bg-white/[0.03] hover:text-foreground",
                  )}
                >
                  {active ? <span className="absolute left-0 h-3.5 w-[2px] rounded-full bg-primary" /> : null}
                  <item.icon className={cn("h-[15px] w-[15px]", active ? "text-primary" : "text-muted-foreground")} />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="mt-auto px-4 pb-4">
          <div className="rounded-[5px] border border-border bg-white/[0.015] p-3">
            <div className="eyebrow">Pipeline</div>
            <p className="mt-1.5 text-[12px] leading-snug text-muted-foreground">
              Director → Script → Editor → Strategy → QA. One brief in, one package out.
            </p>
          </div>
          <div className="mt-3 flex items-center justify-between gap-2 px-0.5">
            <div className="min-w-0">
              <div className="truncate text-[12px] text-foreground">Alexander Caudle</div>
              <div className="font-mono text-[12px] uppercase tracking-[0.12em] text-muted-foreground">
                {demo ? "Demo session" : "Studio account"}
              </div>
            </div>
            <button
              type="button"
              onClick={logout}
              aria-label="Sign out"
              data-testid="button-sign-out"
              className="rounded p-1.5 text-muted-foreground transition-colors hover:bg-white/5 hover:text-foreground"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </aside>

      <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-border bg-background/90 px-4 py-3 backdrop-blur lg:hidden">
        {wordmark()}
        <div className="w-[150px]">
          <WorkspaceSwitcher compact />
        </div>
      </header>

      <main className="px-4 pb-24 pt-6 sm:px-6 lg:px-10 lg:pb-16 lg:pt-10">
        <div className="mx-auto w-full max-w-[1180px]">{children}</div>
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-border bg-background/95 backdrop-blur lg:hidden">
        {NAV.map((item) => {
          const active = location === item.href || (item.href === "/studio" && location.startsWith("/runs"));
          return (
            <Link
              key={item.href}
              href={item.href}
              data-testid={`link-mobile-${item.label.toLowerCase()}`}
              className={cn(
                "flex flex-col items-center gap-1 py-2.5 font-mono text-[12px] uppercase tracking-[0.1em]",
                active ? "text-primary" : "text-muted-foreground",
              )}
            >
              <item.icon className="h-[17px] w-[17px]" />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
