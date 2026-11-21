import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { BONDOUKOU_CENTER } from '../lib/geo';

interface LeafletLocationPickerFallbackProps {
  lat: number;
  lng: number;
  onChange: (lat: number, lng: number) => void;
  heightClass?: string;
}

const orangePinIcon = L.divIcon({
  className: '',
  iconSize: [30, 30],
  iconAnchor: [15, 30],
  html: `<svg width="30" height="30" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter: drop-shadow(0 2px 3px rgba(0,0,0,0.4));">
    <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z" fill="#FF8A00" stroke="#050505" stroke-width="2"/>
    <circle cx="12" cy="9" r="2.6" fill="#FFFFFF"/>
  </svg>`,
});

export const LeafletLocationPickerFallback: React.FC<LeafletLocationPickerFallbackProps> = ({
  lat,
  lng,
  onChange,
  heightClass = 'h-72',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const streetLayerRef = useRef<L.TileLayer | null>(null);
  const satelliteLayerRef = useRef<L.LayerGroup | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const [mapMode, setMapMode] = useState<'plan' | 'satellite'>('plan');

  const safeLat = Number.isFinite(lat) ? lat : BONDOUKOU_CENTER.lat;
  const safeLng = Number.isFinite(lng) ? lng : BONDOUKOU_CENTER.lng;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [safeLat, safeLng],
      zoom: 15,
      zoomControl: true,
    });

    const streetLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    });
    const satImagery = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      {
        attribution: 'Tiles &copy; Esri, Maxar, Earthstar Geographics',
        maxZoom: 19,
      }
    );
    const satLabels = L.tileLayer(
      'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
      {
        maxZoom: 19,
        opacity: 0.9,
      }
    );
    const satelliteGroup = L.layerGroup([satImagery, satLabels]);

    streetLayer.addTo(map);

    const marker = L.marker([safeLat, safeLng], {
      icon: orangePinIcon,
      draggable: true,
    }).addTo(map);

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      onChangeRef.current(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
    });

    map.on('click', (ev: L.LeafletMouseEvent) => {
      onChangeRef.current(
        Number(ev.latlng.lat.toFixed(6)),
        Number(ev.latlng.lng.toFixed(6))
      );
    });

    mapRef.current = map;
    markerRef.current = marker;
    streetLayerRef.current = streetLayer;
    satelliteLayerRef.current = satelliteGroup;

    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      streetLayerRef.current = null;
      satelliteLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const street = streetLayerRef.current;
    const satellite = satelliteLayerRef.current;
    if (!map || !street || !satellite) return;

    if (mapMode === 'satellite') {
      if (map.hasLayer(street)) map.removeLayer(street);
      if (!map.hasLayer(satellite)) satellite.addTo(map);
    } else {
      if (map.hasLayer(satellite)) map.removeLayer(satellite);
      if (!map.hasLayer(street)) street.addTo(map);
    }
  }, [mapMode]);

  useEffect(() => {
    if (markerRef.current) {
      markerRef.current.setLatLng([safeLat, safeLng]);
    }
    if (mapRef.current) {
      mapRef.current.panTo([safeLat, safeLng]);
    }
  }, [safeLat, safeLng]);

  return (
    <div className={`w-full ${heightClass} rounded-xl overflow-hidden border border-neutral-300 relative`}>
      <div
        role="group"
        aria-label="Mode d'affichage"
        className="absolute top-2.5 right-2.5 z-[400] inline-flex rounded-lg border border-neutral-300 bg-white/95 backdrop-blur-sm shadow-md p-0.5 text-xs font-semibold"
      >
        <button
          type="button"
          onClick={() => setMapMode('plan')}
          className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
            mapMode === 'plan' ? 'bg-[#050505] text-white' : 'text-neutral-700 hover:bg-neutral-100'
          }`}
        >
          Plan
        </button>
        <button
          type="button"
          onClick={() => setMapMode('satellite')}
          className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
            mapMode === 'satellite'
              ? 'bg-[#FF8A00] text-[#050505]'
              : 'text-neutral-700 hover:bg-neutral-100'
          }`}
        >
          Satellite
        </button>
      </div>
      <div ref={containerRef} className="w-full h-full relative z-0" />
    </div>
  );
};
