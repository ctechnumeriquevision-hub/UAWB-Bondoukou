import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  FileSpreadsheet,
  FileText,
  Printer,
  Share2,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useBranding } from '../contexts/BrandingContext';
import { exportAnapciwiExcel, exportAnapciwiPdf } from '../lib/reports';
import { generateAnapciwiReport, logAuditAction } from '../services/uawbService';
import {
  ANAPCIWI_LABELS,
  type ActorPrivate,
  type ActorPublic,
  type AnapciwiReport,
  type StationPublic,
} from '../types/uawb';

interface AnapciwiSpaceProps {
  actors: ActorPublic[];
  actorPrivates: Record<string, ActorPrivate>;
  stations: StationPublic[];
  reports: AnapciwiReport[];
}

export const AnapciwiSpace: React.FC<AnapciwiSpaceProps> = ({
  actors,
  actorPrivates,
  stations,
  reports,
}) => {
  const { firebaseUser, actorPublic, isAdmin, isAnapciwiRep } = useAuth();
  const { logoUrl } = useBranding();
  const [cityFilter, setCityFilter] = useState('Toutes');
  const [periodLabel, setPeriodLabel] = useState(
    `Trimestre ${Math.floor(new Date().getMonth() / 3) + 1} — ${new Date().getFullYear()}`
  );
  const [recommendations, setRecommendations] = useState(
    "Poursuivre la campagne d'information de proximité auprès des exploitants non encore membres à Bondoukou, accompagner le dépôt des dossiers d'adhésion en cours et encourager la concertation sur les secteurs à forte densité."
  );
  const [creatingReport, setCreatingReport] = useState(false);
  const [latestReport, setLatestReport] = useState<AnapciwiReport | null>(
    reports.length > 0 ? reports[0] : null
  );
  const [copiedLink, setCopiedLink] = useState(false);

  const cityActors = useMemo(
    () => actors.filter((a) => cityFilter === 'Toutes' || a.city === cityFilter),
    [actors, cityFilter]
  );

  const cityStations = useMemo(
    () => stations.filter((s) => cityFilter === 'Toutes' || s.city === cityFilter),
    [stations, cityFilter]
  );

  // Indicators A, B, C
  const membersDeclaredOrVerified = cityActors.filter(
    (a) => a.anapciwiStatus === 'membre_declare' || a.anapciwiStatus === 'membre_verifie'
  );
  const membersVerified = cityActors.filter((a) => a.anapciwiStatus === 'membre_verifie');
  const nonMembers = cityActors.filter((a) => a.anapciwiStatus === 'non_membre');
  const pendingAdmissions = cityActors.filter((a) => a.anapciwiStatus === 'en_cours');

  const memberStationsCount = cityStations.filter((s) =>
    membersDeclaredOrVerified.some((a) => a.uid === s.ownerUid)
  ).length;
  const nonMemberStationsCount = cityStations.filter((s) =>
    nonMembers.some((a) => a.uid === s.ownerUid)
  ).length;

  const authorizedActors = cityActors.filter((a) => a.consentShareAnapciwi);

  const quartierBreakdown = useMemo(() => {
    const counts: Record<string, { quartier: string; actors: number; stations: number }> = {};
    for (const a of cityActors) {
      if (!counts[a.quartier]) counts[a.quartier] = { quartier: a.quartier, actors: 0, stations: 0 };
      counts[a.quartier].actors += 1;
    }
    for (const s of cityStations) {
      if (!counts[s.quartier]) counts[s.quartier] = { quartier: s.quartier, actors: 0, stations: 0 };
      counts[s.quartier].stations += 1;
    }
    return Object.values(counts).sort((a, b) => b.stations - a.stations);
  }, [cityActors, cityStations]);

  const nonMemberGeoSummary = useMemo(() => {
    const mapCounts: Record<string, number> = {};
    for (const a of nonMembers) {
      mapCounts[a.quartier] = (mapCounts[a.quartier] || 0) + 1;
    }
    return Object.entries(mapCounts).sort((a, b) => b[1] - a[1]);
  }, [nonMembers]);

  const sensitizationSummary = useMemo(() => {
    let informed = 0;
    let interested = 0;
    let uncontacted = 0;
    for (const a of nonMembers) {
      const priv = actorPrivates[a.uid];
      if (priv?.sensitizationStatus === 'informe') informed += 1;
      else if (priv?.sensitizationStatus === 'interesse') interested += 1;
      else uncontacted += 1;
    }
    return { informed, interested, uncontacted };
  }, [nonMembers, actorPrivates]);

  if (!firebaseUser || (!isAdmin && !isAnapciwiRep)) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-14 text-center">
        <p className="text-sm text-[#777777]">
          Cet espace est réservé aux administrateurs UAWB et aux représentants habilités de l’ANAPCIWI.
        </p>
      </div>
    );
  }

  const buildReportSnapshot = (): AnapciwiReport => {
    if (latestReport) return latestReport;
    return {
      id: 'preview_report',
      title: `Rapport officiel UAWB — Collaboration ANAPCIWI (${cityFilter})`,
      periodLabel,
      territoryCity: cityFilter,
      generatedByUid: firebaseUser.uid,
      generatedByName: actorPublic?.fullName || firebaseUser.displayName || 'Administration UAWB',
      shareToken: 'preview',
      isShareActive: true,
      totalActors: cityActors.length,
      anapciwiMembers: membersDeclaredOrVerified.length,
      anapciwiVerified: membersVerified.length,
      anapciwiPending: pendingAdmissions.length,
      nonMembers: nonMembers.length,
      totalStations: cityStations.length,
      recommendations,
    };
  };

  const handleGenerateOfficialReport = async () => {
    setCreatingReport(true);
    try {
      const created = await generateAnapciwiReport({
        title: `Rapport officiel UAWB — Collaboration ANAPCIWI (${cityFilter})`,
        periodLabel,
        territoryCity: cityFilter,
        generatedByUid: firebaseUser.uid,
        generatedByName: actorPublic?.fullName || firebaseUser.displayName || 'Administration UAWB',
        totalActors: cityActors.length,
        anapciwiMembers: membersDeclaredOrVerified.length,
        anapciwiVerified: membersVerified.length,
        anapciwiPending: pendingAdmissions.length,
        nonMembers: nonMembers.length,
        totalStations: cityStations.length,
        recommendations,
      });
      setLatestReport(created);
    } finally {
      setCreatingReport(false);
    }
  };

  const handleExportPdf = async () => {
    const report = buildReportSnapshot();
    await exportAnapciwiPdf({
      report,
      authorizedActors,
      stations: cityStations,
      quartierBreakdown,
      logoUrl,
    });
    await logAuditAction({
      actorUid: firebaseUser.uid,
      actionType: 'REPORT_EXPORT_PDF',
      targetCollection: 'anapciwi_reports',
      targetId: report.id,
      details: `Export PDF du rapport ANAPCIWI (${cityFilter})`,
    });
  };

  const handleExportExcel = async () => {
    const report = buildReportSnapshot();
    exportAnapciwiExcel({
      report,
      authorizedActors,
      stations: cityStations,
      quartierBreakdown,
    });
    await logAuditAction({
      actorUid: firebaseUser.uid,
      actionType: 'REPORT_EXPORT_EXCEL',
      targetCollection: 'anapciwi_reports',
      targetId: report.id,
      details: `Export Excel du rapport ANAPCIWI (${cityFilter})`,
    });
  };

  const shareUrl = latestReport
    ? `${window.location.origin}/?rapport=${latestReport.id}&token=${latestReport.shareToken}`
    : null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="no-print flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-neutral-200 pb-6">
        <div className="flex items-center gap-4">
          <img
            src={logoUrl}
            alt="Logo UAWB"
            referrerPolicy="no-referrer"
            className="w-12 h-12 rounded-lg object-cover border border-neutral-200"
          />
          <div>
            <p className="text-xs font-semibold text-[#FF8A00]">
              Espace de collaboration nationale
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#050505]">
              Coordination UAWB · ANAPCIWI
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
            className="px-3.5 py-2 rounded-lg border border-neutral-300 bg-white text-sm"
          >
            <option value="Toutes">Toutes les villes</option>
            <option value="Bonoua">Bonoua</option>
            <option value="Bondoukou">Bondoukou</option>
          </select>
        </div>
      </div>

      {/* Privacy & Controlled Sharing Banner */}
      <div className="no-print p-4 rounded-xl border border-neutral-200 bg-neutral-50 flex items-start gap-3 text-xs text-neutral-700">
        <ShieldCheck className="w-4 h-4 text-[#FF8A00] shrink-0 mt-0.5" />
        <p>
          Partage contrôlé et journalisé : seuls les professionnels ayant explicitement activé leur consentement de partage ANAPCIWI apparaissent nominativement dans les exports. Les acteurs non-membres ne sont présentés que sous forme statistique et géographique agrégée.
        </p>
      </div>

      {/* Three Indicator Blocks A, B, C */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* A. Membres */}
        <div className="p-6 rounded-xl border border-neutral-200 bg-white space-y-4">
          <div className="text-xs font-semibold text-[#FF8A00]">
            A. Professionnels membres de l’ANAPCIWI
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="font-mono text-2xl font-semibold text-[#050505] tabular-nums">
                {membersDeclaredOrVerified.length}
              </div>
              <div className="text-xs text-[#777777]">Déclarés membres</div>
            </div>
            <div>
              <div className="font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
                {membersVerified.length}
              </div>
              <div className="text-xs text-[#777777]">Adhésions vérifiées</div>
            </div>
            <div>
              <div className="font-mono text-2xl font-semibold text-[#050505] tabular-nums">
                {memberStationsCount}
              </div>
              <div className="text-xs text-[#777777]">Centrales exploitées</div>
            </div>
            <div>
              <div className="font-mono text-2xl font-semibold text-[#050505] tabular-nums">
                {authorizedActors.length}
              </div>
              <div className="text-xs text-[#777777]">Fiches autorisées</div>
            </div>
          </div>
        </div>

        {/* B. Non-membres */}
        <div className="p-6 rounded-xl border border-neutral-200 bg-white space-y-4">
          <div className="text-xs font-semibold text-[#050505]">
            B. Professionnels non-membres (Sensibilisation)
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="font-mono text-2xl font-semibold text-[#050505] tabular-nums">
                {nonMembers.length}
              </div>
              <div className="text-xs text-[#777777]">Déclarés non-membres</div>
            </div>
            <div>
              <div className="font-mono text-2xl font-semibold text-[#050505] tabular-nums">
                {nonMemberStationsCount}
              </div>
              <div className="text-xs text-[#777777]">Centrales exploitées</div>
            </div>
          </div>
          <div className="pt-2 border-t border-neutral-100 text-xs text-neutral-700 space-y-1">
            <div>
              Sensibilisation : {sensitizationSummary.informed} informé(s) ·{' '}
              {sensitizationSummary.interested} intéressé(s) · {sensitizationSummary.uncontacted} à contacter
            </div>
            <div className="text-[#777777]">
              Quartiers :{' '}
              {nonMemberGeoSummary.length
                ? nonMemberGeoSummary.map(([q, c]) => `${q} (${c})`).join(', ')
                : 'Aucune concentration'}
            </div>
          </div>
        </div>

        {/* C. Adhésions en cours */}
        <div className="p-6 rounded-xl border border-neutral-200 bg-white space-y-4">
          <div className="text-xs font-semibold text-[#FF8A00]">C. Adhésions en cours</div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="font-mono text-2xl font-semibold text-[#050505] tabular-nums">
                {pendingAdmissions.length}
              </div>
              <div className="text-xs text-[#777777]">Dossiers en cours</div>
            </div>
            <div>
              <div className="font-mono text-2xl font-semibold text-[#050505] tabular-nums">
                {cityActors.filter((a) => a.anapciwiStatus === 'membre_declare').length}
              </div>
              <div className="text-xs text-[#777777]">En attente vérification</div>
            </div>
          </div>
          <p className="text-xs text-[#777777] pt-2 border-t border-neutral-100">
            Les dossiers déclarés sont confirmés par le bureau local avant validation finale.
          </p>
        </div>
      </div>

      {/* Report Generator & Export Controls */}
      <div className="no-print p-6 rounded-xl border border-neutral-200 bg-white space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="font-display font-bold text-lg text-[#050505]">
              Génération et exportation du rapport officiel ANAPCIWI
            </h2>
            <p className="text-xs text-[#777777]">
              Inclut le logo UAWB, les effectifs, la répartition par quartier, la synthèse cartographique et les recommandations locales.
            </p>
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={() => void handleGenerateOfficialReport()}
              disabled={creatingReport}
              className="px-4 py-2.5 rounded-lg bg-[#050505] text-white text-xs sm:text-sm font-semibold hover:bg-neutral-800 cursor-pointer whitespace-nowrap"
            >
              {creatingReport ? 'Génération...' : 'Enregistrer un rapport périodique & lien sécurisé'}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1.5">
              Période du rapport
            </label>
            <input
              type="text"
              value={periodLabel}
              onChange={(e) => setPeriodLabel(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg border border-neutral-300 text-sm"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-neutral-700 mb-1.5">
              Recommandations de l’association locale (UAWB)
            </label>
            <textarea
              rows={2}
              value={recommendations}
              onChange={(e) => setRecommendations(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg border border-neutral-300 text-sm"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-neutral-100">
          <button
            type="button"
            onClick={() => void handleExportPdf()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#FF8A00] text-[#050505] text-xs font-semibold hover:bg-[#ff9c26] cursor-pointer"
          >
            <FileText className="w-4 h-4" />
            Exporter en PDF
          </button>

          <button
            type="button"
            onClick={() => void handleExportExcel()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-neutral-300 bg-white text-[#050505] text-xs font-semibold hover:border-[#050505] cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
            Exporter en Excel (.xlsx)
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-neutral-300 bg-white text-[#050505] text-xs font-semibold hover:border-[#050505] cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Imprimer
          </button>

          {shareUrl && (
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(shareUrl);
                setCopiedLink(true);
                setTimeout(() => setCopiedLink(false), 2500);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-neutral-300 bg-neutral-50 text-[#050505] text-xs font-semibold hover:border-[#FF8A00] cursor-pointer ml-auto"
            >
              {copiedLink ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Lien sécurisé copié
                </>
              ) : (
                <>
                  <Share2 className="w-4 h-4 text-[#FF8A00]" />
                  Copier le lien sécurisé
                </>
              )}
            </button>
          )}
        </div>

        {shareUrl && (
          <div className="p-3 rounded-lg bg-neutral-50 border border-neutral-200 flex items-center justify-between gap-3 text-xs min-w-0">
            <span className="font-mono truncate min-w-0 flex-1 text-neutral-700">{shareUrl}</span>
            <button
              type="button"
              onClick={() => void navigator.clipboard.writeText(shareUrl)}
              className="inline-flex items-center gap-1 text-[#FF8A00] font-semibold shrink-0 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              Copier
            </button>
          </div>
        )}
      </div>

      {/* Printable Official Preview */}
      <div className="p-6 sm:p-8 rounded-xl border border-neutral-200 bg-white space-y-6">
        <div className="flex items-center justify-between border-b border-neutral-200 pb-4">
          <div className="flex items-center gap-3">
            <img
              src={logoUrl}
              alt="Logo UAWB"
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded object-cover"
            />
            <div>
              <div className="font-display font-bold text-base text-[#050505]">
                UNION DES ACTEURS DU WIFI DE BONDOUKOU (UAWB)
              </div>
              <div className="text-xs text-[#777777]">
                Synthèse officielle ANAPCIWI · {periodLabel} · Territoire : {cityFilter}
              </div>
            </div>
          </div>
          <div className="text-xs font-mono text-[#777777]">
            {new Date().toLocaleDateString('fr-FR')}
          </div>
        </div>

        {/* Répartition par quartier */}
        <div>
          <h3 className="font-display font-bold text-sm text-[#050505] mb-3">
            Répartition géographique par quartier
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-neutral-200 text-[#777777]">
                  <th className="py-2 pr-4 font-medium">Quartier</th>
                  <th className="py-2 px-4 font-medium text-right">Acteurs recensés</th>
                  <th className="py-2 pl-4 font-medium text-right">Centrales enregistrées</th>
                </tr>
              </thead>
              <tbody>
                {quartierBreakdown.map((row) => (
                  <tr key={row.quartier} className="border-b border-neutral-100">
                    <td className="py-2 pr-4 font-medium text-[#050505]">{row.quartier}</td>
                    <td className="py-2 px-4 text-right font-mono tabular-nums">{row.actors}</td>
                    <td className="py-2 pl-4 text-right font-mono tabular-nums">{row.stations}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Authorized Actors Table */}
        <div>
          <h3 className="font-display font-bold text-sm text-[#050505] mb-3">
            Professionnels ayant autorisé le partage ANAPCIWI ({authorizedActors.length})
          </h3>
          {authorizedActors.length === 0 ? (
            <p className="text-xs text-[#777777]">
              Aucun professionnel n’a encore activé l’autorisation de partage nominatif.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-neutral-200 text-[#777777]">
                    <th className="py-2 pr-4 font-medium">Professionnel</th>
                    <th className="py-2 px-4 font-medium">Activité</th>
                    <th className="py-2 px-4 font-medium">Quartier</th>
                    <th className="py-2 pl-4 font-medium">Statut ANAPCIWI</th>
                  </tr>
                </thead>
                <tbody>
                  {authorizedActors.map((a) => (
                    <tr key={a.uid} className="border-b border-neutral-100">
                      <td className="py-2 pr-4 font-medium text-[#050505]">{a.fullName}</td>
                      <td className="py-2 px-4 text-neutral-700">{a.businessName}</td>
                      <td className="py-2 px-4 text-neutral-700">{a.quartier}</td>
                      <td className="py-2 pl-4 text-neutral-700">
                        {ANAPCIWI_LABELS[a.anapciwiStatus]}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Past Periodic Reports */}
      {reports.length > 0 && (
        <div className="no-print p-6 rounded-xl border border-neutral-200 bg-white space-y-3">
          <h3 className="font-display font-bold text-base text-[#050505]">
            Historique des rapports périodiques générés ({reports.length})
          </h3>
          <div className="space-y-2">
            {reports.map((rep) => (
              <div
                key={rep.id}
                className="p-3 rounded-lg border border-neutral-100 bg-neutral-50 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div>
                  <span className="font-semibold text-[#050505]">{rep.title}</span>
                  <span className="text-[#777777]"> · {rep.periodLabel}</span>
                </div>
                <span className="font-mono text-[#777777]">
                  {rep.totalActors} acteurs · {rep.totalStations} centrales
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
