import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Compass, Info, Plus } from 'lucide-react';
import { assessImplantationProximity, BONDOUKOU_CENTER } from '../lib/geo';
import { useAuth } from '../contexts/AuthContext';
import { submitImplantationProject } from '../services/uawbService';
import {
  PROJECT_STATUS_LABELS,
  type ImplantationProject,
  type StationPublic,
  type Territory,
} from '../types/uawb';
import { MapLocationPicker } from './MapLocationPicker';

interface ImplantationManagerProps {
  stations: StationPublic[];
  projects: ImplantationProject[];
  territories: Territory[];
}

export const ImplantationManager: React.FC<ImplantationManagerProps> = ({
  stations,
  projects,
  territories,
}) => {
  const { firebaseUser, actorPublic } = useAuth();
  const [showForm, setShowForm] = useState(true);
  const [applicantName, setApplicantName] = useState(actorPublic?.fullName || '');
  const [futureStationName, setFutureStationName] = useState('');
  const [city, setCity] = useState(actorPublic?.city || 'Bondoukou');
  const [quartier, setQuartier] = useState(actorPublic?.quartier || 'Soko');
  const [lat, setLat] = useState(BONDOUKOU_CENTER.lat);
  const [lng, setLng] = useState(BONDOUKOU_CENTER.lng);
  const [description, setDescription] = useState('');
  const [plannedLaunchDate, setPlannedLaunchDate] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);

  const selectedTerritory = territories.find((t) => t.city === city) || territories[0];

  const liveProximity = useMemo(() => {
    return assessImplantationProximity(lat, lng, stations);
  }, [lat, lng, stations]);

  if (!firebaseUser) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-14 text-center">
        <p className="text-sm text-[#777777]">
          Connectez-vous à votre compte professionnel pour déclarer un projet de nouvelle implantation.
        </p>
      </div>
    );
  }

  const myProjects = projects.filter((p) => p.ownerUid === firebaseUser.uid);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmittedNotice(null);

    if (
      applicantName.trim().length < 2 ||
      futureStationName.trim().length < 2 ||
      description.trim().length < 5 ||
      !plannedLaunchDate
    ) {
      setErrorMsg('Veuillez remplir tous les champs obligatoires du projet.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await submitImplantationProject({
        ownerUid: firebaseUser.uid,
        applicantName,
        futureStationName,
        city,
        quartier,
        proposedLat: lat,
        proposedLng: lng,
        description,
        plannedLaunchDate,
        existingStations: stations,
      });
      setSubmittedNotice(
        `Projet « ${created.futureStationName} » soumis avec succès. Statut actuel : EN ATTENTE D'EXAMEN.`
      );
      setFutureStationName('');
      setDescription('');
      setPlannedLaunchDate('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur lors de la soumission.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-neutral-200 pb-5">
        <div>
          <p className="text-xs font-semibold text-[#FF8A00] mb-1">
            Coordination & Prévention des chevauchements
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#050505]">
            Gestion des nouvelles implantations
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#050505] text-white text-sm font-medium hover:bg-neutral-800 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4 text-[#FF8A00]" />
          {showForm ? 'Masquer le formulaire' : 'Signaler une nouvelle implantation'}
        </button>
      </div>

      {/* Mandatory Non-Exclusivity Reminder */}
      <div className="p-4 rounded-xl border border-neutral-200 bg-neutral-50 flex items-start gap-3 text-xs text-neutral-700 leading-relaxed">
        <Info className="w-4 h-4 text-[#FF8A00] shrink-0 mt-0.5" />
        <p>
          Les alertes cartographiques de proximité sont des outils d’aide à la décision et de concertation amiable, et non des autorisations commerciales ou des droits exclusifs sur une zone.
        </p>
      </div>

      {submittedNotice && (
        <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{submittedNotice}</span>
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="p-6 rounded-xl border border-neutral-200 bg-white space-y-6"
        >
          <h2 className="font-display font-bold text-lg text-[#050505]">
            Signaler un projet de nouvelle installation Wi-Fi
          </h2>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                Nom du demandeur *
              </label>
              <input
                type="text"
                required
                value={applicantName}
                onChange={(e) => setApplicantName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                Nom de la future centrale *
              </label>
              <input
                type="text"
                required
                value={futureStationName}
                onChange={(e) => setFutureStationName(e.target.value)}
                placeholder="Ex : Relais Mont Zanzan Sud"
                className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                Ville *
              </label>
              <select
                value={city}
                onChange={(e) => {
                  const nextCity = e.target.value;
                  setCity(nextCity);
                  const found = territories.find((t) => t.city === nextCity);
                  if (found) {
                    if (found.quartiers.length > 0) setQuartier(found.quartiers[0]);
                    setLat(found.centerLat);
                    setLng(found.centerLng);
                  }
                }}
                className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-300 bg-white text-sm"
              >
                {territories.map((t) => (
                  <option key={t.id} value={t.city}>
                    {t.city}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                Quartier envisagé *
              </label>
              <select
                value={quartier}
                onChange={(e) => setQuartier(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-300 bg-white text-sm"
              >
                {(selectedTerritory?.quartiers || ['Zanzan', 'Soko', 'Lycée']).map((q) => (
                  <option key={q} value={q}>
                    {q}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                Date prévisionnelle de lancement *
              </label>
              <input
                type="date"
                required
                value={plannedLaunchDate}
                onChange={(e) => setPlannedLaunchDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                Description du projet *
              </label>
              <input
                type="text"
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Type de lien prévu, couverture visée, besoins..."
                className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-300 text-sm"
              />
            </div>
          </div>

          <div className="space-y-3">
            <div className="text-xs font-semibold text-[#050505]">
              Localisation envisagée sur la carte *
            </div>
            <MapLocationPicker
              lat={lat}
              lng={lng}
              onChange={(nLat, nLng) => {
                setLat(nLat);
                setLng(nLng);
              }}
            />
          </div>

          {/* Real-time Proximity Comparison Banner */}
          <div
            className={`p-4 rounded-xl border text-sm space-y-2 ${
              liveProximity.proximityLevel === 'high_density'
                ? 'bg-red-50 border-red-200 text-red-900'
                : 'bg-emerald-50 border-emerald-200 text-emerald-900'
            }`}
          >
            <div className="font-semibold flex items-center gap-2">
              {liveProximity.proximityLevel === 'high_density' ? (
                <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
              ) : (
                <Compass className="w-4 h-4 text-emerald-600 shrink-0" />
              )}
              <span>
                Analyse comparative en temps réel ({liveProximity.nearbyCount} centrale(s) active(s) dans un rayon de 450 m)
              </span>
            </div>
            <p className="text-xs leading-relaxed">{liveProximity.advisoryMessage}</p>
            {liveProximity.nearbyStations.length > 0 && (
              <div className="text-xs pt-1 space-y-1">
                {liveProximity.nearbyStations.slice(0, 4).map(({ station, distanceMeters }) => (
                  <div key={station.id} className="font-mono">
                    · {station.stationName} ({station.quartier}) — ~{distanceMeters} m
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-3 rounded-lg bg-[#FF8A00] text-[#050505] font-semibold text-sm hover:bg-[#ff9c26] disabled:opacity-50 cursor-pointer min-h-[46px]"
            >
              {submitting ? 'Soumission en cours...' : "Soumettre le projet pour examen"}
            </button>
          </div>
        </form>
      )}

      {/* User's Submitted Projects */}
      <div className="space-y-4">
        <h2 className="font-display font-bold text-lg text-[#050505]">
          Mes demandes d’implantation ({myProjects.length})
        </h2>
        {myProjects.length === 0 ? (
          <div className="p-8 rounded-xl border border-neutral-200 bg-white text-center text-sm text-[#777777]">
            Vous n’avez soumis aucun projet d’implantation pour le moment.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {myProjects.map((p) => (
              <div
                key={p.id}
                className="p-5 rounded-xl border border-neutral-200 bg-white space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display font-bold text-base text-[#050505]">
                      {p.futureStationName}
                    </h3>
                    <div className="text-xs text-[#777777]">
                      {p.city} · {p.quartier} · Lancement prévu : {p.plannedLaunchDate}
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-[#FF8A00] whitespace-nowrap">
                    {PROJECT_STATUS_LABELS[p.status]}
                  </span>
                </div>
                <p className="text-xs text-neutral-700 leading-relaxed">{p.description}</p>
                <div className="text-xs text-[#777777] pt-2 border-t border-neutral-100">
                  Analyse proximité :{' '}
                  <span className="font-medium text-[#050505]">
                    {p.proximityLevel === 'high_density'
                      ? `Zone dense (${p.nearbyCount} centrale(s) proche(s))`
                      : 'Faible présence recensée'}
                  </span>
                </div>
                {(p.adminNotes || p.decisionReason) && (
                  <div className="p-3 rounded-lg bg-neutral-50 border border-neutral-200 text-xs text-neutral-800 space-y-1">
                    <div className="font-semibold">Retour de l’administration :</div>
                    {p.decisionReason && <div>{p.decisionReason}</div>}
                    {p.adminNotes && <div className="text-[#777777]">{p.adminNotes}</div>}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
