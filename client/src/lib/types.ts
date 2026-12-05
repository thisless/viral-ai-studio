export type Workspace = {
  id: number;
  userId: number;
  name: string;
  brief: string;
  modelProvider?: string | null;
  modelName?: string | null;
  createdAt: string;
};

export type Role = {
  id: number;
  workspaceId: number;
  name: string;
  kind: string;
  description: string;
  orderIndex: number;
  createdAt: string;
};

export type Prompt = {
  id: number;
  workspaceId: number;
  roleId: number;
  title: string;
  content: string;
  version: number;
  parameters: string;
  createdAt: string;
};

export type ScheduleItem = {
  id: number;
  workspaceId: number;
  date: string;
  title: string;
  platform: string;
  status: string;
  notes: string;
  createdAt: string;
};

export type Script = {
  id: string;
  title: string;
  hookVariants: string[];
  duration: number;
  beats: { time: string; label: string; action: string; caption: string; broll: string }[];
  veoPrompt: string;
  audio: string;
  cta: string;
};

export type ContentPackage = {
  theme: string;
  themeLabel: string;
  engine?: "local" | "model";
  modelName?: string;
  platform: string;
  tone: string;
  brief: string;
  director: {
    characterName: string;
    handle: string;
    archetype: string;
    logline: string;
    bio: string;
    audience: string;
    palette: { name: string; hex: string }[];
    wardrobe: string;
    camera: string;
    sets: string;
    toneRules: string[];
    arc: string;
    consistency: string[];
  };
  scripts: Script[];
  editor: {
    scripts: {
      title: string;
      beats: { time: string; caption: string; note: string }[];
      captionSequence: string[];
      hook: string;
      cta: string;
      cutNotes: string[];
    }[];
    checklist: string[];
  };
  strategist: {
    hashtags: string[];
    captions: string[];
    cadence: string;
    slots: { date: string; time: string; title: string; format: string }[];
    hooks: string[];
    thumbnails: { concept: string; overlay: string }[];
    commentBait: string;
  };
  qa: {
    originality: number;
    consistency: number;
    compliance: number;
    findings: { status: "pass" | "watch"; label: string; note: string }[];
    verdict: string;
  };
};

export type Run = {
  id: number;
  workspaceId: number;
  brief: string;
  platform: string;
  tone: string;
  status: string;
  output: string;
  createdAt: string;
};

export function parsePackage(run: Run): ContentPackage {
  return JSON.parse(run.output) as ContentPackage;
}
