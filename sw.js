// Keeps a copy of the game on the iPad, so it works without Wi-Fi.
// The version and the file list are filled in by tools/stamp.py. Don't edit them by hand.
const VERSION = 'ef6681e64247';
const FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/style.css',
  'js/avatar.js',
  'js/bits.js',
  'js/colors.js',
  'js/cutout.js',
  'js/data/cast.js',
  'js/data/city.js',
  'js/data/cutouts.js',
  'js/data/drawings.js',
  'js/data/games.js',
  'js/data/squishies.js',
  'js/data/squishing.js',
  'js/data/stores.js',
  'js/data/textures.js',
  'js/data/traders.js',
  'js/designs.js',
  'js/dough.js',
  'js/faces.js',
  'js/games/arcade.js',
  'js/games/book.js',
  'js/games/city.js',
  'js/games/claw.js',
  'js/games/factory.js',
  'js/games/home.js',
  'js/games/me.js',
  'js/games/memory.js',
  'js/games/mending.js',
  'js/games/menu.js',
  'js/games/paint.js',
  'js/games/room.js',
  'js/games/squeeze.js',
  'js/games/store.js',
  'js/games/title.js',
  'js/games/trade.js',
  'js/games/wash.js',
  'js/games/who.js',
  'js/hands.js',
  'js/icons.js',
  'js/looks.js',
  'js/main.js',
  'js/merge.js',
  'js/path.js',
  'js/save.js',
  'js/shapes.js',
  'js/sound.js',
  'js/squishy.js',
  'js/stock.js',
  'js/util.js',
  'js/warp.js',
  'js/worker.js',
  'icons/icon-180.png',
  'icons/icon-512.png',
  'art/bat.webp',
  'art/bunny.webp',
  'art/cat.webp',
  'art/chick.webp',
  'art/cow.webp',
  'art/dog.webp',
  'art/duck.webp',
  'art/flower.webp',
  'art/frog.webp',
  'art/mouse.webp',
  'art/panda.webp',
  'art/penguin.webp',
  'art/pig.webp',
  'art/robot.webp',
  'art/sloth.webp',
  'art/stripes.webp',
  'art/swan.webp'
];

const name = `squishy-${VERSION}`;

self.addEventListener('install', (e) => {
  // Fetch every file fresh, so a new version is never a mix of old and new.
  e.waitUntil(caches.open(name).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const old of await caches.keys()) if (old.startsWith('squishy-') && old !== name) await caches.delete(old);
    await self.clients.claim();
  })());
});

// The game asks for this when someone taps "New version ready!".
self.addEventListener('message', (e) => { if (e.data === 'use the new one') self.skipWaiting(); });

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const saved = await caches.open(name);
    const page = e.request.mode === 'navigate' ? await saved.match('./') : null;
    return page || (await saved.match(e.request, { ignoreSearch: true })) || fetch(e.request);
  })());
});
