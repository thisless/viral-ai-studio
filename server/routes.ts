import type { Express, Request, Response, NextFunction } from "express";
import type { Server } from "node:http";
import { randomBytes } from "node:crypto";
import { storage, ensureSeed, hashPassword, verifyPassword, DEMO_EMAIL } from "./storage";
import { engineStatus, generateWithModel, isProvider, modelEnabled, verifyKey, type KeyStore } from "./model";

type Session = { userId: number; keys?: KeyStore };
const tokens = new Map<string, Session>();

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      userId?: number;
      authToken?: string;
    }
  }
}

function issueToken(userId: number): string {
  const token = randomBytes(24).toString("hex");
  tokens.set(token, { userId });
  return token;
}

function publicUser(userId: number) {
  return { id: userId };
}

function auth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization ?? "";
  const queryToken = typeof req.query.token === "string" ? req.query.token : "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : queryToken;
  const session = tokens.get(token);
  if (!session) {
    return res.status(401).json({ message: "Not signed in" });
  }
  req.userId = session.userId;
  req.authToken = token;
  next();
}

function ownWorkspace(req: Request, res: Response, id: number) {
  const ws = storage.getWorkspace(id);
  if (!ws || ws.userId !== req.userId) {
    res.status(404).json({ message: "Workspace not found" });
    return null;
  }
  return ws;
}

function owns(req: Request, workspaceId: number | undefined | null) {
  if (!workspaceId) return false;
  const ws = storage.getWorkspace(workspaceId);
  return !!ws && ws.userId === req.userId;
}

