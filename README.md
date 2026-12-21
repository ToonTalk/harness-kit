# Harness Kit

A single-file web app in which students aged about 11 to 17 build the **harness** around one
AI model: what the model reads, what it can do, when it stops, and how anyone knows the
result is good. They use it to make picture books and poems.

**Try it:** https://toontalk.github.io/harness-kit/

**With no key, in Gemini Canvas:** https://share.gemini.google/6AiBGwZCAsE1 is a copy in which
Gemini runs the harness and paints the pictures, through your own Google account. The link is
a snapshot made on 21 December 2026, so it can be older than the app. If Gemini refuses your
account there, the copy shows how to make a Canvas of your own.

- [Guide for students](https://toontalk.github.io/harness-kit/student-guide.html): eleven experiments, starting from a harness that fails in one clear way.
- [Guide for teachers](https://toontalk.github.io/harness-kit/teacher-guide.html): what students can learn, what to set up before the lesson, a first lesson, and how the kit sits beside Agent Kit.
- [The spec](SPEC.md): the design, and what happened when it was tried on real models.
- Ken Kahn's post: [An app for understanding and experimenting with AI agent harnesses](https://docs.google.com/document/d/17SCGEy1cXMIpGNGCCK459gD-JeP0iP6zI8UpkPk9xI0/edit?usp=sharing)

## The one idea

**The AI knows only what is on its page, and you build the page.**

Every step, the kit builds a page of text, sends it to the model as a fresh call with no
memory of earlier steps, and gets one line back that uses one tool. The kit runs the tool and
builds the next page. Nothing else happens, and every page can be read.

## The four parts a student builds

| Part | What it is | What the student changes |
| --- | --- | --- |
| **The page** | The text the AI reads each step: the tool list, the notebook, the book so far, its own last steps, the job, what is missing first, how to answer | Which parts are on, how much of each, and the words of the job |
| **The tools** | What the AI can do: write, draw, note, look, done | Which tools are on the bench |
| **The loop** | How long to keep going, and what ends the run | The step limit, whether the kit stops when nothing is missing, whether "done" is checked |
| **The bench** | The same harness run three times, scored, beside earlier harnesses | Which harness to try next |

There are two microworlds. In **Picture Book** the dice choose a hero, and an Inspector checks
that the hero looks the same on every page. In **Poem** the dice choose a form (syllables,
beat, rhyme), and a Listener that knows how words sound checks each line.

## What you need

An AI to run the harness, chosen in Settings:

- **The model built into the browser**: Gemini Nano in Chrome, or Aion Instruct in Edge. Free,
  and nothing leaves the computer. It needs a desktop computer with room for the model.
- **Gemma 4 E2B, run by the page** on WebGPU. Free, nothing leaves the computer, and a 2.3 GB
  download the first time.
- **Claude, Gemini or ChatGPT with a key**, typed in Settings and kept only in that browser.

Pictures come from the built-in Sketcher, from an AI that draws in SVG, or from a picture
model with a key. The Sketcher needs nothing.

## Agent Kit

Harness Kit is a sister to [Agent Kit](https://toontalk.github.io/agent-construction-kit/).
Agent Kit is about many agents and who tells what to whom. Harness Kit is about one model and
everything built around it.

## Files

- `index.html`: the whole app. The script `hk-model` has no screen in it and is what the
  tests load; the script `hk-ui` is the screen.
- `listener-words.js`: the Listener's word list (the stress of each syllable and the rhyme of
  each word), loaded by `index.html`.
- `student-guide.html`, `teacher-guide.html`, `SPEC.md`.
- `canvas/harness-kit-canvas.html`: an edition to paste into a Gemini Canvas's code view,
  where Gemini needs no key. `node tools/build-canvas.mjs` builds it from the files above.
- `tests/run.mjs`: `node tests/run.mjs` runs the tests (Node 24, nothing to install).
- `tools/`: the Canvas build and its checks, the word-list build, and scripts that run the
  kit on the browser's own model in headless Chrome or Edge.

Harness Kit was built with Claude (Anthropic's Claude Code) in December 2026.

## License and credits

MIT. See [LICENSE](LICENSE).

`listener-words.js` is built by `tools/build-words.mjs` from the
[CMU Pronouncing Dictionary](https://github.com/cmusphinx/cmudict), which is in
`vendor/cmudict` with its own license (`vendor/cmudict/LICENSE`), and keeps only words that
are in the ENABLE word list (`vendor/enable`, public domain).
