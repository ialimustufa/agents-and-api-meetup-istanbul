/**
 * ACT 2 — The Reconciled Codex Client
 *
 * Represents the client Codex generates after Postman Agent Mode (Local Mode)
 * reconciles `openapi/vapur-v2-reconciled.yaml` + collection tests and Codex
 * reads live contract truth from Postman MCP `/code`.
 *
 * Run while both `node vapur-api/server.mjs` and `node aktarma-service/server.mjs`
 * are listening:
 *   node clients/reconciled-codex-client.mjs
 */

const VAPUR_BASE_URL = process.env.VAPUR_BASE_URL || "http://127.0.0.1:8780";
const AKTARMA_BASE_URL = process.env.AKTARMA_BASE_URL || "http://127.0.0.1:8781";

function formatTry(minor) {
  return `${(minor / 100).toFixed(2)} TRY`;
}

async function tapVapur({ cardId, pierCode, destinationCode, turnstileKey }) {
  const res = await fetch(`${VAPUR_BASE_URL}/cards/${encodeURIComponent(cardId)}/tap`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Turnstile-Key": turnstileKey,
    },
    body: JSON.stringify({
      pier_code: pierCode,
      destination_code: destinationCode,
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(`${res.status} ${data.error?.code || "ERROR"}: ${data.error?.message || "Unknown error"}`);
  }

  // Contract-aware check: HTTP 200 can still mean legacy turnstile denial.
  if (!data.boarded || data.gate !== "open") {
    return { ok: false, denial: data };
  }

  return { ok: true, receipt: data };
}

async function main() {
  await fetch(`${VAPUR_BASE_URL}/demo/reset`, { method: "POST" });

  console.log("=== ACT 2: Reconciled Codex client (Postman Local Mode + MCP /code) ===\n");

  // 1. Happy path boarding + exact minor-unit parsing
  const ride = await tapVapur({
    cardId: "IK-34-ALI",
    pierCode: "IST-KDK",
    destinationCode: "IST-KRK",
    turnstileKey: "tap-kdk-001",
  });
  if (!ride.ok) throw new Error("Expected IK-34-ALI to board.");
  console.log(
    `1) Boarded ${ride.receipt.pier_name} → ${ride.receipt.destination_name} (${ride.receipt.ride_id})`
  );
  console.log(
    `   Charged: ${formatTry(ride.receipt.amount_minor)} · Remaining: ${formatTry(ride.receipt.remaining_balance_minor)}\n`
  );

  // 2. Flaky 4G retry at the pier with the same X-Turnstile-Key — no double charge
  const replay = await tapVapur({
    cardId: "IK-34-ALI",
    pierCode: "IST-KDK",
    destinationCode: "IST-KRK",
    turnstileKey: "tap-kdk-001",
  });
  console.log(
    `2) Flaky retry replayed=${replay.receipt.replayed} · Same ride_id=${replay.receipt.ride_id} · Remaining still ${formatTry(replay.receipt.remaining_balance_minor)}\n`
  );

  // 3. Low-balance card handled properly even though turnstile gateway returned HTTP 200
  const denied = await tapVapur({
    cardId: "IK-34-BROKE",
    pierCode: "IST-KDK",
    destinationCode: "IST-KRK",
    turnstileKey: "tap-kdk-002",
  });
  if (!denied.ok) {
    console.log(
      `3) Turnstile stayed ${denied.denial.gate} (${denied.denial.reason}): need ${formatTry(denied.denial.required_minor)}, card has ${formatTry(denied.denial.remaining_balance_minor)}\n`
    );
  }

  // 4. Downstream Aktarma transfer discount (Context Graph consumer of amount_minor)
  const transferRes = await fetch(
    `${AKTARMA_BASE_URL}/transfers/${encodeURIComponent(ride.receipt.ride_id)}/quote`
  );
  if (transferRes.ok) {
    const quote = await transferRes.json();
    console.log(
      `4) Aktarma transfer quote from ${quote.previous_pier_code}: base ${formatTry(quote.base_amount_minor)} − ${formatTry(quote.aktarma_discount_minor)} discount = ${formatTry(quote.next_leg_amount_minor)} next leg`
    );
  } else {
    console.log("4) Aktarma service not running (start with `node aktarma-service/server.mjs` to show cross-service quote).");
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
