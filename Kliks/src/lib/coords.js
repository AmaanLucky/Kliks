/** Reads "17.3616, 78.4747", as copied from Google Maps. null when empty, undefined when it isn't a position. */
export const parseCoords = (text) => {
  if (!text.trim()) return null;
  const match = text.trim().match(/^\(?(-?\d+(?:\.\d+)?)\s*[,\s]\s*(-?\d+(?:\.\d+)?)\)?$/);
  if (!match) return undefined;
  const [lat, lng] = [Number(match[1]), Number(match[2])];
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : undefined;
};

export const formatCoords = (coords) => (coords ? `${coords.lat}, ${coords.lng}` : '');

export const COORDS_ERROR = 'Map position should look like 17.3616, 78.4747.';
