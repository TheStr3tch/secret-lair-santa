import { createServer } from "node:http";

const profile = {
  magicLove: "Commander politics, unusual legends, Mardu colors, and cards that create memorable table stories.",
  playstyles: ["Politics and table interaction", "Janky or experimental decks"],
  favoriteDeck: "Mathas, Fiend Seeker — I like giving the table incentives and making deals.",
  currentDecks: [{ name: "Mathas Bounty Politics", link: "https://archidekt.com" }],
  wantedSingles: "Interesting bounty, monarch, or goad pieces.",
  wishlistLinks: "https://archidekt.com",
  surpriseSingles: "Surprise upgrades are welcome",
  giftTypes: ["Singles or deck upgrades", "Playmats", "Dice, counters, tokens, or life trackers"],
  giftFocus: "Cards for my decks",
  productPreferences: "Dark fantasy art and useful table accessories.",
  shirtSize: "",
  customGifts: "Absolutely",
  avoid: "Oversized deck boxes.",
  personalClue: "Our group still talks about the game where a harmless deal turned into the winning play.",
};

const participants = ["Jeremiah", "Alex", "Morgan", "Sam", "Taylor", "Chris"].map((name, index) => ({
  participantId: `p${index + 1}`,
  name,
  claimed: index < 5,
  completed: index < 4,
}));

const json = (response, status, body) => {
  response.writeHead(status, { "content-type": "application/json", "access-control-allow-origin": "*" });
  response.end(JSON.stringify(body));
};

createServer((request, response) => {
  const path = request.url?.split("?")[0];
  if (request.method === "GET" && path === "/api/event") return json(response, 200, {
    configured: true,
    event: { title: "Secret Lair Santa", exchangeDate: "2026-12-20", budget: 50, state: "OPEN" },
  });
  if (request.method === "POST" && path === "/api/claim") return json(response, 200, { participantToken: "local-participant-token", name: "Jeremiah" });
  if (request.method === "GET" && path === "/api/me") return json(response, 200, { name: "Jeremiah", completed: false, profile: null });
  if (request.method === "PUT" && path === "/api/me") return json(response, 200, { saved: true });
  if (request.method === "GET" && path === "/api/recipient") return json(response, 200, { name: "Alex", profile });
  if (request.method === "GET" && path === "/api/admin/status") return json(response, 200, {
    event: { title: "Secret Lair Santa", exchangeDate: "2026-12-20", budget: 50, state: "OPEN" },
    participants,
  });
  if (request.method === "POST" && path === "/api/admin/draw") return json(response, 200, { drawn: true, drawnAt: new Date().toISOString() });
  if (request.method === "OPTIONS") return json(response, 204, {});
  return json(response, 404, { error: "Mock route not found." });
}).listen(3000, "127.0.0.1", () => console.log("Mock API listening on http://127.0.0.1:3000"));
