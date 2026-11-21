import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMapView,
  Pin,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { Filter, Info, Layers, MapPin, Search, ShieldAlert } from 'lucide-react';
import { BONDOUKOU_CENTER, BONOUA_CENTER } from '../lib/geo';
import { LeafletMapFallback } from './LeafletMapFallback';
import { useAuth } from '../contexts/AuthContext';
import {
  INSTALL_TYPE_LABELS,
  PROJECT_STATUS_LABELS,
  ZONE_TYPE_LABELS,
  type CoverageZone,
  type ImplantationProject,
  type StationPrivate,
  type StationPublic,
  type Territory,
} from '../types/uawb';

export interface MapFocusTarget {
  city: string;
  quartier?: string;
  lat?: number;
  lng?: number;
  nonce: number;
}

interface InteractiveMapViewProps {
  stations: StationPublic[];
  stationPrivates: Record<string, StationPrivate>;
  zones: CoverageZone[];
  projects: ImplantationProject[];
  territories: Territory[];
  focusTarget?: MapFocusTarget | null;
}

type SelectedItem =
  | { kind: 'station'; data: StationPublic }
  | { kind: 'zone'; data: CoverageZone }
  | { kind: 'project'; data: ImplantationProject };

// Renders Circle & Polygon overlays imperatively on the active google.maps.Map instance
const CoverageOverlays: React.FC<{
  stations: StationPublic[];
  zones: CoverageZone[];
  showStationRadii: boolean;
  showZones: boolean;
  onSelectZone: (zone: CoverageZone) => void;
}> = ({ stations, zones, showStationRadii, showZones, onSelectZone }) => {
  const map = useMap();

  useEffect(() => {
    if (!map) return;
    const shapes: Array<google.maps.Circle | google.maps.Polygon> = [];

    if (showStationRadii) {
      for (const st of stations) {
        const isActive = st.status === 'active';
        const circle = new google.maps.Circle({
          map,
          center: { lat: st.approxLat, lng: st.approxLng },
          radius: st.coverageRadiusMeters || 250,
          strokeColor: isActive ? '#FF8A00' : '#777777',
          strokeOpacity: 0.55,
          strokeWeight: 1.5,
          fillColor: isActive ? '#FF8A00' : '#777777',
          fillOpacity: isActive ? 0.1 : 0.06,
          clickable: false,
        });
        shapes.push(circle);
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
          const poly = new google.maps.Polygon({
            map,
            paths: z.polygonPoints,
            strokeColor: color,
            strokeOpacity: 0.85,
            strokeWeight: 2,
            fillColor: color,
            fillOpacity: 0.16,
          });
          poly.addListener('click', () => onSelectZone(z));
          shapes.push(poly);
        } else {
          const circle = new google.maps.Circle({
            map,
            center: { lat: z.centerLat, lng: z.centerLng },
            radius: z.radiusMeters || 350,
            strokeColor: color,
            strokeOpacity: 0.85,
            strokeWeight: 2,
            fillColor: color,
            fillOpacity: 0.14,
          });
          circle.addListener('click', () => onSelectZone(z));
          shapes.push(circle);
        }
      }
    }

    return () => {
      for (const s of shapes) {
        s.setMap(null);
      }
    };
  }, [map, stations, zones, showStationRadii, showZones, onSelectZone]);

  return null;
};

const CameraController: React.FC<{ center: { lat: number; lng: number }; zoom: number }> = ({
  center,
  zoom,
}) => {
  const map = useMap();
  useEffect(() => {
    if (map) {
      map.panTo(center);
      map.setZoom(zoom);
    }
  }, [map, center, zoom]);
  return null;
};

const StationMarkerItem: React.FC<{
  station: StationPublic;
  isSelected: boolean;
  onSelect: (station: StationPublic, marker: google.maps.marker.AdvancedMarkerElement | null) => void;
}> = ({ station, isSelected, onSelect }) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const isActive = station.status === 'active';

  return (
    <AdvancedMarker
      ref={markerRef}
      position={{ lat: station.approxLat, lng: station.approxLng }}
      title={`${station.stationName} (${station.quartier})`}
      onClick={() => onSelect(station, marker)}
    >
      <Pin
        background={isActive ? '#FF8A00' : '#777777'}
        borderColor={isSelected ? '#050505' : '#FFFFFF'}
        glyphColor="#FFFFFF"
        scale={isSelected ? 1.25 : 1}
      />
    </AdvancedMarker>
  );
};

