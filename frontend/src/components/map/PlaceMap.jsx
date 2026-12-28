import { useEffect } from 'react';
import L from 'leaflet';
import { t } from '../../i18n';
import { pin, useMap } from './useMap';

/** Where one home is. */
const PlaceMap = ({ latitude, longitude, title }) => {
  const { ref, map } = useMap({ center: [latitude, longitude], zoom: 15 });
  useEffect(() => {
    if (!map) return undefined;
    const marker = L.marker([latitude, longitude], { icon: pin(), title, keyboard: false });
    marker.addTo(map);
    return () => marker.remove();
  }, [map, latitude, longitude, title]);
  return (
    <div
      ref={ref}
      role="region"
      aria-label={t('Map of {title}', { title })}
      className="h-72 rounded-card border"
    />
  );
};

export default PlaceMap;
