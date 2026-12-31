// The story of the film, from top to bottom. It runs inside the page, on the film's own clock, with the helpers that
// tools/make-demo-video.mjs hands it: say (a voice), look (the camera), goOn and press (the pointer), ring (a ring of light).
async function story({ S, D, $, $$, wait, log, box, join, look, at, goTo, goOn, press, ring, card, say, until, type, pt, over }) {
  const busy = () => !!$("[data-act=stop]:not([disabled])"), steps = () => $$("#runcol .steps > li").length;
  const pics = () => $$("[data-act=pic]").length;
  const part = name => $$("#harness .part, #harness section").find(e => e.innerText.trim().startsWith(name));
  const card3 = name => $$("section").filter(e => e.innerText.trim().includes(name)).sort((a, b) => a.innerText.length - b.innerText.length)[0];
  const openLevel = seed => { $('[data-act=level][data-id="friends"]').click(); S.seed(seed); $('[data-act=level][data-id="hero"]').click(); };

  const away = () => { pt.style.opacity = 0; S.dirty = true; };   // the pointer, out of the picture
  const thePictures = () => join(...$$("[data-act=pic]"));
  // ---- the opening: an AI alone draws six different foxes; four pieces close around it; now all six foxes are the same
  function opening({ card, over }) {
    const title = card(""), d = title.d; title.now(); d.style.overflow = "hidden";
    const X = 640, Y = 300, clamp = u => Math.max(0, Math.min(1, u)), out = u => 1 - Math.pow(1 - clamp(u), 3);
    const spring = u => { u = clamp(u); return u === 1 ? 1 : 1 - Math.pow(2, -9 * u) * Math.cos(u * 9.5); };
    const draw = words => HK.sceneSVG(HK.parseDescription(words));
    const looks = ["blue fox wearing a red hat", "yellow fox", "purple fox wearing a green scarf", "green fox", "red fox wearing yellow boots", "white fox wearing blue glasses"];
    const scenes = ["with a red kite in a meadow", "in a forest", "on a mountain", "with a yellow balloon in a meadow", "at the beach", "in a snowy meadow at night"];
    const spots = [[172, 128], [146, 330], [194, 532], [1108, 128], [1134, 330], [1086, 532]];
    const cards = spots.map(([x, y], i) => {
      const c = document.createElement("div"); c.style.cssText = "position:absolute;left:0;top:0;width:236px;height:162px;margin:-81px 0 0 -118px;border-radius:14px;overflow:hidden;border:4px solid #fff;box-sizing:border-box;box-shadow:0 10px 30px #0008;background:#fff";
      const before = draw("A " + looks[i] + " " + scenes[i]), after = draw("An orange fox wearing a black bow " + scenes[i]);
      c.innerHTML = before; d.append(c); return { c, x, y, i, before, after, tilt: [-5, 4, -3, 5, -4, 3][i], turned: false };
    });
    // the four pieces of the harness, in the kit's own colors, each a quarter of a ring
    const R = 158, arc = (a, b, r, back) => { const p = t => (X + r * Math.cos(t)).toFixed(1) + " " + (Y + r * Math.sin(t)).toFixed(1); return back ? `M${p(b)} A${r} ${r} 0 0 0 ${p(a)}` : `M${p(a)} A${r} ${r} 0 0 1 ${p(b)}`; };
    const pieces = [["the page", "#ffe08a", -Math.PI / 2], ["the tools", "#ffb977", 0], ["the notebook", "#9fe0ab", Math.PI / 2], ["the loop", "#a9d0ff", Math.PI]];
    const svg = document.createElement("div"); svg.style.cssText = "position:absolute;left:0;top:0;width:1280px;height:720px";
    svg.innerHTML = '<svg width="1280" height="720" viewBox="0 0 1280 720" style="overflow:visible"><circle id="opulse" cx="640" cy="300" r="190" fill="none" stroke="#ffe08a" stroke-width="6" opacity="0"/><g id="oai"><circle cx="640" cy="300" r="92" fill="#2f6fd0"/><circle cx="640" cy="300" r="92" fill="none" stroke="#8ec5ff" stroke-width="5"/><text x="640" y="326" text-anchor="middle" font-family="system-ui,Segoe UI,sans-serif" font-weight="700" font-size="72" fill="#fff">AI</text></g>' + pieces.map(([name, color, mid], i) => { const a = mid - Math.PI / 4 + 0.035, b = mid + Math.PI / 4 - 0.035, low = i === 2; return `<g class="opiece"><path d="${arc(a, b, R)}" fill="none" stroke="${color}" stroke-width="66"/><path id="oarc${i}" d="${arc(a, b, low ? R + 10 : R - 10, low)}" fill="none"/><text font-family="system-ui,Segoe UI,sans-serif" font-weight="650" font-size="29" fill="#1f2328" text-anchor="middle"><textPath href="#oarc${i}" startOffset="50%">${name}</textPath></text></g>`; }).join("") + "</svg>";
    d.append(svg);
    const name = document.createElement("div"); name.style.cssText = "position:absolute;left:0;right:0;top:532px;opacity:0"; d.append(name);
    name.innerHTML = '<div style="font:700 74px/1.1 system-ui,Segoe UI,sans-serif">Harness Kit</div><div style="font:400 30px/1.4 system-ui,Segoe UI,sans-serif;color:#b9c6d8;margin-top:8px">Build what goes around an AI</div>';
    const ai = svg.querySelector("#oai"), pulse = svg.querySelector("#opulse"), parts = [...svg.querySelectorAll(".opiece")];
    const FIRST = 0.45, EACH = 0.24, PIECES = [3.0, 3.6, 4.2, 4.8], SHUT = 5.35, NAME = 6.3;
    over(t => {
      const beat = 1 + 0.025 * Math.sin(t * 5) + (t > SHUT ? 0.09 * Math.exp(-5 * (t - SHUT)) : 0);
      ai.setAttribute("transform", `translate(${X} ${Y}) scale(${beat.toFixed(4)}) translate(${-X} ${-Y})`);
      for (const k of cards) {
        const t1 = FIRST + k.i * EACH, u = clamp((t - t1) / 0.7), g = out(u), flip = clamp((t - SHUT - 0.1 - k.i * 0.07) / 0.5);
        if (flip >= 0.5 && !k.turned) { k.turned = true; k.c.innerHTML = k.after; k.c.style.borderColor = "#ffe08a"; }
        const x = X + (k.x - X) * g, y = Y + (k.y - Y) * g - 60 * Math.sin(Math.PI * g) + 5 * Math.sin(t * 1.7 + k.i * 1.3), wob = k.tilt * (1 - out(flip)) + (1 - g) * 40;
        k.c.style.opacity = u > 0 ? 1 : 0; k.c.style.transform = `translate(${x.toFixed(2)}px,${y.toFixed(2)}px) rotate(${wob.toFixed(2)}deg) scale(${((0.15 + 0.85 * g) * Math.abs(Math.cos(Math.PI * flip))).toFixed(4)},${(0.15 + 0.85 * g).toFixed(4)})`;
      }
      parts.forEach((p, i) => { const u = (t - PIECES[i]) / 0.75, s = spring(u), m = pieces[i][2], far = (s < 1 ? 420 : 70) * (1 - s); p.setAttribute("opacity", clamp(u * 5)); p.setAttribute("transform", `translate(${(Math.cos(m) * far).toFixed(2)} ${(Math.sin(m) * far).toFixed(2)})`); });
      const w = clamp((t - SHUT) / 0.7); pulse.setAttribute("r", 190 + 520 * out(w)); pulse.setAttribute("opacity", w > 0 && w < 1 ? 0.8 * (1 - w) : 0);
      const n = out((t - NAME) / 0.5); name.style.opacity = n; name.style.transform = `translateY(${(26 * (1 - n)).toFixed(2)}px)`;
    });
    return title;
  }
  // ---- the title
  const title = opening({ card, over });
  openLevel(D.seed);
  await wait(0.5); await say("n1"); title.off();
  // ---- what is here
  await wait(0.4);
  const said = say("n2");
  await wait(2.2); await look(at(600, 200, 680), { s: 1.3 });
  await wait(1.0); const r1 = ring($$("#bookcol section > *").find(e => /The dice say/.test(e.innerText)));
  await said; r1();
  // ---- the starter harness
  await look(at(100, 196, 1180), { s: 1.1 }); await goOn("[data-act=run]", 0.6);
  const go = say("n3"); await wait(0.5); S.pace = 850; await press("[data-act=run]");
  await wait(0.6); away(); await go; await until(() => !busy());
  const wrong = say("n4"); await look(thePictures(), { pad: 20, min: 1000, s: 1.0 });
  await wrong; log("poster");
  const insp = card3("The Inspector"); await look(box(insp), { pad: 30, min: 640, s: 1.1 });
  await say("n5");
  // ---- why
  await look({ x: 382, y: box($$("#runcol .steps > li")[1]).y, w: 446, h: 330 }, { pad: 20, min: 700, s: 1.2 });
  const why = say("n6"); await goOn('[data-act=read][data-n="4"]', 0.9); await press('[data-act=read][data-n="4"]');
  await wait(0.3); away(); const p4 = box($$("#runcol .steps > li")[3]);
  await look(at(365, p4.y - 10, 480), { s: 1.0 }); await why;
  const all = say("n7"); await wait(0.3); await look(at(365, p4.y + p4.h - 262, 480), { s: 5.6 }); await all; await wait(0.5);
  // ---- a better harness
  await look(at(0, 196, 700), { s: 1.3 });
  const add = say("n8"); await goOn('[data-set="notebook"]', 0.8); await press('[data-set="notebook"]');
  await wait(0.2); await look(at(0, box('[data-set="tool-note"]').y - 230, 640), { s: 0.8 });
  await goOn('[data-set="tool-note"]', 0.6); await press('[data-set="tool-note"]');
  await wait(0.2); await look(at(0, box('[data-set="doneCheck"]').y - 210, 640), { s: 0.8 });
  await goOn('[data-set="doneCheck"]', 0.5); await press('[data-set="doneCheck"]');
  await goOn('[data-set="everyTool"]', 0.5); await press('[data-set="everyTool"]');
  await add;
  const words = say("n9"); await look(box("#job"), { pad: 60, min: 620, s: 1.0 });
  await goOn("#job", 0.5); await wait(0.2); away(); await type($("#job"), D.job, 3.2); await words;
  // ---- the same AI, again
  await look(at(100, 196, 1180), { s: 1.2 }); await goOn("[data-act=run]", 0.6); S.seed(D.seed + 1000);
  const again = say("n10"); await wait(0.4); S.pace = 2600; await press("[data-act=run]");
  await wait(0.5); away(); await until(() => steps() >= 1); S.pace = 4200;
  // the note, close up: the smallest part of step 1 that says "Wrote a note" and what the note was
  const noteBox = () => { const li = $$("#runcol .steps > li")[0], b = [...li.querySelectorAll("*")].filter(e => e.innerText && e.innerText.includes("Wrote a note") && e.innerText.includes("black bow.") && !e.innerText.includes("Wrote the words")).sort((p, q) => p.offsetHeight - q.offsetHeight)[0]; return box(b || li); };
  const n = noteBox(); await look({ x: 382, y: n.y - 40, w: 446, h: 180 }, { pad: 16, min: 620, s: 1.0 }); await again;
  const r3 = ring(noteBox()); await say("a1"); r3();
  S.pace = 1300; const every = say("n11"); await look(at(100, 196, 1180), { s: 1.0 }); await until(() => !busy());
  await look(thePictures(), { pad: 20, min: 1000, s: 1.0 }); await every; await wait(0.6);
  await look(box(card3("The Inspector")), { pad: 40, min: 640, s: 1.0 }); await say("n12");
  // ---- the bench
  const b = () => card3("Run this harness 3 times") || card3("The bench");
  await look(box(b()), { pad: 40, min: 700, s: 1.0 });
  const bench = say("n13"); await goOn("[data-act=bench]", 0.6); S.seed(D.seed + 2000); S.pace = 160; await press("[data-act=bench]");
  await wait(0.5); away(); await until(() => !busy()); const table = $("#bookcol table") || b(); await look(at(826, box(table).y - 40, 454), { s: 0.9 }); await bench; const r4 = ring(table, "#16a34a", 4); await wait(2.2); r4();
  // ---- the end
  const end = card('<div style="font:700 60px/1.15 system-ui,Segoe UI,sans-serif">Harness Kit</div><div style="font:600 34px/1.4 system-ui,Segoe UI,sans-serif;color:#8ec5ff;margin-top:20px">toontalk.github.io/harness-kit</div><div style="font:400 22px/1.5 system-ui,Segoe UI,sans-serif;color:#b9c6d8;margin-top:18px">Free, in your browser. For ages 11 to 17, and their teachers.</div>');
  await wait(0.5); await say("n14"); await wait(1.6);
}
