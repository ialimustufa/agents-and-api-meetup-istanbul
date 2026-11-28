/**
 * ACT 1 — The Gaslit Codex Client
 *
 * Represents the exact clean code Codex writes when it trusts the 100% valid
 * `openapi/vapur-v1-gaslight.yaml` and stale `AGENTS.gaslight.md`.
 *
 * Run while `node vapur-api/server.mjs` is listening:
 *   node clients/naive-codex-client.mjs
 */

const BASE_URL = process.env.VAPUR_BASE_URL || "http://127.0.0.1:8780";

async function main() {
  await fetch(`${BASE_URL}/demo/reset`, { method: "POST" });

  console.log("=== ACT 1: Codex client built from VALID v1 OpenAPI spec + stale AGENTS.md ===\n");

  // ---------------------------------------------------------------------------
  // GASLIGHT #3: Ghost header + legacy pier names from stale AGENTS.md & v1 spec
  // ---------------------------------------------------------------------------
  console.log("1) Tapping IK-34-ALI using v1 spec payload (no X-Turnstile-Key, pier: 'kadikoy')...");
  const firstAttempt = await fetch(`${BASE_URL}/cards/IK-34-ALI/tap`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ pier: "kadikoy", destination: "karakoy" }),
  });
  const firstBody = await firstAttempt.json();
  // Spec documented SimpleError `{ message }`, not `{ error: { code, message } }`
  console.log(`   HTTP ${firstAttempt.status} · spec error.message = ${firstBody.message}`);
  console.log(`   Actual server error = ${JSON.stringify(firstBody.error)}\n`);

  // ---------------------------------------------------------------------------
  // GASLIGHT #1: Even after patching the request headers/pier codes, trusting
  // the valid v1 response schema (`fare_kurus`, `balance_after_kurus`) fails SILENTLY.
  // ---------------------------------------------------------------------------
  console.log("2) Retrying IK-34-ALI with patched request, still parsing v1 response schema...");
  const secondAttempt = await fetch(`${BASE_URL}/cards/IK-34-ALI/tap`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Turnstile-Key": "demo-gaslight-001",
    },
    body: JSON.stringify({ pier_code: "IST-KDK", destination_code: "IST-KRK" }),
  });
  const receipt = await secondAttempt.json();
  if (secondAttempt.ok) {
    const fareTry = (receipt.fare_kurus / 100).toFixed(2);
    const balanceTry = (receipt.balance_after_kurus / 100).toFixed(2);
    console.log(`   HTTP ${secondAttempt.status} · "Boarded! Charged ${fareTry} TL · Remaining: ${balanceTry} TL"`);
    console.log(`   (Real server charged ${receipt.amount_minor / 100} TRY, remaining ${receipt.remaining_balance_minor / 100} TRY)\n`);
  }

  // ---------------------------------------------------------------------------
  // GASLIGHT #2: The Polite 200 OK Turnstile Lie
  // Spec says low balance = HTTP 402. Server returns HTTP 200 `{ gate: "closed", boarded: false }`.
  // ---------------------------------------------------------------------------
  console.log("3) Tapping IK-34-BROKE (12.00 TL balance for a 27.00 TL ferry)...");
  const brokeAttempt = await fetch(`${BASE_URL}/cards/IK-34-BROKE/tap`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Turnstile-Key": "demo-gaslight-002",
    },
    body: JSON.stringify({ pier_code: "IST-KDK", destination_code: "IST-KRK" }),
  });
  const brokeBody = await brokeAttempt.json();
  if (brokeAttempt.status === 402) {
    console.log(`   Denied cleanly (402): ${brokeBody.message}`);
  } else if (brokeAttempt.ok) {
    console.log(`   HTTP ${brokeAttempt.status} · Client says: "Welcome aboard Kadıköy → Karaköy!"`);
    console.log(`   Meanwhile at the pier: gate="${brokeBody.gate}", boarded=${brokeBody.boarded}, reason="${brokeBody.reason}"`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
