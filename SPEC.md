# Harness Kit: a one-page spec

The post about Harness Kit: [An app for understanding and experimenting with AI agent harnesses](https://docs.google.com/document/d/17SCGEy1cXMIpGNGCCK459gD-JeP0iP6zI8UpkPk9xI0/edit?usp=sharing).

*Working title. Draft 6, 5 December 2026: version 0.2 adds a real picture maker and the Looker; 0.3 adds an AI that draws in SVG; 0.4 adds dice for the hero's look and a claude.ai edition; 0.5 saves the book with a record of how it was made; 0.6 adds the Poem world; 0.7 (14 December 2026) shows what changed on the page between steps, keeps the same dice on the bench, and saves and opens harnesses as files.*

## What it is

A single-file web app in which students aged about 11 to 17 build the **harness** around one AI model:
what the model reads, what it can do, when it stops, and how anyone knows the result is good. They use it
to make things: picture books first, then poems, games and simulations.

It is a sister to Agent Kit, not a version of it. Agent Kit is about **many agents and who tells what to
whom**. Harness Kit is about **one model and everything built around it**.

## The one idea

**The AI knows only what is on its page, and you build the page.**

Every step, the kit builds a page of text, sends it to the model as a fresh call with no memory of earlier
steps, and gets one line back that uses one tool. The kit runs the tool and builds the next page. Nothing
else happens, and every page can be read.

One tool a step is deliberate. A strong model allowed to answer with the whole book at once would keep
the hero the same without any harness, and there would be nothing to build.

## The four parts a student builds

| Part | What it is | What the student changes |
|---|---|---|
| **The page** | The text the AI reads each step, in this order: the tool list, the notebook, the book so far, its own last steps, the job, what is missing first, how to answer | Which parts are on, how much of each, and the words of the job |
| **The tools** | What the AI can do: write, draw, note, look, done | Which tools are on the bench |
| **The loop** | How long to keep going, and what ends the run | The step limit; whether the kit stops when nothing is missing; whether "done" is checked |
| **The bench** | The same harness run three times, scored, beside earlier harnesses | Which harness to try next |

The thing being made (the book) is always on screen and fills in as the run goes. The run is a list of
steps; each step shows what the AI did in plain words, and **"What the AI read"** is one click away.

## Rules of the design

- A simple first view, with detail one click away.
- No stand-in for the AI. A scripted model exists only for the tests (`?model=scripted`).
- Every tool says how it works. Nothing in the starter harness is there without a reason.
- The starter harness shows one clear failure, not several. Sequencing (which page next, when to stop)
  works from the start, so that the hero is the only thing wrong.
- A challenge is one where a bare model fails for a reason the student can find and fix: something the
  model cannot see, or cannot remember.
- A harness is judged over several runs, not one, and by its cost (steps, and words read) as well as its score.
- Any code a learner sees will be Logo, not JavaScript (none in version 0.1).

## First microworld: Picture Book

The AI makes a picture book about an animal hero: words and a picture for each page.

- **Write** puts words on a page. **Draw** hands a description to the Sketcher. **Done** ends the run.
- **The Sketcher** draws only from the words it is given. It does not know the story. Anything the words
  leave out about an animal (which animal, what color, the color of what it wears) it makes up, differently
  each time. This is how a real picture generator behaves, in a form small enough to see. Clicking a
  picture shows the learner what the Sketcher was told and what it made up. The AI is never told.
- **The Inspector** reads the finished book as a reader would: does every page have words and a picture,
  and does the hero look the same in every picture? The harness cannot ask the Inspector.
- **The job** asks the AI to choose a surprising color for the hero and something for it to wear. The
  starter harness shows the AI only its last step, so that choice is gone by the next page.
- **Parts a student can add:** a Notebook the AI writes in and reads every step; the words of the book so
  far; more remembered steps; a Look tool that says what is really in a picture; a check before "done";
  and, always, better words in the job.
- **Levels:** 1, one hero for six pages. 2, a hero and a friend for eight pages. 3, the hero finds a hat on
  page 4 and keeps it on.

Several different harnesses pass each level. The bench shows what each costs.

### A real picture maker (version 0.2)

In Settings a grown-up can put a real picture maker in the Sketcher's place: an image model from Google
or OpenAI, with a key. Nothing else about the harness changes, which is the point.

- **Draw** sends the AI's words to the picture maker, after one line from the kit asking for a
  picture-book style with no writing in the picture. Like the Sketcher, it has not read the story and
  makes up whatever the words leave out. Unlike the Sketcher, it cannot say what it made up.
- **The Looker** is a model that can see. The kit shows it one picture and asks it to name each animal,
  its color and what it wears. The **Look** tool gives the AI the Looker's answer.
- **The Inspector** cannot see a real picture. When a run ends, the Looker looks at each picture once,
  the Inspector reads the Looker's sentences with the Sketcher's word list, and then it checks the book
  exactly as before. The Looker can be wrong, and the screen says so.
- Clicking a picture shows what the picture maker was told (the kit's line in gray), what the Looker
  said, and what the Inspector took that to mean.
- A picture the maker refuses to make is reported to the AI as the result of its step. Any other
  failure (no key, a busy maker) stops the run, so that steps and money are not wasted.
- Every picture costs money, and every look a little. Settings says so. Real pictures are made smaller
  before the kit keeps them, and are not kept when the page is closed.

### An AI that draws (version 0.3)

The picture maker can also be a text model asked to draw the picture as SVG: Claude (Sonnet 5.5 by
default), Gemini or OpenAI. It gets the kit's instructions and then the AI's words, and nothing else, so
it too has not read the story. It is cheaper than painting and needs no image model.

- After the drawing it says, on one line, what it had to choose itself (MADE UP: …). Clicking the picture
  shows that line beside what the Looker saw. The kit trusts neither: it is the drawing AI's own account.
- A drawing is shown only as an image, so nothing in it can run. The Looker is shown the drawing turned
  into a PNG, never its code.
- Claude can be the Looker (Haiku 5.5 by default), as can Gemini and OpenAI. The Looker comes from the
  same maker as the drawing AI and uses the same key.
- A drawing AI that refuses, answers with no drawing, or is cut off mid-drawing counts as "no picture",
  which the AI is told; it can try again with other words.

Not yet checked with a real key: see "What has and has not been tested" below.

### What a strong model does to Level 1 (5 December 2026)

Ken's first runs: Gemini Nano with the starter harness failed the hero check in 3 runs of 3, as meant.
Claude Sonnet 5.5 with the same starter harness passed in its one run. Both chose a purple fox. A strong
model makes the same "surprising" choice nearly every time, and with its last step on the page it sees
"the purple fox" in the words it just wrote, so the hero stays the same by habit, not by any harness.
The starter's failure then depends on chance. So version 0.4 rolls dice (below).

### Dice for the look (version 0.4)

- At the start of each book the kit rolls the hero's look: a color for the animal and one or two things
  it wears, each with a color ("a white fox wearing a green backpack"). In Level 2 both friends are
  rolled; in Level 3 the hat is too.
- The dice never make a fox red (`NOT_A_COAT`): a "red fox" is the everyday orange fox, so in a real
  Gemini book run (6 December 2026) every page was painted orange and the Looker said "orange, not red".
  Its clothes can still be red.
- The roll is a page part, "The dice", shown to the AI at its first step only and then never again. The
  look is now something to remember, not something to choose, so the notebook is what the level is about.
- The book shows the roll above the pages, so the student always knows what the pictures should show.
- The Inspector checks each picture against the roll ("hero as rolled", "friend as rolled", "hat rule").
  Books made before the dice are marked "before the dice" on the bench.
- A NOTE that repeats a line already in the notebook now changes nothing, and the AI is told so. Nano
  had written the same note up to 12 times and run out of steps.
- On Gemini Nano with the dice: the starter harness finished 3 books of 3 and failed "hero as rolled"
  in all 3, as meant. The notebook harness passed 1 of 3 before the repeated-note change and 1 of 4
  after it. Nano copies the dice into its notebook correctly, but then repeats that same NOTE 10 to 20
  times, even when told it changed nothing, and in 2 of the 4 runs the steps ran out. Once it wrote a
  scarf the dice never rolled into its own note. Telling Nano "nothing changed" is not enough; a loop
  that catches a repeated step, or a page that says what to do next after a note, may be. That is
  left open as a harness problem for students to meet.

### Each animal drawn one way (5 December 2026)

Ken's first Claude-drawn book on claude.ai, with the starter harness: picture 1 was told "a black fox
with orange glasses" and Claude drew something the Looker called a black cat; pictures 2 to 6 were
told "a red fox" (the AI had forgotten the dice, as the starter is meant to show) and each fox was
drawn a different way. The first is the kit's fault, the second the harness's. So the drawing AI's
instructions now give one fixed way to draw each of the Sketcher's 11 animals (a fox: pointed snout,
tall pointed ears, bushy tail with a white tip, white chest), about a third as tall as the picture,
and say these rules are about shape only: every color still comes from the description. The animals
should look like the same characters from page to page, while the hero check still depends on the
harness. Checked: the Inspector still reads "a black fox with a white chest…" as a black fox. Not yet
checked with a real drawing.

### Saving the book, with how it was made (version 0.5)

"💾 Save the book", under the book, saves one web page (`picture-book-<level>-<date>-<time>.html`):

- The book: the dice, then each picture with its words. It prints.
- How it was made, for people: the AI, the picture maker and the Looker; when the run started; how it
  ended; the steps, time and words read; the Inspector's checks with their reasons; the harness (what
  was on the page, the tools, the loop, the job); the AI's notebook; every step with what the AI
  wrote, what happened and how long it took, and, folded away, the whole page the AI read and its
  exact reply; every picture with what the maker was told, what it made up and what the Looker said;
  and the problems on the way (an AI that could not be reached, a stop, a harness changed mid-run).
