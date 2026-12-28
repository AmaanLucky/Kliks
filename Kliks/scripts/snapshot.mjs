// Saves the live photo list and profile photo to src/data so they appear instantly,
// even while the backend is waking up. Also rewrites public/sitemap.xml.
// Runs before each Render build, or by hand: npm run snapshot
import { writeFile } from 'node:fs/promises';
import { imageUrl } from '../src/lib/photo.js';

const API = process.env.VITE_API_URL || 'https://kliks-backend.onrender.com';
const SITE = 'https://kliks.onrender.com';

if (process.argv.includes('--on-render') && !process.env.RENDER) process.exit(0);

const getPage = async (page) => {
  const res = await fetch(`${API}/api/images?page=${page}&limit=100`, { signal: AbortSignal.timeout(60000) });
  if (!res.ok) throw new Error(`API answered ${res.status}`);
  return res.json();
};

const blurOf = async (src) => {
  try {
    const res = await fetch(imageUrl(src, 'w-16,q-40,f-webp'), { signal: AbortSignal.timeout(15000) });
    if (!res.ok) return undefined;
    return `data:image/webp;base64,${Buffer.from(await res.arrayBuffer()).toString('base64')}`;
  } catch {
    return undefined;
  }
};

try {
  const first = await getPage(1);
  const photos = [...first.images];
  for (let page = 2; page <= first.pages; page += 1) photos.push(...(await getPage(page)).images);
  if (!photos.length) throw new Error('API returned no photos');

  const queue = [...photos];
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      while (queue.length) {
        const photo = queue.shift();
        photo.blur = await blurOf(photo.src);
      }
    }),
  );

  await writeFile(new URL('../src/data/photos.json', import.meta.url), `${JSON.stringify(photos, null, 1)}\n`);

  const profile = await fetch(`${API}/api/profile`, { signal: AbortSignal.timeout(30000) }).then((r) => (r.ok ? r.json() : {}));
  if (profile.src) {
    await writeFile(new URL('../src/data/profile.json', import.meta.url), `${JSON.stringify({ src: profile.src })}\n`);
  }

  const urls = ['/', ...photos.map((p) => `/photo/${p.id}`)];
  await writeFile(
    new URL('../public/sitemap.xml', import.meta.url),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
      .map((u) => `  <url><loc>${SITE}${u}</loc></url>`)
      .join('\n')}\n</urlset>\n`,
  );
  console.log(`Snapshot saved: ${photos.length} photos`);
} catch (err) {
  console.warn(`Snapshot skipped, keeping the previous one: ${err.message}`);
}
