// The pieces that tools/build-canvas.mjs adds to index.html to make the Gemini Canvas test copy.
// Each piece starts at a "//#piece name" line. Nothing loads this file as it stands.

//#piece popped
// ── Gemini Canvas test copy ── Canvas runs apps in a frame that may not use Chrome's built-in Gemini Nano, but the
// frame may open a tab of its own, where Nano is allowed. HK_POPPED is true in that tab. Its requests to Gemini with
// no key go through the Canvas page that opened it, since Canvas answers only its own frame.
window.HK_POPPED = (() => { try { return !!(window.opener && window.opener !== window && window.opener.HK_FRAME); } catch (e) { return false; } })();
if (!window.HK_POPPED) window.HK_FRAME = true;

//#piece canvasCall
// ── Gemini Canvas test copy: Gemini with no key ── Inside Gemini Canvas, a request to Google's API address with an
// empty key is answered by Gemini on the viewer's own Google account. Which model names it takes is not written down
// anywhere official, so these are tried in turn and the first that answers is kept. In a real Canvas on 6 December
// 2026 only the first two answered; gemini-4-hydrogen, gemini-3.6-flash, gemini-3.5-flash-lite and gemini-3.8-flash
// were refused (403). The refused ones stay at the end in case Canvas takes them later.
const CANVAS_MODELS = ["gemini-3-flash-preview", "gemini-2.5-flash-preview-09-2025", "gemini-4-hydrogen", "gemini-3.6-flash", "gemini-3.5-flash-lite"];
// Models that paint with no key. In a real Canvas on 6 December 2026 the first two painted (8 to 12 seconds a
// picture); Google's newer gemini-nano-banana-2.1 and gemini-3.1-flash-lite-image were refused (403).
const CANVAS_PAINT_MODELS = ["gemini-2.5-flash-image", "gemini-2.5-flash-image-preview", "gemini-nano-banana-2.1", "gemini-3.1-flash-lite-image"];
// Models that read aloud with no key: Google's speech models, oldest first, since Canvas takes older names.
const CANVAS_VOICE_MODELS = ["gemini-2.5-flash-preview-tts", "gemini-3.8-flash-tts", "gemini-3.8-flash-lite-tts", "gemini-3.1-flash-tts-preview", "gemini-2.5-pro-preview-tts"];
const CANVAS = { model: "", painter: "", voice: "", last: null };
// The names that worked here with no key in a real Canvas on 6 December 2026. A Gemini model with one of these names
// needs no key here: the kit asks for it with no key, even when a key is set. Settings grays out the Google key field
// when every Gemini model in use is one of them, and these are the Gemini defaults in this copy.
const CANVAS_KEYLESS = { text: ["gemini-3-flash-preview", "gemini-2.5-flash-preview-09-2025"], paint: ["gemini-2.5-flash-image", "gemini-2.5-flash-image-preview"], voice: ["gemini-2.5-flash-preview-tts"] };
const keylessHere = (kind, model) => (CANVAS_KEYLESS[kind] || []).includes(String(model || "").trim());
const inCanvas =() => { if (G.HK_POPPED) return true; try { return G.self !== G.top; } catch (e) { return true; } };
async function canvasOnce(model, body, signal, timeoutMs) {
  const url = "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent?key=";
  // No signal goes to fetch: Canvas passes the request to its own page as a message, and a signal cannot travel that way.
  const ask = (async () => {
    if (G.HK_POPPED && (!G.opener || G.opener.closed)) throw fail("The Gemini tab that opened this one has been closed, and Gemini with no key is reached through it.", "config");
    const F = G.HK_POPPED ? G.opener.fetch.bind(G.opener) : G.fetch.bind(G);
    let res, text = "", json = null;
    try { res = await F(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); text = await res.text(); }
    catch (e) { throw fail("Could not reach Gemini (" + String((e && e.message) || e).slice(0, 120) + ").", "network"); }
    try { json = JSON.parse(text); } catch (e) { json = null; }
    return { res, text, json };
  })();
  const waits = [ask, new Promise((_, rej) => setTimeout(() => rej(fail("Gemini took too long to answer.", "timeout")), timeoutMs || 90000))];
  if (signal) waits.push(new Promise((_, rej) => { const stop = () => rej(fail("Stopped.", "stopped")); if (signal.aborted) stop(); else signal.addEventListener("abort", stop, { once: true }); }));
  return Promise.race(waits);
}
async function callCanvas(text, cfg, signal, image) {
  cfg = cfg || {};
  // The model named in Settings first (if it is one Canvas may take), then the one that answered last, then the rest.
  const list = cfg.only ? [cfg.model] : [...new Set([CANVAS_MODELS.includes(cfg.model) ? cfg.model : "", CANVAS.model, ...CANVAS_MODELS].filter(Boolean))];
  let last = null;
  for (const m of list) {
    const gen = { maxOutputTokens: cfg.maxTokens || 8000 };
    if (/^gemini-2\.5-flash/.test(m)) gen.thinkingConfig = { thinkingBudget: 0 }; else if (/^gemini-[3-9]/.test(m)) gen.thinkingConfig = { thinkingLevel: "low" };
    const body = { contents: [{ role: "user", parts: image ? [{ inlineData: { mimeType: image.mime, data: image.data } }, { text }] : [{ text }] }], generationConfig: gen };
    const r = await canvasOnce(m, body, signal, cfg.timeout);
    CANVAS.last = r.json;
    if (!r.res.ok) { last = { status: r.res.status, detail: errorDetail(r.json, r.text) }; if ([400, 401, 403, 404].includes(r.res.status)) continue; throw httpFail(r); }
    const parts = (((r.json && r.json.candidates || [])[0] || {}).content || {}).parts || [];
    const out = parts.filter(p => !p.thought).map(p => p.text || "").join("").trim();
    if (!out) throw fail("Gemini sent back an empty answer.", "empty");
    CANVAS.model = m;
    return { text: out, model: m + " (no key)" };
  }
  const said = last ? " (" + last.status + (last.detail ? ": " + last.detail : "") + ")" : "";
  throw fail(!inCanvas()
    ? "Gemini did not take a request with no key" + said + ". This works only when Harness Kit is opened from Gemini Canvas. Here, a grown-up can choose another AI in Settings."
    : /Edg\//.test(G.navigator ? G.navigator.userAgent : "")
      ? "Gemini refused the request" + said + ". In Microsoft Edge, Gemini Canvas does not pass these requests on to your Google account. Open the Gemini link in Chrome."
      // On 20 December 2026 a shared link refused its own maker (403), signed in, in Chrome, while a second account
      // got answers from the same link at once. A Canvas of one's own is the way round it, and Gemini's page has no
      // button that makes one, so this page hands over its own code, with the steps (offerOwnCanvas, below).
      // The Frame check asks one model name at a time (cfg.only), and a refused name there is not this.
      : "Gemini refused the request" + said + ". If this browser is not signed in to Google, as in a private window, sign in, reload the Gemini page, and open Harness Kit from it again. If you are signed in, Gemini is refusing this shared link for your account: "
        + (!cfg.only && offerOwnCanvas(true) ? "press “Copy the code” at the top of this page and follow the steps beside it for a Canvas of your own, where Gemini answers" : "in a Canvas of your own, made from this page’s code, Gemini answers")
        + ". On a link you made yourself, open the Canvas from your own chat instead.", "auth", last ? last.status : 0);
}
// The page can hand over its own code, to paste into a Canvas of the reader's own: tools/canvas-own.mjs adds that at
// the end of the file, as window.canvasOwn. The tab the Canvas page opened has no copy of it, and asks that page.
const ownCanvas = () => { try { return G.canvasOwn || (G.HK_POPPED && G.opener && G.opener.canvasOwn) || null; } catch (e) { return null; } };
// Shows the "A Canvas of your own" card. After a refusal (once: true) it opens by itself, the first time only.
let ownOffered = false;
function offerOwnCanvas(once) {
  const own = ownCanvas();
  if (!own || !G.document) return false;
  if (once) { if (ownOffered) return true; ownOffered = true; }
  try { own.offer(G.document); } catch (e) { return false; }
  return true;
}
// Gemini paints with no key: the picture model chosen in Settings first, then the others, and the first that paints
// is kept. A model that does not take the picture's shape (5:4) is asked once more without it.
async function paintCanvas(prompt, cfg, signal) {
  cfg = cfg || {};
  // The model named in Settings first, then the one that painted last, then the rest.
  const list = cfg.only ? [cfg.model] : [...new Set([cfg.model, CANVAS.painter, ...CANVAS_PAINT_MODELS].filter(Boolean))];
  let last = null;
  for (const m of list) {
    const body = shape => ({ contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: Object.assign({ responseModalities: ["TEXT", "IMAGE"] }, shape ? { imageConfig: { aspectRatio: "5:4" } } : {}) });
    let r = await canvasOnce(m, body(true), signal, cfg.timeout || 150000);
    if (r.res.status === 400) r = await canvasOnce(m, body(false), signal, cfg.timeout || 150000);
    if (!r.res.ok) { last = { status: r.res.status, detail: errorDetail(r.json, r.text) }; if ([400, 401, 403, 404].includes(r.res.status)) continue; throw httpFail(r); }
    const src = findImage(r.json);
    if (!src) { const parts = (((r.json && r.json.candidates || [])[0] || {}).content || {}).parts || []; throw noPicture(parts.map(p => p.text || "").join(" ")); }
    CANVAS.painter = m;
    return src;
  }
  throw fail("Gemini would not paint with no key" + (last ? " (" + last.status + (last.detail ? ": " + last.detail : "") + ")" : "") + ". " +
    (inCanvas() ? "Gemini Canvas may not offer pictures to this account. A grown-up can add a Google API key in Settings, or choose another picture maker." : "This works only when Harness Kit is opened from Gemini Canvas. A grown-up can add a Google API key in Settings."), "auth", last ? last.status : 0);
}
// Gemini's voice with no key, the same way: the speech models are tried in turn and the first that reads is kept. The
// older ones take no marks for pauses, so the way to read, pauses included, is said in words before the poem.
async function speakCanvas(lines, kind, cfg, signal) {
  cfg = cfg || {};
  const list = cfg.only ? [cfg.model] : [...new Set([cfg.model, CANVAS.voice, ...CANVAS_VOICE_MODELS].filter(Boolean))];
  const text = "Read this aloud as " + (READ_STYLES[kind] || READ_STYLES.book) + ". Pause briefly after each line" + (kind === "poem" ? "" : " and longer between pages") + ". Read only the words below.\n\n" +
    lines.filter(Boolean).map(t => String(t).trim()).join("\n");
  let last = null;
  for (const m of list) {
    const body = { contents: [{ role: "user", parts: [{ text }] }], generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: cfg.voice || GEMINI_VOICES[0] } } } } };
    const r = await canvasOnce(m, body, signal, cfg.timeout || 120000);
    if (!r.res.ok) { last = { status: r.res.status, detail: errorDetail(r.json, r.text) }; if ([400, 401, 403, 404].includes(r.res.status)) continue; throw httpFail(r); }
    const a = findAudio(r.json);
    if (!a) { last = { status: 200, detail: "no sound came back" }; continue; }
    CANVAS.voice = m;
    const rate = +((/rate=(\d+)/.exec(a.mime) || [])[1] || 24000);
    return /l16|pcm/i.test(a.mime) ? "data:audio/wav;base64," + pcmToWav(a.data, rate) : "data:" + a.mime + ";base64," + a.data;
  }
  throw fail("Gemini's voice would not read with no key" + (last ? " (" + last.status + (last.detail ? ": " + last.detail : "") + ")" : "") + ". " +
    (inCanvas() ? "Gemini Canvas may not offer speech to this account. Choose the browser's voice in Settings, or a grown-up can add a Google API key." : "This works only when Harness Kit is opened from Gemini Canvas. Choose the browser's voice in Settings, or a grown-up can add a Google API key."), "auth", last ? last.status : 0);
}

