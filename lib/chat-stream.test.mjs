import assert from 'node:assert/strict';
import test from 'node:test';
import { CHAT_PROGRESS_LABELS, ChatStreamError, readChatStream, within } from './chat-stream.ts';

const encoder = new TextEncoder();
const frame = (event, data) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
function streamResponse(chunks, extraHeaders = {}) {
  return new Response(new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(chunk);
      controller.close();
    },
  }), { headers: { 'content-type': 'text/event-stream', 'x-request-id': 'support-id', ...extraHeaders } });
}

test('progress updates arrive before the final answer is available', async () => {
  let source;
  const response = new Response(new ReadableStream({start(controller) { source = controller; }}),
    {headers: {'content-type': 'text/event-stream'}});
  const labels = [];
  let completed = false;
  const pending = readChatStream(response, label => labels.push(label)).then(result => {
    completed = true;
    return result;
  });
  source.enqueue(encoder.encode(frame('progress', {stage:'retrieving'})));
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(labels, ['Fetching campus data…']);
  assert.equal(completed, false);
  source.enqueue(encoder.encode(frame('progress', {stage:'reviewing'})));
  source.enqueue(encoder.encode(frame('result', {status:200, body:{answer:'Checked answer'}})));
  assert.deepEqual(await (await pending).json(), {answer:'Checked answer'});
  assert.deepEqual(labels, ['Fetching campus data…', 'Checking the answer…']);
});

test('split UTF-8 and SSE boundaries preserve the answer and fixed labels', async () => {
  const wire = encoder.encode(frame('progress', {stage:'calculating'}) +
    frame('progress', {stage:'secret model reasoning'}) +
    frame('result', {status:200, body:{answer:'Café — ready'}}));
  const labels = [];
  const response = await readChatStream(streamResponse(Array.from(wire, byte => new Uint8Array([byte]))),
    label => labels.push(label));
  assert.deepEqual(await response.json(), {answer:'Café — ready'});
  assert.deepEqual(labels, ['Calculating…']);
  assert.equal(response.headers.get('x-request-id'), 'support-id');
});

test('terminal failures retain their status and error details for the existing UI handler', async () => {
  const error = {requestId:'request-42', error:{code:'model_timeout', retryable:true, message:'Too long'}};
  const response = await readChatStream(streamResponse([
    encoder.encode(frame('result', {status:504, body:error})),
  ]), () => {});
  assert.equal(response.status, 504);
  assert.deepEqual(await response.json(), error);
});

test('a streamed rate limit keeps its Retry-After cooldown (09-29)', async () => {
  const error = {requestId:'request-43', error:{code:'RATE_LIMITED', retryable:true}};
  const response = await readChatStream(streamResponse([
    encoder.encode(frame('result', {status:429, body:error})),
  ], {'retry-after': '42'}), () => {});
  assert.equal(response.status, 429);
  assert.equal(response.headers.get('retry-after'), '42');
  assert.equal(response.headers.get('x-request-id'), 'support-id');
  assert.deepEqual(await response.json(), error);
  const without = await readChatStream(streamResponse([
    encoder.encode(frame('result', {status:429, body:error})),
  ]), () => {});
  assert.equal(without.headers.get('retry-after'), null);
});

test('interrupted or malformed streams do not produce a partial answer', async () => {
  for (const wire of [frame('progress', {stage:'composing'}), 'event: result\ndata: {bad}\n\n']) {
    await assert.rejects(readChatStream(streamResponse([encoder.encode(wire)]), () => {}), ChatStreamError);
  }
});

test('legacy JSON responses and early HTTP errors remain unchanged', async () => {
  for (const status of [200, 429, 503]) {
    const response = new Response('{}', {status, headers:{'content-type':'application/json'}});
    assert.equal(await readChatStream(response, () => assert.fail('No progress expected')), response);
  }
});

test('labels are single-line descriptions of actual operations', () => {
  assert.equal(CHAT_PROGRESS_LABELS.rewriting, undefined);
  for (const label of Object.values(CHAT_PROGRESS_LABELS)) assert.doesNotMatch(label, /[\r\n]/);
});

test('context follows real subjects and clears when the next stage has none', async () => {
  const updates = [];
  const subjects = [{topic:'menu', meal:'latenight', date_from:'2026-09-16'}];
  const wire = frame('progress', {stage:'retrieving', subjects}) +
    frame('progress', {stage:'reviewing', subjects, draft:'Never display this draft'}) +
    frame('progress', {stage:'calculating', operation:'duration'}) +
    frame('progress', {stage:'understanding'}) +
    frame('result', {status:200, body:{answer:'Final'}});
  await readChatStream(streamResponse([encoder.encode(wire)]), (label, detail) => updates.push({label, detail}));
  assert.equal(updates[0].detail, 'Looking up late-night menu items (Sep 16, 2026).');
  assert.equal(updates[1].detail, 'Checking claims about late-night menu items (Sep 16, 2026) against the retrieved sources.');
  assert.equal(updates[2].detail, 'Calculating the time between the selected times.');
  assert.equal(updates[3].detail, 'Reading your question and the conversation so far.');
  assert.doesNotMatch(JSON.stringify(updates), /Never display this draft/);
});

