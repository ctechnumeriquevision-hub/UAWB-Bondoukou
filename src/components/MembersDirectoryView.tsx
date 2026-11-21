import React, { useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Compass,
  MapPin,
  Search,
  ShieldCheck,
  Users,
  Wifi,
} from 'lucide-react';
import { normalizeSearchText } from '../lib/geo';
import { useBranding } from '../contexts/BrandingContext';
import {
  ANAPCIWI_LABELS,
  INSTALL_TYPE_LABELS,
  OWNERSHIP_LABELS,
  type ActorPublic,
  type StationPublic,
  type Territory,
} from '../types/uawb';

interface MembersDirectoryViewProps {
  actors: ActorPublic[];
  stations: StationPublic[];
  territories: Territory[];
  onInspectOnMap: (target: { city: string; quartier?: string; lat?: number; lng?: number }) => void;
  onJoinClick: () => void;
}

export const MembersDirectoryView: React.FC<MembersDirectoryViewProps> = ({
  actors,
  stations,
  territories,
  onInspectOnMap,
  onJoinClick,
}) => {
  const { logoUrl } = useBranding();
  const [searchTerm, setSearchTerm] = useState('');
  const [cityFilter, setCityFilter] = useState('all');
  const [quartierFilter, setQuartierFilter] = useState('all');

  const stationsByOwner = useMemo(() => {
    const map = new Map<string, StationPublic[]>();
    for (const st of stations) {
      const arr = map.get(st.ownerUid) || [];
      arr.push(st);
      map.set(st.ownerUid, arr);
    }
    return map;
  }, [stations]);

  const availableCities = useMemo(() => {
    const set = new Set<string>();
    territories.forEach((t) => set.add(t.city));
    actors.forEach((a) => set.add(a.city));
    stations.forEach((s) => set.add(s.city));
    return Array.from(set);
  }, [territories, actors, stations]);

  const availableQuartiers = useMemo(() => {
    const set = new Set<string>();
    territories
      .filter((t) => cityFilter === 'all' || t.city === cityFilter)
      .forEach((t) => t.quartiers.forEach((q) => set.add(q)));
    actors
      .filter((a) => cityFilter === 'all' || a.city === cityFilter)
      .forEach((a) => set.add(a.quartier));
    stations
      .filter((s) => cityFilter === 'all' || s.city === cityFilter)
      .forEach((s) => set.add(s.quartier));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [territories, actors, stations, cityFilter]);

  const filteredActors = useMemo(() => {
    const q = normalizeSearchText(searchTerm);
    return actors.filter((actor) => {
      if (actor.accountStatus === 'suspended') return false;
      const ownedStations = stationsByOwner.get(actor.uid) || [];

      if (cityFilter !== 'all') {
        const matchesCity =
          actor.city === cityFilter || ownedStations.some((s) => s.city === cityFilter);
        if (!matchesCity) return false;
      }

      if (quartierFilter !== 'all') {
        const matchesQuartier =
          normalizeSearchText(actor.quartier) === normalizeSearchText(quartierFilter) ||
          ownedStations.some(
            (s) => normalizeSearchText(s.quartier) === normalizeSearchText(quartierFilter)
          );
        if (!matchesQuartier) return false;
      }

      if (!q) return true;

      const actorText = normalizeSearchText(
        `${actor.fullName} ${actor.businessName} ${actor.city} ${actor.quartier}`
      );
      if (actorText.includes(q)) return true;

      return ownedStations.some((st) =>
        normalizeSearchText(`${st.stationName} ${st.quartier} ${st.sector} ${st.city}`).includes(q)
      );
    });
  }, [actors, stationsByOwner, cityFilter, quartierFilter, searchTerm]);

  const occupiedQuartiersSummary = useMemo(() => {
    const counts = new Map<string, { quartier: string; city: string; stations: number; actors: Set<string> }>();
    for (const st of stations) {
      if (cityFilter !== 'all' && st.city !== cityFilter) continue;
      const key = `${st.city}::${normalizeSearchText(st.quartier)}`;
      const entry = counts.get(key) || {
        quartier: st.quartier,
        city: st.city,
        stations: 0,
        actors: new Set<string>(),
      };
      entry.stations += 1;
      entry.actors.add(st.ownerUid);
      counts.set(key, entry);
    }
    return Array.from(counts.values())
      .map((item) => ({
        quartier: item.quartier,
        city: item.city,
        stations: item.stations,
        actorsCount: item.actors.size,
      }))
      .sort((a, b) => b.stations - a.stations);
  }, [stations, cityFilter]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-neutral-200 pb-6">
        <div>
          <p className="text-xs font-semibold text-[#FF8A00] mb-1">
            Annuaire officiel · Transparence & Coordination territoriale
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#050505]">
            Membres & Secteurs occupés
          </h1>
          <p className="text-sm text-[#777777] mt-1.5 max-w-2xl">
            Consultez les membres enregistrés, leur photo de profil, leur structure commerciale (ex : centrales IGE à Bonoua) et les quartiers qu’ils occupent afin d’éviter les doublons de zone.
          </p>
        </div>

        <button
          type="button"
          onClick={onJoinClick}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#FF8A00] text-[#050505] text-xs sm:text-sm font-semibold hover:bg-[#ff9c26] transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
        >
          <Users className="w-4 h-4" />
          Inscrire mon activité / Ma base
        </button>
      </div>

      {/* Live Counters Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl border border-neutral-200 bg-white">
          <div className="font-mono text-2xl font-semibold text-[#050505] tabular-nums">
            {filteredActors.length}
          </div>
          <div className="text-xs text-[#777777] mt-1">Membres affichés</div>
        </div>
        <div className="p-4 rounded-xl border border-neutral-200 bg-white">
          <div className="font-mono text-2xl font-semibold text-[#FF8A00] tabular-nums">
            {stations.filter((s) => cityFilter === 'all' || s.city === cityFilter).length}
          </div>
          <div className="text-xs text-[#777777] mt-1">Bases / Centrales déclarées</div>
        </div>
        <div className="p-4 rounded-xl border border-neutral-200 bg-white">
          <div className="font-mono text-2xl font-semibold text-[#050505] tabular-nums">
            {occupiedQuartiersSummary.length}
          </div>
          <div className="text-xs text-[#777777] mt-1">Quartiers avec bases actives</div>
        </div>
        <div className="p-4 rounded-xl border border-neutral-200 bg-white">
          <div className="font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
            {filteredActors.filter((a) => a.accountStatus === 'verified').length}
          </div>
          <div className="text-xs text-[#777777] mt-1">Profils vérifiés</div>
        </div>
      </div>

      {/* Filters */}
      <div className="p-4 rounded-xl border border-neutral-200 bg-neutral-50 grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Membre, centrale (ex : IGE), secteur, quartier..."
            className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-neutral-300 bg-white text-sm focus:outline-none focus:border-[#FF8A00]"
          />
        </div>

        <select
          value={cityFilter}
          onChange={(e) => {
            setCityFilter(e.target.value);
            setQuartierFilter('all');
          }}
          className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-300 bg-white text-sm"
        >
          <option value="all">Toutes les communes / villes</option>
          {availableCities.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={quartierFilter}
          onChange={(e) => setQuartierFilter(e.target.value)}
          className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-300 bg-white text-sm"
        >
          <option value="all">Tous les quartiers</option>
          {availableQuartiers.map((q) => (
            <option key={q} value={q}>
              {q}
            </option>
          ))}
        </select>
      </div>

      {/* Occupied Sectors Overview */}
      {occupiedQuartiersSummary.length > 0 && (
        <div className="p-5 rounded-xl border border-neutral-200 bg-white space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display font-bold text-sm text-[#050505] flex items-center gap-2">
              <Compass className="w-4 h-4 text-[#FF8A00]" />
              Secteurs et quartiers déjà occupés par des bases
            </h2>
            {quartierFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setQuartierFilter('all')}
                className="text-xs font-medium text-[#FF8A00] hover:underline cursor-pointer"
              >
                Tout afficher
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {occupiedQuartiersSummary.map((item) => {
              const active =
                normalizeSearchText(quartierFilter) === normalizeSearchText(item.quartier);
              return (
                <button
                  key={`${item.city}-${item.quartier}`}
                  type="button"
                  onClick={() =>
                    setQuartierFilter(active ? 'all' : item.quartier)
                  }
                  className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#050505] text-white border-[#050505]'
                      : 'bg-neutral-50 border-neutral-200 text-neutral-800 hover:border-[#FF8A00]'
                  }`}
                >
                  {item.quartier} ({item.city}) ·{' '}
                  <span className={active ? 'text-[#FF8A00]' : 'text-[#FF8A00] font-semibold'}>
                    {item.stations} base{item.stations > 1 ? 's' : ''}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Members Directory Grid */}
      {filteredActors.length === 0 ? (
        <div className="p-10 rounded-xl border border-neutral-200 bg-white text-center space-y-3">
          <Users className="w-8 h-8 text-[#FF8A00] mx-auto" />
          <div className="font-display font-bold text-base text-[#050505]">
            Aucun membre enregistré pour ce filtre pour le moment
          </div>
          <p className="text-sm text-[#777777] max-w-md mx-auto">
            Les membres et leurs centrales apparaissent automatiquement ici en temps réel dès leur inscription sur la plateforme.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredActors.map((actor) => {
            const actorStations = stationsByOwner.get(actor.uid) || [];
            return (
              <article
                key={actor.uid}
                className="rounded-xl border border-neutral-200 bg-white p-5 flex flex-col justify-between gap-4 hover:border-neutral-300 transition-colors"
              >
                <div className="space-y-4">
                  {/* Profile Header */}
                  <div className="flex items-start gap-3.5">
                    <img
                      src={actor.photoUrl || logoUrl}
                      alt={actor.fullName}
                      referrerPolicy="no-referrer"
                      className="w-14 h-14 rounded-xl object-cover border border-neutral-200 bg-neutral-100 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h3 className="font-display font-bold text-base text-[#050505] truncate">
                          {actor.fullName}
                        </h3>
                        {actor.accountStatus === 'verified' && (
                          <CheckCircle2
                            className="w-4 h-4 text-emerald-600 shrink-0"
                            aria-label="Profil vérifié"
                          />
                        )}
                      </div>
                      <div className="text-xs font-semibold text-[#FF8A00] flex items-center gap-1 mt-0.5">
                        <Building2 className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{actor.businessName}</span>
                      </div>
                      <div className="text-xs text-[#777777] flex items-center gap-1 mt-1">
                        <MapPin className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">
                          {actor.city} · {actor.quartier}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Role & ANAPCIWI info */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#777777] border-t border-neutral-100 pt-3">
                    <span>{OWNERSHIP_LABELS[actor.ownershipRole]}</span>
                    <span className="inline-flex items-center gap-1 font-medium text-neutral-700">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#FF8A00]" />
                      {actor.anapciwiStatus === 'membre_verifie'
                        ? 'ANAPCIWI vérifié'
                        : actor.anapciwiStatus === 'membre_declare'
                        ? 'Membre ANAPCIWI'
                        : actor.anapciwiStatus === 'en_cours'
                        ? 'Adhésion en cours'
                        : ANAPCIWI_LABELS.non_membre}
                    </span>
                  </div>

                  {/* Occupied Stations / Sectors */}
                  <div className="space-y-2 border-t border-neutral-100 pt-3">
                    <div className="text-xs font-semibold text-[#050505] flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5">
                        <Wifi className="w-3.5 h-3.5 text-[#FF8A00]" />
                        Bases / Secteurs occupés ({actorStations.length})
                      </span>
                    </div>

                    {actorStations.length === 0 ? (
                      <div className="p-2.5 rounded-lg bg-neutral-50 border border-neutral-200 text-xs text-[#777777]">
                        {actor.hasStation && actor.stationCountDeclared > 0
                          ? `${actor.stationCountDeclared} centrale(s) déclarée(s) · Secteur principal : ${actor.quartier} (${actor.city})`
                          : `Opérateur basé à ${actor.quartier} (${actor.city}) — aucune centrale géolocalisée ajoutée pour l’instant.`}
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {actorStations.map((st) => (
                          <div
                            key={st.id}
                            className="p-2.5 rounded-lg bg-neutral-50 border border-neutral-200 text-xs space-y-1"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className="font-semibold text-[#050505]">
                                {st.stationName}
                              </span>
                              <span
                                className={`text-[11px] font-semibold shrink-0 ${
                                  st.status === 'active' ? 'text-[#FF8A00]' : 'text-neutral-500'
                                }`}
                              >
                                {st.status === 'active' ? 'Active' : 'Inactive'}
                              </span>
                            </div>
                            <div className="text-[#777777]">
                              {st.city} · Quartier <strong className="text-neutral-800">{st.quartier}</strong> · Secteur : {st.sector}
                            </div>
                            <div className="flex items-center justify-between gap-2 text-[11px] text-[#777777] pt-0.5">
                              <span>{INSTALL_TYPE_LABELS[st.installType]}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  onInspectOnMap({
                                    city: st.city,
                                    quartier: st.quartier,
                                    lat: st.approxLat,
                                    lng: st.approxLng,
                                  })
                                }
                                className="text-[#FF8A00] font-semibold hover:underline cursor-pointer"
                              >
                                Voir sur carte
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Card Footer Privacy Note */}
                <div className="pt-2 border-t border-neutral-100 flex items-center justify-between text-[11px] text-[#777777]">
                  <span>Coordonnées exactes protégées</span>
                  <button
                    type="button"
                    onClick={() =>
                      onInspectOnMap({
                        city: actorStations[0]?.city || actor.city,
                        quartier: actorStations[0]?.quartier || actor.quartier,
                        lat: actorStations[0]?.approxLat,
                        lng: actorStations[0]?.approxLng,
                      })
                    }
                    className="font-semibold text-[#050505] hover:text-[#FF8A00] cursor-pointer"
                  >
                    Localiser le secteur →
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
