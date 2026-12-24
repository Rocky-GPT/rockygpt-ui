const letters = (text: string, script: RegExp) => text.match(script)?.length ?? 0;

/**
 * Arabic, Hebrew, Farsi and Urdu are written from right to left. In a page that is written from left
 * to right, "until 9 PM" was torn apart in such an answer (12-24). One such line turns the whole
 * text, because an Arabic answer can hold a long menu in English.
 */
export function textDirection(text: string): 'rtl' | undefined {
  if (!/[\p{Script=Arabic}\p{Script=Hebrew}]/u.test(text)) return undefined;
  const isRightToLeft = text
    .replace(/\]\([^)]*\)/g, ']') // the address of a link is not read
    .split('\n')
    .some(
      (line) =>
        // An Arabic sentence can name "Birch Tree Inn", and an English one can quote a word.
        letters(line, /[\p{Script=Arabic}\p{Script=Hebrew}]/gu) >
        letters(line, /\p{Script=Latin}/gu) / 2
    );
  return isRightToLeft ? 'rtl' : undefined;
}
