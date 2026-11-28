---
name: reconcile-vapur-contract
description: Diff backend route implementations against OpenAPI specs and Postman collection tests, then verify every contract assertion against the live local server.
---

# Reconcile Vapur API Contract

Use this skill whenever routes in `vapur-api/` or `aktarma-service/` change, or before generating client code against an OpenAPI spec that may have drifted.

## Procedure

1. **Read the live route handlers first** (`vapur-api/server.mjs` and `aktarma-service/server.mjs`). Treat running server behavior—required headers, status codes, JSON keys, and soft-failure payloads—as observed reality.
2. **Diff observed reality against the OpenAPI spec** (`openapi/vapur-v1-gaslight.yaml` → `openapi/vapur-v2-reconciled.yaml`). Explicitly check:
   - Required request headers (for example, `X-Turnstile-Key`) and replay semantics.
   - Request enum formats (for example, `pier_code: IST-KDK` vs. legacy lowercase strings).
   - Exact monetary field names (`amount_minor`, `remaining_balance_minor`, `currency`).
   - Non-error HTTP statuses that carry business denials (for example, HTTP `200` with `boarded: false` and `gate: "closed"`).
   - Structured error envelopes (`{ "error": { "code", "message", "retryable" } }`).
3. **Check downstream blast radius** via Postman Context Graph (`submitContextGraphAsk` / `getContextGraphAsk`) before changing or deprecating fields consumed by other services (`aktarma-service` depends on `amount_minor` and `pier_code`).
4. **Update Postman contract tests** so assertions check business invariants—not just HTTP `200`/`201`—and run the collection against `http://127.0.0.1:8780` and `http://127.0.0.1:8781`.
5. **Never duplicate schemas into `AGENTS.md`.** Keep `AGENTS.md` limited to pointers and workflow rules.
