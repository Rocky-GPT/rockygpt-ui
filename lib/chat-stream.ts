import { APP_NAME } from './app-name.ts';

/** Public operation labels, not model reasoning or an estimated timer sequence. */
export const CHAT_PROGRESS_LABELS: Record<string, string> = {
  connecting: `Connecting to ${APP_NAME}…`,
  understanding: 'Understanding your question…',
  retrieving: 'Fetching campus data…',
  calculating: 'Calculating…',
  composing: 'Preparing the answer…',
  reviewing: 'Checking the answer…',
};

const TOPICS: Record<string, string> = {
  documents: 'Ramapo’s pages', critical_facts: 'published campus facts',
  contacts: 'campus contact details', campus_hours: 'campus opening hours',
  dining_hours: 'dining hours', menu: 'menu items', calendar: 'academic dates',
  events: 'campus events', clubs: 'student organizations', programs: 'academic programs',
  program_requirements: 'program requirements', courses: 'course information',
  faculty: 'faculty information', shuttle: 'shuttle schedules',
};
const MEALS: Record<string, string> = {
  breakfast: 'breakfast', brunch: 'brunch', lunch: 'lunch', dinner: 'dinner', latenight: 'late-night',
};
const OPERATIONS: Record<string, string> = {
  sum: 'Adding the selected values.', difference: 'Finding the difference between the selected values.',
  mean: 'Finding the average of the selected values.', minimum: 'Finding the lowest selected value.',
  maximum: 'Finding the highest selected value.', sort: 'Putting the selected values in order.',
  count: 'Counting the matching records.', duration: 'Calculating the time between the selected times.',
  compare_times: 'Comparing the selected times.', departures: 'Comparing scheduled departures with the requested time.',
};

