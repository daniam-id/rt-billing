# Logging audit and redaction (R1.7)

Scope: every `console.*` and morgan call in `apps/api-server/src`, reviewed after R1.2, R1.4, R1.5, R1.6, and R1.8. The API writes logs to stdout/stderr only. There is no file logger, log database, or new log store in R1; container/runtime log collection and retention are the deployment's responsibility.

## What is logged

| Location | Trigger | Logged | Redaction / notes |
|---|---|---|---|
| `src/app.ts` morgan access log | Every request when `NODE_ENV` is `production` or `development`; disabled in `test` | Production: remote address, remote user, timestamp, method, URL, HTTP version, status, response length, referrer, user agent, `requestId=<uuid>`. Development: method, URL, status, response time, response length, `requestId=<uuid>` | morgan 1.12.1 escapes control characters, quotes, and line separators in token values. Headers (`Authorization`, `Cookie`), request bodies, and response bodies are never logged. The URL is logged; the API accepts no credentials in query strings. |
| `src/app.ts` `[readiness]` | `/health` database check fails | `name`, `code`, `requestId` | No error message, connection string, or database path. Response is a generic 503. |
| `src/config/env.ts` startup validation | Invalid environment at process start | Field names and validation messages from Zod `flatten().fieldErrors` | Custom messages do not echo secret values. The `.env.example` placeholder rejection does not print the rejected secret. Only non-secret enum values (for example `REGISTRATION_OPEN`) can appear in Zod's default enum message. |
| `src/index.ts` startup | Server listening | Listening port, `NODE_ENV` | No secret values or connection strings. |
| `src/index.ts` `[startup] failed` | Startup step fails (for example WAL verification) | `name`, `code` | No message, SQL, connection string, or database path. Process exits with code 1. |
| `src/lib/mailer.ts` `[mail] disabled` | Production starts without `SMTP_URL` | Fixed one-line warning | No env values. Logged once at startup. |
| `src/lib/mailer.ts` mail preview | `NODE_ENV=development` or `test` without `SMTP_URL` | Recipient, subject, and mail text (includes link/token) | Non-production fixture exception for local onboarding and the onboarding e2e suite (which runs the API with `NODE_ENV=test` and reads the preview from the API log). Never logged in `production` (transport rejects with `MAIL_DISABLED`). |
| `src/lib/mailer.ts` `[mail] failed` | SMTP send throws or rejects, or production no-mail transport rejects | `name`, `code?`, `purpose?`, `userId?` | No recipient, subject, body, token, RT name, or raw error message. `userId` is an internal opaque id. |
| `src/services/account.service.ts` `[mail] suppressed` | Recipient over the per-recipient mail throttle | `purpose`, `reason: 'recipient-limit'` | No recipient, subject, token, or RT name. |
| `src/middleware/errorHandler.ts` `[request-rejected]` | Malformed JSON, oversized body, unsupported encoding/charset, aborted request | `name`, `code` (body-parser type or `HTTP_<status>`), `status`, `requestId` | No error message or request body. |
| `src/middleware/errorHandler.ts` `[database-contention]` | Prisma `P1008`, `P2028`, `P2034`, or `P2010` with a SQLite BUSY/LOCKED result code (primary `5` or `6`, including extended codes) | `name`, `code`, `requestId` | No Prisma meta, SQL, parameters, or message. |
| `src/middleware/errorHandler.ts` `[database-unavailable]` | Prisma unavailable codes (`P1000`, `P1001`, `P1002`, `P1003`, `P1011`, `P1017`, `P2021`, `P2022`, `P2024`) or initialization error | `name`, `code` (or `INITIALIZATION`), `requestId` | No message, SQL, parameters, or connection string. |
| `src/middleware/errorHandler.ts` `[unhandled]` | Other Prisma known/unknown/validation/rust-panic errors, or any other unexpected error | `name`, `code?`, `requestId` | Raw error messages and stack traces are not logged because they can contain request-derived data or parameters. Response is a generic 500. |

## What is never logged

- Passwords, password hashes, password-link and email-change tokens, and JWT tokens.
- `Authorization` and `Cookie` headers, request bodies, response bodies, and raw Prisma parameters/SQL.
- Resident PII (names, phone numbers, addresses, emails) in error, mail, readiness, startup, and access logs. The only exception is the non-production console mail preview described above.
- Environment secret values (`JWT_SECRET`, `SMTP_URL`, `DATABASE_URL` contents).

## Correlation

- A UUID `requestId` is created for every request and returned as the `X-Request-Id` response header.
- The access log ends with `requestId=<uuid>`, and every error, readiness, contention, and unavailability log carries the same `requestId` field, so an access-log line can be matched to server logs.
- 4xx responses from `HttpError` and Zod validation are returned with the error envelope and are not logged with request content; 429 limiter responses are not logged.

## Fixed in R1.7

- Removed the raw `Error.message` from the generic `[unhandled]` 500 log (it now carries only `name`, optional `code`, and `requestId`), so an unexpected error cannot copy request-derived data into logs.
- Added `requestId` to the morgan access log format (production and development), keeping morgan 1.12.1 escaping.
- Confirmed by audit that no other log call includes tokens, PII, bodies, or raw Prisma errors.

## Tests

- `apps/api-server/tests/logging.test.ts`: mail failure redaction, production access-log escaping and `requestId`, and an end-to-end capture over login failure, forgot-password, register, invalid set-password, household creation with PII, mail failure, mail suppression, and 400/500/503 error-handler paths asserting none of the sensitive values appear and error logs carry `requestId` with name/code.
- `apps/api-server/tests/mail-mode.test.ts`: production no-mail mode, non-production console preview in `test` and `development`, test-mode registration preview for the onboarding e2e, and startup warning/secret redaction.
- `apps/api-server/tests/error-mapping.test.ts`: sanitized error logs per error class.
