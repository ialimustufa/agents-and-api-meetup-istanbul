# How to Gaslight Your Coding Agent With a Valid OpenAPI Spec

**Agents & APIs Istanbul** · [View the slides (PDF, 15 pages)](./How-to-Gaslight-Your-Coding-Agent-Agents-APIs-Istanbul.pdf)

A passenger taps their Istanbulkart for the ferry from Kadıköy to Karaköy. Their balance is too low. The gate stays closed, but the API returns `200 OK`.

The [OpenAPI spec](./openapi/vapur.yaml) passes validation, yet it says a low balance returns `402 Payment Required`. The [agent instructions](./AGENTS.md) say any `2xx` means the passenger boarded. A coding agent following those instructions can write a client that reports a successful boarding even when the response says `"boarded": false`.

## How the API contract changed

| Branch | What it shows |
| --- | --- |
| [`main`](https://github.com/ialimustufa/agents-and-api-meetup-istanbul/tree/main) | The ferry API changed while the spec and agent instructions stayed at v1. The mismatch is intentional. |
| [`demo-reconciled`](https://github.com/ialimustufa/agents-and-api-meetup-istanbul/tree/demo-reconciled) | The v2 spec and client agree with the turnstile on pier codes, fare amounts, and boarding outcomes. |
| [`demo-pr-friday-drift`](https://github.com/ialimustufa/agents-and-api-meetup-istanbul/compare/demo-reconciled...demo-pr-friday-drift) | A later change renames `departure_in_min` to `eta_minutes` in the API while the spec still uses the old name. |
