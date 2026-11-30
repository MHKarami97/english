import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CONTENT_CDN_BASE,
  CONTENT_CDN_DATA_BASE,
  CONTENT_FALLBACK_BASE,
  CONTENT_FALLBACK_DATA_BASE,
  resolveBookAssetUrl,
  resolveContentUrl,
  resolveDataFileUrl,
} from '@/config/contentSource';
import { HttpContentPack } from '@/data/content/HttpContentPack';
import type { BookRef } from '@/domain/entities';
import { MediaUrlResolver } from '@/infrastructure/media/MediaUrlResolver';

const book: BookRef = { id: 'book1', title: 'Book 1', path: 'data/book1', source: 'cdn' };

describe('resolveContentUrl & resolveBookAssetUrl', () => {
  it('maps legacy book paths to the jsDelivr @main old-books base', () => {
    expect(resolveContentUrl('data/book1', 'data.json')).toBe(`${CONTENT_CDN_BASE}/book1/data.json`);
    expect(resolveContentUrl('data/book1', 'images/my pic.jpg')).toBe(
      `${CONTENT_CDN_BASE}/book1/images/my%20pic.jpg`,
    );
    expect(resolveContentUrl('data/book1', '')).toBe(`${CONTENT_CDN_BASE}/book1/`);
  });

  it('preserves absolute http(s) book paths', () => {
    expect(resolveContentUrl('https://example.com/books/b1', 'data.json')).toBe(
      'https://example.com/books/b1/data.json',
    );
  });

  it('resolves packs under @main/data and local packs against local base', () => {
    expect(resolveBookAssetUrl({ path: 'data/packs/idioms', source: 'local' }, 'data.json')).toBe(
      '/data/packs/idioms/data.json',
    );
    expect(resolveBookAssetUrl({ path: 'packs/idioms', source: 'cdn' }, 'data.json')).toBe(
      `${CONTENT_CDN_DATA_BASE}/packs/idioms/data.json`,
    );
    expect(resolveBookAssetUrl({ path: 'data/book1', source: 'cdn' }, 'data.json')).toBe(
      `${CONTENT_CDN_BASE}/book1/data.json`,
    );
    expect(resolveDataFileUrl('dictionary/en-fa.json')).toBe(
      `${CONTENT_CDN_DATA_BASE}/dictionary/en-fa.json`,
    );
  });
});

describe('MediaUrlResolver', () => {
  it('resolves audio, image, and manifest URLs to the same CDN prefix', () => {
    const resolver = new MediaUrlResolver();
    resolver.register([book]);

    const word = {
      id: 'book1:1:1',
      bookId: 'book1',
      unitId: 'book1:1',
      order: 1,
      word: 'apple',
      ipa: '',
      pos: '',
      posTags: [],
      definition: '',
      exampleSegments: [],
      translationFa: '',
      image: '21986.jpg',
      sound: '21986.mp3',
    };

    expect(resolver.bookPrefix('book1')).toBe(`${CONTENT_CDN_BASE}/book1/`);
    expect(resolver.audio(word)).toBe(`${CONTENT_CDN_BASE}/book1/audio/21986.mp3`);
    expect(resolver.wordImage(word)).toBe(`${CONTENT_CDN_BASE}/book1/images/21986.jpg`);
    expect(resolver.fileUrl('book1', 'audio/21986.mp3')).toBe(resolver.audio(word));
  });
});

describe('HttpContentPack', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('loads data.json from the primary CDN and computes hash', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ flashcard: [] }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const pack = new HttpContentPack(book);
    const loaded = await pack.load();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(`${CONTENT_CDN_BASE}/book1/data.json`, { signal: undefined });
    expect(loaded.raw).toEqual({ flashcard: [] });
    expect(loaded.hash.length).toBeGreaterThan(0);
  });

  it('falls back to GitHub Pages when the CDN request fails', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error('network error'))
      .mockResolvedValueOnce(new Response(JSON.stringify({ flashcard: [] }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const pack = new HttpContentPack(book);
    const loaded = await pack.load();

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenNthCalledWith(1, `${CONTENT_CDN_BASE}/book1/data.json`, { signal: undefined });
    expect(fetchMock).toHaveBeenNthCalledWith(2, `${CONTENT_FALLBACK_BASE}/book1/data.json`, { signal: undefined });
    expect(loaded.raw).toEqual({ flashcard: [] });
  });

  it('loads packs from CDN data base with fallback', async () => {
    const idiomsPack: BookRef = { id: 'idioms', title: 'Idioms', path: 'packs/idioms', source: 'cdn' };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('not found', { status: 404 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ flashcard: [] }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const pack = new HttpContentPack(idiomsPack);
    await pack.load();

    expect(fetchMock).toHaveBeenNthCalledWith(1, `${CONTENT_CDN_DATA_BASE}/packs/idioms/data.json`, { signal: undefined });
    expect(fetchMock).toHaveBeenNthCalledWith(2, `${CONTENT_FALLBACK_DATA_BASE}/packs/idioms/data.json`, { signal: undefined });
  });

  it('falls back to CDN even if a cached book ref has stale local source', async () => {
    const staleLocalPack: BookRef = { id: 'idioms', title: 'Idioms', path: 'data/packs/idioms', source: 'local' };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('not found', { status: 404 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ flashcard: [] }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const pack = new HttpContentPack(staleLocalPack);
    await pack.load();

    expect(fetchMock).toHaveBeenNthCalledWith(1, '/data/packs/idioms/data.json', { signal: undefined });
    expect(fetchMock).toHaveBeenNthCalledWith(2, `${CONTENT_CDN_DATA_BASE}/packs/idioms/data.json`, { signal: undefined });
  });
});
