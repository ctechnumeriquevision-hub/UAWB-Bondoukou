import React, { useMemo, useRef, useState } from 'react';
import { Check, MapPin, Plus, Search } from 'lucide-react';
import { normalizeSearchText } from '../lib/geo';
import type { StationPublic } from '../types/uawb';

interface QuartierAutocompleteProps {
  value: string;
  onChange: (nextQuartier: string) => void;
  quartiers: string[];
  stationsInCity?: StationPublic[];
  placeholder?: string;
  required?: boolean;
  className?: string;
}

export const QuartierAutocomplete: React.FC<QuartierAutocompleteProps> = ({
  value,
  onChange,
  quartiers,
  stationsInCity = [],
  placeholder = 'Rechercher ou saisir votre quartier (ex : Koumassi, Château, Bronoukro)...',
  required = true,
  className = '',
}) => {
  const [open, setOpen] = useState(false);
  const blurTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stationCountByQuartier = useMemo(() => {
    const map = new Map<string, number>();
    for (const st of stationsInCity) {
      const key = normalizeSearchText(st.quartier);
      map.set(key, (map.get(key) || 0) + 1);
    }
    return map;
  }, [stationsInCity]);

  const allOptions = useMemo(() => {
    const seen = new Map<string, string>();
    for (const q of quartiers) {
      const trimmed = q.trim();
      if (!trimmed) continue;
      const key = normalizeSearchText(trimmed);
      if (!seen.has(key)) seen.set(key, trimmed);
    }
    for (const st of stationsInCity) {
      const trimmed = st.quartier.trim();
      if (!trimmed) continue;
      const key = normalizeSearchText(trimmed);
      if (!seen.has(key)) seen.set(key, trimmed);
    }
    return Array.from(seen.values());
  }, [quartiers, stationsInCity]);

  const filteredOptions = useMemo(() => {
    const qNorm = normalizeSearchText(value);
    if (!qNorm) return allOptions;
    return allOptions.filter((opt) => normalizeSearchText(opt).includes(qNorm));
  }, [allOptions, value]);

  const exactMatchExists = useMemo(() => {
    const qNorm = normalizeSearchText(value);
    if (!qNorm) return true;
    return allOptions.some((opt) => normalizeSearchText(opt) === qNorm);
  }, [allOptions, value]);

  const handleSelect = (next: string) => {
    onChange(next);
    setOpen(false);
  };

  return (
    <div className={`relative ${className}`}>
      <div className="relative">
        <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          required={required}
          value={value}
          onFocus={() => {
            if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
            setOpen(true);
          }}
          onBlur={() => {
            blurTimerRef.current = setTimeout(() => setOpen(false), 180);
          }}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setOpen(false);
            } else if (e.key === 'Enter' && open && filteredOptions.length > 0 && !exactMatchExists) {
              e.preventDefault();
              handleSelect(filteredOptions[0]);
            }
          }}
          placeholder={placeholder}
          autoComplete="off"
          className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-neutral-300 bg-white text-sm focus:outline-none focus:border-[#FF8A00]"
        />
      </div>

      {open && (filteredOptions.length > 0 || (value.trim().length >= 2 && !exactMatchExists)) && (
        <ul className="absolute z-40 left-0 right-0 mt-1 max-h-60 overflow-y-auto rounded-xl border border-neutral-200 bg-white shadow-xl divide-y divide-neutral-100">
          {filteredOptions.map((opt) => {
            const norm = normalizeSearchText(opt);
            const count = stationCountByQuartier.get(norm) || 0;
            const isSelected = normalizeSearchText(value) === norm;
            return (
              <li key={opt}>
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handleSelect(opt);
                  }}
                  className={`w-full text-left px-3.5 py-2.5 text-xs sm:text-sm flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                    isSelected ? 'bg-orange-50 text-[#050505] font-semibold' : 'hover:bg-neutral-50 text-neutral-800'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0 truncate">
                    <MapPin className="w-3.5 h-3.5 text-[#FF8A00] shrink-0" />
                    <span className="truncate">{opt}</span>
                  </span>
                  <span className="flex items-center gap-2 shrink-0">
                    {count > 0 && (
                      <span className="text-[11px] font-mono text-[#FF8A00] font-semibold">
                        {count} base{count > 1 ? 's' : ''}
                      </span>
                    )}
                    {isSelected && <Check className="w-3.5 h-3.5 text-[#050505]" />}
                  </span>
                </button>
              </li>
            );
          })}

          {value.trim().length >= 2 && !exactMatchExists && (
            <li>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  handleSelect(value.trim());
                }}
                className="w-full text-left px-3.5 py-2.5 text-xs sm:text-sm bg-neutral-50 hover:bg-orange-50 text-[#050505] font-medium flex items-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4 text-[#FF8A00] shrink-0" />
                <span>Utiliser « {value.trim()} » (nouveau quartier)</span>
              </button>
            </li>
          )}
        </ul>
      )}
    </div>
  );
};
