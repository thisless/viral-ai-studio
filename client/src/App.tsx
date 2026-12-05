import { Switch, Route, Router, Redirect } from "wouter";
import { useHashLocation } from "wouter/use-hash-location";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./lib/queryClient";
import { SessionProvider, useSession } from "./lib/session";
import { WorkspaceProvider } from "./lib/workspace";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppShell } from "@/components/AppShell";
import AuthPage from "@/pages/auth";
import StudioPage from "@/pages/studio";
import RunPage from "@/pages/run";
import AgentsPage from "@/pages/agents";
import PromptsPage from "@/pages/prompts";
import CalendarPage from "@/pages/calendar";
import SettingsPage from "@/pages/settings";
import NotFound from "@/pages/not-found";

function Boot() {
  return (
    <div className="flex min-h-dvh items-center justify-center">
      <div className="flex items-center gap-3">
        <span className="flex h-7 w-7 animate-pulse items-center justify-center rounded-[5px] bg-primary text-[13px] font-bold text-primary-foreground">
          V
        </span>
        <span className="font-mono text-[12px] uppercase tracking-[0.16em] text-muted-foreground">
          Opening the studio
        </span>
      </div>
    </div>
  );
}

function Shell() {
  return (
    <WorkspaceProvider>
      <AppShell>
        <Switch>
          <Route path="/" component={() => <Redirect to="/studio" />} />
          <Route path="/studio" component={StudioPage} />
          <Route path="/runs/:id" component={RunPage} />
          <Route path="/agents" component={AgentsPage} />
          <Route path="/prompts" component={PromptsPage} />
          <Route path="/calendar" component={CalendarPage} />
          <Route path="/settings" component={SettingsPage} />
          <Route component={NotFound} />
        </Switch>
      </AppShell>
    </WorkspaceProvider>
  );
}

function Gate() {
  const { ready, authed } = useSession();
  if (!ready) return <Boot />;
  if (!authed) return <AuthPage />;
  return <Shell />;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <SessionProvider>
          <Router hook={useHashLocation}>
            <Gate />
          </Router>
        </SessionProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}
