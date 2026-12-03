import { createServer } from "node:http";

const recipientProfile = {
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
  mailingAddress: {
    recipientName: "Alex Example",
    addressLine1: "123 Main Street",
    addressLine2: "",
    city: "Arlington",
    stateOrProvince: "VA",
    postalCode: "22202",
    country: "United States",
    deliveryNotes: "",
  },
};

let savedProfile = null;
let eventState = "OPEN";
let drawnAt;

const participantNames = ["Jeremiah", "Alex", "Morgan", "Sam", "Taylor", "Chris"];
const participants = () => participantNames.map((name, index) => ({
  participantId: `p${index + 1}`,
  name,
  claimed: true,
  completed: index === 0 ? savedProfile !== null : true,
}));

const json = (response, status, body) => {
  response.writeHead(status, { "content-type": "application/json", "access-control-allow-origin": "*" });
  response.end(status === 204 ? undefined : JSON.stringify(body));
};

const readJsonBody = async (request) => {
  let body = "";
  for await (const chunk of request) body += chunk;
  return body ? JSON.parse(body) : {};
};

createServer(async (request, response) => {
  const path = request.url?.split("?")[0];
  try {
    if (request.method === "GET" && path === "/api/event") return json(response, 200, {
      configured: true,
      event: { title: "Secret Lair Santa", exchangeDate: "2026-12-20", budget: 50, exchangeMode: "HYBRID", state: eventState },
    });
    if (request.method === "POST" && path === "/api/claim") return json(response, 200, { participantToken: "local-participant-token", name: "Jeremiah" });
    if (request.method === "GET" && path === "/api/me") return json(response, 200, {
      name: "Jeremiah",
      completed: savedProfile !== null,
      profile: savedProfile,
      exchangeMode: "HYBRID",
      addressRequired: true,
    });
    if (request.method === "PUT" && path === "/api/me") {
      savedProfile = await readJsonBody(request);
      return json(response, 200, { saved: true });
    }
    if (request.method === "GET" && path === "/api/recipient") return json(response, 200, { name: "Alex", profile: recipientProfile });
    if (request.method === "GET" && path === "/api/admin/status") return json(response, 200, {
      event: { title: "Secret Lair Santa", exchangeDate: "2026-12-20", budget: 50, exchangeMode: "HYBRID", state: eventState, drawnAt },
      participants: participants(),
    });
    if (request.method === "POST" && path === "/api/admin/draw") {
      eventState = "DRAWN";
      drawnAt = new Date().toISOString();
      return json(response, 200, { drawn: true, drawnAt });
    }
    if (request.method === "OPTIONS") return json(response, 204, {});
    return json(response, 404, { error: "Mock route not found." });
  } catch {
    return json(response, 400, { error: "The mock API could not read that request." });
  }
}).listen(3000, "127.0.0.1", () => console.log("Mock API listening on http://127.0.0.1:3000"));
