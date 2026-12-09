# Handoff — Viral AI Studio

A multi-agent short-form content studio. One brief in, a full package out: character bible, three vertical-video scripts, editor cuts, posting calendar, hashtags and a QA sign-off.

Repo: `github.com/thisless/viral-ai-studio` (private, branch `master`).

---

## 1. Where the project stands

Working and demoed:

- Five-stage pipeline in fixed SOP order — Creative Director → Prompt Engineer → Editor → Social Strategist → QA — each stage feeding structured input to the next.
- Workspace CRUD, agent CRUD with reordering, prompt library with version history (publish creates a new version, old ones stay visible), calendar drops, JSON/CSV export.
- Auth: register, login, logout, scrypt password hashing, bearer tokens. The public demo auto-enters a seeded account via `POST /api/auth/demo`; real sign-up still works.
- Two engines: a deterministic local generator (no network, reproducible) and a live-model layer with adapters for OpenAI, Anthropic, OpenRouter, Groq and Google AI.
- Per-workspace model choice, stored in the database (`model_provider`, `model_name`). Keys are *not* stored — they live in the server's session memory, so one browser's key can't be spent by another visitor.

Deliberately unfinished:

- No live-model key is configured, so every generated package so far came from the local engine.
- QA is deterministic heuristics, not a model review pass.
- Tokens are an in-memory `Map`, so every restart signs everyone out.

## 2. Getting it into Google AI Studio

AI Studio's Build mode imports a GitHub repo and syncs both directions ([Build docs](https://ai.google.dev/gemini-api/docs/aistudio-build-mode)).

