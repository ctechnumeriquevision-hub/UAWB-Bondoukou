import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';
import type { ActorPublic, AnapciwiReport, StationPublic } from '../types/uawb';
import { ANAPCIWI_LABELS, BRAND_ASSETS, INSTALL_TYPE_LABELS } from '../types/uawb';

async function loadImageAsDataUrl(url: string): Promise<string | null> {
  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Logo load failed'));
      img.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0);
    return canvas.toDataURL('image/jpeg', 0.9);
  } catch {
    return null;
  }
}

export interface ReportExportPayload {
  report: AnapciwiReport;
  authorizedActors: ActorPublic[];
  stations: StationPublic[];
  quartierBreakdown: Array<{ quartier: string; actors: number; stations: number }>;
  logoUrl?: string;
}

export async function exportAnapciwiPdf(payload: ReportExportPayload): Promise<void> {
  const { report, authorizedActors, stations, quartierBreakdown, logoUrl } = payload;
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const logoData = await loadImageAsDataUrl(logoUrl || BRAND_ASSETS.logo);

  // Header band
  doc.setFillColor(5, 5, 5);
  doc.rect(0, 0, 210, 34, 'F');
  if (logoData) {
    doc.addImage(logoData, 'JPEG', 14, 5, 22, 22);
  }
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('UNION DES ACTEURS DU WIFI DE BONDOUKOU (UAWB)', 42, 14);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(255, 138, 0);
  doc.text(`RAPPORT OFFICIEL DE COLLABORATION — ANAPCIWI · ${report.periodLabel}`, 42, 21);
  doc.setTextColor(200, 200, 200);
  doc.text(`Territoire : ${report.territoryCity} · Généré le ${new Date().toLocaleDateString('fr-FR')}`, 42, 27);

  let y = 44;
  doc.setTextColor(5, 5, 5);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(report.title, 14, y);
  y += 8;

  // Summary Metrics Grid
  doc.setDrawColor(230, 230, 230);
  doc.setFillColor(248, 248, 248);
  doc.rect(14, y, 182, 28, 'FD');
  doc.setFontSize(9);
  doc.setTextColor(119, 119, 119);
  doc.text('Acteurs recensés', 18, y + 7);
  doc.text('Membres ANAPCIWI', 62, y + 7);
  doc.text('Adhésions vérifiées', 106, y + 7);
  doc.text('Non-membres / En cours', 150, y + 7);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(5, 5, 5);
  doc.text(String(report.totalActors), 18, y + 16);
  doc.setTextColor(255, 138, 0);
  doc.text(String(report.anapciwiMembers), 62, y + 16);
  doc.setTextColor(22, 163, 74);
  doc.text(String(report.anapciwiVerified), 106, y + 16);
  doc.setTextColor(5, 5, 5);
  doc.text(`${report.nonMembers} / ${report.anapciwiPending}`, 150, y + 16);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 100, 100);
  doc.text(
    `Centrales enregistrées : ${report.totalStations} (Actives : ${stations.filter((s) => s.status === 'active').length}) · Généré par : ${report.generatedByName}`,
    18,
    y + 24
  );
  y += 36;

  // Quartier breakdown
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(5, 5, 5);
  doc.text('1. Répartition géographique et synthèse cartographique par quartier', 14, y);
  y += 6;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setFillColor(240, 240, 240);
  doc.rect(14, y, 182, 7, 'F');
  doc.text('Quartier', 17, y + 5);
  doc.text('Acteurs recensés', 95, y + 5);
  doc.text('Centrales enregistrées', 140, y + 5);
  y += 8;

  doc.setFont('helvetica', 'normal');
  for (const row of quartierBreakdown.slice(0, 12)) {
    if (y > 265) {
      doc.addPage();
      y = 20;
    }
    doc.text(row.quartier, 17, y + 4);
    doc.text(String(row.actors), 95, y + 4);
    doc.text(String(row.stations), 140, y + 4);
    doc.setDrawColor(235, 235, 235);
    doc.line(14, y + 6, 196, y + 6);
    y += 7;
  }

  y += 6;
  if (y > 235) {
    doc.addPage();
    y = 20;
  }

  // Recommendations
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('2. Recommandations de l’association locale (UAWB)', 14, y);
  y += 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  const recLines = doc.splitTextToSize(report.recommendations || 'Aucune recommandation saisie.', 180);
  doc.text(recLines, 14, y);
  y += recLines.length * 5 + 8;

  // Authorized Actors List
  if (y > 235) {
    doc.addPage();
    y = 20;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(`3. Liste des professionnels ayant autorisé le partage ANAPCIWI (${authorizedActors.length})`, 14, y);
  y += 6;

  doc.setFontSize(8.5);
  doc.setFillColor(240, 240, 240);
  doc.rect(14, y, 182, 7, 'F');
  doc.text('Nom / Activité', 17, y + 5);
  doc.text('Quartier', 85, y + 5);
  doc.text('Statut ANAPCIWI', 125, y + 5);
  y += 8;

  doc.setFont('helvetica', 'normal');
  if (authorizedActors.length === 0) {
    doc.text('Aucun acteur n’a encore activé le consentement de partage individuel.', 17, y + 4);
    y += 8;
  } else {
    for (const actor of authorizedActors.slice(0, 25)) {
      if (y > 270) {
        doc.addPage();
        y = 20;
      }
      doc.text(`${actor.fullName} (${actor.businessName})`.slice(0, 38), 17, y + 4);
      doc.text(actor.quartier.slice(0, 20), 85, y + 4);
      doc.text(ANAPCIWI_LABELS[actor.anapciwiStatus].slice(0, 36), 125, y + 4);
      doc.line(14, y + 6, 196, y + 6);
      y += 7;
    }
  }

  // Footer confidentiality notice
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(120, 120, 120);
    doc.text(
      `Document officiel UAWB · Données protégées conformément à la loi ivoirienne n° 2013-450 · Page ${i}/${pageCount}`,
      14,
      288
    );
  }

  doc.save(`Rapport_UAWB_ANAPCIWI_${report.territoryCity}_${new Date().toISOString().slice(0, 10)}.pdf`);
}

