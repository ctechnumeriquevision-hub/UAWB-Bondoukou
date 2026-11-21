import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AdvancedMarker,
  Map as GoogleMapView,
  Pin,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { Crosshair, MapPin, Search } from 'lucide-react';
import { BONDOUKOU_CENTER } from '../lib/geo';
import { LeafletLocationPickerFallback } from './LeafletLocationPickerFallback';

interface MapLocationPickerProps {
  lat: number;
  lng: number;
  onChange: (lat: number, lng: number, addressHint?: string) => void;
  heightClass?: string;
}

const MapPanner: React.FC<{ lat: number; lng: number }> = ({ lat, lng }) => {
  const map = useMap();
  useEffect(() => {
    if (map && Number.isFinite(lat) && Number.isFinite(lng)) {
      map.panTo({ lat, lng });
    }
  }, [map, lat, lng]);
  return null;
};

export const MapLocationPicker: React.FC<MapLocationPickerProps> = ({
  lat,
  lng,
  onChange,
  heightClass = 'h-72',
}) => {
  const placesLib = useMapsLibrary('places');
  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [suggestions, setSuggestions] = useState<google.maps.places.AutocompleteSuggestion[]>([]);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [googleMapType, setGoogleMapType] = useState<'roadmap' | 'hybrid'>('roadmap');

  useEffect(() => {
    if (!placesLib || searchQuery.trim().length < 2) {
      setSuggestions([]);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        if (!sessionTokenRef.current) {
          sessionTokenRef.current = new placesLib.AutocompleteSessionToken();
        }
        const res = await placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: searchQuery,
          sessionToken: sessionTokenRef.current,
          includedRegionCodes: ['ci'],
        });
        setSuggestions(res.suggestions || []);
      } catch {
        setSuggestions([]);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [placesLib, searchQuery]);

  const handleSelectSuggestion = async (
    suggestion: google.maps.places.AutocompleteSuggestion
  ) => {
    if (!suggestion.placePrediction) return;
    try {
      const place = suggestion.placePrediction.toPlace();
      await place.fetchFields({ fields: ['displayName', 'formattedAddress', 'location'] });
      const loc = place.location;
      if (loc) {
        onChange(loc.lat(), loc.lng(), place.formattedAddress || place.displayName || undefined);
      }
      sessionTokenRef.current = null;
      setSuggestions([]);
      setSearchQuery('');
    } catch {
      setSuggestions([]);
    }
  };

  const handleUsePhoneGps = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setGpsStatus("La géolocalisation n'est pas supportée par votre appareil.");
      return;
    }
    setGpsLoading(true);
    setGpsStatus('Demande d’autorisation GPS en cours...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsLoading(false);
        const accuracy = Math.round(pos.coords.accuracy);
        setGpsStatus(`Position captée (précision ±${accuracy} m).`);
        onChange(
          Number(pos.coords.latitude.toFixed(6)),
          Number(pos.coords.longitude.toFixed(6))
        );
      },
      (err) => {
        setGpsLoading(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGpsStatus(
            "Autorisation GPS refusée. Vous pouvez cliquer directement sur la carte pour placer le repère."
          );
        } else {
          setGpsStatus(
            "Impossible d'obtenir le signal GPS. Placez manuellement le repère sur la carte."
          );
        }
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  }, [onChange]);

  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row gap-2.5">
        <button
          type="button"
          onClick={handleUsePhoneGps}
          disabled={gpsLoading}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#050505] text-white text-xs sm:text-sm font-medium hover:bg-neutral-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
        >
          <Crosshair className="w-4 h-4 text-[#FF8A00]" />
          {gpsLoading ? 'Localisation GPS...' : 'Utiliser ma position GPS'}
        </button>

        <div className="relative flex-1">
          <div className="relative">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher un quartier ou lieu (ex : Zanzan, Bondoukou)..."
              className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-neutral-300 bg-white text-sm focus:outline-none focus:border-[#FF8A00] min-h-[44px]"
            />
          </div>
          {suggestions.length > 0 && (
            <ul className="absolute z-30 left-0 right-0 mt-1 bg-white border border-neutral-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
              {suggestions.map((s, idx) => (
                <li key={idx}>
                  <button
                    type="button"
                    onClick={() => void handleSelectSuggestion(s)}
                    className="w-full text-left px-3.5 py-2.5 text-xs hover:bg-neutral-50 border-b border-neutral-100 last:border-b-0 cursor-pointer"
                  >
                    {s.placePrediction?.text.text}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {gpsStatus && (
        <p className="text-xs text-neutral-600">{gpsStatus}</p>
      )}

      {apiKey ? (
        <div className={`w-full ${heightClass} rounded-xl overflow-hidden border border-neutral-300 relative`}>
          <div
            role="group"
            aria-label="Mode d'affichage"
            className="absolute top-2.5 right-2.5 z-20 inline-flex rounded-lg border border-neutral-300 bg-white/95 backdrop-blur-sm shadow-md p-0.5 text-xs font-semibold"
          >
            <button
              type="button"
              onClick={() => setGoogleMapType('roadmap')}
              className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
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
              className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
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
            defaultCenter={{ lat: lat || BONDOUKOU_CENTER.lat, lng: lng || BONDOUKOU_CENTER.lng }}
            defaultZoom={15}
            gestureHandling="greedy"
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            onClick={(ev) => {
              if (ev.detail.latLng) {
                onChange(
                  Number(ev.detail.latLng.lat.toFixed(6)),
                  Number(ev.detail.latLng.lng.toFixed(6))
                );
              }
            }}
            style={{ width: '100%', height: '100%' }}
          >
            <MapPanner lat={lat} lng={lng} />
            <AdvancedMarker position={{ lat, lng }} title="Position sélectionnée">
              <Pin background="#FF8A00" borderColor="#050505" glyphColor="#FFFFFF" />
            </AdvancedMarker>
          </GoogleMapView>
        </div>
      ) : (
        <LeafletLocationPickerFallback
          lat={lat}
          lng={lng}
          onChange={(nextLat, nextLng) => onChange(nextLat, nextLng)}
          heightClass={heightClass}
        />
      )}

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-neutral-600 mb-1">
            Latitude (GPS)
          </label>
          <input
            type="number"
            step="0.000001"
            value={lat}
            onChange={(e) => onChange(parseFloat(e.target.value) || BONDOUKOU_CENTER.lat, lng)}
            className="w-full px-3 py-2 rounded-lg border border-neutral-300 bg-white font-mono text-xs tabular-nums"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-neutral-600 mb-1">
            Longitude (GPS)
          </label>
          <input
            type="number"
            step="0.000001"
            value={lng}
            onChange={(e) => onChange(lat, parseFloat(e.target.value) || BONDOUKOU_CENTER.lng)}
            className="w-full px-3 py-2 rounded-lg border border-neutral-300 bg-white font-mono text-xs tabular-nums"
          />
        </div>
      </div>

      <p className="text-xs text-[#777777] flex items-center gap-1.5">
        <MapPin className="w-3.5 h-3.5 text-[#FF8A00] shrink-0" />
        Cliquez directement sur la carte pour déplacer le marqueur orange avec précision.
      </p>
    </div>
  );
};
