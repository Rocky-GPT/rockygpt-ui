import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildChatRequest,
  EARLIER_ANSWERS,
  EARLIER_MESSAGES,
  FAILED_TURN_MESSAGE,
  MAX_HISTORY_CHARACTERS,
  MAX_HISTORY_MESSAGE_CHARACTERS,
  MAX_HISTORY_MESSAGES,
  MAX_LATEST_ANSWER_CHARACTERS,
  MAX_REQUEST_BYTES,
  PRIVATE_NUMBER,
  requestBytes,
} from './chat-conversation.ts';

const dinner = { role: 'user', content: 'what is for dinner today' };
const failure = {
  role: 'assistant',
  content: 'Timeout: private diagnostic details and support ID',
  isError: true,
};
const MARKER = /… \[rest of this earlier answer not sent\]$/;
// The chat route's own cap (app/api/chat/route.ts).
const ROUTE_BODY_BYTES = 384 * 1_024;

/** An answer as v4 prints it: what it says, and below it a page with a long quote. */
const answered = (said, page) => ({
  role: 'assistant',
  content: `${said}\n\n[${page} || Ramapo College of New Jersey](https://www.ramapo.edu/${page.replace(/ /g, '-')}/)  \n${'quote '.repeat(340)}`,
});
const characters = (messages) => messages.reduce((total, message) => total + message.content.length, 0);
const inTurns = (messages) => messages.every((message, index) => message.role === (index % 2 ? 'assistant' : 'user'));

test('failed dinner keeps its failure boundary when the next request changes topic', () => {
  const shuttle = { role: 'user', content: 'when is next shuttle' };
  const result = buildChatRequest([dinner, failure], shuttle);
  assert.deepEqual(result, {
    messages: [dinner, { role: 'assistant', content: FAILED_TURN_MESSAGE }, shuttle],
  });
  assert.equal(JSON.stringify(result).includes('private diagnostic'), false);
});

test('references and explicit retries retain earlier questions and successful answers', () => {
  const earlier = [
    { role: 'user', content: 'I need vegan food.' },
    { role: 'assistant', content: 'Which meal?' },
    dinner, failure,
  ];
  for (const content of ['what about tomorrow?', 'try dinner again', 'both dinner and the shuttle']) {
    const { messages } = buildChatRequest(earlier, { role: 'user', content });
    assert.deepEqual(messages.slice(0, 3), earlier.slice(0, 3));
    assert.deepEqual(messages.at(-1), { role: 'user', content });
    assert.equal(messages.length, 5);
  }
  assert.equal(earlier[3].content, failure.content);
});

test('empty placeholders are omitted; repeated failures keep their turn boundaries', () => {
  const result = buildChatRequest([
    dinner, failure,
    { role: 'user', content: 'tomorrow instead' }, failure,
    { role: 'assistant', content: '' },
  ], { role: 'user', content: 'when is next shuttle' });
  assert.deepEqual(result.messages.map(message => message.role),
    ['user', 'assistant', 'user', 'assistant', 'user']);
  assert.equal(result.messages.filter(message => message.content === FAILED_TURN_MESSAGE).length, 2);
  // Nothing visible was left out, so an older Brain still gets exactly { messages }.
  assert.deepEqual(Object.keys(result), ['messages']);
});

test('a question whose answer was stopped keeps its place, so questions and answers still take turns', () => {
  const shuttle = { role: 'user', content: 'when is next shuttle' };
  const none = { role: 'assistant', content: FAILED_TURN_MESSAGE };
  const pasta = { role: 'assistant', content: 'Pasta.' };
  // Stopped just now, stopped earlier, and stopped twice in a row.
  assert.deepEqual(buildChatRequest([dinner], shuttle).messages, [dinner, none, shuttle]);
  assert.deepEqual(buildChatRequest([dinner, dinner, pasta], shuttle).messages,
    [dinner, none, dinner, pasta, shuttle]);
  assert.deepEqual(buildChatRequest([dinner, pasta, dinner, dinner], shuttle).messages,
    [dinner, pasta, dinner, none, dinner, none, shuttle]);
});

