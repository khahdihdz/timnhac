// Vercel build step for Tìm Nhạc (timnhac).
// Replaces the __TIMNHAC_...__ placeholders in the DEPLOYED copy of
// assets/app.js with values from Vercel environment variables.
// The repository itself never contains real keys: app.js in the repo keeps
// the placeholders, and the app treats an unreplaced placeholder as "no key"
// (Demo mode). Set these in Vercel: Project Settings -> Environment Variables:
//   AUDD_API_TOKEN, ACOUSTID_API_KEY, DEFAULT_ENGINE, DEFAULT_LANG
// A key a visitor enters in the app's Settings (frontend) always takes
// precedence; the injected key is only the shared Demo key.
import { readFileSync, writeFileSync } from "node:fs";

const file = new URL("../assets/app.js", import.meta.url);
let src = readFileSync(file, "utf8");

// Escape a value for inclusion inside a double-quoted JS string literal.
const esc = (v) => JSON.stringify(String(v ?? "")).slice(1, -1);

const replacements = {
  __TIMNHAC_AUDD_API_TOKEN__: process.env.AUDD_API_TOKEN || "",
  __TIMNHAC_ACOUSTID_API_KEY__: process.env.ACOUSTID_API_KEY || "",
  __TIMNHAC_DEFAULT_ENGINE__: process.env.DEFAULT_ENGINE || "auto",
  __TIMNHAC_DEFAULT_LANG__: process.env.DEFAULT_LANG || "vi",
};

let replaced = 0;
for (const [placeholder, value] of Object.entries(replacements)) {
  if (src.includes(placeholder)) {
    src = src.split(placeholder).join(esc(value));
    replaced++;
    console.log(
      `[inject-keys] ${placeholder} <- ${value ? "set from env" : "left empty/default"}`
    );
  }
}

writeFileSync(file, src);
console.log(`[inject-keys] done (${replaced} placeholders handled)`);
