# Vapur & Istanbulkart Demo Repo (Postman Istanbul Talk)

Companion repository for **How to Gaslight Your Coding Agent With a Valid OpenAPI Spec**.

## Branches

- `main` — Act 1 starting state: backend refactored on Friday while `openapi/vapur.yaml` and `AGENTS.md` stayed at v1. Run `git diff HEAD~1` to inspect the Friday drift.
- `demo-reconciled` — Act 2 reconciled state: v2 OpenAPI spec, slim `AGENTS.md`, `postman/skills/reconcile-vapur-contract/SKILL.md`, and reconciled Codex client.
- `demo-pr-friday-drift` — Simulated Friday PR (`departure_in_min` → `eta_minutes` without a spec update) to open a pull request against `demo-reconciled` for **Postman Agent Mode on Cloud**.

## Quick Start

```bash
node vapur-api/server.mjs       # Terminal 1 (http://127.0.0.1:8780)
node aktarma-service/server.mjs # Terminal 2 (http://127.0.0.1:8781)
node scripts/validate-openapi.mjs openapi/vapur.yaml
node clients/naive-codex-client.mjs
```