test('Q29: a 57-message conversation that fits goes whole, with its first departure time', () => {
  // 09-29: the 40-message window sent Q10–Q28 and the Brain denied Q4's 7:00 AM answer.
  const thread = [];
  for (let turn = 1; turn <= 28; turn += 1) {
    thread.push({ role: 'user', content: `question ${turn} about the shuttle` });
    thread.push({ role: 'assistant', content: turn === 4
      ? 'The first published campus departure is at 7:00 AM for both routes.'
      : `answer ${turn} `.repeat(20) });
  }
  const q29 = { role: 'user', content: 'what time did you say the first one leaves?' };
  const result = buildChatRequest(thread, q29);
  assert.equal(result.messages.length, 57);
  assert.deepEqual(Object.keys(result), ['messages']);
  assert.match(result.messages[7].content, /7:00 AM/);
});

test('an older answer travels without its quotes and names its pages', () => {
  // 12-22: the quotes of eleven answers filled the window, and the Brain forgot the rest of the chat.
  const { messages } = buildChatRequest([
    { role: 'user', content: 'who runs study abroad' }, answered('Dr. Paul Currant runs it.', 'International'),
    { role: 'user', content: 'when is the library open' }, answered('It opens at 9 AM.', 'Library'),
    { role: 'user', content: 'is there a gym' }, answered('Yes, in the Bradley Center.', 'Gym'),
  ], { role: 'user', content: 'whats his email, the study abroad guy' });
  assert.equal(messages[1].content, 'Dr. Paul Currant runs it.\n[quotes from International not sent again]');
  // The last two answers keep theirs, so "the second one" and "the last line" still work.
  assert.match(messages[3].content, /quote quote/);
  assert.match(messages[5].content, /quote quote/);
});

test('an older answer that is only quotes keeps its opening', () => {
  const quotes = answered('', 'Library').content.trimStart();
  const { messages } = buildChatRequest([
    { role: 'user', content: 'library hours' }, { role: 'assistant', content: quotes },
    dinner, answered('Pasta.', 'Dining'), dinner, answered('Pasta.', 'Dining'),
  ], { role: 'user', content: 'next' });
  assert.ok(messages[1].content.startsWith('[Library || Ramapo College of New Jersey](https://'));
  assert.ok(messages[1].content.length <= 1_000);
  assert.match(messages[1].content, MARKER);
});

test('a title with brackets and a link with parentheses still end the bot\'s own words', () => {
  const { messages } = buildChatRequest([
    dinner, { role: 'assistant', content: 'It is $250.\n\n[Permits \\[2026\\]](https://www.ramapo.edu/permits_(new)/)  \nA permit is $250.' },
    dinner, answered('Pasta.', 'Dining'), dinner, answered('Pasta.', 'Dining'),
  ], { role: 'user', content: 'next' });
  assert.equal(messages[1].content, 'It is $250.\n[quotes from Permits \\[2026\\] not sent again]');
});

test('a chat of 100 questions goes whole', () => {
  const thread = [];
  for (let turn = 1; turn <= 100; turn += 1) {
    thread.push({ role: 'user', content: `question ${turn} about some place on campus, how do i get there` });
    thread.push(answered(`What the student needs to know about place ${turn}. `.repeat(5).trim(), `Place ${turn}`));
  }
  const request = buildChatRequest(thread, { role: 'user', content: 'what did i ask first?' });
  assert.equal(request.messages.length, 201);
  assert.equal('omittedMessages' in request, false);
  assert.ok(characters(request.messages) > 24_000);
});

/** Everything the student wrote, as the Brain gets it: the lines of the lists, then the window. */
const studentLines = (messages) => messages
  .filter((message) => message.role === 'user')
  .flatMap(({ content }) => content.startsWith(EARLIER_MESSAGES) ? content.split('\n- ').slice(1) : [content]);