const ZoneMarkerItem: React.FC<{
  zone: CoverageZone;
  onSelect: (zone: CoverageZone, marker: google.maps.marker.AdvancedMarkerElement | null) => void;
}> = ({ zone, onSelect }) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const color =
    zone.zoneType === 'underserved_opportunity'
      ? '#16A34A'
      : zone.zoneType === 'high_density_attention'
      ? '#DC2626'
      : '#FF8A00';

  return (
    <AdvancedMarker
      ref={markerRef}
      position={{ lat: zone.centerLat, lng: zone.centerLng }}
      title={zone.name}
      onClick={() => onSelect(zone, marker)}
    >
      <Pin background={color} borderColor="#FFFFFF" glyphColor="#FFFFFF" scale={0.95} />
    </AdvancedMarker>
  );
};

const ProjectMarkerItem: React.FC<{
  project: ImplantationProject;
  onSelect: (
    project: ImplantationProject,
    marker: google.maps.marker.AdvancedMarkerElement | null
  ) => void;
}> = ({ project, onSelect }) => {
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <AdvancedMarker
      ref={markerRef}
      position={{ lat: project.proposedLat, lng: project.proposedLng }}
      title={`Projet : ${project.futureStationName}`}
      onClick={() => onSelect(project, marker)}
    >
      <Pin background="#0284C7" borderColor="#FFFFFF" glyphColor="#FFFFFF" scale={1.05} />
    </AdvancedMarker>
  );
};