test('unrecognized metadata cannot surface arbitrary text or invalid dates', async () => {
  const updates = [];
  const wire = frame('progress', {stage:'reviewing', detail:'Unchecked prose', subjects:[
    {topic:'<script>bad</script>'},
    {topic:'menu', meal:'arbitrary draft', date_from:'2026-02-31'},
    {topic:'contacts', date_from:'secret text'},
  ]}) + frame('progress', {stage:'calculating', operation:'constructor'}) +
    frame('result', {status:200, body:{answer:'Final'}});
  await readChatStream(streamResponse([encoder.encode(wire)]), (_, detail) => updates.push(detail));
  assert.deepEqual(updates, [
    'Checking claims about menu items and campus contact details against the retrieved sources.',
    'Working through the selected numbers and times.',
  ]);
});

test('draft previews are explicitly scoped to review and never become final answers', async () => {
  let source;
  const response = new Response(new ReadableStream({start(controller) { source = controller; }}),
    {headers: {'content-type': 'text/event-stream'}});
  const previews = [];
  let completed = false;
  const pending = readChatStream(response, (_, __, draft) => previews.push(draft)).then(result => {
    completed = true;
    return result;
  });
  source.enqueue(encoder.encode(frame('progress', {stage:'reviewing', draft:'An unchecked answer.'})));
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(previews, ['An unchecked answer.']);
  assert.equal(completed, false);
  source.enqueue(encoder.encode(frame('progress', {stage:'composing', draft:'Must not appear here.'})));
  source.enqueue(encoder.encode(frame('result', {status:200, body:{answer:'I could not verify that claim.'}})));
  assert.deepEqual(await (await pending).json(), {answer:'I could not verify that claim.'});
  assert.deepEqual(previews, ['An unchecked answer.', '']);
});

const SAFETY = {
  answer: 'If you or someone else is in danger, call 911. Ramapo Public Safety: 201-684-6666.',
  citations: [{id:'critical_facts:1', title:'Public Safety', url:'https://www.ramapo.edu/publicsafety/'}],
};

test('safety guidance reaches the page as soon as it is sent, before the answer', async () => {
  // 09-29: Q30's call-911 block reached the student only with the final answer, at 29 s.
  let source;
  const response = new Response(new ReadableStream({start(controller) { source = controller; }}),
    {headers: {'content-type': 'text/event-stream'}});
  const notices = [];
  const labels = [];
  let completed = false;
  const pending = readChatStream(response, label => labels.push(label), {onSafety: safety => notices.push(safety)})
    .then(result => {
      completed = true;
      return result;
    });
  source.enqueue(encoder.encode(frame('progress', {stage:'understanding', safety:SAFETY})));
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(notices, [SAFETY]);
  assert.deepEqual(labels, ['Understanding your question…']);
  assert.equal(completed, false);
  source.enqueue(encoder.encode(frame('progress', {stage:'retrieving'})));
  source.enqueue(encoder.encode(frame('result', {status:200, body:{answer:`${SAFETY.answer}\n\nMore help.`}})));
  assert.equal((await (await pending).json()).answer.startsWith(SAFETY.answer), true);
  assert.equal(notices.length, 1);
});

test('malformed safety is ignored without failing the answer', async () => {
  const notices = [];
  const wire = [
    {answer: 42},
    {answer: '   '},
    {answer: 'x'.repeat(4_001)},
    'call 911',
    [SAFETY],
    {citations: SAFETY.citations},
  ].map(safety => frame('progress', {stage:'understanding', safety})).join('') +
    frame('result', {status:200, body:{answer:'Final'}});
  const response = await readChatStream(streamResponse([encoder.encode(wire)]), () => {},
    {onSafety: safety => notices.push(safety)});
  assert.deepEqual(await response.json(), {answer:'Final'});
  assert.deepEqual(notices, []);
});

