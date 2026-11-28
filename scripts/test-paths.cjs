// node --test scripts/test-paths.cjs
// Updates move every installed file into %TEMP% before replacing the app. A path there over
// Windows' 260-character limit makes the old uninstaller fail ("Failed to uninstall old
// application files ...: 2"), so installed file names and paths must stay short.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const root = path.join(__dirname, "..");
// resources\ + this, under a long install folder and a long %TEMP%\nsXXXX.tmp\old-install,
// must stay well below 260: e.g. 95 (install/temp prefix) + 10 + 140 = 245.
const MAX_REL = 140;
const MAX_NAME = 69;

function files(dir, base = dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) files(p, base, out);
    else out.push(path.join(path.basename(base), path.relative(base, p)));
  }
  return out;
}

test("installed game files have short names and paths", () => {
  const all = [...files(path.join(root, "site")), ...files(path.join(root, "app", "mods"))];
  assert.ok(all.length > 1000);
  const longNames = all.filter((f) => path.basename(f).length > MAX_NAME);
  const longPaths = all.filter((f) => f.length > MAX_REL);
  assert.deepEqual(longNames, [], "file names over 69 characters: store them with the short name scheme");
  assert.deepEqual(longPaths, [], `paths over ${MAX_REL} characters`);
});

test("short names follow main.js: first 60 characters + ~ + SHA-1 prefix", () => {
  const src = fs.readFileSync(path.join(root, "app", "main.js"), "utf8");
  assert.match(src, /segment\.slice\(0, 60\) \+ "~" \+ crypto\.createHash\("sha1"\)\.update\(segment\)\.digest\("hex"\)\.slice\(0, 8\)/);
  const long = "0466cbc7c8fc024c,2c307afe35c5d7d7,3f5977fbd713f6ff,5345d7bdc7e3fb39,8070ed74ecfb9cd3,953d044436a0cc37,d563521c06495052,ec8d0da54f5b3f35";
  const short = long.slice(0, 60) + "~" + crypto.createHash("sha1").update(long).digest("hex").slice(0, 8);
  assert.ok(fs.existsSync(path.join(root, "site/prod-api/api/v1/public/val/aimlab/pw/items/batch", short)));
});

test("the installer removes the old long-named files before updating", () => {
  const nsh = fs.readFileSync(path.join(root, "app", "build", "installer.nsh"), "utf8");
  assert.match(nsh, /!macro customInit/);
  const deleted = [...nsh.matchAll(/Delete "\$R8\\([^"]+)"/g)].map((m) => m[1]);
  assert.equal(deleted.length, 5);
  for (const name of deleted) assert.ok(name.length > MAX_NAME);
});