export const InteractiveMapView: React.FC<InteractiveMapViewProps> = ({
  stations,
  stationPrivates,
  zones,
  projects,
  territories,
  focusTarget,
}) => {
  const { firebaseUser, isAdmin } = useAuth();
  const placesLib = useMapsLibrary('places');
  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [placeSearch, setPlaceSearch] = useState('');
  const [placeSuggestions, setPlaceSuggestions] = useState<
    google.maps.places.AutocompleteSuggestion[]
  >([]);

  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [cityFilter, setCityFilter] = useState<string>('all');
  const [quartierFilter, setQuartierFilter] = useState<string>('all');
  const [showStationRadii, setShowStationRadii] = useState(true);
  const [showZones, setShowZones] = useState(true);
  const [showProjects, setShowProjects] = useState(true);
  const [googleMapType, setGoogleMapType] = useState<'roadmap' | 'hybrid'>('roadmap');

  const [cameraTarget, setCameraTarget] = useState<{ center: { lat: number; lng: number }; zoom: number }>({
    center: BONOUA_CENTER,
    zoom: 7,
  });

  useEffect(() => {
    if (!focusTarget) return;
    setCityFilter(focusTarget.city || 'all');
    setQuartierFilter(focusTarget.quartier || 'all');
    if (focusTarget.lat !== undefined && focusTarget.lng !== undefined) {
      setCameraTarget({ center: { lat: focusTarget.lat, lng: focusTarget.lng }, zoom: 16 });
    } else {
      const t = territories.find((item) => item.city === focusTarget.city);
      if (t) {
        setCameraTarget({ center: { lat: t.centerLat, lng: t.centerLng }, zoom: 14 });
      }
    }
  }, [focusTarget, territories]);

  const [selected, setSelected] = useState<SelectedItem | null>(null);
  const [selectedMarker, setSelectedMarker] =
    useState<google.maps.marker.AdvancedMarkerElement | null>(null);

  useEffect(() => {
    if (!placesLib || placeSearch.trim().length < 2) {
      setPlaceSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        if (!sessionTokenRef.current) {
          sessionTokenRef.current = new placesLib.AutocompleteSessionToken();
        }
        const res = await placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: placeSearch,
          sessionToken: sessionTokenRef.current,
          includedRegionCodes: ['ci'],
        });
        setPlaceSuggestions(res.suggestions || []);
      } catch {
        setPlaceSuggestions([]);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [placesLib, placeSearch]);

  const handlePlaceJump = async (s: google.maps.places.AutocompleteSuggestion) => {
    if (!s.placePrediction) return;
    try {
      const place = s.placePrediction.toPlace();
      await place.fetchFields({ fields: ['location'] });
      if (place.location) {
        setCameraTarget({
          center: { lat: place.location.lat(), lng: place.location.lng() },
          zoom: 16,
        });
      }
      sessionTokenRef.current = null;
      setPlaceSuggestions([]);
      setPlaceSearch('');
    } catch {
      setPlaceSuggestions([]);
    }
  };

  const activeCities = useMemo(() => {
    const set = new Set<string>(['Bondoukou']);
    territories.forEach((t) => set.add(t.city));
    stations.forEach((s) => set.add(s.city));
    return Array.from(set);
  }, [territories, stations]);

  const availableQuartiers = useMemo(() => {
    const set = new Set<string>();
    territories
      .filter((t) => cityFilter === 'all' || t.city === cityFilter)
      .forEach((t) => t.quartiers.forEach((q) => set.add(q)));
    stations
      .filter((s) => cityFilter === 'all' || s.city === cityFilter)
      .forEach((s) => set.add(s.quartier));
    return Array.from(set).sort();
  }, [territories, stations, cityFilter]);

  const filteredStations = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return stations.filter((st) => {
      if (cityFilter !== 'all' && st.city !== cityFilter) return false;
      if (quartierFilter !== 'all' && st.quartier !== quartierFilter) return false;
      if (statusFilter !== 'all' && st.status !== statusFilter) return false;
      if (!q) return true;
      return (
        st.stationName.toLowerCase().includes(q) ||
        st.operatorName.toLowerCase().includes(q) ||
        st.quartier.toLowerCase().includes(q) ||
        st.sector.toLowerCase().includes(q)
      );
    });
  }, [stations, cityFilter, quartierFilter, statusFilter, searchTerm]);

  const filteredZones = useMemo(() => {
    return zones.filter((z) => {
      if (cityFilter !== 'all' && z.city !== cityFilter) return false;
      if (quartierFilter !== 'all' && z.quartier !== quartierFilter) return false;
      return true;
    });
  }, [zones, cityFilter, quartierFilter]);

  const visibleProjects = useMemo(() => {
    if (!showProjects || !firebaseUser) return [];
    return projects.filter((p) => {
      if (cityFilter !== 'all' && p.city !== cityFilter) return false;
      if (quartierFilter !== 'all' && p.quartier !== quartierFilter) return false;
      return isAdmin || p.ownerUid === firebaseUser.uid;
    });
  }, [projects, showProjects, firebaseUser, isAdmin, cityFilter, quartierFilter]);

  const handleSelectZoneFromOverlay = useCallback((zone: CoverageZone) => {
    setSelectedMarker(null);
    setSelected({ kind: 'zone', data: zone });
  }, []);

  const canSeeExactStationData = (station: StationPublic) => {
    if (!firebaseUser) return false;
    return isAdmin || station.ownerUid === firebaseUser.uid;
  };

  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;

  const localPlaceMatches = useMemo(() => {
    if (apiKey || placeSearch.trim().length < 2) return [];
    const q = placeSearch.trim().toLowerCase();
    const items: Array<{ label: string; lat: number; lng: number; zoom: number }> = [];
    territories.forEach((t) => {
      if (t.city.toLowerCase().includes(q) || t.region.toLowerCase().includes(q)) {
        items.push({ label: `${t.city} (${t.region})`, lat: t.centerLat, lng: t.centerLng, zoom: 13 });
      }
    });
    stations.forEach((st) => {
      if (
        st.stationName.toLowerCase().includes(q) ||
        st.quartier.toLowerCase().includes(q) ||
        st.sector.toLowerCase().includes(q)
      ) {
        items.push({
          label: `${st.stationName} — ${st.quartier}`,
          lat: st.approxLat,
          lng: st.approxLng,
          zoom: 16,
        });
      }
    });
    zones.forEach((z) => {
      if (z.name.toLowerCase().includes(q) || z.quartier.toLowerCase().includes(q)) {
        items.push({
          label: `${z.name} (${z.quartier})`,
          lat: z.centerLat,
          lng: z.centerLng,
          zoom: 15,
        });
      }
    });
    return items.slice(0, 6);
  }, [apiKey, placeSearch, territories, stations, zones]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header & Scale Controls */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-neutral-200 pb-5">
        <div>
          <p className="text-xs font-semibold text-[#FF8A00] mb-1">
            Cartographie interactive · Observatoire Wi-Fi
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#050505]">
            Centrales et zones de couverture
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setCityFilter('Bonoua');
              setQuartierFilter('all');
              setCameraTarget({ center: BONOUA_CENTER, zoom: 14 });
            }}
            className="px-3 py-2 rounded-lg border border-neutral-300 text-xs font-medium hover:border-[#FF8A00] cursor-pointer whitespace-nowrap"
          >
            Bonoua
          </button>
          <button
            type="button"
            onClick={() => {
              setCityFilter('Bondoukou');
              setQuartierFilter('all');
              setCameraTarget({ center: BONDOUKOU_CENTER, zoom: 14 });
            }}
            className="px-3 py-2 rounded-lg border border-neutral-300 text-xs font-medium hover:border-[#FF8A00] cursor-pointer whitespace-nowrap"
          >
            Bondoukou
          </button>
          <button
            type="button"
            onClick={() => {
              setCityFilter('all');
              setQuartierFilter('all');
              setCameraTarget({ center: { lat: 6.8, lng: -4.2 }, zoom: 7 });
            }}
            className="px-3 py-2 rounded-lg border border-neutral-300 text-xs font-medium hover:border-[#FF8A00] cursor-pointer whitespace-nowrap"
          >
            Vue Côte d’Ivoire
          </button>
        </div>
      </div>

      {/* Filters & Search Toolbar */}
      <div className="p-4 rounded-xl border border-neutral-200 bg-neutral-50 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Centrale, exploitant ou quartier..."
              className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-neutral-300 bg-white text-sm focus:outline-none focus:border-[#FF8A00]"
            />
          </div>

          <div className="relative">
            <MapPin className="w-4 h-4 text-[#FF8A00] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={placeSearch}
              onChange={(e) => setPlaceSearch(e.target.value)}
              placeholder={
                apiKey
                  ? 'Centrer sur un lieu (Google Maps)...'
                  : 'Centrer sur un quartier, zone ou centrale...'
              }
              className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-neutral-300 bg-white text-sm focus:outline-none focus:border-[#FF8A00]"
            />
            {placeSuggestions.length > 0 && (
              <ul className="absolute z-30 left-0 right-0 mt-1 bg-white border border-neutral-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
                {placeSuggestions.map((s, idx) => (
                  <li key={idx}>
                    <button
                      type="button"
                      onClick={() => void handlePlaceJump(s)}
                      className="w-full text-left px-3 py-2 text-xs hover:bg-neutral-50 border-b border-neutral-100 last:border-b-0 cursor-pointer"
                    >
                      {s.placePrediction?.text.text}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {localPlaceMatches.length > 0 && (
              <ul className="absolute z-30 left-0 right-0 mt-1 bg-white border border-neutral-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
                {localPlaceMatches.map((item, idx) => (
                  <li key={idx}>
                    <button
                      type="button"
                      onClick={() => {
                        setCameraTarget({
                          center: { lat: item.lat, lng: item.lng },
                          zoom: item.zoom,
                        });
                        setPlaceSearch('');
                      }}
                      className="w-full text-left px-3 py-2 text-xs hover:bg-neutral-50 border-b border-neutral-100 last:border-b-0 cursor-pointer"
                    >
                      {item.label}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <select
            value={cityFilter}
            onChange={(e) => {
              const nextCity = e.target.value;
              setCityFilter(nextCity);
              setQuartierFilter('all');
              const t = territories.find((item) => item.city === nextCity);
              if (t) setCameraTarget({ center: { lat: t.centerLat, lng: t.centerLng }, zoom: 13 });
            }}
            className="w-full px-3 py-2.5 rounded-lg border border-neutral-300 bg-white text-sm"
          >
            <option value="all">Toutes les villes</option>
            {activeCities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={quartierFilter}
            onChange={(e) => setQuartierFilter(e.target.value)}
            className="w-full px-3 py-2.5 rounded-lg border border-neutral-300 bg-white text-sm"
          >
            <option value="all">Tous les quartiers</option>
            {availableQuartiers.map((q) => (
              <option key={q} value={q}>
                {q}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-neutral-200">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-[#777777] inline-flex items-center gap-1 mr-1">
              <Filter className="w-3.5 h-3.5" /> Statut :
            </span>
            {(
              [
                { id: 'all', label: 'Toutes' },
                { id: 'active', label: 'Actives' },
                { id: 'inactive', label: 'Inactives' },
              ] as const
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => setStatusFilter(btn.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  statusFilter === btn.id
                    ? 'bg-[#050505] text-white'
                    : 'bg-white border border-neutral-300 text-neutral-700 hover:border-[#FF8A00]'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={showStationRadii}
                onChange={(e) => setShowStationRadii(e.target.checked)}
                className="accent-[#FF8A00]"
              />
              <span>Rayons de couverture</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={showZones}
                onChange={(e) => setShowZones(e.target.checked)}
                className="accent-[#FF8A00]"
              />
              <span>Zones d’analyse (vert/rouge)</span>
            </label>
            {firebaseUser && (
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showProjects}
                  onChange={(e) => setShowProjects(e.target.checked)}
                  className="accent-[#0284C7]"
                />
                <span>Projets proposés</span>
              </label>
            )}
          </div>
        </div>
      </div>

      {/* Legend Bar */}
      <div className="flex flex-wrap items-center gap-6 text-xs text-neutral-700 px-1">
        <span className="inline-flex items-center gap-2">
          <span className="w-3 h-3 rounded-sm bg-[#FF8A00] inline-block" />
          Centrale active ({filteredStations.filter((s) => s.status === 'active').length})
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="w-3 h-3 rounded-sm bg-[#777777] inline-block" />
          Centrale inactive ({filteredStations.filter((s) => s.status === 'inactive').length})
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="w-3 h-3 rounded-sm bg-[#16A34A] inline-block" />
          Zone peu couverte / opportunité
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="w-3 h-3 rounded-sm bg-[#DC2626] inline-block" />
          Zone à forte concentration
        </span>
        {firebaseUser && (
          <span className="inline-flex items-center gap-2">
            <span className="w-3 h-3 rounded-sm bg-[#0284C7] inline-block" />
            Nouvelle implantation proposée ({visibleProjects.length})
          </span>
        )}
      </div>

      {/* Map + Details Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 min-w-0">
          {apiKey ? (
            <div className="w-full h-[460px] sm:h-[540px] rounded-xl overflow-hidden border border-neutral-300 bg-neutral-100 relative">
              <div
                role="group"
                aria-label="Mode d'affichage de la carte"
                className="absolute top-3 right-3 z-20 inline-flex rounded-lg border border-neutral-300 bg-white/95 backdrop-blur-sm shadow-md p-0.5 text-xs font-semibold"
              >
                <button
                  type="button"
                  onClick={() => setGoogleMapType('roadmap')}
                  className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer ${
                    googleMapType === 'roadmap'
                      ? 'bg-[#050505] text-white'
                      : 'text-neutral-700 hover:bg-neutral-100'
                  }`}
                >
                  Plan
                </button>
                <button
                  type="button"
                  onClick={() => setGoogleMapType('hybrid')}
                  className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer ${
                    googleMapType === 'hybrid'
                      ? 'bg-[#FF8A00] text-[#050505]'
                      : 'text-neutral-700 hover:bg-neutral-100'
                  }`}
                >
                  Satellite
                </button>
              </div>
              <GoogleMapView
                mapId="DEMO_MAP_ID"
                mapTypeId={googleMapType}
                defaultCenter={BONOUA_CENTER}
                defaultZoom={7}
                gestureHandling="greedy"
                internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                onClick={() => {
                  setSelected(null);
                  setSelectedMarker(null);
                }}
                style={{ width: '100%', height: '100%' }}
              >
                <CameraController center={cameraTarget.center} zoom={cameraTarget.zoom} />
                <CoverageOverlays
                  stations={filteredStations}
                  zones={filteredZones}
                  showStationRadii={showStationRadii}
                  showZones={showZones}
                  onSelectZone={handleSelectZoneFromOverlay}
                />

                {filteredStations.map((st) => (
                  <StationMarkerItem
                    key={st.id}
                    station={st}
                    isSelected={selected?.kind === 'station' && selected.data.id === st.id}
                    onSelect={(station, marker) => {
                      setSelectedMarker(marker);
                      setSelected({ kind: 'station', data: station });
                    }}
                  />
                ))}

                {showZones &&
                  filteredZones.map((z) => (
                    <ZoneMarkerItem
                      key={z.id}
                      zone={z}
                      onSelect={(zone, marker) => {
                        setSelectedMarker(marker);
                        setSelected({ kind: 'zone', data: zone });
                      }}
                    />
                  ))}

                {visibleProjects.map((p) => (
                  <ProjectMarkerItem
                    key={p.id}
                    project={p}
                    onSelect={(proj, marker) => {
                      setSelectedMarker(marker);
                      setSelected({ kind: 'project', data: proj });
                    }}
                  />
                ))}

                {selected && selectedMarker && (
                  <InfoWindow
                    anchor={selectedMarker}
                    onCloseClick={() => {
                      setSelected(null);
                      setSelectedMarker(null);
                    }}
                  >
                    <div className="text-xs text-[#050505] max-w-[230px] space-y-1">
                      {selected.kind === 'station' && (
                        <>
                          <div className="font-bold">{selected.data.stationName}</div>
                          <div className="text-neutral-600">
                            {selected.data.quartier} · {selected.data.sector}
                          </div>
                          <div>Exploitant : {selected.data.operatorName}</div>
                          <div>
                            Statut : {selected.data.status === 'active' ? 'Active' : 'Inactive'}
                          </div>
                        </>
                      )}
                      {selected.kind === 'zone' && (
                        <>
                          <div className="font-bold">{selected.data.name}</div>
                          <div className="text-neutral-600">
                            {ZONE_TYPE_LABELS[selected.data.zoneType]}
                          </div>
                          <div>Quartier : {selected.data.quartier}</div>
                        </>
                      )}
                      {selected.kind === 'project' && (
                        <>
                          <div className="font-bold">{selected.data.futureStationName}</div>
                          <div>Statut : {PROJECT_STATUS_LABELS[selected.data.status]}</div>
                          <div>Quartier : {selected.data.quartier}</div>
                        </>
                      )}
                    </div>
                  </InfoWindow>
                )}
              </GoogleMapView>
            </div>
          ) : (
            <LeafletMapFallback
              center={cameraTarget.center}
              zoom={cameraTarget.zoom}
              stations={filteredStations}
              zones={filteredZones}
              projects={visibleProjects}
              showStationRadii={showStationRadii}
              showZones={showZones}
              selected={selected}
              onSelect={(item) => {
                setSelectedMarker(null);
                setSelected(item);
              }}
            />
          )}
        </div>

        {/* Side Inspection Panel */}
        <div className="lg:col-span-4 space-y-4">
          <div className="p-5 rounded-xl border border-neutral-200 bg-white">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#FF8A00] mb-3">
              <Layers className="w-4 h-4" />
              Fiche sélectionnée
            </div>

            {!selected ? (
              <p className="text-sm text-[#777777] leading-relaxed">
                Sélectionnez un marqueur sur la carte pour consulter les informations autorisées de la centrale, de la zone ou du projet d’implantation.
              </p>
            ) : selected.kind === 'station' ? (
              <div className="space-y-3 text-sm">
                <div>
                  <h3 className="font-display font-bold text-base text-[#050505]">
                    {selected.data.stationName}
                  </h3>
                  <div className="text-xs text-[#777777] font-mono mt-0.5">
                    ID : {selected.data.id}
                  </div>
                </div>
                <div className="space-y-1.5 text-xs border-t border-neutral-100 pt-3">
                  <div className="flex justify-between gap-2">
                    <span className="text-[#777777]">Exploitant</span>
                    <span className="font-medium text-right">{selected.data.operatorName}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#777777]">Localisation</span>
                    <span className="font-medium text-right">
                      {selected.data.city} · {selected.data.quartier}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#777777]">Secteur</span>
                    <span className="font-medium text-right">{selected.data.sector}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#777777]">Technologie</span>
                    <span className="font-medium text-right">
                      {INSTALL_TYPE_LABELS[selected.data.installType]}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#777777]">Statut</span>
                    <span
                      className={`font-semibold ${
                        selected.data.status === 'active' ? 'text-[#FF8A00]' : 'text-neutral-500'
                      }`}
                    >
                      {selected.data.status === 'active' ? 'Centrale active' : 'Inactive'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#777777]">Rayon indicatif</span>
                    <span className="font-mono tabular-nums">
                      {selected.data.coverageRadiusMeters} m
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#777777]">Zone approximative</span>
                    <span className="font-mono tabular-nums">
                      {selected.data.approxLat.toFixed(3)}, {selected.data.approxLng.toFixed(3)}
                    </span>
                  </div>
                </div>

                {canSeeExactStationData(selected.data) && stationPrivates[selected.data.id] ? (
                  <div className="p-3 rounded-lg bg-neutral-50 border border-neutral-200 space-y-1.5 text-xs">
                    <div className="font-semibold text-[#050505]">
                      Données privées (accès autorisé)
                    </div>
                    <div>
                      GPS exact :{' '}
                      <span className="font-mono">
                        {stationPrivates[selected.data.id].exactLat.toFixed(6)},{' '}
                        {stationPrivates[selected.data.id].exactLng.toFixed(6)}
                      </span>
                    </div>
                    <div>Repères : {stationPrivates[selected.data.id].addressDirections}</div>
                    {stationPrivates[selected.data.id].operatorPhone && (
                      <div>Téléphone : {stationPrivates[selected.data.id].operatorPhone}</div>
                    )}
                  </div>
                ) : (
                  <div className="p-3 rounded-lg bg-neutral-50 border border-neutral-200 text-xs text-[#777777]">
                    Les coordonnées GPS exactes et contacts privés sont réservés au propriétaire et à l’administration UAWB.
                  </div>
                )}
              </div>
            ) : selected.kind === 'zone' ? (
              <div className="space-y-2.5 text-xs">
                <h3 className="font-display font-bold text-base text-[#050505]">
                  {selected.data.name}
                </h3>
                <div className="text-[#777777]">
                  {ZONE_TYPE_LABELS[selected.data.zoneType]} · {selected.data.quartier}
                </div>
                <div className="font-mono tabular-nums">
                  Rayon configuré : {selected.data.radiusMeters} m
                </div>
                {selected.data.description && (
                  <p className="text-neutral-700 leading-relaxed pt-1">{selected.data.description}</p>
                )}
              </div>
            ) : (
              <div className="space-y-2.5 text-xs">
                <h3 className="font-display font-bold text-base text-[#050505]">
                  {selected.data.futureStationName}
                </h3>
                <div>Demandeur : {selected.data.applicantName}</div>
                <div>Quartier : {selected.data.quartier}</div>
                <div>Statut : {PROJECT_STATUS_LABELS[selected.data.status]}</div>
                <div>Lancement prévu : {selected.data.plannedLaunchDate}</div>
                <p className="text-neutral-700 leading-relaxed pt-1">{selected.data.description}</p>
              </div>
            )}
          </div>

          {/* Coordination & Non-Exclusivity Principle */}
          <div className="p-4 rounded-xl border border-neutral-200 bg-neutral-50 text-xs text-neutral-700 leading-relaxed space-y-2">
            <div className="font-semibold text-[#050505] flex items-center gap-1.5">
              <Info className="w-4 h-4 text-[#FF8A00] shrink-0" />
              Principe de coordination territoriale
            </div>
            <p>
              Une proximité entre deux installations ne signifie pas qu’un opérateur possède juridiquement une zone ni qu’une nouvelle installation y est interdite. Les chevauchements sont des indicateurs d’aide à la concertation entre acteurs.
            </p>
            <div className="flex items-center gap-1.5 text-[11px] text-[#777777]">
              <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
              Vue publique limitée aux coordonnées approximatives.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
