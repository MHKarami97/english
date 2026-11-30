import type { BookRef } from '@/domain/entities';

export const CONTENT_CDN_ORIGIN = 'https://cdn.jsdelivr.net';
export const CONTENT_CDN_DATA_PREFIX = '/gh/MHKarami97/english-word@main/data';
export const CONTENT_CDN_DATA_BASE = `${CONTENT_CDN_ORIGIN}${CONTENT_CDN_DATA_PREFIX}`;
export const CONTENT_CDN_PATH_PREFIX = `${CONTENT_CDN_DATA_PREFIX}/old-books`;
export const CONTENT_CDN_BASE = `${CONTENT_CDN_ORIGIN}${CONTENT_CDN_PATH_PREFIX}`;

export const CONTENT_FALLBACK_ORIGIN = 'https://mhkarami97.github.io';
export const CONTENT_FALLBACK_DATA_BASE = `${CONTENT_FALLBACK_ORIGIN}/english-word/data`;
export const CONTENT_FALLBACK_BASE = `${CONTENT_FALLBACK_DATA_BASE}/old-books`;

const HTTP_URL = /^https?:\/\//i;

function encodePathSegments(relativePath: string): string {
  return relativePath
    .split('/')
    .filter((segment) => segment.length > 0)
    .map(encodeURIComponent)
    .join('/');
}

/**
 * Resolves a book-relative asset path (e.g. `data.json`, `images/1.jpg`) against the configured
 * CDN base URL while preserving absolute `http(s)` book paths.
 */
export function resolveContentUrl(
  bookPath: string,
  relativePath = '',
  baseUrl: string = CONTENT_CDN_BASE,
): string {
  const cleanBook = bookPath.replace(/^\/+|\/+$/g, '');
  const cleanRelative = encodePathSegments(relativePath);
  const suffix = cleanRelative ? `/${cleanRelative}` : '/';

  if (HTTP_URL.test(bookPath)) {
    return `${bookPath.replace(/\/+$/g, '')}${suffix}`;
  }

  const normalizedBook = cleanBook.replace(/^data\//, '');
  const normalizedBase = baseUrl.replace(/\/+$/g, '');
  return `${normalizedBase}/${normalizedBook}${suffix}`;
}

/** Resolves a path relative to the data root (e.g. `stories/index.json` or `dictionary/en-fa.json`). */
export function resolveDataFileUrl(
  relativePath: string,
  baseUrl: string = CONTENT_CDN_DATA_BASE,
): string {
  const normalizedBase = baseUrl.replace(/\/+$/g, '');
  const clean = encodePathSegments(relativePath);
  return clean ? `${normalizedBase}/${clean}` : `${normalizedBase}/`;
}

/**
 * Resolves a content file for a BookRef:
 * - `source === 'local'` resolves under the app's own `/data/` root.
 * - `packs/...`, `old-books/...`, `2nd-edition/...` resolve directly under `cdnDataBase` (`.../data/...`).
 * - legacy `data/book1` resolves under `.../data/old-books/book1`.
 */
export function resolveBookAssetUrl(
  book: Pick<BookRef, 'path' | 'source'>,
  relativePath = '',
  cdnDataBase: string = CONTENT_CDN_DATA_BASE,
  localBase = '/',
): string {
  if (HTTP_URL.test(book.path)) {
    return resolveContentUrl(book.path, relativePath);
  }
  const cleanBook = book.path.replace(/^\/+|\/+$/g, '');
  if (book.source === 'local') {
    const cleanRelative = encodePathSegments(relativePath);
    const suffix = cleanRelative ? `/${cleanRelative}` : '/';
    const prefix = localBase.endsWith('/') ? localBase : `${localBase}/`;
    return `${prefix}${cleanBook}${suffix}`;
  }

  const dataRelative = cleanBook.startsWith('data/')
    ? `old-books/${cleanBook.slice('data/'.length)}`
    : cleanBook;
  const cleanRelative = encodePathSegments(relativePath);
  const suffix = cleanRelative ? `/${cleanRelative}` : '/';
  return `${cdnDataBase.replace(/\/+$/g, '')}/${dataRelative}${suffix}`;
}

export async function fetchWithDataFallback(
  relativePath: string,
  primaryBase: string = CONTENT_CDN_DATA_BASE,
  fallbackBase: string | null = CONTENT_FALLBACK_DATA_BASE,
  signal?: AbortSignal,
): Promise<Response> {
  const primaryUrl = resolveDataFileUrl(relativePath, primaryBase);
  const canFallback = Boolean(fallbackBase) && fallbackBase !== primaryBase;
  try {
    const response = await fetch(primaryUrl, { signal });
    if (response.ok) return response;
    if (!canFallback) {
      throw new Error(`Request failed for ${relativePath} (HTTP ${response.status})`);
    }
  } catch (error) {
    if (signal?.aborted || !canFallback) throw error;
  }

  const fallbackUrl = resolveDataFileUrl(relativePath, fallbackBase!);
  const fallbackResponse = await fetch(fallbackUrl, { signal });
  if (!fallbackResponse.ok) {
    throw new Error(`Request failed for ${relativePath} (HTTP ${fallbackResponse.status})`);
  }
  return fallbackResponse;
}
