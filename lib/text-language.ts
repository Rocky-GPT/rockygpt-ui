import type { ExtraProps } from 'react-markdown';

/** Which language a sign gives away. Farsi and Urdu have letters that Arabic lacks, so they come first. */
const SIGNS: [RegExp, string][] = [
  [/[ٹڈڑںے]/, 'ur'],
  [/[پچژگکی]/, 'fa'],
  [/\p{Script=Arabic}/u, 'ar'],
  [/\p{Script=Hebrew}/u, 'he'],
  [/\p{Script=Hangul}/u, 'ko'],
  [/[\p{Script=Hiragana}\p{Script=Katakana}]/u, 'ja'],
  [/\p{Script=Han}/u, 'zh'],
  [/[іїєґ]/i, 'uk'],
  [/\p{Script=Cyrillic}/u, 'ru'],
  [/\p{Script=Greek}/u, 'el'],
  [/\p{Script=Devanagari}/u, 'hi'],
  [/\p{Script=Gujarati}/u, 'gu'],
  [/\p{Script=Bengali}/u, 'bn'],
];

/**
 * Small words that nearly every sentence of a language has. The ones that English texts are full of,
 * like "do" and "no", stand only with English. Of 27,508 lines from the college's pages one English
 * line was taken for another language (12-24).
 */
const SMALL_WORDS = Object.entries({
  en: 'the an is are of and in for on with you your can it or at by from not to this do no as my how what',
  es: 'el la los las un una del al en con por para que es está son hay más puedes su si también hasta',
  pt: 'os um uma da dos das ao em com por para que é está são há mais pode você seu não até na nos',
  fr: 'le la les un une des du au aux et en avec pour que est sont il plus peut vous votre ne pas dans ou',
  it: 'il lo la gli le un una della dei alla con per che è sono più puoi non anche da fino',
  de: 'der das ein eine und mit für von zu ist sind im nicht du kannst oder auf dem den',
  pl: 'na od jest są się nie że dla możesz lub oraz po czy jak',
  ht: 'li nan ak pou yo ou se gen ka sou nou mwen ki yon',
  tl: 'ang ng sa mga na ay ka mo para hindi kung',
  sq: 'dhe në të për është një nga nuk që',
  tr: 've bir bu için ile da de mi olarak var',
  vi: 'và của là có không bạn cho được các trong tại',
}).map(([language, words]) => [language, words.split(' ')] as const);

const count = (text: string, sign: RegExp) => text.match(sign)?.length ?? 0;

/** The language of a text, or nothing if the text is too short to tell. */
export function languageOf(text: string): string | undefined {
  // One Chinese or Korean sign says as much as three of our letters.
  const other =
    count(text, /[^\p{Script=Latin}\P{L}]/gu) +
    2 * count(text, /[\p{Script=Han}\p{Script=Hangul}\p{Script=Hiragana}\p{Script=Katakana}]/gu);
  // A Chinese sentence can name the "Financial Aid Office", and an English one can quote a word.
  if (other > count(text, /\p{Script=Latin}/gu) / 2) {
    return SIGNS.find(([sign]) => sign.test(text))?.[1];
  }
  const words = new Set(text.toLowerCase().match(/[\p{L}\p{M}]+/gu));
  const [best, second] = SMALL_WORDS.map(
    ([language, small]) => [small.filter((word) => words.has(word)).length, language] as const
  ).sort(([a], [b]) => b - a);
  return best[0] >= 2 && best[0] > second[0] ? best[1] : undefined;
}

type Block = NonNullable<ExtraProps['node']>;

const BLOCKS = new Set(['p', 'li', 'h1', 'h2', 'h3', 'h4', 'th', 'td']);

const textOf = (node: Block['children'][number]): string =>
  'children' in node ? node.children.map(textOf).join('') : 'value' in node ? node.value : '';

/**
 * Says for each paragraph of an answer in another language which one it is, so that a screen reader
 * takes the right voice (WCAG 3.1.2). An answer can be in Spanish and quote the college in English.
 */
export function rehypeLanguage() {
  return (tree: Pick<Block, 'children'>) => {
    const blocks: Block[] = [];
    const collect = ({ children }: Pick<Block, 'children'>) => {
      for (const child of children) {
        if (child.type !== 'element') continue;
        if (BLOCKS.has(child.tagName)) blocks.push(child);
        collect(child);
      }
    };
    collect(tree);
    const languages = blocks.map((block) => languageOf(textOf(block)));
    if (languages.every((language) => !language || language === 'en')) return;
    blocks.forEach((block, i) => {
      if (languages[i]) block.properties.lang = languages[i];
    });
  };
}
