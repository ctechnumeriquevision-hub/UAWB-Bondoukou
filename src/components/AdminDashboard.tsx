import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Database,
  Edit3,
  Globe,
  Image as ImageIcon,
  MapPin,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  UserCheck,
} from 'lucide-react';
import { BONDOUKOU_CENTER } from '../lib/geo';
import { processImageFileForBranding } from '../lib/imageUtils';
import { useAuth } from '../contexts/AuthContext';
import { useBranding } from '../contexts/BrandingContext';
import {
  adminUpdateActor,
  assignAdminRole,
  deleteCoverageZone,
  purgeDemoData,
  recomputePublicStats,
  reviewImplantationProject,
  saveAppBranding,
  saveCoverageZone,
  saveTerritory,
  seedDemoData,
} from '../services/uawbService';
import {
  BRAND_ASSETS,
  ANAPCIWI_LABELS,
  INSTALL_TYPE_LABELS,
  PROJECT_STATUS_LABELS,
  ZONE_TYPE_LABELS,
  type ActorPrivate,
  type ActorPublic,
  type AdminRoleRecord,
  type AuditLog,
  type CoverageZone,
  type CoverageZoneType,
  type ImplantationProject,
  type ProjectStatus,
  type StationPrivate,
  type StationPublic,
  type Territory,
} from '../types/uawb';

