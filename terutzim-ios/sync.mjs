// Copies the web game from ../terutzim-retro into www/ and adds the iPhone-only layer (native.js: haptics).
// The whole game, its excuse database and its sounds ship inside the app, so it works with no network.
import { cpSync, rmSync, readFileSync, writeFileSync, mkdirSync, copyFileSync } from "node:fs";

rmSync("www", { recursive: true, force: true });
mkdirSync("www");
cpSync("../terutzim-retro", "www", {
  recursive: true,
  // developer files, the judge server's code and the sound-assignment helper page stay out of the app
  filter: (p) => !/\/(tools|worker|README\.md|sfx\.html|manifest\.webmanifest)$/.test(p) && !/\/(tools|worker)\//.test(p),
});
copyFileSync("native.js", "www/native.js");

const html = readFileSync("www/index.html", "utf8");
const marker = /<script src="js\/engine\.js[^"]*"><\/script>/;
if (!marker.test(html)) throw new Error("index.html changed: can't find the engine.js script tag");
writeFileSync("www/index.html", html
  .replace(marker, (tag) => `<script src="native.js"></script>\n${tag}`)
  // the app is the install, so no web manifest / PWA prompts inside it
  .replace(/<link rel="manifest"[^>]*>\n?/, ""));

console.log("www/ ready");
