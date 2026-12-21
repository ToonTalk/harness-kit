// The consent-first error reports in index.html are for the site on toontalk.github.io only. Every other edition (the
// claude.ai artifact, the Gemini Canvas copy) leaves the whole block out: from the line "<!-- error-reports: begin" to
// "<!-- error-reports: end -->" and the newline after it. Each build calls this first, before any other change.
const BEGIN = "<!-- error-reports: begin", END = "<!-- error-reports: end -->";
export function withoutReports(html) {
  const count = s => html.split(s).length - 1;
  if (count(BEGIN) !== 1 || count(END) !== 1) throw new Error("the error-reports block: expected its begin and end lines once each in index.html, found " + count(BEGIN) + " and " + count(END));
  const from = html.indexOf(BEGIN), end = html.indexOf(END);
  if (end < from || (from > 0 && html[from - 1] !== "\n")) throw new Error("the error-reports block is not a block of whole lines");
  let to = end + END.length;
  if (html.startsWith("\r\n", to)) to += 2; else if (html[to] === "\n") to += 1;
  return html.slice(0, from) + html.slice(to);
}
