/** UI-owned wire client for the clean-room Brain. */

export interface ChatMessageInput {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatRequest {
  messages: ChatMessageInput[];
  /**
   * Earlier messages of the student's visible conversation the client left
   * out of messages. Present only when above zero, since an older Brain
   * refuses unknown fields.
   */
  omittedMessages?: number;
}

export interface ClientAbuseIdentity {
  key: string;
  signature?: string;
  /** The network address's key, for the Brain's own count of the whole site's questions. */
  networkKey?: string;
}

export const MAX_MESSAGE_LENGTH = 2_000;

export class BrainUnreachableError extends Error {
  readonly timedOut: boolean;

  constructor(cause: unknown) {
    super(`the brain service could not be reached: ${cause instanceof Error ? cause.message : cause}`);
    this.name = 'BrainUnreachableError';
    this.timedOut = cause instanceof Error && cause.name === 'TimeoutError';
  }
}

export function brainUrl(): string {
  return (process.env.BRAIN_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '');
}

export async function askBrain(
  request: ChatRequest,
  clientIdentity?: ClientAbuseIdentity,
  options?: { stream?: boolean; signal?: AbortSignal }
): Promise<Response> {
  try {
    const headers = new Headers({
      accept: options?.stream ? 'text/event-stream' : 'application/json',
      'content-type': 'application/json',
    });
    const environmentToken = (process.env.SERVICE_TOKEN || process.env.STAGING_SERVICE_TOKEN)?.trim();
    if (environmentToken) headers.set('x-rockygpt-environment-token', environmentToken);
    if (clientIdentity?.signature) {
      headers.set('x-rockygpt-client-key', clientIdentity.key);
      headers.set('x-rockygpt-client-signature', clientIdentity.signature);
      // This process's count holds only here; the Brain, one process, counts for every copy of
      // the site (rockygpt-brain api/client_limit.py).
      if (clientIdentity.networkKey) headers.set('x-rockygpt-network-key', clientIdentity.networkKey);
    }
    return await fetch(`${brainUrl()}/v1/chat`, {
      method: 'POST',
      headers,
      body: JSON.stringify(request),
      // The Brain needs at most 88 seconds: 10 for a place, 3 for its data and 75 to answer.
      signal: AbortSignal.any([AbortSignal.timeout(90_000), ...(options?.signal ? [options.signal] : [])]),
    });
  } catch (error) {
    throw new BrainUnreachableError(error);
  }
}
