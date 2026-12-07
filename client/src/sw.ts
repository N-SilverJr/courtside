/// <reference lib="webworker" />
import { CacheableResponsePlugin } from 'workbox-cacheable-response';
import { clientsClaim } from 'workbox-core';
import { ExpirationPlugin } from 'workbox-expiration';
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { NetworkFirst } from 'workbox-strategies';

declare const self: ServiceWorkerGlobalScope & { __WB_MANIFEST: Array<{ url: string; revision: string | null }> };

/*
 * CourtSide service worker.
 * - App shell (JS/CSS/fonts/icons) is precached, so the app opens offline.
 * - Sports data: network first; if the network fails, the last saved copy is
 *   served and tagged with X-CourtSide-Offline so the UI says "saved data".
 *   Saved games keep their original fetchedAt, so the client's stale-data
 *   rule stops them from ever being shown as live.
 * - Account data (/api/user/*) and provider probes are never cached.
 */

precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();

// SPA navigations → cached index.html (works offline). Never for /api.
registerRoute(new NavigationRoute(createHandlerBoundToURL('/index.html'), { denylist: [/^\/api\//] }));

const OFFLINE_HEADER = 'X-CourtSide-Offline';

const markOffline = {
  cachedResponseWillBeUsed: async ({ cachedResponse }: { cachedResponse?: Response }) => {
    if (!cachedResponse) return cachedResponse;
    const headers = new Headers(cachedResponse.headers);
    headers.set(OFFLINE_HEADER, '1');
    return new Response(await cachedResponse.blob(), { status: cachedResponse.status, statusText: cachedResponse.statusText, headers });
  },
};

/** A gateway error means the API is unreachable (down, or a free host waking up): use the saved copy. */
const gatewayErrorsAreFailures = {
  fetchDidSucceed: async ({ response }: { response: Response }) => {
    if (response.status === 502 || response.status === 503 || response.status === 504) {
      throw new Error(`Gateway error ${response.status}`);
    }
    return response;
  },
};

const isCacheableApi = (url: URL) =>
  url.origin === self.location.origin &&
  url.pathname.startsWith('/api/') &&
  !url.pathname.startsWith('/api/user/') &&
  !url.pathname.startsWith('/api/providers');

registerRoute(
  ({ url, request }) => request.method === 'GET' && isCacheableApi(url),
  new NetworkFirst({
    cacheName: 'courtside-api',
    networkTimeoutSeconds: 8,
    plugins: [
      new CacheableResponsePlugin({ statuses: [200] }),
      new ExpirationPlugin({ maxEntries: 250, maxAgeSeconds: 7 * 24 * 60 * 60, purgeOnQuotaError: true }),
      gatewayErrorsAreFailures,
      markOffline,
    ],
  }),
);

// The page asks before activating an update, so a new version never swaps in mid-use.
self.addEventListener('message', (event) => {
  if ((event.data as { type?: string } | null)?.type === 'SKIP_WAITING') void self.skipWaiting();
});
clientsClaim();
