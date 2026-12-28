import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { imageUrl } from '../lib/photo';

const PIN = 52; // px
const REGION = L.latLngBounds([8, 68], [24.5, 88]);
const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Places whose pins would overlap at this zoom share one pin, drawn at the middle of them.
const groupPlaces = (places, map) => {
  const groups = [];
  places.forEach((place) => {
    let group = { point: map.project(place.latLng), places: [place] };
    // A merged pin moves, so it can run into the next one.
    for (;;) {
      const near = groups.findIndex((g) => g.point.distanceTo(group.point) < PIN + 4);
      if (near < 0) break;
      const [other] = groups.splice(near, 1);
      const all = [...other.places, ...group.places];
      const sum = other.point.multiplyBy(other.places.length).add(group.point.multiplyBy(group.places.length));
      group = { point: sum.divideBy(all.length), places: all };
    }
    groups.push(group);
  });
  return groups;
};

const pinIcon = ({ places }) => {
  const [photo] = places[0].photos;
  const total = places.reduce((n, p) => n + p.photos.length, 0);
  const pin = document.createElement('div');
  pin.className = 'map-pin';
  const img = new Image();
  img.src = imageUrl(photo.src, 'w-120,h-120,q-70');
  img.alt = '';
  if (places.length === 1) img.dataset.photo = photo.id;
  pin.append(img);
  if (total > 1) {
    const badge = document.createElement('span');
    badge.textContent = total;
    pin.append(badge);
  }
  return L.divIcon({ html: pin, className: '', iconSize: [PIN, PIN] });
};

/**
 * Map with photos as pins. places: [{ name, latLng, photos }].
 * The list beside it offers the same links, so nothing depends on using the map.
 */
const PlacesMap = ({ places, activeId, onOpen }) => {
  const box = useRef(null);
  const map = useRef(null);
  const home = useRef(null);
  const markers = useRef([]);
  const open = useRef(onOpen);
  const [zoomed, setZoomed] = useState(false);
  open.current = onOpen;

  useEffect(() => {
    const m = L.map(box.current, {
      scrollWheelZoom: false, // the wheel keeps scrolling the page
      dragging: !L.Browser.mobile, // on phones one finger scrolls the page, two move the map
      maxBoundsViscosity: 1,
      zoomControl: false,
      attributionControl: false,
      maxZoom: 16,
      zoomSnap: 0.5,
    });
    map.current = m;
    L.control.zoom({ position: 'bottomright' }).addTo(m);
    L.control.attribution({ prefix: false, position: 'bottomleft' }).addTo(m);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>',
      maxZoom: 16,
    }).addTo(m);
    return () => m.remove();
  }, []);

  useEffect(() => {
    const m = map.current;
    const bounds = L.latLngBounds(places.map((p) => p.latLng));
    m.setMaxBounds(L.latLngBounds(REGION.getSouthWest(), REGION.getNorthEast()).extend(bounds.pad(0.3)));

    const fit = () => {
      m.setMinZoom(0);
      const zoom = m.getBoundsZoom(bounds, false, [PIN, PIN]);
      m.setMinZoom(zoom);
      return zoom;
    };
    home.current = () => m.flyToBounds(bounds, { padding: [PIN / 2, PIN / 2], animate: !still(), duration: 0.8 });
    m.setView(bounds.getCenter(), fit());

    const layer = L.layerGroup().addTo(m);
    const draw = () => {
      layer.clearLayers();
      markers.current = groupPlaces(places, m).map((group) => {
        const single = group.places.length === 1;
        const area = L.latLngBounds(group.places.map((p) => p.latLng));
        const label = single ? group.places[0].name : `${group.places.length} places near ${group.places[0].name}. Zoom in`;
        const marker = L.marker(m.unproject(group.point), { icon: pinIcon(group), title: label, riseOnHover: true });
        const go = () => {
          if (single || m.getZoom() >= m.getMaxZoom()) open.current(group.places.flatMap((p) => p.photos), marker.getElement());
          else m.flyToBounds(area, { padding: [PIN * 1.5, PIN * 1.5], maxZoom: 15, animate: !still(), duration: 0.8 });
        };
        marker.on('click', go).on('keypress', (e) => e.originalEvent.key === 'Enter' && go()).addTo(layer);
        marker.getElement().setAttribute('aria-label', label);
        return { group, marker };
      });
      setZoomed(m.getZoom() > m.getMinZoom());
    };
    draw();
    m.on('zoomend', draw);

    let { width } = box.current.getBoundingClientRect();
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width === width) return;
      width = entry.contentRect.width;
      const wasHome = m.getZoom() === m.getMinZoom();
      m.invalidateSize({ animate: false });
      const zoom = fit();
      if (wasHome) m.setView(bounds.getCenter(), zoom, { animate: false });
      draw();
    });
    observer.observe(box.current);
    return () => {
      observer.disconnect();
      m.off('zoomend', draw);
      layer.remove();
    };
  }, [places]);

  // Pointing at a place in the list lights up its pin.
  useEffect(() => {
    markers.current.forEach(({ group, marker }) => {
      const on = group.places.some((p) => p.photos.some((photo) => photo.id === activeId));
      marker.getElement()?.firstChild.classList.toggle('is-active', on);
      marker.setZIndexOffset(on ? 1000 : 0);
    });
  }, [activeId, zoomed]);

  return (
    <div className="on-photo relative isolate h-full overflow-hidden rounded-md">
      <div ref={box} role="region" aria-label="Map of the places" className="places-map h-full" />
      {zoomed && (
        <button type="button" onClick={() => home.current()} className="btn absolute left-3 top-3 z-[1000] bg-black/70 px-4 text-white hover:bg-white hover:text-black">
          Show all places
        </button>
      )}
    </div>
  );
};

export default PlacesMap;
