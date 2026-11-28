// Loadout panel (top bar): which gun you train with, and which character the bots are.
// The choice is kept in two cookies the local server reads when it serves a drill
// (loadout-server.js), so it applies to every drill from the next start, including
// official ones, the extra scenarios and Studio drills. Weapon skins stay in
// Settings > Visuals; the panel has a shortcut there.
// Text is English here and shown in Thai by the app's translator (i18n/th.mjs).
(() => {
  if (window.__aimLoadout) return;

  const WEAPONS = [
    ["Sidearms", ["classic", "shorty", "frenzy", "ghost", "sheriff"]],
    ["SMGs", ["stinger", "spectre"]],
    ["Shotguns", ["bucky", "judge"]],
    ["Rifles", ["bulldog", "guardian", "phantom", "vandal"]],
    ["Snipers", ["marshal", "outlaw", "operator"]],
    ["Machine guns", ["ares", "odin"]],
  ];
  const AGENTS = ["astra", "breach", "brimstone", "chamber", "clove", "cypher", "deadlock", "fade", "gekko", "harbor",
    "iso", "jett", "kayo", "killjoy", "miks", "neon", "omen", "raze", "reyna", "sage", "skye", "sova",
    "tejo", "veto", "viper", "vyse", "waylay", "yoru"];
  const title = (id) => (id === "kayo" ? "KAY/O" : id[0].toUpperCase() + id.slice(1));
  const ALL_WEAPONS = WEAPONS.flatMap(([, list]) => list);

  // ---------- stored choice ----------
  const YEAR = 60 * 60 * 24 * 365;
  function readCookie(name) {
    const m = document.cookie.match(new RegExp("(?:^|;\\s*)" + name + "=([^;]*)"));
    return m ? decodeURIComponent(m[1]) : null;
  }
  function get() {
    const w = readCookie("aim-weapon"), b = readCookie("aim-bot");
    return {
      weapon: ALL_WEAPONS.includes(w) ? w : "drill",
      bot: b === "drill" || AGENTS.includes(b) ? b : "random",
    };
  }
  function set(next) {
    const cur = { ...get(), ...next };
    document.cookie = `aim-weapon=${encodeURIComponent(cur.weapon)}; Path=/; Max-Age=${YEAR}; SameSite=Lax`;
    document.cookie = `aim-bot=${encodeURIComponent(cur.bot)}; Path=/; Max-Age=${YEAR}; SameSite=Lax`;
    window.dispatchEvent(new Event("aim-loadout-change"));
    return cur;
  }
  // Write the defaults once so the server and this panel agree from the first start.
  if (readCookie("aim-bot") === null || readCookie("aim-weapon") === null) set({});

  function summary() {
    const c = get();
    return c.weapon === "drill" ? null : title(c.weapon);
  }

  // ---------- panel ----------
  const css = document.createElement("style");
  css.textContent = `
.es-loadout{width:min(760px,94vw)!important;max-width:none!important;max-height:88vh;display:flex;flex-direction:column}
.es-loadout .es-tool-body{overflow:auto}
.es-loadout h3{font-size:14px;margin:14px 0 6px;color:#f4f5f7}
.es-loadout .es-lo-note{color:#9aa1ae;font-size:12px;margin:0 0 10px;line-height:1.6}
.es-lo-group{display:grid;grid-template-columns:120px 1fr;gap:8px;align-items:start;margin:0 0 6px}
.es-lo-group>span{color:#9aa1ae;font-size:12px;padding-top:7px}
.es-lo-opts{display:flex;flex-wrap:wrap;gap:6px}
.es-lo-opts button{padding:6px 11px;background:#1b222c;color:#e6e8ec;border:1px solid #3a4352;cursor:pointer;font:600 12px/1.2 inherit}
.es-lo-opts button:hover{border-color:#6b7587}
.es-lo-opts button.is-on{background:#8e2435;border-color:var(--es-red,#ff4655);color:#fff}
.es-lo-status{min-height:18px;color:#4ade80;font-size:12px;margin:10px 0 0}
.es-lo-group.is-current>span{color:var(--es-red,#ff4655);font-weight:700}
.es-loadout .es-lo-warn{color:#ffd25a}
.es-bar-loadout b{font-weight:700;color:var(--es-red,#ff4655);margin-left:4px}
`;
  document.head.appendChild(css);

  let shade = null;
  function close() { shade?.remove(); shade = null; }
  function open() {
    window.__aimTools?.close?.();
    window.__aimCoach?.close?.();
    close();
    shade = document.createElement("div");
    shade.className = "es-tool-shade";
    shade.innerHTML = `<section class="es-tool es-loadout" role="dialog" aria-label="Training loadout">
      <header class="es-tool-head"><div><h2>Training loadout</h2><p>Choose the gun you train with and what the bots look like. Applies from the next drill you start.</p></div>
      <button type="button" class="es-tool-x" aria-label="Close">✕</button></header>
      <div class="es-tool-body"></div></section>`;
    shade.addEventListener("mousedown", (e) => { if (e.target === shade) close(); });
    shade.querySelector(".es-tool-x").addEventListener("click", close);
    for (const type of ["keydown", "keyup", "keypress"]) shade.addEventListener(type, (e) => { if (type === "keydown" && e.key === "Escape") close(); e.stopPropagation(); });
    document.body.appendChild(shade);
    render(shade.querySelector(".es-tool-body"));
  }

  function render(body, status = "") {
    const c = get();
    const opt = (kind, value, label) => `<button type="button" data-kind="${kind}" data-value="${value}" class="${c[kind] === value ? "is-on" : ""}" aria-pressed="${c[kind] === value}">${label}</button>`;
    body.innerHTML = `
      <h3>Weapon</h3>
      <p class="es-lo-note">Train any drill with this gun. Drill default keeps each drill's own weapon. Results are saved with the drill as usual.</p>
      <div class="es-lo-group"><span>All drills</span><div class="es-lo-opts">${opt("weapon", "drill", "Drill default")}</div></div>
      ${WEAPONS.map(([group, list]) => `<div class="es-lo-group"><span>${group}</span><div class="es-lo-opts">${list.map((w) => opt("weapon", w, title(w))).join("")}</div></div>`).join("")}
      <h3>Weapon skins</h3>
      <p class="es-lo-note">Every skin included with this app. Applies the next time you start a drill. The weapon you train with is highlighted.</p>
      ${vandalNote()}
      ${SKINS.map((s) => skinRow(s, c.weapon)).join("")}
      <div class="es-coach-row"><button type="button" class="es-lo-skins">More visual settings…</button></div>
      <h3>Bot character</h3>
      <p class="es-lo-note">Bots shown as the grey training mannequin become a real agent, so you aim at a real character's head. Hitboxes and scoring don't change. Bots that a drill already shows as an agent keep their look.</p>
      <div class="es-lo-group"><span>Mode</span><div class="es-lo-opts">${opt("bot", "random", "Random agent")}${opt("bot", "drill", "Training mannequin")}</div></div>
      <div class="es-lo-group"><span>Agent</span><div class="es-lo-opts">${AGENTS.map((a) => opt("bot", a, title(a))).join("")}</div></div>
      <p class="es-lo-status" role="status">${status}</p>`;
    body.onclick = (e) => {
      const sk = e.target.closest("button[data-skin]");
      if (sk) {
        const s = SKINS.find((x) => x[1] === sk.dataset.skin);
        setSkin(s, sk.dataset.value);
        render(body, `${s[0]} skin: ${sk.textContent}.`);
        return;
      }
      const b = e.target.closest("button[data-kind]");
      if (b) {
        const next = set({ [b.dataset.kind]: b.dataset.value });
        const label = b.dataset.kind === "weapon"
          ? (next.weapon === "drill" ? "Each drill uses its own weapon." : `Weapon set to ${title(next.weapon)}.`)
          : (next.bot === "random" ? "Bots will be random agents." : next.bot === "drill" ? "Bots keep the training mannequin." : `Bots will be ${title(next.bot)}.`);
        render(body, label);
        return;
      }
      if (e.target.closest(".es-lo-skins")) openSkins();
    };
  }

  // ---------- weapon skins ----------
  // The skins local-customization.js knows: [label, storage key, page variable, choices, default, weapon id].
  // Saving the key and the page variable is exactly what its Settings buttons do; the skin is
  // picked up when the next drill starts.
  const SKINS = [
    ["Vandal", "es-vandal-skin", "__aimVandalSkin", [["default-vandal", "Default"], ["rgx-vandal-yellow", "RGX Yellow"], ["gaia-vandal-orange", "Gaia Orange"], ["gaia-vandal-white", "Gaia White"]], "rgx-vandal-yellow", "vandal"],
    ["Phantom", "es-phantom-skin", "__aimPhantomSkin", [["default", "Default"], ["blastx-phantom", "BlastX"]], "blastx-phantom", "phantom"],
    ["Sheriff", "es-sheriff-skin", "__aimSheriffSkin", [["default", "Default"], ["singularity-sheriff", "Singularity"]], "singularity-sheriff", "sheriff"],
    ["Ghost", "es-ghost-skin", "__aimGhostSkin", [["default", "Default"], ["smite-ghost", "Smite"]], "default", "ghost"],
    ["Guardian", "es-guardian-skin", "__aimGuardianSkin", [["default", "Default"], ["prime-guardian", "Prime"]], "default", "guardian"],
    ["Operator", "es-operator-skin", "__aimOperatorSkin", [["default", "Default"], ["araxys-operator", "Araxys"], ["rogue-operator", "Rogue"]], "rogue-operator", "operator"],
    ["Melee", "es-melee-skin", "__aimMeleeSkin", [["default", "Default knife"], ["silkleaf-fan", "Silkleaf Fan"], ["blackmarket-butterfly", "Black Market Butterfly"], ["orange-butterfly", "Orange Butterfly"], ["prime-axe", "Prime Axe"], ["damascus-karambit", "Karambit Damascus Steel"], ["half-life-crowbar", "Half Life Crowbar"]], "blackmarket-butterfly", "melee"],
  ];
  function skinOf([, key, global, choices, fallback]) {
    const ids = choices.map((x) => x[0]);
    let v = window[global];
    if (!ids.includes(v)) { try { v = localStorage.getItem(key); } catch { v = null; } }
    return ids.includes(v) ? v : fallback;
  }
  function setSkin([, key, global, choices], id) {
    if (!choices.some((x) => x[0] === id)) return;
    try { localStorage.setItem(key, id); } catch {}
    window[global] = id;
  }
  function skinRow(s, weapon) {
    const cur = skinOf(s);
    const highlight = s[5] === weapon || (weapon === "drill" && s[5] === "vandal");
    return `<div class="es-lo-group${highlight ? " is-current" : ""}"><span>${s[0]}</span><div class="es-lo-opts">${s[3].map(([id, label]) =>
      `<button type="button" data-skin="${s[1]}" data-value="${id}" class="${cur === id ? "is-on" : ""}" aria-pressed="${cur === id}">${label}</button>`).join("")}</div></div>`;
  }
  // The Vandal skins only show on the Vandal model (the game's own Vandal / AK-47 setting).
  function vandalNote() {
    let gun = "vandal";
    try { gun = JSON.parse(localStorage.getItem("al-display-settings-v1") || "{}").viewModelGun || "vandal"; } catch {}
    return gun === "vandal" ? "" : `<p class="es-lo-note es-lo-warn">The game is set to the AK-47 model, so Vandal skins won't show. Pick Vandal under More visual settings.</p>`;
  }

  // Settings > Visuals, where the rest of the visual options are.
  async function openSkins() {
    close();
    const tabs = [...document.querySelectorAll(".hall-tab")];
    const settings = tabs.find((t) => /settings|ตั้งค่า/i.test(t.textContent)) || tabs[4];
    settings?.click();
    for (let i = 0; i < 30; i++) {
      const visuals = [...document.querySelectorAll(".st-tab")].find((t) => /visuals|ภาพและเอฟเฟกต์/i.test(t.textContent));
      if (visuals) { visuals.click(); return; }
      await new Promise((r) => setTimeout(r, 100));
    }
  }

  window.__aimLoadout = { open, close, get, set, summary };
})();
