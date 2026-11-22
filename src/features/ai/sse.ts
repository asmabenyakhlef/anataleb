/** Minimal Server-Sent Events parser over a stream of text chunks (chunks may split lines anywhere). */
export interface SSEMessage {
  event: string;
  data: string;
}

export async function* parseSSE(chunks: AsyncIterable<string>): AsyncIterable<SSEMessage> {
  let buffer = '';
  let event = 'message';
  let data: string[] = [];

  const dispatch = (): SSEMessage | null => {
    const msg = data.length > 0 ? { event, data: data.join('\n') } : null;
    event = 'message';
    data = [];
    return msg;
  };

  for await (const chunk of chunks) {
    buffer += chunk;
    let nl: number;
    while ((nl = buffer.search(/\r?\n/)) !== -1) {
      const line = buffer.slice(0, nl);
      buffer = buffer.slice(buffer[nl] === '\r' ? nl + 2 : nl + 1);
      if (line === '') {
        const msg = dispatch();
        if (msg) yield msg;
      } else if (line.startsWith(':')) {
        // comment / keep-alive
      } else {
        const colon = line.indexOf(':');
        const field = colon === -1 ? line : line.slice(0, colon);
        const value = colon === -1 ? '' : line.slice(colon + 1).replace(/^ /, '');
        if (field === 'event') event = value;
        else if (field === 'data') data.push(value);
      }
    }
  }
  if (buffer.length > 0 && buffer.startsWith('data:')) data.push(buffer.slice(5).replace(/^ /, ''));
  const last = dispatch();
  if (last) yield last;
}
