import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const dir = dirname(fileURLToPath(import.meta.url));
const cards = JSON.parse(readFileSync(join(dir, "script.json"), "utf8"));
cards.forEach((c, i) => writeFileSync(join(dir, `seg-${String(i + 1).padStart(2, "0")}.txt`), c.voice, "utf8"));
console.log("txt written", cards.length);
