/**
 * Vapur & Istanbulkart Tap-and-Go API — Initial v1 implementation
 * (Matches openapi/vapur.yaml before the Friday refactor.)
 */

import http from "node:http";

const PORT = Number(process.env.VAPUR_PORT || 8780);
const HOST = "127.0.0.1";

const ROUTES = [
  { route_id: "KDK-KRK", origin: "kadikoy", destination: "karakoy", fare_kurus: 2700 },
  { route_id: "KDK-BSK", origin: "kadikoy", destination: "besiktas", fare_kurus: 2950 },
];

const cards = {
  "IK-34-ALI": { balance_kurus: 10000 },
  "IK-34-BROKE": { balance_kurus: 1200 },
};
const rides = {};
let rideSeq = 1;

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload, null, 2);
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(body);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${HOST}:${PORT}`);
  if (req.method === "GET" && url.pathname === "/ferries/departures") {
    return sendJson(res, 200, { departures: ROUTES });
  }
  const tapMatch = url.pathname.match(/^\/cards\/([^/]+)\/tap$/);
  if (req.method === "POST" && tapMatch) {
    const cardId = decodeURIComponent(tapMatch[1]);
    const card = cards[cardId];
    if (!card) return sendJson(res, 404, { message: "Card not found." });
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
    const fare = 2700;
    if (card.balance_kurus < fare) {
      return sendJson(res, 402, { message: "Insufficient balance on card." });
    }
    card.balance_kurus -= fare;
    const rideId = `VPR-${String(rideSeq++).padStart(4, "0")}`;
    const receipt = {
      ride_id: rideId,
      card_id: cardId,
      pier: body.pier,
      destination: body.destination,
      fare_kurus: fare,
      balance_after_kurus: card.balance_kurus,
    };
    rides[rideId] = receipt;
    return sendJson(res, 201, receipt);
  }
  return sendJson(res, 404, { message: "Route not found." });
});

server.listen(PORT, HOST, () => {
  console.log(`Vapur API v1 listening on http://${HOST}:${PORT}`);
});