- The same record as data, in the script `harness-kit-record`, for checking what went wrong. Each
  picture is in the file once, in the book. No key is ever in it; the browser's name is.

A saved poem also carries the Puppeteer's stage (December 2026): under the poem, the same canvas with
🔊 Read it aloud and 🎬 Play it, and "What the Puppeteer understood" folded away. The file holds a copy
of `drawStage` and `drawPuppet` (their own source, through `Function.toString`), the colors, the plan
`puppetPlan` made from the lines, and a small player (`savedStage`) that reads each line in the
browser's own voice, lights it up, and cues the stage, as the kit does. Claude's and Gemini's voices
are not in the file: it opens anywhere, with no key and no claude.ai. With no `speechSynthesis` the
Read button stays hidden. A poem with no words has no stage, and a picture book has no script but the
record. When the notebook was on the page but stayed empty, the file says so and why ("the AI never
used NOTE", or it had no NOTE tool).

A book can be saved at any point, even half made or after an error; the record then says so. The run
now keeps when it started, the harness it ran with, and a list of problems (`run.events`), which the
screen does not show yet. On claude.ai the save goes through the artifact's `downloads` capability,
which asks the viewer first; elsewhere it is an ordinary download.

### The claude.ai edition (version 0.4)

The same file, published as a private claude.ai artifact (not public: it opens only for people it is
shared with). When the page finds `window.claude`, the AI is
Claude on the viewer's own account through `claude.use("sample")`: no key, and the first call asks the
viewer to allow it. Settings then offers only Claude (quick, balanced or most capable tier for the
harness), and for pictures the Sketcher or Claude drawing in SVG, with Claude as the Looker (the
drawing turned into a PNG and sent as an image). Nano and other makers can't be reached from the
artifact frame. Every call is made with `cache: false`, so a rerun is a real new answer. Every call
uses a little of the viewer's Claude usage; a starter book is 12 to 20 calls.

### Explanations, guides, and the Gemini Canvas copy (6 December 2026)

- **Explanations on the screen.** Every part of the screen (57 places) explains itself in a sentence or
  two when pointed at, focused with the keyboard, or pressed and held on a touch screen. The words are
  all in `TIPS` in `hk-ui`, keyed by each element's `data-tip`. Some depend on the world ("book" or
  "poem") or the level. Settings can turn them off (`settings.tips`).
- **Guides.** `student-guide.html` (the one big idea, the screen, a first ten minutes, eleven experiments
  across both worlds, careful experimenting, saving, questions) and `teacher-guide.html` (what students
  learn, which AI to use and what it costs, a 50-minute lesson, discussion questions, honest
  expectations, evidence of learning, privacy). Linked from the in-app Guide. They are published with
  the claude.ai edition as files of their own.
- **Gemini Canvas test copy.** `node tools/build-canvas.mjs` writes `canvas/harness-kit-canvas.html`,
  one 621 KB file to paste into a Gemini Canvas (pieces in `tools/canvas-parts.js`; each patch must
  match exactly once). Its differences from `index.html`:
  - The AI is "Gemini, no key". Inside Canvas, a request to Google's API with an empty key is answered
    on the viewer's Google account. Model names are tried in turn and the first that answers is kept.
  - Gemini with no key can also draw the pictures and be the Looker.
  - Canvas's frame may not use Gemini Nano, so Settings offers "Open Harness Kit in its own tab". That
    tab may use Nano, and its no-key calls go through the frame that opened it.
  - The word list is packed inside (gzip and base64, with the CMU notice).
  - The guides are inside and open in a tab of their own.
  - A 🧪 Frame check, in Settings (not the header) and labeled "for fixing permission problems", writes a report to copy.

  - Gemini can also paint with no key (`paintCanvas`): the Gemini picture maker, when no Google key is
    set, asks Canvas instead, and the Looker is then Gemini with no key too. Settings says so.
  - **Keyless model names** (Ken, 6 December 2026): `CANVAS_KEYLESS` lists the names that worked with no
    key in the real Canvas (text and looking: gemini-3-flash-preview, gemini-2.5-flash-preview-09-2025;
    pictures: gemini-2.5-flash-image, gemini-2.5-flash-image-preview; voice: gemini-2.5-flash-preview-tts).
    A Gemini call whose model is one of these goes the no-key way even when a key is set (`keylessHere`),
    including Gemini as the AI and the SVG drawer. These are the Canvas copy's Gemini defaults for
    pictures, looking and voice; saved settings that hold the full edition's defaults are moved to them
    when the page loads. In Settings, `markKeyless` grays out every Google API key field when each Gemini
    model in use is keyless ("not needed for these models", with a note listing the keyless names); when
    one is not, the field is on and its note says which model needs it. It updates as a model name is
    typed. With no key, each no-key call tries the model named in Settings first, then the one that worked
    last, then the rest; the frame check asks one model at a time (`only`).
  - **No Gemma** (Ken: "yes, take it out", 6 December 2026). Gemini already runs the harness, draws and
    looks with no key here, and Gemma's 2.3 GB would be kept in storage only this one embedded copy can
    use. The build takes Gemma out of `KEYED`, the AI rows, "Which AI draws", "Who looks" and the
    teacher guide's model table; saved settings with Gemma (connection, `svgBy`, `lookBy`) become Gemini
    with no key when the page loads. Gemma's code is still in the file, unreachable.

  `node tools/test-canvas.mjs` (41 checks: with a stand-in for Canvas, directly and in a frame, and
  in the tab of its own) passes.

  **In a real Canvas (6 December 2026, Chrome 158, Ken's account):** the frame runs on
  `…scf.usercontent.goog` inside gemini.google.com.
  - With no key, only `gemini-3-flash-preview` (0.7 s) and `gemini-2.5-flash-preview-09-2025` answered
    (`gemini-2.5-flash` answered too, but Google now routes it to another model). Refused (403):
    `gemini-4-hydrogen`, `gemini-3.8-flash`, `gemini-3.6-flash`, `gemini-3.5-flash-lite`, `gemini-3.5-flash`.
    So the Canvas copy cannot use Gemini 4.
  - **Painting with no key works.** `gemini-2.5-flash-image` and `gemini-2.5-flash-image-preview` painted
    (about 500 KB a picture, 8 to 12 s); `gemini-nano-banana-2.1` and `gemini-3.1-flash-lite-image` were
    refused (403). "Test the picture maker" painted a frog jumping into a pond, and the Looker said "A
    green frog is jumping over a pond." A Level 1 book run with Gemini writing and painting: real
    pictures on every page, and the starter's failure showed as meant (the dice said a red fox with a
    purple backpack; the backpack was gone after page 1).
  - **Reading aloud with no key works too** (`speakCanvas`, generateContent with `responseModalities:
    ["AUDIO"]`): `gemini-2.5-flash-preview-tts` read; `gemini-3.8-flash-tts`, `-lite-tts`,
    `gemini-3.1-flash-tts-preview` and `gemini-2.5-pro-preview-tts` were refused (403). It is slow: "Try
    the voice" (two lines) took 30 to 90 seconds before it began to play.
  - Shown a red picture, Gemini answered "Red", so the Looker works. localStorage works, the word list
    unpacks, and 22 voices are listed.
  - The frame's language-model policy is off, and Nano is "unavailable" there. "Open Harness Kit in its
    own tab" said "Opened."; Nano in that tab is not checked yet.
  - Poem Level 1 starter, run twice: the first time every line had 8 syllables whatever the dice said.
    The second time lines 1 and 2 fit and line 3 did not. Steps took 1 to 6 seconds.
  - A long poem line pushed its syllable badge to a row of its own, and the line's number sat beside its
    last row. Both were fixed in `index.html` (the badge is placed at the right of the line; the line
    is aligned to the top) and checked in the real Canvas.

