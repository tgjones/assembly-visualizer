const toB64 = (b: Uint8Array): string => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64 = (s: string): Uint8Array => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

async function pipe(data: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Response(new Blob([data as BlobPart]).stream().pipeThrough(stream));
  return new Uint8Array(await out.arrayBuffer());
}

export interface Shared {
  code: string;
  /** How many instructions had run; absent at the start. A run is deterministic, so replaying them restores the state. */
  step?: number;
}

/** The part of a link that holds the code. Compressing takes a moment, so it is made ahead of any use. */
export async function encodeCode(code: string): Promise<string> {
  const raw = new TextEncoder().encode(JSON.stringify({ code }));
  return 'v1=' + toB64(await pipe(raw, new CompressionStream('deflate-raw')));
}

/** A whole link's hash. The step stays outside the compressed part, so that this needs no waiting. */
export const shareHash = (encodedCode: string, step: number): string => (step ? `${encodedCode}&step=${step}` : encodedCode);

export async function decodeShare(hash: string): Promise<Shared | null> {
  const m = hash.replace(/^#/, '').match(/^v1=([^&]+)(?:&step=(\d+))?$/);
  if (!m) return null;
  try {
    const raw = await pipe(fromB64(m[1]), new DecompressionStream('deflate-raw'));
    const s = JSON.parse(new TextDecoder().decode(raw)) as Shared;
    if (typeof s.code !== 'string') return null;
    const step = Number(m[2]);
    return Number.isSafeInteger(step) && step > 0 ? { code: s.code, step } : { code: s.code };
  } catch {
    return null;
  }
}