interface AdminDashboardProps {
  actors: ActorPublic[];
  actorPrivates: Record<string, ActorPrivate>;
  stations: StationPublic[];
  stationPrivates: Record<string, StationPrivate>;
  zones: CoverageZone[];
  projects: ImplantationProject[];
  territories: Territory[];
  auditLogs: AuditLog[];
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  actors,
  actorPrivates,
  stations,
  stationPrivates,
  zones,
  projects,
  territories,
  auditLogs,
}) => {
  const { firebaseUser, actorPublic, isAdmin, isSuperAdmin } = useAuth();
  const { logoUrl, faviconUrl, applyLogoEverywhere } = useBranding();
  const [tab, setTab] = useState<'acteurs' | 'carto' | 'projets' | 'systeme'>('acteurs');
  const [actorSearch, setActorSearch] = useState('');
  const [quartierFilter, setQuartierFilter] = useState('all');
  const [selectedActorUid, setSelectedActorUid] = useState<string | null>(null);

  // Project review state
  const [reviewingProject, setReviewingProject] = useState<ImplantationProject | null>(null);
  const [reviewStatus, setReviewStatus] = useState<ProjectStatus>('concertation');
  const [reviewNotes, setReviewNotes] = useState('');
  const [reviewReason, setReviewReason] = useState('');

  // Zone creation state
  const [zoneName, setZoneName] = useState('');
  const [zoneCity, setZoneCity] = useState('Bonoua');
  const [zoneQuartier, setZoneQuartier] = useState('Koumassi');
  const [zoneType, setZoneType] = useState<CoverageZoneType>('underserved_opportunity');
  const [zoneLat, setZoneLat] = useState(5.2725);
  const [zoneLng, setZoneLng] = useState(-3.5963);
  const [zoneRadius, setZoneRadius] = useState(400);
  const [zoneDesc, setZoneDesc] = useState('');

  // Territory creation state
  const [newRegion, setNewRegion] = useState('');
  const [newCity, setNewCity] = useState('');
  const [newUnionName, setNewUnionName] = useState('');
  const [newUnionCode, setNewUnionCode] = useState('');
  const [newQuartiers, setNewQuartiers] = useState('');

  // Territory Quartiers management state
  const [editingTerritoryId, setEditingTerritoryId] = useState('union_bonoua');
  const [editableQuartiers, setEditableQuartiers] = useState<string[]>([]);
  const [newQuartierName, setNewQuartierName] = useState('');
  const [savingQuartiers, setSavingQuartiers] = useState(false);

  // Branding & Favicon management state
  const [logoDraftUrl, setLogoDraftUrl] = useState(logoUrl);
  const [faviconDraftUrl, setFaviconDraftUrl] = useState(faviconUrl);
  const [applyEverywhereDraft, setApplyEverywhereDraft] = useState(applyLogoEverywhere);
  const [autoSyncFaviconFromLogo, setAutoSyncFaviconFromLogo] = useState(true);
  const [brandingDirty, setBrandingDirty] = useState(false);
  const [savingBranding, setSavingBranding] = useState(false);

  // Role assignment state (super_admin)
  const [targetRoleUid, setTargetRoleUid] = useState('');
  const [targetRoleEmail, setTargetRoleEmail] = useState('');
  const [targetRoleType, setTargetRoleType] = useState<AdminRoleRecord['role']>('local_admin');
  const [targetRoleCity, setTargetRoleCity] = useState('Bondoukou');

  const [systemFeedback, setSystemFeedback] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState(false);

  const selectedTerritoryForEdit = useMemo(() => {
    return (
      territories.find((t) => t.id === editingTerritoryId) ||
      territories[0] ||
      null
    );
  }, [territories, editingTerritoryId]);

  useEffect(() => {
    if (selectedTerritoryForEdit) {
      setEditableQuartiers(selectedTerritoryForEdit.quartiers || []);
    }
  }, [selectedTerritoryForEdit]);

  useEffect(() => {
    if (!brandingDirty) {
      setLogoDraftUrl(logoUrl);
      setFaviconDraftUrl(faviconUrl);
      setApplyEverywhereDraft(applyLogoEverywhere);
    }
  }, [logoUrl, faviconUrl, applyLogoEverywhere, brandingDirty]);

  const filteredActors = useMemo(() => {
    const q = actorSearch.trim().toLowerCase();
    return actors.filter((a) => {
      if (quartierFilter !== 'all' && a.quartier !== quartierFilter) return false;
      if (!q) return true;
      return (
        a.fullName.toLowerCase().includes(q) ||
        a.businessName.toLowerCase().includes(q) ||
        a.quartier.toLowerCase().includes(q) ||
        a.city.toLowerCase().includes(q)
      );
    });
  }, [actors, actorSearch, quartierFilter]);

  const filteredProjects = useMemo(() => {
    return projects.filter((p) => quartierFilter === 'all' || p.quartier === quartierFilter);
  }, [projects, quartierFilter]);

  if (!firebaseUser || !isAdmin) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-14 text-center">
        <p className="text-sm text-[#777777]">
          Accès restreint aux administrateurs locaux et super-administrateurs UAWB.
        </p>
      </div>
    );
  }

  const activeStationsCount = stations.filter((s) => s.status === 'active').length;
  const inactiveStationsCount = stations.filter((s) => s.status === 'inactive').length;
  const anapciwiMembersCount = actors.filter(
    (a) => a.anapciwiStatus === 'membre_declare' || a.anapciwiStatus === 'membre_verifie'
  ).length;
  const nonMembersCount = actors.filter((a) => a.anapciwiStatus === 'non_membre').length;
  const pendingAdmissionsCount = actors.filter((a) => a.anapciwiStatus === 'en_cours').length;

  const selectedActor = actors.find((a) => a.uid === selectedActorUid) || null;
  const selectedActorPriv = selectedActorUid ? actorPrivates[selectedActorUid] : undefined;
  const selectedActorStations = selectedActorUid
    ? stations.filter((s) => s.ownerUid === selectedActorUid)
    : [];

  const handleSeedDemo = async () => {
    setBusyAction(true);
    setSystemFeedback(null);
    try {
      await seedDemoData(firebaseUser.uid, firebaseUser.email || '');
      setSystemFeedback('Données de démonstration Bondoukou chargées avec succès (marquées Démo).');
    } catch (err) {
      setSystemFeedback(err instanceof Error ? err.message : 'Erreur chargement démo.');
    } finally {
      setBusyAction(false);
    }
  };

  const handlePurgeDemo = async () => {
    setBusyAction(true);
    setSystemFeedback(null);
    try {
      const removed = await purgeDemoData(firebaseUser.uid, firebaseUser.email || '');
      setSystemFeedback(
        `${removed} enregistrements de démonstration supprimés. Base prête pour la production.`
      );
    } catch (err) {
      setSystemFeedback(err instanceof Error ? err.message : 'Erreur purge démo.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleRecomputeStats = async () => {
    setBusyAction(true);
    setSystemFeedback(null);
    try {
      await recomputePublicStats();
      setSystemFeedback('Compteurs et statistiques recalculés en temps réel depuis Firebase.');
    } catch (err) {
      setSystemFeedback(err instanceof Error ? err.message : 'Erreur recalcul statistiques.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleMainLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSystemFeedback(null);
    try {
      const processed = await processImageFileForBranding(file);
      setLogoDraftUrl(processed.logoUrl);
      if (autoSyncFaviconFromLogo) {
        setFaviconDraftUrl(processed.faviconUrl);
      }
      setBrandingDirty(true);
    } catch (err) {
      setSystemFeedback(
        err instanceof Error ? err.message : 'Impossible de traiter le fichier logo.'
      );
    }
  };

  const handleSeparateFaviconUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSystemFeedback(null);
    try {
      const processed = await processImageFileForBranding(file);
      setFaviconDraftUrl(processed.faviconUrl);
      setAutoSyncFaviconFromLogo(false);
      setBrandingDirty(true);
    } catch (err) {
      setSystemFeedback(
        err instanceof Error ? err.message : 'Impossible de traiter le fichier favicon.'
      );
    }
  };

  const handleSaveBranding = async () => {
    setSavingBranding(true);
    setSystemFeedback(null);
    try {
      await saveAppBranding({
        logoUrl: logoDraftUrl,
        faviconUrl: faviconDraftUrl || logoDraftUrl,
        applyLogoEverywhere: applyEverywhereDraft,
        updatedBy: firebaseUser.uid,
        updatedByEmail: firebaseUser.email || undefined,
      });
      setBrandingDirty(false);
      setSystemFeedback(
        'Logo principal et favicon enregistrés dans Firebase et appliqués en temps réel sur toute la plateforme.'
      );
    } catch (err) {
      setSystemFeedback(
        err instanceof Error ? err.message : "Erreur lors de l'enregistrement du logo."
      );
    } finally {
      setSavingBranding(false);
    }
  };

  const handleResetDefaultBranding = async () => {
    setSavingBranding(true);
    setSystemFeedback(null);
    try {
      const processedFav = BRAND_ASSETS.logo;
      await saveAppBranding({
        logoUrl: BRAND_ASSETS.logo,
        faviconUrl: processedFav,
        applyLogoEverywhere: true,
        updatedBy: firebaseUser.uid,
        updatedByEmail: firebaseUser.email || undefined,
      });
      setLogoDraftUrl(BRAND_ASSETS.logo);
      setFaviconDraftUrl(processedFav);
      setApplyEverywhereDraft(true);
      setBrandingDirty(false);
      setSystemFeedback('Logo et favicon réinitialisés par défaut dans Firebase.');
    } catch (err) {
      setSystemFeedback(
        err instanceof Error ? err.message : 'Impossible de réinitialiser le logo.'
      );
    } finally {
      setSavingBranding(false);
    }
  };

  const handleAddQuartierToTerritory = () => {
    const trimmed = newQuartierName.trim();
    if (!trimmed) return;
    if (
      editableQuartiers.some((q) => q.toLowerCase() === trimmed.toLowerCase())
    ) {
      setSystemFeedback(`Le quartier « ${trimmed} » figure déjà dans cette liste.`);
      return;
    }
    setEditableQuartiers((prev) => [...prev, trimmed]);
    setNewQuartierName('');
  };

  const handleUpdateQuartierItem = (index: number, nextName: string) => {
    setEditableQuartiers((prev) => prev.map((q, i) => (i === index ? nextName : q)));
  };

  const handleRemoveQuartierItem = (index: number) => {
    setEditableQuartiers((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSaveTerritoryQuartiers = async () => {
    if (!selectedTerritoryForEdit) return;
    setSavingQuartiers(true);
    setSystemFeedback(null);
    try {
      const cleaned = editableQuartiers.map((q) => q.trim()).filter(Boolean);
      await saveTerritory(
        {
          ...selectedTerritoryForEdit,
          quartiers: cleaned,
        },
        {
          adminUid: firebaseUser.uid,
          adminEmail: firebaseUser.email || undefined,
          details: `Modification des quartiers de ${selectedTerritoryForEdit.city} (${cleaned.length} quartiers)`,
        }
      );
      setSystemFeedback(
        `Liste des quartiers de ${selectedTerritoryForEdit.city} (${cleaned.length}) enregistrée dans Firebase.`
      );
    } catch (err) {
      setSystemFeedback(
        err instanceof Error ? err.message : 'Erreur lors de la sauvegarde des quartiers.'
      );
    } finally {
      setSavingQuartiers(false);
    }
  };

  const handleCreateZone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!zoneName.trim()) return;
    await saveCoverageZone({
      name: zoneName,
      city: zoneCity,
      quartier: zoneQuartier,
      zoneType,
      centerLat: zoneLat,
      centerLng: zoneLng,
      radiusMeters: zoneRadius,
      description: zoneDesc,
      createdBy: firebaseUser.uid,
    });
    setZoneName('');
    setZoneDesc('');
    setSystemFeedback(`Zone cartographique enregistrée pour ${zoneCity} (${zoneQuartier}).`);
  };

  const handleCreateTerritory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRegion.trim() || !newCity.trim() || !newUnionName.trim() || !newUnionCode.trim()) return;
    await saveTerritory(
      {
        id: `union_${newCity.toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
        region: newRegion,
        city: newCity,
        commune: newCity,
        unionName: newUnionName,
        unionCode: newUnionCode,
        quartiers: newQuartiers
          .split(',')
          .map((q) => q.trim())
          .filter(Boolean),
        centerLat: BONDOUKOU_CENTER.lat,
        centerLng: BONDOUKOU_CENTER.lng,
        isActive: true,
      },
      {
        adminUid: firebaseUser.uid,
        adminEmail: firebaseUser.email || undefined,
        details: `Création du territoire ${newCity} (${newUnionCode})`,
      }
    );
    setNewRegion('');
    setNewCity('');
    setNewUnionName('');
    setNewUnionCode('');
    setNewQuartiers('');
    setSystemFeedback('Nouvelle union territoriale ajoutée et journalisée dans Firebase.');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-neutral-200 pb-5">
        <div>
          <p className="text-xs font-semibold text-[#FF8A00] mb-1">
            {isSuperAdmin ? 'Super Administrateur' : 'Administrateur Local'} · Pilotage UAWB
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#050505]">
            Tableau de bord d’administration
          </h1>
        </div>
        <div className="text-xs text-[#777777]">
          Connecté : <strong className="text-[#050505]">{firebaseUser.email}</strong>
        </div>
      </div>

      {/* 8 Admin KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Total acteurs inscrits', value: actors.length },
          { label: 'Total centrales', value: stations.length },
          { label: 'Centrales actives', value: activeStationsCount },
          { label: 'Centrales inactives', value: inactiveStationsCount },
          { label: 'Membres ANAPCIWI', value: anapciwiMembersCount },
          { label: 'Non-membres', value: nonMembersCount },
          { label: 'Adhésions en cours', value: pendingAdmissionsCount },
          { label: 'Projets d’installation', value: projects.length },
        ].map((kpi) => (
          <div key={kpi.label} className="p-4 rounded-xl border border-neutral-200 bg-white">
            <div className="font-mono text-2xl font-semibold text-[#050505] tabular-nums">
              {kpi.value}
            </div>
            <div className="text-xs text-[#777777] mt-1">{kpi.label}</div>
          </div>
        ))}
      </div>

      {systemFeedback && (
        <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center justify-between">
          <span>{systemFeedback}</span>
          <button
            type="button"
            onClick={() => setSystemFeedback(null)}
            className="text-xs underline cursor-pointer"
          >
            Fermer
          </button>
        </div>
      )}

      {/* Admin Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-neutral-200 pb-3">
        {[
          { id: 'acteurs', label: `Acteurs (${actors.length})` },
          { id: 'projets', label: `Projets d'implantation (${projects.length})` },
          { id: 'carto', label: `Zones & Cartographie (${zones.length})` },
          { id: 'systeme', label: 'Quartiers, Logo/Favicon & Système' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id as 'acteurs' | 'carto' | 'projets' | 'systeme')}
            className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
              tab === item.id
                ? 'bg-[#050505] text-white'
                : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* TAB 1: ACTORS */}
      {tab === 'acteurs' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 min-w-0 space-y-4">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={actorSearch}
                  onChange={(e) => setActorSearch(e.target.value)}
                  placeholder="Rechercher un professionnel, activité ou quartier..."
                  className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-neutral-300 bg-white text-sm"
                />
              </div>
              <select
                value={quartierFilter}
                onChange={(e) => setQuartierFilter(e.target.value)}
                className="px-3.5 py-2.5 rounded-lg border border-neutral-300 bg-white text-sm"
              >
                <option value="all">Tous quartiers</option>
                {Array.from(new Set(actors.map((a) => a.quartier))).map((q) => (
                  <option key={q} value={q}>
                    {q}
                  </option>
                ))}
              </select>
            </div>

            <div className="rounded-xl border border-neutral-200 bg-white overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-neutral-200 bg-neutral-50 text-[#777777]">
                    <th className="py-3 px-4 font-medium">Professionnel</th>
                    <th className="py-3 px-4 font-medium">Quartier</th>
                    <th className="py-3 px-4 font-medium">ANAPCIWI</th>
                    <th className="py-3 px-4 font-medium">Compte</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredActors.map((a) => (
                    <tr
                      key={a.uid}
                      onClick={() => setSelectedActorUid(a.uid)}
                      className={`border-b border-neutral-100 cursor-pointer transition-colors ${
                        selectedActorUid === a.uid ? 'bg-orange-50/50' : 'hover:bg-neutral-50'
                      }`}
                    >
                      <td className="py-3 px-4">
                        <div className="font-semibold text-[#050505]">{a.fullName}</div>
                        <div className="text-[#777777]">
                          {a.businessName} {a.isDemo ? '· Démo' : ''}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-neutral-700">{a.quartier}</td>
                      <td className="py-3 px-4 text-neutral-700">
                        {ANAPCIWI_LABELS[a.anapciwiStatus]}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`font-semibold ${
                            a.accountStatus === 'verified'
                              ? 'text-emerald-700'
                              : a.accountStatus === 'suspended'
                              ? 'text-red-600'
                              : 'text-[#FF8A00]'
                          }`}
                        >
                          {a.accountStatus === 'verified'
                            ? 'Vérifié'
                            : a.accountStatus === 'suspended'
                            ? 'Suspendu'
                            : 'À vérifier'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Actor Detail & Controls */}
          <div className="lg:col-span-5 p-5 rounded-xl border border-neutral-200 bg-white space-y-4">
            {!selectedActor ? (
              <p className="text-sm text-[#777777]">
                Sélectionnez un acteur dans la liste pour vérifier son inscription, contrôler son adhésion ANAPCIWI ou consulter ses centrales.
              </p>
            ) : (
              <>
                <div className="border-b border-neutral-100 pb-3">
                  <div className="text-xs text-[#FF8A00] font-semibold">Fiche acteur</div>
                  <h3 className="font-display font-bold text-lg text-[#050505]">
                    {selectedActor.fullName}
                  </h3>
                  <div className="text-xs text-[#777777]">
                    {selectedActor.businessName} · {selectedActor.city} ({selectedActor.quartier})
                  </div>
                </div>

                {selectedActorPriv && (
                  <div className="p-3 rounded-lg bg-neutral-50 border border-neutral-200 text-xs space-y-1">
                    <div>WhatsApp : {selectedActorPriv.whatsappPhone}</div>
                    {selectedActorPriv.email && <div>Email : {selectedActorPriv.email}</div>}
                    {selectedActorPriv.anapciwiMemberNumber && (
                      <div className="font-mono">
                        N° ANAPCIWI : {selectedActorPriv.anapciwiMemberNumber}
                      </div>
                    )}
                    <div>
                      Sensibilisation : {selectedActorPriv.sensitizationStatus}
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <div className="text-xs font-semibold text-[#050505]">Actions administratives</div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void adminUpdateActor({
                          uid: selectedActor.uid,
                          adminUid: firebaseUser.uid,
                          updates: { accountStatus: 'verified' },
                          note: 'Inscription vérifiée et validée par l’administration UAWB.',
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#050505] text-white text-xs font-medium cursor-pointer"
                    >
                      <UserCheck className="w-3.5 h-3.5 text-[#FF8A00]" />
                      Vérifier le compte
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        void adminUpdateActor({
                          uid: selectedActor.uid,
                          adminUid: firebaseUser.uid,
                          updates: { anapciwiStatus: 'membre_verifie' },
                          note: 'Adhésion ANAPCIWI vérifiée administrativement.',
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#FF8A00] text-[#050505] text-xs font-semibold cursor-pointer"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Valider adhésion ANAPCIWI
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        void adminUpdateActor({
                          uid: selectedActor.uid,
                          adminUid: firebaseUser.uid,
                          updates: {
                            accountStatus:
                              selectedActor.accountStatus === 'suspended' ? 'verified' : 'suspended',
                          },
                          note:
                            selectedActor.accountStatus === 'suspended'
                              ? 'Compte réactivé par l’administration.'
                              : 'Compte suspendu par l’administration.',
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-red-200 text-red-600 text-xs font-medium cursor-pointer"
                    >
                      <Ban className="w-3.5 h-3.5" />
                      {selectedActor.accountStatus === 'suspended' ? 'Réactiver' : 'Suspendre'}
                    </button>
                  </div>
                </div>

                <div className="pt-3 border-t border-neutral-100 space-y-2">
                  <div className="text-xs font-semibold text-[#050505]">
                    Centrales rattachées ({selectedActorStations.length})
                  </div>
                  {selectedActorStations.length === 0 ? (
                    <div className="text-xs text-[#777777]">Aucune centrale enregistrée.</div>
                  ) : (
                    selectedActorStations.map((st) => (
                      <div
                        key={st.id}
                        className="p-2.5 rounded-lg border border-neutral-200 text-xs space-y-0.5"
                      >
                        <div className="font-semibold text-[#050505]">{st.stationName}</div>
                        <div className="text-[#777777]">
                          {st.quartier} · {INSTALL_TYPE_LABELS[st.installType]} ·{' '}
                          {st.status === 'active' ? 'Active' : 'Inactive'}
                        </div>
                        {stationPrivates[st.id] && (
                          <div className="font-mono text-[11px] text-[#777777]">
                            GPS exact : {stationPrivates[st.id].exactLat.toFixed(5)},{' '}
                            {stationPrivates[st.id].exactLng.toFixed(5)}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: PROJECTS */}
      {tab === 'projets' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-3">
            {filteredProjects.map((p) => (
              <div
                key={p.id}
                onClick={() => {
                  setReviewingProject(p);
                  setReviewStatus(p.status);
                  setReviewNotes(p.adminNotes || '');
                  setReviewReason(p.decisionReason || '');
                }}
                className={`p-5 rounded-xl border cursor-pointer transition-colors ${
                  reviewingProject?.id === p.id
                    ? 'border-[#FF8A00] bg-orange-50/30'
                    : 'border-neutral-200 bg-white hover:border-neutral-300'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-display font-bold text-base text-[#050505]">
                      {p.futureStationName}
                    </div>
                    <div className="text-xs text-[#777777]">
                      Demandeur : {p.applicantName} · {p.city} ({p.quartier})
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-[#FF8A00]">
                    {PROJECT_STATUS_LABELS[p.status]}
                  </span>
                </div>
                <div className="mt-2 flex items-center gap-2 text-xs">
                  {p.proximityLevel === 'high_density' ? (
                    <span className="text-red-700 inline-flex items-center gap-1 font-medium">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      Forte proximité ({p.nearbyCount} centrale(s) voisine(s))
                    </span>
                  ) : (
                    <span className="text-emerald-700 inline-flex items-center gap-1 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Faible présence recensée
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="lg:col-span-5 p-5 rounded-xl border border-neutral-200 bg-white space-y-4">
            {!reviewingProject ? (
              <p className="text-sm text-[#777777]">
                Sélectionnez un projet d’implantation pour examiner les avertissements de proximité et enregistrer une décision.
              </p>
            ) : (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await reviewImplantationProject({
                    project: reviewingProject,
                    newStatus: reviewStatus,
                    adminNotes: reviewNotes,
                    decisionReason: reviewReason,
                    adminUid: firebaseUser.uid,
                    adminName: actorPublic?.fullName || firebaseUser.email || 'Admin UAWB',
                  });
                  setSystemFeedback(`Décision enregistrée pour ${reviewingProject.futureStationName}.`);
                }}
                className="space-y-4"
              >
                <div>
                  <div className="text-xs font-semibold text-[#FF8A00]">Instruction du dossier</div>
                  <h3 className="font-display font-bold text-lg text-[#050505]">
                    {reviewingProject.futureStationName}
                  </h3>
                  <p className="text-xs text-neutral-700 mt-1">{reviewingProject.description}</p>
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    Décision / Statut administratif
                  </label>
                  <select
                    value={reviewStatus}
                    onChange={(e) => setReviewStatus(e.target.value as ProjectStatus)}
                    className="w-full px-3 py-2 rounded-lg border border-neutral-300 bg-white text-sm"
                  >
                    {(Object.keys(PROJECT_STATUS_LABELS) as ProjectStatus[]).map((st) => (
                      <option key={st} value={st}>
                        {PROJECT_STATUS_LABELS[st]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    Motif de décision (obligatoire en cas de refus)
                  </label>
                  <input
                    type="text"
                    value={reviewReason}
                    onChange={(e) => setReviewReason(e.target.value)}
                    placeholder="Ex : Concertation programmée le..."
                    className="w-full px-3 py-2 rounded-lg border border-neutral-300 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    Observations internes
                  </label>
                  <textarea
                    rows={3}
                    value={reviewNotes}
                    onChange={(e) => setReviewNotes(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-neutral-300 text-sm"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 rounded-lg bg-[#050505] text-white text-sm font-semibold hover:bg-neutral-800 cursor-pointer"
                >
                  Enregistrer la décision et notifier
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: ZONES & CARTOGRAPHY */}
      {tab === 'carto' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form
            onSubmit={handleCreateZone}
            className="p-6 rounded-xl border border-neutral-200 bg-white space-y-4"
          >
            <h2 className="font-display font-bold text-lg text-[#050505] flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#FF8A00]" />
              Créer une zone cartographique configurable
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                value={zoneCity}
                onChange={(e) => {
                  const nextCity = e.target.value;
                  setZoneCity(nextCity);
                  const found = territories.find((t) => t.city === nextCity);
                  if (found) {
                    setZoneLat(found.centerLat);
                    setZoneLng(found.centerLng);
                    if (found.quartiers.length > 0) {
                      setZoneQuartier(found.quartiers[0]);
                    }
                  }
                }}
                className="px-3 py-2 rounded-lg border border-neutral-300 bg-white text-sm"
              >
                {territories.map((t) => (
                  <option key={t.id} value={t.city}>
                    {t.city}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                value={zoneName}
                onChange={(e) => setZoneName(e.target.value)}
                placeholder="Nom de la zone"
                className="px-3 py-2 rounded-lg border border-neutral-300 text-sm"
              />
              <input
                type="text"
                required
                value={zoneQuartier}
                onChange={(e) => setZoneQuartier(e.target.value)}
                placeholder="Quartier"
                className="px-3 py-2 rounded-lg border border-neutral-300 text-sm"
              />
            </div>
            <select
              value={zoneType}
              onChange={(e) => setZoneType(e.target.value as CoverageZoneType)}
              className="w-full px-3 py-2 rounded-lg border border-neutral-300 bg-white text-sm"
            >
              {(Object.keys(ZONE_TYPE_LABELS) as CoverageZoneType[]).map((zt) => (
                <option key={zt} value={zt}>
                  {ZONE_TYPE_LABELS[zt]}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-3 gap-3">
              <input
                type="number"
                step="0.0001"
                value={zoneLat}
                onChange={(e) => setZoneLat(Number(e.target.value))}
                placeholder="Lat"
                className="px-3 py-2 rounded-lg border border-neutral-300 font-mono text-xs"
              />
              <input
                type="number"
                step="0.0001"
                value={zoneLng}
                onChange={(e) => setZoneLng(Number(e.target.value))}
                placeholder="Lng"
                className="px-3 py-2 rounded-lg border border-neutral-300 font-mono text-xs"
              />
              <input
                type="number"
                min={50}
                max={10000}
                value={zoneRadius}
                onChange={(e) => setZoneRadius(Number(e.target.value))}
                placeholder="Rayon (m)"
                className="px-3 py-2 rounded-lg border border-neutral-300 font-mono text-xs"
              />
            </div>
            <textarea
              rows={2}
              value={zoneDesc}
              onChange={(e) => setZoneDesc(e.target.value)}
              placeholder="Observations sur la couverture ou la concentration..."
              className="w-full px-3 py-2 rounded-lg border border-neutral-300 text-sm"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#050505] text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4 text-[#FF8A00]" />
              Ajouter la zone sur la carte
            </button>
          </form>

          <div className="space-y-3">
            {zones.map((z) => (
              <div
                key={z.id}
                className="p-4 rounded-xl border border-neutral-200 bg-white flex items-start justify-between gap-3"
              >
                <div>
                  <div className="font-display font-bold text-sm text-[#050505]">{z.name}</div>
                  <div className="text-xs text-[#777777]">
                    {ZONE_TYPE_LABELS[z.zoneType]} · {z.quartier} · Rayon {z.radiusMeters} m
                  </div>
                  {z.description && <p className="text-xs text-neutral-700 mt-1">{z.description}</p>}
                </div>
                {!z.id.startsWith('demo_zone_') && (
                  <button
                    type="button"
                    onClick={() => void deleteCoverageZone(z.id)}
                    className="p-2 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: QUARTIERS, LOGO/FAVICON, TERRITORIES, ROLES & AUDIT */}
      {tab === 'systeme' && (
        <div className="space-y-8">
          {/* Logo Principal & Favicon Manager (Persisted in Firebase) */}
          <div className="p-6 rounded-xl border border-neutral-200 bg-white space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-neutral-100 pb-4">
              <div>
                <h2 className="font-display font-bold text-lg text-[#050505] flex items-center gap-2">
                  <ImageIcon className="w-5 h-5 text-[#FF8A00]" />
                  Identité visuelle : Logo principal & Favicon (Firebase)
                </h2>
                <p className="text-xs text-[#777777] mt-1">
                  Téléversez votre logo principal : il peut s’adapter automatiquement à tous les emplacements de l’application et générer le favicon de l’onglet navigateur.
                </p>
              </div>
              <button
                type="button"
                disabled={savingBranding}
                onClick={() => void handleResetDefaultBranding()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-300 bg-white text-xs font-medium text-neutral-700 hover:border-[#050505] cursor-pointer self-start sm:self-auto"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Logo par défaut
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Previews */}
              <div className="lg:col-span-5 space-y-3">
                <div className="p-4 rounded-xl bg-[#050505] text-white flex items-center gap-3">
                  <img
                    src={logoDraftUrl}
                    alt="Aperçu logo navigation"
                    className="w-12 h-12 rounded-lg object-cover border border-white/15 bg-white shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="font-display font-bold text-sm truncate">UAWB</div>
                    <div className="text-[11px] text-[#FF8A00] truncate">
                      Aperçu barre sombre / accueil
                    </div>
                  </div>
                </div>

                <div className="p-3 rounded-xl border border-neutral-200 bg-neutral-100 space-y-2">
                  <div className="text-[11px] font-medium text-[#777777]">
                    Aperçu favicon dans l’onglet du navigateur
                  </div>
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-t-lg bg-white border border-neutral-200 max-w-full">
                    <img
                      src={faviconDraftUrl || logoDraftUrl}
                      alt="Aperçu favicon"
                      className="w-4 h-4 rounded-sm object-contain shrink-0"
                    />
                    <span className="text-xs font-medium text-[#050505] truncate">
                      UAWB — Acteurs du Wi-Fi de Proximité
                    </span>
                  </div>
                </div>
              </div>

              {/* Controls */}
              <div className="lg:col-span-7 space-y-4">
                <div className="flex flex-wrap gap-3">
                  <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#050505] text-white text-xs font-semibold hover:bg-neutral-800 cursor-pointer">
                    <Upload className="w-4 h-4 text-[#FF8A00]" />
                    Choisir le logo principal
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => void handleMainLogoUpload(e)}
                      className="hidden"
                    />
                  </label>

                  <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-neutral-300 bg-white text-xs font-semibold text-[#050505] hover:border-[#FF8A00] cursor-pointer">
                    <Upload className="w-4 h-4 text-[#FF8A00]" />
                    Favicon distinct (facultatif)
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => void handleSeparateFaviconUpload(e)}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="space-y-2.5 text-xs text-neutral-700">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={applyEverywhereDraft}
                      onChange={(e) => {
                        setApplyEverywhereDraft(e.target.checked);
                        setBrandingDirty(true);
                      }}
                      className="mt-0.5 accent-[#FF8A00] w-4 h-4 shrink-0"
                    />
                    <span>
                      <strong>Adapter ce logo principal partout</strong> dans l’application (barre de navigation, accueil, connexion, espace membre, annuaire membres et exports PDF ANAPCIWI).
                    </span>
                  </label>

                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoSyncFaviconFromLogo}
                      onChange={(e) => setAutoSyncFaviconFromLogo(e.target.checked)}
                      className="mt-0.5 accent-[#FF8A00] w-4 h-4 shrink-0"
                    />
                    <span>
                      Générer automatiquement le <strong>favicon (64×64 PNG)</strong> à partir du logo principal téléversé.
                    </span>
                  </label>
                </div>

                <div className="pt-1 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={savingBranding}
                    onClick={() => void handleSaveBranding()}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#FF8A00] text-[#050505] text-xs font-semibold hover:bg-[#ff9c26] disabled:opacity-50 cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    {savingBranding
                      ? 'Enregistrement dans Firebase...'
                      : 'Enregistrer le logo et le favicon dans Firebase'}
                  </button>
                  {brandingDirty && (
                    <span className="text-xs font-medium text-[#FF8A00]">
                      Modifications non enregistrées
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Territory & Quartiers Editor (Bonoua, Bondoukou, etc.) */}
          <div className="p-6 rounded-xl border border-neutral-200 bg-white space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-neutral-100 pb-4">
              <div>
                <h2 className="font-display font-bold text-lg text-[#050505] flex items-center gap-2">
                  <Edit3 className="w-5 h-5 text-[#FF8A00]" />
                  Gestion des quartiers par commune (Bonoua, Bondoukou...)
                </h2>
                <p className="text-xs text-[#777777] mt-1">
                  Ajoutez, renommez ou supprimez des noms de quartiers. Les listes enregistrées alimentent immédiatement la recherche automatique lors des inscriptions et sur la carte.
                </p>
              </div>
              <select
                value={selectedTerritoryForEdit?.id || ''}
                onChange={(e) => setEditingTerritoryId(e.target.value)}
                className="px-3.5 py-2 rounded-lg border border-neutral-300 bg-white text-xs sm:text-sm font-medium"
              >
                {territories.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.city} ({t.region}) — {t.quartiers.length} quartiers
                  </option>
                ))}
              </select>
            </div>

            {selectedTerritoryForEdit && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={newQuartierName}
                    onChange={(e) => setNewQuartierName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddQuartierToTerritory();
                      }
                    }}
                    placeholder={`Ajouter un nouveau quartier à ${selectedTerritoryForEdit.city}...`}
                    className="flex-1 px-3.5 py-2.5 rounded-lg border border-neutral-300 text-sm focus:outline-none focus:border-[#FF8A00]"
                  />
                  <button
                    type="button"
                    onClick={handleAddQuartierToTerritory}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#050505] text-white text-xs font-semibold hover:bg-neutral-800 cursor-pointer shrink-0"
                  >
                    <Plus className="w-4 h-4 text-[#FF8A00]" />
                    Ajouter ce quartier
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-80 overflow-y-auto pr-1">
                  {editableQuartiers.map((qName, idx) => (
                    <div
                      key={`${selectedTerritoryForEdit.id}-q-${idx}`}
                      className="flex items-center gap-2 p-2 rounded-lg border border-neutral-200 bg-neutral-50"
                    >
                      <input
                        type="text"
                        value={qName}
                        onChange={(e) => handleUpdateQuartierItem(idx, e.target.value)}
                        aria-label={`Nom du quartier ${idx + 1}`}
                        className="flex-1 min-w-0 px-2.5 py-1.5 rounded border border-neutral-300 bg-white text-xs sm:text-sm text-[#050505] focus:outline-none focus:border-[#FF8A00]"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveQuartierItem(idx)}
                        aria-label={`Supprimer ${qName}`}
                        className="p-1.5 text-red-600 hover:bg-red-50 rounded-md cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-neutral-100">
                  <span className="text-xs text-[#777777]">
                    {editableQuartiers.filter((q) => q.trim()).length} quartiers configurés pour{' '}
                    <strong className="text-[#050505]">{selectedTerritoryForEdit.city}</strong>
                  </span>
                  <button
                    type="button"
                    disabled={savingQuartiers}
                    onClick={() => void handleSaveTerritoryQuartiers()}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#FF8A00] text-[#050505] text-xs font-semibold hover:bg-[#ff9c26] disabled:opacity-50 cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    {savingQuartiers
                      ? 'Enregistrement...'
                      : 'Enregistrer les modifications dans Firebase'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Live Counters & Demo Data Control */}
          <div className="p-6 rounded-xl border border-neutral-200 bg-neutral-50 space-y-4">
            <div className="flex items-center gap-2">
              <Database className="w-5 h-5 text-[#FF8A00]" />
              <h2 className="font-display font-bold text-lg text-[#050505]">
                Compteurs en temps réel & Nettoyage des données
              </h2>
            </div>
            <p className="text-xs text-neutral-700 leading-relaxed">
              Les statistiques publiques démarrent à 0 et évoluent en temps réel à chaque nouvelle inscription ou centrale enregistrée. Vous pouvez recalculer les compteurs globaux ou purger d’éventuels enregistrements marqués <code className="font-mono">isDemo: true</code>.
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={busyAction}
                onClick={() => void handleRecomputeStats()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#050505] text-white text-xs font-semibold hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5 text-[#FF8A00]" />
                Recalculer les compteurs temps réel
              </button>
              <button
                type="button"
                disabled={busyAction}
                onClick={() => void handlePurgeDemo()}
                className="px-4 py-2.5 rounded-lg border border-red-300 bg-white text-red-700 text-xs font-semibold hover:bg-red-50 disabled:opacity-50 cursor-pointer"
              >
                Purger toutes les données de démonstration
              </button>
              <button
                type="button"
                disabled={busyAction}
                onClick={() => void handleSeedDemo()}
                className="px-4 py-2.5 rounded-lg border border-neutral-300 bg-white text-neutral-700 text-xs font-medium hover:border-[#050505] disabled:opacity-50 cursor-pointer"
              >
                Charger un jeu d’essai (tests uniquement)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Multi-city Expansion */}
            <form
              onSubmit={handleCreateTerritory}
              className="p-6 rounded-xl border border-neutral-200 bg-white space-y-4"
            >
              <h3 className="font-display font-bold text-base text-[#050505] flex items-center gap-2">
                <Globe className="w-4 h-4 text-[#FF8A00]" />
                Évolutivité nationale : Ajouter une union locale / ville
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={newRegion}
                  onChange={(e) => setNewRegion(e.target.value)}
                  placeholder="Région (ex : Poro)"
                  className="px-3 py-2 rounded-lg border border-neutral-300 text-sm"
                />
                <input
                  type="text"
                  required
                  value={newCity}
                  onChange={(e) => setNewCity(e.target.value)}
                  placeholder="Ville (ex : Korhogo)"
                  className="px-3 py-2 rounded-lg border border-neutral-300 text-sm"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  value={newUnionName}
                  onChange={(e) => setNewUnionName(e.target.value)}
                  placeholder="Nom de l'union locale"
                  className="col-span-2 px-3 py-2 rounded-lg border border-neutral-300 text-sm"
                />
                <input
                  type="text"
                  required
                  value={newUnionCode}
                  onChange={(e) => setNewUnionCode(e.target.value)}
                  placeholder="Code (ex : UAWK)"
                  className="px-3 py-2 rounded-lg border border-neutral-300 text-sm font-mono"
                />
              </div>
              <input
                type="text"
                value={newQuartiers}
                onChange={(e) => setNewQuartiers(e.target.value)}
                placeholder="Quartiers séparés par des virgules"
                className="w-full px-3 py-2 rounded-lg border border-neutral-300 text-sm"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#FF8A00] text-[#050505] text-xs font-semibold cursor-pointer"
              >
                Ajouter le territoire
              </button>
            </form>

            {/* Role Assignment (Super Admin only) */}
            {isSuperAdmin && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!targetRoleUid.trim() || !targetRoleEmail.trim()) return;
                  await assignAdminRole({
                    uid: targetRoleUid.trim(),
                    email: targetRoleEmail.trim(),
                    role: targetRoleType,
                    assignedCity: targetRoleCity,
                    grantedBy: firebaseUser.uid,
                  });
                  setTargetRoleUid('');
                  setTargetRoleEmail('');
                  setSystemFeedback('Rôle attribué avec succès.');
                }}
                className="p-6 rounded-xl border border-neutral-200 bg-white space-y-4"
              >
                <h3 className="font-display font-bold text-base text-[#050505]">
                  Gestion des rôles (Super Administrateur)
                </h3>
                <select
                  value={targetRoleUid}
                  onChange={(e) => {
                    const uid = e.target.value;
                    setTargetRoleUid(uid);
                    const priv = actorPrivates[uid];
                    if (priv?.email) setTargetRoleEmail(priv.email);
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-neutral-300 bg-white text-sm"
                >
                  <option value="">Sélectionner un acteur inscrit...</option>
                  {actors
                    .filter((a) => !a.isDemo)
                    .map((a) => (
                      <option key={a.uid} value={a.uid}>
                        {a.fullName} ({a.city})
                      </option>
                    ))}
                </select>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="email"
                    required
                    value={targetRoleEmail}
                    onChange={(e) => setTargetRoleEmail(e.target.value)}
                    placeholder="Email du compte"
                    className="px-3 py-2 rounded-lg border border-neutral-300 text-sm"
                  />
                  <select
                    value={targetRoleType}
                    onChange={(e) => setTargetRoleType(e.target.value as AdminRoleRecord['role'])}
                    className="px-3 py-2 rounded-lg border border-neutral-300 bg-white text-sm"
                  >
                    <option value="local_admin">Administrateur local</option>
                    <option value="anapciwi_rep">Représentant ANAPCIWI</option>
                    <option value="super_admin">Super Administrateur</option>
                  </select>
                </div>
                <input
                  type="text"
                  value={targetRoleCity}
                  onChange={(e) => setTargetRoleCity(e.target.value)}
                  placeholder="Ville assignée"
                  className="w-full px-3 py-2 rounded-lg border border-neutral-300 text-sm"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#050505] text-white text-xs font-semibold cursor-pointer"
                >
                  Attribuer les droits
                </button>
              </form>
            )}
          </div>

          {/* Audit Logs */}
          <div className="p-6 rounded-xl border border-neutral-200 bg-white space-y-3">
            <h3 className="font-display font-bold text-base text-[#050505]">
              Journal des actions administratives et exports ({auditLogs.length})
            </h3>
            <div className="max-h-72 overflow-y-auto divide-y divide-neutral-100 text-xs">
              {auditLogs.slice(0, 30).map((log) => (
                <div key={log.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="font-mono font-semibold text-[#050505]">{log.actionType}</span>
                    <span className="text-[#777777]"> · {log.details}</span>
                  </div>
                  <span className="font-mono text-[11px] text-[#777777] shrink-0">
                    {log.targetCollection}/{log.targetId}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