### The guide: a tour and an AI to ask (Ken, 6 December 2026)

Ken: "Let's add an AI guide to the harness kit. It can both provide a tour and answer questions." His choices:
written tour stops with the AI answering questions; show the guide's own harness; the guide uses the harness AI.

- **🧭 Tour and questions** (header) opens a panel that does not block the screen (`#guide`, bottom right;
  on a phone, the full width at the bottom, moving to the top while a question is typed or when the part
  it lights up is low on the screen). The 📖 Guide dialog links to the tour too.
- **The tour** (`HK.tourStops(world)`): 16 stops written by people, the same every time, needing no AI. Each
  stop but the first and last lights up one part of the screen (`#spot`: a ring, the rest dimmed, following
  the part as the page scrolls or redraws). On a wide screen the panel moves to the other side when it
  covers the part. A click anywhere outside the panel, or Escape, puts the light out.
- **The tour can read itself aloud** (8 Dec 2026): a **🔊 Read the tour aloud** tick in the panel
  (`settings.voice.tour`, kept) reads each stop as it is reached, title then text (`HK.tourSpeech`, no
  Markdown marks or emoji), with the voice that reads the book (`voiceBy()`: the browser's, Claude's on
  claude.ai, or Gemini's, keyless in the Canvas copy). Next, Back, End and closing the panel stop it, and
  so does reading a book or poem aloud. With no voice here the tick is not shown.
- **Questions** go to the harness's own AI (`HK.makeModel(settings, keys)`), so Nano, Gemma, a keyed model,
  Claude on claude.ai and Gemini with no key in the Canvas copy all work with no new setting. With no AI
  connected the guide says so (the tour still works). With Nano or Gemma it does not ask while a run is
  going: they share the AI on the computer. Three suggested questions, world-dependent, with "Why did my
  run fail?" first after a failed run. Answers are rendered from a little safe Markdown (`guideMarkdown`).
- **Its harness, shown** (glass box). `HK.guidePage(state, talk, question)` writes the page in parts, like
  the kit's pages: WHO YOU ARE (`GUIDE_WHO`: answer briefly; say only what the facts and the screen
  support; on "how do I pass", one hint or a question first), WHAT YOU KNOW (`guideFacts(world)`, about
  1,150 words: the levels and tools come from `LEVELS` and `TOOLS`), WHAT IS ON THE SCREEN NOW
  (`guideScreen`: the level, the AI, the harness in words, the run with its dice, last four steps, the
  book or poem, the kit's after-run notes, and the Inspector's checks), YOUR TOOL (POINT and the 25 parts
  in `GUIDE_PARTS`), THE TALK SO FAR (last three questions), THE STUDENT ASKS, HOW TO ANSWER. About 1,650
  words in all. Under each answer: 👉 Show me again, What the guide read (the parts, colored), Its exact
  reply. "How the guide works" explains its AI, page, tool and loop, with two things to wonder about.
- **POINT**: `parseGuideReply` takes out a line `POINT <part>` (also bold, with a colon, or at the end of
  the last sentence, which is how Gemma writes it), maps a part's id, its name or a tool's word (DRAW →
  the tools), and the screen lights the part up (`PART_FIND` in `hk-ui`, one finder per part).
- Tests: 29 in `tests/run.mjs` (the page's parts, the screen after a run, three questions kept, poem vs
  book, POINT parsing, Markdown, the tour); `tools/test-canvas.mjs` checks the guide answers with Gemini,
  no key, and points. Through the screen (scratchpad guide-ui.mjs, scripted model): every tour stop lit
  and on screen, wide and phone-sized (on a phone the page and the book are taller than the screen, so
  only their tops show).
- **With real models, through the screen** (scratchpad guide-real.mjs, One hero, 6 December 2026): five
  questions before a run and two after the starter harness ran. Gemma 4 E2B: 40–47 s for the first answer
  (starting the engine), then about 2 s; Gemini Nano: 21 s, then 4–7 s. Both stayed with the facts on
  what a harness, the notebook, the Sketcher and the Inspector are, and gave a hint, not a harness, for
  "How do I pass this level?". At first both answered "Why did my run fail?" by repeating the Inspector.
  `GUIDE_WHO` now asks for the cause in the harness, and `guideScreen` adds the kit's after-run notes and
  where the dice were. Nano then said the dice were on the page at step 1 only, the notebook was off, and
  to put the Note tool on. Gemma still mostly repeated the Inspector. Gemma first wrote POINT at the end
  of its last sentence and Nano named parts the list lacks ("harness", "Sketcher"); both are now read.
- **After-run notes about the notebook** (Ken: "still empty notebook", when his job asked the AI to add the
  words to the notebook): `runNotes` now says when the job mentions the notebook but the Note tool is not
  on the bench, and when the Note tool is on and the AI never used NOTE.

### The last run's lessons (`h.parts.lessons`, Ken: "Is there a way to add the inspector findings to the notebook?", 6 December 2026)

During a run the Inspector stays out of reach (it is the exam; LOOK, LISTEN and the DONE check give the
AI feedback within a run). Between runs its findings can be carried forward: a memory across runs.

- Under the notebook in the page: **Start it with the last run's lessons** (`h.parts.lessons`, off in the
  starter harness), "the kit copies these", with how many lines are kept for this level.
- When a run of a level ends and is inspected (after the Looker, if there is one; in `go`, `lookAgain`
  and each run of the bench), `keepLessons` stores `HK.lessonNotes(book, level)` in `app.lessons[level]`
  (saved). `lessonNotes`: one line for each failed check (at most 3), "Last run's Inspector (that run had
  other dice): <check>: NOT passed. <what the Inspector said>", cut to 300 characters; or one line saying
  every check passed.
- `newRun(level, { lessons })` starts the notebook with them (`run.lessons` counts them, at most 4). They
  are on the AI's page only when the notebook is; the page part is then "written by the kit (the last
  run's lessons) and the AI". The book column marks them 🧐. They count toward the notebook's 12 lines.