test('safety links keep only https pages with a title', async () => {
  const notices = [];
  const citations = [
    SAFETY.citations[0],
    {title:'Script', url:'javascript:alert(1)'},
    {title:'Plain', url:'http://www.ramapo.edu/publicsafety/'},
    {title:'Credentials', url:'https://user:pass@example.com/'},
    {title:'', url:'https://www.ramapo.edu/'},
    {title:7, url:'https://www.ramapo.edu/'},
    {title:'Not a URL', url:'ramapo.edu'},
    null,
    {title:'Counseling', url:'https://www.ramapo.edu/counseling/', snippet:'dropped'},
  ];
  const wire = frame('progress', {stage:'understanding', safety:{answer:SAFETY.answer, citations}}) +
    frame('result', {status:200, body:{answer:'Final'}});
  await readChatStream(streamResponse([encoder.encode(wire)]), () => {}, {onSafety: safety => notices.push(safety)});
  assert.deepEqual(notices, [{answer:SAFETY.answer, citations:[
    SAFETY.citations[0],
    {title:'Counseling', url:'https://www.ramapo.edu/counseling/'},
  ]}]);
});

test('v4 Brain: the emergency steps show at once, not with the answer below them', async () => {
  // 12-23: "where is the narcan in laurel" got its call-911 block after 0.0 s, and the page threw
  // it away until the whole answer was there.
  let source;
  const response = new Response(new ReadableStream({start(controller) { source = controller; }}),
    {headers: {'content-type': 'text/event-stream'}});
  const notices = [];
  let completed = false;
  const pending = readChatStream(response, () => {}, {onSafety: safety => notices.push(safety)})
    .then(result => {
      completed = true;
      return result;
    });
  source.enqueue(encoder.encode(frame('delta', {text:SAFETY.answer}) + frame('status', {stage:'searching'})));
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(notices, [{answer:SAFETY.answer, citations:[]}]);
  assert.equal(completed, false);
  const answer = `${SAFETY.answer}\n\nA box hangs in the lobby.`;
  source.enqueue(encoder.encode(frame('status', {stage:'searching'}) +
    frame('delta', {text:'\n\nA box hangs in the lobby.'}) + frame('result', {answer, request_id:'req-1'})));
  assert.equal((await (await pending).json()).answer, answer);
  assert.equal(notices.length, 1);
});

test('v4 Brain: an ordinary answer is no emergency notice', async () => {
  const notices = [];
  for (const wire of [
    frame('status', {stage:'searching'}) + frame('delta', {text:'The gym opens at 8.'}) + frame('result', {answer:'The gym opens at 8.'}),
    // Steps alone come with their result. A notice before it would only flicker.
    frame('delta', {text:SAFETY.answer}) + frame('result', {answer:SAFETY.answer}),
  ]) {
    await readChatStream(streamResponse([encoder.encode(wire)]), () => {}, {onSafety: safety => notices.push(safety)});
  }
  assert.deepEqual(notices, []);
});

test('v4 Brain SSE status, delta, and result normalize to a JSON answer', async () => {
  const labels = [];
  const body = {
    answer: '[Registrar](https://www.ramapo.edu/registrar/)\nOffice — D-224',
    status: 'answered',
    citations: [{ id: 'c1', title: 'Registrar', url: 'https://www.ramapo.edu/registrar/' }],
    request_id: 'req-v4',
  };
  const wire =
    frame('status', { stage: 'searching' }) +
    frame('status', { stage: 'writing' }) +
    frame('delta', { text: body.answer }) +
    frame('result', body);
  const response = await readChatStream(streamResponse([encoder.encode(wire)]), (label) =>
    labels.push(label)
  );
  assert.equal(response.status, 200);
  const parsed = await response.json();
  assert.equal(parsed.requestId, 'req-v4');
  assert.equal(parsed.answer, body.answer);
  assert.deepEqual(labels, ['Fetching campus data…', 'Preparing the answer…']);
});

test('v4 Brain SSE error frames preserve HTTP status, message, and requestId', async () => {
  const wire = frame('error', {
    status_code: 429,
    detail: 'Server busy',
    request_id: 'req-429',
  });
  const response = await readChatStream(streamResponse([encoder.encode(wire)]), () => {});
  assert.equal(response.status, 429);
  const parsed = await response.json();
  assert.equal(parsed.requestId, 'req-429');
  assert.equal(parsed.error.message, 'Server busy');
  // A student over the limit is turned away before the stream starts, so this is never that.
  assert.equal(parsed.error.code, 'busy');
});

test('a wait ends after its last second, not before, and at once with Stop', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const never = new Promise(() => {});
  const stop = new AbortController();
  let ended = false;
  const tooLong = assert.rejects(within(30, never, stop.signal), ChatStreamError).then(() => { ended = true; });
  t.mock.timers.tick(29_000);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(ended, false);
  t.mock.timers.tick(1_000);
  await tooLong;

  const stopped = assert.rejects(within(30, never, stop.signal), {name: 'AbortError'});
  stop.abort();
  await stopped;
  assert.equal(await within(30, Promise.resolve('Answer'), new AbortController().signal), 'Answer');
});
