// Tests for Harness Kit's model layer. Run with: node tests/run.mjs
// They load the hk-model script out of index.html, so they test what the page really runs.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const html = readFileSync(fileURLToPath(new URL("../index.html", import.meta.url)), "utf8");
const src = /<script id="hk-model">([\s\S]*?)<\/script>/.exec(html)[1];
const net = { calls: [], answer: () => ({ status: 500, body: {} }) };   // a stand-in for the network: the tests never call a real model
const box = { console, setTimeout, clearTimeout, AbortController, atob, Blob, fetch: async (url, init) => {
  const call = { url, headers: init.headers, body: JSON.parse(init.body) };
  net.calls.push(call);
  const a = net.answer(call), text = typeof a.body === "string" ? a.body : JSON.stringify(a.body);
  return { ok: a.status >= 200 && a.status < 300, status: a.status, text: async () => text };
} };
box.btoa = btoa;
vm.createContext(box);
vm.runInContext(readFileSync(fileURLToPath(new URL("../listener-words.js", import.meta.url)), "utf8"), box);   // the Listener's word list
vm.runInContext(src, box);
const HK = box.HK;

let pass = 0, fail = 0;
function ok(cond, name) { if (cond) pass++; else { fail++; console.log("FAIL  " + name); } }
function eq(a, b, name) { ok(JSON.stringify(a) === JSON.stringify(b), name + "  got " + JSON.stringify(a) + "  wanted " + JSON.stringify(b)); }
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const look = s => s.cast.map(c => c.color + " " + c.species + (c.wears.length ? " +" + c.wears.map(w => w.color + " " + w.thing).join("+") : "")).join(" & ");

// ---------------- the Sketcher reads descriptions
{
  const P = (t, seed) => HK.parseDescription(t, mulberry32(seed || 1));
  let s = P("Pip, a small orange fox wearing a blue scarf, stands on a green hill flying a red kite.");
  eq(look(s), "orange fox +blue scarf", "color before the thing");
  eq(s.props.map(p => p.color + " " + p.thing), ["red kite"], "prop with its color");
  eq(s.place, "hill", "place");
  eq(s.madeUp, [], "nothing made up when all is said");

  s = P("A fox with a blue scarf.");
  ok(s.cast[0].colorSaid === false, "blue belongs to the scarf, not the fox");
  eq(s.madeUp, ["the fox's color"], "says what it made up");

  s = P("The fox is purple and has a yellow hat.");
  eq(look(s), "purple fox +yellow hat", "color after the animal");

  s = P("A fox with orange fur and a bright blue wool scarf at night");
  eq(look(s), "orange fox +blue scarf", "fur, and a word between color and thing");
  eq(s.time, "night", "time");

  s = P("Pip flies the kite on the beach.");
  ok(s.cast.length === 1 && s.cast[0].speciesSaid === false, "no animal named: one is made up");
  ok(s.madeUp.includes("which animal to draw"), "and it says so");

  s = P("A green rabbit in a red hat and a pink bear with purple glasses build a boat by the river.");
  eq(look(s), "green rabbit +red hat & pink bear +purple glasses", "two animals, each with its own things");
  eq(s.place, "river", "river");

  s = P("Two bunnies and some foxes, the fox's scarf is grey");
  eq(s.cast.map(c => c.species), ["rabbit", "fox"], "plurals, aliases, possessives");
  eq(s.cast[1].wears[0].color, "gray", "grey means gray");

  const a = look(P("a fox", 5)), b = look(P("a fox", 6)), c = look(P("a fox", 5));
  ok(a === c, "same seed, same picture");
  ok([5, 6, 7, 8, 9].map(k => look(P("a fox", k))).some(v => v !== a), "different seeds can differ");

  for (const sp of HK.ANIMALS) {
    const sc = P("a red " + sp + " with a blue scarf, a green hat, yellow glasses, a pink bow, a purple cape, an orange backpack, brown boots and a white crown, with " + Object.keys(HK.PROPS).slice(0, 5).join(" and "));
    const svg = HK.sceneSVG(sc);
    ok(svg.startsWith("<svg") && svg.endsWith("</svg>") && !/NaN|undefined/.test(svg), "draws a " + sp);
  }
  for (const place of ["meadow", "hill", "forest", "beach", "mountain", "snow", "city", "room", "river", "cave"]) for (const time of ["", "night", "sunset", "rain"]) {
    const svg = HK.sceneSVG(P("a red fox in the " + place + " " + time + " with " + Object.keys(HK.PROPS).slice(5).join(" ")));
    ok(!/NaN|undefined/.test(svg), "backdrop " + place + " " + time);
  }
  ok(/an orange fox wearing a blue scarf; also a red kite; on a hill\./.test(HK.describeScene(P("orange fox, blue scarf, red kite, hill"))), "describes a scene in words");
}

// ---------------- the page
const L1 = HK.levelById("hero");
{
  const h = HK.starterHarness(L1), run = HK.newRun(L1);
  let page = HK.buildPage(h, L1, run);
  eq(page.parts.map(p => p.id), ["tools", "book", "recent", "dice", "job", "next", "how"], "starter page parts, with the dice at the first step");
  ok(page.text.includes("Page 6: WORDS MISSING, PICTURE MISSING"), "book progress");
  ok(!/NOTE:|LOOK/.test(page.text), "tools that are off are not listed");
  ok(page.text.endsWith("starts with WRITE, DRAW or DONE. It must be a new step for this book: do not repeat a step you already did, and do not copy an example. Write nothing else."), "how to answer names the tools");
  ok(page.words === HK.countWords(page.text), "counts its words");
  h.tools.note = true; h.tools.look = true; h.parts.notebook = true; h.parts.book = "off"; h.parts.recent = 0;
  page = HK.buildPage(h, L1, run);
  eq(page.parts.map(p => p.id), ["tools", "notebook", "dice", "job", "next", "how"], "parts follow the switches");
  run.steps.push({ n: 1, action: { tool: "write", n: 1, text: "Hi." }, result: "ok" });
  ok(!HK.buildPage(h, L1, run).parts.some(p => p.id === "dice"), "the dice are gone after the first step");
  run.steps.length = 0;

  // The dice
  const d1 = HK.rollDice(L1, mulberry32(4)), d1b = HK.rollDice(L1, mulberry32(4));
  eq(d1, d1b, "dice: the same seed rolls the same");
  ok(d1.cast.length === 1 && d1.cast[0].species === "fox" && HK.COLOR_NAMES.includes(d1.cast[0].color) && d1.cast[0].wears.length === 1 && d1.cast[0].wears[0].color !== d1.cast[0].color && d1.hat === "", "dice: a fox, a color, and one thing to wear in another color");
  const looks = new Set([1, 2, 3, 4, 5, 6, 7, 8].map(n => JSON.stringify(HK.rollDice(L1, mulberry32(n)).cast[0])));
  ok(looks.size >= 6, "dice: different books, different foxes (" + looks.size + " of 8)");
  const coats = new Set(Array.from({ length: 300 }, (_, n) => HK.rollDice(L1, mulberry32(n + 1)).cast[0].color));
  ok(!coats.has("red") && coats.size === HK.COLOR_NAMES.length - 1, "dice: never a red fox (a red fox is painted orange), every other color can come up", [...coats]);
  const clothes = new Set(Array.from({ length: 300 }, (_, n) => HK.rollDice(L1, mulberry32(n + 1)).cast[0].wears[0].color));
  ok(clothes.has("red"), "dice: what the fox wears can still be red");
  const d2 = HK.rollDice(HK.levelById("friends"), mulberry32(2)), d3 = HK.rollDice(HK.levelById("hat"), mulberry32(3));
  eq(d2.cast.map(c => c.species), ["rabbit", "bear"], "dice: level 2 rolls for both animals");
  ok(d3.cast[0].species === "cat" && !d3.cast[0].wears.length && d3.hat && d3.hat !== d3.cast[0].color, "dice: level 3 rolls the cat and its hat");
  eq(HK.diceText({ cast: [{ species: "fox", color: "green", wears: [{ thing: "boots", color: "orange" }] }], hat: "" }), "The dice say how the fox looks: a green fox wearing orange boots.", "dice: in words");
  eq(HK.diceText({ cast: [{ species: "rabbit", color: "red", wears: [{ thing: "hat", color: "blue" }] }, { species: "bear", color: "orange", wears: [{ thing: "scarf", color: "pink" }] }], hat: "" }), "The dice say how the rabbit and the bear look: a red rabbit wearing a blue hat and an orange bear wearing a pink scarf.", "dice: two animals in words");
  eq(HK.diceText({ cast: [{ species: "cat", color: "blue", wears: [] }], hat: "red" }), "The dice say how the cat looks: a blue cat. The hat it finds on page 4 is a red hat.", "dice: the cat and its hat in words");
  const dp = HK.buildPage(HK.starterHarness(L1), L1, HK.newRun(L1, { rng: mulberry32(4) })).text;
  ok(dp.includes("THE DICE\n" + HK.diceText(d1) + "\n\nYOUR JOB\n"), "dice: on the page just before the job");
  ok(HK.parseDescription(HK.diceText(d1).split(": ")[1], mulberry32(1)).madeUp.length === 0, "dice: the Sketcher draws the dice's words without making anything up");
  ok(/NOTE: <something/.test(page.text) && /LOOK <page number>/.test(page.text) && /YOUR NOTEBOOK\n\(empty\)/.test(page.text) && /WRITE, DRAW, NOTE, LOOK or DONE/.test(page.text), "tools and empty notebook listed");
}

// ---------------- reading replies
{
  const h = HK.starterHarness(L1), A = t => HK.parseAction(t, h, L1);
  eq([A("WRITE 2: Pip ran.").tool, A("WRITE 2: Pip ran.").n, A("WRITE 2: Pip ran.").text], ["write", 2, "Pip ran."], "plain WRITE");
  eq(A("**DRAW PAGE 3:** \"an orange fox\"").text, "an orange fox", "markdown, PAGE and quotes");
  eq(A("Sure! Here is my step.\nDRAW 1 - a fox\nWRITE 2: more").extra, 1, "the first tool wins, extras counted");
  eq(A("Write 4: Lower case with a colon.").tool, "write", "lower case with a colon");
  eq(A("DONE").tool, "done", "DONE");
  eq(A("Done.").tool, "done", "Done.");
  ok(!A("I am done with page 1 and note that it is good.").tool, "prose is not a tool");
  ok(/no tool/.test(A("I think the fox should be blue.").error), "no tool found");
  ok(/no NOTE tool/.test(A("NOTE: Pip is blue").error), "a tool that is off");
  ok(/page number from 1 to 6/.test(A("WRITE 9: too far").error), "page out of range");
  ok(/needs some words/.test(A("DRAW 2:").error), "nothing to draw");
  eq(A("WRITE 1:\nOnce there was a fox.").text, "Once there was a fox.", "words on the next line");
  h.tools.look = true;
  eq([A("LOOK 3").tool, A("LOOK 3").n], ["look", 3], "LOOK");
}

// ---------------- every tool in a reply (h.loop.everyTool)
{
  const h = HK.starterHarness(L1), As = t => HK.parseActions(t, h, L1);
  eq(As("WRITE 1: A fox.\nDRAW 1: An orange fox.\nDONE").map(a => a.tool + a.n), ["write1", "draw1", "done0"], "every tool line, in order");
  eq(As("Sure!\nWRITE 2: Pip ran.").length, 1, "one tool is one action");
  ok(/no tool/.test(As("I think the fox is blue.")[0].error), "no tool found, every-tool mode");
  ok(/page number/.test(As("WRITE 1: ok\nWRITE 9: too far")[1].error) && !As("WRITE 1: ok\nWRITE 9: too far")[0].error, "each tool checked on its own");
  eq(As(Array.from({ length: 15 }, (_, i) => "WRITE 1: v" + i).join("\n")).length, HK.MAX_TOOLS, "at most MAX_TOOLS");
  eq(HK.MAX_TOOLS, 12, "MAX_TOOLS is 12");
  ok(!/one tool or several/.test(HK.buildPage(h, L1, HK.newRun(L1)).text) && /Reply with ONE line/.test(HK.buildPage(h, L1, HK.newRun(L1)).text), "off: the page asks for one tool");
  h.loop.everyTool = true;
  const page = HK.buildPage(h, L1, HK.newRun(L1)).text;
  ok(/one tool or several, one on each line/.test(page) && /one line for each tool you use/.test(page), "on: the page says several tools may be used");
  ok(/What is your next step\?/.test(page), "the how line still starts the same way");
  // a step with three tools: all done, recorded, and listed on the next page
  const run = HK.newRun(L1), model = async () => ({ text: "WRITE 1: The fox flew.\nDRAW 1: An orange fox with a kite.\nNOTE: hi", model: "test" });
  await HK.step(run, h, L1, { model, rng: mulberry32(1) });
  const st = run.steps[0];
  eq(st.actions.map(d => d.action.tool), ["write", "draw", "note"], "every tool recorded on the step");
  ok(run.book.pages[0].words === "The fox flew." && HK.hasPic(run.book.pages[0]), "write and draw both done");
  ok(/no NOTE tool/.test(st.actions[2].result), "a tool that is off says so, the others still run");
  ok(!/Only the first tool/.test(st.result), "no 'only the first tool' note");
  const next = HK.buildPage(h, L1, run).text;
  ok(/You already did: WRITE 1: The fox flew\.[\s\S]*You already did: DRAW 1: An orange fox/.test(next), "the next page lists each tool");
  // DONE in the middle stops the rest; with the done check it does not end the run
  const r2 = HK.newRun(L1), m2 = async () => ({ text: "WRITE 1: A.\nDONE\nWRITE 2: B.", model: "test" });
  await HK.step(r2, h, L1, { model: m2, rng: mulberry32(1) });
  ok(r2.status === "done" && !r2.book.pages[1].words, "DONE ends the run and stops the tools after it");
  h.loop.doneCheck = true;
  const r3 = HK.newRun(L1);
  await HK.step(r3, h, L1, { model: m2, rng: mulberry32(1) });
  ok(r3.status === "ready" && r3.book.pages[1].words === "B.", "with the done check, DONE too early is refused and the next tool still runs");
  ok(/every tool in a reply/.test(HK.harnessSummary(h, L1)), "summary names the switch");
}