- Switching it on before a run has started refills the current run's notebook. With it on, the bench's
  three runs learn from each other: a bench row is then not three independent runs (a question for
  class). The harness summary says "last run's lessons", so a bench row with them is its own row.
- `runNotes` counts only the AI's own notes, and says when the run started with lessons but the notebook
  was off. The stand-ins read past the lessons. The guide's facts and screen part mention them.
- Tests: 11 in `tests/run.mjs`; through the screen (scratchpad lessons-ui.mjs): the second run's notebook
  and its step-1 page start with the first run's findings.
- With Gemini Nano (notebook, Note tool and lessons on, the job unchanged): the second run read the first
  run's findings on its page but still never wrote a NOTE of its own, and the hero still changed. Lessons
  alone do not help; what the job tells the AI to do with them is the student's part.
- **Jobs that use them** (Ken: "Yes, try it"; scratchpad lessons-exp.mjs, Gemini Nano, One hero; notebook,
  Note tool, every tool and DONE check on; runs in a row, so each starts with the one before's lessons).
  Job A adds "Your notebook may start with what the Inspector found at the end of the last run. Read it,
  and do better this time." Job B says what to take from them: that run's colors are not this fox's; the
  lesson is that the fox changed; so NOTE this fox from THE DICE at the first step and use the note's
  words in every DRAW.
  - A, lessons off: hero right in 1 of 3 (the one pass took 2 steps: everything in one reply). Nano used
    NOTE as a story diary ("The wind is strong today").
  - A, lessons on: 0 of 3. Nano took the old dice for this run's: "The fox is wearing a purple scarf, as
    the Inspector indicated" (run 1's scarf), and in run 3 it noted run 2's "blue fox wearing a green
    cape". The lesson said "The dice said: …"; it now says "That run's dice said: …".
  - B, lessons on: 1 of 3. Run 2, which began with run 1's failure, noted "The fox is orange and wearing
    a brown backpack" and passed. Run 1 noted the right fox, then kept writing notes in other colors. Run
    3 began with "every check passed" and invented details it said were the dice's (a curly tail,
    glasses, a purple bow).
  - A, lessons on, again with "That run's dice said" (6 runs in a row): 2 of 6, and no old dice copied.
    The two passes (runs 2 and 4) each began with a lesson that the last run failed, and their notes said
    so ("The Inspector noted the fox looking a certain way, so I need to make sure…"; "The black fox is
    wearing a white hat, just like the dice said"). After a failed run: 2 of 3. After "every check passed":
    0 of 2, and those runs' notes are all story, no fox. The first run, with no lessons: failed.
  - So: a memory from another run can make a small model worse, by being taken as this run's facts; the
    kit's own words in it must be exact, and the job has to say what kind of thing the lesson is. A lesson
    that all went well taught nothing here. Small samples; Nano is noisy.

## Second microworld: Poem (version 0.6)

The AI writes a poem one line at a time (`WRITE <line number>: <the words>`), in a form the dice roll
for every poem. The kit's **Listener** hears a line the way a reader would say it. The AI cannot: it
reads words in pieces that are not syllables, so even strong models miscount. That gap is the lesson.

- **Level 1, Counted lines**: 6 lines about the sea at night, each with the number of syllables the dice
  say (4 to 9 a line).
- **Level 2, Rhymes**: 6 lines about a robot who learns to dance, with counts and a rhyme scheme from the
  dice (AABBCC, ABABCC, AABCCB or ABBACC).
- **Level 3, The beat**: 4 lines about snow on a city, in iambs (da-DUM) or trochees (DUM-da), 3 or 4 feet
  a line, rhyming AABB, ABAB or ABBA. A trochee line may drop its last "da", as poets do.

The dice are on the page at the first step only, as in Picture Book, so a starter harness forgets the
form after one step. The Inspector checks every line has words, the counts (levels 1 and 2), the beat
(level 3) and the rhymes (levels 2 and 3), with the Listener's ears.

**The Listener** uses the sounds of 53,848 words from the CMU Pronouncing Dictionary (BSD-style license,
notice kept in `vendor/cmudict/LICENSE` and at the top of `listener-words.js`), chosen with the ENABLE
word list (public domain) so no names are in it. `tools/build-words.mjs` builds `listener-words.js`
(766 KB: per word, the stress of each syllable and its rhyme, front-coded). A word it does not know is
guessed from its spelling and marked as guessed. A word with two ways to say it ("every") allows both,
so a line can be "9 (or 8)". A word rhymes with another when their sounds match from the last stressed
vowel to the end; the same word is not a rhyme. Beat: one-syllable words may go either way.

**The Listen tool** (`LISTEN <line number>`, or `LISTEN` for the whole poem) is off in the starter. It
reports what the Listener hears: the syllables, the beat as da/DUM, the last word and what it rhymes with
in the poem. It never compares with the dice: whether a line fits is for the AI (and the harness) to
work out. On screen each line shows its count and heard rhyme letter, green when the count fits the
dice; clicking a line shows how each word was heard.

With the tests' stand-in, the starter harness gets the form right in 0 of 3 bench runs; the harness with
the notebook, Note, Listen, "stops only on DONE", the done check, 30 steps and "If your notebook is
empty, first note what the dice say" gets it right in 3 of 3.

**On real Gemini Nano** (7 runs of Level 1, 5 December 2026), the form was never met. Nano writes
7-syllable lines (trochaic tetrameter, "Dark waves whisper secrets low") whatever the dice say: the
starter's lines were 7 to 9 syllables in 2 runs of 2. With the notebook, Note and Listen on, Nano wrote
line 1 first and noted the dice only at step 2 or later, when they were no longer on its page, so it
noted numbers it made up ("The dice say 9, 5, 7, 6, 8, 4" when they said 5, 4, 8, 4, 6, 7). A stronger
job line ("your next step must be a NOTE that copies…") did not change that in 3 runs of 3. It used
Listen and rewrote lines, but the rewrites stayed near 7 syllables until the 30 steps ran out. So on
Nano, Level 1 is harder than Picture Book Level 1, and it is not yet known whether any harness passes it.

**A search for a harness that passes** (16 more runs, 6 December 2026, with only what a student can
set: switches, tools, loop and job lines) found none. The best runs had 2 of 6 lines right. What was
tried: the "what is missing first" line off (Nano then noted the dice first in 1 run of 2, but lost its
place and rewrote lines 1 and 2 over and over); the poem's words and the last 3 steps shown, with "LISTEN
after you write and write again if the count is wrong"; "use only one-syllable words" (it wrote one- to
three-word lines); every word split into syllables with hyphens, "whis-per" (worse: no notes at all);
a short job built round write, listen, write again, with 60 steps, with the pointer on and off; and
"your lines come out one syllable too long, so aim for one fewer". Nano noted the dice correctly in only
2 of 16 runs (most notes were made up, often "5, 7, 5, 7, 5, 7"), and used Listen 0 to 4 times a run,
however the job asked. Asked directly, outside the kit, for a line of N syllables (N from 4 to 9, 24
tries), it hit N 6 times and was nearly always one syllable over; told a line's count and asked to fix
it, it hit 4 times in 19. Even with each line's target and heard count written on every page (a
stand-in for a kit option that does not exist), 3 runs got 1 or 2 lines of 6 right: Nano often wrote a
line again with the same words. So Nano cannot revise a line to a count, and Poem Level 1 is out of its
reach with any harness this kit allows. It stays a fair challenge for stronger models.

The hyphen trick also showed a gap in the Listener: a word it does not know is guessed from its
spelling, so "wa-ves" is heard as 2 syllables. A model could pad its counts that way.

### Reading aloud

What makes a poem sound good read aloud is mostly time: each line read on its own, a little slowly,
with a pause after it so the line end and the rhyme land. So the kit never hands a voice the poem as one
paragraph. Three voices, chosen in Settings:

- **The browser's voice** (free): one utterance per line, rate 0.85, 600 ms between lines (a book: a page
  at a time, 900 ms). The kit picks the best English voice it finds (Edge's "Natural" voices are much
  the best); a grown-up can choose another.
- **Claude's voice** on claude.ai, through the artifact's `tts` capability (Chrome and Edge on a computer),
  the lines sent as separate lines at rate 0.9, with the voice chosen in Claude or one of its four.
- **Gemini's voice** with a Google key (`gemini-3.8-flash-tts`, Interactions API): one call for the whole
  poem with a style direction ("a poet reading a short poem aloud to children…") and a `<short pause>`
  after each line. Each reading is kept until the page closes. Not yet tried with a real key.

The line being read is highlighted. OpenAI's voices are left out: its directable voice model is to be
retired on 6 January 2027.

### The Puppeteer's stage (6 December 2026)

Ken, seeing a generated poem about a robot learning to dance: "accompany it with some procedural
animation". Built in, like the Sketcher, never an AI. Under the poem (once it has a line): a 640×260 canvas,
a caption with the line and its beats (the one being danced in bold), "🎬 Play it" / "⏹ Stop", and "What the
Puppeteer understood".
- `HK.puppetPlan(lines)` (hk-model, tested): who = the most-named of robot / cat / fox / bird / fish (word
  lists `PUPPET_WHO`, e.g. metal, gears, whir → robot), else a stick-figure dancer; a color word colors it;
  where = one sky (night / sun / rain), one ground (sea / snow) and a stage light for dance or music words
  (not in the sun; a fish always gets the sea); each line up to two moves from its words (`PUPPET_MOVES`:
  sway, step, jump, spin, fly, fall, shake, rest, glow, blur; none → bob), slow or fast from words like
  "softly" or "blur"; and its beats, one per syllable from the Listener (stress digit 1 = strong; a
  one-syllable word is strong unless a small word like "the" or "his"). Words of up to 3 letters match
  only exactly ("is" is not "I"). Each choice keeps the word that made it, for the glass box.
- Drawing (hk-model `drawStage`, `drawPuppet`, so a saved poem can carry them): every move is a function of time, the line's progress and
  the current syllable, with a bounce on each syllable that is biggest on strong ones. The robot's chest
  gear turns, fast with whir arcs when it spins; blur draws fading copies where it just was; the spotlight
  brightens on strong beats; the fish swims to and fro, facing its way.
- Timing: Play it keeps its own time (0.36 s a syllable, 0.7 s between lines). Read it aloud plays along:
  the browser's and Claude's voices cue each line (`markLine` → `puppetCue`); Gemini's one sound is
  shared out over the lines by syllables. When the voice stops, the stage goes still.
- Ken's poem: a robot under a stage light (from "beat"): sways, shakes ("clunky"), steps ("move",
  "beat"), spins ("whir"), blurs fast ("blur"), da DUM ×3 every line. 14 tests.

## What the first runs on Gemini Nano taught (4 December 2026)

About 40 real runs in headless Chrome, at 1 to 3 seconds a step. Each finding changed the kit.

- Nano copies example lines. A tool list that said `WRITE 3: the words for page 3` got back exactly that.
  The tool list now gives each tool's shape (`WRITE <page number>: <the words…>`) and an example from
  another book.
- Nano follows what it read last. With the job at the top of the page it wrote a note first in 0 of 6
  tries; with the job near the end, in 6 of 6. So the job comes after the kit's reports.
- Nano loses its place. One line naming the first thing still missing, read just before the final
  instruction, took it from wandering among pages to finished books in 13 to 16 steps. That line is a
  page part with its own switch, so a student can turn it off and watch the wandering come back.
- Nano rarely says DONE. The loop can stop the run itself when nothing is missing (on in the starter).
- "Your first step must be a note" is read again at every step, so Nano wrote four notes. "If your
  notebook is empty…" works. That is a harness lesson worth leaving for students to find.
- With the shipped page, in the last round of runs: the starter harness finished the book in exactly 12
  steps in 3 runs of 3, and the hero changed every time (the one clear failure it is meant to show). A
  notebook harness finished in 13 to 14 steps in 3 runs of 3 and passed the hero check in 1 of them; in
  the other two Nano left the scarf out of 2 or 3 descriptions. A harness with the hero's look written
  into the job passed 1 run of 2 (2 of 3 the round before); the failed run went round and round between
  two steps until the steps ran out. So on Nano, Level 1 is hard but can be done, and there is room for a
  student to do better than these two harnesses. Levels 2 and 3 have not been run on a real model, and no
  run with a keyed model (Claude, Gemini, OpenAI) has been made yet.

## What has and has not been tested (5 December 2026)

- 328 tests of the model layer pass (`node tests/run.mjs`), including the Listener, the poem levels, the
  stand-in's poem runs, the saved poem and the Gemini voice request. They cover painting, drawing and looking
  with stand-ins for the network, including the exact requests sent to Anthropic, Google and OpenAI,
  the dice and their checks, and the claude.ai calls with a stand-in for `sample`.
- The claude.ai edition was run in headless Chrome with a stand-in `window.claude`: Claude-only
  settings, the connection test, and a run with Claude drawing six pictures and looking at each. The
  published artifact opens on claude.ai and finds Claude; no real call has been made there yet.
- The screens for real pictures were checked in a browser with stand-ins (`?pictures=scripted`), and the
  drawing AI with a stand-in for the network in the page: six drawings shown, each turned into a PNG for
  the Looker, and the Inspector reading what the Looker said.
- With a key, no real picture has been painted and no real Looker asked (in the Canvas copy both work
  with no key: see above). The keyed requests follow
  the makers' own guides as read on 5 December 2026. Google's guide now uses its Interactions API, whose
  answers the guide shows only through its own libraries, so the kit asks that way first, looks for the
  picture anywhere in the answer, and falls back to the older generateContent.
- Open questions for the first real runs: how often two looks at the same hero name its color
  differently; whether a real picture maker left to itself draws the same plain fox every time (which
  would pass the hero check without any harness); and what a book costs.

## What a Looker says, and what the Inspector makes of it (6 December 2026)

From a saved book with Claude drawing and Claude Haiku looking: the Looker called drawn boots "green
shoes", said "a yellow animal" for the bear (so the bear's hat was given to the rabbit), and on pages where
the boat hid most of the boots said the rabbit "wears nothing". Now:
- "shoes" (and wellies, sneakers…) count as boots; "animal", "creature" and "character" in a Looker's
  words are an animal it did not name, so what it wears goes to no one else.
- The Looker is asked to name each animal's kind every time, and what it wears even when partly hidden.
- For a picture the Looker described, the Inspector says so: "Picture 4, as the Looker described it: no
  boots on the rabbit", not "the rabbit has no boots".
Re-judged, that book went from 8 complaints to 4, all of them the Looker's own words.

## The AI built into the browser

