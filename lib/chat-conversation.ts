import type { ChatMessageInput, ChatRequest } from './brain-api';

interface HistoryMessage extends ChatMessageInput {
  isError?: boolean;
}

export const FAILED_TURN_MESSAGE = 'The previous request failed. No answer was delivered.';

/**
 * How much earlier conversation travels with each question: the Brain's own caps (`app.py`
 * MAX_TOTAL_CHARS and MAX_MESSAGES), so change them there first.
 *
 * With 24,000 characters and 80 messages, answers began to drop out after 37 questions, and from
 * question 87 on the student's own messages did, so the Brain denied what they had told it (12-28).
 */
export const MAX_HISTORY_MESSAGES = 1_000;
export const MAX_HISTORY_CHARACTERS = 100_000;
/**
 * The answer before the latest one and any old message of the student are clipped at this, not
 * dropped: the opening is what later turns refer to.
 */
export const MAX_HISTORY_MESSAGE_CHARACTERS = 4_000;
/** An older answer keeps its own words, without the pages it quoted. 0.2% are longer than this. */
export const MAX_OLD_ANSWER_CHARACTERS = 1_000;
/** What the student wrote before the window opens still travels, as a list of about this size. */
export const MAX_EARLIER_CHARACTERS = 60_000;
/** A line of that list, as long as there is room for all of them. */
const MAX_EARLIER_LINE = 300;
export const EARLIER_MESSAGES = 'Earlier in this chat I wrote these messages, oldest first:';
export const EARLIER_ANSWERS = '[The answers to those messages are not sent again.]';
/**
 * The latest answer goes whole: follow-ups point at its last lines ("the
 * exception at the end"), and final answers stay under 12,000 characters.
 * This is only the Brain's per-message ceiling, so nothing it would refuse is sent.
 */
export const MAX_LATEST_ANSWER_CHARACTERS = 16_000;
/**
 * The chat route and the Brain refuse bodies over 384 KiB. 100,000 characters of Chinese text are
 * 300,000 bytes, and this leaves headroom for the rest of the JSON (09-29).
 */
export const MAX_REQUEST_BYTES = 360 * 1_024;

const encoder = new TextEncoder();

/**
 * A Social Security number, a student's R number, or a card number. Ramapo's policy 410 protects
 * them, and the bot has no use for them, so they never leave the student's device.
 */
const PRIVATE_NUMBERS =
  /(^|[^\w-])(?:\d{3}([- ]?)\d{2}\2\d{4}|r#? ?\d{8}|00\d{6}|((?:[3-6]\d|2[2-7])\d{2}([- ]?)(?:\d{4}\4\d{4}\4\d{4}|\d{6}\4\d{5})))(?![\w-])/gi;
export const PRIVATE_NUMBER = '[private number removed by the app]';

/** The check digit that every card number has. It lets other long numbers through. */
function isCardNumber(text: string): boolean {
  const digits = [...text.replace(/\D/g, '')].reverse().map(Number);
  const sum = digits.reduce((total, digit, index) => total + (index % 2 ? (digit * 2) % 9 || digit : digit), 0);
  return sum % 10 === 0;
}

function withoutPrivateNumbers(text: string): string {
  return text.replace(PRIVATE_NUMBERS, (found, before: string, _separator, card?: string) =>
    card && !isCardNumber(card) ? found : before + PRIVATE_NUMBER);
}

function clip(message: ChatMessageInput, limit: number): ChatMessageInput {
  if (message.content.length <= limit) return message;
  // A bare ellipsis read as a complete answer, so the model could deny what
  // the missing part said. The marker tells it text is missing.
  const marker = `… [rest of this earlier ${message.role === 'assistant' ? 'answer' : 'message'} not sent]`;
  return {
    role: message.role,
    content: `${message.content.slice(0, limit - marker.length).trimEnd()}${marker}`,
  };
}

/**
 * v4 says its answer first and prints the pages behind it below, each as `[Title](link)`, two
 * spaces and the quote on the next line. Brackets inside a title are escaped.
 */
const QUOTED_PAGE = /(?:^|\n\n)\[((?:\\.|[^\]\\\n])+)\]\(https?:\/\/\S+\) {2}\n/g;

/**
 * An older answer without its quotes. An answer has 2,328 characters on average and only 318 are
 * its own words (1,582 answers, 12-22), so the quotes of eleven answers filled the whole window and
 * the Brain forgot the rest of the chat. The names of the pages stay, because "that page" and "the
 * club you showed me" point at them.
 */
function withoutQuotes(answer: ChatMessageInput): ChatMessageInput {
  const pages = [...answer.content.matchAll(QUOTED_PAGE)];
  const said = answer.content.slice(0, pages[0]?.index).trim();
  if (pages.length === 0 || !said) return clip(answer, MAX_OLD_ANSWER_CHARACTERS);
  const titles = [...new Set(pages.map((page) => page[1].split(' || ')[0].slice(0, 80)))].slice(0, 3);
  const { content } = clip({ role: answer.role, content: said }, MAX_OLD_ANSWER_CHARACTERS);
  return { role: answer.role, content: `${content}\n[quotes from ${titles.join('; ')} not sent again]` };
}

