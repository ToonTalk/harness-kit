// Makes the film of Harness Kit: demo.mp4, its captions demo.vtt and its still picture demo-poster.jpg.
//
//   node tools/make-demo-video.mjs record   has the real AI (Gemma 4 E4B, on the graphics card) do the film's runs, and keeps
//                                           what it was asked and what it answered in tools/demo-run.json
//   node tools/make-demo-video.mjs voice    makes the narration with OpenAI (needs OPENAI_API_KEY)
//   node tools/make-demo-video.mjs film     films the real page in Chromes nobody sees ("film 0 10": only seconds 0 to 10
//                                           again, when nothing else has changed)
//   node tools/make-demo-video.mjs mix      puts the pictures and the voices together
//   node tools/make-demo-video.mjs look 12 30.5   only the pictures at those seconds, to look at (in the work folder)
//
// What is real in the film and what is not. The page is the real page (index.html). Every answer in it is one Gemma gave
// to that very page of words, in "record"; the film hands the answers back, so the runs come out as they did, at an even
// pace that a viewer can follow (Gemma's own steps take 1 to 3 seconds, after about 20 seconds to start). The dice are
// chosen by a fixed seed, so that the recorded run and the filmed one have the same fox. The pointer, the rings of light
// the opening and
// the last card are the film's. The page is filmed picture by picture with a clock the film controls.
//
// Needs Node 22 or later, Chrome, the preview server on 8477 (any static server for this folder), and ffmpeg (on the
// PATH, or its path in FFMPEG). "record" also needs Gemma's file in HK_MODELS, or in %LOCALAPPDATA%/hk-models.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { launch, sleep } from "./cdp.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), work = process.env.DEMO_WORK || path.join(tmpdir(), "hk-demo");
const ffmpeg = process.env.FFMPEG || "ffmpeg", runFile = path.join(root, "tools", "demo-run.json"), URL0 = process.env.DEMO_URL || "http://127.0.0.1:8477/";
const FPS = 30, SEED = +(process.env.DEMO_SEED || 88), W = 1920, H = 1080;
mkdirSync(path.join(work, "voice"), { recursive: true });

// ---- what the student changes, in the film and in the recording alike
const JOB2 = "Make a picture book with 6 pages about a fox who learns to fly a kite.\nThe fox looks the way the dice say.\nIf your notebook is empty, first NOTE exactly how the fox looks.\nFor each page, write the words, then draw the picture.\nIn every DRAW, copy the fox's look from your notebook.";

// ---- the words. `who` is "narrator" or "ai" (the AI's own words, read in another voice). `show`: how it is written in the captions.
const VOICES = {
  narrator: { voice: "coral", instructions: "A warm, curious teacher showing students aged 11 to 17 something clever. Natural, clear and lively, with a smile in the voice. A brisk, even pace with no long pauses." },
  ai: { voice: "echo", instructions: "A friendly, slightly robotic storybook helper reading out its own short answer. Light, even and clear." }
};
const LINES = JSON.parse(readFileSync(path.join(root, "tools", "demo-words.json"), "utf8"));

const run = (args, opts = {}) => { const r = spawnSync(ffmpeg, args, { encoding: "utf8", maxBuffer: 1 << 26, ...opts }); if (r.error) { console.log("Could not run ffmpeg (" + ffmpeg + "): " + r.error.message); process.exit(1); } return r; };
const seconds = file => { const m = /Duration: (\d+):(\d+):([\d.]+)/.exec(run(["-hide_banner", "-i", file]).stderr); return m ? +m[1] * 3600 + +m[2] * 60 + +m[3] : 0; };
const voiceFile = l => path.join(work, "voice", l.id + "-" + createHash("sha1").update(JSON.stringify([l.say || l.text, VOICES[l.who || "narrator"]])).digest("hex").slice(0, 10) + ".wav");
const cutFile = l => voiceFile(l).replace(/\.wav$/, ".cut.wav");

