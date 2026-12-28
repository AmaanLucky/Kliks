// Makes a photo grow out of its thumbnail and shrink back into it, using the browser's
// View Transitions. Browsers without them, and people who prefer less motion, get a plain open and close.
import { flushSync } from 'react-dom';

const NAME = 'photo'; // styled in index.css; the viewer's image carries it permanently
let origin = null; // the section the photo was opened from

const canMorph = () =>
  Boolean(document.startViewTransition) && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const run = (update, done) => {
  const transition = document.startViewTransition(update);
  transition.ready.catch(() => {}); // rejects when the browser skips the animation
  transition.finished.catch(() => {}).finally(done);
};

/** Calls `open(thumbnailUrl)` with the photo growing out of the image inside `element`, or just `open()` if it can't. */
export const growFrom = (element, open) => {
  origin = element.closest('section');
  const img = element.querySelector('img');
  if (!img?.complete || !img.naturalWidth || !canMorph()) return open();
  img.style.viewTransitionName = NAME;
  run(() => {
    img.style.viewTransitionName = '';
    flushSync(() => open(img.currentSrc));
  });
  return undefined;
};

const outside = (img, box = { top: 40, bottom: window.innerHeight, left: 0, right: window.innerWidth }) => {
  const { top, bottom, left, right } = img.getBoundingClientRect();
  return bottom < box.top + 20 || top > box.bottom - 20 || right < box.left + 20 || left > box.right - 20;
};

const wentBack = () =>
  new Promise((resolve) => {
    const settle = () => setTimeout(resolve, 30); // lets React draw the page underneath
    window.addEventListener('popstate', settle, { once: true });
    setTimeout(resolve, 500);
  });

/** Runs `close`, which must go back in history, with the photo shrinking into its thumbnail. */
export const shrinkInto = (photoId, close) => {
  if (!canMorph()) return close();
  let thumb;
  return run(
    async () => {
      const back = wentBack();
      close();
      await back;
      thumb = (origin?.isConnected ? origin : document).querySelector(`img[data-photo="${photoId}"]`);
      if (!thumb) return;
      const map = thumb.closest('.leaflet-container');
      if (outside(thumb, map?.getBoundingClientRect())) {
        if (map) {
          thumb = null; // the map decides what it shows
          return;
        }
        thumb.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
      }
      thumb.style.viewTransitionName = NAME;
    },
    () => {
      if (thumb) thumb.style.viewTransitionName = '';
    },
  );
};
