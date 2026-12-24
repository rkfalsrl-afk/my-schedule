/* 스케줄 관리 (my-schedule) — 오프라인 캐시 서비스워커
   앱은 단일 HTML 파일이라 화면 전체(HTML·CSS·JS·로고)가 캐시 하나로 열린다.
   자료는 브라우저 localStorage 에 남으므로 인터넷이 끊겨도 일정·보고서를 볼 수 있다.
   구글 시트(script.google.com) 같은 바깥 주소 요청은 가로채지도 캐시하지도 않는다. */
'use strict';

const CACHE = 'my-schedule-app-v10';
const CACHE_PREFIX = 'my-schedule-';
const SHELL = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.all(SHELL.map((u) => c.add(new Request(u, { cache: 'reload' })).catch(() => {}))))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.map((k) => (k !== CACHE && k.indexOf(CACHE_PREFIX) === 0 ? caches.delete(k) : null))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;                 /* 저장·내보내기·시트 POST 는 그대로 */
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;  /* Apps Script 등 바깥 주소는 건드리지 않는다 */
  const scopePath = new URL(self.registration.scope).pathname;
  if (url.pathname.indexOf(scopePath) !== 0) return; /* 같은 github.io 의 다른 앱도 건드리지 않는다 */

  if (req.mode === 'navigate') {                    /* 화면 열기 — 새 파일 우선, 없으면 캐시 */
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || caches.match('./index.html') || caches.match('./')))
    );
    return;
  }
  e.respondWith(
    fetch(req)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || Promise.reject(new Error('offline'))))
  );
});
