/*
  sw.js — service worker: помогает ZEUS работать без интернета.
  При первом открытии сохраняет файлы сайта в память телефона (кэш),
  потом отдаёт их оттуда, даже если интернета нет.

  ВАЖНО: после изменения файлов сайта увеличьте номер версии ниже (zeus-v2, zeus-v5…),
  иначе у пользователей останется старая версия из кэша.
*/
const CACHE = 'zeus-v5';
const FILES = [
  './', 'index.html', 'manifest.json',
  'css/style.css',
  'js/intro.js', 'js/calc.js', 'js/i18n.js', 'js/bg.js', 'js/zeus.js', 'js/app.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
];

// Установка: кладём все файлы в кэш
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES)));
  self.skipWaiting();
});

// Активация: удаляем кэши старых версий
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key)))));
  self.clients.claim();
});

// Запросы: сначала из кэша, а если нет — из интернета (и заодно сохраняем, например шрифты)
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request).then(cached => cached || fetch(event.request).then(response => {
      const copy = response.clone();
      if (response.ok || response.type === 'opaque') caches.open(CACHE).then(cache => cache.put(event.request, copy));
      return response;
    }).catch(() => caches.match('index.html')))
  );
});