export function exportAnapciwiExcel(payload: ReportExportPayload): void {
  const { report, authorizedActors, stations, quartierBreakdown } = payload;

  const summaryRows = [
    { Indicateur: 'Association', Valeur: 'Union des Acteurs du WiFi de Bondoukou (UAWB)' },
    { Indicateur: 'Titre du rapport', Valeur: report.title },
    { Indicateur: 'Période', Valeur: report.periodLabel },
    { Indicateur: 'Territoire', Valeur: report.territoryCity },
    { Indicateur: 'Date de génération', Valeur: new Date().toLocaleString('fr-FR') },
    { Indicateur: 'Total acteurs recensés', Valeur: report.totalActors },
    { Indicateur: 'Membres ANAPCIWI (déclarés + vérifiés)', Valeur: report.anapciwiMembers },
    { Indicateur: 'Adhésions ANAPCIWI vérifiées', Valeur: report.anapciwiVerified },
    { Indicateur: 'Adhésions en cours', Valeur: report.anapciwiPending },
    { Indicateur: 'Non encore membres', Valeur: report.nonMembers },
    { Indicateur: 'Total centrales enregistrées', Valeur: report.totalStations },
    { Indicateur: 'Recommandations UAWB', Valeur: report.recommendations },
  ];

  const actorRows = authorizedActors.map((a) => ({
    Nom_Complet: a.fullName,
    Nom_Commercial: a.businessName,
    Ville: a.city,
    Quartier: a.quartier,
    Statut_ANAPCIWI: ANAPCIWI_LABELS[a.anapciwiStatus],
    Centrales_Declarees: a.stationCountDeclared,
    Role_Installation: a.ownershipRole,
    Consentement_Partage: a.consentShareAnapciwi ? 'Oui' : 'Non',
  }));

  const stationRows = stations.map((s) => ({
    ID_Centrale: s.id,
    Nom_Centrale: s.stationName,
    Exploitant: s.operatorName,
    Ville: s.city,
    Quartier: s.quartier,
    Secteur: s.sector,
    Type_Installation: INSTALL_TYPE_LABELS[s.installType],
    Statut: s.status === 'active' ? 'Active' : 'Inactive',
    Rayon_Couverture_m: s.coverageRadiusMeters,
    Latitude_Approx: s.approxLat,
    Longitude_Approx: s.approxLng,
  }));

  const quartierRows = quartierBreakdown.map((q) => ({
    Quartier: q.quartier,
    Acteurs_Recenses: q.actors,
    Centrales_Enregistrees: q.stations,
  }));

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryRows), 'Synthèse_ANAPCIWI');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(quartierRows), 'Répartition_Quartiers');
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(actorRows.length ? actorRows : [{ Info: 'Aucun acteur avec consentement actif' }]),
    'Acteurs_Autorisés'
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(stationRows.length ? stationRows : [{ Info: 'Aucune centrale enregistrée' }]),
    'Centrales_WiFi'
  );

  XLSX.writeFile(wb, `Rapport_UAWB_ANAPCIWI_${report.territoryCity}_${new Date().toISOString().slice(0, 10)}.xlsx`);
}
