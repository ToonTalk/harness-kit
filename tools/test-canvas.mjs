// Checks the Gemini Canvas test copy (canvas/harness-kit-canvas.html) in headless Chrome, with a stand-in for what
// Canvas does: Google's API address with an empty key answers. The stand-in refuses the first model name (as a real
// Canvas may) to check that the copy tries the next. Run the preview server on 8477 first.  node tools/test-canvas.mjs
import { launch, sleep } from "./cdp.mjs";
import { tmpdir } from "node:os";
import { rmSync, readFileSync, mkdtempSync } from "node:fs";
import path from "node:path";

const FAKE = String.raw`
window.__asked = [];
const realFetch = window.fetch.bind(window);
window.fetch = async (url, init) => {
  if (!/generativelanguage\.googleapis\.com/.test(String(url))) return realFetch(url, init);
  const model = /models\/([^:]+):/.exec(url)[1], body = JSON.parse(init.body), parts = body.contents[0].parts;
  const text = parts.map(p => p.text || "").join(""), image = parts.some(p => p.inlineData);
  const paint = !!(body.generationConfig && (body.generationConfig.responseModalities || []).includes("IMAGE"));
  window.__asked.push({ model, image, paint, key: /key=$/.test(url), start: text.slice(0, 40) });
  const answer = t => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: t }] } }] }), { status: 200 });
  const refuse = () => new Response(JSON.stringify({ error: { message: "Permission denied" } }), { status: 403 });
  if (window.__refuseAll) return refuse();
  if (paint) {
    if (model !== "gemini-2.5-flash-image-preview") return refuse();
    const c = new OffscreenCanvas(40, 32), g = c.getContext("2d"); for (let i = 0; i < 300; i++) { g.fillStyle = "hsl(" + (i * 37 % 360) + ",80%,50%)"; g.fillRect(i * 7 % 40, i * 3 % 32, 3, 2); }
    const bytes = new Uint8Array(await (await c.convertToBlob({ type: "image/png" })).arrayBuffer());
    let bin = ""; bytes.forEach(b => { bin += String.fromCharCode(b); });
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: "Here it is." }, { inlineData: { mimeType: "image/png", data: btoa(bin) } }] } }] }), { status: 200 });
  }
  if (body.generationConfig && (body.generationConfig.responseModalities || []).includes("AUDIO")) {
    window.__spoken = (window.__spoken || []).concat([{ model, text, voice: body.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName }]);
    if (model !== "gemini-3.8-flash-tts") return refuse();
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ inlineData: { mimeType: "audio/L16;codec=pcm;rate=24000", data: btoa("\0".repeat(4800)) } }] } }] }), { status: 200 });
  }
  if (model === "gemini-4-hydrogen" || model === "gemini-3-flash-preview") return refuse();
  if (image) return answer(/What color/.test(text) ? "Red." : "The picture shows a red fox wearing a blue hat, on a hill.");
  if (/pong/.test(text)) return answer("pong");
  if (/READY/.test(text)) return answer("READY");
  if (/^WHO YOU ARE\nYou are the guide/.test(text)) return answer("The **job** is your own words to the AI.\nPOINT job");
  if (/^Draw one picture/.test(text)) return answer('<svg viewBox="0 0 320 220"><rect width="320" height="220" fill="#cde"/><circle cx="160" cy="120" r="44" fill="red"/></svg>\nMADE UP: nothing');
  let m = /First thing missing: line (\d+)/.exec(text);
  if (m) return answer("WRITE " + m[1] + ": The snow comes down on every street.");
  m = /First thing missing: the (words|picture) for page (\d+)/.exec(text);
  if (m) return answer(m[1] === "words" ? "WRITE " + m[2] + ": Pip the fox runs up the hill." : "DRAW " + m[2] + ": A red fox in a blue hat runs up a hill.");
  return answer("DONE");
};
const realOpen = window.open;
window.open = function (...a) { const w = realOpen.apply(this, a); window.__popped = w; return w; };`;