// =============================================================== voice
async function voice() {
  const key = process.env.OPENAI_API_KEY, CUT = "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.04";
  await Promise.all(LINES.map(async l => {
    const file = voiceFile(l);
    if (!existsSync(file)) {
      if (!key) { console.log("Set OPENAI_API_KEY to make the narration."); process.exit(1); }
      const r = await fetch("https://api.openai.com/v1/audio/speech", { method: "POST", headers: { authorization: "Bearer " + key, "content-type": "application/json" }, body: JSON.stringify({ model: "gpt-4o-mini-tts", input: l.say || l.text, response_format: "wav", ...VOICES[l.who || "narrator"] }) });
      if (!r.ok) { console.log("OpenAI said no: HTTP " + r.status + " " + (await r.text()).slice(0, 300)); process.exit(1); }
      writeFileSync(file, Buffer.from(await r.arrayBuffer()));
    }
    if (!existsSync(cutFile(l))) run(["-hide_banner", "-y", "-i", file, "-af", `${CUT},areverse,${CUT},areverse`, cutFile(l)]);
  }));
  for (const l of LINES) console.log("  " + l.id.padEnd(4) + seconds(cutFile(l)).toFixed(2).padStart(6) + " s  " + l.text);
}

// =============================================================== in the page
// Put in before the page's own script. In the film the page's clock is ours: nothing moves until the film says so.
function stage(opts) {
  const S = window.__stage = { opts, asked: [], log: [] };
  let seed = 1;
  S.seed = n => { seed = n >>> 0; };
  Math.random = () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  localStorage.setItem("harness-kit.v1", JSON.stringify({ settings: { connection: "gemma", gemma: "E4B" } }));
  if (!opts.film) return;
  // ---- the film's clock
  const T = S.T = { now: 0, on: false, timers: new Map(), id: 1, raf: [] }, realNow = performance.now.bind(performance), realTimeout = setTimeout.bind(window);
  const t0 = Date.now();
  performance.now = () => (T.on ? T.now : realNow());
  Date.now = () => (T.on ? t0 + Math.round(T.now) : t0);
  const add = (f, ms, args, every) => { const id = T.id++; T.timers.set(id, { at: T.now + Math.max(0, +ms || 0), f, args, every }); return id; };
  window.setTimeout = (f, ms, ...a) => add(f, ms, a, 0);
  window.setInterval = (f, ms, ...a) => add(f, ms, a, Math.max(4, +ms || 4));
  window.clearTimeout = window.clearInterval = id => { T.timers.delete(id); };
  window.requestAnimationFrame = f => { const id = T.id++; T.raf.push([id, f]); return id; };
  window.cancelAnimationFrame = id => { T.raf = T.raf.filter(r => r[0] !== id); };
  const settle = async () => { for (let i = 0; i < 3; i++) await new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); }); };
  const born = new WeakMap();
  S.dirty = true;
  S.tick = async ms => {
    const end = T.now + ms;
    T.on = true;
    for (;;) {
      let next = null, nid = 0;
      for (const [id, t] of T.timers) if (t.at <= end && (!next || t.at < next.at)) { next = t; nid = id; }
      if (!next) break;
      T.now = Math.max(T.now, next.at);
      if (next.every) next.at += next.every; else T.timers.delete(nid);
      try { typeof next.f === "function" ? next.f(...next.args) : 0; } catch (e) { S.log.push("ERROR " + e.message); }
      await settle();
    }
    T.now = end;
    const raf = T.raf; T.raf = [];
    for (const [, f] of raf) f(T.now);
    if (raf.length) S.dirty = true;
    await settle();
    for (const a of document.getAnimations()) {
      if (!born.has(a)) { born.set(a, T.now); a.pause(); }
      const c = a.effect && a.effect.getComputedTiming().endTime, at = T.now - born.get(a);
      S.dirty = true;
      if (c !== Infinity && at >= c) a.finish(); else a.currentTime = at;
    }
    if (S.move) S.move();
    const d = S.dirty; S.dirty = false;
    return { now: T.now, clip: S.cam, dirty: d, done: !!S.over };
  };
  // ---- the AI: it hands back what Gemma answered to this very page
  S.model = () => async (text, o) => {
    const hit = opts.answers.find(a => a.page === text);
    await new Promise((r, no) => { const id = setTimeout(r, S.pace); if (o && o.signal) o.signal.addEventListener("abort", () => { clearTimeout(id); no(new Error("Stopped.")); }); });
    if (!hit) { S.log.push("NOT RECORDED: " + text.slice(-160)); return { text: "DONE", model: "?" }; }
    return { text: hit.reply, model: "Gemma 4 E4B (in this page)" };
  };
  S.pace = 1000;
}