function csvEscape(value: unknown): string {
  const s = String(value ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function registerRoutes(httpServer: Server, app: Express): Promise<Server> {
  ensureSeed();

  app.get("/api/health", (_req, res) => res.json({ ok: true }));
  const sessionOf = (req: Request) => (req.authToken ? tokens.get(req.authToken) : undefined);

  const prefsOf = (workspaceId?: number | null) => {
    if (!workspaceId) return null;
    const ws = storage.getWorkspace(workspaceId);
    if (!ws) return null;
    return { provider: ws.modelProvider, model: ws.modelName };
  };

  // Resolves the engine for one studio: its saved provider/model plus any session keys.
  app.get("/api/engine", (req, res) => {
    const token = (req.headers.authorization ?? "").startsWith("Bearer ")
      ? (req.headers.authorization as string).slice(7)
      : typeof req.query.token === "string"
        ? req.query.token
        : "";
    const session = token ? tokens.get(token) : undefined;
    const workspaceId = req.query.workspaceId ? Number(req.query.workspaceId) : null;
    const ws = workspaceId ? storage.getWorkspace(workspaceId) : undefined;
    if (ws && (!session || ws.userId !== session.userId)) {
      return res.status(404).json({ message: "Workspace not found" });
    }
    res.json(engineStatus(prefsOf(ws?.id), session?.keys));
  });

  app.put("/api/workspaces/:id/engine", auth, (req, res) => {
    const ws = ownWorkspace(req, res, Number(req.params.id));
    if (!ws) return;
    const { provider, model } = req.body ?? {};
    if (provider !== null && provider !== undefined && !isProvider(provider)) {
      return res.status(400).json({ message: "Choose a supported provider." });
    }
    const updated = storage.updateWorkspace(ws.id, {
      modelProvider: provider ? String(provider) : null,
      modelName: model ? String(model).trim() : null,
    });
    res.json({ ...updated, engine: engineStatus(prefsOf(ws.id), sessionOf(req)?.keys) });
  });

  app.post("/api/engine/key", auth, async (req, res) => {
    const { provider, key } = req.body ?? {};
    if (!isProvider(provider)) return res.status(400).json({ message: "Choose a supported provider." });
    if (!key || String(key).trim().length < 12) return res.status(400).json({ message: "That key looks too short." });
    const check = await verifyKey(provider, String(key));
    if (!check.ok) return res.status(400).json({ message: check.message });
    const session = sessionOf(req);
    if (session) session.keys = { ...(session.keys ?? {}), [provider]: String(key).trim() };
    res.json({ ...engineStatus(prefsOf(req.body?.workspaceId ? Number(req.body.workspaceId) : null), session?.keys), message: check.message });
  });

  app.delete("/api/engine/key", auth, (req, res) => {
    const session = sessionOf(req);
    const provider = req.query.provider;
    const removed: string[] = [];
    if (session?.keys) {
      if (isProvider(provider)) {
        if (session.keys[provider]) removed.push(provider);
        delete session.keys[provider];
      } else {
        removed.push(...Object.keys(session.keys));
        session.keys = {};
      }
    }
    res.json({ ...engineStatus(prefsOf(req.body?.workspaceId ? Number(req.body.workspaceId) : null), session?.keys), removed });
  });

  app.post("/api/auth/register", (req, res) => {
    const { email, name, password } = req.body ?? {};
    if (!email || !password || String(password).length < 6) {
      return res.status(400).json({ message: "Email and a password of at least 6 characters are required." });
    }
    if (storage.getUserByEmail(String(email))) {
      return res.status(409).json({ message: "That email is already registered." });
    }
    const user = storage.createUser({
      email: String(email).toLowerCase(),
      name: String(name || String(email).split("@")[0]),
      passwordHash: hashPassword(String(password)),
    });
    const ws = storage.createWorkspace(user.id, "Untitled studio", "");
    const kinds = [
      { kind: "director", name: "Creative Director", description: "Defines the character and locks the visual identity." },
      { kind: "script", name: "Prompt Engineer", description: "Writes scripts and generation prompts." },
      { kind: "editor", name: "Editor", description: "Cuts for pacing, captions and platform format." },
      { kind: "strategist", name: "Social Strategist", description: "Owns hashtags, captions and cadence." },
      { kind: "qa", name: "QA Agent", description: "Checks originality, policy and continuity." },
    ];
    kinds.forEach((r, i) => {
      const role = storage.createRole(ws.id, r);
      storage.updateRole(role.id, { orderIndex: i });
    });
    return res.json({ token: issueToken(user.id), user: publicUser(user.id), workspaceId: ws.id });
  });

  app.post("/api/auth/login", (req, res) => {
    const { email, password } = req.body ?? {};
    const user = email ? storage.getUserByEmail(String(email)) : undefined;
    if (!user || !verifyPassword(String(password ?? ""), user.passwordHash)) {
      return res.status(401).json({ message: "Email or password is incorrect." });
    }
    return res.json({ token: issueToken(user.id), user: publicUser(user.id) });
  });

  app.post("/api/auth/demo", (_req, res) => {
    const { userId } = ensureSeed();
    return res.json({ token: issueToken(userId), user: publicUser(userId) });
  });

  app.get("/api/me", auth, (req, res) => {
    const user = storage.getUserByEmail(DEMO_EMAIL);
    res.json({ id: req.userId, demo: user?.id === req.userId });
  });

  app.get("/api/workspaces", auth, (req, res) => {
    res.json(storage.listWorkspaces(req.userId!));
  });

  app.post("/api/workspaces", auth, (req, res) => {
    const { name, brief } = req.body ?? {};
    if (!name || !String(name).trim()) return res.status(400).json({ message: "Name is required." });
    const ws = storage.createWorkspace(req.userId!, String(name).trim(), String(brief ?? ""));
    const kinds = [
      { kind: "director", name: "Creative Director", description: "Defines the character and locks the visual identity." },
      { kind: "script", name: "Prompt Engineer", description: "Writes scripts and generation prompts." },
      { kind: "editor", name: "Editor", description: "Cuts for pacing, captions and platform format." },
      { kind: "strategist", name: "Social Strategist", description: "Owns hashtags, captions and cadence." },
      { kind: "qa", name: "QA Agent", description: "Checks originality, policy and continuity." },
    ];
    kinds.forEach((r, i) => {
      const role = storage.createRole(ws.id, r);
      storage.updateRole(role.id, { orderIndex: i });
    });
    res.json(ws);
  });

  app.get("/api/workspaces/:id", auth, (req, res) => {
    const ws = ownWorkspace(req, res, Number(req.params.id));
    if (ws) res.json(ws);
  });

  app.put("/api/workspaces/:id", auth, (req, res) => {
    const ws = ownWorkspace(req, res, Number(req.params.id));
    if (!ws) return;
    const { name, brief } = req.body ?? {};
    res.json(
      storage.updateWorkspace(ws.id, {
        ...(name !== undefined ? { name: String(name) } : {}),
        ...(brief !== undefined ? { brief: String(brief) } : {}),
      }),
    );
  });

  app.delete("/api/workspaces/:id", auth, (req, res) => {
    const ws = ownWorkspace(req, res, Number(req.params.id));
    if (!ws) return;
    storage.deleteWorkspace(ws.id);
    res.json({ ok: true });
  });

  app.get("/api/workspaces/:id/roles", auth, (req, res) => {
    const ws = ownWorkspace(req, res, Number(req.params.id));
    if (ws) res.json(storage.listRoles(ws.id));
  });

  app.post("/api/workspaces/:id/roles", auth, (req, res) => {
    const ws = ownWorkspace(req, res, Number(req.params.id));
    if (!ws) return;
    const { name, description } = req.body ?? {};
    if (!name || !String(name).trim()) return res.status(400).json({ message: "Name is required." });
    res.json(storage.createRole(ws.id, { name: String(name).trim(), description: String(description ?? "") }));
  });

  app.put("/api/roles/:id", auth, (req, res) => {
    const role = storage.getRole(Number(req.params.id));
    if (!role || !owns(req, role.workspaceId)) return res.status(404).json({ message: "Role not found" });
    const body = req.body ?? {};
    const updated = storage.updateRole(role.id, {
      ...(body.name !== undefined ? { name: String(body.name) } : {}),
      ...(body.description !== undefined ? { description: String(body.description) } : {}),
    });
    res.json(updated);
  });

  app.post("/api/roles/:id/move", auth, (req, res) => {
    const role = storage.getRole(Number(req.params.id));
    if (!role || !owns(req, role.workspaceId)) return res.status(404).json({ message: "Role not found" });
    const list = storage.listRoles(role.workspaceId);
    const index = list.findIndex((r) => r.id === role.id);
    const target = req.body?.direction === "up" ? index - 1 : index + 1;
    if (target < 0 || target >= list.length) return res.json(list);
    const other = list[target];
    storage.updateRole(role.id, { orderIndex: other.orderIndex });
    storage.updateRole(other.id, { orderIndex: role.orderIndex });
    res.json(storage.listRoles(role.workspaceId));
  });

  app.delete("/api/roles/:id", auth, (req, res) => {
    const role = storage.getRole(Number(req.params.id));
    if (!role || !owns(req, role.workspaceId)) return res.status(404).json({ message: "Role not found" });
    storage.deleteRole(role.id);
    res.json({ ok: true });
  });

  app.get("/api/workspaces/:id/prompts", auth, (req, res) => {
    const ws = ownWorkspace(req, res, Number(req.params.id));
    if (!ws) return;
    const roleId = req.query.roleId ? Number(req.query.roleId) : undefined;
    res.json(storage.listPrompts(ws.id, roleId));
  });

  app.post("/api/workspaces/:id/prompts", auth, (req, res) => {
    const ws = ownWorkspace(req, res, Number(req.params.id));
    if (!ws) return;
    const { roleId, title, content, parameters } = req.body ?? {};
    if (!roleId || !title || !content) {
      return res.status(400).json({ message: "Role, title and content are required." });
    }
    res.json(
      storage.createPrompt(ws.id, {
        roleId: Number(roleId),
        title: String(title),
        content: String(content),
        parameters: typeof parameters === "string" ? parameters : JSON.stringify(parameters ?? {}),
      }),
    );
  });

  app.put("/api/prompts/:id", auth, (req, res) => {
    const existing = storage.getPrompt(Number(req.params.id));
    if (!existing || !owns(req, existing.workspaceId)) return res.status(404).json({ message: "Prompt not found" });
    const { title, content, parameters, bumpVersion } = req.body ?? {};
    const updated = storage.updatePrompt(Number(req.params.id), {
      ...(title !== undefined ? { title: String(title) } : {}),
      ...(content !== undefined ? { content: String(content) } : {}),
      ...(parameters !== undefined
        ? { parameters: typeof parameters === "string" ? parameters : JSON.stringify(parameters) }
        : {}),
      bumpVersion: Boolean(bumpVersion),
    });
    if (!updated) return res.status(404).json({ message: "Prompt not found" });
    res.json(updated);
  });

  app.delete("/api/prompts/:id", auth, (req, res) => {
    const existing = storage.getPrompt(Number(req.params.id));
    if (!existing || !owns(req, existing.workspaceId)) return res.status(404).json({ message: "Prompt not found" });
    storage.deletePrompt(existing.id);
    res.json({ ok: true });
  });

  app.get("/api/workspaces/:id/schedules", auth, (req, res) => {
    const ws = ownWorkspace(req, res, Number(req.params.id));
    if (ws) res.json(storage.listSchedules(ws.id));
  });

  app.post("/api/workspaces/:id/schedules", auth, (req, res) => {
    const ws = ownWorkspace(req, res, Number(req.params.id));
    if (!ws) return;
    const { date, title, platform, status, notes } = req.body ?? {};
    if (!date || !title) return res.status(400).json({ message: "Date and title are required." });
    res.json(
      storage.createSchedule(ws.id, {
        date: String(date),
        title: String(title),
        platform: platform ? String(platform) : undefined,
        status: status ? String(status) : undefined,
        notes: notes ? String(notes) : undefined,
      }),
    );
  });

  app.put("/api/schedules/:id", auth, (req, res) => {
    const existing = storage.getSchedule(Number(req.params.id));
    if (!existing || !owns(req, existing.workspaceId)) return res.status(404).json({ message: "Schedule entry not found" });
    const { date, title, platform, status, notes } = req.body ?? {};
    const updated = storage.updateSchedule(Number(req.params.id), {
      ...(date !== undefined ? { date: String(date) } : {}),
      ...(title !== undefined ? { title: String(title) } : {}),
      ...(platform !== undefined ? { platform: String(platform) } : {}),
      ...(status !== undefined ? { status: String(status) } : {}),
      ...(notes !== undefined ? { notes: String(notes) } : {}),
    });
    if (!updated) return res.status(404).json({ message: "Schedule entry not found" });
    res.json(updated);
  });

  app.delete("/api/schedules/:id", auth, (req, res) => {
    const existing = storage.getSchedule(Number(req.params.id));
    if (!existing || !owns(req, existing.workspaceId)) return res.status(404).json({ message: "Schedule entry not found" });
    storage.deleteSchedule(existing.id);
    res.json({ ok: true });
  });

  app.get("/api/workspaces/:id/runs", auth, (req, res) => {
    const ws = ownWorkspace(req, res, Number(req.params.id));
    if (ws) res.json(storage.listRuns(ws.id));
  });

  app.get("/api/runs/:id", auth, (req, res) => {
    const run = storage.getRun(Number(req.params.id));
    if (!run || !owns(req, run.workspaceId)) return res.status(404).json({ message: "Run not found" });
    res.json(run);
  });

  app.post("/api/workspaces/:id/runs", auth, async (req, res) => {
    const ws = ownWorkspace(req, res, Number(req.params.id));
    if (!ws) return;
    const { brief, platform, tone } = req.body ?? {};
    if (!brief || String(brief).trim().length < 8) {
      return res.status(400).json({ message: "Write a brief of at least 8 characters." });
    }
    const payload = {
      brief: String(brief).trim(),
      platform: platform ? String(platform) : "TikTok",
      tone: tone ? String(tone) : "Witty, self-aware, slightly sarcastic",
    };
    const agents = storage.listRoles(ws.id).map((r) => r.name);

    let output: string | undefined;
    let engine = "local";
    const keys = sessionOf(req)?.keys;
    if (modelEnabled(prefsOf(ws.id), keys)) {
      try {
        const pkg = await generateWithModel({ ...payload, agentNames: agents }, prefsOf(ws.id), keys);
        if (pkg) {
          output = JSON.stringify(pkg);
          engine = "model";
        }
      } catch (err) {
        console.warn("[model] falling back to the local engine:", err instanceof Error ? err.message : err);
      }
    }

    const run = storage.createRun(ws.id, { ...payload, output });
    res.json({ ...run, engine });
  });

  app.delete("/api/runs/:id", auth, (req, res) => {
    const run = storage.getRun(Number(req.params.id));
    if (!run || !owns(req, run.workspaceId)) return res.status(404).json({ message: "Run not found" });
    storage.deleteRun(run.id);
    res.json({ ok: true });
  });

  app.get("/api/workspaces/:id/export", auth, (req, res) => {
    const ws = ownWorkspace(req, res, Number(req.params.id));
    if (!ws) return;
    const format = String(req.query.format ?? "json");
    const roles = storage.listRoles(ws.id);
    const promptRows = storage.listPrompts(ws.id);
    const scheduleRows = storage.listSchedules(ws.id);
    const runRows = storage.listRuns(ws.id).map((r) => ({ ...r, output: JSON.parse(r.output) }));
    const runId = req.query.runId ? Number(req.query.runId) : undefined;
    const selected = runId ? runRows.filter((r) => r.id === runId) : runRows;
    const slug = ws.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "studio";

    if (format === "csv") {
      const header = ["type", "title", "platform", "status", "date", "agent", "detail"];
      const lines = [header.map(csvEscape).join(",")];
      selected.forEach((run) => {
        lines.push(
          ["run", run.brief.slice(0, 90), run.platform, run.status, run.createdAt.slice(0, 10), "Pipeline", run.output.director.characterName]
            .map(csvEscape)
            .join(","),
        );
        run.output.scripts.forEach((s: any) =>
          lines.push(["script", s.title, run.platform, "scripted", "", "Prompt Engineer", s.hookVariants[0]].map(csvEscape).join(",")),
        );
        run.output.strategist.slots.forEach((s: any) =>
          lines.push(["calendar", s.title, run.platform, "planned", s.date, "Social Strategist", `${s.time} ${s.format}`].map(csvEscape).join(",")),
        );
        run.output.strategist.hashtags.forEach((h: string) =>
          lines.push(["hashtag", h, run.platform, "", "", "Social Strategist", ""].map(csvEscape).join(",")),
        );
      });
      scheduleRows.forEach((s) =>
        lines.push(["scheduled", s.title, s.platform, s.status, s.date, "Studio", s.notes].map(csvEscape).join(",")),
      );
      promptRows.forEach((p) =>
        lines.push(["prompt", p.title, "", `v${p.version}`, p.createdAt.slice(0, 10), roles.find((r) => r.id === p.roleId)?.name ?? "", ""].map(csvEscape).join(",")),
      );
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="${slug}-package.csv"`);
      return res.send("\uFEFF" + lines.join("\n"));
    }

    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${slug}-package.json"`);
    res.send(
      JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          workspace: ws,
          roles,
          prompts: promptRows,
          schedules: scheduleRows,
          runs: selected,
        },
        null,
        2,
      ),
    );
  });

  return httpServer;
}
