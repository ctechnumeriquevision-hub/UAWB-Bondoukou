import React, { useState } from 'react';
import {
  Bell,
  Check,
  Compass,
  LogOut,
  MailCheck,
  MapPin,
  MessageSquare,
  Newspaper,
  ShieldCheck,
  UserCog,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useBranding } from '../contexts/BrandingContext';
import { SUPER_ADMIN_EMAIL } from '../lib/geo';
import { isSyntheticPhoneAuthEmail } from '../lib/phoneAuth';
import {
  logAuditAction,
  markNotificationRead,
  createNotification,
} from '../services/uawbService';
import {
  ANAPCIWI_LABELS,
  EXPERIENCE_LABELS,
  NEWS_CATEGORY_LABELS,
  OWNERSHIP_LABELS,
  PROJECT_STATUS_LABELS,
  type ImplantationProject,
  type NewsArticle,
  type NotificationItem,
  type StationPrivate,
  type StationPublic,
  type Territory,
} from '../types/uawb';
import type { AppSection } from './TopBar';
import { StationManager } from './StationManager';

interface MemberDashboardProps {
  stations: StationPublic[];
  stationPrivates: Record<string, StationPrivate>;
  projects: ImplantationProject[];
  notifications: NotificationItem[];
  news: NewsArticle[];
  territories: Territory[];
  onNavigate: (section: AppSection) => void;
}