// The film's story, run inside the page on the film's clock. Everything it uses is here, so it can be read from top to bottom.
function director(D) {
  const S = window.__stage, T = S.T, $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)];
  HK.makeModel = S.model;
  HK.gemmaStatus = async () => "available";   // the film's Chrome has no model of its own: the answers are the recorded ones
  document.documentElement.style.overflow = "hidden";
  const wait = s => new Promise(r => setTimeout(r, s * 1000)), log = w => S.log.push([+(T.now / 1000).toFixed(3), w]);
  const ease = u => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
  const box = q => { const r = (typeof q === "string" ? $(q) : q).getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
  const join = (...qs) => { const b = qs.map(box), x = Math.min(...b.map(r => r.x)), y = Math.min(...b.map(r => r.y)); return { x, y, w: Math.max(...b.map(r => r.x + r.w)) - x, h: Math.max(...b.map(r => r.y + r.h)) - y }; };
  // ---- the camera: a 16:9 window on the page
  const VW = innerWidth, VH = innerHeight;
  let cam = { x: 0, y: 0, width: VW }, from = null, to = null, c0 = 0, c1 = 0;
  const frameOf = (r, pad, min = 620) => { const w = Math.min(VW, Math.max(min, r.w + 2 * pad, (r.h + 2 * pad) * 16 / 9)), h = w * 9 / 16; return { width: w, x: Math.max(0, Math.min(VW - w, r.x + r.w / 2 - w / 2)), y: Math.max(0, Math.min(VH - h, r.y + r.h / 2 - h / 2)) }; };
  const look = (r, { pad = 24, s = 1.1, min } = {}) => { from = { ...cam }; to = r.width ? r : frameOf(r, pad, min); c0 = T.now; c1 = T.now + s * 1000; return wait(s); };
  const at = (x, y, width) => ({ x, y, width });
  // ---- the pointer, the rings of light and the title cards
  const layer = document.createElement("div");
  layer.style.cssText = "position:absolute;left:0;top:0;width:0;height:0;z-index:99999;pointer-events:none";
  layer.innerHTML = '<svg id="fpoint" width="30" height="34" viewBox="0 0 24 27" style="position:absolute;opacity:0;overflow:visible"><path d="M2 1 L2 21 L7 16.4 L10.4 24.2 L14 22.6 L10.7 15 L17.6 14.6 Z" fill="#fff" stroke="#1f2328" stroke-width="1.8" stroke-linejoin="round"/></svg>';
  document.body.append(layer);
  const pt = layer.querySelector("#fpoint"), P = { x: 900, y: 600, fx: 0, fy: 0, tx: 0, ty: 0, a: 0, b: 0 };
  const put = () => { pt.style.left = P.x - 2 + "px"; pt.style.top = P.y - 1 + "px"; };
  const goTo = (x, y, s = 0.7) => { if (pt.style.opacity !== "1") { P.x = x + 90; P.y = y + 110; } pt.style.opacity = 1; Object.assign(P, { fx: P.x, fy: P.y, tx: x, ty: y, a: T.now, b: T.now + s * 1000 }); return wait(s); };
  const goOn = (q, s, dx, dy) => { const r = box(q); return goTo(r.x + (dx == null ? r.w / 2 : dx), r.y + (dy == null ? r.h * 0.55 : dy), s); };
  const press = async q => {   // a ripple, and the click itself
    const e = typeof q === "string" ? $(q) : q, dot = document.createElement("div"), n = T.now;
    dot.style.cssText = `position:absolute;left:${P.x}px;top:${P.y}px;border-radius:50%;background:rgba(37,99,235,.35);transform:translate(-50%,-50%)`; layer.append(dot);
    grow.push(() => { const u = (T.now - n) / 380; dot.style.width = dot.style.height = 12 + 44 * u + "px"; dot.style.opacity = 1 - u; if (u >= 1) dot.remove(); return u < 1; });
    log("click"); e.click(); await wait(0.12); S.dirty = true;
  };
  const grow = [];
  const ring = (q, color = "#f59e0b", pad = 5) => {
    const r = q.w ? q : box(q), d = document.createElement("div"), n = T.now; let end = 0;
    d.style.cssText = `position:absolute;left:${r.x - pad}px;top:${r.y - pad}px;width:${r.w + 2 * pad}px;height:${r.h + 2 * pad}px;box-sizing:border-box;border:4px solid ${color};border-radius:12px;opacity:0;box-shadow:0 0 0 5px ${color}33`; layer.append(d);
    grow.push(() => { const u = Math.min(1, (T.now - n) / 250), o = end ? 1 - (T.now - end) / 250 : u; d.style.opacity = Math.max(0, o); if (end && o <= 0) { d.remove(); return false; } return true; });
    return () => { end = T.now; };
  };
  // something drawn by the film that moves by itself: f is handed the seconds since it began, at every picture
  const over = f => { const n = T.now; f(0); grow.push(() => { f((T.now - n) / 1000); return T.now - n < 10500; }); };
  const card = html => {   // over the whole picture, as big as the camera's window is now
    const c = to || cam, k = c.width / 1280, d = document.createElement("div"), n = T.now; let end = 0, full = false;
    d.style.cssText = `position:absolute;left:${c.x}px;top:${c.y}px;width:1280px;height:720px;transform-origin:0 0;transform:scale(${k});background:#1c2430;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;opacity:0`;
    d.innerHTML = html; layer.append(d);
    grow.push(() => { const u = full ? 1 : Math.min(1, (T.now - n) / 400), o = end ? 1 - (T.now - end) / 500 : u; d.style.opacity = Math.max(0, o); if (end && o <= 0) { d.remove(); return false; } return true; });
    return { d, off: () => { end = T.now; }, now: () => { full = true; d.style.opacity = 1; } };
  };
  S.cam = cam;
  S.move = () => {
    if (to) { const u = Math.min(1, (T.now - c0) / Math.max(1, c1 - c0)), k = ease(u); cam = { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k, width: from.width + (to.width - from.width) * k }; S.dirty = true; if (u >= 1) { cam = { ...to }; to = null; } }
    S.cam = { x: cam.x, y: cam.y, width: cam.width, height: cam.width * 9 / 16 };
    if (P.b) { const u = Math.min(1, (T.now - P.a) / Math.max(1, P.b - P.a)), k = ease(u); P.x = P.fx + (P.tx - P.fx) * k; P.y = P.fy + (P.ty - P.fy) * k; put(); S.dirty = true; if (u >= 1) P.b = 0; }
    for (let i = grow.length - 1; i >= 0; i--) { S.dirty = true; if (!grow[i]()) grow.splice(i, 1); }
  };
  new MutationObserver(() => { S.dirty = true; }).observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
  // ---- the voices: a line is said for as long as it lasts
  let free = 0;
  const say = async (id, gap = 0.25) => { const l = D.lines[id]; if (!l) { log("NO LINE " + id); return; } if (free > T.now) await wait((free - T.now) / 1000); log("say " + id); free = T.now + (l + gap) * 1000; return wait(l + gap); };
  const steps = () => $$("#runcol .steps li").length;
  const until = async f => { for (let i = 0; i < 4000 && !f(); i++) await wait(1 / 30); if (!f()) log("ERROR gave up waiting"); };
  const running = () => !!$("#runcol .status .spin");
  const type = async (el, text, s) => { const old = el.value; let k = 0; while (k < text.length && text[k] === old[k]) k++; const n = Math.ceil(s * 30), rest = text.length - k; for (let i = 1; i <= n; i++) { el.value = text.slice(0, k + Math.round(rest * i / n)); el.scrollTop = el.scrollHeight; S.dirty = true; await wait(1 / 30); } el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); };
  const tools = { S, T, D, $, $$, wait, log, box, join, look, at, goTo, goOn, press, ring, card, say, steps, until, running, type, pt, over };
  S.start = async () => { try { await window.__story(tools); } catch (e) { log("ERROR " + (e.stack || e.message)); } log("the end"); S.over = true; };
}

