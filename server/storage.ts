import { users, workspaces, roles, prompts, schedules, runs } from "@shared/schema";
import type {
  User,
  Workspace,
  Role,
  Prompt,
  Schedule,
  Run,
} from "@shared/schema";
import { drizzle } from "drizzle-orm/better-sqlite3";
import Database from "better-sqlite3";
import { and, asc, eq } from "drizzle-orm";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { generatePackage } from "./generator";

const sqlite = new Database("data.db");
sqlite.pragma("journal_mode = WAL");

// Older demo databases predate the per-studio model columns.
for (const column of ["model_provider", "model_name"]) {
  try {
    sqlite.exec(`ALTER TABLE workspaces ADD COLUMN ${column} TEXT`);
  } catch {
    /* column already exists */
  }
}

sqlite.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS workspaces (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  brief TEXT NOT NULL DEFAULT '',
  model_provider TEXT,
  model_name TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS roles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workspace_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  kind TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  order_index INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS prompts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workspace_id INTEGER NOT NULL,
  role_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  parameters TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS schedules (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workspace_id INTEGER NOT NULL,
  date TEXT NOT NULL,
  title TEXT NOT NULL,
  platform TEXT NOT NULL DEFAULT 'TikTok',
  status TEXT NOT NULL DEFAULT 'scheduled',
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workspace_id INTEGER NOT NULL,
  brief TEXT NOT NULL,
  platform TEXT NOT NULL,
  tone TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'complete',
  output TEXT NOT NULL,
  created_at TEXT NOT NULL
);
`);

export const db = drizzle(sqlite);

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const candidate = scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  return candidate.length === expected.length && timingSafeEqual(candidate, expected);
}

const now = () => new Date().toISOString();

const ROLE_TEMPLATE = [
  {
    kind: "director",
    name: "Creative Director",
    description: "Defines the character, locks the visual identity and holds the narrative tone across every deliverable.",
  },
  {
    kind: "script",
    name: "Prompt Engineer",
    description: "Turns the vision into three short-form scripts and the technical prompts that generate them.",
  },
  {
    kind: "editor",
    name: "Editor",
    description: "Cuts for pacing, writes captions, removes generation artifacts and packages for each platform.",
  },
  {
    kind: "strategist",
    name: "Social Strategist",
    description: "Owns hashtags, captions, posting cadence and the engagement loop around each drop.",
  },
  {
    kind: "qa",
    name: "QA Agent",
    description: "Checks originality, policy compliance and continuity, then signs off for export.",
  },
];

const PROMPT_TEMPLATE: Record<string, { title: string; content: string; parameters: string }> = {
  director: {
    title: "Character bible — vision lock",
    content:
      "You are the Creative Director of a fictional short-form studio.\n\nFrom the brief, produce:\n1. A one-paragraph character bio (name, age impression, occupation, wound, want).\n2. A logline under 30 words.\n3. Visual identity: 4 colours with names, wardrobe, camera language, recurring set.\n4. Tone rules: 4 rules, each written as an instruction a writer can follow.\n5. A four-week arc with a turn in week three.\n\nConstraint: the character must be clearly fictional and must not reference a real person. No catchphrases in the first five videos.",
    parameters: '{"temperature":0.8,"output":"structured","maxWords":450}',
  },
  script: {
    title: "Script generation — three hooks",
    content:
      "You are the Prompt Engineer. Given the character bible, write three scripts of 45–60 seconds.\n\nFor each: an opening line under 12 words that survives with sound off, a six-beat structure (hook, stakes, escalation, turn, payoff, CTA), on-screen captions, and b-roll notes.\n\nThen write one vertical video generation prompt per script containing subject, wardrobe, set, palette, camera and action. No on-screen text in the generation prompt.",
    parameters: '{"temperature":0.9,"count":3,"duration":"58s"}',
  },
  editor: {
    title: "Format pass — platform cutdowns",
    content:
      "You are the Editor. Take each script and produce:\n- a timed beat sheet with caption text per beat\n- a caption sequence with 42-character line limits\n- two alternate hooks per script\n- three cut notes that remove AI artifacts (hands, text, reflections)\n- a five-point delivery checklist\n\nOptimise for the target platform's safe zones and first-frame legibility.",
    parameters: '{"lineLimit":42,"captions":true,"safeZones":true}',
  },
  strategist: {
    title: "Distribution plan — 3 posts per week",
    content:
      "You are the Social Strategist. Build a launch plan:\n- 10 hashtags mixing niche, platform and broad reach\n- 3 captions written to invite a specific comment\n- a three-week calendar with day, time and format\n- three engagement loops the creator can run in under ten minutes a day\n- two thumbnail concepts with overlay text under 5 words.",
    parameters: '{"cadence":3,"weeks":3,"platforms":["TikTok","Reels","Shorts"]}',
  },
  qa: {
    title: "QA gate — originality and compliance",
    content:
      "You are the QA Agent. Score originality, character consistency and platform compliance out of 100.\n\nList each check as pass or watch with a one-line note. Flag: real-person likeness, unverified claims, missing fictional-persona disclosure, audio licensing, and any premise that repeats an existing trend beat for beat. End with an approve / revise verdict.",
    parameters: '{"thresholds":{"originality":80,"compliance":95}}',
  },
};

export interface IStorage {
  getUserByEmail(email: string): User | undefined;
  createUser(user: { email: string; name: string; passwordHash: string }): User;
  listWorkspaces(userId: number): Workspace[];
  getWorkspace(id: number): Workspace | undefined;
  createWorkspace(userId: number, name: string, brief: string): Workspace;
  updateWorkspace(
    id: number,
    data: { name?: string; brief?: string; modelProvider?: string | null; modelName?: string | null },
  ): Workspace | undefined;
  deleteWorkspace(id: number): void;
  listRoles(workspaceId: number): Role[];
  getRole(id: number): Role | undefined;
  createRole(workspaceId: number, data: { name: string; kind?: string; description?: string }): Role;
  updateRole(id: number, data: { name?: string; description?: string; orderIndex?: number }): Role | undefined;
  deleteRole(id: number): void;
  listPrompts(workspaceId: number, roleId?: number): Prompt[];
  getPrompt(id: number): Prompt | undefined;
  createPrompt(workspaceId: number, data: { roleId: number; title: string; content: string; parameters?: string }): Prompt;
  updatePrompt(id: number, data: { title?: string; content?: string; parameters?: string; bumpVersion?: boolean }): Prompt | undefined;
  deletePrompt(id: number): void;
  listSchedules(workspaceId: number): Schedule[];
  getSchedule(id: number): Schedule | undefined;
  createSchedule(workspaceId: number, data: { date: string; title: string; platform?: string; status?: string; notes?: string }): Schedule;
  updateSchedule(id: number, data: { date?: string; title?: string; platform?: string; status?: string; notes?: string }): Schedule | undefined;
  deleteSchedule(id: number): void;
  listRuns(workspaceId: number): Run[];
  getRun(id: number): Run | undefined;
  createRun(workspaceId: number, data: { brief: string; platform: string; tone: string; output?: string }): Run;
  deleteRun(id: number): void;
}

export class DatabaseStorage implements IStorage {
  getUserByEmail(email: string): User | undefined {
    return db.select().from(users).where(eq(users.email, email.toLowerCase())).get();
  }

  createUser(user: { email: string; name: string; passwordHash: string }): User {
    return db.insert(users).values({ ...user, createdAt: now() }).returning().get();
  }

  listWorkspaces(userId: number): Workspace[] {
    return db.select().from(workspaces).where(eq(workspaces.userId, userId)).all();
  }

  getWorkspace(id: number): Workspace | undefined {
    return db.select().from(workspaces).where(eq(workspaces.id, id)).get();
  }

  createWorkspace(userId: number, name: string, brief: string): Workspace {
    return db.insert(workspaces).values({ userId, name, brief, createdAt: now() }).returning().get();
  }

  updateWorkspace(
    id: number,
    data: { name?: string; brief?: string; modelProvider?: string | null; modelName?: string | null },
  ): Workspace | undefined {
    const patch: Record<string, unknown> = {};
    if (data.name !== undefined) patch.name = data.name;
    if (data.brief !== undefined) patch.brief = data.brief;
    if (data.modelProvider !== undefined) patch.modelProvider = data.modelProvider;
    if (data.modelName !== undefined) patch.modelName = data.modelName;
    if (!Object.keys(patch).length) return this.getWorkspace(id);
    return db.update(workspaces).set(patch).where(eq(workspaces.id, id)).returning().get();
  }

  deleteWorkspace(id: number): void {
    db.delete(runs).where(eq(runs.workspaceId, id)).run();
    db.delete(schedules).where(eq(schedules.workspaceId, id)).run();
    db.delete(prompts).where(eq(prompts.workspaceId, id)).run();
    db.delete(roles).where(eq(roles.workspaceId, id)).run();
    db.delete(workspaces).where(eq(workspaces.id, id)).run();
  }

  getRole(id: number): Role | undefined {
    return db.select().from(roles).where(eq(roles.id, id)).get();
  }

  listRoles(workspaceId: number): Role[] {
    return db.select().from(roles).where(eq(roles.workspaceId, workspaceId)).orderBy(asc(roles.orderIndex)).all();
  }

  createRole(workspaceId: number, data: { name: string; kind?: string; description?: string }): Role {
    const existing = this.listRoles(workspaceId);
    return db
      .insert(roles)
      .values({
        workspaceId,
        name: data.name,
        kind: data.kind ?? "custom",
        description: data.description ?? "",
        orderIndex: existing.length,
        createdAt: now(),
      })
      .returning()
      .get();
  }

  updateRole(id: number, data: { name?: string; description?: string; orderIndex?: number }): Role | undefined {
    return db.update(roles).set(data).where(eq(roles.id, id)).returning().get();
  }

  deleteRole(id: number): void {
    db.delete(prompts).where(eq(prompts.roleId, id)).run();
    db.delete(roles).where(eq(roles.id, id)).run();
  }

  getPrompt(id: number): Prompt | undefined {
    return db.select().from(prompts).where(eq(prompts.id, id)).get();
  }

  listPrompts(workspaceId: number, roleId?: number): Prompt[] {
    const where = roleId
      ? and(eq(prompts.workspaceId, workspaceId), eq(prompts.roleId, roleId))
      : eq(prompts.workspaceId, workspaceId);
    return db.select().from(prompts).where(where).all();
  }

  createPrompt(workspaceId: number, data: { roleId: number; title: string; content: string; parameters?: string }): Prompt {
    const existing = db
      .select()
      .from(prompts)
      .where(and(eq(prompts.roleId, data.roleId), eq(prompts.title, data.title)))
      .all();
    const version = existing.reduce((max, p) => Math.max(max, p.version), 0) + 1;
    return db
      .insert(prompts)
      .values({
        workspaceId,
        roleId: data.roleId,
        title: data.title,
        content: data.content,
        parameters: data.parameters ?? "{}",
        version,
        createdAt: now(),
      })
      .returning()
      .get();
  }

  updatePrompt(id: number, data: { title?: string; content?: string; parameters?: string; bumpVersion?: boolean }): Prompt | undefined {
    const row = db.select().from(prompts).where(eq(prompts.id, id)).get();
    if (!row) return undefined;
    const next = { ...row, ...data, version: data.bumpVersion ? row.version + 1 : row.version };
    if (data.bumpVersion) {
      // Publishing writes a new row and leaves the previous version untouched, so
      // older instructions stay readable in the version list.
      return db
        .insert(prompts)
        .values({
          workspaceId: row.workspaceId,
          roleId: row.roleId,
          title: next.title,
          content: next.content,
          parameters: next.parameters,
          version: next.version,
          createdAt: now(),
        })
        .returning()
        .get();
    }
    return db
      .update(prompts)
      .set({ title: next.title, content: next.content, parameters: next.parameters })
      .where(eq(prompts.id, id))
      .returning()
      .get();
  }

  deletePrompt(id: number): void {
    db.delete(prompts).where(eq(prompts.id, id)).run();
  }

  getSchedule(id: number): Schedule | undefined {
    return db.select().from(schedules).where(eq(schedules.id, id)).get();
  }

  listSchedules(workspaceId: number): Schedule[] {
    return db.select().from(schedules).where(eq(schedules.workspaceId, workspaceId)).orderBy(asc(schedules.date)).all();
  }

  createSchedule(workspaceId: number, data: { date: string; title: string; platform?: string; status?: string; notes?: string }): Schedule {
    return db
      .insert(schedules)
      .values({
        workspaceId,
        date: data.date,
        title: data.title,
        platform: data.platform ?? "TikTok",
        status: data.status ?? "scheduled",
        notes: data.notes ?? "",
        createdAt: now(),
      })
      .returning()
      .get();
  }

  updateSchedule(id: number, data: { date?: string; title?: string; platform?: string; status?: string; notes?: string }): Schedule | undefined {
    return db.update(schedules).set(data).where(eq(schedules.id, id)).returning().get();
  }

  deleteSchedule(id: number): void {
    db.delete(schedules).where(eq(schedules.id, id)).run();
  }

  listRuns(workspaceId: number): Run[] {
    return db.select().from(runs).where(eq(runs.workspaceId, workspaceId)).all().reverse();
  }

  getRun(id: number): Run | undefined {
    return db.select().from(runs).where(eq(runs.id, id)).get();
  }

  createRun(workspaceId: number, data: { brief: string; platform: string; tone: string; output?: string }): Run {
    const pkg = data.output ?? JSON.stringify(generatePackage(data));
    return db
      .insert(runs)
      .values({
        workspaceId,
        brief: data.brief,
        platform: data.platform,
        tone: data.tone,
        status: "complete",
        output: pkg,
        createdAt: now(),
      })
      .returning()
      .get();
  }

  deleteRun(id: number): void {
    db.delete(runs).where(eq(runs.id, id)).run();
  }
}

export const storage = new DatabaseStorage();

export const DEMO_EMAIL = "studio@viralstudio.local";

export function ensureSeed(): { userId: number } {
  let user = storage.getUserByEmail(DEMO_EMAIL);
  if (!user) {
    user = storage.createUser({
      email: DEMO_EMAIL,
      name: "Alexander Caudle",
      passwordHash: hashPassword("studio-demo"),
    });
    seedWorkspace(user.id);
  }
  return { userId: user.id };
}

function seedWorkspace(userId: number) {
  const brief = "Create a gothic vampire influencer who goes viral on TikTok";
  const ws = storage.createWorkspace(userId, "Lilith Noir — Night Studio", brief);
  ROLE_TEMPLATE.forEach((role, index) => {
    const created = storage.createRole(ws.id, role);
    storage.updateRole(created.id, { orderIndex: index });
    const prompt = PROMPT_TEMPLATE[role.kind];
    storage.createPrompt(ws.id, { roleId: created.id, ...prompt });
  });
  storage.createRun(ws.id, { brief, platform: "TikTok", tone: "Witty, self-aware, slightly sarcastic" });
  const base = new Date();
  const drops: { offset: number; title: string; status: string; platform: string; time: string }[] = [
    { offset: 1, title: "POV: your vampire roommate won't stop filming at 3AM", status: "scheduled", platform: "TikTok", time: "23:30" },
    { offset: 3, title: "Rating gothic fashion fails (I invented most of them)", status: "scheduled", platform: "Reels", time: "12:15" },
    { offset: 6, title: "Why I deleted my Instagram in 1987", status: "draft", platform: "YouTube Shorts", time: "19:45" },
  ];
  drops.forEach((d) => {
    const date = new Date(base);
    date.setDate(date.getDate() + d.offset);
    storage.createSchedule(ws.id, {
      date: date.toISOString().slice(0, 10),
      title: d.title,
      platform: d.platform,
      status: d.status,
      notes: `Prime slot ${d.time}`,
    });
  });
  const second = storage.createWorkspace(userId, "Basement Strength — Comeback Arc", "An ex-powerlifter rebuilding after knee surgery, documenting the slow version");
  ROLE_TEMPLATE.forEach((role, index) => {
    const created = storage.createRole(second.id, role);
    storage.updateRole(created.id, { orderIndex: index });
    const prompt = PROMPT_TEMPLATE[role.kind];
    storage.createPrompt(second.id, { roleId: created.id, ...prompt });
  });
}
