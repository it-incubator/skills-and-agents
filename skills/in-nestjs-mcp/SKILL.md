---
name: in-nestjs-mcp
description: Add an MCP server (Model Context Protocol, Streamable HTTP) to any NestJS app so an AI client (Claude Code etc.) can operate the service through tools. Auth is a single super-admin key from env (`MCP_SUPERADMIN_KEY`, header `x-mcp-superadmin-key`); only the tools the user actually needs are created; every tool is a thin adapter over the SAME use-cases / queries / services the REST API already uses. Use when the user says "add mcp", "create mcp server", "expose via mcp", "mcp tools for this app", "сделай mcp", "добавь mcp", "mcp для приложения", "управлять через mcp", "mcp суперадмин".
---

# Skill: NestJS MCP server (env super-admin)

## Purpose
Give a NestJS service an MCP endpoint (`POST /<globalPrefix>/mcp`) built the same way as the reference implementation in `video-back-samurai-hub` (`src/s13-mcp`): `@rekog/mcp-nest` owns the transport, we add a guard, a tool registry and thin tools.

Differences from the reference on purpose (this skill is the minimal variant):
- **One auth mode**: static super-admin key from env. No CRM/OAuth bearer, no roles, no Casbin. Key unset ⇒ MCP is off (every request → 401).
- **Only necessary tools**: the user states what they need to do via MCP; nothing else is created.
- **No new business logic**: tools call what REST controllers call. If REST has no use-case for the operation, stop and tell the user (don't invent logic inside a tool).

Templates live in `templates/` next to this file (read them with the Read tool; they are generic, adapt names/paths/config style to the target app).

## Steps

### 1. Discover the app (read-only)
Read before writing anything:
- project `CLAUDE.md` / `AGENTS.md` / `ARCHITECTURE.md` / `docs/INDEX.md` — conventions, **files that must not be edited** (e.g. synced-from-upstream files), where docs go, commit rules, e2e rules.
- `package.json` (package manager, `@nestjs/*` versions, scripts, `zod`), `tsconfig*.json` (`module`/`moduleResolution`), `nest-cli.json` (monorepo? which app), Node version (`engines`, Dockerfile) — decides whether `ensure-global-webcrypto.ts` is needed (Node < 19 only).
- entry point (`main.ts`): global prefix, global pipes/filters/interceptors, Swagger setup.
- `AppModule` and the module tree: where config lives (global `ConfigModule`? custom validated config classes?), how env files are organised, which module registers what.
- the REST controllers of the domain the user cares about and **exactly what they call** (CQRS `CommandBus`/`QueryBus` handlers, or services/use-cases) — that is the reuse target.
- the existing admin guard of those controllers — to understand what the MCP key replaces.
- the existing e2e infrastructure (init helper, test env file, DB) — the MCP tests must use it.

### 2. Ask what the user needs (ONE question, then stop guessing)
Ask: **"What do you need to do through MCP?"** (free text; offer a short guess derived from the controllers as an example, e.g. "create questions in several languages, list them to check duplicates"). Also confirm whether **write** tools are wanted and whether **delete** is wanted (default: no delete).

From the answer, produce a tool table and show it for confirmation before coding:

| tool | read/write | mirrors (REST route → use-case/service method) | inputs |
|---|---|---|---|

Rules for the list:
- Minimal. Each tool must trace to something the user said. Prefer one **batch** write tool over N near-duplicate ones when the user will push many items.
- Add at most one read tool per write domain **only if** it is needed to verify/avoid duplicates (say why).
- No delete / destructive tools unless explicitly requested.
- Anything the user asks for that has no REST use-case → report as blocked, don't implement.

If the user already gave the exact need in the prompt, state the derived table and proceed without waiting.

### 3. Install dependencies (local, project-scoped — allowed without asking)
Use the project's package manager:
```
@rekog/mcp-nest@1.9.11   # pinned: the version verified against NestJS 11
@modelcontextprotocol/sdk@^1.30.0
zod@^4            # @rekog needs zod 4; if the project has zod 3, STOP and ask
```
`@rekog/mcp-nest` also lists `@nestjs/jwt`, `@nestjs/passport`, `express`, `reflect-metadata` as peers — check they are present (add if missing, mention in the report). Do not install anything globally.

### 4. Config
- Env var `MCP_SUPERADMIN_KEY` (required to enable MCP). Optionally `MCP_MAX_ROWS` (default 100) if any list tool exists.
- Follow the project's config convention: if there are validated config classes (e.g. `AuthConfig` + `class-validator`), create `McpConfig` the same way with the key **optional** (empty = disabled) and have the guard read it; otherwise use `ConfigService` as in the template.
- Env files: follow the project's own rules (e.g. "`.env.production` is the reference with all variables, secrets empty; other files only override"). Rules of thumb:
  - production / staging / development: variable present, **value empty** — the real key is injected by the deployment secret store. Never write a real key into a committed file.
  - testing: a fixed dummy `MCP_SUPERADMIN_KEY=test-mcp-superadmin-key` so e2e is deterministic.
- Never print, log, or put a real key in docs/commits. Tell the user to generate one themselves, e.g. `! openssl rand -hex 32` (explain the command per the user's global "log commands" rule if it applies).

### 5. Create the module (`<app>/src/mcp/` or the project's module location)
Copy and adapt from `templates/`:
- `define-tool.ts` — `defineTool`, `WRITE_MARKER`, local `McpToolResult` type (do NOT import types from `@modelcontextprotocol/sdk` — node10 resolution can't see its exports map).
- `tool-helpers.ts` — `text`, `errResult`, `mapHttpError`, `cell`, `mdTable`.
- `mcp-superadmin.guard.ts` — header `x-mcp-superadmin-key`, constant-time compare, empty key ⇒ always 401.
- `mcp-auth.module.ts` — `@Global()` module providing/exporting the guard (**required**: `@rekog` resolves `guards` inside its own dynamic module; a plain AppModule provider is invisible there → DI error at boot).
- `mcp.module.ts` — `mcpImports` (`McpAuthModule` + `McpModule.forRoot({... mcpEndpoint: 'mcp', transport: STREAMABLE_HTTP, statelessMode: true, enableJsonResponse: true, guards: [McpSuperadminGuard]})`) and `mcpProviders`. Fill name/instructions.
- `mcp-tool-registrar.ts` — registers specs into `McpRegistryService`, derives annotations (`readOnlyHint = !mutating`, `destructiveHint`, `openWorldHint:false`), wraps handlers so any throw → `isError` result.
- `mcp-tools.service.ts` + `tools/<domain>.tools.ts` — the tools from step 2 (start from `tools/example.tools.ts`).
- `ensure-global-webcrypto.ts` — only if Node < 19, called first in `main.ts`.

Tool rules (non-negotiable):
1. **Thin adapter over the REST use-case.** Inject what the REST controller injects (`QueryBus`/`CommandBus` or the service) and call the same method with the same arguments. No repositories, no ORM, no re-implemented rules. A batch tool = loop over the same single-item call, with per-item result reporting (catch per item — don't use `mapHttpError` inside the loop, it rethrows non-HTTP errors and would abort the batch; don't hide partial failures; don't wrap in one transaction unless the REST path does). All items failed ⇒ `isError`.
2. **Validation parity.** REST's `ValidationPipe` does NOT run for MCP. Mirror the DTO constraints in the zod shape (`z.nativeEnum(RealEnum)` from the real enum — never a copied string list; `min/max/length/int`; required vs optional; array bounds). Prefer failing early with a clear message over a DB error.
3. **Errors**: use-case `HttpException` → `mapHttpError` (same message REST would return); unexpected → the registrar's isError wrapper. Never return a false success (check results that REST maps to status codes).
4. **Write tools**: `mutating: true`, description starts with `WRITE_MARKER`, honest `destructive` flag. **Reads**: Markdown tables, hard row cap (`MCP_MAX_ROWS`, ceiling ~500), tell the model when output is truncated ("shown N of M").
5. **Descriptions are the prompt**: state units, formats (ISO dates), enum values, and what the tool returns (ids to feed into the next call).
6. Do not expose the MCP controller in Swagger; do not add `@UseGuards(AdminAuthGuard)`-style REST guards to it.

### 6. Wire into the app
- `AppModule`: `imports: [..., ...mcpImports]`, `providers: [..., ...mcpProviders]` (new providers are additive; keep the project's required import ordering rules, e.g. "config module first").
- Make the services/buses used by `McpToolsService` resolvable in `AppModule` (import the owning module or ensure it exports them). A missing export shows up as a Nest DI error at boot.
- Check global middleware/interceptors/filters of the app that touch every HTTP request (transaction/RLS interceptors, async-storage middleware, exception filters): the MCP controller is an ordinary HTTP controller, so they run. A 401 from the guard will go through the app's exception filter and may be rendered as the REST error envelope — that is fine (clients key off the HTTP status), just verify it is 401 and not 500.
- Respect "do not edit" files from step 1. If wiring needs one of them, stop and follow the project's own procedure.

### 7. Tests (e2e, using the project's infrastructure)
Adapt `templates/mcp-test-manager.ts` and `templates/mcp.e2e-spec.ts` to the project's e2e helpers and place them where the project keeps e2e specs. Minimum cases:
- no header → 401; wrong key → 401; empty header → 401; `GET /mcp` without key → 401.
- key not configured → everything → 401 (`templates/mcp-disabled.e2e-spec.ts`). **Separate spec file**: a second Nest app in the same jest process usually dies on global singletons (e.g. prom-client "metric already registered") — follow the project's "one app per spec file" habit.
- `initialize` and `tools/list` with the key → 200, expected tool names, annotations (`readOnlyHint:false` on write tools).
- each write tool: success actually persists (verify through the REST path or the DB), and invalid input → `isError`.
- each read tool: returns what was written.
Invalid-input cases must assert BOTH the failure (`isError` or JSON-RPC `error` — zod rejects args before the handler) AND that nothing was written.
Type the supertest bodies explicitly (templates show `resultOf`/`failed`), otherwise strict `no-unsafe-*` lint rules fail the file.

Run only against the **test** database from the project's test env (e.g. docker-compose test DB). Never point e2e or a manual smoke at a shared/remote DB from a dev env file. If the test DB's port is already taken by an unrelated container, do NOT stop or remove that container: start a throwaway DB on a free port (`docker run -d --name <app>-mcp-verify-db -e POSTGRES_USER=test -e POSTGRES_PASSWORD=test -e POSTGRES_DB=<db> -p <freeport>:5432 postgres:16-alpine`) and pass `POSTGRES_URL=...` as a process env var to jest (dotenv does not override already-set variables, so no file edits and nothing to accidentally commit); remove the throwaway container afterwards.

### 8. Verify
- Build the app (project's build script for this app) and the project linter per its rules (e.g. stage + `pnpm fix:staged`); fix findings in the new files only.
- Run the new e2e spec (and the app's existing e2e that touch `AppModule` bootstrap, to prove nothing broke).
- Report honestly if something could not be run.

### 9. Docs + client config
- Write a short runbook in the project's docs location following its docs rules (invoke `/in-docs-write` when `docs/INDEX.md` exists): purpose, URL (`https://<host>/<prefix>/mcp`), auth header, env vars, tool list with parameters, safety notes (key = full write access; rotate on leak; never commit it).
- Do not edit upstream-owned docs/instructions files; put MCP notes in your own doc.
- Client connection example (project-level `.mcp.json`), key via env-var expansion so it never lands in the file:
  ```json
  { "mcpServers": { "<service>": { "type": "http", "url": "https://<host>/<prefix>/mcp",
    "headers": { "x-mcp-superadmin-key": "${<SERVICE>_MCP_KEY}" } } } }
  ```
  The developer exports `<SERVICE>_MCP_KEY` before launching `claude`. Do **not** use `claude mcp add --header ...` (the shell expands the variable first and the secret lands in the config in clear text).

### 10. Report
Short summary: tools created (with the REST use-case each reuses), env vars to set per environment, files added/changed, deps added, what was verified, what was not, and the manual steps left for the user (generate key, set secret in deployment, add `.mcp.json`). **Do not commit** unless the user asks (global rule); never print a key.

## Locked policies
- **Super-admin key only.** No other auth mode; empty key ⇒ endpoint closed. Constant-time comparison; key never logged or echoed.
- **Reuse, don't reimplement.** Tools only call existing REST use-cases/queries/services. Missing use-case ⇒ report, don't invent.
- **Minimal surface.** Only tools the user asked for; no delete unless requested; one confirmation of the tool table before coding.
- **Write safety.** Every mutating tool carries the write marker, correct annotations, and an e2e test that proves persistence.
- **Zod parity with REST validation** — enums from real enums, same bounds.
- **No local-DB shortcuts to remote data.** E2E/smoke only on the test DB.
- **Respect project rules** (do-not-edit files, docs rules, lint-after-change, no commit without command).
- Pinned lib: `@rekog/mcp-nest@1.9.11` (+ `zod@^4`); bump only after verifying against the target NestJS version.

## Trigger phrases
"add mcp", "create mcp server", "mcp for this app", "expose via mcp", "mcp tools", "mcp super admin", "добавь mcp", "сделай mcp", "mcp сервер", "mcp для приложения", "управлять через mcp".
