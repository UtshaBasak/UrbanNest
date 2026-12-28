import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { t } from '../../i18n';
import { BANGLADESH, pin, useMap } from './useMap';

const isPlace = ({ latitude, longitude }) =>
  latitude !== '' && longitude !== '' && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180;

// Six digits are about ten centimetres
const round = (value) => Math.round(value * 1e6) / 1e6;

/** Tap the map, or drag the pin, to say where a home is. */
const PlacePicker = ({ latitude, longitude, onPick }) => {
  const placed = isPlace({ latitude, longitude });
  const { ref, map } = useMap(
    placed ? { center: [Number(latitude), Number(longitude)], zoom: 15 } : BANGLADESH
  );
  const pick = useRef(onPick);
  useEffect(() => {
    pick.current = onPick;
  });

  useEffect(() => {
    if (!map) return undefined;
    const onClick = ({ latlng }) =>
      pick.current({ latitude: round(latlng.lat), longitude: round(latlng.wrap().lng) });
    map.on('click', onClick);
    return () => map.off('click', onClick);
  }, [map]);

  useEffect(() => {
    if (!map || !placed) return undefined;
    const place = [Number(latitude), Number(longitude)];
    const marker = L.marker(place, {
      icon: pin(),
      draggable: true,
      title: t('The property'),
    }).addTo(map);
    marker.on('dragend', () => {
      const { lat, lng } = marker.getLatLng().wrap();
      pick.current({ latitude: round(lat), longitude: round(lng) });
    });
    if (!map.getBounds().contains(place)) map.panTo(place);
    return () => marker.remove();
  }, [map, placed, latitude, longitude]);

  return (
    <div
      ref={ref}
      role="region"
      aria-busy={!map}
      aria-label={t('Map to choose the place')}
      className="h-80 cursor-crosshair rounded-xl border"
    />
  );
};

export default PlacePicker;
