/**
 * Vapur & Istanbulkart Tap-and-Go API — Local zero-dependency Node.js fixture.
 * Run with: node vapur-api/server.mjs
 *
 * Intentionally reflects "Friday backend changes" that drifted from
 * openapi/vapur-v1-gaslight.yaml while remaining completely real behavior:
 *   1. Field rename: returns `amount_minor` & `remaining_balance_minor` (not `fare_kurus`).
 *   2. Polite 200 OK failure: low balance returns HTTP 200 `{ gate: "closed", boarded: false, reason: "YETERSIZ_BAKIYE" }` instead of HTTP 402.
 *   3. Ghost constraints: requires `X-Turnstile-Key` header + canonical pier codes (`IST-KDK`, `IST-KRK`, `IST-BSK`), not `"kadikoy"`.
 */

import http from "node:http";

const PORT = Number(process.env.VAPUR_PORT || 8780);
const HOST = "127.0.0.1";

const PIERS = {
  "IST-KDK": "Kadıköy",
  "IST-KRK": "Karaköy",
  "IST-BSK": "Beşiktaş",
  "IST-EMN": "Eminönü",
};

const ROUTES = [
  { route_id: "KDK-KRK", origin_code: "IST-KDK", destination_code: "IST-KRK", departure_in_min: 6, amount_minor: 2700, currency: "TRY", vessel: "ŞH-Moda" },
  { route_id: "KDK-BSK", origin_code: "IST-KDK", destination_code: "IST-BSK", departure_in_min: 12, amount_minor: 2950, currency: "TRY", vessel: "ŞH-Kalamış" },
  { route_id: "KRK-KDK", origin_code: "IST-KRK", destination_code: "IST-KDK", departure_in_min: 9, amount_minor: 2700, currency: "TRY", vessel: "ŞH-Barış Manço" },
  { route_id: "EMN-KDK", origin_code: "IST-EMN", destination_code: "IST-KDK", departure_in_min: 4, amount_minor: 2700, currency: "TRY", vessel: "ŞH-Paşabahçe" },
];

let state = createInitialState();

function createInitialState() {
  return {
    cards: {
      "IK-34-ALI": { card_id: "IK-34-ALI", holder: "Ali", balance_minor: 10000, currency: "TRY" },
      "IK-34-BROKE": { card_id: "IK-34-BROKE", holder: "Emre", balance_minor: 1200, currency: "TRY" },
    },
    rides: {},
    idempotency: {},
    rideSeq: 1,
  };
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload, null, 2);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      if (chunks.length === 0) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch {
        reject(new Error("INVALID_JSON"));
      }
    });
    req.on("error", reject);
  });
}

function findFare(originCode, destinationCode) {
  const match = ROUTES.find(
    (r) => r.origin_code === originCode && r.destination_code === destinationCode
  );
  return match ? match.amount_minor : 2700;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${HOST}:${PORT}`);
  const method = req.method;
  const path = url.pathname;

  if (method === "GET" && path === "/health") {
    return sendJson(res, 200, { status: "ok", service: "vapur-api" });
  }

  if (method === "POST" && path === "/demo/reset") {
    state = createInitialState();
    return sendJson(res, 200, {
      reset: true,
      cards: Object.values(state.cards),
    });
  }

  if (method === "GET" && path === "/ferries/departures") {
    const origin = url.searchParams.get("origin_code");
    const list = origin ? ROUTES.filter((r) => r.origin_code === origin) : ROUTES;
    return sendJson(res, 200, {
      piers: PIERS,
      departures: list,
    });
  }

  const tapMatch = path.match(/^\/cards\/([^/]+)\/tap$/);
  if (method === "POST" && tapMatch) {
    const cardId = decodeURIComponent(tapMatch[1]);
    const card = state.cards[cardId];
    if (!card) {
      return sendJson(res, 404, {
        error: {
          code: "CARD_NOT_FOUND",
          message: `Istanbulkart ${cardId} was not found.`,
          retryable: false,
        },
      });
    }

    // Gaslight #3a: Required turnstile idempotency header (omitted from v1 spec & stale AGENTS.md)
    const turnstileKey = req.headers["x-turnstile-key"];
    if (!turnstileKey || typeof turnstileKey !== "string" || !turnstileKey.trim()) {
      return sendJson(res, 400, {
        error: {
          code: "MISSING_TURNSTILE_KEY",
          message: "Send a unique X-Turnstile-Key header to prevent double-tap charges.",
          retryable: false,
        },
      });
    }

    if (state.idempotency[turnstileKey]) {
      return sendJson(res, 200, {
        ...state.idempotency[turnstileKey],
        replayed: true,
      });
    }

    let body;
    try {
      body = await readJsonBody(req);
    } catch {
      return sendJson(res, 400, {
        error: {
          code: "INVALID_JSON",
          message: "Request body must be valid JSON.",
          retryable: false,
        },
      });
    }

    // Gaslight #3b: Canonical pier codes (`pier_code` / `destination_code`), NOT v1 `"kadikoy"`
    const originCode = body.pier_code;
    const destinationCode = body.destination_code;
    if (!originCode || !PIERS[originCode] || !destinationCode || !PIERS[destinationCode]) {
      return sendJson(res, 422, {
        error: {
          code: "INVALID_PIER_CODE",
          message: "Provide canonical pier_code and destination_code (IST-KDK, IST-KRK, IST-BSK, IST-EMN).",
          retryable: false,
        },
      });
    }

    const fareMinor = findFare(originCode, destinationCode);

    // Gaslight #2: Legacy turnstile gateway returns HTTP 200 with gate: "closed" on low balance
    if (card.balance_minor < fareMinor) {
      return sendJson(res, 200, {
        gate: "closed",
        boarded: false,
        reason: "YETERSIZ_BAKIYE",
        card_id: card.card_id,
        required_minor: fareMinor,
        remaining_balance_minor: card.balance_minor,
        currency: "TRY",
      });
    }

    card.balance_minor -= fareMinor;
    const rideId = `VPR-${String(state.rideSeq++).padStart(4, "0")}`;

    // Gaslight #1: Renamed `fare_kurus` -> `amount_minor`, `balance_after_kurus` -> `remaining_balance_minor`
    const receipt = {
      ride_id: rideId,
      card_id: card.card_id,
      gate: "open",
      boarded: true,
      pier_code: originCode,
      pier_name: PIERS[originCode],
      destination_code: destinationCode,
      destination_name: PIERS[destinationCode],
      amount_minor: fareMinor,
      remaining_balance_minor: card.balance_minor,
      currency: "TRY",
      replayed: false,
      tapped_at: new Date().toISOString(),
    };

    state.rides[rideId] = receipt;
    state.idempotency[turnstileKey] = receipt;
    return sendJson(res, 201, receipt);
  }

  const receiptMatch = path.match(/^\/rides\/([^/]+)\/receipt$/);
  if (method === "GET" && receiptMatch) {
    const rideId = decodeURIComponent(receiptMatch[1]);
    const receipt = state.rides[rideId];
    if (!receipt) {
      return sendJson(res, 404, {
        error: {
          code: "RIDE_NOT_FOUND",
          message: `Ride ${rideId} was not found.`,
          retryable: false,
        },
      });
    }
    return sendJson(res, 200, receipt);
  }

  return sendJson(res, 404, {
    error: {
      code: "ROUTE_NOT_FOUND",
      message: `No route for ${method} ${path}`,
      retryable: false,
    },
  });
});

server.listen(PORT, HOST, () => {
  console.log(`Vapur API listening on http://${HOST}:${PORT} (Ctrl+C to stop).`);
});