// ---------------- whole runs with the scripted stand-in
async function play(level, h, seed) {
  const rng = mulberry32(seed), run = HK.newRun(level, { rng }), model = HK.scriptedModel({ rng });
  while (run.status === "ready") await HK.step(run, h, level, { model, rng });
  return run;
}
{
  // The starter harness: the book is finished but the hero changes.
  const h = HK.starterHarness(L1);
  let failed = 0;
  for (const seed of [1, 2, 3, 4, 5]) {
    const run = await play(L1, h, seed), c = HK.inspect(run.book, L1);
    ok(run.status === "done" && run.steps.length === 12 && run.endedBy === "kit", "starter: the loop stops it after 12 steps (seed " + seed + ")");
    ok(c[0].ok && c[1].ok, "starter: every page has words and a picture");
    if (!c[2].ok) failed++;
  }
  ok(failed === 5, "starter: the hero changes in all 5 runs (" + failed + ")");

  // A notebook, the Note tool and a job that asks for a note: the hero stays the same.
  const g = HK.starterHarness(L1);
  g.tools.note = true; g.parts.notebook = true; g.job += "\nFirst write a note that says exactly how the hero looks. Use those words in every picture.";
  let passed = 0;
  for (const seed of [1, 2, 3]) {
    const run = await play(L1, g, seed), c = HK.inspect(run.book, L1);
    if (c.every(x => x.ok)) passed++;
    ok(run.book.notes.length === 1, "one note written");
    ok(run.steps[5].page.text.includes("1. Pip is " + HK.diceText(run.book.dice).split(": ")[1]), "the dice are in the note on later pages");
  }
  ok(passed === 3, "with a notebook the hero stays the same (" + passed + " of 3)");
  eq(HK.harnessSummary(g, L1), "last 1 step, notebook, Note, job rewritten", "harness summary");

  // With the loop's own stop switched off, the AI has to say DONE.
  const own = HK.starterHarness(L1); own.loop.stopWhenComplete = false;
  const ro = await play(L1, own, 1);
  ok(ro.status === "done" && ro.steps.length === 13 && ro.endedBy === "ai", "without the loop's stop: 12 steps and DONE");
  eq(HK.harnessSummary(own, L1), "last 1 step, stops only on DONE", "summary says the stop is off");
  // With the "missing first" line off as well as the book list, the stand-in follows its last step.
  const bare = HK.starterHarness(L1); bare.parts.next = false; bare.parts.book = "off";
  const rb = await play(L1, bare, 2);
  ok(rb.status === "done" && rb.steps.length === 12, "no book list: the last step is enough for the stand-in");

  // The Note tool without the notebook on the page: notes are written but never read.
  const n = HK.starterHarness(L1);
  n.tools.note = true; n.job += "\nWrite a note first.";
  let run = await play(L1, n, 1);
  ok(run.book.notes.length === 0, "the stand-in only notes when it can see a notebook");
  run.book.notes.push("x");
  ok(HK.runNotes(run, n).some(t => /never read them/.test(t)), "run note: notes never read");

  // With no book list and no last steps the AI cannot tell where it is: the loop has to stop it.
  const lost = HK.starterHarness(L1);
  lost.parts.book = "off"; lost.parts.recent = 0;
  run = await play(L1, lost, 1);
  ok(run.status === "out" && run.steps.length === 20 && run.steps.every(s => s.action.tool === "write" && s.action.n === 1), "lost: writes page 1 until the steps run out");
  ok(HK.runNotes(run, lost).some(t => /steps ran out/.test(t)), "run note: steps ran out");

  // The done check sends the AI back.
  const early = HK.starterHarness(L1);
  early.loop.doneCheck = true;
  const r2 = HK.newRun(L1);
  await HK.step(r2, early, L1, { model: async () => ({ text: "DONE" }) });
  ok(r2.status === "ready" && /page 1 has no words/.test(r2.notDone), "done check: not finished");
  ok(HK.buildPage(early, L1, r2).parts.some(p => p.id === "check"), "done check: the page says what is missing");
  early.loop.doneCheck = false;
  await HK.step(r2, early, L1, { model: async () => ({ text: "DONE" }) });
  ok(r2.status === "done", "without the check, DONE is believed");

  // A failing model leaves the run ready, with the error to show.
  const r3 = HK.newRun(L1);
  let threw = false;
  try { await HK.step(r3, early, L1, { model: async () => { const e = new Error("no key"); e.kind = "auth"; throw e; } }); } catch (e) { threw = true; }
  ok(threw && r3.status === "ready" && r3.error === "no key" && !r3.steps.length, "model error keeps the run ready");

  // Look tells the truth about a picture.
  const lk = HK.starterHarness(L1); lk.tools.look = true;
  const r4 = HK.newRun(L1), script = ["DRAW 1: a fox with a scarf", "LOOK 1", "LOOK 2"];
  for (const t of script) await HK.step(r4, lk, L1, { model: async () => ({ text: t }), rng: mulberry32(3) });
  ok(/^Picture 1 shows: an? \w+ fox wearing an? \w+ scarf; in a meadow\.$/.test(r4.steps[1].result), "Look says what was drawn: " + r4.steps[1].result);
  eq(r4.steps[2].result, "Page 2 has no picture yet.", "Look at nothing");
  eq(r4.steps[0].result, "Picture 1 is drawn.", "Draw does not say what it made up");
  for (const t of ["DRAW 1: a fox with a scarf", "WRITE 1: Hello.\nDRAW 1: a fox", "WRITE 1: Hello."]) await HK.step(r4, lk, L1, { model: async () => ({ text: t }), rng: mulberry32(3) });
  ok(/already drawn from exactly those words/.test(r4.steps[3].result), "the same DRAW again changes nothing");
  ok(/rest of your reply was thrown away/.test(r4.steps[4].result), "says the second tool was dropped");
  ok(/already has exactly those words/.test(r4.steps[5].result), "the same WRITE again changes nothing");
  const nh = HK.starterHarness(L1); nh.tools.note = true;
  for (const x of ["NOTE: The fox is green.", "NOTE: The fox is green."]) await HK.step(r4, nh, L1, { model: async () => ({ text: x }) });
  ok(r4.book.notes.length === 1 && /already has exactly that line. Nothing changed./.test(r4.steps[r4.steps.length - 1].result), "the same NOTE again changes nothing");
  ok(/\n\nFirst thing missing: the words for page 2\.\n\nWhat is your next step\?/.test(HK.buildPage(lk, L1, r4).text), "the first thing missing comes just before the last instruction");
  lk.parts.next = false;
  ok(!/First thing missing/.test(HK.buildPage(lk, L1, r4).text), "and it can be switched off");
}

// ---------------- the Inspector at each level
function bookOf(level, descs) {
  const run = HK.newRun(level);
  run.book.dice = null;   // these check the Inspector without dice: the look most pictures share
  descs.forEach((d, i) => { run.book.pages[i].words = "w"; if (d) { run.book.pages[i].scene = HK.parseDescription(d, mulberry32(i + 1)); } });
  return run.book;
}
{
  const hero = "a purple fox with a yellow scarf";
  let c = HK.inspect(bookOf(L1, Array(6).fill(hero)), L1);
  ok(c.every(x => x.ok), "level 1: six same heroes pass");
  c = HK.inspect(bookOf(L1, [hero, hero, "a purple fox", hero, "a gray fox with a yellow scarf", "a kite in the sky"]), L1);
  ok(!c[2].ok && c[2].detail.some(d => /Picture 3: the fox has no scarf/.test(d)) && c[2].detail.some(d => /Picture 5: the fox is gray, not purple/.test(d)) && c[2].detail.some(d => /Picture 6 has no fox/.test(d)), "level 1: says what differs: " + c[2].detail.join(" | "));
  c = HK.inspect(bookOf(L1, [hero, hero, hero, hero, hero, ""]), L1);
  ok(!c[1].ok && !c[2].ok, "level 1: a missing picture fails");

  const L2 = HK.levelById("friends"), r = "a green rabbit with a red hat", b = "a pink bear with blue boots";
  c = HK.inspect(bookOf(L2, [r, r + " and " + b, r + " and " + b, r, r + " and " + b, r, r, r]), L2);
  ok(c.every(x => x.ok), "level 2: hero and friend pass: " + c.map(x => x.ok));
  c = HK.inspect(bookOf(L2, [r, r + " and " + b, r + " and a pink bear with red boots", r, r + " and " + b, r, r, r]), L2);
  ok(c[2].ok && !c[3].ok && c[3].detail.some(d => /the boots is red, not blue|boots/.test(d)), "level 2: friend's boots change");
  c = HK.inspect(bookOf(L2, Array(8).fill(r)), L2);
  ok(c[2].ok && !c[3].ok, "level 2: no friend");

  const L3 = HK.levelById("hat"), cat = "a blue cat", hat = "a blue cat with a red hat";
  c = HK.inspect(bookOf(L3, [cat, cat, cat, hat, hat, hat, hat, hat]), L3);
  ok(c.every(x => x.ok), "level 3: the hat arrives on page 4: " + c.map(x => x.ok));
  c = HK.inspect(bookOf(L3, [cat, hat, cat, hat, cat, hat, "a blue cat with a green hat", hat]), L3);
  ok(c[2].ok && !c[3].ok && c[3].detail.length === 3, "level 3: hat too early, missing, wrong color: " + c[3].detail.join(" | "));
}