// =============================================================== record
async function record() {
  const dir = process.env.HK_MODELS || path.join(process.env.LOCALAPPDATA || "", "hk-models"), profile = mkdtempSync(path.join(tmpdir(), "hk-record-")), t0 = Date.now(), T = () => Math.round((Date.now() - t0) / 1000) + " s";
  const srv = http.createServer((q, r) => { const f = path.join(dir, path.basename(q.url)); r.writeHead(200, { "content-type": "application/octet-stream", "content-length": statSync(f).size, "access-control-allow-origin": "*" }); createReadStream(f, { highWaterMark: 1 << 20 }).pipe(r); });
  await new Promise(ok => srv.listen(0, "127.0.0.1", ok));
  const page = await launch({ profile });
  try {
    await page.send("Page.addScriptToEvaluateOnNewDocument", { source: `(${stage})(${JSON.stringify({ film: false })})` });
    await page.goto(URL0); await sleep(1200);
    await page.eval(`HK.GEMMAS.E4B.url = "http://127.0.0.1:${srv.address().port}/gemma-4-E4B-it-gpu.litertlm"; HK.gemmaPrepare(HK.GEMMAS.E4B).then(() => 1)`, 120000);
    console.log(T(), "the model is here");
    await page.eval(`(() => { const make = HK.makeModel; window.kept = []; HK.makeModel = (...a) => { const f = make(...a); return async (text, o) => { const t = performance.now(), r = await f(text, o); kept.push({ page: text, reply: r.text, ms: Math.round(performance.now() - t) }); return r; }; }; })()`);
    const go = async (seed, act) => page.eval(`(async () => { __stage.seed(${seed}); document.querySelector("[data-act=${act}]").click(); await new Promise(r => setTimeout(r, 400)); while (document.querySelector("#runcol .status .spin") || document.querySelector("[data-act=stop]:not([disabled])")) await new Promise(r => setTimeout(r, 150)); return JSON.stringify({ dice: (document.querySelector("#bookcol") || document.body).innerText.match(/The dice say[^.]*\\./), steps: document.querySelectorAll("#runcol .steps li").length, insp: [...document.querySelectorAll("#bookcol li")].map(e => e.innerText).slice(0, 12) }); })()`, 170000);
    const show = (n, r) => { const o = JSON.parse(r); console.log(T(), n, o.dice && o.dice[0], o.steps, "steps", "\n    " + o.insp.join("\n    ")); };
    await page.eval(`document.querySelector('[data-act=level][data-id="friends"]').click(); __stage.seed(${SEED}); document.querySelector('[data-act=level][data-id="hero"]').click(); 1`);   // the dice are rolled when a level opens
    show("starter", await go(SEED, "run"));
    await page.eval(CHANGE); show("notebook", await go(SEED + 1000, "run"));
    if (!process.argv.includes("nobench")) { show("bench", await go(SEED + 2000, "bench")); console.log(await page.eval(`(document.querySelector("#bench") || [...document.querySelectorAll("section,.card")].find(e => /The bench/.test(e.innerText))).innerText`)); }
    const kept = JSON.parse(await page.eval("JSON.stringify(kept)"));
    for (const k of kept) console.log("   ", k.ms + " ms", JSON.stringify(k.reply).slice(0, 330));
    writeFileSync(process.env.DEMO_OUT || runFile, JSON.stringify({ made: new Date().toISOString().slice(0, 10), model: "Gemma 4 E4B", seed: SEED, answers: kept }, null, 1));
  } finally { await page.close(); srv.close(); srv.closeAllConnections(); await sleep(800); try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch (e) { /* later */ } }
}
const tick = (set, on = true) => `(() => { const e = document.querySelector('[data-set="${set}"]'); if (e.checked !== ${on}) e.click(); })();`;
const CHANGE = tick("notebook") + tick("tool-note") + tick("everyTool") + tick("doneCheck") + `(() => { const e = document.querySelector("#job"); e.value = ${JSON.stringify(JOB2)}; e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true })); })()`;

