// Keeps the home hub and its games working offline once opened.
// Bump VERSION whenever hub files or banner art change.
const VERSION = 'amelias-hub-6';
const FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'assets/icon-180.png',
  'assets/icon-192.png',
  'assets/icon-512.png',
  'assets/hub-ruby.jpg',
  'assets/hub-salon.jpg',
  'assets/hub-party.jpg',
  'assets/hub-hatchery.jpg',
  'assets/hub-dressup.jpg',
  'ruby-rainbow-rescue/index.html',
  'unicorn-hair-salon/index.html',
  'dragon-dance/index.html',
  'dragon-dance/dragon.svg',
  'kitten-party/index.html',
  'dress-up-studio/index.html',
  'dress-up-studio/doll.js',
  'dress-up-studio/paint.js',
  'dress-up-studio/paint/body-forearms.png',
  'dress-up-studio/paint/body-hands.png',
  'dress-up-studio/paint/body-head.png',
  'dress-up-studio/paint/body-legs.png',
  'dress-up-studio/paint/body-torso.png',
  'dress-up-studio/paint/fringe-bangs.png',
  'dress-up-studio/paint/fringe-middle.png',
  'dress-up-studio/paint/fringe-side.png',
  'dress-up-studio/paint/hair-bob-back.png',
  'dress-up-studio/paint/hair-bob-locks.png',
  'dress-up-studio/paint/hair-buns-back.png',
  'dress-up-studio/paint/hair-buns-locks.png',
  'dress-up-studio/paint/hair-curly-back.png',
  'dress-up-studio/paint/hair-curly-locks.png',
  'dress-up-studio/paint/hair-long-back.png',
  'dress-up-studio/paint/hair-long-locks.png',
  'dress-up-studio/paint/hair-pigtails-back.png',
  'dress-up-studio/paint/hair-pigtails-locks.png',
  'dress-up-studio/paint/hair-plaits-back.png',
  'dress-up-studio/paint/hair-plaits-locks.png',
  'dress-up-studio/paint/hair-ponytail-back.png',
  'dress-up-studio/paint/hair-ponytail-locks.png',
  'dress-up-studio/paint/hair-wavy-back.png',
  'dress-up-studio/paint/hair-wavy-locks.png',
  'dress-up-studio/studio.js'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k.startsWith('amelias-hub-') && k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || e.request.headers.has('range')) return;
  const url = new URL(e.request.url);
  if (url.pathname.includes('/magic-baby-hatchery/')) return;
  e.respondWith(caches.match(e.request, {ignoreSearch: true}).then(hit => hit || fetch(e.request).then(res => {
    if (res.status === 200 && url.origin === location.origin) {
      const copy = res.clone();
      caches.open(VERSION).then(c => c.put(e.request, copy));
    }
    return res;
  })));
});