test('however long a chat gets, every message of the student is still there, in order', () => {
  for (const [turns, words, answer] of [[150, 30, 900], [300, 400, 900], [600, 10, 50], [1_200, 1_900, 900]]) {
    const thread = [];
    for (let turn = 0; turn < turns; turn += 1) {
      thread.push({ role: 'user', content: `q${turn} ${'x'.repeat(words)}` }, { role: 'assistant', content: 'a'.repeat(answer) });
    }
    const started = performance.now();
    const { messages, omittedMessages } = buildChatRequest(thread, { role: 'user', content: 'n'.repeat(2_000) });
    assert.ok(performance.now() - started < 2_000, `${turns} turns took ${performance.now() - started} ms`);
    assert.ok(messages.length <= MAX_HISTORY_MESSAGES && characters(messages) <= MAX_HISTORY_CHARACTERS);
    assert.ok(inTurns(messages));
    // The Brain takes no longer message.
    assert.ok(messages.every(({ content }) => content.length <= MAX_LATEST_ANSWER_CHARACTERS));
    const lines = studentLines(messages);
    assert.equal(lines.length, turns + 1);
    lines.slice(0, -1).forEach((line, turn) => assert.ok(line.startsWith(`q${turn} `), `${turns} turns, question ${turn}`));
    assert.equal(omittedMessages, turns - messages.filter(({ content }) => content.startsWith('aa')).length);
  }
});

test('a message-count window lists the earlier questions and counts their answers', () => {
  const thread = [];
  for (let turn = 0; turn < 520; turn += 1) {
    thread.push({ role: 'user', content: `q${turn}` }, { role: 'assistant', content: `a${turn}` });
  }
  const { messages, omittedMessages } = buildChatRequest(thread, { role: 'user', content: 'next' });
  // The list takes two places. 997 more would fit, but the window has to open on a question.
  assert.equal(messages.length, 999);
  assert.equal(messages[0].content, [EARLIER_MESSAGES, ...Array.from({ length: 22 }, (_, turn) => `- q${turn}`)].join('\n'));
  assert.equal(messages[1].content, EARLIER_ANSWERS);
  assert.equal(messages[2].content, 'q22');
  assert.equal(omittedMessages, 22);
});

test('a list of earlier questions that is too long shortens all of them alike', () => {
  const thread = [];
  for (let turn = 0; turn < 400; turn += 1) {
    thread.push({ role: 'user', content: `q${turn} ${'x'.repeat(400)}` }, answered('ok.', 'Page'));
  }
  const { messages } = buildChatRequest(thread, { role: 'user', content: 'next' });
  assert.ok(characters(messages) <= MAX_HISTORY_CHARACTERS);
  const lines = studentLines(messages).filter((line) => line.endsWith('…'));
  assert.ok(lines.length > 200 && lines.every((line) => line.length === lines[0].length && line.length > 100));
});

test('the latest answer goes whole, so a follow-up can reach its last lines', () => {
  const long = `${'Dinner at Birch: pasta, salad. '.repeat(370)}Correction: Birch closes at 8 PM tonight.`;
  assert.ok(long.length > 11_000 && long.length < 12_000);
  const { messages } = buildChatRequest([dinner, { role: 'assistant', content: long }],
    { role: 'user', content: 'when does it close?' });
  assert.equal(messages[1].content, long);
});

test('an older long answer is clipped with a marker saying text is missing', () => {
  const menu = { role: 'assistant', content: `Dinner at Birch: ${'x'.repeat(6_000)} End note.` };
  const { messages } = buildChatRequest(
    [dinner, menu, { role: 'user', content: 'thanks' }, { role: 'assistant', content: 'You are welcome.' }],
    { role: 'user', content: 'any vegan?' },
  );
  assert.equal(messages.length, 5);
  assert.ok(messages[1].content.length <= MAX_HISTORY_MESSAGE_CHARACTERS);
  assert.ok(messages[1].content.startsWith('Dinner at Birch: '));
  assert.match(messages[1].content, MARKER);
  assert.equal(messages[3].content, 'You are welcome.');
});

test('a latest answer beyond what the Brain accepts in one message is clipped to that cap', () => {
  const menu = { role: 'assistant', content: 'Dinner at Birch: '.padEnd(20_000, 'x') };
  const { messages } = buildChatRequest([dinner, menu], { role: 'user', content: 'any vegan?' });
  assert.equal(messages.length, 3);
  assert.ok(messages[1].content.length <= MAX_LATEST_ANSWER_CHARACTERS);
  assert.match(messages[1].content, MARKER);
});