The same browser API (`LanguageModel`) runs Google's Gemini Nano in Chrome and Microsoft's Aion Instruct
(2.3B) in Edge. The kit names the one in the browser it is in (`builtIn()`), and in Edge shows how to turn
it on: Edge 158 or later, `edge://flags` → "Prompt API" → Enabled, restart; Windows 10/11 or macOS 13.3+,
about 20 GB free, 3 GB of graphics memory, device performance class Medium or more at
`edge://on-device-internals` (Microsoft's Prompt API page, updated 23 November 2026). The setting is still
called "nano" inside, so saved settings keep working.

Aion Instruct tried, 6 December 2026: headless Edge 158 with a copy of the model (`HK_BROWSER=edge node
tools/nano.mjs <out> <plan>`). Settings reads "Aion Instruct built into Edge … (Ready.)". Calls take 1 to 5 s.
- It is greedy: the same prompt gives the same words every time, and `temperature`/`topK` in `create()` change
  nothing (three calls, one sentence). With stateless steps, the same page gets the same reply.
- Picture book: none of the 7 runs under the kit's own rule drew a single picture (plans first, aion). It writes page 1, then writes page 1
  again every step until the steps run out. Most replies are two tool lines, WRITE 1 then DRAW 1 (19 or 20 of
  20 in each run once the book shows its words); the kit uses the first, so the DRAW is thrown away. Words +
  last 3 steps, a job line "after you WRITE a page, DRAW that same page", and moving the "first thing missing"
  line to the end did not change it. Using the last tool line instead (plan aionlast, a stand-in, not a kit
  option) is worse: its last line is DONE, so the run ends after two steps. The starter's 2-line replies are
  WRITE 1 then the tool list's example and DONE, copied back.
- Poem, count level: the starter wrote all six lines in 6 steps with the counts wrong; notebook + listen
  rewrote lines 1 and 6 in a cycle until 30 steps. Runs with different dice gave the same lines.
- Gemini Nano on the same starter book finished 3 of 3.

### Every tool in a reply (`h.loop.everyTool`, off by default)

Made for Aion (Ken, 6 December 2026). A switch in The loop: "Use every tool in the AI's reply, one after
another. (Off: only the first tool is used.)", with a tooltip that explains it.
- On: the tool list says "At each step you may use one tool or several, one on each line. They are done in
  order." and How to answer asks for "one line for each tool you use". The Tools card hint and the How to
  answer part follow the switch.
- `parseActions` finds every tool line (`findTools`, shared with `parseAction`), each checked on its own
  (`checkAction`), at most `MAX_TOOLS` = 12; a 12th tool's result says how many more were thrown away.
- `step` runs them in order and stops after one that ends the run (DONE without the done check). A refused
  DONE (done check on) does not stop the rest. It is still one step: one call, one page, words counted once.
  The step keeps `action` (the first) and `result` (all results joined) and adds `actions: [{action, result}]`.
  The next page's "Its own last steps" lists each tool; the step log shows "🧰 Used N tools from one reply"
  with each tool under it; the saved record lists each; the summary says "every tool in a reply"; the
  record's loop row says which rule was used.
- Off: the kit works exactly as before (the 334 earlier tests pass unchanged; 17 new tests).

Aion with the switch (plans aionevery, aionevery2):
- every tool, no done check: it writes and draws a page in one reply, then adds DONE, so the run ends after
  1 to 3 steps (starter, notebook) or 1 line (poem).
- every tool + done check: the book finished in 4 runs of 4, six steps each, 8 to 18 s; hero as rolled in 3
  of 4 (starter 1 of 2, notebook 2 of 2). Its words are often the same sentence on several pages. The poem
  finished with all six lines, counts wrong (in one step in the starter, six with notebook + listen).
- Poem Level 1 with every tool (plans aionpoem, aionpoemfb; 12 runs, 72 lines): every run wrote all six
  lines and none had the right counts; about 12 of 72 lines matched, near chance, since its lines are 6 to
  10 syllables whatever the dice say. It ignores the dice: the same lines for different dice, and in the
  one-syllable-words harness "The sea breathes in the dark." on all six lines. Each reply is WRITE, NOTE,
  LISTEN, DONE together, so it commits before it hears the count; the count is on the next page (last 3
  steps) and it moves on to the next line anyway. It never rewrote a line. Its notes copy its own line or
  the tool list's example ("The pond is behind the school"), never the dice; the hyphen harness made it
  start lines with "- ". Even the stand-in with each line's target and heard count on every page changed
  nothing. Every tool is no help here: the poem needs a model that reads a number and acts on it.
- Through the screen in headless Edge (both switches on, Run): done in 6 steps, every step "Used 3 tools from
  one reply", the done check refusing each early DONE.

## Gemma 4, run by the page (connection "gemma")

Two sizes since 31 December 2026: E2B (below) and E4B (see "The bigger size", after the drawer).

Added 6 December 2026 (Ken: "try it here"). Google's open model (Apache 2.0), run in the page with LiteRT-LM's
web library (`@litert-lm/core`, pinned to 0.20.1, imported from jsDelivr; "early preview") on WebGPU.
- File: `gemma-4-E2B-it-gpu.litertlm` from Hugging Face's `litert-community/gemma-4-E2B-it-litert-lm`
  (2,340,870,772 bytes, CORS open), the file its model card names for the web, on the `GPU_ARTISAN` backend.
  The repo's `-web.litertlm` (1.9 GB, `GPU` backend) also runs, but has no vision encoder ("Vision options
  should not be null") and puts more tools in a reply.
- 0.20.1 has a model-cache interface but `Engine.create` does not use it, so the kit keeps the file itself:
  `gemmaPrepare` streams it into Cache Storage ("harness-kit-gemma", keyed by its URL) with progress, and
  asks for persistent storage. With no Cache Storage (a page opened as a file) it keeps a Blob for the visit.
  `loadGemma` makes one engine (from the cached Blob, `maxNumTokens` 8192) and keeps it; `callGemma` makes a
  new conversation per step, so the model sees only the page, and cancels it on Stop.
- Settings: a "Gemma 4 E2B" row with "(Downloaded.)", "(Not downloaded yet: press Test the connection.)" or
  "(Not in this browser: it needs WebGPU.)". Test the connection shows "Downloading Gemma 4 E2B: N% of 2.3 GB",
  then "Starting … on the graphics card (about 20 seconds)…".
- Not in the claude.ai edition (no fetch there), nor in the Gemini Canvas copy (taken out: see that section).
- Tests: 5 in `tests/run.mjs` (label, file, no WebGPU → "none" and a config error). The bench:
  `HK_MODEL=gemma node tools/nano.mjs <out> <plan>` serves the file from `%LOCALAPPDATA%\hk-models` on port
  8479 and points `HK.GEMMA.url` at it, so the kit's own download, cache and engine code runs.

Tried 6 December 2026, headless Chrome and Edge on Ken's NVIDIA (Ampere) desktop, no flags:
- Start: 30 to 36 s the first time in a fresh profile (copy into the cache, then the engine), about 17 s from
  the cache. A step is 0.2 to 1 s. Edge gives the same replies as Chrome, a little slower.
- Greedy by default: the same prompt gives the same words. `samplerParams` (temperature, seed) does change
  them, but the kit does not set it.
- Vision: the engine is made with `visionBackend: GPU` and `maxNumImages: 1` (start about 2 s longer);
  `callGemma(text, signal, picture)` sends a PNG/JPEG data URL as an image part.

### Gemma as the Looker (`pictures.lookBy = "gemma"`, Ken: "Yes, try it", 6 December 2026)

With a real picture maker, Settings has "Who looks": the maker's own looking model (as before) or "Gemma 4 E2B:
free, on this computer" (the Looking model field then goes away). `pictureSetup` returns `looker: "Gemma 4
E2B", lookBy: "gemma"`; `makeLooker` sends LOOK_QUESTION and the picture to `callGemma`; nothing goes to the
maker. "Test the picture maker" downloads Gemma first, with progress. Tooltip `lookby` gives the numbers below.
Measured (scratchpad gemma-look.mjs, through `HK.makeLooker`, about 1.2 s a look):
- 32 pictures Claude drew in Ken's saved books (Downloads, 5 books; two are the same friends book), against
  what Claude's Looker (Haiku 5.5 or claude.ai tiers) said: same animal kind 42 of 42, same color 40 of 42,
  same thing worn 24 of 29, same color for it 15 of 29. Most of the color misses are one dark hat, gray to
  Claude and black to Gemma; it says "green feet" where Claude says "green shoes".
- 12 Sketcher drawings, where the truth is known: kind 8 of 16, color 8 of 16, worn things 2 of 16. The
  Sketcher draws every animal on one body, so its animals are hard to tell apart; a cat and a mouse came back
  as foxes, the dragon as a bat.
- Through the screen (scratchpad gemma-looker-ui.mjs, Gemma as AI and Looker, a stand-in painter): the
  Inspector judged each picture "as the Looker described it".
- The book bench with eyes on: unchanged in kind (every tool + done check finished 4 of 4 in 6 steps).
- Picture book (plans first, aionevery2, same results with both files): the starter and notebook harnesses
  ran out of steps in 4 runs of 4; it writes and draws in one reply, and goes back to page 1 with a new hero.
  Every tool + done check: done in 4 of 4, six steps, 8 to 12 s; hero as rolled with the notebook 2 of 2,
  without it 0 of 2.
- Poem Level 1 (plans aionpoem, aionpoemfb; 12 runs): all six lines every time, the counts right in none;
  lines are 4 to 10 syllables whatever the dice say, and it repeats lines ("Dark waves crash on the shore").

### Gemma as the drawer (`pictures.svgBy = "gemma"`, Ken: "Then try Gemma as the SVG drawer", 6 December 2026)

"An AI that draws" → "Which AI draws" offers "Gemma 4 E2B: free, on this computer". `pictureSetup` then
returns `provider: "gemma", model: "Gemma 4 E2B", lookBy: "gemma"`: Gemma draws and is its own Looker, and the
Settings show no model, key or "Who looks" fields, only a hint. With Gemma as the harness AI, "An AI that
draws" defaults to Gemma (it used to fall back to Claude). `TEXT_CALLS.gemma` calls `callGemma` with the
kit's DRAW_ASK, unchanged. Measured (scratchpad gemma-draw.mjs, six descriptions): every answer was a whole
SVG, 0.9 to 2 KB, in 9 to 19 s (55 s for the first, which starts the engine). The frog, the bear and rabbit,
and the mouse read as themselves; the fox is a red triangle under a tree, the cat and the dragon are shapes.
Its MADE UP line claims colors the description gave ("I chose the mouse to be gray").
Through the screen, One hero, Gemma as AI, drawer and Looker (scratchpad gemma-draw-book.mjs): the starter
harness drew 2 pictures and ran out of its 20 steps, as Gemma always does there; notebook + every tool +
DONE check made all six pages and pictures in 6 steps (about 2.5 minutes), and the Inspector failed the
hero: the Looker saw no fox in 5 of the 6 drawings (a bear in one), and a brown fox in the other. The words
and the harness were fine; the drawing is the weak part, which the Looker reports honestly.

### The bigger size, Gemma 4 E4B (`settings.gemma = "E4B"`, Ken: "Try E4B", 31 December 2026)

E4B was put off, not decided against, when E2B was added. `GEMMAS` holds both sizes (id, name, bytes, address);
`GEMMA` keeps what they share (library, cache name, 8192 tokens). `gemmaOf(settings)` gives the size in use, E2B
unless E4B is chosen. One setting covers every job (the AI, the drawer, the Looker), so only one is on the
graphics card: `loadGemma` lets the other size finish its calls, deletes its engine, then starts the new one.
Settings shows "Which Gemma" (`gemmaPick`) only when Gemma has a job. Both files can be in the browser's cache.
- File: `gemma-4-E4B-it-gpu.litertlm` from `litert-community/gemma-4-E4B-it-litert-lm` (3,357,796,980 bytes, not
  gated, Apache 2.0), same library, same backends, with vision.
- The bench: `GEMMA_FILE=gemma-4-E4B-it-gpu.litertlm HK_MODEL=gemma node tools/nano.mjs <out> <plan>`. New for this:
  `HK_SEED` (the same rolls for every harness and model), `HK_RUNS`, `HK_ONLY` and `HK_KEEP`.

Tried 31 December 2026, headless Chrome on Ken's RTX A4000 (16 GB), which runs hot (87 to 95 °C) and may have been
slowed by it. Few runs, so small differences mean little:

| | E2B | E4B |
|---|---|---|
| Added to the card's memory | about 1.8 GB | about 3.5 GB |
| Start in a fresh profile / from the cache | 36 to 44 s / not timed | 43 s / 10 to 12 s |
| A look (12 Sketcher drawings) | about 1 s | about 1.7 s |
| Kind right, of 16 animals | 14 | 15 |
| Worn thing right, of those seen | 7 of 12 | 8 of 13 |
| Every tool + done check, no notebook: finished / hero right | 4 of 4 / 0 | 4 of 4 / 0 |
| The same with the notebook: finished / hero right | 4 of 4 / 4 | 4 of 4 / 3 |
| A book with the notebook | 9 to 11 s | 18 to 20 s |
| Starter harness, one tool a step | runs out (6 December) | finished 2 of 2 in 12 steps, hero wrong |

- The E4B hero that failed: step 2 wrote a second NOTE ("The fox is orange and wears a red scarf") over a right one,
  and the rest of the book followed it. In an earlier run with other dice it gave the fox a backpack on page 5.
- Notebook with one tool a step: finished 2 of 2, hero wrong in both, because it never wrote the NOTE the job asks for.
- Poem Level 1 (6 runs, plans P1, P2, P5): no poem right. It does rewrite lines after listening, but twice ran out of
  its 30 steps. With the counts on every page (a stand-in, not a kit option; 2 runs) 3 and 5 lines of 6 were right.
- Drawing (six descriptions): every answer was a whole SVG, in 13 to 37 s with the look. No animal reads as itself.
  E2B drew five of the same six; the other would not open as a picture.
- Switching in one visit: E4B asked for while E2B was answering waited for it, then answered in 11.5 s; the card's
  memory went 4.2, 5.9, then 4.5 GB after going back to E2B.
- Not tried: Edge, a card with less memory, the real 3.4 GB download inside the page (the bench serves the file from
  this computer), and E4B looking at real painted pictures.

E2B stays the one chosen at first: smaller, quicker, and at least as faithful to its notes.

Mended the same day, after Ken's first try on the live page: a run with a size that was not downloaded yet fetched all
of it while the screen said only "the AI is reading its page…". Now the waiting line (`gemmaWait`, in a run and in the
guide) says "Gemma 4 E4B is being downloaded, which happens only once: 23% of 3.4 GB", then "is starting on the
graphics card" (`gemmaSay`, `gemmaDoing`, `gemmaWatch`). Stop ends the wait and gives up the download; two askers
share one download. The Settings row is just "Gemma 4", names both sizes' downloads and says which are here;
"Which Gemma" appears when it is chosen.

And after Ken ran E2B believing it was E4B: Run, Step and the bench ask first when the chosen size is not downloaded
(`gemmaMissing`): use the other size if that one is here, download this one, or not now. The test's answer names the
model ("Gemma 4 E4B answered: READY"), and so does a run's waiting line ("Gemma 4 E4B is reading its page…").

One download for the whole site (1 January 2027, Ken: "Yes, share it"): `gemmaFind` asks `caches.match`, which looks in
every store the site has, so a file that Agent Kit, ToonTalk 3D or Ant Colony Lab downloaded will do. New downloads
still go into `harness-kit-gemma`, where the others find them. Checked in Chrome with the real files: after one
download in Ant Colony Lab, nothing more was fetched. ToonTalk 3D's "Delete the download" deletes it for all of them.

## Version 0.7: seeing what changed, fair comparisons, and harnesses as files (14 December 2026)

From a review by GPT 6.3 Astra (Ken: "Go ahead with your 0.7 plan"). The review's strongest point: the kit's
best idea is that the AI's information is visible and can be changed, so build on that before adding worlds
or models. Its "rewind and branch" was left out (Ken: it "just adds complexity when I'm not sure how often
it would be used"), and so was a prediction mode (it can be an activity with the Step button).

### Five mended bugs

- **A reply that writes a page and then cannot get its picture** (every tool in a reply, real pictures): the
  words stayed on the page but the step, its call and its words read were not counted. Now, when a tool
  fails after an earlier tool of the same reply was done, `step` keeps the step: its actions list what was
  done, then the failed tool with `failed: true` and "Not done. The picture maker could not make the
  picture: …" (and "The tools after it in this reply were not used."). The run still stops with the error,
  and "Carry on" asks the AI again at a new step, where it reads what happened. A failure with nothing done
  before it is still not a step.
- **A tool switched off while the AI was answering**: the page offered the tool, then the reply was read
  without it. `step` now copies the harness when the step starts and uses the copy for the page, the reply
  and the loop. A change made during the answer counts from the next step (and is recorded as before).
- **Lessons in the notebook with no Note tool**: the after-run note said the notebook "stays empty". It now
  says the notebook started with the last run's lessons and the AI could not add anything of its own.
- **The hat rule skipped pictures with no cat**. A picture from page 4 on with no cat now fails it ("Picture
  6: no cat, so no hat on the cat."), so the hat rule and the hero check no longer seem to disagree.
- **The bench put runs judged by different Lookers in one row**. A row's signature is now `HK.benchSig(h,
  model, pics, world, diceSet)`: the harness, the AI, the picture maker, the Looker (book levels with real
  pictures only) and the kept dice, if any. The row names the Looker.

### What changed on its page

From the second step on, each step has **What changed on its page** beside "What the AI read". It compares
the step's page with the page of the step before (`HK.pageChanges(prev, page)`):

- 🟢 **New on its page**: lines that were not there, in the colors of their parts.
- 🔴 **Gone from its page** ("The AI can no longer read this."): lines that were there and are not.
- 🔵 **The same as before**: the names of the parts that did not change, with their words.

A part that is new or gone as a whole (the dice at step 2; a notebook just switched on) says "the whole
part". Lines are compared within each part, and a line there twice counts twice. It works from the parts
each step keeps, so it could be worked out from a saved record too. It is one click away on purpose: the
starter levels are built around finding out that the dice leave the page, and Experiment 1 asks students to
look for themselves first.

### The same dice on the bench

Under the bench's button: **Use the same 3 rolls of the dice for every harness, so they can be compared
fairly.** Off (as before): new dice for every run. On: the kit rolls three sets that differ (`HK.rollSet`),
keeps them for the level (`app.benchDice[level] = { on, id, rolls }`), and run 1 uses the first, run 2 the
second, run 3 the third (`HK.newRun(level, { dice })`). "See the 3 rolls" shows them; "Roll 3 new ones"
makes a new set. A row says "the kept dice", "older kept dice" (a set since replaced), or "new dice each
run", and runs with different dice never share a row. Fresh dice still matter: a harness that wins on three
rolls should then be tried with new ones.

### Use this harness

Each row of the bench table now keeps its harness (`row.harness`; rows from before are read back from their
signature by `HK.benchHarness`). **Use this harness** puts it on the screen; the row made with the harness
on screen says so. A line under "Keep or share this harness" then says what happened and in which parts the
harness differs from the one it replaced (`HK.harnessDiff`: "the job, the notebook and the Note tool"),
with **Put back the one I had**. Changing the harness afterwards clears that offer.

### A harness as a file

A new card at the bottom of the left column, **💾 Keep or share this harness**:

- **Save this harness** shows the harness of this level as text (`HK.harnessFile`: kind
  `harness-kit-harness`, format 1, the kit's version, the level, a summary, the harness), with "Save it as a
  file" (`harness-<level>-<date>.json`; on claude.ai through `downloads`) and "Copy the text". No keys, no
  settings and no book are in it.
- **Open a harness** takes a file ("Choose a file": a file input made for the click and never put on the
  page) or pasted text. It reads a harness file, or a book or poem the kit saved (the record inside holds
  the harness the run was made with), or a bare harness (`HK.readHarness(text, levelNow)`). Whatever is read
  goes through `HK.cleanHarness`: only the known parts are kept, each checked (a job of at most 6,000
  characters, at most 60 steps, known choices only), so a file from somebody else can change nothing but the
  harness. A harness for another level moves the screen to that level. It can be put back, as above.
- Pasting is there because not every frame the kit runs in can open files or save them.

### Tests

483 tests in `tests/run.mjs` (58 new: the five bugs; rows, kept dice and differences; page changes; harness
files, including odd and hostile ones). Through the screen with the stand-in AI (14 December 2026): what
changed at step 2, a bench of two harnesses on the same kept rolls, Use this harness and putting one back,
the text of a saved harness, opening by paste at this level and at another, and a refused paste. Not tried:
choosing a file through the browser's own chooser, and any of it with a real AI.

## The film and the Making Of page (Ken, 31 December 2026)

`making-of.html` tells how the kit was made and plays the film (`demo.mp4`, captions `demo.vtt`, still picture
`demo-poster.jpg`). The Guide box, both guides and the README link to it by its full address, since the claude.ai
and Canvas copies do not hold it. `tools/make-demo-video.mjs` makes the film:

- `record` has the real Gemma 4 E4B do the film's five runs and keeps each page it read with its answer in
  `tools/demo-run.json`. With the film's dice (seed 88) the starter harness got the fox wrong in all six pictures;
  the notebook harness (notebook, Note, every tool, DONE check, a job that says how to use them) got every check
  right in its one run and in 3 of 3 on the bench.
- `film` plays `tools/demo-story.js` in the real page with a clock of its own, a picture at a time, and hands back the
  recorded answers. If a page differs from the recorded one by a single character it says "NOT RECORDED" and stops:
  after a change to the words the AI reads, `record` again.
- `voice` makes the narration (`tools/demo-words.json`) with OpenAI; `mix` puts it together; `look 12 30.5` shows
  single moments.

## Models

Gemini Nano built into Chrome (free, nothing leaves the computer), Gemma 4 run by the page (free, nothing
leaves the computer, a 2.3 GB download the first time, or 3.4 GB for the bigger E4B), or a grown-up's key for Claude, Gemini or OpenAI,
typed in Settings and kept only in that browser. Any model name can be typed.

Pictures: the Sketcher (built in); an AI that draws in SVG (`claude-sonnet-5-5`, `gemini-4-hydrogen` or
`gpt-6.1-sol`); or Google (`gemini-nano-banana-2.1`) or OpenAI (`gpt-image-2.6-flare`, low quality)
to paint. The Looker is that maker's model that can see (`claude-haiku-5-5`, `gemini-3.5-flash-lite`,
`gpt-6-luna`). Gemini's defaults were checked against Google's model list on 6 December 2026: Gemini 4
Hydrogen (free tier, "for everyday" work) runs the harness and draws; 3.5 Flash-Lite, the cheapest that
sees, looks; Nano Banana 2.1 is the picture model Google recommends for new work. Gemini 4 Neon and
Carbon are not on the free tier. The AI that runs the
harness and the picture maker are chosen separately, so Gemini Nano can run a harness whose pictures
are real.

## Not yet

- For real pictures: showing the picture maker an earlier picture as a guide; letting the student write
  the style line; Gemini Nano as the Looker.
- Other ways to draw: a turtle the drawing AI drives in Logo, drawn line by line so a student can watch
  the picture being made; a 3D scene. Both meet the same Looker and Inspector.
- Checks that students build themselves (their own Inspector): first by choosing from ready-made checks, then in
  Logo. It leads to a real question: can an AI pass every check and still make something disappointing? Tools that
  students write themselves, in Logo.
- The next microworlds: a game (a playtester tool), a simulation (a runner tool that reports what
  happened).
- For poems: reading a poem aloud with the beat marked; a Listener tool students can change.
- A reader tool (a second model call that says whether the story makes sense).
- Choosing the order of the page's parts.
- The same dice for a single run (the bench has them since 0.7). What changed on the page, in the saved book too.
- Decided against (Ken, 14 December 2026): rewinding a run to an earlier step and branching from it.