function displayDate(value: unknown): string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return '';
  const date = new Date(`${value}T12:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) return '';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

/** Render only known operation metadata and titles of college pages, never text of the AI. */
export function progressDetail(payload: Record<string, unknown>): string {
  if (payload.stage === 'connecting') return `Sending your question to ${APP_NAME}.`;
  if (payload.stage === 'understanding') return 'Reading your question and the conversation so far.';
  if (payload.stage === 'calculating') {
    return typeof payload.operation === 'string' && Object.hasOwn(OPERATIONS, payload.operation)
      ? OPERATIONS[payload.operation] : 'Working through the selected numbers and times.';
  }
  const subjects = Array.isArray(payload.subjects) ? payload.subjects : [];
  const descriptions = subjects.slice(0, 8).flatMap((subject: unknown) => {
    if (!subject || typeof subject !== 'object') return [];
    const item = subject as Record<string, unknown>;
    if (typeof item.topic !== 'string' || !Object.hasOwn(TOPICS, item.topic)) return [];
    let name = TOPICS[item.topic];
    if (item.topic === 'menu' && typeof item.meal === 'string' && Object.hasOwn(MEALS, item.meal)) {
      name = `${MEALS[item.meal]} ${name}`;
    }
    const from = displayDate(item.date_from);
    const to = displayDate(item.date_to);
    if (from) name += ` (${from}${to && to !== from ? ` – ${to}` : ''})`;
    return [name];
  });
  const unique = [...new Set(descriptions)];
  const subject = unique.slice(0, 2).join(' and ') + (unique.length > 2 ? ' and related information' : '');
  if (payload.stage === 'retrieving') {
    // v4 names the page that it has open. The title comes from the campus data.
    const page = typeof payload.page === 'string' ? payload.page.trim().slice(0, 120) : '';
    if (page) return `Reading “${page}”.`;
    if (subject === TOPICS.documents) return `Searching ${subject}.`;
    return subject ? `Looking up ${subject}.` : 'Reading the selected campus sources.';
  }
  if (payload.stage === 'composing') return subject ? `Putting together the response about ${subject}.` : 'Putting together a response to your question.';
  if (payload.stage === 'reviewing') return subject ? `Checking claims about ${subject} against the retrieved sources.` : 'Checking the response against the available information.';
  return '';
}

export class ChatStreamError extends Error {
  constructor() {
    super('The connection ended before an answer arrived. Please try again.');
    this.name = 'ChatStreamError';
  }
}

/**
 * Waits for `work`, but not without end. Only seconds in which the page is awake count, so a
 * phone that was put away for five minutes still shows the answer that came in the meantime.
 */
export async function within<T>(seconds: number, work: Promise<T>, signal: AbortSignal): Promise<T> {
  let clock: ReturnType<typeof setInterval> | undefined;
  const tooLong = new Promise<never>((_, giveUp) => {
    clock = setInterval(() => {
      seconds -= 1;
      if (seconds <= 0) giveUp(new ChatStreamError());
    }, 1000);
    signal.addEventListener('abort', () => giveUp(signal.reason));
  });
  try {
    return await Promise.race([work, tooLong]);
  } finally {
    clearInterval(clock);
  }
}

/** Code-written emergency guidance the Brain sends as soon as it detects danger. */
export interface ChatSafety {
  answer: string;
  citations: { id?: string; title: string; url: string }[];
}

const MAX_SAFETY_CHARACTERS = 4_000;

function safetyLink(value: unknown): ChatSafety['citations'] {
  if (!value || typeof value !== 'object') return [];
  const item = value as Record<string, unknown>;
  if (typeof item.title !== 'string' || !item.title.trim() || typeof item.url !== 'string') return [];
  try {
    const url = new URL(item.url);
    if (url.protocol !== 'https:' || url.username || url.password) return [];
  } catch {
    return [];
  }
  return [{ ...(typeof item.id === 'string' ? { id: item.id } : {}), title: item.title.trim(), url: item.url }];
}

/**
 * The call-911 block used to reach the student only with the final answer,
 * after retrieval, drafting and review: 29 s on Q30 (09-29). Anything that is
 * not exactly the expected shape is ignored rather than failing the answer.
 */
function readSafety(value: unknown): ChatSafety | null {
  if (!value || typeof value !== 'object') return null;
  const safety = value as Record<string, unknown>;
  if (typeof safety.answer !== 'string') return null;
  const answer = safety.answer.trim();
  if (!answer || answer.length > MAX_SAFETY_CHARACTERS) return null;
  const citations = Array.isArray(safety.citations) ? safety.citations.flatMap(safetyLink).slice(0, 8) : [];
  return { answer, citations };
}

/** Draft previews are separate from the final response and only appear during review. */
export async function readChatStream(
  response: Response,
  onProgress: (label: string, detail: string, draft: string) => void,
  options?: { onSafety?: (safety: ChatSafety) => void }
): Promise<Response> {
  if (!response.ok || !response.headers.get('content-type')?.includes('text/event-stream')) {
    return response;
  }
  if (!response.body) throw new ChatStreamError();
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let text = '';
  try {
    while (true) {
      const { value, done } = await reader.read();
      buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
      if (buffer.length > 1_000_000) throw new ChatStreamError();
      let boundary: RegExpExecArray | null;
      while ((boundary = /\r?\n\r?\n/.exec(buffer))) {
        const frame = buffer.slice(0, boundary.index);
        buffer = buffer.slice(boundary.index + boundary[0].length);
        let event = '';
        const lines: string[] = [];
        for (const line of frame.split(/\r?\n/)) {
          if (line.startsWith('event:')) event = line.slice(6).trim();
          if (line.startsWith('data:')) lines.push(line.slice(5).trimStart());
        }
        if (
          !lines.length ||
          (event !== 'progress' &&
            event !== 'status' &&
            event !== 'delta' &&
            event !== 'result' &&
            event !== 'error')
        ) {
          continue;
        }
        const data: unknown = JSON.parse(lines.join('\n'));
        if (!data || typeof data !== 'object') throw new ChatStreamError();
        const payload = data as Record<string, unknown>;
        if (event === 'delta') {
          if (typeof payload.text === 'string') text += payload.text;
        } else if (event === 'progress') {
          const safety = readSafety(payload.safety);
          if (safety) options?.onSafety?.(safety);
          if (typeof payload.stage === 'string' && Object.hasOwn(CHAT_PROGRESS_LABELS, payload.stage)) {
            const draft = payload.stage === 'reviewing' && typeof payload.draft === 'string'
              ? payload.draft.slice(0, 72000).trim() : '';
            onProgress(CHAT_PROGRESS_LABELS[payload.stage], progressDetail(payload), draft);
          }
        } else if (event === 'status') {
          // v4 sends only text that may be shown, and an answer comes whole, right before the
          // result. Text with more work after it is the call-911 block. It was thrown away, so
          // "where is the narcan" got it only with the answer (12-22 to 12-23).
          const safety = readSafety({ answer: text });
          text = '';
          if (safety) options?.onSafety?.(safety);
          const mappedStage =
            payload.stage === 'searching'
              ? 'retrieving'
              : payload.stage === 'writing'
                ? 'composing'
                : null;
          if (mappedStage) {
            onProgress(
              CHAT_PROGRESS_LABELS[mappedStage],
              progressDetail({ stage: mappedStage }),
              ''
            );
          }
        } else {
          const headers = new Headers({ 'content-type': 'application/json' });
          // The page reads Retry-After for a 429's cooldown and retry timer; the
          // rebuilt response used to keep only the request id, so a streamed limit
          // lost it (09-29).
          for (const name of ['x-request-id', 'retry-after']) {
            const value = response.headers.get(name);
            if (value) headers.set(name, value);
          }
          if (event === 'error') {
            const errorStatus =
              typeof payload.status_code === 'number' &&
              Number.isInteger(payload.status_code) &&
              payload.status_code >= 400 &&
              payload.status_code <= 599
                ? payload.status_code
                : 500;
            const errorBody = {
              ...(typeof payload.request_id === 'string' ? { requestId: payload.request_id } : {}),
              error: {
                // The chat limit answers before the stream starts. A 429 in it means that all
                // places are taken, and that is not this student's doing.
                code: errorStatus === 429 ? 'busy' : 'UPSTREAM_ERROR',
                message: typeof payload.detail === 'string' ? payload.detail : 'Request failed.',
                retryable: true,
              },
            };
            return new Response(JSON.stringify(errorBody), { status: errorStatus, headers });
          }
          if (
            typeof payload.status === 'number' &&
            Number.isInteger(payload.status) &&
            payload.status >= 200 &&
            payload.status <= 599 &&
            payload.status !== 204 &&
            payload.status !== 205 &&
            payload.status !== 304 &&
            payload.body &&
            typeof payload.body === 'object'
          ) {
            return new Response(JSON.stringify(payload.body), { status: payload.status, headers });
          }
          if (typeof payload.answer === 'string') {
            const normalized = {
              ...payload,
              ...(typeof payload.request_id === 'string' && !payload.requestId
                ? { requestId: payload.request_id }
                : {}),
            };
            return new Response(JSON.stringify(normalized), { status: 200, headers });
          }
          throw new ChatStreamError();
        }
      }
      if (done) throw new ChatStreamError();
    }
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') throw error;
    throw new ChatStreamError();
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}
