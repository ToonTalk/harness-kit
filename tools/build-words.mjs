// Builds listener-words.js, the Listener's word list, from the CMU Pronouncing Dictionary in vendor/cmudict.
// For each word it keeps only what the Listener needs: the stress of each syllable (one digit per syllable:
// 1 = main stress, 2 = some stress, 0 = none) and the word's rhyme, the sounds from its last stressed vowel to its end.
// Only real words are kept: those in the ENABLE word list (vendor/enable, public domain, no names),
// and short words with an apostrophe (don't, fox's).
// Usage: node tools/build-words.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const here = p => fileURLToPath(new URL(p, import.meta.url));
const lines = readFileSync(here("../vendor/cmudict/cmudict.dict"), "utf8").split(/\r?\n/);
const enable = new Set(readFileSync(here("../vendor/enable/enable1.txt"), "utf8").split(/\r?\n/));
const words = new Map();   // word -> [ [stress, rhyme], ... ] in the dictionary's order
for (const raw of lines) {
  const line = raw.replace(/#.*$/, "").trim();
  if (!line) continue;
  const [head, ...phones] = line.split(/\s+/);
  const word = head.replace(/\(\d+\)$/, "");
  if (!/^[a-z][a-z']*$/.test(word) || word.length > 12) continue;
  if (word.includes("'") ? word.length > 9 : !enable.has(word) && !["a", "i", "o"].includes(word)) continue;   // ENABLE has no one-letter words
  const vowels = phones.map((p, i) => ({ p, i })).filter(x => /\d$/.test(x.p));
  if (!vowels.length) continue;
  const stress = vowels.map(v => v.p.slice(-1)).join("");
  const last = vowels.filter(v => /[12]$/.test(v.p)).pop() || vowels[vowels.length - 1];
  const rhyme = phones.slice(last.i).map(p => p.replace(/\d$/, "")).join(" ");
  const list = words.get(word) || [];
  if (list.length < 2 && !list.some(x => x[0] === stress && x[1] === rhyme)) list.push([stress, rhyme]);
  words.set(word, list);
}
// Rhymes are shared by many words, so each is kept once and named by its number.
const rhymeCount = new Map();
for (const list of words.values()) for (const [, r] of list) rhymeCount.set(r, (rhymeCount.get(r) || 0) + 1);
const rhymes = [...rhymeCount.keys()].sort((a, b) => rhymeCount.get(b) - rhymeCount.get(a));
const rhymeIndex = new Map(rhymes.map((r, i) => [r, i]));
// Words are sorted and front-coded: each line says how many letters it shares with the word before it.
const sorted = [...words.keys()].sort();
let prev = "";
const out = [];
for (const w of sorted) {
  let k = 0;
  while (k < prev.length && k < w.length && k < 35 && prev[k] === w[k]) k++;
  out.push(k.toString(36) + w.slice(k) + " " + words.get(w).map(([s, r]) => s + "." + rhymeIndex.get(r).toString(36)).join(" "));
  prev = w;
}
const notice = "Word sounds from the CMU Pronouncing Dictionary, Copyright (C) 1993-2015 Carnegie Mellon University. All rights reserved. " +
  "Redistributed under its BSD-style license (vendor/cmudict/LICENSE): THIS SOFTWARE IS PROVIDED BY CARNEGIE MELLON UNIVERSITY \"AS IS\" AND ANY EXPRESSED OR IMPLIED WARRANTIES ARE DISCLAIMED. " +
  "Words chosen with the ENABLE word list (public domain).";
// Each sound is kept as one letter: the dictionary's 39 sounds, in this order.
const PHONES = "AA AE AH AO AW AY B CH D DH EH ER EY F G HH IH IY JH K L M N NG OW OY P R S SH T TH UH UW V W Y Z ZH".split(" ");
const LETTERS = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLM";
const short = r => r.split(" ").map(p => { const i = PHONES.indexOf(p); if (i < 0) throw new Error("unknown sound " + p); return LETTERS[i]; }).join("");
const data = { notice, phones: PHONES.join(" "), rhymes: rhymes.map(short).join("|"), words: out.join("\n") };
const js = "// " + notice + "\n// Built by tools/build-words.mjs. Each word: letters shared with the word before (base 36), the rest of the word, then for each way to say it: stress digits, a dot, and its rhyme's number (base 36). A rhyme is one letter per sound: a-z then A-M, for the sounds in phones, in order.\n" +
  "(function (G) { G.HK_WORDS = " + JSON.stringify(data) + "; })(typeof globalThis !== \"undefined\" ? globalThis : window);\n";
writeFileSync(here("../listener-words.js"), js);
console.log(words.size + " words, " + rhymes.length + " rhymes, " + Math.round(js.length / 1024) + " KB");
