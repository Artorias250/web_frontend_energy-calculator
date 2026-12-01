import { clientsClaim } from 'workbox-core';
import { precacheAndRoute, cleanupOutdatedCaches, createHandlerBoundToURL, matchPrecache } from 'workbox-precaching';
import { registerRoute, NavigationRoute } from 'workbox-routing';
import { createPartialResponse } from 'workbox-range-requests';

self.skipWaiting();
clientsClaim();
cleanupOutdatedCaches();
const scope = new URL(self.registration.scope).pathname;

// Видео precache хранится целиком; браузеру возвращается нужный Range, в том числе офлайн.
// Этот обработчик регистрируется раньше общего precache-маршрута.
registerRoute(({ url, request }) => url.pathname.endsWith('.mp4')
  && url.origin === self.location.origin && url.pathname.startsWith(`${scope}media/`),
  async ({ request }) => {
    const cached = await matchPrecache(request.url);
    if (!cached) return fetch(request);
    return request.headers.has('range') ? createPartialResponse(request, cached) : cached;
  });
precacheAndRoute(self.__WB_MANIFEST);
registerRoute(new NavigationRoute(createHandlerBoundToURL(`${scope}index.html`), {
  denylist: [/^\/api(?:\/|$)/, /^\/s3(?:\/|$)/],
}));
// API, сессии, ответы входа и файлы /s3 здесь не кешируются.
