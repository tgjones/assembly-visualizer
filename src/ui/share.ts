const toB64 = (b: Uint8Array): string => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64 = (s: string): Uint8Array => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

async function pipe(data: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Response(new Blob([data as BlobPart]).stream().pipeThrough(stream));
  return new Uint8Array(await out.arrayBuffer());
}

export interface Shared {
  code: string;
  setup: string;
}

export async function encodeShare(s: Shared): Promise<string> {
  const raw = new TextEncoder().encode(JSON.stringify(s));
  return 'v1=' + toB64(await pipe(raw, new CompressionStream('deflate-raw')));
}

export async function decodeShare(hash: string): Promise<Shared | null> {
  const m = hash.replace(/^#/, '').match(/^v1=(.+)$/);
  if (!m) return null;
  try {
    const raw = await pipe(fromB64(m[1]), new DecompressionStream('deflate-raw'));
    const s = JSON.parse(new TextDecoder().decode(raw)) as Shared;
    return typeof s.code === 'string' && typeof s.setup === 'string' ? s : null;
  } catch {
    return null;
  }
}