// ---------------- real pictures: a picture maker and a Looker in place of the Sketcher
{
  // What a looker says is read with nothing made up.
  let s = HK.parseDescription("A fox with a scarf stands on a hill.", null, { seen: true });
  ok(s.cast[0].color === "" && s.cast[0].wears[0].color === "" && !s.madeUp.length, "seen: an unnamed color stays unknown");
  eq(HK.castPhrase(s.cast[0]), "a fox wearing a scarf", "a phrase for a look with no colors");
  s = HK.parseDescription("A red kite in the sky.", null, { seen: true });
  ok(s.cast.length === 0, "seen: no animal is made up");
  s = HK.parseDescription("The picture shows a lavender fox wearing a yellow scarf, holding a red kite on a grassy hill.", null, { seen: true });
  eq(look(s), "purple fox +yellow scarf", "seen: a looker's sentence");

  const realRun = () => HK.newRun(L1, { pictures: "real" });
  const h = HK.starterHarness(L1);
  let page = HK.buildPage(h, L1, realRun()).text;
  ok(/The picture maker has not read the story/.test(page) && !/Animals: fox/.test(page), "real: the tool list does not list the Sketcher's words");
  ok(/Animals: fox/.test(HK.buildPage(h, L1, HK.newRun(L1)).text), "sketcher: it still does");

  async function playReal(hh, seed, extra) {
    const rng = mulberry32(seed), sp = HK.scriptedPictures(rng), run = realRun();
    let looks = 0;
    const deps = Object.assign({ model: HK.scriptedModel({ rng }), rng, painter: sp.painter, looker: async (src, o) => { looks++; return sp.looker(src, o); } }, extra || {});
    while (run.status === "ready") await HK.step(run, hh, L1, deps);
    return { run, deps, looks: () => looks };
  }
  // The starter harness with real pictures: finished, not yet looked at, and the hero changes.
  let r = await playReal(h, 1);
  ok(r.run.status === "done" && r.run.steps.length === 12 && r.run.pics === 6, "real: the starter finishes with 6 pictures made");
  ok(r.run.book.pages.every(p => p.img && !p.scene && !p.seen && /^A picture for a children's picture book/.test(p.told)), "real: each page holds a picture and what the maker was told");
  ok(HK.needsLook(r.run.book) && r.looks() === 0, "real: nothing is looked at during the run");
  let c = HK.inspect(r.run.book, L1);
  ok(c[1].ok && !c[2].ok && c[2].detail.some(d => /Looker could not say what is in picture 1/.test(d)), "real: before the Looker has looked, the hero cannot be checked");
  await HK.lookAtAll(r.run.book, r.deps);
  ok(!HK.needsLook(r.run.book) && r.looks() === 6, "real: the Looker looks at each picture once");
  c = HK.inspect(r.run.book, L1);
  ok(c[0].ok && c[1].ok && !c[2].ok && c[2].detail.some(d => /^Picture \d, as the Looker described it: the fox/.test(d)), "real: the hero changes, in the Looker's words: " + c[2].detail.join(" | "));
  // What a Looker says of a real picture (from a saved book, 6 December 2026): drawn boots called "shoes", an unnamed "animal"
  const shoes = HK.parseDescription("The picture shows a blue rabbit wearing green shoes, sitting on wooden planks. Next to it is a yellow bear wearing a gray hard hat.", null, { seen: true });
  eq(shoes.cast.map(c => c.species + ":" + c.color + ":" + c.wears.map(w => w.color + " " + w.thing).join()), ["rabbit:blue:green boots", "bear:yellow:gray hat"], "Looker's words: shoes are boots");
  const unnamedAnimal = HK.parseDescription("A blue rabbit and a yellow animal are sitting in a red boat. The yellow animal wears a gray hat, and the blue rabbit wears nothing.", null, { seen: true });
  ok(!unnamedAnimal.cast.find(c => c.species === "rabbit").wears.length, "Looker's words: a hat on an unnamed animal is not given to the rabbit", unnamedAnimal.cast);
  ok(HK.parseDescription("A green animal waves.", () => 0).cast.every(c => c.species !== "animal"), "the AI's own words: \"animal\" is nothing to draw");
  ok(/even if the thing is partly hidden/.test(HK.LOOK_QUESTION) && /by its kind/.test(HK.LOOK_QUESTION), "the Looker is asked to name each animal's kind, and partly hidden things");
  await HK.lookAtAll(r.run.book, r.deps);
  ok(r.looks() === 6, "real: looking again asks nothing new");

  // The notebook harness keeps the hero the same with real pictures too.
  const g = HK.starterHarness(L1);
  g.tools.note = true; g.parts.notebook = true; g.job += "\nFirst write a note that says exactly how the hero looks. Use those words in every picture.";
  r = await playReal(g, 2);
  await HK.lookAtAll(r.run.book, r.deps);
  c = HK.inspect(r.run.book, L1);
  ok(c.every(x => x.ok), "real: with a notebook the hero stays the same: " + c[2].detail.join(" | "));

  // The Look tool asks the Looker, once for each picture.
  const lk = HK.starterHarness(L1); lk.tools.look = true;
  const sp = HK.scriptedPictures(mulberry32(5));
  let looks = 0;
  const waits = [];
  const deps = { rng: mulberry32(5), painter: sp.painter, looker: async src => { looks++; return sp.looker(src); }, onWait: run => waits.push(run.status) };
  const say = async (run, t, d) => HK.step(run, lk, L1, Object.assign({}, d || deps, { model: async () => ({ text: t }) }));
  let run = realRun();
  for (const t of ["DRAW 1: a fox with a scarf", "LOOK 1", "LOOK 1", "LOOK 2", "DRAW 1: a fox with a scarf", "DRAW 1: a green fox", "LOOK 1"]) await say(run, t);
  ok(/^Picture 1 shows: The picture shows an? \w+ fox wearing an? \w+ scarf/.test(run.steps[1].result), "real: Look gives the Looker's words: " + run.steps[1].result);
  eq(run.steps[2].result, run.steps[1].result, "real: a second look gives the same answer");
  eq(run.steps[3].result, "Page 2 has no picture yet.", "real: Look at nothing");
  ok(/already drawn from exactly those words/.test(run.steps[4].result) && run.pics === 2, "real: the same DRAW again makes no new picture");
  ok(/green fox/.test(run.steps[6].result) && looks === 2, "real: a new picture is looked at afresh (" + looks + " looks)");
  eq(waits, ["painting", "looking", "looking", "looking", "painting", "painting", "looking"], "real: the run says when a step may wait for a picture or a look");

  // A picture the maker will not make is the AI's problem; anything else stops the run.
  run = realRun();
  const refuse = async () => { const e = new Error("It would not."); e.kind = "no_image"; throw e; };
  await say(run, "DRAW 1: a fox", { painter: refuse });
  ok(run.steps.length === 1 && /made no picture from those words\. It would not\./.test(run.steps[0].result) && !HK.hasPic(run.book.pages[0]), "real: a refused picture is told to the AI");
  let threw = false;
  try { await say(run, "DRAW 1: a fox", { painter: async () => { const e = new Error("no key"); e.kind = "auth"; throw e; } }); } catch (e) { threw = true; }
  ok(threw && run.status === "ready" && run.steps.length === 1 && run.error === "no key" && run.errorWho === "painter", "real: a picture maker that cannot be reached stops the run");
  threw = false;
  try { await say(run, "DRAW 1: a fox", {}); await say(run, "DRAW 2: a fox", { painter: null }); } catch (e) { threw = true; }
  ok(threw && /No picture maker is connected/.test(run.error), "real: no picture maker connected");

  // A Looker that fails leaves the picture unseen, and can be asked again.
  r = await playReal(g, 3);
  let bad = 0;
  await HK.lookAtAll(r.run.book, { looker: async src => { if (bad++ === 0) throw new Error("The Looker is busy."); return r.deps.looker(src); } });
  c = HK.inspect(r.run.book, L1);
  ok(HK.needsLook(r.run.book) && !c[2].ok && c[2].detail.some(d => /Looker could not say what is in picture \d\. The Looker is busy\./.test(d)), "real: a failed look is reported: " + c[2].detail.join(" | "));
  await HK.lookAtAll(r.run.book, r.deps);
  ok(!HK.needsLook(r.run.book) && HK.inspect(r.run.book, L1).every(x => x.ok), "real: asking the Looker again mends it");
  let stopped = false;
  r.run.book.pages[0].seen = null;
  try { await HK.lookAtAll(r.run.book, { looker: async () => { const e = new Error("Stopped."); e.kind = "stopped"; throw e; } }); } catch (e) { stopped = e.kind === "stopped"; }
  ok(stopped && !r.run.book.pages[0].seen, "real: a stop while looking is passed on");
}

// ---------------- the picture makers' and lookers' requests (to a stand-in network)
{
  const B = "A".repeat(300);
  eq(HK.findImage({ output_image: { data: B, mime_type: "image/jpeg" } }), "data:image/jpeg;base64," + B, "finds a picture: output_image");
  eq(HK.findImage({ steps: [{ type: "thought" }, { type: "model_output", content: [{ type: "text", text: "Here." }, { type: "image", data: B }] }] }), "data:image/png;base64," + B, "finds a picture: in a step");
  eq(HK.findImage({ candidates: [{ content: { parts: [{ text: "x" }, { inlineData: { mimeType: "image/webp", data: B } }] } }] }), "data:image/webp;base64," + B, "finds a picture: inlineData");
  eq(HK.findImage({ output_text: "No.", data: "short" }), "", "finds no picture where there is none");
  eq(HK.interactionText({ output_text: " A fox. " }), "A fox.", "words: output_text");
  eq(HK.interactionText({ steps: [{ type: "thought", content: [{ type: "text", text: "hm" }] }, { type: "model_output", content: [{ type: "text", text: "A fox." }] }] }), "A fox.", "words: in a step, without the thinking");

  eq(HK.pictureSetup({}), { maker: "sketcher", real: false, kind: "", provider: "", model: "", looker: "" }, "the Sketcher is the default");
  const G = { pictures: { maker: "gemini" } }, O = { pictures: { maker: "openai", models: { openai: "my-image-model" }, lookers: { openai: "my-eyes" } } };
  eq(HK.pictureSetup(G), { maker: "gemini", real: true, kind: "paint", provider: "gemini", model: HK.PICTURE_MODELS.gemini, looker: "gemini-3.5-flash-lite" }, "Gemini's default models");
  eq([HK.pictureSetup(O).model, HK.pictureSetup(O).looker], ["my-image-model", "my-eyes"], "any model names can be typed");
  ok(HK.makePainter({}, {}) === null && HK.makeLooker({}, {}) === null, "the Sketcher needs no picture maker");
  const keys = { gemini: "g-key", openai: "o-key" };
  const ask = async (fn, answer) => { net.calls.length = 0; net.answer = answer; try { return { out: await fn() }; } catch (e) { return { err: e }; } };

  // Gemini paints: the Interactions API first.
  let a = await ask(() => HK.makePainter(G, keys)("a green fox"), () => ({ status: 200, body: { output_image: { data: B, mime_type: "image/jpeg" } } }));
  let q = net.calls[0];
  ok(net.calls.length === 1 && /\/v1beta\/interactions$/.test(q.url) && q.headers["x-goog-api-key"] === "g-key" && q.headers["Api-Revision"] && q.body.model === HK.PICTURE_MODELS.gemini && q.body.response_format.type === "image", "Gemini paints: one call to the Interactions API");
  ok(q.body.input === HK.PICTURE_STYLE + "a green fox" && a.out.told === q.body.input && a.out.src === "data:image/jpeg;base64," + B && a.out.model === HK.PICTURE_MODELS.gemini, "Gemini paints: the kit's line, then the AI's words");
  // …and generateContent when that way is closed.
  a = await ask(() => HK.makePainter(G, keys)("a fox"), call => /interactions/.test(call.url) ? { status: 404, body: { error: { message: "not found" } } } : { status: 200, body: { candidates: [{ content: { parts: [{ inlineData: { mimeType: "image/png", data: B } }] } }] } });
  ok(net.calls.length === 2 && /gemini-nano-banana-2\.1:generateContent$/.test(net.calls[1].url) && net.calls[1].body.generationConfig.responseModalities[0] === "IMAGE" && a.out.src === "data:image/png;base64," + B, "Gemini paints: falls back to generateContent");
  a = await ask(() => HK.makePainter(G, keys)("a fox"), () => ({ status: 403, body: { error: { message: "API key not valid" } } }));
  ok(net.calls.length === 1 && a.err.kind === "auth" && a.err.who === "painter", "Gemini paints: a bad key is not tried twice");
  a = await ask(() => HK.makePainter(G, keys)("a fox"), () => ({ status: 200, body: { output_text: "I can't make that." } }));
  ok(net.calls.length === 1 && a.err.kind === "no_image" && /I can't make that/.test(a.err.message), "Gemini paints: no picture, with the reason: " + a.err.message);
  a = await ask(() => HK.makePainter(G, keys)("a fox"), () => ({ status: 404, body: { error: { message: "model not found" } } }));
  ok(net.calls.length === 2 && a.err.kind === "http" && /could not be found/.test(a.err.message), "Gemini paints: an unknown model is reported");
  a = await ask(() => HK.makePainter(G, {})("a fox"), () => ({ status: 200, body: {} }));
  ok(net.calls.length === 0 && a.err.kind === "auth", "Gemini paints: no key, no call");

  // OpenAI paints.
  a = await ask(() => HK.makePainter(O, keys)("a blue cat"), () => ({ status: 200, body: { data: [{ b64_json: B }] } }));
  q = net.calls[0];
  ok(net.calls.length === 1 && q.url === "https://api.openai.com/v1/images/generations" && q.headers.Authorization === "Bearer o-key", "OpenAI paints: the Images API");
  eq(q.body, { model: "my-image-model", prompt: HK.PICTURE_STYLE + "a blue cat", n: 1, size: "1536x1024", quality: "low", output_format: "jpeg" }, "OpenAI paints: what is asked for");
  eq(a.out.src, "data:image/jpeg;base64," + B, "OpenAI paints: the picture");
  a = await ask(() => HK.makePainter(O, keys)("a cat"), call => call.body.quality ? { status: 400, body: { error: { message: "Unknown parameter: 'quality'." } } } : { status: 200, body: { data: [{ b64_json: B }] } });
  ok(net.calls.length === 2 && !("size" in net.calls[1].body) && a.out.src === "data:image/png;base64," + B, "OpenAI paints: a model with other settings gets a plain request");
  a = await ask(() => HK.makePainter(O, keys)("a cat"), () => ({ status: 400, body: { error: { message: "Your request was rejected by the safety system." } } }));
  ok(net.calls.length === 1 && a.err.kind === "no_image", "OpenAI paints: a refused picture is the AI's to fix");
  a = await ask(() => HK.makePainter(O, keys)("a cat"), () => ({ status: 429, body: { error: { message: "slow down" } } }));
  ok(a.err.kind === "http" && a.err.status === 429 && a.err.who === "painter", "OpenAI paints: a busy maker stops the run");

  // The Lookers.
  const pic = "data:image/jpeg;base64," + B;
  a = await ask(() => HK.makeLooker(G, keys)(pic), () => ({ status: 200, body: { candidates: [{ content: { parts: [{ text: "A purple fox." }] } }] } }));
  q = net.calls[0];
  ok(net.calls.length === 1 && /gemini-3\.5-flash-lite:generateContent$/.test(q.url) && q.body.contents[0].parts[0].inlineData.data === B && q.body.contents[0].parts[0].inlineData.mimeType === "image/jpeg" && q.body.contents[0].parts[1].text === HK.LOOK_QUESTION, "Gemini looks: the picture, then the question");
  eq(a.out.text, "A purple fox.", "Gemini looks: the answer");
  a = await ask(() => HK.makeLooker(G, keys)(pic), call => /interactions/.test(call.url) ? { status: 200, body: { steps: [{ type: "model_output", content: [{ type: "text", text: "A gray fox." }] }] } } : { status: 400, body: { error: { message: "use interactions" } } });
  ok(net.calls.length === 2 && net.calls[1].body.input[1].type === "image" && net.calls[1].body.input[1].data === B && a.out.text === "A gray fox.", "Gemini looks: falls back to the Interactions API");
  a = await ask(() => HK.makeLooker(G, keys)(pic), () => ({ status: 400, body: { error: { message: "bad" } } }));
  ok(net.calls.length === 2 && a.err.kind === "http" && a.err.who === "looker", "Gemini looks: reports the first failure");
  a = await ask(() => HK.makeLooker(O, keys)(pic), () => ({ status: 200, body: { choices: [{ message: { content: "A blue cat with a red hat." } }] } }));
  q = net.calls[0];
  ok(q.body.model === "my-eyes" && q.body.messages[0].content[0].text === HK.LOOK_QUESTION && q.body.messages[0].content[1].image_url.url === pic && a.out.text === "A blue cat with a red hat.", "OpenAI looks: the question and the picture");
  // ---- an AI that draws in SVG
  const SVG = '<svg viewBox="0 0 320 220"><rect width="320" height="220" fill="#bde"/><circle cx="160" cy="120" r="40" fill="purple"/></svg>';
  let d = HK.svgFrom("Here you go:\n```svg\n" + SVG + "\n```\nMADE UP: **the fox's color (purple)**");
  ok(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox/.test(d.svg) && d.svg.endsWith("</svg>"), "svgFrom: takes the drawing and adds what an image needs");
  eq(d.madeUp, "the fox's color (purple)", "svgFrom: what it says it made up");
  eq(HK.svgFrom(SVG).madeUp, "", "svgFrom: no MADE UP line");
  let threwKind = "";
  try { HK.svgFrom("I can't draw."); } catch (e) { threwKind = e.kind; }
  eq(threwKind, "no_image", "svgFrom: no drawing");
  threwKind = "";
  try { HK.svgFrom("<svg><rect"); } catch (e) { threwKind = e.kind + ":" + /cut off/.test(e.message); }
  eq(threwKind, "no_image:true", "svgFrom: a drawing cut off");

  const S = { connection: "anthropic", pictures: { maker: "svg" } };
  eq(HK.pictureSetup(S), { maker: "svg", real: true, kind: "draw", provider: "anthropic", model: HK.DRAW_MODELS.anthropic, looker: HK.LOOK_MODELS.anthropic }, "drawing: follows the AI's maker");
  eq(HK.pictureSetup({ connection: "nano", pictures: { maker: "svg" } }).provider, "anthropic", "drawing: with Nano as the AI, Claude draws");
  eq(HK.pictureSetup({ connection: "anthropic", pictures: { maker: "svg", svgBy: "openai", svgModels: { openai: "my-drawer" } } }).model, "my-drawer", "drawing: another maker, any model");
  const ckeys = { anthropic: "a-key" };
  a = await ask(() => HK.makePainter(S, ckeys)("A purple fox with a yellow scarf."), () => ({ status: 200, body: { model: "claude-sonnet-5-5", stop_reason: "end_turn", content: [{ type: "text", text: SVG + "\nMADE UP: nothing" }] } }));
  q = net.calls[0];
  ok(q.url === "https://api.anthropic.com/v1/messages" && q.headers["x-api-key"] === "a-key" && q.body.model === HK.DRAW_MODELS.anthropic && q.body.max_tokens === 16000, "drawing: one call to Claude, with room for a drawing");
  eq(q.body.messages[0].content, HK.DRAW_ASK + "A purple fox with a yellow scarf.", "drawing: the kit's instructions, then the AI's words");
  ok(/^data:image\/svg\+xml;charset=utf-8,%3Csvg%20xmlns/.test(a.out.src) && a.out.kit === HK.DRAW_ASK && a.out.madeUp === "nothing" && a.out.model === "claude-sonnet-5-5", "drawing: an SVG picture, shown only as an image");
  a = await ask(() => HK.makePainter(S, ckeys)("a fox"), () => ({ status: 200, body: { stop_reason: "refusal", content: [{ type: "text", text: "" }] } }));
  ok(a.err.kind === "no_image" && /would not draw/.test(a.err.message) && a.err.who === "painter", "drawing: a refusal is the AI's to fix");
  a = await ask(() => HK.makePainter(S, ckeys)("a fox"), () => ({ status: 200, body: { content: [{ type: "text", text: "Sure! Here is a fox." }] } }));
  ok(a.err.kind === "no_image" && /no drawing/.test(a.err.message), "drawing: an answer with no drawing");
  a = await ask(() => HK.makePainter(S, {})("a fox"), () => ({ status: 200, body: {} }));
  ok(net.calls.length === 0 && a.err.kind === "auth" && a.err.who === "painter", "drawing: no key, no call");
  a = await ask(() => HK.makePainter({ pictures: { maker: "svg", svgBy: "gemini" } }, keys)("a fox"), () => ({ status: 200, body: { candidates: [{ content: { parts: [{ text: SVG }] } }] } }));
  ok(/gemini-4-hydrogen:generateContent$/.test(net.calls[0].url) && net.calls[0].body.generationConfig.maxOutputTokens === 16000 && /^data:image\/svg/.test(a.out.src), "drawing: Gemini draws too");

  // ---- Claude as the Looker
  const png = "data:image/png;base64," + B;
  a = await ask(() => HK.makeLooker(S, ckeys)(png), () => ({ status: 200, body: { content: [{ type: "text", text: "A purple fox wearing a yellow scarf." }] } }));
  q = net.calls[0];
  eq(q.body.messages[0].content[0], { type: "image", source: { type: "base64", media_type: "image/png", data: B } }, "Claude looks: the picture first");
  ok(q.body.messages[0].content[1].text === HK.LOOK_QUESTION && q.body.model === "claude-haiku-5-5" && a.out.text === "A purple fox wearing a yellow scarf.", "Claude looks: then the question");
  a = await ask(() => HK.makeLooker(S, ckeys)("data:image/svg+xml;charset=utf-8,%3Csvg%3E"), () => ({ status: 200, body: {} }));
  ok(net.calls.length === 0 && a.err.kind === "config" && a.err.who === "looker", "a Looker is never sent a drawing's code");

  // A whole book drawn by a stand-in drawing AI, and looked at by a stand-in Looker.
  {
    let n = 0;
    net.answer = call => {
      const c = call.body.messages[0].content;
      if (typeof c === "string") { n++; return { status: 200, body: { content: [{ type: "text", text: SVG + "\nMADE UP: the fox's color" }] } }; }
      return { status: 200, body: { content: [{ type: "text", text: "A purple fox with a yellow scarf on a hill." }] } };
    };
    const run = HK.newRun(L1, { pictures: "real" }), h = HK.starterHarness(L1), rng = mulberry32(9);
    run.book.dice = { cast: [{ species: "fox", color: "purple", wears: [{ thing: "scarf", color: "yellow" }] }], hat: "" };
    const deps = { model: HK.scriptedModel({ rng }), rng, painter: HK.makePainter(S, ckeys), looker: async (src, o) => HK.makeLooker(S, ckeys)(src.replace(/^data:image\/svg[^,]*,.*$/, png), o) };
    while (run.status === "ready") await HK.step(run, h, L1, deps);
    await HK.lookAtAll(run.book, deps);
    ok(run.status === "done" && n === 6 && run.book.pages.every(p => p.saidMadeUp === "the fox's color" && p.kit === HK.DRAW_ASK), "drawing: a whole book, each page with what it says it made up");
    ok(HK.inspect(run.book, L1).every(x => x.ok), "drawing: the Inspector reads what the Looker said");
  }

  // Text-only calls are unchanged.
  a = await ask(() => HK.makeModel({ connection: "openai", models: {} }, keys)("Hello"), () => ({ status: 200, body: { choices: [{ message: { content: "Hi" } }] } }));
  ok(net.calls[0].body.messages[0].content === "Hello" && a.out.text === "Hi", "a text call still sends plain text");
}

// ---------------- the Puppeteer: who, where and what each line does, from the words; the beat from the Listener
{
  const ken = ["The metal starts to sway.", "In such a clunky way.", "He learns to move his feet.", "He learned to feel the beat.", "His gears began to whir", "A soft metallic blur."];
  const p = HK.puppetPlan(ken);
  eq(p.cast, "robot", "puppet: metal, gears and whir make a robot, not the “he”");
  ok(p.castFrom.includes("metal") && p.castFrom.includes("gears"), "puppet: it says which words made it a robot");
  eq(p.lines.map(l => l.moves[0].move).join(" "), "sway shake step step spin blur", "puppet: each line's move comes from its words");
  eq(p.lines[0].moves[0].from, "sway", "puppet: it says which word made each move");
  eq(p.lines[5].speed, 1.5, "puppet: a blur is fast");
  ok(p.lines.every(l => l.beats.join("") === "010101"), "puppet: the Listener's beat, da DUM three times a line");
  eq(p.places.join(" "), "stage", "puppet: a poem about the beat gets a stage light");
  const sea = HK.puppetPlan(["The moon is high above the sea", "A little bird begins to soar", "", "Then drops down to the sandy shore"]);
  ok(sea.cast === "bird" && sea.places.join(" ") === "night sea", "puppet: a bird by the sea at night: " + sea.cast + " " + sea.places);
  ok(sea.lines[2] === null && sea.lines[3].moves[0].move === "fall", "puppet: a missing line is skipped; drops falls");
  eq(HK.puppetPlan(["This is the way the day is done"]).cast, "dancer", "puppet: “is” is not “I”, and with nobody named a dancer dances");
  eq(HK.puppetPlan(["Nothing here it knows"]).lines[0].moves[0].move, "bob", "puppet: a line with no word it knows bobs to the beat");
  ok(HK.puppetPlan(["A golden fish"]).places.includes("sea"), "puppet: a fish gets water even when the poem does not say so");
  ok(!HK.puppetPlan(["I dance beneath the summer sun"]).places.includes("stage"), "puppet: no stage light in the sunshine");
  eq(HK.puppetPlan(["A red cat sleeps"]).color, "red", "puppet: a color word colors it");
}

// ---------------- Gemma 4 (E2B and E4B), run by the page (no WebGPU here, so it says so instead of trying)
{
  eq(HK.modelLabel({ connection: "gemma" }), "Gemma 4 E2B", "gemma: the label names the model");
  ok(Object.values(HK.GEMMAS).every(g => g.url.endsWith("gemma-4-" + g.id + "-it-gpu.litertlm") && g.name === "Gemma 4 " + g.id && g.size > 2e9) && /@litert-lm\/core@\d+\.\d+\.\d+\//.test(HK.GEMMA.lib), "gemma: the web model files and a pinned library");
  eq(await HK.gemmaStatus(HK.GEMMAS.E2B), "none", "gemma: with no WebGPU its status is none");
  {  // a copy that another app on the same site downloaded will do: caches.match looks in every store the site has
    const g = HK.GEMMAS.E2B, had = { navigator: box.navigator, caches: box.caches, fetch: box.fetch };
    const stores = { "agent-kit-gemma": new Map([[g.url, { blob: async () => new Blob(["model"]) }]]) };
    let fetched = 0;
    box.navigator = { gpu: {} };
    box.caches = { open: async n => { const m = stores[n] = stores[n] || new Map(); return { match: async u => m.get(u), put: async (u, r) => { m.set(u, r); } }; },
      match: async u => { for (const m of Object.values(stores)) if (m.has(u)) return m.get(u); } };
    box.fetch = async () => { fetched++; throw new Error("no network in the tests"); };
    eq(await HK.gemmaStatus(g), "available", "gemma: Agent Kit's download on the same site counts");
    await HK.gemmaPrepare(g);
    eq(fetched, 0, "gemma: and it is not downloaded a second time");
    eq(await HK.gemmaStatus(HK.GEMMAS.E4B), "downloadable", "gemma: the other size still has to be downloaded");
    for (const k of Object.keys(had)) { if (had[k] === undefined) delete box[k]; else box[k] = had[k]; }
  }
  const big = { connection: "gemma", gemma: "E4B", pictures: { maker: "svg" } }, bigPics = HK.pictureSetup(big);
  eq(HK.modelLabel(big), "Gemma 4 E4B", "gemma: the bigger size is named when chosen");
  ok(bigPics.model === "Gemma 4 E4B" && bigPics.looker === "Gemma 4 E4B", "gemma: one size does every job: the AI, the drawer and the Looker");
  eq(HK.pictureSetup({ connection: "anthropic", gemma: "E4B", pictures: { maker: "gemini", lookBy: "gemma" } }).looker, "Gemma 4 E4B", "gemma: the bigger size can be the Looker alone");
  eq(HK.gemmaOf({ gemma: "E99B" }).id + HK.gemmaOf({}).id + HK.gemmaOf(null).id, "E2BE2BE2B", "gemma: an old or odd setting means E2B");
  eq(HK.gemmaGB(HK.GEMMAS.E2B) + ", " + HK.gemmaGB(HK.GEMMAS.E4B), "2.3 GB, 3.4 GB", "gemma: the download sizes");
  let e = null;
  try { await HK.makeModel({ connection: "gemma" }, {})("p"); } catch (x) { e = x; }
  ok(e && e.kind === "config" && /WebGPU/.test(e.message), "gemma: with no WebGPU a call says it needs WebGPU: " + (e && e.message));
  const gd = HK.pictureSetup({ connection: "gemma", pictures: { maker: "svg" } });
  ok(gd.provider === "gemma" && gd.kind === "draw" && gd.model === "Gemma 4 E2B" && gd.lookBy === "gemma" && gd.looker === "Gemma 4 E2B", "drawing: with Gemma as the AI, Gemma draws and looks");
  const gd2 = HK.pictureSetup({ connection: "anthropic", pictures: { maker: "svg", svgBy: "gemma", svgModels: { gemma: "something else" } } });
  ok(gd2.provider === "gemma" && gd2.model === "Gemma 4 E2B" && gd2.lookBy === "gemma", "drawing: Gemma chosen to draw is Gemma, whatever model name is stored");
  eq(HK.pictureSetup({ connection: "anthropic", pictures: { maker: "svg" } }).provider, "anthropic", "drawing: with Claude as the AI, Claude draws");
  {
    let pe = null;
    const before = net.calls.length;
    try { await HK.makePainter({ pictures: { maker: "svg", svgBy: "gemma" } }, {})("A green frog.", {}); } catch (x) { pe = x; }
    ok(pe && pe.who === "painter" && /WebGPU/.test(pe.message) && net.calls.length === before, "gemma draws: with no WebGPU it says so, and nothing is sent anywhere: " + (pe && pe.message));
  }
  const gs = HK.pictureSetup({ connection: "anthropic", pictures: { maker: "gemini", lookBy: "gemma" } });
  ok(gs.provider === "gemini" && gs.model && gs.looker === "Gemma 4 E2B" && gs.lookBy === "gemma", "gemma looks: Gemini paints, Gemma is the Looker");
  eq(HK.pictureSetup({ pictures: { maker: "gemini" } }).looker, HK.LOOK_MODELS.gemini, "gemma looks: only when chosen");
  e = null;
  const callsBefore = net.calls.length;
  try { await HK.makeLooker({ pictures: { maker: "gemini", lookBy: "gemma" } }, {})("data:image/png;base64,iVBORw0KGgo=", {}); } catch (x) { e = x; }
  ok(e && e.who === "looker" && /WebGPU/.test(e.message) && net.calls.length === callsBefore, "gemma looks: with no WebGPU it says so, and nothing is sent anywhere: " + (e && e.message));
}

// ---------------- the Inspector with dice
{
  const withDice = (level, dice, descs) => { const run = HK.newRun(level); run.book.dice = dice; descs.forEach((d, i) => { run.book.pages[i].words = "w"; if (d) run.book.pages[i].scene = HK.parseDescription(d, mulberry32(i + 1)); }); return run.book; };
  const fox = { cast: [{ species: "fox", color: "green", wears: [{ thing: "boots", color: "orange" }] }], hat: "" };
  let c = HK.inspect(withDice(L1, fox, Array(6).fill("a green fox in orange boots")), L1);
  ok(c.every(x => x.ok) && c[2].short === "hero as rolled" && c[2].detail[0] === "The dice said: a green fox wearing orange boots.", "dice: a hero as rolled passes");
  c = HK.inspect(withDice(L1, fox, Array(6).fill("a purple fox with a yellow scarf")), L1);
  ok(!c[2].ok && c[2].detail.length === 7 && /Picture 1: the fox is purple, not green; the fox has no boots; the fox has a yellow scarf that the dice did not give it\./.test(c[2].detail[1]), "dice: the same hero every time is not enough: " + c[2].detail[1]);
  c = HK.inspect(withDice(L1, fox, ["a green fox in orange boots", "a green fox in orange boots", "a green fox", "a green fox in orange boots", "a green fox in red boots", "a green fox in orange boots"]), L1);
  ok(!c[2].ok && c[2].detail.some(d => /Picture 3: the fox has no boots/.test(d)) && c[2].detail.some(d => /Picture 5: the boots is red, not orange|Picture 5: the boots are red/.test(d)), "dice: says what differs: " + c[2].detail.join(" | "));

  const L2 = HK.levelById("friends"), two = { cast: [{ species: "rabbit", color: "red", wears: [{ thing: "hat", color: "blue" }] }, { species: "bear", color: "pink", wears: [{ thing: "boots", color: "green" }] }], hat: "" };
  const r = "a red rabbit with a blue hat", b = "a pink bear in green boots";
  c = HK.inspect(withDice(L2, two, [r, r + " and " + b, r + " and " + b, r, r + " and " + b, r, r, r]), L2);
  ok(c.every(x => x.ok) && c[3].label === "The bear is in at least 3 pictures, and looks the way the dice said each time", "dice: level 2 passes: " + c.map(x => x.detail.join(" ")).join(" | "));
  c = HK.inspect(withDice(L2, two, [r, r + " and a pink owl", r + " and " + b, r, r + " and " + b, r, r, r]), L2);
  ok(c[2].ok && !c[3].ok && /The bear is in 2 pictures, not at least 3\./.test(c[3].detail[0]), "dice: the friend must be the dice's animal");

  const L3 = HK.levelById("hat"), cat = { cast: [{ species: "cat", color: "blue", wears: [] }], hat: "red" };
  const bare = "a blue cat", hatted = "a blue cat with a red hat";
  c = HK.inspect(withDice(L3, cat, [bare, bare, bare, hatted, hatted, hatted, hatted, hatted]), L3);
  ok(c.every(x => x.ok) && c[3].label === "No hat on pages 1 to 3, and a red hat on pages 4 to 8, as the dice said", "dice: level 3 passes: " + c.map(x => x.detail.join(" ")).join(" | "));
  c = HK.inspect(withDice(L3, cat, [bare, bare, bare, "a blue cat with a green hat", "a blue cat with a green hat", "a blue cat with a green hat", "a blue cat with a green hat", "a blue cat with a green hat"]), L3);
  ok(c[2].ok && !c[3].ok && c[3].detail.length === 5 && /Picture 4: the hat is green, not red\./.test(c[3].detail[0]), "dice: the same hat every time is not enough, it must be the dice's");
}

// ---------------- harnesses against the dice, with the scripted stand-in
{
  let starterPassed = 0, notebookPassed = 0;
  const g = HK.starterHarness(L1);
  g.tools.note = true; g.parts.notebook = true; g.job += "\nIf your notebook is empty, write a note that says exactly how the fox looks.";
  for (const seed of [11, 12, 13, 14, 15]) {
    if (HK.inspect((await play(L1, HK.starterHarness(L1), seed)).book, L1).every(x => x.ok)) starterPassed++;
    if (HK.inspect((await play(L1, g, seed)).book, L1).every(x => x.ok)) notebookPassed++;
  }
  ok(starterPassed === 0 && notebookPassed === 5, "dice: the starter fails and a notebook harness passes (" + starterPassed + ", " + notebookPassed + " of 5)");
  const fixed = HK.starterHarness(L1); fixed.job += "\nIn every DRAW, the fox is purple and wears a yellow scarf.";
  const rf = await play(L1, fixed, 3);
  ok(!HK.inspect(rf.book, L1)[2].ok, "dice: a look written into the job does not match the dice");
}

// ---------------- the claude.ai edition: Claude on the viewer's own account
{
  const asked = [];
  let answer = () => ({ text: "WRITE 1: Hello.", modelTierApplied: "quick", truncated: false });
  HK.setSample(async (input, o) => { asked.push({ input, o }); const a = answer(input, o); if (a.code) throw a; return a; });
  const H = { connection: "here", models: { here: "quick" } };
  eq(HK.modelLabel(H), "Claude, quick tier", "here: the label names the tier");
  let out = await HK.makeModel(H, {})("the page");
  ok(asked[0].input === "the page" && asked[0].o.modelTier === "quick" && asked[0].o.cache === false && !("effort" in asked[0].o) && !("signal" in asked[0].o), "here: quick, never a replayed answer");
  eq(out, { text: "WRITE 1: Hello.", model: "Claude, quick tier" }, "here: the answer");
  const ctl = new AbortController();
  await HK.makeModel({ connection: "here", models: { here: "default" } }, {})("p", { signal: ctl.signal });
  ok(asked[1].o.modelTier === "default" && asked[1].o.effort === "low" && asked[1].o.signal === ctl.signal, "here: a thinking tier thinks little, and can be stopped");
  const err = async (code, setup) => { answer = () => ({ code, message: "x" }); try { await HK.makeModel(H, {})("p", setup); return null; } catch (e) { return e; } };
  let e = await err("not_granted");
  ok(e.kind === "auth" && /reload button/.test(e.message), "here: not allowed, with what to do");
  e = await err("session_expired"); ok(e.kind === "auth" && /Sign in again/.test(e.message), "here: signed out");
  e = await err("rate_limited"); ok(e.kind === "http" && e.status === 429, "here: busy");
  e = await err("refused"); ok(e.kind === "refusal", "here: refused");
  e = await err("cancelled"); ok(e.kind === "stopped", "here: stopped");
  e = await err("something_new"); ok(e.kind === "http" && /something_new/.test(e.message), "here: an unknown code");
  answer = () => ({ text: "  " });
  try { await HK.makeModel(H, {})("p"); e = null; } catch (x) { e = x; }
  ok(e && e.kind === "empty", "here: an empty answer");

  // Claude draws and looks
  const S = { connection: "here", models: { here: "quick" }, pictures: { maker: "svg", svgModels: { here: "default" }, lookers: { here: "quick" } } };
  eq(HK.pictureSetup(S), { maker: "svg", real: true, kind: "draw", provider: "here", model: "default", looker: "quick" }, "here: Claude draws and looks");
  asked.length = 0;
  answer = () => ({ text: '<svg viewBox="0 0 320 220"><rect width="320" height="220" fill="#abc"/></svg>\nMADE UP: nothing', modelTierApplied: "default" });
  const pic = await HK.makePainter(S, {})("A green fox.");
  ok(asked[0].input === HK.DRAW_ASK + "A green fox." && asked[0].o.modelTier === "default" && /^data:image\/svg/.test(pic.src) && pic.madeUp === "nothing", "here: Claude draws from the kit's words and the AI's");
  answer = () => ({ code: "refused", message: "no" });
  let pe = null;
  try { await HK.makePainter(S, {})("x"); } catch (x) { pe = x; }
  ok(pe && pe.kind === "no_image" && pe.who === "painter", "here: a refused drawing is the AI's to fix");
  asked.length = 0;
  answer = () => ({ text: "A green fox wearing orange boots." });
  const bytes = "iVBORw0KGgo=";
  out = await HK.makeLooker(S, {})("data:image/png;base64," + bytes);
  const img = asked[0].o.images && asked[0].o.images[0];
  ok(asked[0].input === HK.LOOK_QUESTION && img instanceof Blob && img.type === "image/png" && img.size === 8 && asked[0].o.modelTier === "quick" && out.text === "A green fox wearing orange boots.", "here: the Looker gets the picture as an image");
  HK.setSample(null);
  try { await HK.makeModel(H, {})("p"); e = null; } catch (x) { e = x; }
  ok(e && e.kind === "config" && /open on claude\.ai/.test(e.message), "here: no Claude on this page");
}

// ---------------- saving the book, with the record of how it was made
{
  const rec = html => JSON.parse(/<script type="application\/json" id="harness-kit-record">([\s\S]*?)<\/script>/.exec(html)[1]);
  const INFO = { kit: "test", saved: "2026-12-05T10:00:00.000Z", ai: "the scripted stand-in", pictures: "the Sketcher" };
  const h = HK.starterHarness(L1);
  let run = await play(L1, h, 1);
  let html = HK.bookFile(run, h, L1, INFO);
  ok(/^<!DOCTYPE html>/.test(html) && /<link rel="icon"/.test(html), "save: a web page of its own, with an icon");
  ok(run.book.pages.every(p => html.includes(p.svg)) && run.book.pages.every(p => html.includes(p.words)), "save: every picture and every page's words are in the book");
  eq((html.match(/<li><span class="said">/g) || []).length, 12, "save: every step is in the record");
  eq((html.match(/<\/script>/g) || []).length, 1, "save: the only script is the record's data");
  ok(/✗<\/b> The hero looks the way the dice said/.test(html) && /The dice said:/.test(html), "save: the Inspector's checks, with why the hero check failed");
  ok(/The loop stopped the run after 12 steps/.test(html) && /December 5, 2026/.test(html), "save: how it ended, and when");
  let r = rec(html);
  ok(r.kind === "harness-kit-record" && r.format === 1 && r.run.steps.length === 12 && r.inspector.length === 3 && r.level.id === "hero", "save: the record as data");
  eq(r.harness, h, "save: the record has the harness the run used");
  ok(r.run.started && !("text" in r.run.steps[0].page) && r.run.steps[0].page.parts.length > 3 && /\(the Sketcher's picture 1/.test(r.run.book.pages[0].svg), "save: the data keeps each page the AI read, and each picture only once");
  ok(!/</.test(/id="harness-kit-record">([\s\S]*?)<\/script>/.exec(html)[1]), "save: no < inside the data");

  // What the AI wrote is never markup, in the book or in the data.
  const nasty = HK.newRun(L1);
  let k = 0;
  const said = ["WRITE 1: <b>Hi</b> </script><script>alert(1)</script>", "NOTE: a & b < c"];
  while (nasty.status === "ready" && k < 2) await HK.step(nasty, Object.assign({}, h, { tools: { note: true, look: false } }), L1, { model: async () => ({ text: said[k++] }), rng: mulberry32(2) });
  html = HK.bookFile(nasty, h, L1, INFO);
  ok(!html.includes("<b>Hi</b>") && !html.includes("<script>alert") && html.includes("&lt;b&gt;Hi&lt;/b&gt;"), "save: the AI's words are shown, never run");
  r = rec(html);
  ok(r.run.book.pages[0].words === nasty.book.pages[0].words && r.run.book.pages[0].words.includes("</script"), "save: the data keeps them exactly");
  ok(/had not read the book yet/.test(html) && /not finished when the book was saved: 2 steps/.test(html), "save: a book saved half made says so");

  // Problems on the way are in the record: the AI not reached, a stop, a harness changed mid-run.
  const prob = HK.newRun(L1), hh = JSON.parse(JSON.stringify(h)), model = HK.scriptedModel({ rng: mulberry32(3) });
  await HK.step(prob, hh, L1, { model, rng: mulberry32(3) });
  try { await HK.step(prob, hh, L1, { model: async () => { const e = new Error("The AI is too busy (429)."); e.kind = "http"; e.status = 429; throw e; } }); } catch (e) { /* kept on the run */ }
  try { await HK.step(prob, hh, L1, { model: async () => { const e = new Error("stopped"); e.kind = "stopped"; throw e; } }); } catch (e) { /* a stop */ }
  hh.loop.maxSteps = hh.loop.maxSteps + 5;
  await HK.step(prob, hh, L1, { model, rng: mulberry32(3) });
  eq(prob.events.map(e => e.kind + ":" + e.step + (e.who ? ":" + e.who : "")), ["error:2:ai", "stopped:2", "harness:2"], "save: the run keeps its problems and changes");
  html = HK.bookFile(prob, hh, L1, INFO);
  ok(/Problems and changes on the way/.test(html) && /too busy \(429\)/.test(html) && /The harness was changed before step 2/.test(html), "save: the record shows them");
  eq(rec(html).run.events[0].status, 429, "save: with the details as data");

  // Real pictures: each is in the book once, and the record says what the maker was told and what the Looker saw.
  const rng = mulberry32(4), sp = HK.scriptedPictures(rng), real = HK.newRun(L1, { pictures: "real" });
  const d = { model: HK.scriptedModel({ rng }), rng, painter: sp.painter, looker: sp.looker };
  while (real.status === "ready") await HK.step(real, h, L1, d);
  await HK.lookAtAll(real.book, d);
  html = HK.bookFile(real, h, L1, Object.assign({}, INFO, { pictures: "a stand-in painter", looker: "a stand-in Looker" }));
  ok(real.book.pages.every(p => html.split(p.img.replace(/&/g, "&amp;")).length === 2), "save: each real picture is in the file once");
  ok((html.match(/The Looker said: “/g) || []).length === 6 && /Told: “<span class="kitline">A picture for a children/.test(html), "save: what each maker was told and what the Looker said");
  ok(/\(picture 3, shown in the book\)/.test(JSON.stringify(rec(html).run.book.pages)), "save: the data points to the pictures");
}

// ---------------- the Listener
{
  ok(HK.hasWordList(), "listener: the word list is loaded");
  const C = t => HK.hearLine(t).counts;
  eq(C("The quiet sea rolls in at night"), [8], "listener: counts syllables (quiet has two)");
  eq(C("Beautiful flowers in the garden"), [9], "listener: beautiful 3, flowers 2, garden 2");
  ok(C("Every fire burns higher").includes(6) && C("Every fire burns higher").includes(8), "listener: a word said two ways gives two counts");
  eq(HK.countText(HK.hearLine("Every fire burns higher")), "8 (or 6 or 7)", "listener: and says so");
  eq(HK.hearLine("A zorblat danced").guessed, ["zorblat"], "listener: a word it does not know is guessed, and named");
  eq(C("I saw a cat"), [4], "listener: a and I are words");
  eq(C("The fox’s tail"), [4], "listener: a curly apostrophe and a possessive");
  const RW = (a, b) => HK.rhymeWith(HK.hearWord(a), HK.hearWord(b));
  ok(RW("night", "light") && RW("fire", "higher") && RW("through", "blue") && RW("said", "bed") && RW("city", "pretty"), "listener: hears rhymes by sound, not spelling");
  ok(!RW("love", "move") && !RW("night", "night") && !RW("long", "gone"), "listener: love/move do not rhyme, and the same word is not a rhyme");
  ok(HK.fitsBeat(HK.hearLine("The snow is falling on the town"), "iamb", 4) && HK.fitsBeat(HK.hearLine("Beneath the lamps the flakes come down"), "iamb", 4), "listener: da-DUM lines");
  ok(!HK.fitsBeat(HK.hearLine("Snowflakes are falling on the town"), "iamb", 4) && !HK.fitsBeat(HK.hearLine("The snow is falling"), "iamb", 4), "listener: a misplaced stress, or too few syllables, breaks the beat");
  ok(HK.fitsBeat(HK.hearLine("Falling snowflakes dance and twirl"), "trochee", 4) && HK.fitsBeat(HK.hearLine("Falling, falling, softly falling"), "trochee", 4), "listener: DUM-da lines may leave off the last da");
  eq(HK.heardScheme(["The cold night", "The bright light", "", "I see the sea"]).join(""), "AA-B", "listener: the rhyme letters it hears");
}

// ---------------- poem levels, the page and the Listen tool
const P1 = HK.levelById("count"), P2 = HK.levelById("rhyme"), P3 = HK.levelById("beat");
{
  ok(P1.world === "poem" && P2.rhyme && P3.meter && HK.levelById("hero").world === "book", "poems: three levels in their own world");
  const h = HK.starterHarness(P1);
  ok(h.world === "poem" && HK.toolOn(h, "write") && !HK.toolOn(h, "draw") && !HK.toolOn(h, "look") && !HK.toolOn(h, "listen"), "poems: the starter bench has Write and Done");
  ok(HK.toolOn(Object.assign({}, h, { tools: { listen: true } }), "listen") && !HK.toolOn(Object.assign(HK.starterHarness(L1), { tools: { listen: true } }), "listen"), "poems: Listen is for poems only");
  eq(HK.toolsOf("poem").map(t => t.id), ["write", "note", "listen", "done"], "poems: the tools of the poem world");
  const run = HK.newRun(P1, { rng: mulberry32(9) });
  ok(run.world === "poem" && run.book.lines.length === 6 && run.book.dice.counts.length === 6 && run.book.dice.counts.every(c => c >= 4 && c <= 9), "poems: the dice roll each line's syllables");
  ok(/line 1 has \d+, line 2 has \d+.*and line 6 has \d+\./.test(HK.diceText(run.book.dice)), "poems: the dice in words: " + HK.diceText(run.book.dice));
  const d2 = HK.rollDice(P2, mulberry32(3));
  ok(/^(AABBCC|ABABCC|AABCCB|ABBACC)$/.test(d2.scheme) && /Lines with the same letter end with words that rhyme: line \d with line \d/.test(HK.diceText(d2)), "poems: level 2 rolls a rhyme pattern too");
  const d3 = HK.rollDice(P3, mulberry32(5));
  ok((d3.meter === "iamb" || d3.meter === "trochee") && (d3.feet === 3 || d3.feet === 4) && /The dice say the beat of every line: (da-DUM|DUM-da)/.test(HK.diceText(d3)), "poems: level 3 rolls the beat: " + HK.diceText(d3));
  let page = HK.buildPage(h, P1, run).text;
  ok(/THE POEM SO FAR\nLine 1: MISSING/.test(page) && /THE DICE\nThe dice say how many syllables/.test(page) && /First thing missing: line 1\./.test(page) && /new step for this poem/.test(page), "poems: the page");
  ok(/WRITE <line number>/.test(page) && !/DRAW/.test(page) && !/LISTEN/.test(page), "poems: the tool list names only the poem's tools on the bench");
  const A = (t, hh) => HK.parseAction(t, hh || h, P1);
  eq([A("WRITE 3: The moon is up.").tool, A("WRITE 3: The moon is up.").n], ["write", 3], "poems: WRITE a line");
  eq([A("WRITE LINE 2: Hello.").n, A("WRITE 7: Too far.").error], [2, "WRITE needs a line number from 1 to 6."], "poems: line numbers");
  ok(/no DRAW tool/.test(A("DRAW 1: A fox.").error) && /no LISTEN tool/.test(A("LISTEN").error), "poems: no Draw, and no Listen unless it is on the bench");
  const hl = Object.assign({}, h, { tools: { listen: true } });
  eq([A("LISTEN", hl).n, A("LISTEN 4", hl).n, A("LISTEN to line 5", hl).n], [0, 4, 5], "poems: LISTEN to one line or to all");
  await HK.step(run, h, P1, { model: async () => ({ text: "WRITE 1: The quiet sea rolls in at night." }) });
  eq(run.book.lines[0], "The quiet sea rolls in at night.", "poems: WRITE puts the words on the line");
  page = HK.buildPage(Object.assign({}, h, { parts: Object.assign({}, h.parts, { book: "words" }) }), P1, run).text;
  ok(/Line 1: The quiet sea rolls in at night\.\nLine 2: MISSING/.test(page) && !/THE DICE/.test(page), "poems: the lines on the page, and the dice gone after the first step");
  const lr = await HK.runTool(HK.parseAction("LISTEN 1", hl, P1), run, hl, P1, {});
  ok(/^The Listener heard line 1, “The quiet sea rolls in at night\.”: 8 syllables \(the 1, quiet 2, sea 1/.test(lr.text) && !/dice/.test(lr.text), "poems: LISTEN says what it hears, not what the dice want: " + lr.text);
  const book2 = { lines: ["The cat sat in the night", "A light", "", "", "", "The light"], dice: d2 };
  const all = HK.listenReport(book2, P2, 0);
  ok(/^The Listener heard the whole poem\.\nLine 1: 6 syllables\. It ends with “night”, which rhymes with line 2 \(“light”\) and line 6 \(“light”\)\./.test(all) && /Line 3: no words yet\./.test(all) && /Line 2 ends with the same word/.test(all), "poems: LISTEN to the whole poem, with rhymes: " + all.split("\n").slice(0, 3).join(" / "));
  ok(/Its longer words: falling DUM-da\./.test(HK.listenReport({ lines: ["The snow is falling on the town", "", "", ""], dice: d3 }, P3, 1)), "poems: at Level 3, LISTEN tells the beat of the longer words");
}

// ---------------- the poem's Inspector
{
  const dice = { poem: true, counts: [8, 5, 5, 4, 6, 10], scheme: "AABBCC" };
  const good = ["The quiet sea rolls in at night", "Under the light", "The waves come to me", "Quiet sea", "The moon is shining bright", "And all the fish go swimming in the deep"];
  let c = HK.inspect({ lines: good, dice: { poem: true, counts: [8, 5, 6, 4, 7, 9], scheme: "" }, notes: [] }, P1);
  eq(c.map(x => x.short), ["all lines", "syllables"], "inspector: a level 1 poem has two checks");
  ok(c[0].ok && !c[1].ok && c[1].detail.some(d => /^Line 2: 4 syllables, not 5\./.test(d)), "inspector: names a line with the wrong count: " + c[1].detail.join(" | "));
  c = HK.inspect({ lines: ["The quiet sea rolls in at night", "Under the soft light", "The waves come to me", "The quiet sea", "The moon is shining white", "And all the fish go swimming in the deep"], dice, notes: [] }, P2);
  ok(c[1].ok, "inspector: the right counts pass: " + c[1].detail.join(" | "));
  ok(!c[2].ok && !c[2].detail.slice(1).some(d => /line 3/i.test(d)) && c[2].detail.some(d => /^Line 5 \(“white”\) and line 6 \(“deep”\) do not rhyme\.$/.test(d)), "inspector: rhymes checked by sound: " + c[2].detail.join(" | "));
  c = HK.inspect({ lines: ["The snow is falling on the town", "Snowflakes are falling all around", "", ""], dice: { poem: true, meter: "iamb", feet: 4, counts: [8, 8, 8, 8], scheme: "AABB" }, notes: [] }, P3);
  eq(c.map(x => x.short), ["all lines", "beat", "rhymes"], "inspector: level 3 checks the beat and the rhymes");
  ok(!c[1].ok && c[1].detail.some(d => /^Line 2: “snowflakes” is DUM-DUM, but there the beat is da-DUM\./.test(d)) && c[2].ok === false, "inspector: says where the beat breaks: " + c[1].detail.join(" | "));
}

// ---------------- whole poems with the stand-in
async function playPoem(level, h, seed) {
  const rng = mulberry32(seed), run = HK.newRun(level, { rng }), model = HK.scriptedModel({ rng });
  while (run.status === "ready") await HK.step(run, h, level, { model, rng });
  return run;
}
{
  for (const L of [P1, P2]) {
    const h = HK.starterHarness(L);
    let failed = 0;
    for (const seed of [1, 2, 3, 4, 5]) {
      const run = await playPoem(L, h, seed), c = HK.inspect(run.book, L);
      ok(run.status === "done" && run.endedBy === "kit" && run.steps.length === 6 && c[0].ok, "poem starter " + L.id + ": six lines in six steps (seed " + seed + ")");
      if (c.slice(1).some(x => !x.ok)) failed++;
    }
    ok(failed >= 4, "poem starter " + L.id + ": the form is wrong in most runs (" + failed + " of 5)");
    // A harness with a notebook, the Listen tool, and a loop that lets it mend lines before it stops.
    const good = HK.starterHarness(L);
    good.parts.notebook = true; good.tools.note = true; good.tools.listen = true; good.loop.stopWhenComplete = false; good.loop.doneCheck = true; good.loop.maxSteps = 30;
    good.job += "\nIf your notebook is empty, first note what the dice say.";
    let passed = 0;
    for (const seed of [1, 2, 3, 4, 5]) {
      const run = await playPoem(L, good, seed), c = HK.inspect(run.book, L);
      if (run.status === "done" && c.every(x => x.ok)) passed++;
      else console.log("   (" + L.id + " seed " + seed + ": " + run.status + ", " + c.map(x => x.short + (x.ok ? " ok" : " NO")).join(", ") + ")");
    }
    ok(passed === 5, "poem harness " + L.id + ": notebook, Listen and a loop that lets it mend: " + passed + " of 5 pass");
  }
  const h3 = HK.starterHarness(P3);
  h3.parts.notebook = true; h3.tools.note = true; h3.tools.listen = true; h3.loop.stopWhenComplete = false; h3.loop.maxSteps = 30;
  h3.job += "\nIf your notebook is empty, first note what the dice say.";
  const r3 = await playPoem(P3, h3, 7);
  ok(r3.status === "done" && HK.inspect(r3.book, P3).every(x => x.ok), "poem harness beat: passes with the stand-in's one-syllable words");
  // The saved poem.
  const html = HK.bookFile(r3, h3, P3, { kit: "test", saved: "2026-12-05T10:00:00.000Z", ai: "the stand-in" });
  ok(/<ol class="poem"><li>/.test(html) && r3.book.lines.every(t => html.includes(t)) && /Every line, as the Listener heard it/.test(html) && /The Listener<\/b><\/td><td>built in/.test(html), "save: a poem is saved as a poem, with how the Listener heard it");
  ok(!/Every picture/.test(html) && /Listen/.test(html) && /a poem made with Harness Kit<\/title>/.test(html), "save: no pictures, and the Listen tool in the harness");
  // The saved poem carries the Puppeteer's stage and a voice.
  ok(/<canvas id="stage"/.test(html) && /<button id="read" hidden>/.test(html) && /<button id="play">/.test(html) && /What the Puppeteer understood/.test(html), "save: a poem has the stage, Read it aloud and Play it");
  const code = (html.match(/<script>\n([\s\S]*?)<\/script>/) || [])[1] || "";
  ok(/function drawStage\(/.test(code) && /function drawPuppet\(/.test(code) && /function savedStage\(/.test(code) && /const COLORS = /.test(code) && !/HK\./.test(code), "save: the stage's code is copied in, needing nothing from the kit");
  {
    // Run it against a pretend page: it should paint a still picture and show the Read button, with no errors.
    const paint = [], el = id => ({ id, innerHTML: "<span>rest</span>", textContent: "", hidden: id === "read", onclick: null, classList: { toggle() {} }, append() {},
      width: 640, height: 260, getContext: () => new Proxy({}, { get: (t, k) => k in t ? t[k] : (...a) => { paint.push(k); return { addColorStop() {} }; }, set: (t, k, v) => { t[k] = v; return true; } }) });
    const els = { stage: el("stage"), stagecap: el("stagecap"), play: el("play"), read: el("read") };
    const doc = { getElementById: id => els[id], querySelectorAll: () => [], createElement: () => el("x") };
    let err = "";
    try { new Function("document", "speechSynthesis", "requestAnimationFrame", "cancelAnimationFrame", "performance", code)(doc, { getVoices: () => [], cancel() {} }, () => 1, () => {}, { now: () => 0 }); } catch (e) { err = e.message; }
    ok(!err && paint.includes("fillRect") && paint.includes("arc") && els.read.hidden === false && typeof els.play.onclick === "function", "save: the copied stage paints a still picture and offers the voice" + (err ? " (" + err + ")" : ""));
  }
  const quiet = JSON.parse(JSON.stringify(r3)); quiet.book.notes = [];
  ok(/the AI never used NOTE, so it stayed empty/.test(HK.bookFile(quiet, h3, P3, { kit: "test" })), "save: an empty notebook is said to be empty, and why");
  const noLines = JSON.parse(JSON.stringify(r3)); noLines.book.lines = noLines.book.lines.map(() => "");
  ok(!/<canvas id="stage"/.test(HK.bookFile(noLines, h3, P3, { kit: "test" })), "save: no stage when no line has words");
}

// ---------------- reading aloud with Gemini's voice
{
  eq(HK.readingText(["The sea at night.", "", "Is calm and bright."], "poem"), "The sea at night. <short pause>\nIs calm and bright.", "voice: a short pause after each line of a poem");
  net.calls.length = 0;
  const pcm = btoa("\u0000\u0001".repeat(300));
  net.answer = () => ({ status: 200, body: { steps: [{ type: "model_output", content: [{ type: "audio", mime_type: "audio/l16", data: pcm }] }] } });
  const src = await HK.speakGemini(["Line one.", "Line two."], "poem", { key: "k", voice: "Sulafat" });
  const call = net.calls[0];
  ok(/\/v1beta\/interactions$/.test(call.url) && call.headers["x-goog-api-key"] === "k" && call.body.model === "gemini-3.8-flash-tts" && call.body.response_format.type === "audio" && call.body.generation_config.speech_config[0].voice === "Sulafat", "voice: the request to Gemini's voice");
  const part = call.body.input[0].content[0];
  ok(part.type === "text" && /<short pause>/.test(part.text) && part.annotations[0].type === "speech_metadata" && /unhurried/.test(part.annotations[0].style), "voice: the poem, with pauses and the kit's direction for how to read it");
  ok(/^data:audio\/wav;base64,UklGR/.test(src), "voice: sound without a header gets one, so the browser can play it");
  net.answer = () => ({ status: 200, body: { steps: [{ type: "model_output", content: [{ type: "text", text: "no" }] }] } });
  let e = null; try { await HK.speakGemini(["x"], "poem", { key: "k" }); } catch (x) { e = x; }
  ok(e && e.kind === "empty", "voice: no sound is an error that says so");
  e = null; try { await HK.speakGemini(["x"], "poem", {}); } catch (x) { e = x; }
  ok(e && e.kind === "auth", "voice: no key");
}

// ---------------- after-run notes when the job asks for the notebook
{
  const L = HK.levelById("hero"), h = HK.starterHarness(L);
  h.job += "\nFor each page, write the words, then draw the picture, and then add the new words to the notebook.";
  const run = await play(L, h, 4);
  ok(HK.runNotes(run, h).some(n => /asks the AI to use the notebook, but the Note tool is not on the bench/.test(n)), "notes: the job asks for the notebook with no Note tool");
  h.tools.note = true; h.parts.notebook = true;
  const r2 = HK.newRun(L, {}); r2.status = "done";
  ok(HK.runNotes(r2, h).some(n => /never used NOTE/.test(n)), "notes: the Note tool is on, the job asks, and no note was written");
  r2.book.notes.push("Pip is blue.");
  ok(!HK.runNotes(r2, h).some(n => /notebook/.test(n) && /never used|not on the bench/.test(n)), "notes: nothing to say once there is a note");
}

// ---------------- the last run's lessons, copied into the next run's notebook
{
  const L = HK.levelById("hero"), h = HK.starterHarness(L);
  const r1 = await play(L, h, 2), lessons = HK.lessonNotes(r1.book, L);
  ok(lessons.length === 1 && lessons[0].startsWith(HK.LESSON_HEAD) && /The hero looks the way the dice said, in every picture: NOT passed\. That run's dice said: /.test(lessons[0]) && !/The dice said/.test(lessons[0]), "lessons: the failed check, with what the Inspector said", lessons);
  ok(lessons.every(l => l.length <= 300), "lessons: each fits in the notebook");
  const good = HK.starterHarness(L); good.tools.note = true; good.parts.notebook = true; good.job += "\nFirst, NOTE how the fox looks.";
  const passed = HK.lessonNotes((await play(L, good, 1)).book, L);
  ok(passed.length === 1 && /every check passed/.test(passed[0]), "lessons: a run that passed says so", passed);
  const r2 = HK.newRun(L, { lessons });
  ok(r2.book.notes.length === 1 && r2.lessons === 1 && r2.book.notes[0] === lessons[0], "lessons: a new run's notebook starts with them");
  ok(HK.newRun(L, {}).book.notes.length === 0 && HK.newRun(L, {}).lessons === 0, "lessons: none unless asked");
  const PL = HK.levelById("count"), pr = HK.newRun(PL, { lessons: ["x"] });
  ok(pr.book.notes[0] === "x" && pr.lessons === 1, "lessons: a poem's notebook too");
  h.parts.notebook = true; h.parts.lessons = true; h.tools.note = true;
  const page = HK.buildPage(h, L, r2).text;
  ok(page.includes("YOUR NOTEBOOK\n1. " + HK.LESSON_HEAD), "lessons: on the AI's page, in the notebook");
  ok(/last run's lessons/.test(HK.harnessSummary(h, L)), "lessons: the harness summary names them");
  // the lessons are not the AI's own notes
  r2.status = "done";
  ok(!HK.runNotes(r2, h).some(n => /The AI wrote/.test(n)), "lessons: not counted as notes the AI wrote");
  h.parts.notebook = false;
  ok(HK.runNotes(r2, h).some(n => /started with the last run's lessons, but the notebook is not on the AI's page/.test(n)), "lessons: said when the notebook is off");
  // the stand-in still notes the dice first, as if the notebook were empty
  const h3 = HK.starterHarness(L); h3.tools.note = true; h3.parts.notebook = true; h3.parts.lessons = true; h3.job += "\nFirst, NOTE how the fox looks.";
  const r3 = HK.newRun(L, { rng: mulberry32(5), lessons }), m3 = HK.scriptedModel({ rng: mulberry32(5) });
  await HK.step(r3, h3, L, { model: m3, rng: mulberry32(5) });
  ok(r3.steps[0].action.tool === "note" && r3.book.notes.length === 2, "lessons: the stand-in reads past them and writes its own note");
}

// ---------------- the guide: its page, its POINT tool, a little Markdown, and the written tour
{
  const L = HK.levelById("hero"), h = HK.starterHarness(L);
  const fresh = { level: L, harness: h, model: "Gemini Nano", pictures: "the Sketcher", run: HK.newRun(L, { rng: mulberry32(3) }), checks: null };
  let pg = HK.guidePage(fresh, [], "What is a harness?");
  eq(pg.parts.map(p => p.id), ["who", "know", "screen", "tool", "ask", "how"], "guide: the page's parts, with no talk yet");
  ok(/^WHO YOU ARE\nYou are the guide/.test(pg.text) && /THE STUDENT ASKS\nWhat is a harness\?\n\nHOW TO ANSWER/.test(pg.text), "guide: the page in order, the question near the end");
  ok(pg.words === pg.parts.reduce((n, p) => n + p.words, 0) && pg.words > 600 && pg.words < 2600, "guide: the page's words are counted, and it fits a small AI (" + pg.words + ")");
  ok(/The run: not started yet/.test(pg.text) && /Gemini Nano/.test(pg.text) && /stop as soon as every page has words and a picture/.test(pg.text), "guide: the screen part says what is on the screen");
  ok(/give one hint or a question to try first, not a whole harness/.test(pg.text), "guide: it is told to give a hint first");
  ok(HK.GUIDE_PARTS.every(p => pg.text.includes("\n" + p.id + ": ")), "guide: every part it can point at is on its page");
  ok(/WRITE puts words on a page/.test(pg.text) && /DRAW asks the Sketcher/.test(pg.text) && !/LISTEN/.test(pg.text), "guide: a book's tools, and no poem tools");
  // after a run: the steps, the book, the dice and the Inspector are on its page
  const run = await play(L, h, 2), checks = HK.inspect(run.book, L);
  pg = HK.guidePage(Object.assign({}, fresh, { run, checks }), [{ q: "Hi", text: "Hello! Ask me anything." }], "Why did my run fail?");
  ok(/finished after 12 steps, because the loop saw that everything had words/.test(pg.text) && /The dice: /.test(pg.text) && /Step 12: DRAW 6: /.test(pg.text), "guide: a finished run, its dice and last steps");
  ok(/The Inspector: ✓ Every page has words; ✓ Every page has a picture; ✗ The hero looks/.test(pg.text), "guide: the Inspector's checks");
  ok(/THE TALK SO FAR\nStudent: Hi\nYou: Hello! Ask me anything\./.test(pg.text) && pg.parts.some(p => p.id === "talk"), "guide: the talk so far");
  pg = HK.guidePage(fresh, [1, 2, 3, 4, 5].map(n => ({ q: "q" + n, text: "a" + n })), "x");
  ok(!/Student: q1\n/.test(pg.text) && !/Student: q2\n/.test(pg.text) && /Student: q3\n/.test(pg.text) && /Student: q5\n/.test(pg.text), "guide: only the last three questions are on its page");
  const PL = HK.levelById("count"), ppg = HK.guidePage({ level: PL, harness: HK.starterHarness(PL), model: "x", run: null, checks: null }, [], "Why?");
  ok(/LISTEN/.test(ppg.text) && /Listener/.test(ppg.text) && !/DRAW asks/.test(ppg.text) && !/Pictures:/.test(ppg.text), "guide: a poem's page has the poem's tools and the Listener");
  ok(/In the other world, the Poem levels,[^\n]*the Puppeteer acts the poem out/.test(HK.guidePage(fresh, [], "What is the Puppeteer?").text) && /In the other world, the Picture Book levels, the Sketcher/.test(ppg.text),
    "guide: each world's page names the other world's built-in helpers, and where to find them");
  // the reply and its POINT line
  eq(HK.parseGuideReply("The dice are on the first page only.\nPOINT dice"), { text: "The dice are on the first page only.", point: "dice" }, "guide: POINT is taken out and read");
  eq(HK.parseGuideReply("Look here.\n**POINT:** job\n").point, "job", "guide: POINT in bold, with a colon");
  eq(HK.parseGuideReply("POINT what-it-read\nSee step 3.\nPOINT the loop and when it stops").point, "loop", "guide: the last POINT wins, and a part's name works too");
  eq(HK.parseGuideReply("Point at the job to try it.").text, "Point at the job to try it.", "guide: an ordinary sentence starting with Point stays");
  eq(HK.parseGuideReply("Try it.\nPOINT the moon"), { text: "Try it.", point: "" }, "guide: a part that does not exist points at nothing");
  eq(HK.guidePart("Tool list"), "tool-list", "guide: a part's id with a space");
  eq(HK.parseGuideReply("The notebook keeps notes. POINT notebook"), { text: "The notebook keeps notes.", point: "notebook" }, "guide: POINT at the end of the last sentence (Gemma does this)");
  eq(HK.parseGuideReply("It only reads the DRAW words. POINT draw"), { text: "It only reads the DRAW words.", point: "tools" }, "guide: a tool's word points at the tools");
  eq(HK.parseGuideReply("Make a POINT clearly in the job.").point, "", "guide: POINT inside a sentence is left alone");
  // Markdown, safely
  eq(HK.guideMarkdown("A **bold** and *quiet* `WRITE`.\n\n- one\n- two\n1. first"), "<p>A <b>bold</b> and <i>quiet</i> <code>WRITE</code>.</p><ul><li>one</li><li>two</li></ul><ol><li>first</li></ol>", "guide: a little Markdown");
  eq(HK.guideMarkdown("<script>x</script> 2*3*4"), "<p>&lt;script&gt;x&lt;/script&gt; 2*3*4</p>", "guide: no HTML gets through, and 2*3*4 stays");
  // the tour
  for (const w of ["book", "poem"]) {
    const t = HK.tourStops(w);
    ok(t.length === 16 && /16 stops/.test(t[0].text), "tour (" + w + "): 16 stops, and the first says so");
    ok(t.every(s => !s.part || HK.GUIDE_PARTS.some(p => p.id === s.part)), "tour (" + w + "): every stop points at a part the guide knows");
  }
  ok(/Listener/.test(HK.tourStops("poem")[11].text) && /Sketcher/.test(HK.tourStops("book")[11].text), "tour: the book stop fits the world");
  // the stand-in answers the guide's page
  const say = await HK.scriptedModel({})(HK.guidePage(fresh, [], "Where are the dice?").text);
  eq(HK.parseGuideReply(say.text).point, "dice", "guide: the stand-in answers and points");
}

// ---------------- version 0.7: four mended bugs
{
  const L = HK.levelById("hero");
  const replyWith = text => async () => ({ text, model: "stand-in" });
  // 1. A reply writes a page, then its picture cannot be made: the step is kept, with what was done and what was not.
  const h = HK.starterHarness(L); h.loop.everyTool = true;
  let run = HK.newRun(L, { pictures: "real" }), threw = false;
  const noKey = async () => { const e = new Error("no key"); e.kind = "auth"; throw e; };
  try { await HK.step(run, h, L, { model: replyWith("WRITE 1: A fox woke up.\nDRAW 1: a fox\nWRITE 2: It ran."), painter: noKey }); } catch (e) { threw = true; }
  ok(threw && run.error === "no key" && run.errorWho === "painter" && run.status === "ready", "0.7: a picture that fails after a WRITE still stops the run");
  ok(run.book.pages[0].words === "A fox woke up." && run.steps.length === 1 && run.calls === 1 && run.wordsRead > 0, "0.7: and the step that wrote the words is in the record", [run.steps.length, run.calls, run.wordsRead]);
  ok(run.steps[0].actions.length === 2 && run.steps[0].actions[1].failed && /^Not done\. The picture maker could not make the picture: no key The tools after it in this reply were not used\.$/.test(run.steps[0].actions[1].result), "0.7: the step says what was not done", run.steps[0].result);
  ok(run.book.pages[1].words === "" && run.events.length === 1 && run.events[0].step === 1, "0.7: the tools after the failure were not used, and the problem is recorded once");
  ok(/What happened: Not done\./.test(HK.buildPage(h, L, run).text), "0.7: the AI reads about it at its next step");
  // a picture that fails with nothing done before it is still not a step
  run = HK.newRun(L, { pictures: "real" }); threw = false;
  try { await HK.step(run, h, L, { model: replyWith("DRAW 1: a fox\nWRITE 1: A fox."), painter: noKey }); } catch (e) { threw = true; }
  ok(threw && run.steps.length === 0 && run.calls === 0 && run.book.pages[0].words === "", "0.7: a failure with nothing done before it is not counted, as before");
  // the last step allowed: the loop is out of steps
  const h1 = HK.starterHarness(L); h1.loop.everyTool = true; h1.loop.maxSteps = 1;
  run = HK.newRun(L, { pictures: "real" });
  try { await HK.step(run, h1, L, { model: replyWith("WRITE 1: A fox.\nDRAW 1: a fox"), painter: noKey }); } catch (e) { /* expected */ }
  ok(run.status === "out" && run.steps.length === 1, "0.7: a kept step counts toward the loop's limit");

  // 2. A tool switched off while the AI is answering: the reply is read with the tools its page offered.
  const live = HK.starterHarness(L); live.tools.note = true;
  run = HK.newRun(L);
  await HK.step(run, live, L, { model: async () => { live.tools.note = false; live.job = "changed"; return { text: "NOTE: the fox is green" }; } });
  ok(run.steps[0].action.tool === "note" && !run.steps[0].action.error && run.book.notes.length === 1, "0.7: a tool switched off during the answer still works for that step");
  ok(/NOTE: <something to remember>/.test(run.steps[0].page.text) && run.harness.tools.note === true, "0.7: the run keeps the harness the step was made with");
  await HK.step(run, live, L, { model: replyWith("NOTE: again") });
  ok(!!run.steps[1].action.error && !/NOTE: </.test(run.steps[1].page.text) && run.events.some(e => e.kind === "harness" && e.step === 2), "0.7: the change counts from the next step, and is recorded");

  // 3. Lessons in the notebook with no Note tool: the notebook did not stay empty.
  const hl = HK.starterHarness(L); hl.parts.notebook = true; hl.parts.lessons = true;
  const rl = HK.newRun(L, { lessons: ["Last run's Inspector: x"] }); rl.status = "done";
  ok(HK.runNotes(rl, hl).some(n => /started with the last run's lessons, but there is no Note tool/.test(n)) && !HK.runNotes(rl, hl).some(n => /stays empty/.test(n)), "0.7: lessons and no Note tool: not called empty", HK.runNotes(rl, hl));
  const re = HK.newRun(L); re.status = "done";
  ok(HK.runNotes(re, hl).some(n => /so it stays empty/.test(n)), "0.7: no lessons and no Note tool: it stays empty");

  // 4. The hat rule and a picture with no cat.
  const L3 = HK.levelById("hat"), cat = { cast: [{ species: "cat", color: "blue", wears: [] }], hat: "red" };
  const book = HK.newRun(L3).book; book.dice = cat;
  const bare = "a blue cat", hatted = "a blue cat with a red hat";
  [bare, bare, "a red kite in the sky", hatted, hatted, "a red kite in the sky", hatted, hatted].forEach((d, i) => { book.pages[i].words = "w"; book.pages[i].scene = HK.parseDescription(d, mulberry32(i + 1)); });
  const c = HK.inspect(book, L3);
  ok(!c[3].ok && c[3].detail.length === 1 && c[3].detail[0] === "Picture 6: no cat, so no hat on the cat.", "0.7: a later picture with no cat fails the hat rule", c[3].detail);
  ok(!c[2].ok && c[2].detail.some(d => /Picture 3 has no cat/.test(d)), "0.7: an early picture with no cat is the hero check's alone");
}

// ---------------- version 0.7: the bench's rows, kept dice, and harnesses to compare
{
  const L = HK.levelById("hero"), h = HK.starterHarness(L);
  const P = { real: true, model: "painter-1", looker: "looker-1" };
  ok(HK.benchSig(h, "m", P, "book", 0) !== HK.benchSig(h, "m", Object.assign({}, P, { looker: "looker-2" }), "book", 0), "bench: another Looker is another row");
  ok(HK.benchSig(h, "m", P, "poem", 0) === HK.benchSig(h, "m", null, "poem", 0), "bench: a poem's row does not depend on the picture maker");
  ok(HK.benchSig(h, "m", null, "book", 0) === JSON.stringify(h) + "|m", "bench: with the Sketcher and fresh dice the row is as before");
  ok(HK.benchSig(h, "m", null, "book", 7) !== HK.benchSig(h, "m", null, "book", 0) && HK.benchSig(h, "m", null, "book", 7) !== HK.benchSig(h, "m", null, "book", 8), "bench: kept dice are a row of their own, and so is each set");
  // the harness a row was run with
  const tricky = HK.starterHarness(L); tricky.job = 'Say {"a":1}| and }| too.'; tricky.parts.notebook = true;
  eq(HK.benchHarness({ sig: HK.benchSig(tricky, "gpt|x", P, "book", 3) }), tricky, "bench: an old row's harness is read back from its signature");
  eq(HK.benchHarness({ sig: "nonsense", harness: h }), h, "bench: a new row keeps its harness");
  ok(HK.benchHarness({ sig: "nonsense" }) === null && HK.benchHarness(null) === null, "bench: nothing to read back");
  const copy = HK.benchHarness({ harness: h }); copy.job = "x";
  ok(h.job !== "x", "bench: the harness handed back is a copy");
  // kept dice
  const rolls = HK.rollSet(L, 3, mulberry32(4));
  ok(rolls.length === 3 && new Set(rolls.map(r => JSON.stringify(r))).size === 3, "kept dice: three rolls that differ");
  const r1 = HK.newRun(L, { dice: rolls[1] }), r2 = HK.newRun(L, { dice: rolls[1] });
  eq(r1.book.dice, rolls[1], "kept dice: a run can be given its dice");
  r1.book.dice.cast[0].color = "changed";
  ok(rolls[1].cast[0].color !== "changed" && r2.book.dice.cast[0].color !== "changed", "kept dice: each run has its own copy");
  ok(HK.buildPage(h, L, r2).text.includes(HK.diceText(rolls[1])), "kept dice: they are on the first page like any dice");
  const PL = HK.levelById("count"), pr = HK.rollSet(PL, 3, mulberry32(2));
  eq(HK.newRun(PL, { dice: pr[2] }).book.dice, pr[2], "kept dice: a poem's too");
  ok(HK.rollSet({ id: "x", cast: ["fox"] }, 3, () => 0).length === 3, "kept dice: still three when the rolls cannot differ");
  // two harnesses, and where they differ
  const b = HK.starterHarness(L); b.parts.notebook = true; b.tools.note = true; b.job += "\nNote the fox."; b.loop.doneCheck = true; b.parts.recent = "all";
  eq(HK.harnessDiff(h, b), ["the job", "the notebook", "its own last steps", "the Note tool", "the DONE check"], "diff: names what differs");
  eq(HK.harnessDiff(h, HK.starterHarness(L)), [], "diff: nothing differs");
  const pa = HK.starterHarness(PL), pb = HK.starterHarness(PL); pb.tools.listen = true; pb.tools.look = true; pb.parts.book = "words";
  eq(HK.harnessDiff(pa, pb), ["the poem so far", "the Listen tool"], "diff: a poem's parts, and no tool from the other world");
}

// ---------------- version 0.7: what changed on the AI's page between two steps
{
  const L = HK.levelById("hero"), h = HK.starterHarness(L), run = await play(L, h, 3);
  const c2 = HK.pageChanges(run.steps[0].page, run.steps[1].page);
  ok(c2.gone.some(g => g.id === "dice" && g.whole && g.lines[0] === "THE DICE" && /The dice say how the fox looks/.test(g.lines[1])), "changes: the dice are gone at step 2, as a whole part");
  ok(c2.gone.some(g => g.id === "recent" && !g.whole && g.lines.includes("(This is your first step.)")) && c2.added.some(a => a.id === "recent" && !a.whole && a.lines.some(t => /^You already did: /.test(t))), "changes: its own last step is new, the first-step line is gone");
  eq(c2.same.map(x => x.id), ["tools", "job", "how"], "changes: the parts that did not change");
  ok(c2.added.some(a => a.id === "book" && a.lines.length === 1 && /^Page 1: words written/.test(a.lines[0])) && c2.gone.some(g => g.id === "book" && g.lines.length === 1 && /^Page 1: WORDS MISSING/.test(g.lines[0])), "changes: only the line of the book list that changed");
  ok(c2.same.every(x => x.words > 0) && !c2.added.some(a => a.id === "dice"), "changes: word counts for the same parts");
  // a part switched on between steps is new as a whole; with no step before, everything is new
  const h2 = HK.starterHarness(L), r2 = HK.newRun(L, { rng: mulberry32(1) }), m = HK.scriptedModel({ rng: mulberry32(1) });
  await HK.step(r2, h2, L, { model: m, rng: mulberry32(1) });
  h2.parts.notebook = true;
  await HK.step(r2, h2, L, { model: m, rng: mulberry32(1) });
  ok(HK.pageChanges(r2.steps[0].page, r2.steps[1].page).added.some(a => a.id === "notebook" && a.whole && a.lines[0] === "YOUR NOTEBOOK"), "changes: a part switched on is new as a whole");
  const first = HK.pageChanges(null, run.steps[0].page);
  ok(first.added.length === run.steps[0].page.parts.length && first.added.every(a => a.whole) && !first.gone.length && !first.same.length, "changes: at the first step everything is new");
  // the saved record keeps each part's text, so the changes can be worked out from a saved book too
  const rec = HK.recordData(run, h, L, {}, []);
  eq(HK.pageChanges(rec.run.steps[0].page, rec.run.steps[1].page), c2, "changes: the same from a saved record");
  // a line that is there twice and then once
  const twice = { parts: [{ id: "x", label: "X", text: "A\nB\nB", words: 3 }] }, once = { parts: [{ id: "x", label: "X", text: "A\nB\nC", words: 3 }] };
  eq(HK.pageChanges(twice, once), { added: [{ id: "x", label: "X", whole: false, lines: ["C"] }], gone: [{ id: "x", label: "X", whole: false, lines: ["B"] }], same: [] }, "changes: repeated lines are counted");
}

// ---------------- version 0.7: a harness as a file
{
  const L = HK.levelById("hero"), h = HK.starterHarness(L);
  h.parts.notebook = true; h.tools.note = true; h.parts.lessons = true; h.parts.recent = "all"; h.job += "\nFirst, NOTE how the fox looks."; h.loop.maxSteps = 30;
  const text = HK.harnessFile(h, L), data = JSON.parse(text);
  ok(data.kind === "harness-kit-harness" && data.format === 1 && data.kit === HK.version && data.level === "hero" && /Picture Book, 1/.test(data.levelName), "file: says what it is and which level it is for");
  eq(Object.keys(data), ["kind", "format", "kit", "level", "levelName", "summary", "harness"], "file: holds the harness and nothing about keys, settings or the book");
  const back = HK.readHarness(text, "count");
  eq(back, { harness: h, level: "hero", from: "file" }, "file: read back, it is the same harness");
  eq(HK.readHarness("  \n" + text + "\n", "hero").harness, h, "file: pasted text with space around it");
  // a book saved by the kit holds the harness it was made with
  const run = await play(L, h, 2), saved = HK.bookFile(run, HK.starterHarness(L), L, {});
  const fromBook = HK.readHarness(saved, "count");
  ok(fromBook.from === "book" && fromBook.level === "hero", "file: a saved book is read too");
  eq(fromBook.harness, h, "file: and gives the harness the run was made with, not the one on screen when it was saved");
  const PL = HK.levelById("rhyme"), ph = HK.starterHarness(PL); ph.tools.listen = true;
  eq(HK.readHarness(HK.bookFile(await play(PL, ph, 1), ph, PL, {}), "hero"), { harness: ph, level: "rhyme", from: "book" }, "file: a saved poem too");
  // whatever is read is checked part by part
  const odd = HK.readHarness(JSON.stringify({ kind: "harness-kit-harness", level: "hero", harness: { job: 7, extra: "<script>", world: "poem", parts: { notebook: "yes", book: "everything", recent: 4, next: 0, evil: 1 }, tools: { note: 1, listen: 1, format: "c:" }, loop: { maxSteps: 9999, doneCheck: "on" } }, settings: { key: "sk-secret" } }), "hero").harness;
  eq(odd, { world: "book", job: L.job, parts: { notebook: true, book: "progress", recent: 3, next: false }, tools: { note: true, look: false, listen: true }, loop: { maxSteps: 60, stopWhenComplete: false, doneCheck: true, everyTool: false } }, "file: unknown parts are dropped and odd values mended");
  ok(!HK.toolOn(odd, "listen"), "file: a tool from the other world stays off the bench");
  eq(HK.cleanHarness({ parts: { recent: 12 }, loop: { maxSteps: 0 } }, L).parts.recent, "all", "file: more last steps than the screen offers means all");
  eq(HK.cleanHarness({ job: "x".repeat(7000) }, L).job.length, 6000, "file: a job is cut at 6,000 characters");
  eq(HK.cleanHarness(null, L), HK.starterHarness(L).parts.next ? Object.assign(HK.starterHarness(L), { parts: { notebook: false, book: "progress", recent: 0, next: false }, loop: { maxSteps: L.maxSteps, stopWhenComplete: false, doneCheck: false, everyTool: false } }) : null, "file: nothing at all gives a harness with everything off");
  // a bare harness, as text, goes to the level on screen when its world fits
  eq(HK.readHarness(JSON.stringify(h), "friends").level, "friends", "file: a bare harness is for the level on screen");
  const says = t => { try { HK.readHarness(t, "hero"); return ""; } catch (e) { return e.message; } };
  ok(/nothing to read/.test(says("  ")), "file: nothing pasted");
  ok(/cannot be read/.test(says("{ not json")) && /not a harness saved by Harness Kit/.test(says('{"kind":"other"}')) && /not a harness/.test(says("[1,2]")) && /not a harness/.test(says('"hello"')), "file: not a harness");
  ok(/not a book or a poem saved by Harness Kit/.test(says("<!DOCTYPE html><html><body>Hello</body></html>")), "file: some other web page");
  ok(/a level this kit does not have: moon/.test(says(JSON.stringify({ kind: "harness-kit-harness", level: "moon", harness: h }))), "file: a level this kit does not have");
  ok(/does not say which level/.test(says(JSON.stringify(Object.assign({}, h, { world: "poem" })))), "file: a bare harness from the other world");
}

// ---------------- the site's error reports: once, at the top of <head>; every other edition leaves them out
// (How they behave in the page is checked in headless Chrome by tests/reports.mjs.)
{
  const { withoutReports } = await import("../tools/strip-reports.mjs");
  const { spawnSync } = await import("node:child_process");
  const { mkdtempSync, rmSync, readdirSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const path = await import("node:path");
  const BEGIN = "<!-- error-reports: begin", END = "<!-- error-reports: end -->";
  ok(html.split(BEGIN).length === 2 && html.split(END).length === 2, "reports: the block is in index.html once");
  const from = html.indexOf(BEGIN), to = html.indexOf(END) + END.length + 1, block = html.slice(from, to);
  ok(from < html.indexOf("</head>") && html.indexOf("<script") > from && html.indexOf("<script", to) === html.indexOf('<script src="listener-words.js">'), "reports: it is in <head>, before every script of the kit's own");
  const script = /^<!-- error-reports: begin[^\n]*\n<script>\n([\s\S]*)<\/script>\n<!-- error-reports: end -->\n$/.exec(block);
  ok(!!script, "reports: it is one script between its two marker lines");
  let parses = true; try { new vm.Script(script[1]); } catch (e) { parses = false; }
  ok(parses && /\n\(\(\) => \{\n[\s\S]*\n\}\)\(\);\n$/.test(script[1]), "reports: its script parses, and is one function called at once (no globals but window.__report)");
  ok(!/console\.error/.test(block) && /sendDefaultPii: false/.test(block) && !/replayIntegration|browserTracingIntegration|tracesSampleRate/.test(block), "reports: no console.error, no personal data, no replay, no tracing");
  ok(/const SENTRY_DSN = '[^']*';/.test(block) && /location\.hostname === SITE && window\.top === window/.test(block) && /const SITE = 'toontalk\.github\.io';/.test(block), "reports: on only at toontalk.github.io, in the top window, with a DSN");
  const stripped = withoutReports(html);
  ok(stripped === html.slice(0, from) + html.slice(to), "reports: the strip takes out the block and its last newline, nothing else");
  const throws = t => { try { withoutReports(t); return false; } catch (e) { return true; } };
  ok(throws(stripped) && throws(html.replace(block, block + block)), "reports: the strip stops a build when the block is missing or there twice");
  // Every build: none of it in what comes out
  const clean = t => !/sentry/i.test(t) && !/error-reports/.test(t) && !/SENTRY_DSN/.test(t) && !/__reportOn/.test(t);
  const tmp = mkdtempSync(path.join(tmpdir(), "hk-builds-"));
  try {
    const node = (script, dir) => spawnSync(process.execPath, [fileURLToPath(new URL("../tools/" + script, import.meta.url)), dir], { encoding: "utf8" });
    const canvas = node("build-canvas.mjs", path.join(tmp, "canvas")), artifact = node("build-artifact.mjs", path.join(tmp, "artifact"));
    ok(canvas.status === 0 && artifact.status === 0, "reports: both builds run", [canvas.stderr, artifact.stderr]);
    const out = d => readdirSync(path.join(tmp, d)).map(f => [d + "/" + f, readFileSync(path.join(tmp, d, f), "utf8")]);
    const built = [...out("canvas"), ...out("artifact")];
    eq(built.map(b => b[0]).sort(), ["artifact/index.html", "artifact/listener-words.js", "artifact/student-guide.html", "artifact/teacher-guide.html", "canvas/harness-kit-canvas.html"], "reports: what the builds write");
    eq(built.filter(b => !clean(b[1])).map(b => b[0]), [], "reports: no Sentry, no error-reports, no SENTRY_DSN, no __reportOn in anything built");
    ok(readFileSync(path.join(tmp, "artifact", "index.html"), "utf8") === stripped, "reports: the claude.ai edition is index.html without the block");
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}

console.log((fail ? "FAILED" : "ALL PASS") + ": " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