1. Grant the AI Studio GitHub App access to `thisless/viral-ai-studio` (repo is private): on GitHub, Settings → Applications → Google AI Studio → Configure → Repository access.
2. Open [aistudio.google.com/apps](https://aistudio.google.com/apps), start Build mode, and use **Add files (+) → Import from GitHub**.
3. Pick `viral-ai-studio`, branch `master`. The preview container installs from `package.json` and starts the app automatically.
4. Confirm the preview reaches `GET /api/health` → `{"ok":true}` before changing anything.

Local runs, if you prefer to work outside AI Studio:

```bash
npm install
npm run dev     # Express + Vite middleware on PORT (default 5000)
npm run build   # type-check-free build of client + server into dist/
npm run check   # tsc --noEmit
```

## 3. Turning on Gemini

Gemini support already exists in `server/model.ts`; it only needs a key.

```bash
MODEL_PROVIDER=google
MODEL_API_KEY=<your Google AI Studio key>   # GEMINI_API_KEY also works
MODEL_NAME=gemini-2.5-flash                 # optional, this is the default
```

Leave `MODEL_BASE_URL` unset so it uses `https://generativelanguage.googleapis.com/v1beta`. In AI Studio's preview, set these as environment values/secrets rather than committing them.

The Google branch sends `systemInstruction`, the brief, and `generationConfig.responseSchema` built from `schemaFor()` in `server/model.ts`, then validates the reply in `normalizeCore()` and hands it to `assemblePackage()` in `server/generator.ts`.

Watch out for these two things when editing the schema:

- Gemini accepts only a subset of JSON Schema. `stripUnsupported()` removes `minItems`, `maxItems`, `minLength`, `maxLength`, `minimum`, `maximum` and `$comment`; keep that filter in place when adding fields.
- `normalizeCore()` throws on missing character name, fewer than three palette entries, fewer than three tone or consistency rules, or any script with under four beats. The run falls back to the local engine with a warning rather than storing junk. If a model keeps failing validation, log the raw reply in that catch — that is the fastest way to see whether the prompt or the schema is at fault.

Alternatively, skip env vars entirely: Settings → Your keys → Google AI → paste key → Connect. The key is verified against `GET /models` before it is accepted and is held only in server memory.

## 4. Code map

```
server/
  model.ts      live-model layer: provider config resolution, adapters, schema,
                response validation, key verification
  generator.ts  local engine: theme detection, lexicon, package assembly
                (assemblePackage is shared by both engines)
  routes.ts     all API routes, auth, token store, CSV/JSON export
  storage.ts    Drizzle + better-sqlite3, raw DDL, seed data, scrypt hashing
  index.ts      Express app, request logging, Vite in dev / static in prod
shared/
  schema.ts     Drizzle tables: users, workspaces, roles, prompts, schedules, runs
client/src/
  pages/        studio (composer + package list), run (package viewer),
                agents, prompts, calendar, settings, auth
  lib/api.ts    fetch wrapper, react-query hooks, in-memory token
  lib/workspace.tsx   current-workspace context
```

Useful endpoints:

| Method | Path | Notes |
| --- | --- | --- |
| POST | `/api/auth/register`, `/api/auth/login`, `/api/auth/demo` | demo seeds a session into the shared studio |
| GET | `/api/workspaces`, `/api/workspaces/:id/roles`, `/roles/:id/prompts` | |
| PUT | `/api/workspaces/:id/engine` | `{provider, model}`; `null` provider = follow server default |
| GET | `/api/engine?workspaceId=` | resolved mode, provider, model, connected keys |
| POST | `/api/engine/key`, `DELETE /api/engine/key?provider=` | session-scoped keys |
| POST | `/api/workspaces/:id/runs` | runs the pipeline, returns `{...run, engine}` |
| GET | `/api/workspaces/:id/export?format=json\|csv&runId=` | download |

Data lives in `data.db` (gitignored, regenerated with seed data on first boot). Two workspaces exist in the seed: Lilith Noir (gothic) and Basement Strength (fitness comeback).

## 5. Suggested next steps

Highest value first:

1. **Store keys per workspace, encrypted** — replace session-only keys with an encrypted column so a studio keeps its provider across restarts. Do not return the key to the client; keep the `…last4` hint pattern.
2. **Give QA a real model pass** — `qa` in `assemblePackage()` is currently heuristics. Add a second model call that reviews the package against the character bible and returns findings, keeping the current shape.
3. **Stream run progress** — a run takes seconds now but will take tens of seconds with a live model. Server-sent events per agent stage would let the UI show the handoff chain advancing.
4. **Persist tokens** — replace the in-memory `Map` with signed JWTs (`jsonwebtoken` is already a dependency) so restarts don't log everyone out.
5. **Harden the demo path** — `POST /api/auth/demo` is open by design. Gate it behind a flag for any non-demo deployment, and add rate limiting on auth and run creation.
6. **Cover the model layer with tests** — `normalizeCore()`, `selectHooks()` and `stripUnsupported()` are pure and easy to test with fixtures. A bad schema change currently fails silently into the local engine.
7. **Move to Postgres for Cloud Run** — SQLite on an ephemeral container loses data on redeploy. The Drizzle schema ports cleanly.
8. **Editing loop** — right now a package is generated once. Letting a user edit a script beat and re-running only the editor and strategist stages would match how the studio is pitched.

## 6. Conventions worth keeping

- Package JSON shape is a contract the whole UI depends on; extend `ContentPackage` rather than reshaping it.
- Every model failure must degrade to the local engine. Never surface a provider error as a failed run.
- The engine badge (`engine`, `modelName`) is set at generation time and travels with the run, so stored packages stay honest about how they were made.
- Prompts and templates avoid emoji and hashtags inside script bodies; hashtags belong to the Social Strategist stage.
- Character content must stay fictional — the system prompt enforces this for a reason.

## 7. Smoke test after import

```
POST /api/auth/demo → token
POST /api/workspaces/1/runs {brief, platform, tone} → engine field present
GET  /api/workspaces/1/export?format=csv → downloads with headers
PUT  /api/workspaces/1/engine {provider:"google"} → GET /api/engine shows provider google
```

Then in the UI: Studio → run a package → confirm the five stage tabs populate; Agents → reorder one; Prompts → publish a new version and confirm the old one is still listed; Calendar → add a drop.
