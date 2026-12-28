import { blurUrl } from './photo';

// `swatch` is the dot shown on the button.
export const COLOURS = [
  { id: 'red', label: 'Red & orange', swatch: '#D9531E' },
  { id: 'yellow', label: 'Yellow', swatch: '#E9B824' },
  { id: 'green', label: 'Green', swatch: '#4C8C3F' },
  { id: 'blue', label: 'Blue', swatch: '#2F7FC1' },
  { id: 'pink', label: 'Pink & purple', swatch: '#B4588F' },
  { id: 'light', label: 'Light', swatch: '#ECEAE4' },
  { id: 'dark', label: 'Dark', swatch: '#14171C' },
];

// How much of a photo must be a colour for it to count. Most photos have some shadow and some sky.
const MIN_SHARE = { dark: 0.45, light: 0.3 };
const MIN_HUE_SHARE = 0.15;
const SIZE = 16;

const nameOf = (r, g, b) => {
  const max = Math.max(r, g, b);
  const spread = max - Math.min(r, g, b);
  if (max < 60) return 'dark';
  if (spread / max < 0.16) return max > 175 ? 'light' : 'grey';
  let hue;
  if (max === r) hue = ((g - b) / spread) * 60;
  else if (max === g) hue = 120 + ((b - r) / spread) * 60;
  else hue = 240 + ((r - g) / spread) * 60;
  if (hue < 0) hue += 360;
  // Brownish greys are common in walls and roads; only call it warm when it looks it.
  if ((hue < 64 || hue >= 345) && spread / max < 0.35) return 'grey';
  if (hue < 36 || hue >= 345) return 'red';
  if (hue < 64) return 'yellow';
  if (hue < 165) return 'green';
  if (hue < 250) return 'blue';
  return 'pink';
};

/** Finds the main colours of a photo from its tiny preview, e.g. { blue: 0.6, dark: 0.25 }. */
export const readColours = async (photo) => {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = blurUrl(photo);
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(img, 0, 0, SIZE, SIZE);
  const { data } = context.getImageData(0, 0, SIZE, SIZE);
  const shares = {};
  for (let i = 0; i < data.length; i += 4) {
    const name = nameOf(data[i], data[i + 1], data[i + 2]);
    shares[name] = (shares[name] ?? 0) + 1 / (SIZE * SIZE);
  }
  return Object.fromEntries(Object.entries(shares).filter(([name, share]) => name !== 'grey' && share >= (MIN_SHARE[name] ?? MIN_HUE_SHARE)));
};
