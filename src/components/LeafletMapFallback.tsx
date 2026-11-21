import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { CoverageZone, ImplantationProject, StationPublic } from '../types/uawb';

export type LeafletSelectedItem =
  | { kind: 'station'; data: StationPublic }
  | { kind: 'zone'; data: CoverageZone }
  | { kind: 'project'; data: ImplantationProject };

interface LeafletMapFallbackProps {
  center: { lat: number; lng: number };
  zoom: number;
  stations: StationPublic[];
  zones: CoverageZone[];
  projects: ImplantationProject[];
  showStationRadii: boolean;
  showZones: boolean;
  selected: LeafletSelectedItem | null;
  onSelect: (item: LeafletSelectedItem | null) => void;
}

function createPinIcon(fillColor: string, borderColor: string, scale = 1): L.DivIcon {
  const size = Math.round(28 * scale);
  return L.divIcon({
    className: '',
    iconSize: [size, size],
    iconAnchor: [size / 2, size],
    popupAnchor: [0, -size],
    html: `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter: drop-shadow(0 2px 3px rgba(0,0,0,0.35));">
      <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z" fill="${fillColor}" stroke="${borderColor}" stroke-width="2"/>
      <circle cx="12" cy="9" r="2.6" fill="#FFFFFF"/>
    </svg>`,
  });
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export const LeafletMapFallback: React.FC<LeafletMapFallbackProps> = ({
  center,
  zoom,
  stations,
  zones,
  projects,
  showStationRadii,
  showZones,
  selected,
  onSelect,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const streetLayerRef = useRef<L.TileLayer | null>(null);
  const satelliteLayerRef = useRef<L.LayerGroup | null>(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  const [mapMode, setMapMode] = useState<'plan' | 'satellite'>('plan');

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [center.lat, center.lng],
      zoom,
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

    const layerGroup = L.layerGroup().addTo(map);
    map.on('click', () => {
      onSelectRef.current(null);
    });

    mapRef.current = map;
    layerGroupRef.current = layerGroup;
    streetLayerRef.current = streetLayer;
    satelliteLayerRef.current = satelliteGroup;

    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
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
    if (mapRef.current) {
      mapRef.current.setView([center.lat, center.lng], zoom, { animate: true });
    }
  }, [center, zoom]);

  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    if (showStationRadii) {
      for (const st of stations) {
        const isActive = st.status === 'active';
        L.circle([st.approxLat, st.approxLng], {
          radius: st.coverageRadiusMeters || 250,
          color: isActive ? '#FF8A00' : '#777777',
          opacity: 0.55,
          weight: 1.5,
          fillColor: isActive ? '#FF8A00' : '#777777',
          fillOpacity: isActive ? 0.1 : 0.06,
          interactive: false,
        }).addTo(group);
      }
    }

    if (showZones) {
      for (const z of zones) {
        const color =
          z.zoneType === 'underserved_opportunity'
            ? '#16A34A'
            : z.zoneType === 'high_density_attention'
            ? '#DC2626'
            : '#FF8A00';

        if (z.zoneType === 'coverage_polygon' && z.polygonPoints && z.polygonPoints.length >= 3) {
          const poly = L.polygon(
            z.polygonPoints.map((pt) => [pt.lat, pt.lng] as [number, number]),
            {
              color,
              opacity: 0.85,
              weight: 2,
              fillColor: color,
              fillOpacity: 0.16,
            }
          ).addTo(group);
          poly.on('click', (ev) => {
            L.DomEvent.stopPropagation(ev);
            onSelectRef.current({ kind: 'zone', data: z });
          });
        } else {
          const circle = L.circle([z.centerLat, z.centerLng], {
            radius: z.radiusMeters || 350,
            color,
            opacity: 0.85,
            weight: 2,
            fillColor: color,
            fillOpacity: 0.14,
          }).addTo(group);
          circle.on('click', (ev) => {
            L.DomEvent.stopPropagation(ev);
            onSelectRef.current({ kind: 'zone', data: z });
          });
        }

        const zoneMarker = L.marker([z.centerLat, z.centerLng], {
          icon: createPinIcon(color, '#FFFFFF', 0.95),
          title: z.name,
        }).addTo(group);
        zoneMarker.bindPopup(
          `<div style="font-size:12px;"><strong>${escapeHtml(z.name)}</strong><br/>Quartier : ${escapeHtml(z.quartier)}</div>`
        );
        zoneMarker.on('click', (ev) => {
          L.DomEvent.stopPropagation(ev);
          onSelectRef.current({ kind: 'zone', data: z });
        });
      }
    }

    for (const st of stations) {
      const isActive = st.status === 'active';
      const isSelected = selected?.kind === 'station' && selected.data.id === st.id;
      const marker = L.marker([st.approxLat, st.approxLng], {
        icon: createPinIcon(
          isActive ? '#FF8A00' : '#777777',
          isSelected ? '#050505' : '#FFFFFF',
          isSelected ? 1.25 : 1
        ),
        title: `${st.stationName} (${st.quartier})`,
      }).addTo(group);
      marker.bindPopup(
        `<div style="font-size:12px;"><strong>${escapeHtml(st.stationName)}</strong><br/>${escapeHtml(st.city)} · ${escapeHtml(st.quartier)} · ${escapeHtml(st.sector)}<br/>Exploitant : ${escapeHtml(st.operatorName)}<br/>Statut : ${isActive ? 'Active' : 'Inactive'}</div>`
      );
      marker.on('click', (ev) => {
        L.DomEvent.stopPropagation(ev);
        onSelectRef.current({ kind: 'station', data: st });
      });
    }

    for (const p of projects) {
      const marker = L.marker([p.proposedLat, p.proposedLng], {
        icon: createPinIcon('#0284C7', '#FFFFFF', 1.05),
        title: `Projet : ${p.futureStationName}`,
      }).addTo(group);
      marker.bindPopup(
        `<div style="font-size:12px;"><strong>${escapeHtml(p.futureStationName)}</strong><br/>Quartier : ${escapeHtml(p.quartier)}</div>`
      );
      marker.on('click', (ev) => {
        L.DomEvent.stopPropagation(ev);
        onSelectRef.current({ kind: 'project', data: p });
      });
    }
  }, [stations, zones, projects, showStationRadii, showZones, selected]);

  return (
    <div className="w-full h-[460px] sm:h-[540px] rounded-xl overflow-hidden border border-neutral-300 bg-neutral-100 relative">
      <div
        role="group"
        aria-label="Mode d'affichage de la carte"
        className="absolute top-3 right-3 z-[400] inline-flex rounded-lg border border-neutral-300 bg-white/95 backdrop-blur-sm shadow-md p-0.5 text-xs font-semibold"
      >
        <button
          type="button"
          onClick={() => setMapMode('plan')}
          className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer ${
            mapMode === 'plan' ? 'bg-[#050505] text-white' : 'text-neutral-700 hover:bg-neutral-100'
          }`}
        >
          Plan
        </button>
        <button
          type="button"
          onClick={() => setMapMode('satellite')}
          className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer ${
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
