// Runs at the end of every build. Apps such as WhatsApp and LinkedIn read a page's HTML without running
// its scripts, so each photo gets its own copy of index.html carrying that photo's title and image.
// Also writes sitemap.xml and robots.txt.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { enrich, imageUrl, photoPath } from '../src/lib/photo.js';

/** The website's address, without a trailing slash. Set VITE_SITE_URL when it gets its own domain. */
export const siteUrl = (env) => (env.VITE_SITE_URL || 'https://kliks.onrender.com').trim().replace(/\/+$/, '');

const escape = (text) =>
  String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// The page's own tags sit between these comments in index.html.
const HEAD = /<!-- page:start -->[\s\S]*?<!-- page:end -->/;

// data-rh lets react-helmet-async replace these tags in the browser instead of adding to them.
const meta = (name, content) =>
  `<meta ${name.startsWith('og:') ? 'property' : 'name'}="${name}" content="${escape(content)}" data-rh="true" />`;

const photoHead = (photo, site) => {
  const title = `${photo.title} | Kliks`;
  const description = `${photo.title}${photo.location ? `, ${photo.location}` : ''}. Photographed by Amaan Ahmed.`;
  const url = `${site}${photoPath(photo.id)}`;
  // f-jpg because some originals are HEIC, which preview readers cannot show.
  const image = imageUrl(photo.src, 'w-1200,h-630,fo-auto,q-80,f-jpg');
  return [
    `<title>${escape(title)}</title>`,
    meta('description', description),
    `<link rel="canonical" href="${escape(url)}" data-rh="true" />`,
    meta('og:type', 'article'),
    meta('og:url', url),
    meta('og:title', title),
    meta('og:description', description),
    meta('og:image', image),
    meta('og:image:width', 1200),
    meta('og:image:height', 630),
    meta('og:image:alt', photo.title),
    meta('twitter:title', title),
    meta('twitter:description', description),
    meta('twitter:image', image),
  ].join('\n    ');
};

const writePages = async (root, outDir, site) => {
  const records = JSON.parse(await readFile(join(root, 'src/data/photos.json'), 'utf8'));
  const html = await readFile(join(outDir, 'index.html'), 'utf8');
  if (!HEAD.test(html)) throw new Error('index.html has lost its page:start and page:end comments');

  const paths = ['/'];
  for (const record of records) {
    try {
      const photo = enrich(record);
      if (!/^[\w-]+$/.test(photo.id) || !photo.title || !/^https:\/\//.test(photo.src)) throw new Error('incomplete record');
      const folder = join(outDir, 'photo', photo.id);
      await mkdir(folder, { recursive: true });
      await writeFile(join(folder, 'index.html'), html.replace(HEAD, () => photoHead(photo, site)));
      paths.push(photoPath(photo.id));
    } catch (err) {
      console.warn(`No link preview for photo ${record?.id}: ${err.message}`);
    }
  }

  await writeFile(
    join(outDir, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths
      .map((path) => `  <url><loc>${escape(site + path)}</loc></url>`)
      .join('\n')}\n</urlset>\n`,
  );
  await writeFile(join(outDir, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /admin\n\nSitemap: ${site}/sitemap.xml\n`);
  console.log(`Link previews written: ${paths.length - 1} photos`);
};

/** Vite plugin: fills %SITE_URL% in index.html and writes the files above. */
export const pages = (site) => {
  let config;
  return {
    name: 'kliks-pages',
    configResolved: (resolved) => {
      config = resolved;
    },
    transformIndexHtml: { order: 'pre', handler: (html) => html.replaceAll('%SITE_URL%', escape(site)) },
    closeBundle: async () => {
      if (config.command !== 'build') return;
      try {
        await writePages(config.root, resolve(config.root, config.build.outDir), site);
      } catch (err) {
        console.warn(`Link previews skipped: ${err.message}`); // the site itself still works
      }
    },
  };
};
