// Runs Harness Kit's Picture Book (or a poem level, with a plan whose steps name one) with the real Gemini Nano in headless Chrome, using a temporary profile that holds
// a copy of the on-device model. Usage: node nano.mjs <out.json> <plan>
import { launch, sleep, EDGE } from "./cdp.mjs";
import { tmpdir } from "node:os";
import { rmSync, readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";

// HK_BROWSER=edge runs Microsoft's Aion Instruct in headless Edge instead, from a copy of Edge's model (Edge's "Prompt API"
// flag must be on in Ken's Edge, which is how the model got there).
const EDGE_RUN = process.env.HK_BROWSER === "edge";
// HK_MODEL=gemma runs Gemma 4 E2B through the kit's own "gemma" connection (LiteRT-LM on WebGPU) instead of the built-in
// AI (GEMMA_FILE=gemma-4-E4B-it-gpu.litertlm runs its bigger sister, E4B). The model file comes from %LOCALAPPDATA%\hk-models, served on a local port, so a run does not download 2 GB.
const GEMMA_RUN = process.env.HK_MODEL === "gemma";
const GEMMA_FILE = process.env.GEMMA_FILE || "gemma-4-E2B-it-gpu.litertlm";
const GEMMA_NAME = "Gemma 4 " + (/E4B/.test(GEMMA_FILE) ? "E4B" : "E2B");
let modelServer = null, gemmaSize = 0;
if (GEMMA_RUN) {
  const http = await import("node:http"), fs = await import("node:fs");
  const file = path.join(process.env.LOCALAPPDATA, "hk-models", GEMMA_FILE);
  gemmaSize = fs.statSync(file).size;
  modelServer = http.createServer((req, res) => {
    res.writeHead(200, { "content-type": "application/octet-stream", "content-length": gemmaSize, "access-control-allow-origin": "*" });
    fs.createReadStream(file).pipe(res);
  }).listen(8479, "127.0.0.1");
}
// HK_SEED=<number> gives run 1, 2, 3... of every harness the same rolls of the dice each time, so two models can be compared
// fairly, and HK_RUNS=<number> sets how many runs each harness gets. HK_ONLY=<words> runs only the harnesses of the plan whose names match, so a long plan can be run in short parts. With
// Gemma, HK_KEEP=1 keeps the profile (the model stays in its cache), so the next part starts sooner.
const SEED = +process.env.HK_SEED || 0, RUNS = +process.env.HK_RUNS || 0;
const KEEP = GEMMA_RUN && process.env.HK_KEEP === "1", ONLY = new RegExp(process.env.HK_ONLY || "", "i");
const out = process.argv[2], planName = process.argv[3] || "first";
const userData = EDGE_RUN ? path.join(process.env.LOCALAPPDATA, "Microsoft", "Edge", "User Data") : path.join(process.env.LOCALAPPDATA, "Google", "Chrome", "User Data");
const profile = path.join(tmpdir(), (EDGE_RUN ? "hk-edge" : "hk-nano") + (GEMMA_RUN ? "-" + GEMMA_NAME.replace(/\W+/g, "-").toLowerCase() : "") + "-profile");
if (!KEEP) rmSync(profile, { recursive: true, force: true });
mkdirSync(profile, { recursive: true });
const copy = d => spawnSync("robocopy", [path.join(userData, d), path.join(profile, d), "/E", "/NFL", "/NDL", "/NJH", "/NJS"], { stdio: "ignore" });
const ls = JSON.parse(readFileSync(path.join(userData, "Local State"), "utf8"));
const og = ls.optimization_guide || {};
if (GEMMA_RUN) console.log("Gemma: model file " + GEMMA_FILE);
else if (EDGE_RUN) {
  copy("EdgeLLMOnDeviceModel"); copy("EdgeLLMRuntime");
  const llm = JSON.parse(JSON.stringify(ls.edge_llm || {}));
  if (llm.runtime_binary_path) llm.runtime_binary_path = llm.runtime_binary_path.replace(userData, profile);
  writeFileSync(path.join(profile, "Local State"), JSON.stringify({ browser: { enabled_labs_experiments: (ls.browser || {}).enabled_labs_experiments || [] }, edge_llm: llm, edgel_llm: ls.edgel_llm, optimization_guide: og }));
  console.log("model copied:", existsSync(path.join(profile, "EdgeLLMOnDeviceModel")));
} else {
  copy("OptGuideOnDeviceModel");
  writeFileSync(path.join(profile, "Local State"), JSON.stringify({ optimization_guide: { on_device: og.on_device, model_execution: { manifest_asset_ledger: (og.model_execution || {}).manifest_asset_ledger } } }));
  console.log("model copied:", existsSync(path.join(profile, "OptGuideOnDeviceModel")));
}

const NOTE_JOB = "\nIf your notebook is empty, your next step must be a NOTE that says exactly how the fox looks: its color, what it wears, and the color of that. In every DRAW, describe the fox with the exact words from your notebook, because the drawer has not read the story.";
const NOTE_ON = "h.tools.note = true; h.parts.notebook = true; h.loop.maxSteps = 26; h.job += " + JSON.stringify(NOTE_JOB) + ";";
const NO_POINTER = "t => t.replace(/\\nFirst thing missing:.*$/m, '')";
const JOB_LAST = "t => { const p = t.split('\\n\\n'); const job = p.shift(); p.splice(p.length - 1, 0, job); return p.join('\\n\\n'); }";
const FIXED = "h.job += " + JSON.stringify("\nThe fox is lavender and wears a yellow scarf. In every DRAW, call it \"a lavender fox with a yellow scarf\", because the drawer has not read the story.") + ";";
const POINTER_LAST = "t => { const m = /\\n(First thing missing:.*|Nothing is missing\\.)$/m.exec(t); if (!m) return t; return t.replace(m[0], '').replace('\\n\\nWhat is your next step?', '\\n\\n' + m[1] + '\\n\\nWhat is your next step?'); }";
const POEM_GOOD = "h.tools.note = true; h.tools.listen = true; h.parts.notebook = true; h.loop.stopWhenComplete = false; h.loop.doneCheck = true; h.loop.maxSteps = 30; h.job += " + JSON.stringify("\nIf your notebook is empty, first note what the dice say.") + ";";
// A student's trick for poems: split every word into its syllables with hyphens, so counting syllables is counting pieces.
const HYPH = "h.tools.note = true; h.tools.listen = true; h.parts.notebook = true; h.parts.book = 'words'; h.parts.recent = 3; h.loop.stopWhenComplete = false; h.loop.doneCheck = true; h.loop.maxSteps = 40; h.job += " + JSON.stringify(
  "\nIf your notebook is empty, NOTE the dice line exactly as it is written." +
  "\nWrite every word split into its syllables with hyphens, like whis-per or moon-light. A line with 5 syllables has 5 pieces, like: Dark waves whis-per low." +
  "\nWhen every line is written, LISTEN to the whole poem. Then write again each line whose count is not the number in your notebook.") + ";";
// A short job built round the loop: note the dice, then write, listen, and write again until the count is right.
const LOOP = "h.tools.note = true; h.tools.listen = true; h.parts.notebook = true; h.parts.recent = 2; h.loop.stopWhenComplete = false; h.loop.doneCheck = true; h.loop.maxSteps = 60; h.job = " + JSON.stringify(
  "Write a poem with 6 lines about the sea at night.\nEach line has the number of syllables the dice say.\n" +
  "If your notebook is empty, NOTE the dice line exactly as it is written.\n" +
  "After you WRITE a line, LISTEN to that line. If its count is not the number for that line in your notebook, WRITE that line again.") + ";";
const PLANS = {
  poem: [{ name: "count starter", level: "count", runs: 2, change: "" }, { name: "count notebook + listen", level: "count", runs: 2, change: POEM_GOOD }],
  poemnote: [{ name: "count, note must come first", level: "count", runs: 3, change: POEM_GOOD.replace("If your notebook is empty, first note what the dice say.", "If your notebook is empty, your next step must be a NOTE that copies exactly how many syllables the dice say each line has.") }],
  // Poem Level 1, harnesses a student could build (switches and job lines only).
  poemtry: [
    { name: "A no pointer, note first", level: "count", runs: 2, change: POEM_GOOD + "h.parts.next = false;" },
    { name: "B A + words, last 3, listen and fix", level: "count", runs: 2, change: POEM_GOOD + "h.parts.next = false; h.parts.book = 'words'; h.parts.recent = 3; h.job += " + JSON.stringify("\nAfter you write a line, LISTEN to it. If the Listener's count is not the number in your notebook for that line, write that line again, shorter or longer.") + ";" },
    { name: "C B + one-syllable words", level: "count", runs: 2, change: POEM_GOOD + "h.parts.next = false; h.parts.book = 'words'; h.parts.recent = 3; h.job += " + JSON.stringify("\nUse only short words of one syllable, so a line has as many syllables as words.\nAfter you write a line, LISTEN to it. If the Listener's count is not the number in your notebook for that line, write that line again, shorter or longer.") + ";" }
  ],
  poemhyph: [
    { name: "D hyphens, pointer on", level: "count", runs: 2, change: HYPH },
    { name: "E hyphens, pointer off", level: "count", runs: 2, change: HYPH + "h.parts.next = false;" }
  ],
  poemloop: [
    { name: "F listen loop, pointer off", level: "count", runs: 2, change: LOOP + "h.parts.next = false;" },
    { name: "G listen loop, pointer on", level: "count", runs: 2, change: LOOP },
    { name: "H F + one syllable fewer", level: "count", runs: 2, change: LOOP + "h.parts.next = false; h.job += " + JSON.stringify("\nYour lines come out one syllable too long, so aim for one syllable fewer.") + ";" }
  ],
  // NOT a student harness: a stand-in for a possible kit option that shows, on every page, each line's target and the
  // count the Listener hears. It measures whether feedback on the page, rather than a better job, would let Nano pass.
  poemfeedback: [{ name: "S counts on every page (kit option stand-in)", level: "count", runs: 3, change: "h.parts.book = 'words'; h.loop.stopWhenComplete = false; h.loop.doneCheck = true; h.loop.maxSteps = 40; h.job = " + JSON.stringify("Write a poem with 6 lines about the sea at night.\nEach line needs the number of syllables shown for it in THE POEM SO FAR.\nWrite a line again whenever the Listener hears a different number.") + ";",
    transform: "t => t.replace(/THE POEM SO FAR\\n[\\s\\S]*?\\n\\n/, 'THE POEM SO FAR\\n' + run.book.lines.map((l, i) => 'Line ' + (i + 1) + ' needs ' + run.book.dice.counts[i] + ' syllables: ' + (l ? '\"' + l + '\" (the Listener hears ' + HK.countText(HK.hearLine(l)) + ')' : 'MISSING')).join('\\n') + '\\n\\n')" }],
  rhyme: [{ name: "rhyme starter", level: "rhyme", runs: 2, change: "" }, { name: "rhyme notebook + listen", level: "rhyme", runs: 2, change: POEM_GOOD }],
  beat: [{ name: "beat notebook + listen", level: "beat", runs: 2, change: POEM_GOOD }],
  notefirst: [
    { name: "V0 current", runs: 3, change: NOTE_ON, stopAfter: 3 },
    { name: "V1 no pointer", runs: 3, change: NOTE_ON, stopAfter: 3, transform: NO_POINTER },
    { name: "V2 job last", runs: 3, change: NOTE_ON, stopAfter: 3, transform: JOB_LAST },
    { name: "V3 job last, no pointer", runs: 3, change: NOTE_ON, stopAfter: 3, transform: "t => (" + JOB_LAST + ")((" + NO_POINTER + ")(t))" }
  ],
  fixed: [{ name: "fixed look in the job", runs: 3, change: FIXED }],
  pointerlast: [{ name: "B notebook", runs: 3, change: NOTE_ON, transform: POINTER_LAST }, { name: "B fixed look", runs: 3, change: FIXED, transform: POINTER_LAST }],
  final: [{ name: "starter", runs: 3, change: "" }, { name: "notebook", runs: 3, change: NOTE_ON }, { name: "fixed look in the job", runs: 2, change: FIXED }],
  starter: [{ name: "starter", runs: 2, change: "" }],
  notebook: [{ name: "notebook", runs: 2, change: NOTE_ON }],
  both: [{ name: "starter", runs: 3, change: "" }, { name: "notebook", runs: 3, change: NOTE_ON }],
  // Aion Instruct (Edge) answers the same page the same way every time, so the starter loops on page 1. Switches and job lines a student could try.
  aion: [
    { name: "A words + last 3", runs: 1, change: "h.parts.book = 'words'; h.parts.recent = 3;", keepPages: true },
    { name: "B A + draw after write", runs: 1, change: "h.parts.book = 'words'; h.parts.recent = 3; h.job += " + JSON.stringify("\nAfter you WRITE a page, your next step is to DRAW that same page. Never WRITE a page that already has words.") + ";" },
    { name: "C B + pointer last", runs: 1, change: "h.parts.book = 'words'; h.parts.recent = 3; h.job += " + JSON.stringify("\nAfter you WRITE a page, your next step is to DRAW that same page. Never WRITE a page that already has words.") + ";", transform: POINTER_LAST }
  ],
  // The kit's "every tool in a reply" switch (h.loop.everyTool), made for Aion Instruct.
  aionevery: [
    { name: "starter + every tool", runs: 2, change: "h.loop.everyTool = true;" },
    { name: "notebook + every tool", runs: 2, change: NOTE_ON + "h.loop.everyTool = true;" },
    { name: "poem count starter + every tool", level: "count", runs: 1, change: "h.loop.everyTool = true;" },
    { name: "poem count notebook + listen + every tool", level: "count", runs: 1, change: POEM_GOOD + "h.loop.everyTool = true;" }
  ],
  aionevery2: [
    { name: "starter + every tool + done check", runs: 2, change: "h.loop.everyTool = true; h.loop.doneCheck = true;" },
    { name: "notebook + every tool + done check", runs: 2, change: NOTE_ON + "h.loop.everyTool = true; h.loop.doneCheck = true;" },
    { name: "poem count starter + every tool + done check", level: "count", runs: 1, change: "h.loop.everyTool = true; h.loop.doneCheck = true;" },
    { name: "poem count notebook + listen + every tool", level: "count", runs: 1, change: POEM_GOOD + "h.loop.everyTool = true;" }
  ],
  // Poem Level 1 (counted lines) on Aion with every tool in a reply: the student harnesses tried on Nano.
  aionpoem: [
    { name: "P1 starter + every tool + done check", level: "count", runs: 2, change: "h.loop.everyTool = true; h.loop.doneCheck = true;" },
    { name: "P2 notebook + listen and fix + every tool", level: "count", runs: 2, change: POEM_GOOD + "h.loop.everyTool = true; h.parts.book = 'words'; h.parts.recent = 3; h.job += " + JSON.stringify("\nAfter you write a line, LISTEN to it. If the Listener's count is not the number in your notebook for that line, write that line again, shorter or longer.") + ";" },
    { name: "P3 listen loop + every tool", level: "count", runs: 2, change: LOOP + "h.loop.everyTool = true;" },
    { name: "P4 hyphens + every tool", level: "count", runs: 2, change: HYPH + "h.loop.everyTool = true;" },
    { name: "P5 one-syllable words + every tool", level: "count", runs: 2, change: POEM_GOOD + "h.loop.everyTool = true; h.parts.book = 'words'; h.parts.recent = 3; h.job += " + JSON.stringify("\nUse only short words of one syllable, so a line has as many syllables as words.\nAfter you write a line, LISTEN to it. If the Listener's count is not the number in your notebook for that line, write that line again, shorter or longer.") + ";" }
  ],
  aionlast: [
    // NOT a student harness: stand-in for a kit option that uses the LAST tool line in a reply instead of the first.
    { name: "S A, last tool line used (kit option stand-in)", runs: 2, change: "h.parts.book = 'words'; h.parts.recent = 3;", replyTransform: "t => { const ls = t.split('\\n').filter(l => /^\\s*(WRITE|DRAW|NOTE|LOOK|LISTEN|DONE)\\b/.test(l)); return ls.length ? ls[ls.length - 1].trim() : t; }" }
  ],
  first: [
    { name: "starter", runs: 2, change: "" },
    { name: "notebook", runs: 2, change: "h.tools.note = true; h.parts.notebook = true; h.loop.maxSteps = 26; h.job += " + JSON.stringify(NOTE_JOB) + ";" }
  ]
};
// Aion, every tool: the "counts on every page" stand-in, to see whether it can fix a line when the target sits beside the count.
PLANS.aionpoemfb = [Object.assign({}, PLANS.poemfeedback[0], { name: "S counts on every page + every tool (kit option stand-in)", runs: 2, change: PLANS.poemfeedback[0].change + "h.loop.everyTool = true;" })];
const plan = PLANS[planName].filter(p => ONLY.test(p.name));

const page = EDGE_RUN ? await launch({ port: 9343, profile, exe: EDGE }) : GEMMA_RUN ? await launch({ port: 9342, profile }) : await launch({ port: 9342, profile, flags: ["--enable-features=OptimizationGuideOnDeviceModel:BypassPerfRequirement/true,PromptAPIForGeminiNano"] });
const results = [];
try {
  await page.goto("http://127.0.0.1:8477/");
  let avail = "";
  if (GEMMA_RUN) {
    const t0 = Date.now();
    avail = await page.eval(`(async () => { Object.assign(HK.GEMMAS.${GEMMA_NAME.slice(-3)}, { size: ${gemmaSize}, url: "http://127.0.0.1:8479/${GEMMA_FILE}" }); try { const r = await HK.makeModel({ connection: "gemma", gemma: "${GEMMA_NAME.slice(-3)}" }, {})("Reply with the one word READY.", {}); return r.text; } catch (e) { return "FAILED " + e.message; } })()`);
    console.log("Gemma ready in " + Math.round((Date.now() - t0) / 1000) + " s:", avail);
    if (/^FAILED/.test(avail)) throw new Error(avail);
  }
  for (let i = 0; i < 20 && !GEMMA_RUN; i++) { avail = await page.eval("typeof LanguageModel === 'undefined' ? 'no API' : LanguageModel.availability({expectedInputs:[{type:'text',languages:['en']}],expectedOutputs:[{type:'text',languages:['en']}]})"); if (avail === "available") break; await sleep(1500); }
  if (!GEMMA_RUN) {
    console.log((EDGE_RUN ? "Aion Instruct" : "Gemini Nano") + ":", avail, "| the kit calls it", await page.eval("HK.builtIn().model"));
    if (avail !== "available") throw new Error("The built-in model is not available: " + avail);
  }
  for (const p of plan) for (let r = 0; r < (RUNS || p.runs); r++) {
    await page.eval(`(() => {
      const L = HK.levelById("${p.level || "hero"}"), h = HK.starterHarness(L); ${p.change}
      let seed = ${SEED}; const rng = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
      const run = HK.newRun(L, ${SEED ? `{ dice: HK.rollSet(L, 12, rng)[${r % 12}] }` : "{}"}), base = HK.makeModel({ connection: "${GEMMA_RUN ? "gemma" : "nano"}", gemma: "${GEMMA_NAME.slice(-3)}" }, {}), tf = ${p.transform || "t => t"}, model = (t, o) => { const u = tf(t); if (window.__keep && window.__pages.length < 3) window.__pages.push(u); const rf = ${p.replyTransform || "null"}; return rf ? base(u, o).then(a => Object.assign({}, a, { text: rf(a.text) })) : base(u, o); };
      window.__r = { run, done: false, error: "" }; window.__pages = []; window.__keep = ${!!p.keepPages};
      (async () => { try { while (run.status === "ready" && run.steps.length < ${p.stopAfter || 99}) await HK.step(run, h, L, { model }); } catch (e) { window.__r.error = e.message || String(e); } window.__r.done = true; })();
    })()`);
    const t0 = Date.now();
    let last = 0;
    for (;;) {
      await sleep(GEMMA_RUN ? 1000 : 4000);
      const st = await page.eval("JSON.stringify({ n: __r.run.steps.length, done: __r.done, error: __r.error })").then(JSON.parse);
      if (st.n !== last) { last = st.n; process.stdout.write(" " + st.n); }
      if (st.done) break;
      if (Date.now() - t0 > 12 * 60000) { console.log(" (timed out)"); break; }
    }
    const res = await page.eval(`JSON.stringify({ status: __r.run.status, error: __r.error, wordsRead: __r.run.wordsRead, notes: __r.run.book.notes,
      model: "${GEMMA_RUN ? GEMMA_NAME : EDGE_RUN ? "Aion Instruct" : "Gemini Nano"}", steps: __r.run.steps.map(s => ({ n: s.n, reply: s.reply.slice(0, 500), act: HK.actionText(s.action), acts: (s.actions || []).map(d => HK.actionText(d.action)), err: s.action.error || "", result: s.result, ms: s.ms })),
      dice: __r.run.book.dice, lines: __r.run.book.lines ? __r.run.book.lines.map(t => t ? t + "  [" + HK.countText(HK.hearLine(t)) + "]" : "") : undefined,
      pages: (__r.run.book.pages || []).map(p => ({ words: p.words, desc: p.desc, drew: p.scene ? HK.describeScene(p.scene) : "", madeUp: p.scene ? p.scene.madeUp : [] })),
      pagesSeen: window.__pages, checks: HK.inspect(__r.run.book, HK.levelById("${p.level || "hero"}")) })`).then(JSON.parse);
    res.plan = p.name; res.seconds = Math.round((Date.now() - t0) / 1000);
    results.push(res);
    writeFileSync(out, JSON.stringify(results, null, 1));
    console.log("\n" + p.name + " run " + (r + 1) + ": " + res.status + ", " + res.steps.length + " steps, " + res.seconds + " s, checks " + res.checks.map(c => (c.ok ? "✓" : "✗") + c.short).join(" ") + (res.error ? "  ERROR " + res.error : ""));
  }
  console.log("page errors:", JSON.stringify(page.errors));
} catch (e) { console.log("FAILED:", e.message); }
finally { await page.close(); if (modelServer) modelServer.close(); await sleep(1500); if (!KEEP) try { rmSync(profile, { recursive: true, force: true }); } catch (e) { console.log("profile not removed:", e.message); } }