/** What is left when a text is cut in the middle of an emoji. A whole one doesn't match. */
const HALF_EMOJI = /[\uD800-\uDFFF]/gu;

/** The exact body the page posts: omittedMessages only when something was left out. */
function requestBody(sent: ChatMessageInput[], omittedMessages: number): ChatRequest {
  // The Brain refuses half an emoji with 422, so every later question of that chat failed (12-24).
  const messages = sent.map(({ role, content }) => ({ role, content: content.replace(HALF_EMOJI, '') }));
  // An older Brain refuses unknown fields with 422, so a conversation that
  // fits whole keeps sending exactly { messages }.
  return omittedMessages > 0 ? { messages, omittedMessages } : { messages };
}

export function requestBytes(request: ChatRequest): number {
  return encoder.encode(JSON.stringify(request)).byteLength;
}

/**
 * What the student wrote before the window, as exchanges, oldest first. No message is ever left
 * out: when the list gets too long, all its lines get shorter by the same measure.
 */
function earlierMessages(older: ChatMessageInput[]): { exchanges: ChatMessageInput[]; listed: number } {
  const texts = older
    .filter((message) => message.role === 'user')
    .map((message) => message.content.replace(/\s+/g, ' ').trim());
  let longest = MAX_EARLIER_LINE;
  let lines: string[];
  do {
    lines = texts.map((text) => `\n- ${text.length > longest ? `${text.slice(0, longest - 1)}…` : text}`);
    longest = Math.floor(longest * 0.8);
  } while (longest > 1 && lines.reduce((total, line) => total + line.length, 0) > MAX_EARLIER_CHARACTERS);

  const lists: string[] = [];
  for (const line of lines) {
    const last = lists.at(-1);
    if (last === undefined || last.length + line.length > MAX_LATEST_ANSWER_CHARACTERS) lists.push(EARLIER_MESSAGES + line);
    else lists[lists.length - 1] += line;
  }
  return {
    exchanges: lists.flatMap<ChatMessageInput>((content) => [
      { role: 'user', content },
      { role: 'assistant', content: EARLIER_ANSWERS },
    ]),
    listed: lines.length,
  };
}

function fits(request: ChatRequest): boolean {
  const characters = request.messages.reduce((total, message) => total + message.content.length, 0);
  return request.messages.length <= MAX_HISTORY_MESSAGES
    && characters <= MAX_HISTORY_CHARACTERS
    && requestBytes(request) <= MAX_REQUEST_BYTES;
}

/**
 * Builds the chat request for a new question. The two newest answers keep the pages they quoted.
 * When the chat is still too long, everything before a window shrinks to a list of what the student
 * wrote. omittedMessages counts what is nowhere in the request, so the Brain knows that the
 * conversation it sees is not the whole one the student can see.
 */
export function buildChatRequest(
  messages: readonly HistoryMessage[],
  currentUserMessage: ChatMessageInput
): ChatRequest {
  const answers = messages.flatMap((message, index) =>
    message.role === 'assistant' && !message.isError && message.content ? [index] : []);
  const history = messages.flatMap<ChatMessageInput>((message, index) => {
    // Keep the failed turn's place without replaying support IDs or error details
    // as model instructions. Its user question remains available for follow-ups.
    if (message.isError) return [{ role: 'assistant', content: FAILED_TURN_MESSAGE }];
    const { role } = message;
    const content = role === 'user' ? withoutPrivateNumbers(message.content) : message.content;
    if (!content) return [];
    if (index === answers.at(-1)) return [clip({ role, content }, MAX_LATEST_ANSWER_CHARACTERS)];
    if (role === 'user' || index === answers.at(-2)) return [clip({ role, content }, MAX_HISTORY_MESSAGE_CHARACTERS)];
    return [withoutQuotes({ role, content })];
  }).flatMap<ChatMessageInput>((message, index, sent) =>
    // Stop, or a reload in the middle of an answer, leaves a question without an answer. The Brain
    // refuses two questions in a row with 422, so every later question of that chat failed (12-22).
    message.role === 'user' && sent[index + 1]?.role !== 'assistant'
      ? [message, { role: 'assistant', content: FAILED_TURN_MESSAGE }]
      : [message]);

  const current: ChatMessageInput = {
    role: currentUserMessage.role,
    content: withoutPrivateNumbers(currentUserMessage.content),
  };
  for (let start = 0; start <= history.length; start += 1) {
    // The Brain requires a conversation to open with a user turn.
    if (start < history.length && history[start].role !== 'user') continue;
    const { exchanges, listed } = earlierMessages(history.slice(0, start));
    const request = requestBody([...exchanges, ...history.slice(start), current], start - listed);
    if (fits(request)) return request;
  }
  return requestBody([current], history.length);
}
