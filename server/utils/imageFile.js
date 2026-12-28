const HEIF_BRANDS = ['heic', 'heix', 'heim', 'heis', 'hevc', 'hevx', 'mif1', 'msf1'];

// Work out the real type from the first bytes. Returns a file extension, or null if not allowed.
const detectType = buf => {
  if (buf.length < 12) return null;
  if (buf.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'jpg';
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  if (buf.toString('latin1', 4, 8) === 'ftyp') {
    const brand = buf.toString('latin1', 8, 12);
    const boxSize = Math.min(buf.readUInt32BE(0), 256);
    if (['avif', 'avis'].includes(brand) || buf.toString('latin1', 12, boxSize).includes('avif')) return 'avif';
    if (HEIF_BRANDS.includes(brand)) return 'heic';
  }
  return null;
};

const safeFileName = (originalName, ext) => {
  const base = originalName.replace(/\.[^.]*$/, '').replace(/[^A-Za-z0-9_-]+/g, '_').slice(0, 80);
  return `${Date.now()}_${base || 'photo'}.${ext}`;
};

const text = value => (value === undefined || value === null || value === '' ? null : String(value).trim().slice(0, 100));
const positive = value => (Number(value) > 0 ? Number(value) : null);
const round = value => Math.round(value * 10) / 10;

// Pick the few camera fields we show. The rest of the EXIF (GPS included) is never kept.
const readCamera = metadata => {
  const image = metadata?.exif?.image || {};
  const exif = metadata?.exif?.exif || {};
  const fNumber = positive(exif.FNumber);
  const seconds = positive(exif.ExposureTime);
  const focal = positive(exif.FocalLength);
  const camera = {
    make:        text(image.Make),
    model:       text(image.Model),
    aperture:    fNumber && `f/${round(fNumber)}`,
    shutter:     seconds && (seconds < 0.3 ? `1/${Math.round(1 / seconds)}s` : `${round(seconds)}s`),
    iso:         text(Array.isArray(exif.ISO) ? exif.ISO[0] : exif.ISO),
    focalLength: focal && `${round(focal)}mm`,
  };
  return Object.values(camera).some(Boolean) ? camera : null;
};

// Size as displayed. Phones store portrait shots sideways with an orientation flag (5-8),
// so swap the sides when the reported size is still the sideways one.
const readSize = ik => {
  const width = positive(ik.width || ik.metadata?.width);
  const height = positive(ik.height || ik.metadata?.height);
  const { image = {}, exif = {} } = ik.metadata?.exif || {};
  const sideways = image.Orientation >= 5 && image.Orientation <= 8 &&
    exif.ExifImageWidth === width && exif.ExifImageHeight === height;
  return sideways ? { width: height, height: width } : { width, height };
};

module.exports = { detectType, safeFileName, readCamera, readSize };
