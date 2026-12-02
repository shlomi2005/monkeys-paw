# Paw edge — Tasks

Agents run no `apps/api` test in the repository. The reviewer runs them in a clean copy that has no `.env`. Do not
read `apps/api/.env`.

- [x] 1. `wrangler` as a devDependency of `apps/api` at an exact version at least two weeks old, in the lockfile;
  `.wrangler/` and `.dev.vars*` in `.gitignore`. No other new runtime dependency. (Req 11.3, 11.4)
  Done: `wrangler` 4.158.0 is an exact devDependency of `apps/api` and in the lockfile; `workerd: false` under `allowBuilds`; `.wrangler/` and `.dev.vars*` are in `.gitignore`.
- [x] 2. The store seam and the examples loader in `apps/api` (`src/budget/store.ts`, `budget/state.ts`,
  `budget/guarded-client.ts`, `app.ts`, `routes/examples.ts`), with tests: no store is as today, the load rule, a
  leftover reservation counts as spent, an unreadable row is a spent day, the save before the first upstream fetch,
  the examples loader and Node's path unchanged. Agents run no `apps/api` test in the repository. (Req 5, 7)
  Done: store, hook, loader and `error-log-sync.ts` written, with tests in `budget/store.test.ts`, `app.test.ts` and
  `tests/properties.test.ts` (property 4); typecheck passes, the tests are written and not run by the agent.
- [x] 3. The edge modules (`src/edge/headers.ts`, `sql-store.ts`, `config.ts`, `types.ts`, `worker.ts` with
  `PawObject`) and `apps/api/wrangler.json`, with tests: forged headers in both directions, `CF-Worker`, `XX` and
  `T1`, the XFF overwrite and the per-IP limit, no IP in storage, the budget across an object restart, the config file
  checks, and properties 1 to 5. Agents run no `apps/api` test in the repository. (Req 1 to 4, 6, 9, 12)
  Done: `src/edge/` (types, headers, sql-store, config, worker with `PawObject`), `wrangler.json`, the `edge:dev` script and
  `rootDir` set to `.` in tsconfig for the JSON import; tests written, not run by the agent.
- [x] 4. The fetch-count test: chain cut to 3, at most 42 upstream fetches for a grant and 6 for a bind, with a fake
  `fetch`. Agents run no `apps/api` test in the repository. (Req 8)
  Done: the `fetch count on the edge` block in `tests/edge.test.ts` (14 calls and 42 fetches per grant, 6 per bind); written, not run by the agent.
- [x] 5. The MCP `User-Agent: paw-mcp/<version>` in `packages/paw-mcp`, its tests, and the rebuilt bundle in
  `powers/monkeys-paw/server/`. (Req 10.1, 10.3)
  Done: `user-agent: paw-mcp/0.2.0` in `api-client.ts`; test in `tests/adult.test.ts` (once, on grant and bind); paw-mcp tests (316) and typecheck pass; bundle rebuilt.
- [x] 6. README section "Deploy your own (Cloudflare Workers Free)" with the owner checks of task 7, and one line in
  the power README that `PAW_API_URL` may be the edge's https URL. (Req 10.2, 11.1)
  Done: root README section and the apps/api row; one sentence in the power README.
- [x] 7. Owner task, not an agent task: create the Cloudflare account, `wrangler login`, `wrangler secret put
  GEMINI_API_KEY`, `wrangler deploy`, then the deployed checks: (1) a real live wish from the deployed site, repeated
  over a day, and from another country's network if possible; (2) forged country in both directions: from an allowed
  country, send a refused code in `x-paw-country` and `cf-ipcountry`, and GET /api/live still says `live: true`; from a
  refused country (for example over a VPN), send `US` in the same headers, and it stays `live: false`; (3) eleven live
  calls, each with a different forged `x-forwarded-for`: the eleventh is refused, and a second real network is not;
  (4) an idle wait of a few minutes and a redeploy, then GET /api/health still shows the day's spend; (5) one full call
  from the MCP client with `PAW_API_URL` set to the workers.dev URL; and the items of "Not verifiable without a
  deploy" in the requirements.
  Done: deployed on 23 Nov 2026 to Cloudflare Workers Free at https://monkeys-paw.shlomicom.workers.dev. Checked then: one real live wish from the deployed site was granted (3 curses), and a forged country (`x-paw-country` and `cf-ipcountry` set to `DE`) with a forged `x-forwarded-for`, sent from an allowed country, left `/api/live` unchanged. Not recorded yet: (1) repeated over a day or from another network, (2) from a refused country, and checks (3) to (5).
- [x] 8. Tests in `apps/api/tests/edge.test.ts`: `GET /api/live` through the edge entry says `"tier": "paid"` only for `GEMINI_TIER` exactly `paid`; unset, `free`, `PAID` and `paid ` give `"free"`. Agents run no `apps/api` test in the repository. (Req 9.3)
  Done: the describe "the tier on /api/live" in `tests/edge.test.ts`; written and not run by the agent.
