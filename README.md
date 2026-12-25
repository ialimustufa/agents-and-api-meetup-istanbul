![Agents & APIs Istanbul Developer Meetup, with a ferry crossing the Bosphorus at sunset](./assets/banner.jpg)

# How to Gaslight Your Coding Agent With a Valid OpenAPI Spec

**[Ali Mustufa Shaikh](https://alimustufa.com/)** · [View the slides (PDF, 20 pages)](./How-to-Gaslight-Your-Coding-Agent-Agents-APIs-Istanbul.pdf)

A passenger taps their Istanbulkart for the ferry from Kadıköy to Karaköy. Their balance is too low. The gate stays closed, but the API returns `200 OK`.

The [OpenAPI spec](./openapi/vapur.yaml) passes validation, yet it says a low balance returns `402 Payment Required`. The [agent instructions](./AGENTS.md) say any `2xx` means the passenger boarded. A coding agent following both can tell the passenger “Welcome aboard” even when the response says `"boarded": false`.

## The live demo

**Three of five checks failed** on the first Postman run. Even a successful tap failed the fare check. The API returned `201 Created` and a receipt with `amount_minor`, but the test still looked for `fare_kurus`.

Postman Agent Mode updated the [v2 spec](https://github.com/ialimustufa/agents-and-api-meetup-istanbul/blob/demo-reconciled/openapi/vapur.yaml) and the collection. **All 33 checks passed** on the expanded run, including two that matter to riders. A retry didn’t charge the card twice, and a low balance kept the gate closed.

![Postman Agent Mode updates the ferry tests and spec, then the Context Graph shows which service uses the fare](./assets/demo/live-demo.gif)

The last frame shows why the field name matters beyond the ferry. The [transfer service](./aktarma-service/server.mjs#L52-L66) uses `amount_minor` to calculate a 30% discount. Without it, the quote fails with `502 UPSTREAM_CONTRACT_DRIFT`.

[View the demo at your own pace in the PDF](./How-to-Gaslight-Your-Coding-Agent-Agents-APIs-Istanbul.pdf). Agent Mode is on pages 10–13 and the Context Graph is on page 16.

## How the API contract changed

| Branch | What it shows |
| --- | --- |
| [`main`](https://github.com/ialimustufa/agents-and-api-meetup-istanbul/tree/main) | The ferry API changed while the spec and agent instructions stayed at v1. The mismatch is intentional. |
| [`demo-reconciled`](https://github.com/ialimustufa/agents-and-api-meetup-istanbul/tree/demo-reconciled) | The v2 spec and client agree with the turnstile on pier codes, fare amounts, and boarding outcomes. |
| [`demo-pr-friday-drift`](https://github.com/ialimustufa/agents-and-api-meetup-istanbul/compare/demo-reconciled...demo-pr-friday-drift) | A later change renames `departure_in_min` to `eta_minutes` in the API while the spec still uses the old name. |
