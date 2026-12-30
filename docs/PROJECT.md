# Paylink API — project log

Living document for the payment-gateway backend. Update this file when a decision, dependency, endpoint, or environment change is made, so later questions can be answered from one place.

## Product

Paylink API is a **backend-only** payment gateway. The Nest application lives in this directory (`~/Paylink-api/backend`). There is no separate `my-api/` folder.

Business rules (merchants, payment methods, webhooks, settlement, currencies, and providers) are **not specified yet**. Do not treat the default Nest hello-world route as a payment API.

## What was installed

| Item | Value |
| --- | --- |
| Date | 2026-12-30 |
| Host path | `/home/victorjackson/Paylink-api/backend` |
| npm package name | `my-api` |
| App version | `0.0.1` |
| Language | TypeScript, strict flags on |
| Nest CLI | `11.0.14` (global, already on the machine) |
| Node | `v24.12.0` |
| npm | `11.6.2` |
| HTTP adapter | Express (`@nestjs/platform-express`) |
| Listen port | `process.env.PORT`, otherwise `3000` |
| Git init | Skipped (`--skip-git`) |

Framework packages (from `package.json` after install):

- `@nestjs/common` `^11.0.1`
- `@nestjs/core` `^11.0.1`
- `@nestjs/platform-express` `^11.0.1`
- `reflect-metadata` `^0.2.2`
- `rxjs` `^7.8.1`

Dev tooling: Nest CLI 11, TypeScript `^5.7.3`, Jest 30, ESLint 9, Prettier 3, Supertest 7.

## Installation commands

Run these from `~/Paylink-api/backend`. Do **not** run `nest new my-api` by itself: that command creates a new `my-api/` directory. `--directory .` writes the app into the current folder and still names the npm package `my-api`.

```bash
cd ~/Paylink-api/backend

# Nest CLI 11 was already installed globally. If it is missing:
# npm install -g @nestjs/cli

nest new my-api --directory . --skip-git --package-manager npm --strict
```

If the folder is not empty (this one already had `.cursor/` and `.claude/`), the CLI asks whether to continue. Answer `y`.

Check and run:

```bash
node -v
npm -v
nest --version

npm run start:dev    # watch mode, http://localhost:3000
npm run start        # one-shot
npm run build
npm run start:prod   # node dist/main
npm test
npm run test:e2e
npm run lint
```

`npm test` was run after install: 1 suite, 1 test, passed (`GET /` returns `Hello World!`).

## Layout

```text
backend/
  docs/PROJECT.md          this log
  src/main.ts              bootstrap, listens on PORT or 3000
  src/app.module.ts        root module
  src/app.controller.ts    GET /
  src/app.service.ts       returns "Hello World!"
  src/app.controller.spec.ts
  test/app.e2e-spec.ts
  test/jest-e2e.json
  nest-cli.json            sourceRoot: src
  package.json
  tsconfig.json            target ES2023, module nodenext, strict checks
  tsconfig.build.json
  eslint.config.mjs
  .prettierrc
```

Request path today:

1. `main.ts` creates the Nest app from `AppModule`.
2. `AppModule` registers `AppController` and `AppService`.
3. `GET /` calls `AppService.getHello()` and returns the string `Hello World!`.

No database, auth, config module, validation pipe, or payment module exists yet.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run start` | `nest start` |
| `npm run start:dev` | `nest start --watch` |
| `npm run start:debug` | `nest start --debug --watch` |
| `npm run start:prod` | `node dist/main` |
| `npm run build` | `nest build` → `dist/` |
| `npm test` | Jest unit tests under `src/**/*.spec.ts` |
| `npm run test:e2e` | Jest with `test/jest-e2e.json` |
| `npm run lint` | ESLint with `--fix` |
| `npm run format` | Prettier on `src` and `test` |

## Decisions log

| Date | Decision | Why |
| --- | --- | --- |
| 2026-12-30 | Scaffold Nest in `backend/`, package name `my-api` | Stay on the existing path; do not add a nested project folder |
| 2026-12-30 | `--skip-git` | Do not create a git repo as part of scaffolding |
| 2026-12-30 | `--strict` | TypeScript strict checks for a payment codebase |
| 2026-12-30 | npm, not yarn/pnpm | Matches the CLI flag used at install |
| 2026-12-30 | Docs live in `docs/PROJECT.md` | Single place to track the gateway as it is built |

## Open questions

Fill these in before payment features are built:

- Which payment providers (cards, mobile money, bank transfer)?
- Who is the caller: merchants, an internal Paylink app, or both?
- Auth model (API keys, JWT, mTLS)?
- Database and ORM?
- Idempotency, webhooks, and refund rules?
- Currencies, amounts (minor units), and countries?
- Environments beyond local (`PORT` only today)?

## Change log

- **2026-12-30** — Nest 11 app scaffolded in place. Default `GET /` only. This document created.