//#piece words
// ── Gemini Canvas test copy ── The Listener's word list, packed: gzip, then base64. Unpacked when the page starts.
// Word sounds from the CMU Pronouncing Dictionary, Copyright (C) 1993-2015 Carnegie Mellon University. All rights
// reserved. Redistributed under its BSD-style license: THIS SOFTWARE IS PROVIDED BY CARNEGIE MELLON UNIVERSITY "AS IS"
// AND ANY EXPRESSED OR IMPLIED WARRANTIES ARE DISCLAIMED. Words chosen with the ENABLE word list (public domain).
window.HK_WORDS_READY = (async () => {
  try {
    const bytes = Uint8Array.from(atob(HK_WORDS_PACKED), ch => ch.charCodeAt(0));
    const text = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).text();
    window.HK_WORDS = JSON.parse(text);
    return true;
  } catch (e) { console.warn("The Listener's word list could not be unpacked", e); return false; }
})();

//#piece ui
// ── Gemini Canvas test copy: a tab of its own, the guides, and a check of what the frame allows ──
const POPPED = !!window.HK_POPPED;
let framed = false; try { framed = self !== top; } catch (e) { framed = true; }
const own = { w: null, state: "", why: "" };
// The page as it first arrived: the clone is taken now, and the parts the screen fills are emptied again.
function pageSource() {
  const d = document.documentElement.cloneNode(true);
  ["#harness", "#runcol", "#bookcol", "#levels", "#intro", "#dlg"].forEach(sel => { const e = d.querySelector(sel); if (e) e.innerHTML = ""; });
  const tip = d.querySelector("#tip"); if (tip) tip.remove();
  const card = d.querySelector("#canvasOwn"); if (card) card.remove();   // the "A Canvas of your own" card, if it is open
  const dl = d.querySelector("#dlg"); if (dl) dl.removeAttribute("open");
  return "<!doctype html>\n" + d.outerHTML;
}
function openOwnTab() {
  let w = null; try { w = window.open("", "_blank"); } catch (e) { w = null; }   // opened inside the click, filled straight after
  if (!w) { own.state = "blocked"; ownSay(); return; }
  try { w.document.open(); w.document.write(pageSource()); w.document.close(); own.w = w; own.state = "open"; }
  catch (e) { own.state = "failed"; own.why = String((e && e.message) || e); try { w.close(); } catch (x) { /* gone */ } }
  ownSay();
  const t = setInterval(() => {
    let s = own.state;
    try { if (!own.w || own.w.closed) s = "closed"; } catch (e) { s = "lost"; }
    if (s !== own.state) { own.state = s; ownSay(); }
    if (s === "closed" || s === "lost" || s === "failed") clearInterval(t);
  }, 1000);
}
function ownSay() {
  const says = { open: "Opened. Keep this Gemini tab open: Gemini with no key is reached through it.", blocked: "The browser did not let a new tab open. Allow pop-ups for this page and try again.",
    failed: "The new tab could not be filled: " + own.why, closed: "The other tab was closed.", lost: "The other tab can no longer be reached from here." };
  const el = $("#owntab"); if (el) el.textContent = says[own.state] || "";
}
// The guides travel inside this one file, and open in a tab of their own.
document.addEventListener("click", e => {
  const a = e.target.closest && e.target.closest("a[data-guide]");
  if (!a) return;
  e.preventDefault();
  let w = null; try { w = window.open("", "_blank"); } catch (x) { w = null; }
  const html = HK_GUIDES[a.dataset.guide];
  if (w && html) { w.document.open(); w.document.write(html); w.document.close(); }
  else show("<h2>The guide could not open</h2><p>The browser did not let a new tab open. Allow pop-ups for this page and try again.</p>");
}, true);
// What does this frame allow? Each thing the kit depends on is tried once, and the answers are written as text to copy.
async function frameCheck() {
  const rows = [];
  const text = () => ["Harness Kit frame check, " + new Date().toISOString(), ...rows.map(r => "[" + (r.ok === true ? "yes" : r.ok === false ? "no" : "??") + "] " + r.name + (r.detail ? ": " + r.detail : ""))].join("\n");
  const draw = (busyNote) => show("<h2>🧪 Frame check</h2><p class=\"hint\">For fixing permission problems. Gemini Canvas runs this page inside a frame, and the frame decides what the page may do. This tries each thing the kit needs, once. Copy the report and send it to whoever looks after the kit.</p><p class=\"status\">" + (busyNote ? '<span class="spin"></span>' + esc(busyNote) : "Done.") + "</p><ul style=\"padding-left:0;list-style:none\">" +
    rows.map(r => "<li style=\"margin:0 0 6px\">" + (r.ok === true ? "✅ " : r.ok === false ? "❌ " : "❔ ") + esc(r.name) + (r.detail ? '<small style="display:block;color:var(--muted);margin-left:26px;overflow-wrap:anywhere">' + esc(r.detail) + "</small>" : "") + "</li>").join("") +
    '</ul><textarea id="framereport" readonly rows="8" style="width:100%;font:12px/1.45 ui-monospace,Consolas,monospace">' + esc(text()) + '</textarea><div class="controls"><button data-act="frame-copy">Copy the report</button><button data-act="settings">◀ Back to Settings</button><span id="framecopied" class="status" style="margin:0"></span></div>');
  const say = (name, ok, detail, busyNote) => { rows.push({ name, ok, detail: String(detail || "") }); draw(busyNote); };
  const within = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error("no answer after " + ms / 1000 + " seconds")), ms))]);
  const why = e => String((e && e.message) || e).slice(0, 200);
  const above = []; try { for (const o of location.ancestorOrigins || []) above.push(o); } catch (e) { /* not listed */ }
  say("Where this page is running", null, (self.origin === "null" ? "an origin with no name" : self.origin) + "; " + (POPPED ? "in a tab of its own, opened by the Canvas page" : framed ? "inside a frame" + (above.length ? " of " + above.join(" › ") : "") : "not in a frame") + "; " + ((navigator.userAgent.match(/(Edg|Chrome)\/(\d+)/) || [""])[0] || "not Chrome or Edge"), "Checking the built-in model…");
  const pol = document.permissionsPolicy || document.featurePolicy;
  let lm = null; try { lm = pol ? pol.allowsFeature("language-model") : null; } catch (e) { lm = null; }
  say("The frame may use the browser's built-in model", lm, lm == null ? "this browser does not say" : "permissions policy “language-model” is " + lm, "Checking the built-in model…");
  const B = HK.builtIn();
  try { const a = await within(HK.nanoStatus(), 10000); say(B.model, a === "available" ? true : a === "none" || a === "unavailable" ? false : null, B.browser + " says “" + a + "”", "Asking Gemini with no key…"); }
  catch (e) { say(B.model, false, why(e), "Asking Gemini with no key…"); }
  let works = "";
  for (const m of HK.CANVAS_MODELS) {
    const t0 = performance.now();
    try { const r = await HK.callCanvas("Reply with the one word: pong", { model: m, only: true, timeout: 30000 }); const ok = /pong/i.test(r.text); if (ok && !works) works = m; say("Gemini with no key, as " + m, ok, (ok ? "answered" : "answered something else: " + r.text.slice(0, 60)) + " in " + ((performance.now() - t0) / 1000).toFixed(1) + " s", "Asking Gemini with no key…"); }
    catch (e) { say("Gemini with no key, as " + m, false, why(e), "Asking Gemini with no key…"); }
  }
  if (works) {
    try {
      const png = "iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEklEQVR4nGP4z8CAFTEMLQkAZvA/wbNUCmEAAAAASUVORK5CYII=";   // 8 by 8 pixels, all red
      const r = await HK.callCanvas("What color is this picture? Answer with one word.", { model: works, only: true, timeout: 30000 }, undefined, { mime: "image/png", data: png });
      say("…shown a picture (what the Looker needs)", /red/i.test(r.text), "it said: " + r.text.slice(0, 60), "Asking Gemini to paint with no key…");
    } catch (e) { say("…shown a picture (what the Looker needs)", false, why(e), "Asking Gemini to paint with no key…"); }
  }
  let paints = "";
  for (const m of HK.CANVAS_PAINT_MODELS) {
    const t0 = performance.now();
    try {
      const src = await HK.paintCanvas("A simple flat picture of one red apple on a white table.", { model: m, only: true, timeout: 90000 });
      if (!paints) paints = m;
      say("Gemini paints with no key, as " + m, true, "a " + Math.round(src.length * 0.75 / 1024) + " KB picture in " + ((performance.now() - t0) / 1000).toFixed(1) + " s", "Asking Gemini to paint with no key…");
    } catch (e) { say("Gemini paints with no key, as " + m, false, why(e), "Asking Gemini to paint with no key…"); }
  }
  HK.CANVAS.painter = paints;
  let reads = "";
  for (const m of HK.CANVAS_VOICE_MODELS) {
    const t0 = performance.now();
    try {
      const src = await HK.speakCanvas(["Hello."], "poem", { model: m, only: true, timeout: 60000 });
      if (!reads) reads = m;
      say("Gemini reads aloud with no key, as " + m, true, "a " + Math.round(src.length * 0.75 / 1024) + " KB recording in " + ((performance.now() - t0) / 1000).toFixed(1) + " s", "Asking Gemini to read aloud with no key…");
    } catch (e) { say("Gemini reads aloud with no key, as " + m, false, why(e), "Asking Gemini to read aloud with no key…"); }
  }
  HK.CANVAS.voice = reads;
  try { localStorage.setItem("harness-kit.check", "1"); const ok = localStorage.getItem("harness-kit.check") === "1"; localStorage.removeItem("harness-kit.check"); say("Harnesses and settings can be kept (localStorage)", ok, "", "Checking voices…"); }
  catch (e) { say("Harnesses and settings can be kept (localStorage)", false, why(e), "Checking voices…"); }
  say("The Listener's word list", HK.hasWordList(), HK.hasWordList() ? "unpacked" : "not unpacked: the Listener guesses every word from its spelling", "Checking voices…");
  const v = typeof speechSynthesis !== "undefined" ? speechSynthesis.getVoices() : null;
  say("Reading aloud with the browser's voice", v ? (v.length ? true : null) : false, v ? v.length + " voices listed; try 🔊 on a poem" : "no speech output here");
  say("Saving a book or poem as a file", null, "cannot be checked without a click: try 💾 Save");
  rows.push({ name: "In short", ok: null, detail: "Gemini with no key " + (works ? "works (" + works + ")" : "does not work") + "; painting with no key " + (paints ? "works (" + paints + ")" : "does not work") + "; reading aloud with no key " + (reads ? "works (" + reads + ")" : "does not work") + "; " + B.model + " " + (rows[2] && rows[2].ok ? "works here" : POPPED ? "does not work in this tab either" : "needs a tab of its own (Settings)") + "." });
  draw("");
}
// A Google API key is needed here only for a Gemini model that Canvas does not offer with no key. The key field says
// so, and is grayed out when every Gemini model in use works with no key.
function geminiInUse() {
  const st = app.settings, P = st.pictures, pp = HK.pictureSetup(st).provider, list = [];
  if (st.connection === "gemini") list.push(["text", st.models.gemini]);
  if (pp === "gemini") { list.push(P.maker === "svg" ? ["text", P.svgModels.gemini] : ["paint", P.models.gemini]); list.push(["text", P.lookers.gemini]); }
  if (st.voice.by === "gemini") list.push(["voice", st.voice.geminiModel]);
  return list;
}
function markKeyless() {
  const inUse = geminiInUse(), need = [...new Set(inUse.filter(([k, m]) => !HK.keylessHere(k, m)).map(x => x[1] || "(no name)"))];
  const K = HK.CANVAS_KEYLESS, free = "Models that work here with no key: for writing and looking " + K.text.join(", ") + "; for pictures " + K.paint.join(", ") + "; for the voice " + K.voice.join(", ") + ".";
  document.querySelectorAll('input[data-set="key"][data-prov="gemini"]').forEach(inp => {
    const off = inUse.length > 0 && !need.length, field = inp.closest(".field");
    inp.disabled = off;
    inp.placeholder = off ? "not needed for these models" : "needed only for " + need.join(", ");
    if (field) field.style.opacity = off ? "0.5" : "";
    let hint = document.getElementById("keyless-" + inp.id);
    if (!hint && field) { hint = document.createElement("p"); hint.className = "hint"; hint.id = "keyless-" + inp.id; field.after(hint); }
    if (hint) hint.textContent = off
      ? "No key needed: every Gemini model chosen here works in Gemini Canvas with no key, on your own Google account. A key is needed only if you type the name of another model. " + free
      : "The key is needed only for " + need.join(", ") + ", which Gemini Canvas does not offer with no key. " + free;
  });
}
document.addEventListener("input", e => { if (/^(model|pmodel|lmodel|gvmodel)$/.test((e.target.dataset || {}).set || "")) setTimeout(markKeyless, 0); });

//#piece frameSetting
  s += '<p style="margin-top:18px"><b>🧪 Frame check</b> <span class="by">for fixing permission problems</span></p>';
  s += '<p class="hint">Gemini Canvas runs this page inside a frame, and the frame decides what the page may do: use the AI built into the browser, ask Gemini with no key, paint pictures, read aloud, and keep your harnesses. If one of these does not work here, the frame check tries each of them once and writes a report you can copy and send to whoever looks after the kit.</p>';
  s += '<div class="controls"><button data-act="frame-check" data-tip="frame-check">Run the frame check</button></div>';
//#piece settingsRows
  s += row("canvas", "Gemini, no key", "on your own Google account. Works only inside Gemini Canvas, in Chrome, signed in to Google.");
  if (HK.ownCanvas()) s += '<div class="conn">If Gemini refuses you here, <button data-act="own-canvas">make a Canvas of your own</button>, where it answers.</div>';
  if (framed && !POPPED) s += '<div class="conn"><b>' + B.model + '</b> built into ' + B.browser + ' cannot run inside Canvas\'s frame, but it can in a tab of its own. <button data-act="own-tab">Open Harness Kit in its own tab</button> <span id="owntab" class="status"></span></div>';
  else
