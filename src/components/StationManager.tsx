import React, { useState } from 'react';
import { CheckCircle2, Edit3, Plus, Power, Trash2, Upload, Wifi } from 'lucide-react';
import { BONDOUKOU_CENTER } from '../lib/geo';
import { useAuth } from '../contexts/AuthContext';
import {
  deleteStationAdmin,
  saveStation,
  toggleStationStatus,
} from '../services/uawbService';
import {
  INSTALL_TYPE_LABELS,
  type InstallType,
  type StationPrivate,
  type StationPublic,
  type StationStatus,
  type Territory,
} from '../types/uawb';
import { MapLocationPicker } from './MapLocationPicker';

interface StationManagerProps {
  stations: StationPublic[];
  stationPrivates: Record<string, StationPrivate>;
  territories: Territory[];
}

export const StationManager: React.FC<StationManagerProps> = ({
  stations,
  stationPrivates,
  territories,
}) => {
  const { firebaseUser, actorPublic, actorPrivate, isAdmin } = useAuth();
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [stationName, setStationName] = useState('');
  const [operatorName, setOperatorName] = useState('');
  const [city, setCity] = useState('Bondoukou');
  const [quartier, setQuartier] = useState('Zanzan');
  const [sector, setSector] = useState('');
  const [addressDirections, setAddressDirections] = useState('');
  const [lat, setLat] = useState(BONDOUKOU_CENTER.lat);
  const [lng, setLng] = useState(BONDOUKOU_CENTER.lng);
  const [installType, setInstallType] = useState<InstallType>('fibre_optique');
  const [status, setStatus] = useState<StationStatus>('active');
  const [coverageRadiusMeters, setCoverageRadiusMeters] = useState(250);
  const [commissionDate, setCommissionDate] = useState('');
  const [description, setDescription] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');

  if (!firebaseUser) return null;

  const myStations = stations.filter((s) => s.ownerUid === firebaseUser.uid);
  const selectedTerritory = territories.find((t) => t.city === city) || territories[0];

  const resetForm = () => {
    setEditingId(null);
    setStationName('');
    setOperatorName(actorPublic?.businessName || actorPublic?.fullName || '');
    setCity(actorPublic?.city || 'Bondoukou');
    setQuartier(actorPublic?.quartier || 'Zanzan');
    setSector('');
    setAddressDirections('');
    setLat(selectedTerritory?.centerLat || BONDOUKOU_CENTER.lat);
    setLng(selectedTerritory?.centerLng || BONDOUKOU_CENTER.lng);
    setInstallType('fibre_optique');
    setStatus('active');
    setCoverageRadiusMeters(250);
    setCommissionDate('');
    setDescription('');
    setPhotoUrl('');
    setErrorMsg(null);
  };

  const openCreate = () => {
    resetForm();
    setShowForm(true);
  };

  const openEdit = (st: StationPublic) => {
    const priv = stationPrivates[st.id];
    setEditingId(st.id);
    setStationName(st.stationName);
    setOperatorName(st.operatorName);
    setCity(st.city);
    setQuartier(st.quartier);
    setSector(st.sector);
    setAddressDirections(priv?.addressDirections || `${st.sector}, ${st.quartier}`);
    setLat(priv?.exactLat ?? st.approxLat);
    setLng(priv?.exactLng ?? st.approxLng);
    setInstallType(st.installType);
    setStatus(st.status);
    setCoverageRadiusMeters(st.coverageRadiusMeters);
    setCommissionDate(st.commissionDate || '');
    setDescription(priv?.description || '');
    setPhotoUrl(priv?.photoUrl || '');
    setErrorMsg(null);
    setShowForm(true);
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string' && reader.result.length < 480000) {
        setPhotoUrl(reader.result);
      } else {
        setErrorMsg('Photo trop volumineuse (max ~350 Ko).');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (stationName.trim().length < 2 || operatorName.trim().length < 2) {
      setErrorMsg('Veuillez renseigner le nom de la centrale et le nom de l’exploitant.');
      return;
    }
    if (addressDirections.trim().length < 3 || sector.trim().length < 2) {
      setErrorMsg('Veuillez préciser le secteur et les indications permettant de retrouver la centrale.');
      return;
    }

    setSaving(true);
    try {
      const id = await saveStation({
        id: editingId || undefined,
        ownerUid: firebaseUser.uid,
        operatorName,
        stationName,
        region: selectedTerritory?.region || 'Gontougo',
        city,
        commune: selectedTerritory?.commune || city,
        quartier,
        sector,
        exactLat: lat,
        exactLng: lng,
        addressDirections,
        operatorPhone: actorPrivate?.proPhone || actorPrivate?.whatsappPhone,
        installType,
        status,
        coverageRadiusMeters,
        commissionDate,
        description,
        photoUrl,
      });
      setSuccessMsg(`Centrale enregistrée avec l’identifiant unique : ${id}`);
      setShowForm(false);
      resetForm();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erreur lors de l'enregistrement.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-xl text-[#050505]">
            Mes centrales Wi-Fi enregistrées ({myStations.length})
          </h2>
          <p className="text-xs text-[#777777] mt-0.5">
            Chaque installation possède une fiche indépendante, son identifiant unique et ses coordonnées GPS sécurisées.
          </p>
        </div>
        <button
          type="button"
          onClick={showForm ? () => setShowForm(false) : openCreate}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#FF8A00] text-[#050505] text-sm font-semibold hover:bg-[#ff9c26] transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
        >
          <Plus className="w-4 h-4" />
          {showForm ? 'Fermer le formulaire' : 'Ajouter une centrale'}
        </button>
      </div>

      {successMsg && (
        <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleSave}
          className="p-6 rounded-xl border border-neutral-200 bg-neutral-50 space-y-5"
        >
          <h3 className="font-display font-bold text-lg text-[#050505]">
            {editingId ? `Modifier la centrale (${editingId})` : 'Enregistrer une nouvelle centrale Wi-Fi'}
          </h3>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                Nom de la centrale *
              </label>
              <input
                type="text"
                required
                value={stationName}
                onChange={(e) => setStationName(e.target.value)}
                placeholder="Ex : Centrale Zanzan Carrefour"
                className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-300 bg-white text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                Nom de l’exploitant *
              </label>
              <input
                type="text"
                required
                value={operatorName}
                onChange={(e) => setOperatorName(e.target.value)}
                placeholder="Nom commercial ou nom de l'exploitant"
                className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-300 bg-white text-sm"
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
                    {t.city} ({t.region})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                Quartier *
              </label>
              <select
                value={quartier}
                onChange={(e) => setQuartier(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-300 bg-white text-sm"
              >
                {(selectedTerritory?.quartiers || ['Zanzan', 'Lycée', 'Kamagaya']).map((q) => (
                  <option key={q} value={q}>
                    {q}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                Secteur ou zone d’installation *
              </label>
              <input
                type="text"
                required
                value={sector}
                onChange={(e) => setSector(e.target.value)}
                placeholder="Ex : Près du marché, Carrefour..."
                className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-300 bg-white text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                Type d’installation *
              </label>
              <select
                value={installType}
                onChange={(e) => setInstallType(e.target.value as InstallType)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-300 bg-white text-sm"
              >
                {(Object.keys(INSTALL_TYPE_LABELS) as InstallType[]).map((t) => (
                  <option key={t} value={t}>
                    {INSTALL_TYPE_LABELS[t]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                Date de mise en service
              </label>
              <input
                type="date"
                value={commissionDate}
                onChange={(e) => setCommissionDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-300 bg-white text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                Rayon de couverture estimé (mètres)
              </label>
              <input
                type="number"
                min={50}
                max={5000}
                step={25}
                value={coverageRadiusMeters}
                onChange={(e) => setCoverageRadiusMeters(Number(e.target.value) || 250)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-300 bg-white text-sm font-mono tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1.5">
              Adresse ou indication précise permettant de retrouver la centrale * (Usage privé/admin uniquement)
            </label>
            <input
              type="text"
              required
              value={addressDirections}
              onChange={(e) => setAddressDirections(e.target.value)}
              placeholder="Ex : Cour face à la pharmacie, pylône de 12m"
              className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-300 bg-white text-sm"
            />
          </div>

          <div className="p-4 rounded-xl border border-neutral-200 bg-white space-y-2">
            <div className="text-xs font-semibold text-[#050505]">
              Localisation GPS de la centrale (GPS téléphone ou carte interactive) *
            </div>
            <MapLocationPicker
              lat={lat}
              lng={lng}
              onChange={(newLat, newLng, addr) => {
                setLat(newLat);
                setLng(newLng);
                if (addr && !addressDirections) setAddressDirections(addr);
              }}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                Description facultative (équipements, capacité...)
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg border border-neutral-300 bg-white text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                Photo de l’installation (facultative)
              </label>
              <div className="flex items-center gap-3">
                {photoUrl && (
                  <img
                    src={photoUrl}
                    alt="Centrale"
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 rounded-lg object-cover border border-neutral-200"
                  />
                )}
                <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-neutral-300 bg-white text-xs font-medium hover:border-[#FF8A00] cursor-pointer">
                  <Upload className="w-4 h-4 text-[#FF8A00]" />
                  Importer une photo
                  <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                </label>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                resetForm();
              }}
              className="px-4 py-2.5 rounded-lg border border-neutral-300 text-sm font-medium text-neutral-700 hover:bg-neutral-100 cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-lg bg-[#050505] text-white text-sm font-semibold hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Enregistrement...' : editingId ? 'Enregistrer les modifications' : 'Enregistrer la centrale'}
            </button>
          </div>
        </form>
      )}

      {/* Stations List */}
      {myStations.length === 0 ? (
        <div className="p-8 rounded-xl border border-neutral-200 bg-white text-center space-y-3">
          <Wifi className="w-7 h-7 text-[#FF8A00] mx-auto" />
          <p className="text-sm text-[#777777]">
            Vous n’avez pas encore enregistré de centrale Wi-Fi.
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="px-4 py-2 rounded-lg bg-[#050505] text-white text-xs font-semibold cursor-pointer"
          >
            Enregistrer ma première centrale
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {myStations.map((st) => {
            const priv = stationPrivates[st.id];
            const isActive = st.status === 'active';
            return (
              <div
                key={st.id}
                className="p-5 rounded-xl border border-neutral-200 bg-white flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display font-bold text-base text-[#050505]">
                        {st.stationName}
                      </h3>
                      <div className="text-xs text-[#777777] font-mono">ID : {st.id}</div>
                    </div>
                    <span
                      className={`text-xs font-semibold ${
                        isActive ? 'text-[#FF8A00]' : 'text-[#777777]'
                      }`}
                    >
                      {isActive ? 'Active' : 'Inactive'}
                    </span>
                  </div>

                  <div className="text-xs text-neutral-700 space-y-1 pt-2 border-t border-neutral-100">
                    <div>
                      Localisation : {st.city} · {st.quartier} ({st.sector})
                    </div>
                    <div>Type : {INSTALL_TYPE_LABELS[st.installType]}</div>
                    {priv && (
                      <div className="font-mono text-[11px] text-[#777777]">
                        GPS exact : {priv.exactLat.toFixed(5)}, {priv.exactLng.toFixed(5)}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-neutral-100">
                  <button
                    type="button"
                    onClick={() => openEdit(st)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-300 text-xs font-medium hover:border-[#FF8A00] cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Modifier
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void toggleStationStatus(
                        st.id,
                        isActive ? 'inactive' : 'active',
                        firebaseUser.uid
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-300 text-xs font-medium hover:border-[#050505] cursor-pointer"
                  >
                    <Power className="w-3.5 h-3.5" />
                    {isActive ? 'Déclarer inactive' : 'Réactiver'}
                  </button>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(st.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 text-red-600 text-xs font-medium hover:bg-red-50 cursor-pointer ml-auto"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Supprimer
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {confirmDeleteId && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white max-w-md w-full rounded-xl p-6 border border-neutral-200 space-y-4">
            <h3 className="font-display font-bold text-base text-[#050505]">
              Confirmer la suppression administrative
            </h3>
            <p className="text-sm text-[#777777]">
              La centrale <span className="font-mono text-[#050505]">{confirmDeleteId}</span> sera supprimée de la base de données.
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="px-4 py-2 rounded-lg border border-neutral-300 text-xs font-medium cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={async () => {
                  const id = confirmDeleteId;
                  setConfirmDeleteId(null);
                  await deleteStationAdmin(id, firebaseUser.uid);
                }}
                className="px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold cursor-pointer"
              >
                Supprimer définitivement
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