let pass = 0, failed = 0;
const ok = (c, name, extra) => { if (c) pass++; else { failed++; console.log("FAIL  " + name + (extra !== undefined ? "  got " + JSON.stringify(extra) : "")); } };
const profile = mkdtempSync(path.join(tmpdir(), "hk-canvas-test-"));   // a profile of its own, and a port Chrome picks
const page = await launch({ port: 0, profile });
const URL_ = "http://127.0.0.1:8477/canvas/harness-kit-canvas.html";
try {
  await page.send("Page.addScriptToEvaluateOnNewDocument", { source: FAKE });
  await page.size(1440, 950);

  // ---- 1. Opened on its own (not in a frame)
  await page.goto(URL_);
  await page.eval("localStorage.clear(); location.reload()");
  await sleep(1500);
  ok(await page.eval("document.title") === "Harness Kit (Gemini Canvas test copy)", "title");
  ok(await page.eval("HK.hasWordList()"), "the word list unpacks");
  const heard = await page.eval("HK.hearLine('The snow comes down on every street.').counts");
  ok(JSON.stringify(heard.slice().sort()) === "[8,9]", "the Listener hears a line (every: ev-ry or ev-er-y)", heard);
  const status = await page.eval("document.querySelector('#runcol .status').textContent");
  ok(/Gemini, no key/.test(status), "the AI is Gemini with no key", status);
  await page.eval("document.querySelector('[data-act=level][data-id=count]').click()");
  await sleep(200);
  await page.eval("document.querySelector('[data-act=run]').click()");
  await sleep(2500);
  const poem = await page.eval("JSON.stringify({ lines: [...document.querySelectorAll('ol.poemlines li')].map(l => l.innerText), banner: (document.querySelector('#runcol .banner') || {}).textContent, status: document.querySelector('#runcol .status').textContent, asked: __asked.slice(0, 3) })").then(JSON.parse);
  ok(poem.lines.length === 6 && poem.lines.every(l => /snow comes down/.test(l)), "a poem run with Gemini, no key", poem.lines);
  ok(poem.asked[0].model === "gemini-3-flash-preview" && poem.asked[1].model === "gemini-2.5-flash-preview-09-2025" && poem.asked.every(a => a.key), "refused model names are passed over, with an empty key", poem.asked);
  ok(/gemini-2\.5-flash-preview-09-2025/.test(poem.status), "the status names the model that answered", poem.status);
  ok(!/did not load/.test(await page.eval("document.querySelector('#bookcol').innerText")), "no word-list warning on the poem card");

  // version 0.7: what changed on the page, the bench's kept dice, and a harness as text
  const v7 = await page.eval(`(async () => {
    const $ = s => document.querySelector(s), wait = ms => new Promise(r => setTimeout(r, ms)), out = {};
    out.chg = document.querySelectorAll('[data-act=chg]').length;
    $('[data-act=chg][data-n="2"]').click(); await wait(50);
    out.gone = /Gone from its page[\\s\\S]*THE DICE/.test($('.chg').innerText);
    const box = $('[data-set=benchdice]'); box.checked = true; box.dispatchEvent(new Event('change', { bubbles: true })); await wait(50);
    $('[data-act=bench-rolls]').click(); await wait(50);
    out.rolls = document.querySelectorAll('ol.rolls li').length;
    box.checked = false; $('[data-set=benchdice]').click(); await wait(50);
    $('[data-act=h-save]').click(); await wait(50);
    const text = $('#hfile').value; out.kind = JSON.parse(text).kind; out.level = JSON.parse(text).level;
    $('#dlg [data-act=close]').click();
    $('[data-set=tool-listen]').click(); await wait(50);
    $('[data-act=h-open]').click(); await wait(50);
    $('#hpaste').value = text; $('[data-act=h-paste]').click(); await wait(100);
    out.note = ($('#hnote') || {}).innerText; out.listen = $('[data-set=tool-listen]').checked;
    return JSON.stringify(out);
  })()`).then(JSON.parse);
  ok(v7.chg === 5 && v7.gone, "what changed on its page: on every step but the first, and the dice are gone at step 2", v7);
  ok(v7.rolls === 3, "the bench keeps three rolls of the dice", v7);
  ok(v7.kind === "harness-kit-harness" && v7.level === "count" && /The pasted harness is on the screen now\. It differs from the one you had here in the Listen tool\./.test(v7.note) && v7.listen === false, "a harness is saved as text and opened again by pasting", v7);

  // pictures: Gemini draws, and looks
  await page.eval("document.querySelector('[data-act=level][data-id=hero]').click()");
  await page.eval("document.querySelector('[data-act=settings]').click()");
  await sleep(300);
  const settingsText = await page.eval("document.querySelector('#dlg').innerText");
  ok(/Gemini, no key/.test(settingsText) && /Gemini Nano/.test(settingsText), "Settings offers Gemini with no key, and Nano", settingsText.slice(0, 300));
  ok(!/Open Harness Kit in its own tab/.test(settingsText), "no own-tab offer when not in a frame");

  // A Canvas of your own: the page hands over its own code (tools/canvas-own.mjs), for the reader Gemini refuses on a
  // shared link. Settings is a modal dialog drawn afresh on every change, so it closes and the card opens on the page.
  const builtFile = readFileSync(new URL("../canvas/harness-kit-canvas.html", import.meta.url), "utf8").replace(/\r\n/g, "\n");
  ok(await page.eval("canvasOwn.code") === builtFile, "the page's own code is the built file, character for character", await page.eval("canvasOwn.why || canvasOwn.code.length"));
  ok(/If Gemini refuses you here, make a Canvas of your own, where it answers\./.test(settingsText) && !(await page.eval("!!document.querySelector('#canvasOwn')")), "Settings offers a Canvas of your own, and nothing opens until asked", settingsText.slice(0, 400));
  await page.send("Emulation.setFocusEmulationEnabled", { enabled: true });   // a headless page has no focus of its own, and a copy needs it
  await page.eval("document.querySelector('#dlg [data-act=own-canvas]').click()");
  await sleep(200);
  const ownCard = await page.eval("(() => { const c = document.querySelector('#canvasOwn'), k = document.querySelector('#canvasOwnCopy'); if (!c || !k) return null; const r = k.getBoundingClientRect(); return { text: c.innerText.replace(/\\s+/g, ' '), settingsOpen: document.querySelector('#dlg').open, x: r.left + r.width / 2, y: r.top + r.height / 2, onTop: document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === k }; })()");
  ok(ownCard && !ownCard.settingsOpen && ownCard.onTop && /A Canvas of your own/.test(ownCard.text) && /choose Canvas, and ask for “a hello page”/.test(ownCard.text) && /press Code, select all of it, and paste/.test(ownCard.text) && /Press Preview: Harness Kit, with Gemini answering/.test(ownCard.text), "the card opens on the page, with its four steps", ownCard);
  if (ownCard) {
    for (const type of ["mousePressed", "mouseReleased"]) await page.send("Input.dispatchMouseEvent", { type, x: ownCard.x, y: ownCard.y, button: "left", clickCount: 1 });
    await sleep(400);
    const copied = await page.eval("document.querySelector('#canvasOwnSaid').textContent");
    ok(/^Copied: \d+ KB of code\. Now steps 2 to 4\.$/.test(copied), "a real press on “Copy the code” copies it", copied);
    await page.eval("document.querySelector('#canvasOwnClose').click()");
    ok(!(await page.eval("!!document.querySelector('#canvasOwn')")), "its cross closes it");
  }
  await page.eval("document.querySelector('[data-act=settings]').click()");
  await sleep(300);
  ok(!/Gemma/.test(settingsText) && !(await page.eval("!!document.querySelector('#dlg input[name=conn][value=gemma]')")), "no Gemma as the AI", settingsText.slice(0, 300));
  await page.eval("document.querySelector('#dlg input[name=maker][value=svg]').click()");
  await sleep(300);
  const drawerOpts = await page.eval("JSON.stringify({ opts: [...document.querySelectorAll('#pby option')].map(o => o.value), lookby: !!document.querySelector('#lookby'), gemma: /Gemma/.test(document.querySelector('#dlg').innerText) })").then(JSON.parse);
  ok(drawerOpts.opts.join() === "canvas,anthropic,gemini,openai" && !drawerOpts.lookby && !drawerOpts.gemma, "no Gemma as the drawer or the Looker", drawerOpts);
  const pset = await page.eval("JSON.stringify({ by: (document.querySelector('#pby') || {}).value, key: !!document.querySelector('#pkey'), text: document.querySelector('#dlg').innerText.split('Who draws the pictures?')[1].slice(0, 400) })").then(JSON.parse);
  ok(pset.by === "canvas" && !pset.key, "Gemini with no key draws, with no key box", pset);
  await page.eval("document.querySelector('[data-act=ptest]').click()");
  await sleep(1500);
  const ptest = await page.eval("document.querySelector('#ptestout').innerText");
  ok(/The Looker said: “The picture shows a red fox/.test(ptest), "drawing and looking work with no key", ptest);
  // Gemini paints with no key: the first picture model is refused, the next paints, and the Looker answers with no key
  await page.eval("document.querySelector('#dlg input[name=maker][value=gemini]').click()");
  await sleep(300);
  ok(/with no key here in Gemini Canvas/.test(await page.eval("document.querySelector('#dlg').innerText")), "Settings says Gemini can paint with no key");
  ok(/Gemini's voice with no key here in Gemini Canvas/.test(await page.eval("document.querySelector('#dlg').innerText")), "Settings says Gemini can read aloud with no key");
  const before0 = await page.eval("__asked.length");
  await page.eval("document.querySelector('[data-act=ptest]').click()");
  await sleep(2000);
  const paintTest = await page.eval("JSON.stringify({ out: document.querySelector('#ptestout').innerText, img: !!document.querySelector('#ptestout img'), asked: __asked.slice(" + before0 + ").map(a => a.model + (a.paint ? ' paints' : '') + (a.image ? ' looks' : '')) })").then(JSON.parse);
  ok(paintTest.img && /The Looker said/.test(paintTest.out), "Gemini paints and looks with no key", paintTest);
  ok(paintTest.asked[0] === "gemini-2.5-flash-image paints" && paintTest.asked[1] === "gemini-2.5-flash-image-preview paints", "a refused picture model is passed over", paintTest.asked);
  await page.eval("document.querySelector('#dlg input[name=maker][value=svg]').click()");
  await sleep(300);
  await page.eval("document.querySelector('[data-act=close]').click(); document.querySelector('[data-act=run]').click()");
  await sleep(6000);
  const book = await page.eval("JSON.stringify({ imgs: document.querySelectorAll('#bookcol .pic img').length, checks: [...document.querySelectorAll('#bookcol .check')].map(c => c.innerText.slice(0, 80)), status: document.querySelector('#runcol .status').textContent })").then(JSON.parse);
  ok(book.imgs === 6, "six drawings in the book", book);
  ok(/The picture maker: Gemini, no key/.test(book.status), "the status names the picture maker", book.status);

  // the AI guide answers with Gemini, no key, and points
  await page.eval("document.querySelector('[data-act=ai-guide]').click(); document.querySelector('[data-act=g-chip]').click()");
  await sleep(1500);
  const ga = await page.eval("JSON.stringify({ text: (document.querySelector('#gtalk .ga') || {}).innerHTML, point: (document.querySelector('#gtalk [data-act=g-point]') || { dataset: {} }).dataset.part, spot: document.querySelector('#spot').style.display, asked: __asked.filter(a => /^WHO YOU ARE/.test(a.start)).map(a => a.model + (a.key ? ' no key' : '')) })").then(JSON.parse);
  ok(/<b>job<\/b>/.test(ga.text) && ga.point === "job" && ga.spot === "block" && ga.asked.length && ga.asked.every(a => / no key$/.test(a)), "the guide answers with Gemini, no key, and lights up the part", ga);
  await page.eval("document.querySelector('[data-act=g-close]').click()");

  // the guides open in a tab of their own
  await page.eval("document.querySelector('[data-act=guide]').click()");
  await sleep(200);
  await page.eval("document.querySelector('a[data-guide=teacher]').click()");
  await sleep(500);
  const g = await page.eval("JSON.stringify({ title: __popped && __popped.document.title, nav: !!(__popped && __popped.document.querySelector('nav')), h1: __popped && __popped.document.querySelector('h1').textContent, gemmaRow: /<b>Gemma 4 E2B<\\/b>/.test(__popped.document.body.innerHTML), nanoRow: /<b>Gemini Nano<\\/b>, built into Chrome/.test(__popped.document.body.innerHTML) })").then(JSON.parse);
  ok(g.title === "Harness Kit: a guide for teachers" && !g.nav, "the teacher guide opens in its own tab, without links that go nowhere", g);
  ok(!g.gemmaRow && g.nanoRow, "the teacher guide here has no Gemma row (the Canvas copy has no Gemma)", g);
  await page.eval("__popped.close(); document.querySelector('[data-act=close]').click()");

  // the frame check is in Settings, for fixing permission problems, not in the header
  const fc = await page.eval("(() => { const head = !!document.querySelector('header [data-act=frame-check]'); document.querySelector('header [data-act=settings]').click(); const b = document.querySelector('#dlg [data-act=frame-check]'); return JSON.stringify({ head, inSettings: !!b, why: /for fixing permission problems/.test(document.querySelector('#dlg').textContent) }); })()").then(JSON.parse);
  ok(!fc.head && fc.inSettings && fc.why, "the frame check is in Settings, which says it is for fixing permission problems", fc);
  // the tour is here, and can read itself aloud
  const tv = await page.eval("(() => { document.querySelector('#dlg [data-act=close]').click(); document.querySelector('header [data-act=ai-guide]').click(); document.querySelector('[data-act=g-tour]').click(); return JSON.stringify({ stop: (document.querySelector('#guide .gstop h3') || {}).textContent, toggle: !!document.querySelector('#tourvoice'), said: HK.tourSpeech(HK.tourStops('book')[9]) }); })()").then(JSON.parse);
  ok(tv.stop === "Hello" && tv.toggle && /^Run and Step\. Run lets the AI/.test(tv.said), "the tour is here, with a switch to read it aloud", tv);
  await page.eval("document.querySelector('[data-act=g-close]').click(); document.querySelector('header [data-act=settings]').click(); document.querySelector('#dlg [data-act=frame-check]').click()");
  for (let i = 0; i < 40 && !/In short/.test(await page.eval("(document.querySelector('#framereport') || {}).value || ''")); i++) await sleep(500);
  const report = await page.eval("document.querySelector('#framereport').value");
  ok(/\[no\] Gemini with no key, as gemini-4-hydrogen/.test(report) && /\[yes\] Gemini with no key, as gemini-2\.5-flash-preview-09-2025/.test(report), "the frame check tries each model", report);
  ok(/\[no\] Gemini paints with no key, as gemini-nano-banana-2\.1/.test(report) && /\[yes\] Gemini paints with no key, as gemini-2\.5-flash-image-preview/.test(report) && /painting with no key works \(gemini-2\.5-flash-image-preview\)/.test(report), "the frame check tries each picture model", report);
  ok(/\[no\] Gemini reads aloud with no key, as gemini-2\.5-flash-preview-tts/.test(report) && /\[yes\] Gemini reads aloud with no key, as gemini-3\.8-flash-tts/.test(report) && /reading aloud with no key works \(gemini-3\.8-flash-tts\)/.test(report), "the frame check tries each voice model", report);
  // Gemini's voice with no key: the first model that reads is used, told how to read, and the sound is made playable
  await page.eval("HK.CANVAS.voice = ''; window.__spoken = []");
  const voice = await page.eval("HK.speakGemini(['The snow comes down.', 'And all is still.'], 'poem', { key: '', voice: 'Sulafat' }).then(src => JSON.stringify({ wav: /^data:audio\\/wav;base64,UklGR/.test(src), asked: __spoken.map(a => a.model), told: __spoken[0].text, voice: __spoken[0].voice }))").then(JSON.parse);
  ok(voice.wav && voice.asked[0] === "gemini-2.5-flash-preview-tts" && voice.asked[1] === "gemini-3.8-flash-tts" && /Read this aloud as a poet/.test(voice.told) && /The snow comes down\.\nAnd all is still\./.test(voice.told) && voice.voice === "Sulafat", "Gemini reads aloud with no key", voice);
  ok(/\[yes\] …shown a picture/.test(report) && /\[yes\] The Listener's word list/.test(report), "the frame check tries a picture and the word list", report);
  await page.eval("document.querySelector('[data-act=close]').click()");

  // the Google key field is grayed out when every Gemini model in use works here with no key
  await page.eval("document.querySelector('[data-act=settings]').click()");
  await sleep(300);
  await page.eval("document.querySelector('#dlg input[name=voiceby][value=gemini]').click()");
  await sleep(300);
  const keyState = () => page.eval("JSON.stringify({ model: (document.querySelector('#gvmodel') || {}).value, off: (document.querySelector('#gkey') || {}).disabled, hint: (document.querySelector('#keyless-gkey') || {}).textContent || '' })").then(JSON.parse);
  const k1 = await keyState();
  ok(k1.model === "gemini-2.5-flash-preview-tts" && k1.off === true && /No key needed/.test(k1.hint), "a keyless voice model: the key field is grayed out and says why", k1);
  await page.eval("(() => { const i = document.querySelector('#gvmodel'); i.value = 'gemini-3.8-flash-tts'; i.dispatchEvent(new Event('input', { bubbles: true })); })()");
  await sleep(200);
  const k2 = await keyState();
  ok(k2.off === false && /needed only for gemini-3\.8-flash-tts/.test(k2.hint), "a model that needs a key: the key field is on and names it", k2);
  await page.eval("(() => { const i = document.querySelector('#gvmodel'); i.value = 'gemini-2.5-flash-preview-tts'; i.dispatchEvent(new Event('input', { bubbles: true })); })()");
  await sleep(200);
  ok((await keyState()).off === true, "back to a keyless model: grayed out again");
  // a keyless model is asked with no key even when a key is set
  await page.eval("window.__spoken = []; HK.CANVAS.voice = ''");
  const keyed = await page.eval("HK.speakGemini(['Hi.'], 'poem', { key: 'test-key-not-real', model: 'gemini-2.5-flash-preview-tts', voice: 'Kore' }).then(() => JSON.stringify(__spoken.map(a => a.model)), e => 'error: ' + e.message)");
  ok(/gemini-2\.5-flash-preview-tts/.test(keyed) && !/^error/.test(keyed), "a keyless voice model goes the no-key way even with a key", keyed);
  ok(await page.eval("HK.keylessHere('paint', 'gemini-2.5-flash-image') && HK.keylessHere('text', 'gemini-3-flash-preview') && !HK.keylessHere('text', 'gemini-4-hydrogen')"), "which names are keyless");
  await page.eval("document.querySelector('#dlg input[name=voiceby][value=browser]').click()");
  await sleep(200);
  await page.eval("document.querySelector('[data-act=close]').click()");
  // saved settings with the full edition's Gemini defaults are moved to the keyless ones
  await page.eval("(() => { const a = JSON.parse(localStorage.getItem('harness-kit.v1')); a.settings.voice.geminiModel = 'gemini-3.8-flash-tts'; a.settings.pictures.models.gemini = 'gemini-nano-banana-2.1'; a.settings.pictures.lookers.gemini = 'gemini-3.5-flash-lite'; a.settings.connection = 'gemma'; a.settings.pictures.svgBy = 'gemma'; a.settings.pictures.lookBy = 'gemma'; localStorage.setItem('harness-kit.v1', JSON.stringify(a)); location.reload(); })()");
  await sleep(2500);
  const unGemma = await page.eval("document.querySelector('#runcol .status').innerText");
  ok(/The AI: Gemini, no key/.test(unGemma) && !/Gemma/.test(unGemma), "a Gemma saved by the full edition becomes Gemini with no key, as the AI, the drawer and the Looker", unGemma);
  await page.eval("document.querySelector('[data-act=settings]').click()");
  await sleep(300);
  await page.eval("document.querySelector('#dlg input[name=voiceby][value=gemini]').click()");
  await sleep(200);
  await page.eval("document.querySelector('#dlg input[name=maker][value=gemini]').click()");
  await sleep(300);
  const moved = await page.eval("JSON.stringify({ models: ['#gvmodel', '#pmodel', '#lmodel'].map(s => (document.querySelector(s) || {}).value).join(' '), keyOff: !!(document.querySelector('#dlg input[data-set=key][data-prov=gemini]') || {}).disabled })").then(JSON.parse);
  ok(moved.models === "gemini-2.5-flash-preview-tts gemini-2.5-flash-image gemini-3-flash-preview" && moved.keyOff, "old saved defaults become the keyless ones, and the key field is grayed out", moved);
  await page.eval("document.querySelector('#dlg input[name=voiceby][value=browser]').click()");
  await sleep(200);
  await page.eval("document.querySelector('#dlg input[name=maker][value=svg]').click()");
  await sleep(200);
  await page.eval("document.querySelector('[data-act=close]').click()");

  // ---- 2. Inside a frame, as in Canvas, and a tab of its own
  await page.goto("http://127.0.0.1:8477/canvas/");
  await page.eval(`document.body.innerHTML = '<iframe id="f" src="${URL_}" style="width:1400px;height:900px"></iframe>'`);
  const F = "document.querySelector('#f').contentWindow";
  for (let i = 0; i < 60 && !(await page.eval(F + ".document.readyState === 'complete' && " + F + ".HK_FRAME !== undefined && !!" + F + ".document.querySelector('[data-act=run]')")); i++) await sleep(250);   // a busy computer can take longer than 2 seconds
  await sleep(800);
  ok(await page.eval(F + ".HK_FRAME === true && " + F + ".HK_POPPED === false"), "in a frame it knows it is the frame");
  await page.eval(F + ".document.querySelector('[data-act=settings]').click()");
  await sleep(300);
  ok(await page.eval("/Open Harness Kit in its own tab/.test(" + F + ".document.querySelector('#dlg').innerText)"), "in a frame, Settings offers a tab of its own");
  await page.eval(F + ".HK.offerOwnCanvas()");                                // a card left open in the frame
  await page.eval(F + ".document.querySelector('[data-act=own-tab]').click()");
  await sleep(2500);
  const P = F + ".__popped";
  const tab = await page.eval(`JSON.stringify({ popped: ${P}.HK_POPPED, title: ${P}.document.title, words: ${P}.HK.hasWordList(), levels: ${P}.document.querySelectorAll('#levels button').length, said: ${F}.document.querySelector('#owntab').textContent })`).then(JSON.parse);
  ok(tab.popped && tab.words && tab.levels === 6, "the tab of its own starts the kit, with the word list", tab);
  ok(/Keep this Gemini tab open/.test(tab.said), "the frame says to keep it open", tab.said);
  const before = await page.eval(F + ".__asked.length");
  const viaOpener = await page.eval(P + ".HK.callCanvas('Reply with the one word: pong').then(r => r.text)");
  ok(viaOpener === "pong" && await page.eval(F + ".__asked.length") > before, "the tab's Gemini calls go through the frame that opened it", viaOpener);
  // Gemini refuses everything, as it does for some accounts on a shared link: the page says what to press, and the
  // card opens by itself, once, in the frame and in the tab the frame opened (which asks the frame for the code).
  // The Frame check asks one model name at a time, and a name Canvas does not take is not a refusal of the reader.
  await page.eval("(x => x && x.click())(" + F + ".document.querySelector('#canvasOwnClose'))");
  const probe = JSON.parse(await page.eval(`(async () => { const w = ${F}; const m = await w.HK.callCanvas("Reply with the one word: pong", { model: "gemini-4-hydrogen", only: true }).then(() => "answered?!", e => e.message); return JSON.stringify({ m, card: !!w.document.querySelector("#canvasOwn") }); })()`));
  ok(/in a Canvas of your own, made from this page’s code, Gemini answers/.test(probe.m) && !probe.card, "a Frame check probe of one refused model name opens no card", probe);
  await page.eval(F + ".__refuseAll = true");
  const refusal = async W => JSON.parse(await page.eval(`(async () => { const w = ${W}; const m = await w.HK.callCanvas("Reply with the one word: pong").then(() => "answered?!", e => e.message); return JSON.stringify({ m, card: !!w.document.querySelector("#canvasOwn"), copy: !!w.document.querySelector("#canvasOwnCopy") }); })()`));
  for (const [W, where] of [[F, "in the frame"], [P, "in the tab of its own"]]) {
    await page.eval("(x => x && x.click())(" + W + ".document.querySelector('#canvasOwnClose'))");   // one opened by hand, if any
    const first = await refusal(W);
    ok(/\(403: Permission denied\)/.test(first.m) && /not signed in to Google/.test(first.m) && /press “Copy the code” at the top of this page and follow the steps beside it for a Canvas of your own, where Gemini answers/.test(first.m) && /open the Canvas from your own chat/.test(first.m) && !/Copy Canvas/.test(first.m), where + ", a refusal quotes Gemini and names the button", first.m);
    ok(first.card && first.copy, where + ", the card opens by itself", first);
    await page.eval(W + ".document.querySelector('#canvasOwnClose').click()");
    const second = await refusal(W);
    ok(/Copy the code/.test(second.m) && !second.card, where + ", a second refusal does not open it again", second);
  }
  // The tab is written from the frame's page, so it carries the outline too and gathers the same code for itself.
  ok(await page.eval(F + ".canvasOwn.code") === builtFile && await page.eval(P + ".canvasOwn.code") === builtFile, "the frame's own code is the built file, and so is the tab's", await page.eval(P + ".canvasOwn.why"));
  ok(await page.eval(P + ".document.querySelectorAll('#canvasOwn').length") === 0, "a card left open in the frame is not carried into the tab");
  await page.eval(F + ".__refuseAll = false");
  await page.eval(P + ".close()");
  console.log("errors:", JSON.stringify(page.errors));
  ok(!page.errors.length, "no page errors", page.errors);
} catch (e) { failed++; console.log("FAIL  " + e.message); }
finally { await page.close(); await sleep(500); try { rmSync(profile, { recursive: true, force: true }); } catch (e) { /* Chrome may still hold it */ } }
console.log((failed ? "FAILED: " : "ALL PASS: ") + pass + " passed, " + failed + " failed");
process.exit(failed ? 1 : 0);
