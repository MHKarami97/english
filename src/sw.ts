/// <reference lib="webworker" />
import { clientsClaim } from 'workbox-core';
import type { RouteHandlerCallback } from 'workbox-core';
import { CacheableResponsePlugin } from 'workbox-cacheable-response';
import { ExpirationPlugin } from 'workbox-expiration';
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching';
import { createPartialResponse, RangeRequestsPlugin } from 'workbox-range-requests';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { CacheFirst, NetworkOnly, StaleWhileRevalidate } from 'workbox-strategies';
import { APP_CACHE_PREFIX, CURRENT_CACHES, CacheName, DOWNLOAD_REQUEST_HEADER } from './config/cacheNames';
import { CONTENT_CDN_ORIGIN, CONTENT_FALLBACK_ORIGIN } from './config/contentSource';

declare let self: ServiceWorkerGlobalScope;

const ASSET_DOMAIN = new URL(CONTENT_CDN_ORIGIN).hostname;
const FALLBACK_DOMAIN = new URL(CONTENT_FALLBACK_ORIGIN).hostname;

const CDN_DATA_PREFIX = /^\/gh\/MHKarami97\/english-word@[^/]+\/data/;
const FALLBACK_DATA_PREFIX = /^\/english-word\/data/;
const AUDIO_PATH = new RegExp(`${CDN_DATA_PREFIX.source}\\/(?:old-books|2nd-edition)\\/[^/]+\\/audio\\/.+\\.(mp3|ogg|m4a|wav)$`, 'i');
const IMAGE_PATH = new RegExp(`${CDN_DATA_PREFIX.source}\\/(?:old-books|2nd-edition)\\/[^/]+\\/images\\/.+\\.(jpe?g|png|webp|avif|gif|svg)$`, 'i');
const LOCAL_CONTENT_PATH = /^\/data\/(books\.json|packs\/[^/]+\/(data|media-manifest)\.json|stories\/.+\.json|dictionary\/.+\.json)$/;
const CONTENT_JSON_SUFFIX = '\\/(?:(?:old-books|2nd-edition)\\/[^/]+\\/(?:data|media-manifest)|packs\\/[^/]+\\/(?:data|media-manifest)|stories\\/.+|dictionary\\/.+)\\.json$';
const CDN_CONTENT_PATH = new RegExp(`${CDN_DATA_PREFIX.source}${CONTENT_JSON_SUFFIX}`);
const FALLBACK_CONTENT_PATH = new RegExp(`${FALLBACK_DATA_PREFIX.source}${CONTENT_JSON_SUFFIX}`);

const THIRTY_DAYS = 60 * 60 * 24 * 30;

cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST);
clientsClaim();

self.addEventListener('message', (event) => {
  if ((event.data as { type?: string } | undefined)?.type === 'SKIP_WAITING') void self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(deleteObsoleteCaches());
});

async function deleteObsoleteCaches(): Promise<void> {
  const keep = new Set<string>(CURRENT_CACHES);
  const names = await caches.keys();
  await Promise.all(names.filter((name) => name.startsWith(APP_CACHE_PREFIX) && !keep.has(name)).map((name) => caches.delete(name)));
}

// 1. Network Only for explicit bulk downloads (DownloadManager writes to CacheName.media directly)
registerRoute(({ request }) => request.headers.has(DOWNLOAD_REQUEST_HEADER), new NetworkOnly());

// 2. Audio Cache (Explicit downloads first, otherwise bounded opportunistic cache)
const playedAudio = new CacheFirst({
  cacheName: CacheName.audioOpportunistic,
  plugins: [
    new RangeRequestsPlugin(),
    new CacheableResponsePlugin({ statuses: [0, 200] }),
    new ExpirationPlugin({ maxEntries: 500, maxAgeSeconds: THIRTY_DAYS, purgeOnQuotaError: true }),
  ],
});

const audioHandler: RouteHandlerCallback = async (options) => {
  const downloads = await caches.open(CacheName.media);
  const downloaded = await downloads.match(options.request.url);
  if (downloaded) {
    return options.request.headers.has('range') ? createPartialResponse(options.request, downloaded) : downloaded;
  }
  return playedAudio.handle(options);
};

registerRoute(
  ({ url }) => url.hostname === ASSET_DOMAIN && AUDIO_PATH.test(url.pathname),
  audioHandler,
);

// 3. Images Cache (Explicit downloads first, otherwise bounded opportunistic cache)
const viewedImages = new CacheFirst({
  cacheName: CacheName.imagesOpportunistic,
  plugins: [
    new CacheableResponsePlugin({ statuses: [0, 200] }),
    new ExpirationPlugin({ maxEntries: 1000, maxAgeSeconds: THIRTY_DAYS, purgeOnQuotaError: true }),
  ],
});

const imageHandler: RouteHandlerCallback = async (options) => {
  const downloads = await caches.open(CacheName.media);
  return (await downloads.match(options.request.url)) ?? viewedImages.handle(options);
};

registerRoute(
  ({ url }) => url.hostname === ASSET_DOMAIN && IMAGE_PATH.test(url.pathname),
  imageHandler,
);

// 4. Content (JSON) Cache: instant cached response + background revalidation
registerRoute(
  ({ url, sameOrigin }) => sameOrigin && LOCAL_CONTENT_PATH.test(url.pathname),
  new StaleWhileRevalidate({
    cacheName: CacheName.content,
    plugins: [
      new CacheableResponsePlugin({ statuses: [200] }),
      new ExpirationPlugin({ maxEntries: 150, maxAgeSeconds: THIRTY_DAYS }),
    ],
  }),
);

registerRoute(
  ({ url }) =>
    (url.hostname === ASSET_DOMAIN && CDN_CONTENT_PATH.test(url.pathname)) ||
    (url.hostname === FALLBACK_DOMAIN && FALLBACK_CONTENT_PATH.test(url.pathname)),
  new StaleWhileRevalidate({
    cacheName: CacheName.content,
    plugins: [
      new CacheableResponsePlugin({ statuses: [200] }),
      new ExpirationPlugin({ maxEntries: 180, maxAgeSeconds: THIRTY_DAYS }),
    ],
  }),
);

// 5. App Shell Navigation
registerRoute(
new NavigationRoute(createHandlerBoundToURL('/index.html'), {
  denylist: [
    /^\/data\//,
    /^\/\.well-known\//,
    /\/[^/?]+\.[a-z0-9]+$/i,
  ],
}),
);