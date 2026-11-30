import { CONTENT_CDN_DATA_BASE, CONTENT_FALLBACK_DATA_BASE, resolveBookAssetUrl } from '@/config/contentSource';
import type { ContentPack, LoadedContent } from '@/domain/contracts';
import type { BookRef } from '@/domain/entities';
import type { RawBookData } from '@/domain/raw';

async function hashText(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  if (globalThis.crypto?.subtle) {
    const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
  }
  // Insecure contexts have no SubtleCrypto; FNV-1a is enough for change detection.
  let hash = 0x811c9dc5;
  for (const byte of bytes) hash = Math.imul(hash ^ byte, 0x01000193) >>> 0;
  return `fnv-${hash.toString(16)}`;
}

export class HttpContentPack implements ContentPack {
  constructor(
    readonly book: BookRef,
    private readonly contentBase: string = CONTENT_CDN_DATA_BASE,
    private readonly fallbackBase: string | null = CONTENT_FALLBACK_DATA_BASE,
    private readonly localBase: string = typeof import.meta !== 'undefined' ? (import.meta.env?.BASE_URL ?? '/') : '/',
  ) {}

  async load(signal?: AbortSignal): Promise<LoadedContent> {
    const response = await this.fetchWithFallback(signal);
    const text = await response.text();
    return { raw: JSON.parse(text) as RawBookData, hash: await hashText(text) };
  }

  private async fetchWithFallback(signal?: AbortSignal): Promise<Response> {
    const primaryUrl = resolveBookAssetUrl(this.book, 'data.json', this.contentBase, this.localBase);
    const fallbackUrls: string[] = [];
    if (this.book.source === 'local') {
      const normalizedBook = { ...this.book, source: 'cdn' as const, path: this.book.path.replace(/^data\/(?=packs\/)/, '') };
      fallbackUrls.push(resolveBookAssetUrl(normalizedBook, 'data.json', this.contentBase, this.localBase));
    }
    if (this.fallbackBase && this.fallbackBase !== this.contentBase) {
      const normalizedBook = this.book.source === 'local'
        ? { ...this.book, source: 'cdn' as const, path: this.book.path.replace(/^data\/(?=packs\/)/, '') }
        : this.book;
      fallbackUrls.push(resolveBookAssetUrl(normalizedBook, 'data.json', this.fallbackBase, this.localBase));
    }

    let lastStatus = 0;
    try {
      const response = await fetch(primaryUrl, { signal });
      if (response.ok) return response;
      lastStatus = response.status;
      if (fallbackUrls.length === 0) {
        throw new Error(`Could not load ${this.book.id} (HTTP ${response.status})`);
      }
    } catch (error) {
      if (signal?.aborted || fallbackUrls.length === 0) {
        throw error;
      }
    }

    for (const url of fallbackUrls) {
      try {
        const res = await fetch(url, { signal });
        if (res.ok) return res;
        lastStatus = res.status;
      } catch (error) {
        if (signal?.aborted) throw error;
      }
    }
    throw new Error(`Could not load ${this.book.id} (HTTP ${lastStatus || 0})`);
  }
}
