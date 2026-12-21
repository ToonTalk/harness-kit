// Builds the private claude.ai edition (Claude through claude.use("sample"), no key):  node tools/build-artifact.mjs [folder]
// The artifact is index.html as it is, with the site's error reports left out (they are for toontalk.github.io only),
// beside the three files it loads or links to, unchanged. Writes dist/artifact/ (or the folder given); publish every
// file in it, each under its own name, with publish_files (capabilities sample with images, downloads and tts).
import fs from "node:fs";
import path from "node:path";
import { withoutReports } from "./strip-reports.mjs";
const root = path.resolve(import.meta.dirname, "..");
const out = process.argv[2] ? path.resolve(process.argv[2]) : path.join(root, "dist", "artifact");
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, "index.html"), withoutReports(fs.readFileSync(path.join(root, "index.html"), "utf8")));
for (const f of ["listener-words.js", "student-guide.html", "teacher-guide.html"]) fs.copyFileSync(path.join(root, f), path.join(out, f));
console.log((process.argv[2] ? out : "dist/artifact") + ": index.html, listener-words.js, student-guide.html, teacher-guide.html written");
