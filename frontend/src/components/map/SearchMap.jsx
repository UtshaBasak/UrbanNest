import { useEffect, useState } from 'react';
import L from 'leaflet';
import { MarkerClusterGroup } from 'leaflet.markercluster';
import { Search } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { t } from '../../i18n';
import { formatNumber, formatTaka } from '../../utils/format';
import { imageSrc } from '../../utils/image';
import { BANGLADESH, useMap } from './useMap';

const element = (tag, className, text) => {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

const priceIcon = (price) =>
  L.divIcon({
    className: 'map-price',
    html: element('span', '', formatTaka(price)),
    iconSize: [84, 32],
  });
const groupIcon = (group) =>
  L.divIcon({
    className: 'map-group',
    html: element('span', '', formatNumber(group.getChildCount())),
    iconSize: [40, 40],
  });

// Built from elements, not from HTML: the title is what a member typed
const card = (home, open) => {
  const link = element('a', 'map-card');
  link.href = `/properties/${home._id}`;
  link.addEventListener('click', (event) => {
    if (event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    open(link.getAttribute('href'));
  });
  const photo = element('img', '');
  photo.src = imageSrc(home.images[0], 400);
  photo.alt = '';
  link.append(
    photo,
    element('strong', '', home.title),
    element('span', '', home.location),
    element('span', '', `${formatTaka(home.price)}${t('/month')}`)
  );
  return link;
};

const toArea = (bounds) =>
  [bounds.getSouth(), bounds.getWest(), bounds.getNorth(), bounds.getEast()]
    .map((value) => value.toFixed(4))
    .join(',');
const toBounds = (area) => {
  const [south, west, north, east] = area.split(',').map(Number);
  return [
    [south, west],
    [north, east],
  ];
};

/** Every home a search finds, with a button that searches the part of the map on screen. */
const SearchMap = ({ homes, area, onArea }) => {
  const navigate = useNavigate();
  const { ref, map } = useMap(BANGLADESH);
  const [moved, setMoved] = useState(false);

  // Only moves made by hand offer a new search
  useEffect(() => {
    if (!map) return undefined;
    const offer = () => setMoved(true);
    const node = map.getContainer();
    map.on('dragend', offer);
    const events = ['wheel', 'dblclick', 'keydown'];
    events.forEach((name) => node.addEventListener(name, offer, { passive: true }));
    const onClick = (event) => event.target.closest('.leaflet-control-zoom, .map-group') && offer();
    node.addEventListener('click', onClick);
    return () => {
      map.off('dragend', offer);
      events.forEach((name) => node.removeEventListener(name, offer));
      node.removeEventListener('click', onClick);
    };
  }, [map]);

  useEffect(() => {
    if (!map || !homes) return undefined;
    const group = new MarkerClusterGroup({
      animate: false,
      showCoverageOnHover: false,
      maxClusterRadius: 50,
      iconCreateFunction: groupIcon,
    });
    for (const home of homes) {
      L.marker([home.latitude, home.longitude], {
        icon: priceIcon(home.price),
        title: home.title,
      })
        .bindPopup(() => card(home, navigate), { minWidth: 220, maxWidth: 220 })
        .addTo(group);
    }
    map.addLayer(group);
    return () => map.removeLayer(group);
  }, [map, homes, navigate]);

  useEffect(() => {
    if (!map || !homes) return;
    if (area) map.fitBounds(toBounds(area), { animate: false });
    else if (homes.length) {
      map.fitBounds(
        homes.map(({ latitude, longitude }) => [latitude, longitude]),
        { padding: [40, 40], maxZoom: 14, animate: false }
      );
    }
  }, [map, homes, area]);

  return (
    <div className="relative">
      <div
        ref={ref}
        role="region"
        aria-label={t('Properties on a map')}
        className="z-0 h-[65vh] rounded-card border lg:h-[calc(100dvh-9rem)]"
      />
      {moved && (
        <button
          type="button"
          className="btn btn-primary btn-sm absolute top-3 left-1/2 z-10 -translate-x-1/2 shadow-lift"
          onClick={() => {
            setMoved(false);
            onArea(toArea(map.getBounds()));
          }}
        >
          <Search className="size-4" aria-hidden="true" /> {t('Search this area')}
        </button>
      )}
    </div>
  );
};

export default SearchMap;
