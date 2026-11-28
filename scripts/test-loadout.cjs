// node --test scripts/test-loadout.cjs
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { loadoutFrom, applyLoadout, AGENTS, WEAPONS, readCookies } = require("../app/loadout-server.js");

const doc = (over = {}) => ({
  rules: { weapon: "vandal", duration: 60 },
  actors: [
    { id: "a", body: { shape: "humanoid", look: "bot" } },
    { id: "b", body: { shape: "humanoid", look: "bot-red" } },
    { id: "c", body: { shape: "humanoid", look: "jett" } },
    { id: "d", body: { shape: "humanoid" } },
    { id: "e", body: { shape: "sphere", radius: 0.1 } },
  ],
  ...over,
});

test("cookies: defaults and unknown values", () => {
  assert.deepEqual(loadoutFrom(""), { weapon: "drill", bot: "random" });
  assert.deepEqual(loadoutFrom(undefined), { weapon: "drill", bot: "random" });
  assert.deepEqual(loadoutFrom("aim-weapon=phantom; aim-bot=reyna"), { weapon: "phantom", bot: "reyna" });
  assert.deepEqual(loadoutFrom("aim-weapon=rocket; aim-bot=pikachu"), { weapon: "drill", bot: "random" });
  assert.deepEqual(loadoutFrom("aim-weapon=drill;aim-bot=drill"), { weapon: "drill", bot: "drill" });
  assert.equal(readCookies("x=%E0%B8%81; bad=%E0")["x"], "ก");
  assert.equal(readCookies("bad=%E0")["bad"], "%E0");
});

test("drill/drill returns the same object", () => {
  const scene = { doc: JSON.stringify(doc()) };
  assert.equal(applyLoadout(scene, { weapon: "drill", bot: "drill" }), scene);
});

test("weapon override on a string doc, docBytes updated, input untouched", () => {
  const text = JSON.stringify(doc());
  const scene = { doc: text, docBytes: Buffer.byteLength(text) };
  const out = applyLoadout(scene, { weapon: "sheriff", bot: "drill" });
  assert.notEqual(out, scene);
  assert.equal(scene.doc, text);
  const d = JSON.parse(out.doc);
  assert.equal(d.rules.weapon, "sheriff");
  assert.equal(out.docBytes, Buffer.byteLength(out.doc));
  assert.equal(d.actors[0].body.look, "bot");
});

test("object docs stay objects and are not mutated", () => {
  const original = doc();
  const scene = { doc: original };
  const out = applyLoadout(scene, { weapon: "phantom", bot: "sage" });
  assert.equal(typeof out.doc, "object");
  assert.equal(out.doc.rules.weapon, "phantom");
  assert.equal(original.rules.weapon, "vandal");
  assert.equal(original.actors[0].body.look, "bot");
});

test("only mannequins become agents; agents, default look and spheres are kept", () => {
  const out = applyLoadout({ doc: doc() }, { weapon: "drill", bot: "reyna" });
  const looks = out.doc.actors.map((a) => a.body.look);
  assert.deepEqual(looks, ["reyna", "reyna", "jett", undefined, undefined]);
});

test("random gives each mannequin type a valid, different agent", () => {
  let i = 0;
  const seq = [0, 0.5, 0.99];
  const out = applyLoadout({ doc: doc() }, { weapon: "drill", bot: "random" }, () => seq[i++ % seq.length]);
  const [a, b] = out.doc.actors.map((x) => x.body.look);
  assert.ok(AGENTS.includes(a) && AGENTS.includes(b));
  assert.notEqual(a, b);
  // Even with a random() that returns 1 (out of contract), the pick stays in range.
  const edge = applyLoadout({ doc: doc() }, { weapon: "drill", bot: "random" }, () => 1);
  assert.ok(edge.doc.actors.slice(0, 2).every((x) => AGENTS.includes(x.body.look)));
});

test("nothing to change returns the same object", () => {
  const scene = { doc: { rules: { weapon: "vandal" }, actors: [{ body: { shape: "sphere" } }] } };
  assert.equal(applyLoadout(scene, { weapon: "vandal", bot: "random" }), scene);
});

test("bad input is passed through", () => {
  assert.equal(applyLoadout(null, { weapon: "phantom", bot: "random" }), null);
  const broken = { doc: "{not json" };
  assert.equal(applyLoadout(broken, { weapon: "phantom", bot: "random" }), broken);
  const noDoc = { name: "x" };
  assert.equal(applyLoadout(noDoc, { weapon: "phantom", bot: "random" }), noDoc);
  const noRules = { doc: JSON.stringify({ actors: [] }) };
  assert.equal(applyLoadout(noRules, { weapon: "phantom", bot: "random" }), noRules);
});

test("every official and extra scene loads and converts cleanly", () => {
  const root = path.join(__dirname, "..");
  const dir = path.join(root, "site/prod-api/api/v1/public/val/aimlab/scenes");
  const scenes = fs.readdirSync(dir).map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")).data);
  for (const f of fs.readdirSync(path.join(root, "scenarios")).filter((f) => f.endsWith(".json")))
    scenes.push(JSON.parse(fs.readFileSync(path.join(root, "scenarios", f), "utf8")).scene);
  let mannequins = 0;
  for (const s of scenes) {
    const out = applyLoadout(s, { weapon: "phantom", bot: "random" });
    const d = typeof out.doc === "string" ? JSON.parse(out.doc) : out.doc;
    if (d.rules && typeof d.rules.weapon === "string") assert.equal(d.rules.weapon, "phantom", s.name);
    for (const a of d.actors || []) assert.ok(!["bot", "bot-red", "bot-purple"].includes(a.body && a.body.look), s.name);
    const before = typeof s.doc === "string" ? JSON.parse(s.doc) : s.doc;
    mannequins += (before.actors || []).filter((a) => ["bot", "bot-red", "bot-purple"].includes(a.body && a.body.look)).length;
  }
  assert.ok(scenes.length > 100);
  assert.ok(mannequins > 0);
  assert.ok(WEAPONS.includes("vandal"));
});
