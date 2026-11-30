export const CONTENT_CDN_ORIGIN = 'https://cdn.jsdelivr.net';
export const CONTENT_CDN_PATH_PREFIX = '/gh/MHKarami97/english-word@master/data/old-books';
export const CONTENT_CDN_BASE = `${CONTENT_CDN_ORIGIN}${CONTENT_CDN_PATH_PREFIX}`;
export const CONTENT_FALLBACK_BASE = 'https://mhkarami97.github.io/english-word/data/old-books';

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
