// Checks the consent-first error reports (the block at the top of index.html's <head>) in the real page, in headless
// Chrome.  Run with: node tests/reports.mjs   (desktop Chrome; nothing to install, and no server to start: it serves
// the folder itself). Chrome gets a profile of its own under the system temp folder and a port it picks, so runs side
// by side never meet. Nothing can reach Sentry: the site is served with a made-up DSN, every Sentry address is blocked, and
// Send goes to a stand-in (window.__sentryStub). The site, toontalk.github.io, is played by this script.
import http from "node:http";
import { readFileSync, existsSync, statSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { launch, sleep } from "../tools/cdp.mjs";

const root = path.resolve(import.meta.dirname, "..");
const html = readFileSync(path.join(root, "index.html"), "utf8");
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json", ".png": "image/png" };
const fileAt = p => {
  const f = path.join(root, decodeURIComponent(p.split(/[?#]/)[0]).replace(/^\/+/, "") || "index.html");
  return f.startsWith(root) && existsSync(f) && statSync(f).isFile() ? f : null;
};
const server = http.createServer((req, res) => {
  const f = fileAt(req.url);
  if (!f) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" });
  res.end(readFileSync(f));
});
await new Promise(r => server.listen(0, "127.0.0.1", r));
const LOCAL = "http://127.0.0.1:" + server.address().port + "/";

// The site, played here: https://toontalk.github.io/harness-kit/ is answered from this folder, with a made-up DSN in
// place of Ken's (so the block is on there, as on the real site); "?nodsn" serves it with none; frame.html holds the
// page in a frame.
const SITE = "https://toontalk.github.io/harness-kit/";
const FAKE_DSN = "https://public@sentry.invalid/1";
const siteAnswer = url => {
  const u = new URL(url), p = u.pathname.replace(/^\/harness-kit\/?/, "");
  if (p === "frame.html") return { type: "text/html", body: '<!DOCTYPE html><title>frame</title><iframe id="f" src="/harness-kit/?dsn" style="width:1200px;height:800px"></iframe>' };
  const f = fileAt(p || "index.html");
  if (!f) return null;
  let body = readFileSync(f, "utf8");
  if (path.basename(f) === "index.html") {
    // never Ken's real DSN in a check: the site gets a made-up one, or none at all with "?nodsn"
    const line = body.match(/const SENTRY_DSN = '[^']*';/g);
    if (!line || line.length !== 1) throw new Error("the block's SENTRY_DSN line has changed: mend this test");
    body = body.replace(line[0], "const SENTRY_DSN = '" + (u.search === "?nodsn" ? "" : FAKE_DSN) + "';");
  }
  return { type: TYPES[path.extname(f)] || "text/plain", body };
};

// Every message the kit makes for a failure that is not a bug: each fail("…"), no("…") and new Error("…") written out
// in index.html, the help for each HTTP status and each claude.ai code, and the ones put together from a name.
const literals = re => [...html.matchAll(re)].map(m => JSON.parse('"' + m[1] + '"'));
const statusHelp = /function statusHelp[\s\S]*?\n\}\n/.exec(html)[0];
const sampleHelp = /const SAMPLE_HELP = \{[\s\S]*?\n\};\n/.exec(html)[0];
const EXPECTED_MESSAGES = [...new Set([
  ...literals(/\bfail\("((?:[^"\\]|\\.)*)"/g),
  ...literals(/\bno\("((?:[^"\\]|\\.)*)"/g),
  ...literals(/new Error\("((?:[^"\\]|\\.)*)"\)/g),
  ...literals(/noPicture\("((?:[^"\\]|\\.)*)"\)/g).map(w => "The picture maker sent back no picture. (" + w + ")"),
  ...[...statusHelp.matchAll(/"((?:The|That) [^"]*)"/g)].map(m => m[1] + " (some detail)"),
  ...[...sampleHelp.matchAll(/: \["((?:[^"\\]|\\.)*)"/g)].map(m => JSON.parse('"' + m[1] + '"')),
  "Claude could not answer just now (overloaded). Try again in a moment.",
  "Gemini Nano sent back an empty answer.", "Aion Instruct sent back an empty answer.", "Gemma 4 E2B sent back an empty answer.",
  "Gemini Nano couldn't answer: UnknownError: Other generic failures occurred.. In Settings, press “Test the connection”.",
  "Gemma 4 E2B couldn't answer: GPU device lost. In Settings, press “Test the connection”.",
  "Aion Instruct, the AI built into Edge, is not turned on in this browser. To turn it on: use Edge 158 or later.",
  "This browser has no built-in AI model. Desktop Chrome has Gemini Nano, and desktop Edge has Aion Instruct.",
  "The model would not let us in: the API key is missing or wrong, or has no credit left. Check it in Settings.",
])];