test('a text that is cut in the middle of an emoji goes without the half that is left', () => {
  // An emoji is two characters long, so one of the two texts is cut in half at each limit.
  for (const party of ['🎉'.repeat(900), `a${'🎉'.repeat(900)}`]) {
    const page = `Yes.\n\n[${party}](https://www.ramapo.edu/party/)  \nquote`;
    const chat = Array.from({ length: 300 }, (_, index) => index % 2
      ? { role: 'assistant', content: index % 4 === 1 ? page : party }
      : { role: 'user', content: party });
    const { messages } = buildChatRequest(chat, { role: 'user', content: 'thx 🎉' });
    assert.ok(messages[0].content.startsWith(EARLIER_MESSAGES));
    assert.ok(messages.every(({ content }) => content.isWellFormed()));
    assert.equal(messages.at(-1).content, 'thx 🎉');
  }
});

test('a window that would open on an answer drops that answer and counts it', () => {
  const big = 'y'.repeat(MAX_HISTORY_MESSAGE_CHARACTERS);
  const thread = Array.from({ length: 24 }, () => [{ role: 'user', content: big }, { role: 'assistant', content: big }]).flat();
  const { messages, omittedMessages } = buildChatRequest(thread, { role: 'user', content: 'next' });
  assert.ok(inTurns(messages));
  assert.ok(characters(messages) <= MAX_HISTORY_CHARACTERS);
  const listed = studentLines(messages).filter((line) => line.endsWith('…')).length;
  assert.ok(listed > 0);
  assert.equal(messages[2].content, big);
  assert.equal(messages.length, 2 + (thread.length - 2 * listed) + 1);
  assert.equal(omittedMessages, listed);
});

test('multibyte history stays under the route byte cap by dropping the oldest turns', () => {
  // 09-29 (C03): 22,505 characters of Chinese passed both character budgets
  // and serialized to 67,873 bytes, which the route refuses with 413.
  const thread = [];
  for (let turn = 0; turn < 90; turn += 1) {
    thread.push({ role: 'user', content: '问'.repeat(500) });
    thread.push({ role: 'assistant', content: '答'.repeat(4_000) });
  }
  const result = buildChatRequest(thread, { role: 'user', content: '明天呢？' });
  const bytes = new TextEncoder().encode(JSON.stringify(result)).byteLength;
  assert.equal(bytes, requestBytes(result));
  assert.ok(bytes <= MAX_REQUEST_BYTES && MAX_REQUEST_BYTES < ROUTE_BODY_BYTES);
  assert.ok(inTurns(result.messages));
  assert.equal(result.messages.at(-2).content, '答'.repeat(4_000));
  assert.ok(result.omittedMessages > 0);
});

const sent = (content, earlier = []) =>
  buildChatRequest(earlier, { role: 'user', content }).messages.map((message) => message.content);

test('private numbers never leave the device', () => {
  // The card numbers are the ones that card companies print for tests.
  for (const number of [
    '123-45-6789', '123 45 6789', '123456789', 'R00123456', 'r# 00123456', '00123456',
    '4111 1111 1111 1111', '4111-1111-1111-1111', '4111111111111111', '3782 822463 10005',
  ]) {
    const typed = `my number is ${number}, am i registered?`;
    const clean = `my number is ${PRIVATE_NUMBER}, am i registered?`;
    assert.deepEqual(sent(typed), [clean], number);
    // The next question carries the old one along.
    const earlier = [{ role: 'user', content: typed }, { role: 'assistant', content: 'I can\'t see that.' }];
    assert.equal(sent('and now?', earlier)[0], clean, number);
  }
});

test('the numbers of an everyday question stay', () => {
  for (const question of [
    'who picks up at (201) 684-7549, 201-684-7549 or 2016847549',
    'do i finish in 2026 2027 2028 2029 or 2030',
    'is it on 12/24/2026, 2026-12-24 or 01152027',
    'mail to mahwah 07430-1680, room ASB-130, 8:30-4:30',
    'crn 10123 20456 30789 40112, 16 credits, $12,480.50',
  ]) {
    assert.deepEqual(sent(question), [question]);
  }
});
