import React, { useEffect, useMemo, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore';
import { AlertTriangle, ArrowLeft, Printer, ShieldCheck, X } from 'lucide-react';
import { AdminDashboard } from './components/AdminDashboard';
import { AnapciwiSpace } from './components/AnapciwiSpace';
import { AuthRegistrationView } from './components/AuthRegistrationView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ImplantationManager } from './components/ImplantationManager';
import { InteractiveMapView, type MapFocusTarget } from './components/InteractiveMapView';
import { LandingPage } from './components/LandingPage';
import { MemberDashboard } from './components/MemberDashboard';
import { MembersDirectoryView } from './components/MembersDirectoryView';
import { NewsSection } from './components/NewsSection';
import { PrivacyModal } from './components/PrivacyModal';
import { type AppSection, TopBar } from './components/TopBar';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { BrandingProvider, useBranding } from './contexts/BrandingContext';
import { db, handleFirestoreError, OperationType } from './lib/firebase';
import { mergeTerritoriesWithDefaults, SUPER_ADMIN_EMAIL } from './lib/geo';
import { getSharedReportById } from './services/uawbService';
import {
  type ActorPrivate,
  type ActorPublic,
  type AnapciwiReport,
  type AuditLog,
  type CoverageZone,
  type ImplantationProject,
  type NewsArticle,
  type NotificationItem,
  type PublicStats,
  type StationPrivate,
  type StationPublic,
  type Territory,
} from './types/uawb';

const SharedReportView: React.FC<{
  reportId: string;
  token: string;
  onExit: () => void;
}> = ({ reportId, token, onExit }) => {
  const { logoUrl } = useBranding();
  const [loading, setLoading] = useState(true);
  const [report, setReport] = useState<AnapciwiReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const fetched = await getSharedReportById(reportId);
        if (!active) return;
        if (!fetched || !fetched.isShareActive || fetched.shareToken !== token) {
          setError("Ce lien de partage de rapport est invalide, expiré ou désactivé par l'administration.");
        } else {
          setReport(fetched);
        }
      } catch {
        if (active) {
          setError('Impossible de charger le rapport officiel ANAPCIWI.');
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [reportId, token]);

  return (
    <div className="min-h-screen bg-neutral-50 text-[#050505] py-10 px-4">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="no-print flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-neutral-300 bg-white text-xs font-semibold hover:border-[#050505] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Retour à la plateforme UAWB
          </button>
          {report && (
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#050505] text-white text-xs font-semibold cursor-pointer"
            >
              <Printer className="w-4 h-4 text-[#FF8A00]" />
              Imprimer / Enregistrer en PDF
            </button>
          )}
        </div>

        {loading ? (
          <div className="p-10 rounded-xl border border-neutral-200 bg-white text-center text-sm text-[#777777]">
            Chargement du rapport officiel ANAPCIWI...
          </div>
        ) : error ? (
          <div className="p-8 rounded-xl border border-red-200 bg-white text-center space-y-3">
            <ShieldCheck className="w-8 h-8 text-red-600 mx-auto" />
            <h1 className="font-display font-bold text-lg text-[#050505]">Accès refusé</h1>
            <p className="text-sm text-[#777777]">{error}</p>
          </div>
        ) : report ? (
          <div className="p-8 rounded-xl border border-neutral-200 bg-white space-y-6">
            <div className="flex items-center justify-between border-b border-neutral-200 pb-5">
              <div className="flex items-center gap-4">
                <img
                  src={logoUrl}
                  alt="Logo UAWB"
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded-lg object-cover border border-neutral-200"
                />
                <div>
                  <div className="font-display font-bold text-lg text-[#050505]">
                    UNION DES ACTEURS DU WIFI DE BONDOUKOU (UAWB)
                  </div>
                  <div className="text-xs text-[#FF8A00] font-semibold">
                    {report.title}
                  </div>
                </div>
              </div>
              <div className="text-right text-xs text-[#777777]">
                <div>Période : {report.periodLabel}</div>
                <div>Territoire : {report.territoryCity}</div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
              <div className="p-4 rounded-lg bg-neutral-50 border border-neutral-200">
                <div className="font-mono text-2xl font-semibold tabular-nums">
                  {report.totalActors}
                </div>
                <div className="text-xs text-[#777777] mt-1">Acteurs recensés</div>
              </div>
              <div className="p-4 rounded-lg bg-neutral-50 border border-neutral-200">
                <div className="font-mono text-2xl font-semibold text-[#FF8A00] tabular-nums">
                  {report.anapciwiMembers}
                </div>
                <div className="text-xs text-[#777777] mt-1">Membres ANAPCIWI</div>
              </div>
              <div className="p-4 rounded-lg bg-neutral-50 border border-neutral-200">
                <div className="font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
                  {report.anapciwiVerified}
                </div>
                <div className="text-xs text-[#777777] mt-1">Adhésions vérifiées</div>
              </div>
              <div className="p-4 rounded-lg bg-neutral-50 border border-neutral-200">
                <div className="font-mono text-2xl font-semibold tabular-nums">
                  {report.anapciwiPending} / {report.nonMembers}
                </div>
                <div className="text-xs text-[#777777] mt-1">En cours / Non-membres</div>
              </div>
              <div className="p-4 rounded-lg bg-neutral-50 border border-neutral-200">
                <div className="font-mono text-2xl font-semibold tabular-nums">
                  {report.totalStations}
                </div>
                <div className="text-xs text-[#777777] mt-1">Centrales enregistrées</div>
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-neutral-100">
              <h2 className="font-display font-bold text-sm text-[#050505]">
                Recommandations officielles de l’association locale
              </h2>
              <p className="text-sm text-neutral-700 leading-relaxed whitespace-pre-line">
                {report.recommendations}
              </p>
            </div>

            <div className="pt-4 border-t border-neutral-200 flex items-center justify-between text-xs text-[#777777]">
              <span>Document transmis par : {report.generatedByName}</span>
              <span>Conforme à la loi ivoirienne n° 2013-450</span>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};

const MainShell: React.FC = () => {
  const { firebaseUser, authReady, needsRegistration } = useAuth();
  const [activeSection, setActiveSection] = useState<AppSection>('accueil');
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [mapFocusTarget, setMapFocusTarget] = useState<MapFocusTarget | null>(null);

  // URL Query check for shared ANAPCIWI report
  const [sharedParams, setSharedParams] = useState<{ reportId: string; token: string } | null>(() => {
    const params = new URLSearchParams(window.location.search);
    const rapport = params.get('rapport');
    const token = params.get('token');
    return rapport && token ? { reportId: rapport, token } : null;
  });

  // Firestore real-time states
  const [liveStats, setLiveStats] = useState<PublicStats | null>(null);
  const [liveTerritories, setLiveTerritories] = useState<Territory[]>([]);
  const [liveStations, setLiveStations] = useState<StationPublic[]>([]);
  const [stationPrivates, setStationPrivates] = useState<Record<string, StationPrivate>>({});
  const [liveZones, setLiveZones] = useState<CoverageZone[]>([]);
  const [liveNews, setLiveNews] = useState<NewsArticle[]>([]);
  const [projects, setProjects] = useState<ImplantationProject[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [actors, setActors] = useState<ActorPublic[]>([]);
  const [actorPrivates, setActorPrivates] = useState<Record<string, ActorPrivate>>({});
  const [reports, setReports] = useState<AnapciwiReport[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  useEffect(() => {
    (window as unknown as { __UAWB_MOUNTED__?: boolean }).__UAWB_MOUNTED__ = true;
    const onQuota = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  const isBootstrappedSuper = Boolean(
    firebaseUser?.emailVerified && firebaseUser?.email === SUPER_ADMIN_EMAIL
  );

  // Public Firestore real-time listeners
  useEffect(() => {
    if (!authReady) return;

    const unsubStats = onSnapshot(
      doc(db, 'public_stats', 'global'),
      (snap) => {
        setLiveStats(snap.exists() ? (snap.data() as PublicStats) : null);
      },
      () => {
        // Ignore if stats document not yet initialized
      }
    );

    const actorsSource = isBootstrappedSuper
      ? collection(db, 'actors_public')
      : query(
          collection(db, 'actors_public'),
          where('accountStatus', 'in', ['pending_verification', 'verified'])
        );

    const unsubActors = onSnapshot(
      actorsSource,
      (snap) => {
        setActors(snap.docs.map((d) => d.data() as ActorPublic));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'actors_public');
      }
    );

    const territoriesSource = isBootstrappedSuper
      ? collection(db, 'territories')
      : query(collection(db, 'territories'), where('isActive', 'in', [true, false]));

    const unsubTerritories = onSnapshot(
      territoriesSource,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as Territory);
        setLiveTerritories(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'territories');
      }
    );

    const stationsSource = isBootstrappedSuper
      ? collection(db, 'stations_public')
      : query(collection(db, 'stations_public'), where('status', 'in', ['active', 'inactive']));

    const unsubStations = onSnapshot(
      stationsSource,
      (snap) => {
        setLiveStations(snap.docs.map((d) => d.data() as StationPublic));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'stations_public');
      }
    );

    const zonesSource = isBootstrappedSuper
      ? collection(db, 'coverage_zones')
      : query(
          collection(db, 'coverage_zones'),
          where('zoneType', 'in', [
            'coverage_circle',
            'coverage_polygon',
            'underserved_opportunity',
            'high_density_attention',
          ])
        );

    const unsubZones = onSnapshot(
      zonesSource,
      (snap) => {
        setLiveZones(snap.docs.map((d) => d.data() as CoverageZone));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'coverage_zones');
      }
    );

    const newsSource = isBootstrappedSuper
      ? collection(db, 'news')
      : query(collection(db, 'news'), where('isPublished', '==', true));

    const unsubNews = onSnapshot(
      newsSource,
      (snap) => {
        setLiveNews(snap.docs.map((d) => d.data() as NewsArticle));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'news');
      }
    );

    return () => {
      unsubStats();
      unsubActors();
      unsubTerritories();
      unsubStations();
      unsubZones();
      unsubNews();
    };
  }, [authReady, isBootstrappedSuper]);

  // Authenticated private & operational listeners
  useEffect(() => {
    if (!authReady || !firebaseUser) {
      setStationPrivates({});
      setProjects([]);
      setNotifications([]);
      setActorPrivates({});
      setReports([]);
      setAuditLogs([]);
      return;
    }

    const uid = firebaseUser.uid;
    const privStationsQ = isBootstrappedSuper
      ? collection(db, 'stations_private')
      : query(collection(db, 'stations_private'), where('ownerUid', '==', uid));

    const unsubPrivStations = onSnapshot(
      privStationsQ,
      (snap) => {
        const map: Record<string, StationPrivate> = {};
        snap.docs.forEach((d) => {
          const item = d.data() as StationPrivate;
          map[item.id] = item;
        });
        setStationPrivates(map);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'stations_private');
      }
    );

    const projQ = isBootstrappedSuper
      ? collection(db, 'implantation_projects')
      : query(collection(db, 'implantation_projects'), where('ownerUid', '==', uid));

    const unsubProjects = onSnapshot(
      projQ,
      (snap) => {
        setProjects(snap.docs.map((d) => d.data() as ImplantationProject));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'implantation_projects');
      }
    );

    const notifQ = query(collection(db, 'notifications'), where('recipientUid', '==', uid));
    const unsubNotifs = onSnapshot(
      notifQ,
      (snap) => {
        setNotifications(snap.docs.map((d) => d.data() as NotificationItem));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'notifications');
      }
    );

    let unsubActorPrivs: (() => void) | undefined;
    let unsubReports: (() => void) | undefined;
    let unsubLogs: (() => void) | undefined;

    if (isBootstrappedSuper) {
      unsubActorPrivs = onSnapshot(
        collection(db, 'actors_private'),
        (snap) => {
          const map: Record<string, ActorPrivate> = {};
          snap.docs.forEach((d) => {
            const item = d.data() as ActorPrivate;
            map[item.ownerUid] = item;
          });
          setActorPrivates(map);
        },
        (err) => {
          handleFirestoreError(err, OperationType.LIST, 'actors_private');
        }
      );

      unsubReports = onSnapshot(
        collection(db, 'anapciwi_reports'),
        (snap) => {
          setReports(snap.docs.map((d) => d.data() as AnapciwiReport));
        },
        (err) => {
          handleFirestoreError(err, OperationType.LIST, 'anapciwi_reports');
        }
      );

      unsubLogs = onSnapshot(
        collection(db, 'audit_logs'),
        (snap) => {
          setAuditLogs(snap.docs.map((d) => d.data() as AuditLog));
        },
        (err) => {
          handleFirestoreError(err, OperationType.LIST, 'audit_logs');
        }
      );
    }

    return () => {
      unsubPrivStations();
      unsubProjects();
      unsubNotifs();
      if (unsubActorPrivs) unsubActorPrivs();
      if (unsubReports) unsubReports();
      if (unsubLogs) unsubLogs();
    };
  }, [authReady, firebaseUser, isBootstrappedSuper]);

  const territories = useMemo(
    () => mergeTerritoriesWithDefaults(liveTerritories),
    [liveTerritories]
  );
  const stations = liveStations;
  const zones = liveZones;
  const news = liveNews;

  // Real-time live counters starting strictly from 0 (no demo fallback data)
  const stats: PublicStats = useMemo(() => {
    return {
      totalActors: actors.length,
      totalStations: stations.length,
      activeStations: stations.filter((s) => s.status === 'active').length,
      inactiveStations: stations.filter((s) => s.status === 'inactive').length,
      anapciwiMembers: actors.filter(
        (a) => a.anapciwiStatus === 'membre_declare' || a.anapciwiStatus === 'membre_verifie'
      ).length,
      anapciwiNonMembers: actors.filter((a) => a.anapciwiStatus === 'non_membre').length,
      anapciwiPending: actors.filter((a) => a.anapciwiStatus === 'en_cours').length,
      totalZones: zones.length,
      totalProjects: isBootstrappedSuper
        ? projects.length
        : Math.max(liveStats?.totalProjects ?? 0, projects.length),
    };
  }, [actors, stations, zones, projects.length, isBootstrappedSuper, liveStats]);

  const handleNavigate = (section: AppSection) => {
    setActiveSection(section);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (sharedParams) {
    return (
      <SharedReportView
        reportId={sharedParams.reportId}
        token={sharedParams.token}
        onExit={() => {
          window.history.replaceState({}, '', window.location.pathname);
          setSharedParams(null);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip flex flex-col bg-[#FFFFFF] text-[#050505]">
      {/* Google Maps Tier 2 Quota Exceeded Sticky Banner */}
      {quotaExceeded && (
        <div
          role="alert"
          className="no-print sticky top-0 z-50 bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs sm:text-sm flex items-center justify-between gap-4"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              Service Google Maps temporairement limité (quota ou clé API de démonstration). Certaines fonctionnalités cartographiques avancées peuvent être indisponibles ; les formulaires et coordonnées manuelles restent opérationnels.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setQuotaExceeded(false)}
            aria-label="Fermer l'avertissement"
            className="p-1 rounded hover:bg-amber-100 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <TopBar activeSection={activeSection} onNavigate={handleNavigate} />

      <main className="flex-1 w-full max-w-full overflow-x-clip">
        {activeSection === 'accueil' && (
          <LandingPage
            stats={stats}
            news={news}
            stations={stations}
            onNavigate={handleNavigate}
            onOpenPrivacy={() => setPrivacyOpen(true)}
          />
        )}

        {activeSection === 'carte' && (
          <InteractiveMapView
            stations={stations}
            stationPrivates={stationPrivates}
            zones={zones}
            projects={projects}
            territories={territories}
            focusTarget={mapFocusTarget}
          />
        )}

        {activeSection === 'membres' && (
          <MembersDirectoryView
            actors={actors}
            stations={stations}
            territories={territories}
            onInspectOnMap={(target) => {
              setMapFocusTarget({ ...target, nonce: Date.now() });
              handleNavigate('carte');
            }}
            onJoinClick={() => handleNavigate('inscription')}
          />
        )}

        {activeSection === 'actualites' && <NewsSection news={news} />}

        {activeSection === 'inscription' && (
          <AuthRegistrationView
            territories={territories}
            stations={stations}
            initialMode="register"
            onComplete={() => handleNavigate('accueil')}
            onOpenPrivacy={() => setPrivacyOpen(true)}
          />
        )}

        {activeSection === 'espace' &&
          (!firebaseUser || needsRegistration ? (
            <AuthRegistrationView
              territories={territories}
              stations={stations}
              initialMode="login"
              onComplete={() => handleNavigate('accueil')}
              onOpenPrivacy={() => setPrivacyOpen(true)}
            />
          ) : (
            <MemberDashboard
              stations={stations}
              stationPrivates={stationPrivates}
              projects={projects}
              notifications={notifications}
              news={news}
              territories={territories}
              onNavigate={handleNavigate}
            />
          ))}

        {activeSection === 'implantation' && (
          <ImplantationManager
            stations={stations}
            projects={projects}
            territories={territories}
          />
        )}

        {activeSection === 'anapciwi' && (
          <AnapciwiSpace
            actors={actors}
            actorPrivates={actorPrivates}
            stations={stations}
            reports={reports}
          />
        )}

        {activeSection === 'admin' && (
          <AdminDashboard
            actors={actors}
            actorPrivates={actorPrivates}
            stations={stations}
            stationPrivates={stationPrivates}
            zones={zones}
            projects={projects}
            territories={territories}
            auditLogs={auditLogs}
          />
        )}
      </main>

      <PrivacyModal open={privacyOpen} onClose={() => setPrivacyOpen(false)} />
    </div>
  );
};

export default function App() {
  const mapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;

  return (
    <ErrorBoundary>
      <AuthProvider>
        <BrandingProvider>
          {mapsApiKey ? (
            <APIProvider apiKey={mapsApiKey} language="fr" region="CI">
              <MainShell />
            </APIProvider>
          ) : (
            <MainShell />
          )}
        </BrandingProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
