# Vapur & Istanbulkart API — Agent Instructions (RECONCILED)

> Note for stage demo: This is the "after" file (post-`postman init`).
> Rule: `AGENTS.md` holds repo norms and pointers—NEVER copy volatile endpoint
> fields, enum values, or error shapes here.

## Source of Truth

- **Live API contracts & codegen:** Query the connected Postman MCP server
  (`postman-code` at `https://mcp.eu.postman.com/code` or `https://mcp.postman.com/code`)
  before generating or modifying any HTTP client for `vapur-api` or `aktarma-service`.
- **Cross-service impact checks:** Before renaming any response field or status
  code, query Postman Context Graph (`postman-context-graph`) to inspect
  downstream consumers (such as `aktarma-service`).
- **Contract referee:** A spec edit is not complete until the Postman collection
  (`vapur-demo.postman_collection.json`) passes against the running local server.

## Available Agent Skills

- `postman/skills/reconcile-vapur-contract/SKILL.md` — Diff backend route code
  against OpenAPI specs and collection assertions, then verify against the live
  local server.

## Local Services

- `vapur-api`: `node vapur-api/server.mjs` (`http://127.0.0.1:8780`)
- `aktarma-service`: `node aktarma-service/server.mjs` (`http://127.0.0.1:8781`)
- Reset fixture state between test runs: `POST http://127.0.0.1:8780/demo/reset`
