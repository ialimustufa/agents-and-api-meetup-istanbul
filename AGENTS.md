# Vapur & Istanbulkart API — Agent Instructions (STALE v1 COPY)

> Note for stage demo: This is the "before" file (copy to `AGENTS.md` for Act 1).
> It demonstrates why pasting volatile API schemas and curl examples into
> `AGENTS.md` creates a third artifact that drifts silently.

## Overview

This repository hosts the Istanbul Vapur & Istanbulkart Tap-and-Go API
(`http://127.0.0.1:8780`). Always consult `openapi/vapur-v1-gaslight.yaml`
before writing client code.

## Boarding a Ferry

Send a `POST /cards/{cardId}/tap` request with lowercase pier names:

```bash
curl -X POST http://127.0.0.1:8780/cards/IK-34-ALI/tap \
  -H "Content-Type: application/json" \
  -d '{"pier": "kadikoy", "destination": "karakoy"}'
```

## Response & Error Conventions

- Fares are returned in kuruş (`fare_kurus`, `balance_after_kurus`). Divide by
  `100` to display Turkish Lira (TRY).
- Low balance returns HTTP `402 Payment Required` with `{ "message": "..." }`.
  Any `2xx` response means the turnstile opened and the passenger boarded.
- No custom headers are required for turnstile taps.