let pass = 0, failed = 0;
const ok = (c, name, extra) => { if (c) pass++; else { failed++; console.log("FAIL  " + name + (extra !== undefined ? "  got " + JSON.stringify(extra) : "")); } };
const profile = mkdtempSync(path.join(tmpdir(), "hk-reports-test-"));
const page = await launch({ profile, width: 1440, height: 950 });
const sentryAsked = [];
try {
  await page.send("Network.enable");
  await page.send("Network.setBlockedURLs", { urls: ["*sentry*", "*.invalid*"] });
  page.on("Network.requestWillBeSent", p => { if (/sentry/i.test(p.request.url)) sentryAsked.push(p.request.url); });
  await page.send("Fetch.enable", { patterns: [{ urlPattern: "https://toontalk.github.io/*" }] });
  page.on("Fetch.requestPaused", p => {
    let a = null;
    try { a = siteAnswer(p.request.url); } catch (e) { console.log("FAIL  " + e.message); failed++; }
    if (!a) page.send("Fetch.fulfillRequest", { requestId: p.requestId, responseCode: 404, body: "" }).catch(() => {});
    else page.send("Fetch.fulfillRequest", { requestId: p.requestId, responseCode: 200, responseHeaders: [{ name: "Content-Type", value: a.type }], body: Buffer.from(a.body).toString("base64") }).catch(() => {});
  });
  await page.size(1440, 950);
  const ready = async () => { for (let i = 0; i < 40; i++) { if (await page.eval("!!(window.HK && window.__report && document.querySelector('#harness [data-act], #harness textarea'))")) return true; await sleep(150); } return false; };
  const uncaught = async (expr, ms = 250) => { await page.eval("setTimeout(() => { " + expr + " }, 0); true"); await sleep(ms); };
  const state = () => page.eval("__report.state()");
  const asking = () => page.eval("(() => { const b = document.getElementById('reportAsk'); return !!b && b.style.display !== 'none'; })()");

  // ---- 1. Off on a local server (and so in every copy but the site)
  await page.goto(LOCAL + "index.html");
  ok(await ready(), "the page starts with the block in it");
  ok(page.errors.length === 0, "and nothing goes wrong as it starts", page.errors);
  ok((await state()).on === false, "the block is off on a local server");
  await uncaught("throw new TypeError('the kit broke, off')");
  ok(!(await page.eval("!!document.getElementById('reportAsk')")), "an uncaught error there asks nothing");
  ok(await page.eval("__report.preview().length") === 0, "and keeps nothing");

  // ---- 2. On, with window.__reportOn: a run of the scripted stand-in, a kept value, a typed value
  await page.goto(LOCAL + "index.html?model=scripted");
  await page.eval("localStorage.clear(); sessionStorage.clear(); localStorage.setItem('hk-test.kept', JSON.stringify({ name: 'Bartholomew Quince' })); location.reload(); true");
  await sleep(900);
  ok(await ready(), "the page starts again");
  await page.eval("(() => { const j = document.getElementById('job'); j.value = j.value + '\\nThe hero is called Mirabel Oakhollow.'; j.dispatchEvent(new Event('input', { bubbles: true })); return true; })()");
  await page.eval("document.querySelector('[data-act=run]').click(); true");
  for (let i = 0; i < 40 && !(await page.eval("document.querySelectorAll('.pg .words:not(.none)').length >= 2 && !document.querySelector('[data-act=run]').disabled")); i++) await sleep(250);
  const bookWords = await page.eval("[...document.querySelectorAll('.pg .words:not(.none)')].map(n => n.textContent)");
  ok(bookWords.length >= 2, "the scripted run wrote a book", bookWords);
  const said = await page.eval("(document.querySelector('.said') || {}).textContent || ''");
  ok(/Mirabel Oakhollow/.test(await page.eval("localStorage.getItem('harness-kit.v1') || ''")), "the job is kept in localStorage by the kit");
  await page.eval("document.querySelector('header [data-act=ai-guide]').click(); true");
  await sleep(200);
  await page.eval("(() => { const q = document.getElementById('gq'); q.value = 'Zogworth asks about hats'; return true; })()");
  await page.eval("window.__reportOn = true; true");
  ok((await state()).on === true, "window.__reportOn turns it on");
  // a typed value, a kept one, a line of the job (kept by the kit), a page of the book and the AI's reply
  const secretBits = ["Zogworth asks about hats", "Bartholomew Quince", "The hero is called Mirabel Oakhollow.", bookWords[0], said].filter(Boolean);
  await uncaught("throw new TypeError('Cannot read properties of undefined (reading ' + " + JSON.stringify(secretBits.map(s => "'" + s + "'").join(" ")) + " + ')')");
  ok(await asking(), "an uncaught error asks");
  const box = await page.eval(`(() => { const b = document.getElementById('reportAsk'), r = b.getBoundingClientRect(), btn = [...b.querySelectorAll('button')];
    const hit = s => { const e = document.querySelector(s); if (!e) return false; const q = e.getBoundingClientRect(); return !(q.right <= r.left || q.left >= r.right || q.bottom <= r.top || q.top >= r.bottom); };
    return { text: b.innerText, buttons: btn.map(x => x.dataset.report), sendBg: getComputedStyle(btn[0]).backgroundColor, noBg: getComputedStyle(btn[1]).backgroundColor,
      left: r.left, bottom: innerHeight - r.bottom, width: r.width, focus: b.contains(document.activeElement),
      covers: ['header [data-act=settings]', 'header [data-act=guide]', 'header [data-act=ai-guide]', '[data-act=run]', '[data-act=step]', '#guide'].filter(hit) }; })()`);
  ok(/Oops! Harness Kit ran into a problem\./.test(box.text) && /Never your harness, your books and poems, or any key\./.test(box.text), "the notice names Harness Kit and says what is never sent", box.text);
  ok(JSON.stringify(box.buttons) === '["send","no","never"]', "Send, No thanks, Don't ask again", box.buttons);
  ok(box.sendBg === "rgb(47, 111, 208)" && box.noBg === "rgb(255, 255, 255)", "Send looks like the kit's primary button, the others plain", [box.sendBg, box.noBg]);
  ok(Math.abs(box.left - 16) < 1 && Math.abs(box.bottom - 16) < 1 && box.width <= 360, "the notice sits at the bottom left, 360 px at most", box);
  ok(box.covers.length === 0, "it covers none of the main controls, nor the guide's panel", box.covers);
  ok(!box.focus, "nothing in it takes the keyboard's focus");
  if (process.env.HK_SHOT) await page.shot(process.env.HK_SHOT, false);   // a picture of the notice, if asked for
  const preview = await page.eval("JSON.stringify(__report.preview())");
  const leaked = secretBits.concat(["Zogworth", "Bartholomew", "Mirabel"]).filter(s => preview.includes(s));
  ok(leaked.length === 0 && /\[removed\]/.test(preview), "the report holds no typed value, no kept value, no job, no book words and no reply", { leaked, preview });
  const p0 = JSON.parse(preview)[0];
  ok(/^TypeError: Cannot read properties of undefined/.test(p0.error) && Array.isArray(p0.where) && p0.where.length > 0, "it holds the error and where it happened", p0);
  ok(p0.app === "Harness Kit " + (await page.eval("HK.version")) && p0.page === LOCAL + "index.html" && /Chrome/.test(p0.browser), "and the app, its version, the page without its query, and the browser", p0);
  ok(Object.keys(p0).join() === "error,where,app,page,browser", "and nothing else", Object.keys(p0));
  ok(sentryAsked.length === 0 && !(await page.eval("!!document.querySelector('script[src*=sentry]')")), "nothing of Sentry's is fetched before Send", sentryAsked);

  // ---- 3. No thanks, and the same kind again
  await page.eval("document.querySelector('#reportAsk [data-report=no]').click(); true");
  ok(!(await asking()), "No thanks puts the notice away");
  await uncaught("throw new TypeError('Cannot read properties of undefined (reading ' + " + JSON.stringify(secretBits.map(s => "'" + s + "'").join(" ")) + " + ')')");
  ok(!(await asking()) && (await state()).held === 0, "the same kind of error is not asked about again in this visit");

  // ---- 4. The kit's own failures are not bugs: none asks
  const before = (await state()).asked;
  const notAsked = await page.eval("(" + JSON.stringify(EXPECTED_MESSAGES) + ").filter(m => { __report.keep(new Error(m)); const s = __report.state(); if (s.held) { __report.answer('no'); return true; } return false; })");
  ok(EXPECTED_MESSAGES.length >= 50 && notAsked.length === 0, "none of the kit's " + EXPECTED_MESSAGES.length + " messages for failures that are not bugs asks", notAsked);
  // and the real thing, made by the kit itself: a pasted harness it can't read, no AI chosen, the learner pressing Stop
  await uncaught("HK.readHarness('a poem about hats', 'hero')");
  await uncaught("HK.makeModel({ connection: '' }, {})('hello')");
  await uncaught("Promise.reject(new DOMException('The user aborted a request.', 'AbortError'))");
  ok(!(await asking()) && (await state()).asked === before, "the kit's own failures, thrown for real, ask nothing", await state());
  // but a real bug still asks
  await uncaught("null.harness");
  ok(await asking(), "a real bug still asks");
  await page.eval("document.querySelector('#reportAsk [data-report=no]').click(); true");

  // ---- 5. Sentry's beforeSend drops whatever the visitor did not send
  ok(await page.eval("__report.scrub({ tags: { kind: 'error-sent-by-visitor' }, extra: { consent: 'forged' } }) === null"), "scrub: a made-up consent is dropped");
  ok(await page.eval("__report.scrub({ tags: {}, extra: {}, exception: { values: [] } }) === null"), "scrub: an event not from Send is dropped");
  ok(await page.eval("__report.scrub(null) === null"), "scrub: nothing is nothing");

  // ---- 6. Send, to a stand-in for Sentry
  await page.eval(`window.__sent = []; window.__sentryStub = {
    withScope(fn) { const scope = { tags: {}, extra: {}, setTag(k, v) { this.tags[k] = v; }, setExtras(x) { Object.assign(this.extra, x); } }; this._scope = scope; fn(scope); },
    captureException(err) { const s = this._scope; __sent.push(__report.scrub({ tags: { app: 'harness-kit', ...s.tags }, extra: { ...s.extra }, user: { ip_address: '1.2.3.4' }, breadcrumbs: [1],
      request: { url: location.href, headers: { Cookie: 'x' } }, exception: { values: [{ type: err.name, value: err.message, stacktrace: { frames: [{ filename: location.href, function: 'f' }] } }] } })); },
    flush: async () => true }; true`);
  await uncaught("throw new RangeError('The bench went wrong at: The hero is called Mirabel Oakhollow. With Bartholomew Quince')");
  ok(await asking(), "another kind asks");
  await page.eval("document.querySelector('#reportAsk [data-report=send]').click(); true");
  await sleep(300);
  const sent = await page.eval("JSON.stringify(__sent)");
  const ev = JSON.parse(sent)[0];
  ok(JSON.parse(sent).length === 1 && ev && ev.tags.kind === "error-sent-by-visitor" && ev.tags.app === "harness-kit" && ev.tags.version === (await page.eval("HK.version")), "Send sends one report, tagged", sent);
  ok(ev && !ev.user && !ev.breadcrumbs && !ev.extra && ev.request.url === LOCAL + "index.html" && !ev.request.headers.Cookie, "with no user, breadcrumbs, extras, query or cookie", ev);
  ok(!/Mirabel|Bartholomew/.test(sent), "and with nothing the learner made or kept", sent);
  ok(/Sent\. Thank you!/.test(await page.eval("document.getElementById('reportAsk').innerText")), "it says it was sent");
  ok(sentryAsked.length === 0 && !(await page.eval("!!document.querySelector('script[src*=sentry]')")), "the stand-in took it: nothing of Sentry's was fetched", sentryAsked);

  // ---- 7. Don't ask again, and the way back
  await uncaught("throw new EvalError('yet another kind')");
  await page.eval("document.querySelector('#reportAsk [data-report=never]').click(); true");
  ok(await page.eval("localStorage.getItem('harness-kit.report')") === "never", "Don't ask again is kept as harness-kit.report");
  ok(await page.eval("!!document.querySelector('header .brand #reportAgain button')"), "and an Ask me again line appears under the kit's name");
  await uncaught("throw new URIError('a kind never seen')");
  ok(!(await asking()) && (await state()).held === 0, "after it, nothing asks");
  await page.eval("location.reload(); true");
  await sleep(900); await ready();
  await page.eval("window.__reportOn = true; __report.againLine(); true");
  ok(await page.eval("!!document.querySelector('header .brand #reportAgain')"), "the line is there after a reload");
  await page.eval("document.querySelector('#reportAgain button').click(); true");
  ok(await page.eval("localStorage.getItem('harness-kit.report')") === null && /asked again/.test(await page.eval("document.getElementById('reportAgain').textContent")), "Ask me again undoes it");

  // ---- 8. The site: off with no DSN, on with one in the top window only
  await page.goto(SITE + "?nodsn");
  ok(await ready(), "the page starts at toontalk.github.io");
  ok((await state()).on === false, "at the site with the DSN empty, the block is off");
  await uncaught("throw new TypeError('at the site, no DSN')");
  ok(!(await page.eval("!!document.getElementById('reportAsk')")), "and asks nothing");
  await page.goto(SITE + "?dsn");
  ok(await ready(), "the page starts at the site with a DSN");
  ok((await state()).on === true, "at the site, with a DSN, in the top window, it is on");
  await uncaught("throw new TypeError('at the site, with a DSN')");
  ok(await asking(), "and an uncaught error asks");
  ok(sentryAsked.length === 0, "still nothing of Sentry's fetched", sentryAsked);
  await page.goto(SITE + "frame.html");
  let inFrame = null;
  for (let i = 0; i < 40 && inFrame == null; i++) { inFrame = await page.eval("(() => { try { const w = document.getElementById('f').contentWindow; return w.__report && w.HK ? w.__report.state().on : null; } catch (e) { return null; } })()"); if (inFrame == null) await sleep(150); }
  ok(inFrame === false, "in a frame, even at the site with a DSN, it is off", inFrame);
  ok(!page.errors.some(e => /^console\.error/.test(e)), "the block never calls console.error", page.errors.filter(e => /^console\.error/.test(e)));
}
catch (e) { failed++; console.log("FAIL  the check itself stopped: " + (e.stack || e)); }
finally {
  await page.close(); server.close(); await sleep(500);
  try { rmSync(profile, { recursive: true, force: true }); } catch (e) { /* Chrome may still hold it */ }
}
console.log((failed ? "FAILED" : "ALL PASS") + ": " + pass + " passed, " + failed + " failed");
process.exit(failed ? 1 : 0);
