// Training loadout, applied when the local server hands a drill to the game.
//
// The lobby's Loadout panel (loadout.js) stores two cookies:
//   aim-weapon  a weapon id (see WEAPONS) or "drill" to keep each drill's own gun
//   aim-bot     "random" (default), "drill" to keep each drill's look, or an agent id
// applyLoadout() rewrites the scene's doc before it reaches the game:
//   - rules.weapon becomes the chosen weapon
//   - bots drawn as the grey training mannequin ("bot", "bot-red", "bot-purple") get a
//     real agent model, so the head you aim at is a real character's head. Bots a drill
//     already shows as an agent keep their look. Hitboxes and scoring are the game's own.
// Nothing changes on disk, and with both cookies on "drill" the scene is served as is.

const WEAPONS = [
  "classic", "shorty", "frenzy", "ghost", "sheriff", "stinger", "spectre", "bucky", "judge",
  "bulldog", "guardian", "phantom", "vandal", "marshal", "outlaw", "operator", "ares", "odin",
];
const AGENTS = [
  "astra", "breach", "brimstone", "chamber", "clove", "cypher", "deadlock", "fade", "gekko", "harbor",
  "iso", "jett", "kayo", "killjoy", "miks", "neon", "omen", "raze", "reyna", "sage", "skye", "sova",
  "tejo", "veto", "viper", "vyse", "waylay", "yoru",
];
const MANNEQUIN = new Set(["bot", "bot-red", "bot-purple"]);

function readCookies(header) {
  const out = {};
  for (const part of String(header || "").split(";")) {
    const i = part.indexOf("=");
    if (i < 0) continue;
    const key = part.slice(0, i).trim();
    try { out[key] = decodeURIComponent(part.slice(i + 1).trim()); } catch { out[key] = part.slice(i + 1).trim(); }
  }
  return out;
}

// The choice from the request's cookies, with anything unknown falling back to the default.
function loadoutFrom(cookieHeader) {
  const c = readCookies(cookieHeader);
  const weapon = WEAPONS.includes(c["aim-weapon"]) ? c["aim-weapon"] : "drill";
  const bot = c["aim-bot"] === "drill" || AGENTS.includes(c["aim-bot"]) ? c["aim-bot"] : "random";
  return { weapon, bot };
}

// Returns a new scene object (the input is never modified), or the same object when
// nothing applies. random() is injectable for tests.
function applyLoadout(scene, loadout, random = Math.random) {
  if (!scene || typeof scene !== "object" || scene.doc == null) return scene;
  if (loadout.weapon === "drill" && loadout.bot === "drill") return scene;
  const asString = typeof scene.doc === "string";
  let doc;
  try { doc = asString ? JSON.parse(scene.doc) : JSON.parse(JSON.stringify(scene.doc)); } catch { return scene; }
  if (!doc || typeof doc !== "object") return scene;
  let changed = false;

  if (loadout.weapon !== "drill" && doc.rules && typeof doc.rules.weapon === "string" && doc.rules.weapon !== loadout.weapon) {
    doc.rules.weapon = loadout.weapon;
    changed = true;
  }
  if (loadout.bot !== "drill" && Array.isArray(doc.actors)) {
    // Random: a different agent for each bot type in the drill, picked again every time it loads.
    const pool = AGENTS.slice();
    for (const actor of doc.actors) {
      const body = actor && actor.body;
      if (!body || body.shape !== "humanoid" || !MANNEQUIN.has(body.look)) continue;
      let look = loadout.bot;
      if (look === "random") {
        if (!pool.length) pool.push(...AGENTS);
        look = pool.splice(Math.floor(random() * pool.length) % pool.length, 1)[0];
      }
      body.look = look;
      changed = true;
    }
  }
  if (!changed) return scene;
  const text = JSON.stringify(doc);
  const next = { ...scene, doc: asString ? text : doc };
  if (typeof scene.docBytes === "number") next.docBytes = Buffer.byteLength(text, "utf-8");
  return next;
}

module.exports = { WEAPONS, AGENTS, readCookies, loadoutFrom, applyLoadout };
