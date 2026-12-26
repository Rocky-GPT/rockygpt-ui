// An answer names each source in a line of its own, with the college's words below it.
const SOURCE_LINE = /^\[([^\]\n]+)\]\(https?:\/\/[^)\s]+\) *\n/;
const BEFORE_A_SOURCE = /\n\n(?=\[[^\]\n]+\]\(https?:\/\/[^)\s]+\) *\n)/;
// What the bot says about its sources stays in sight, such as "Only part of the source is shown.".
const REMARKS =
  /(?:\n\n(?:Coverage|Directory snapshot|Only part of the source|The sources disagree|Undated snapshot)[^\n]*)+$/;

export interface AnswerSourceText {
  name: string;
  /** The line with the link to the page. */
  link: string;
  text: string;
}

/** The bot's own words, its sources, and what it says about them. */
export function answerParts(content: string) {
  const remarks = REMARKS.exec(content)?.[0] ?? '';
  const [said, ...rest] = content
    .slice(0, content.length - remarks.length)
    .split(BEFORE_A_SOURCE);
  // Without words of the bot the sources are the answer. In an emergency nothing waits behind a button.
  if (SOURCE_LINE.test(said) || /\b(?:911|988)\b/.test(said)) {
    return { said: content, sources: [], remarks: '' };
  }
  const sources: AnswerSourceText[] = [];
  for (const source of rest) {
    const [line, name] = SOURCE_LINE.exec(source) ?? ['', ''];
    const [link, text] = [line.trim(), source.slice(line.length)];
    const last = sources.at(-1);
    // A menu may name its page again with every dish.
    if (last?.link === link) last.text += `\n\n${text}`;
    else sources.push({ name, link, text });
  }
  return { said, sources, remarks: remarks.trim() };
}

const tellingWords = (text: string) =>
  new Set(
    (text.toLowerCase().match(/[\p{L}\p{N}$][\p{L}\p{N}.:$@-]*[\p{L}\p{N}]/gu) ?? []).filter(
      (word) => word.length > 3 || /\p{N}/u.test(word)
    )
  );

/**
 * How far down a folded source begins: at the lines that share the most words and numbers with what
 * the bot says. A policy page starts with a table of its number and its dates, and the rule itself
 * comes later.
 */
export function bestLines(text: HTMLElement, said: string, height: number): number {
  const words = tellingWords(said);
  const box = text.getBoundingClientRect();
  const lines = [...text.querySelectorAll<HTMLElement>('p, li, tr')].map((line) => {
    const { top, bottom } = line.getBoundingClientRect();
    const shared = [...tellingWords(line.innerText)].filter((word) => words.has(word));
    return { top: top - box.top, bottom: bottom - box.top, shared };
  });
  let best = 0;
  let most = -1;
  for (const { top } of lines) {
    const seen = lines.filter(
      (line) => line.top === top || (line.top > top && line.bottom <= top + height)
    );
    const shared = new Set(seen.flatMap((line) => line.shared));
    const score = [...shared].reduce((sum, word) => sum + (/\p{N}/u.test(word) ? 2 : 1), 0);
    // When the first lines are as good as any, the source begins with them.
    if (score > most || (score === most && best > 0)) [best, most] = [top, score];
  }
  return Math.round(Math.max(0, Math.min(best, box.height - height)));
}