// =============================================================== film
const VIEW = { w: 1280, h: 3400 };
async function openStage(answers, port) {
  const profile = mkdtempSync(path.join(tmpdir(), "hk-film-")), page = await launch({ profile, port, width: VIEW.w, height: 1000, flags: ["--disable-gpu", "--hide-scrollbars"] });
  await page.size(VIEW.w, VIEW.h);
  await page.send("Page.addScriptToEvaluateOnNewDocument", { source: `(${stage})(${JSON.stringify({ film: true, answers })})` });
  await page.goto(URL0); await sleep(1500);
  const lines = Object.fromEntries(LINES.map(l => [l.id, existsSync(cutFile(l)) ? seconds(cutFile(l)) : 2]));
  const story = readFileSync(path.join(root, "tools", "demo-story.js"), "utf8");
  await page.eval(`window.__story = ${story}; (${director})(${JSON.stringify({ lines, job: JOB2, seed: SEED })}); __stage.start(); 1`);
  return { page, async shut() { await page.close(); await sleep(600); try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch (e) { /* later */ } } };
}
const shoot = async (page, clip, file) => { const r = await page.send("Page.captureScreenshot", { format: "jpeg", quality: 95, captureBeyondViewport: true, clip: { x: clip.x, y: clip.y, width: clip.width, height: clip.height, scale: W / clip.width } }); writeFileSync(file, Buffer.from(r.data, "base64")); };
async function walk(page, each) { for (let i = 0; i < FPS * 300; i++) { const f = await page.eval(`__stage.tick(${1000 / FPS})`); if (await each(i, f) === false || f.done) return i; } return -1; }
const answersNow = () => JSON.parse(readFileSync(runFile, "utf8")).answers;
async function film(part) {
  const take = "take-" + Date.now(), frames = path.join(work, take), answers = answersNow(), t0 = Date.now();
  mkdirSync(frames, { recursive: true });
  const from = part ? Math.round(part[0] * FPS) : 0, old = part && JSON.parse(readFileSync(path.join(work, "film.json"), "utf8"));
  const scout = await openStage(answers); const last = await walk(scout.page, async () => {}); const log = JSON.parse(await scout.page.eval("JSON.stringify(__stage.log)")); await scout.shut();
  const count = last + 1; console.log((count / FPS).toFixed(1) + " s long, " + count + " pictures");
  for (const l of log) console.log("  " + (Array.isArray(l) ? l[0].toFixed(2).padStart(7) + "  " + l[1] : l));
  const bad = log.filter(l => /ERROR|NOT RECORDED|NO LINE/.test(String(l))); if (bad.length) { console.log("Something is wrong, so nothing was filmed."); process.exit(1); }
  const span = part ? Math.round(part[1] * FPS) - from : count;
  if (part && (old.count !== count || JSON.stringify(old.log) !== JSON.stringify(log))) { console.log("The film's times have changed, so all of it must be filmed again."); process.exit(1); }
  // Several Chromes at once: each plays the whole story from the start, and films only its own share of it.
  const N = +(process.env.DEMO_CHROMES || 5), kept = [];
  await Promise.all(Array.from({ length: N }, async (_, k) => {
    const a = from + Math.floor(span * k / N), b = from + Math.floor(span * (k + 1) / N), s = await openStage(answers); let made = -1;
    try { await walk(s.page, async (i, f) => { if (i >= b) return false; if (i < a) return; if (f.dirty || made < 0) { made = i; await shoot(s.page, f.clip, path.join(frames, "f" + String(i).padStart(5, "0") + ".jpg")); } kept[i] = made; }); } finally { await s.shut(); }
  }));
  const pic = (t, i) => t + "/f" + String(i).padStart(5, "0") + ".jpg", files = Array.from({ length: count }, (_, i) => (kept[i] != null ? pic(take, kept[i]) : old.files ? old.files[i] : pic(old.take, old.kept[i])));
  writeFileSync(path.join(work, "film.json"), JSON.stringify({ take, count, log, files }));
  console.log(readdirSync(frames).length + " different pictures in " + Math.round((Date.now() - t0) / 1000) + " s");
}
async function lookAt(times) {
  const want = times.map(t => Math.round(t * FPS)), s = await openStage(answersNow());
  try { await walk(s.page, async (i, f) => { if (want.includes(i)) { const file = path.join(work, "look-" + (i / FPS).toFixed(1) + ".jpg"); await shoot(s.page, f.clip, file); console.log(file); } return i < Math.max(...want); }); console.log(await s.page.eval("JSON.stringify(__stage.log.filter(l => /ERROR|NOT|say|the end/.test(String(l))))")); } finally { await s.shut(); }
}