export const MemberDashboard: React.FC<MemberDashboardProps> = ({
  stations,
  stationPrivates,
  projects,
  notifications,
  news,
  territories,
  onNavigate,
}) => {
  const {
    firebaseUser,
    actorPublic,
    actorPrivate,
    logout,
    isSuspended,
    sendAdminVerificationEmail,
    refreshAuthUser,
  } = useAuth();
  const { logoUrl } = useBranding();
  const [activeTab, setActiveTab] = useState<'centrales' | 'projets' | 'notifications' | 'contact'>(
    'centrales'
  );
  const [adminMsgSubject, setAdminMsgSubject] = useState('');
  const [adminMsgBody, setAdminMsgBody] = useState('');
  const [msgSent, setMsgSent] = useState(false);
  const [verificationFeedback, setVerificationFeedback] = useState<string | null>(null);
  const [verificationBusy, setVerificationBusy] = useState(false);

  if (!firebaseUser || !actorPublic) return null;

  const isUnverifiedSuperAdmin =
    firebaseUser.email === SUPER_ADMIN_EMAIL && !firebaseUser.emailVerified;

  const myStations = stations.filter((s) => s.ownerUid === firebaseUser.uid);
  const myProjects = projects.filter((p) => p.ownerUid === firebaseUser.uid);
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const handleSendAdminVerification = async () => {
    setVerificationBusy(true);
    setVerificationFeedback(null);
    try {
      await sendAdminVerificationEmail();
      setVerificationFeedback(
        `Lien de vérification envoyé à ${firebaseUser.email}. Consultez votre boîte de réception puis cliquez sur « J’ai vérifié mon e-mail ».`
      );
    } catch {
      setVerificationFeedback(
        'Impossible d’envoyer le lien pour le moment. Patientez quelques instants avant de réessayer.'
      );
    } finally {
      setVerificationBusy(false);
    }
  };

  const handleRefreshAdminVerification = async () => {
    setVerificationBusy(true);
    setVerificationFeedback(null);
    try {
      await refreshAuthUser();
    } finally {
      setVerificationBusy(false);
    }
  };

  const handleSendAdminMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminMsgSubject.trim() || !adminMsgBody.trim()) return;
    const realEmail =
      firebaseUser.email && !isSyntheticPhoneAuthEmail(firebaseUser.email)
        ? firebaseUser.email
        : undefined;
    await logAuditAction({
      actorUid: firebaseUser.uid,
      actorEmail: realEmail,
      actionType: 'MEMBER_CONTACT_ADMIN',
      targetCollection: 'actors_public',
      targetId: firebaseUser.uid,
      details: `[${adminMsgSubject.trim()}] ${adminMsgBody.trim()}`,
    });
    await createNotification({
      recipientUid: firebaseUser.uid,
      title: 'Message transmis à l’administration UAWB',
      message: `Objet : ${adminMsgSubject.trim()}. Le bureau local vous répondra via votre espace ou sur WhatsApp.`,
      notifType: 'admin',
      channelHint: 'whatsapp_ready',
    });
    setAdminMsgSubject('');
    setAdminMsgBody('');
    setMsgSent(true);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {isUnverifiedSuperAdmin && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 text-xs sm:text-sm space-y-3">
          <div className="flex items-start gap-3">
            <MailCheck className="w-5 h-5 text-[#FF8A00] shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold">
                Vérification de votre adresse Super Administrateur requise
              </div>
              <p className="text-xs text-amber-900 mt-1">
                Votre compte ({firebaseUser.email}) doit confirmer son adresse e-mail pour débloquer l’onglet Administration et les outils Super Admin.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 pl-8">
            <button
              type="button"
              disabled={verificationBusy}
              onClick={() => void handleSendAdminVerification()}
              className="px-3.5 py-2 rounded-lg bg-[#050505] text-white text-xs font-semibold hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
            >
              Envoyer le lien de vérification
            </button>
            <button
              type="button"
              disabled={verificationBusy}
              onClick={() => void handleRefreshAdminVerification()}
              className="px-3.5 py-2 rounded-lg border border-amber-300 bg-white text-xs font-semibold text-amber-950 hover:border-[#050505] disabled:opacity-50 cursor-pointer"
            >
              J’ai vérifié mon e-mail
            </button>
          </div>
          {verificationFeedback && (
            <p className="text-xs text-amber-900 pl-8 font-medium">{verificationFeedback}</p>
          )}
        </div>
      )}

      {isSuspended && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm">
          Votre compte professionnel est actuellement suspendu par l’administration UAWB. Contactez le bureau exécutif via l’onglet « Contacter l’administration ».
        </div>
      )}

      {/* Header Profile Summary */}
      <div className="p-6 rounded-xl bg-[#050505] text-white flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex items-start sm:items-center gap-4">
          <img
            src={actorPublic.photoUrl || actorPrivate?.photoUrl || logoUrl}
            alt={actorPublic.fullName}
            referrerPolicy="no-referrer"
            className="w-14 h-14 rounded-xl object-cover border border-white/15 shrink-0"
          />
          <div>
            <div className="text-xs text-[#FF8A00] font-medium">
              Espace Personnel du Membre · {actorPublic.city} ({actorPublic.quartier})
            </div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-white mt-0.5">
              {actorPublic.fullName}
            </h1>
            <div className="text-xs text-neutral-400 mt-1 flex flex-wrap items-center gap-2">
              <span>{actorPublic.businessName}</span>
              <span aria-hidden="true">·</span>
              <span>{OWNERSHIP_LABELS[actorPublic.ownershipRole]}</span>
              <span aria-hidden="true">·</span>
              <span>Expérience : {EXPERIENCE_LABELS[actorPublic.experienceYears]}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('inscription')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium text-white cursor-pointer whitespace-nowrap"
          >
            <UserCog className="w-3.5 h-3.5 text-[#FF8A00]" />
            Modifier mon profil
          </button>
          <button
            type="button"
            onClick={() => onNavigate('carte')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium text-white cursor-pointer whitespace-nowrap"
          >
            <MapPin className="w-3.5 h-3.5 text-[#FF8A00]" />
            Consulter la carte
          </button>
          <button
            type="button"
            onClick={() => onNavigate('implantation')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#FF8A00] text-[#050505] text-xs font-semibold hover:bg-[#ff9c26] cursor-pointer whitespace-nowrap"
          >
            <Compass className="w-3.5 h-3.5" />
            Nouvelle implantation
          </button>
          <button
            type="button"
            onClick={() => void logout()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-white/20 text-xs font-medium text-neutral-300 hover:text-white cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            Déconnexion
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-xl border border-neutral-200 bg-white">
          <div className="text-xs text-[#777777]">Statut adhésion ANAPCIWI</div>
          <div className="font-display font-bold text-sm text-[#050505] mt-1.5">
            {ANAPCIWI_LABELS[actorPublic.anapciwiStatus]}
          </div>
          <button
            type="button"
            onClick={() => onNavigate('inscription')}
            className="text-xs text-[#FF8A00] font-medium hover:underline mt-2 cursor-pointer"
          >
            Mettre à jour mon statut
          </button>
        </div>

        <div className="p-5 rounded-xl border border-neutral-200 bg-white">
          <div className="text-xs text-[#777777]">Centrales enregistrées</div>
          <div className="font-mono text-2xl font-semibold text-[#050505] tabular-nums mt-1">
            {myStations.length}
          </div>
          <div className="text-xs text-[#777777] mt-1">
            {myStations.filter((s) => s.status === 'active').length} active(s)
          </div>
        </div>

        <div className="p-5 rounded-xl border border-neutral-200 bg-white">
          <div className="text-xs text-[#777777]">Demandes d’implantation</div>
          <div className="font-mono text-2xl font-semibold text-[#050505] tabular-nums mt-1">
            {myProjects.length}
          </div>
          <button
            type="button"
            onClick={() => onNavigate('implantation')}
            className="text-xs text-[#FF8A00] font-medium hover:underline mt-1 cursor-pointer"
          >
            Déclarer un projet
          </button>
        </div>

        <div className="p-5 rounded-xl border border-neutral-200 bg-white">
          <div className="text-xs text-[#777777]">Notifications non lues</div>
          <div className="font-mono text-2xl font-semibold text-[#FF8A00] tabular-nums mt-1">
            {unreadCount}
          </div>
          <div className="text-xs text-[#777777] mt-1">
            Canal WhatsApp : {actorPrivate?.whatsappPhone || 'Configuré'}
          </div>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-neutral-200 pb-3">
        {[
          { id: 'centrales', label: `Mes centrales (${myStations.length})` },
          { id: 'projets', label: `Mes projets (${myProjects.length})` },
          { id: 'notifications', label: `Notifications (${notifications.length})` },
          { id: 'contact', label: "Contacter l'administration" },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() =>
              setActiveTab(tab.id as 'centrales' | 'projets' | 'notifications' | 'contact')
            }
            className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === tab.id
                ? 'bg-[#050505] text-white'
                : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === 'centrales' && (
        <StationManager
          stations={stations}
          stationPrivates={stationPrivates}
          territories={territories}
        />
      )}

      {activeTab === 'projets' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-lg text-[#050505]">
              Suivi de mes demandes d’implantation
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('implantation')}
              className="px-4 py-2 rounded-lg bg-[#FF8A00] text-[#050505] text-xs font-semibold cursor-pointer"
            >
              Nouvelle demande
            </button>
          </div>
          {myProjects.length === 0 ? (
            <div className="p-8 rounded-xl border border-neutral-200 bg-white text-center text-sm text-[#777777]">
              Aucune demande d’implantation en cours.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {myProjects.map((p) => (
                <div key={p.id} className="p-5 rounded-xl border border-neutral-200 bg-white space-y-2">
                  <div className="flex justify-between items-start gap-2">
                    <div className="font-display font-bold text-base">{p.futureStationName}</div>
                    <span className="text-xs font-semibold text-[#FF8A00]">
                      {PROJECT_STATUS_LABELS[p.status]}
                    </span>
                  </div>
                  <div className="text-xs text-[#777777]">
                    {p.city} · {p.quartier} · Lancement : {p.plannedLaunchDate}
                  </div>
                  <p className="text-xs text-neutral-700">{p.description}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'notifications' && (
        <div className="space-y-3">
          {notifications.length === 0 ? (
            <div className="p-8 rounded-xl border border-neutral-200 bg-white text-center text-sm text-[#777777]">
              Aucune notification reçue pour le moment.
            </div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className={`p-4 rounded-xl border flex items-start justify-between gap-4 ${
                  n.isRead ? 'border-neutral-200 bg-white' : 'border-[#FF8A00] bg-orange-50/40'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Bell className="w-4 h-4 text-[#FF8A00]" />
                    <span className="font-display font-semibold text-sm text-[#050505]">
                      {n.title}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-700 leading-relaxed">{n.message}</p>
                </div>
                {!n.isRead && (
                  <button
                    type="button"
                    onClick={() => void markNotificationRead(n.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-neutral-300 text-xs font-medium hover:border-[#050505] cursor-pointer shrink-0"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Lu
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'contact' && (
        <form
          onSubmit={handleSendAdminMessage}
          className="max-w-2xl p-6 rounded-xl border border-neutral-200 bg-white space-y-4"
        >
          <div className="flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-[#FF8A00]" />
            <h2 className="font-display font-bold text-lg text-[#050505]">
              Contacter l’administration UAWB Bondoukou
            </h2>
          </div>
          {msgSent && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
              Votre message a bien été enregistré et transmis à l’administration locale.
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1.5">Objet *</label>
            <input
              type="text"
              required
              value={adminMsgSubject}
              onChange={(e) => setAdminMsgSubject(e.target.value)}
              placeholder="Ex : Demande de médiation, mise à jour ANAPCIWI, assistance technique"
              className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1.5">Message *</label>
            <textarea
              rows={4}
              required
              value={adminMsgBody}
              onChange={(e) => setAdminMsgBody(e.target.value)}
              placeholder="Décrivez votre besoin ou votre demande..."
              className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-300 text-sm"
            />
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 rounded-lg bg-[#050505] text-white text-sm font-semibold hover:bg-neutral-800 cursor-pointer"
          >
            Envoyer le message
          </button>
        </form>
      )}

      {/* Association Communications Preview */}
      <div className="pt-6 border-t border-neutral-200 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Newspaper className="w-4 h-4 text-[#FF8A00]" />
            <h2 className="font-display font-bold text-base text-[#050505]">
              Informations communiquées par l’association
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('actualites')}
            className="text-xs font-semibold text-[#FF8A00] hover:underline cursor-pointer"
          >
            Tout consulter
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {news.slice(0, 2).map((n) => (
            <div key={n.id} className="p-4 rounded-xl border border-neutral-200 bg-white space-y-1.5">
              <div className="text-xs text-[#777777]">
                {NEWS_CATEGORY_LABELS[n.category]} · {n.dateLabel}
              </div>
              <div className="font-display font-bold text-sm text-[#050505]">{n.title}</div>
              <p className="text-xs text-[#777777] line-clamp-2">{n.description}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Privacy & Verification Reminder */}
      <div className="p-4 rounded-xl border border-neutral-200 bg-neutral-50 flex items-center gap-3 text-xs text-[#777777]">
        <ShieldCheck className="w-4 h-4 text-[#FF8A00] shrink-0" />
        <span>
          Statut de votre compte :{' '}
          <strong className="text-[#050505]">
            {actorPublic.accountStatus === 'verified'
              ? 'Vérifié par l’UAWB'
              : actorPublic.accountStatus === 'suspended'
              ? 'Suspendu'
              : 'En cours de vérification administrative'}
          </strong>
          . Partage ANAPCIWI :{' '}
          <strong className="text-[#050505]">
            {actorPublic.consentShareAnapciwi ? 'Autorisé' : 'Désactivé'}
          </strong>
          .
        </span>
      </div>
    </div>
  );
};
