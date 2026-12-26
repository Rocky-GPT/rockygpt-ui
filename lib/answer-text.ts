const bare = (address: string) => address.replace(/^(https?:\/\/|mailto:)/, '').replace(/\/$/, '');

/**
 * An answer as a student sends it to a friend: the words on the screen, a mark before each point of
 * a list, and the address behind each link. The copy button gave Markdown before, and a text message
 * was full of ** and [ ]( ) (12-24).
 */
export function answerText(answer: HTMLElement): string {
  const copy = answer.cloneNode(true) as HTMLElement;
  for (const item of copy.querySelectorAll('li')) {
    const list = item.parentElement;
    const mark =
      list instanceof HTMLOListElement
        ? `${list.start + [...list.children].indexOf(item)}. `
        : '- ';
    (item.querySelector(':scope > p') ?? item).prepend(mark);
  }
  for (const link of copy.querySelectorAll('a')) {
    const isKnown = link.protocol === 'tel:' || bare(link.href) === bare(link.textContent ?? '');
    if (!isKnown) link.append(` (${link.href.replace('mailto:', '')})`);
  }
  return wordsOf(copy).replace(/\n{3,}/g, '\n\n').trim();
}

/** The words of an answer without those of its buttons, such as "Show more". */
export function wordsOf(answer: HTMLElement): string {
  const copy = answer.cloneNode(true) as HTMLElement;
  for (const button of copy.querySelectorAll('button')) button.remove();
  // Only the browser knows where a line ends, and only for what is in the page.
  document.body.append(copy);
  const text = copy.innerText;
  copy.remove();
  return text;
}