// =============================================================== mix
function mix() {
  const f = JSON.parse(readFileSync(path.join(work, "film.json"), "utf8")), length = f.count / FPS, list = [];
  for (let i = 0; i < f.count;) { let j = i; while (j < f.count && f.files[j] === f.files[i]) j++; list.push(`file '${f.files[i]}'\nduration ${((j - i) / FPS).toFixed(6)}`); i = j; }
  list.push(list[list.length - 1].split("\n")[0]); writeFileSync(path.join(work, "frames.txt"), list.join("\n") + "\n");
  const args = ["-hide_banner", "-y", "-f", "concat", "-safe", "0", "-i", "frames.txt"], sounds = [], says = f.log.filter(l => /^say /.test(l[1])).map(l => ({ at: l[0], ...LINES.find(x => x.id === l[1].slice(4)) }));
  for (const s of says) { args.push("-i", cutFile(s)); sounds.push(`[${sounds.length + 1}:a]aresample=48000,aformat=channel_layouts=stereo,adelay=${Math.round(s.at * 1000)}:all=1[a${sounds.length + 1}]`); }
  // a soft tap wherever the pointer clicks
  const clicks = f.log.filter(l => l[1] === "click").map(l => l[0]);
  args.push("-f", "lavfi", "-t", String(length), "-i", `aevalsrc='0.10*(${clicks.map(t => `between(t,${t},${(t + 0.05).toFixed(3)})*exp(-90*max(0,t-${t}))*sin(2*PI*900*(t-${t}))`).join("+") || "0"})':s=48000`);
  sounds.push(`[${sounds.length + 1}:a]aformat=channel_layouts=stereo[a${sounds.length + 1}]`);
  const fc = `[0:v]fps=${FPS},scale=${W}:${H}:flags=lanczos:in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p,fade=t=out:st=${(length - 0.6).toFixed(2)}:d=0.6[v];` + sounds.join(";") + ";" + sounds.map((_, i) => `[a${i + 1}]`).join("") + `amix=inputs=${sounds.length}:normalize=0:duration=longest,loudnorm=I=-17:TP=-1.5:LRA=9,aresample=48000,apad[a]`;
  args.push("-filter_complex", fc, "-map", "[v]", "-map", "[a]", "-t", length.toFixed(3), "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", path.join(root, "demo.mp4"));
  const r = run(args, { cwd: work }); if (r.status !== 0) { console.log(r.stderr.slice(-1500)); process.exit(1); }
  const clock = t => { const ms = Math.round(t * 1000); return `00:${String(Math.floor(ms / 60000)).padStart(2, "0")}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}.${String(ms % 1000).padStart(3, "0")}`; };
  writeFileSync(path.join(root, "demo.vtt"), "WEBVTT\n\n" + says.map((s, i) => `${clock(s.at)} --> ${clock(Math.min(s.at + seconds(cutFile(s)) + 0.3, i + 1 < says.length ? says[i + 1].at - 0.02 : length))}\n${s.who === "ai" ? "The AI: " : ""}${s.show || s.text}`).join("\n\n") + "\n");
  const still = f.log.find(l => l[1] === "poster"); run(["-hide_banner", "-y", "-ss", String(still ? still[0] : 10), "-i", path.join(root, "demo.mp4"), "-frames:v", "1", "-vf", "scale=1280:-1", "-q:v", "3", "-update", "1", path.join(root, "demo-poster.jpg")]);
  console.log("demo.mp4: " + (statSync(path.join(root, "demo.mp4")).size / 1e6).toFixed(1) + " MB, " + seconds(path.join(root, "demo.mp4")).toFixed(1) + " s, " + says.length + " lines");
}

const what = process.argv[2];
if (what === "record") await record();
else if (what === "voice") await voice();
else if (what === "film") await film(process.argv.length > 4 ? process.argv.slice(3, 5).map(Number) : null);
else if (what === "mix") mix();
else if (what === "look") await lookAt(process.argv.slice(3).map(Number));
else console.log("record, voice, film, mix or look: see the top of this file.");
process.exit(0);
