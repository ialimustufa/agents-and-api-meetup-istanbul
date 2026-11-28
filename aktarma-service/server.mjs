/**
 * Aktarma (Transfer) Discount Service — Second tiny local service for the
 * Postman Context Graph blast-radius demo.
 * Run with: node aktarma-service/server.mjs
 *
 * Calls vapur-api's `GET /rides/{rideId}/receipt` and depends directly on
 * `amount_minor` and `pier_code`. When ingested into Postman Context Graph,
 * asking "What breaks if I rename amount_minor on /rides/{rideId}/receipt?"
 * surfaces this downstream service automatically.
 */

import http from "node:http";

const PORT = Number(process.env.AKTARMA_PORT || 8781);
const HOST = "127.0.0.1";
const VAPUR_BASE_URL = process.env.VAPUR_BASE_URL || "http://127.0.0.1:8780";

// First Istanbulkart aktarma (transfer) discount rate (~30% off base fare)
const AKTARMA_DISCOUNT_RATE = 0.3;

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload, null, 2);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
  });
  res.end(body);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${HOST}:${PORT}`);

  if (req.method === "GET" && url.pathname === "/health") {
    return sendJson(res, 200, { status: "ok", service: "aktarma-service" });
  }

  const match = url.pathname.match(/^\/transfers\/([^/]+)\/quote$/);
  if (req.method === "GET" && match) {
    const previousRideId = decodeURIComponent(match[1]);
    try {
      const upstream = await fetch(`${VAPUR_BASE_URL}/rides/${encodeURIComponent(previousRideId)}/receipt`);
      if (!upstream.ok) {
        return sendJson(res, 404, {
          error: {
            code: "PREVIOUS_RIDE_NOT_FOUND",
            message: `Could not verify previous vapur ride ${previousRideId}.`,
            retryable: false,
          },
        });
      }

      const receipt = await upstream.json();
      // Downstream contract dependency on vapur-api's `amount_minor` and `pier_code`
      const baseMinor = receipt.amount_minor;
      if (typeof baseMinor !== "number") {
        return sendJson(res, 502, {
          error: {
            code: "UPSTREAM_CONTRACT_DRIFT",
            message: "vapur-api receipt missing numeric amount_minor field.",
            retryable: false,
          },
        });
      }

      const discountMinor = Math.round(baseMinor * AKTARMA_DISCOUNT_RATE);
      const nextFareMinor = baseMinor - discountMinor;

      return sendJson(res, 200, {
        previous_ride_id: previousRideId,
        previous_pier_code: receipt.pier_code,
        base_amount_minor: baseMinor,
        aktarma_discount_minor: discountMinor,
        next_leg_amount_minor: nextFareMinor,
        currency: receipt.currency,
        valid_window_minutes: 120,
      });
    } catch (err) {
      return sendJson(res, 503, {
        error: {
          code: "VAPUR_API_UNREACHABLE",
          message: `Unable to reach vapur-api at ${VAPUR_BASE_URL}: ${err.message}`,
          retryable: true,
        },
      });
    }
  }

  return sendJson(res, 404, {
    error: {
      code: "ROUTE_NOT_FOUND",
      message: `No route for ${req.method} ${url.pathname}`,
      retryable: false,
    },
  });
});

server.listen(PORT, HOST, () => {
  console.log(`Aktarma service listening on http://${HOST}:${PORT} (upstream: ${VAPUR_BASE_URL}).`);
});
