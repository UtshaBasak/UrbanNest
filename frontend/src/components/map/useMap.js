import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { t } from '../../i18n';

// Leaflet with OpenStreetMap's own tiles. Its rules ask for the credit in the corner and for the
// address of the site with every request; the rest of UrbanNest sends no address to other sites.
const TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const CREDIT =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>';
export const BANGLADESH = { center: [23.75, 90.35], zoom: 7 };

/** A map inside `ref`. `map` is null until it is there. */
export const useMap = ({ center, zoom }) => {
  const ref = useRef(null);
  const [map, setMap] = useState(null);
  const [start] = useState({ center, zoom });
  useEffect(() => {
    const created = L.map(ref.current, {
      ...start,
      minZoom: 5,
      // On a page that scrolls, the wheel belongs to the page until the map is in use
      scrollWheelZoom: false,
      zoomControl: false,
    });
    created.attributionControl.setPrefix(false);
    L.control.zoom({ zoomInTitle: t('Zoom in'), zoomOutTitle: t('Zoom out') }).addTo(created);
    L.tileLayer(TILES, {
      maxZoom: 19,
      attribution: CREDIT,
      referrerPolicy: 'strict-origin-when-cross-origin',
    }).addTo(created);
    created.on('focus click', () => created.scrollWheelZoom.enable());
    created.on('blur', () => created.scrollWheelZoom.disable());
    // The box around the map can change size after the map was drawn
    const sizes = new ResizeObserver(() => created.invalidateSize());
    sizes.observe(ref.current);
    setMap(created);
    return () => {
      sizes.disconnect();
      created.remove();
      setMap(null);
    };
  }, [start]);
  return { ref, map };
};

/** A pin drawn with the site's own colours, so no picture has to be fetched. */
export const pin = () =>
  L.divIcon({ className: 'map-pin', iconSize: [28, 28], iconAnchor: [14, 28] });
