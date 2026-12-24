// A save as a link: compressed into the part of the address after '#', which browsers
// never send to a server. Opening it offers to load that save.

import { exportSave } from './rules/save.ts';
import type { SaveEnvelope } from './rules/save.ts';

const KEY = '#save=';

const toUrl = (bytes: Uint8Array): string => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromUrl = (text: string): Uint8Array<ArrayBuffer> => {
  const raw = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
};

async function pipe(bytes: Uint8Array<ArrayBuffer>, through: CompressionStream | DecompressionStream): Promise<Uint8Array<ArrayBuffer>> {
  const stream = new Blob([bytes]).stream().pipeThrough(through);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function encodeSave(envelope: SaveEnvelope, build: string): Promise<string> {
  const text = JSON.stringify(JSON.parse(exportSave(envelope, build)));
  return toUrl(await pipe(new TextEncoder().encode(text) as Uint8Array<ArrayBuffer>, new CompressionStream('deflate-raw')));
}

/** The exported save text inside a link, or null when there is none or it is damaged. */
export async function decodeSave(code: string): Promise<string | null> {
  try {
    return new TextDecoder().decode(await pipe(fromUrl(code), new DecompressionStream('deflate-raw')));
  } catch {
    return null;
  }
}

export const saveLink = (base: string, code: string): string => `${base}${KEY}${code}`;
export const codeInHash = (hash: string): string | null => (hash.startsWith(KEY) ? hash.slice(KEY.length) : null);
