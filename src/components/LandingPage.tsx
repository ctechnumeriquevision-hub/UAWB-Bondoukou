import React from 'react';
import { ArrowRight, Building2, Compass, MapPin, ShieldCheck, Users } from 'lucide-react';
import { BRAND_ASSETS, type NewsArticle, type PublicStats, NEWS_CATEGORY_LABELS } from '../types/uawb';
import type { AppSection } from './TopBar';
import { useAuth } from '../contexts/AuthContext';
import { useBranding } from '../contexts/BrandingContext';

interface LandingPageProps {
  stats: PublicStats;
  news: NewsArticle[];
  onNavigate: (section: AppSection) => void;
  onOpenPrivacy: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  stats,
  news,
  onNavigate,
  onOpenPrivacy,
}) => {
  const { firebaseUser } = useAuth();
  const { logoUrl } = useBranding();

  const kpiItems = [
    { label: 'Acteurs recensés', value: stats.totalActors },
    { label: 'Centrales enregistrées', value: stats.totalStations },
    { label: 'Membres de l’ANAPCIWI', value: stats.anapciwiMembers },
    { label: 'Acteurs non encore membres', value: stats.anapciwiNonMembers },
    { label: 'Zones recensées', value: stats.totalZones },
    { label: 'Nouvelles installations proposées', value: stats.totalProjects },
  ];

  const advantages = [
    {
      num: '01',
      title: 'Base de données sectorielle centralisée',
      text: 'Recensement structuré des propriétaires et responsables techniques opérant à Bondoukou et dans les localités environnantes, avec séparation stricte entre données publiques et données privées.',
    },
    {
      num: '02',
      title: 'Cartographie intelligente et concertation',
      text: 'Visualisez les centrales actives ou inactives, identifiez les secteurs peu couverts et anticipez les proximités d’installation grâce à l’analyse géographique avant investissement.',
    },
    {
      num: '03',
      title: 'Passerelle officielle vers l’ANAPCIWI',
      text: 'Suivez les adhésions en cours, informez les acteurs non-membres sans stigmatisation et générez des rapports certifiés PDF/Excel pour défendre la profession au niveau national.',
    },
    {
      num: '04',
      title: 'Architecture évolutive pour la Côte d’Ivoire',
      text: 'Conçue pour Bondoukou (Gontougo) et prête à accueillir les unions sœurs d’Abidjan, de Bouaké et de toute la Côte d’Ivoire par région, ville, commune et quartier.',
    },
  ];

  return (
    <div className="bg-[#FFFFFF] text-[#050505]">
      {/* Hero Section */}
      <section className="bg-[#050505] text-white border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center">
              <div className="flex flex-wrap items-center gap-2 sm:gap-3 mb-6 text-xs text-neutral-400">
                <img
                  src={logoUrl}
                  alt="Emblème UAWB"
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded object-cover border border-white/15 shrink-0"
                />
                <span>Union des Acteurs du WiFi de Bondoukou</span>
                <span aria-hidden="true">·</span>
                <span>Région du Gontougo, Côte d’Ivoire</span>
              </div>

              <h1
                className="font-display font-bold tracking-tight text-white mb-6"
                style={{ fontSize: 'clamp(1.85rem, 3.6vw, 3.2rem)', lineHeight: 1.12, textWrap: 'balance' }}
              >
                Unissons les acteurs du Wi-Fi de proximité pour construire un secteur organisé, moderne et durable.
              </h1>

              <p className="text-base sm:text-lg text-neutral-300 leading-relaxed max-w-2xl mb-8">
                La plateforme de l’Union des Acteurs du WiFi de Bondoukou est un espace numérique de recensement, de cartographie et de coordination des professionnels du Wi-Fi de proximité. Elle permet de mieux connaître les acteurs du secteur, de localiser les installations existantes et de favoriser une implantation harmonieuse des nouvelles infrastructures.
              </p>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate('inscription')}
                  className="inline-flex items-center justify-center gap-2.5 px-5 sm:px-6 py-3.5 rounded-lg bg-[#FF8A00] text-[#050505] font-semibold text-sm hover:bg-[#ff9c26] transition-colors whitespace-normal sm:whitespace-nowrap text-center cursor-pointer min-h-[48px]"
                >
                  REJOINDRE LA PLATEFORME
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('espace')}
                  className="inline-flex items-center justify-center gap-2.5 px-5 sm:px-6 py-3.5 rounded-lg border border-white/25 text-white font-semibold text-sm hover:bg-white/10 transition-colors whitespace-normal sm:whitespace-nowrap text-center cursor-pointer min-h-[48px]"
                >
                  ACCÉDER À MON ESPACE
                </button>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="relative h-64 sm:h-80 lg:h-full min-h-[280px] rounded-xl overflow-hidden border border-white/15 bg-neutral-900">
                <img
                  src={BRAND_ASSETS.heroNetwork}
                  alt="Infrastructure de connectivité Wi-Fi et station solaire à Bondoukou"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#050505]/85 via-[#050505]/20 to-transparent" />
                <div className="absolute bottom-5 left-5 right-5 text-white">
                  <div className="text-xs text-[#FF8A00] font-medium mb-1">
                    Observatoire territorial · Bondoukou
                  </div>
                  <p className="text-sm text-neutral-200 leading-snug">
                    Coordination des centrales Wi-Fi, zones d’extension et prévention des conflits d’implantation.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* 6 Dynamic Statistical Indicators */}
          <div className="mt-12 pt-10 border-t border-white/10 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-6">
            {kpiItems.map((item) => (
              <div key={item.label} className="space-y-1">
                <div className="font-mono text-2xl sm:text-3xl font-semibold text-white tabular-nums">
                  {item.value}
                </div>
                <div className="text-xs text-neutral-400 leading-snug">{item.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Advantages Section */}
      <section className="py-16 lg:py-20 border-b border-neutral-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12">
            <p className="text-xs font-semibold text-[#FF8A00] mb-2">
              Pourquoi rejoindre l’UAWB
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#050505] tracking-tight">
              Un outil concret de professionnalisation et de dialogue territorial
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-10">
            {advantages.map((adv) => (
              <div
                key={adv.num}
                className="p-6 rounded-xl border border-neutral-200 bg-white flex flex-col justify-between"
              >
                <div>
                  <div className="font-mono text-sm font-semibold text-[#FF8A00] mb-3">
                    {adv.num}.
                  </div>
                  <h3 className="font-display text-lg font-bold text-[#050505] mb-2">
                    {adv.title}
                  </h3>
                  <p className="text-sm text-[#777777] leading-relaxed">{adv.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Quick Operational Modules */}
      <section className="py-14 bg-neutral-50 border-b border-neutral-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <button
              type="button"
              onClick={() => onNavigate('carte')}
              className="text-left p-6 rounded-xl border border-neutral-200 bg-white hover:border-[#FF8A00] transition-colors cursor-pointer group"
            >
              <MapPin className="w-5 h-5 text-[#FF8A00] mb-4" />
              <h3 className="font-display font-bold text-base text-[#050505] mb-1.5 group-hover:text-[#FF8A00] transition-colors">
                Cartographie interactive
              </h3>
              <p className="text-sm text-[#777777] leading-relaxed">
                Consultez les bases déjà installées, la vue satellite et les zones d’opportunité.
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('membres')}
              className="text-left p-6 rounded-xl border border-neutral-200 bg-white hover:border-[#FF8A00] transition-colors cursor-pointer group"
            >
              <Building2 className="w-5 h-5 text-[#FF8A00] mb-4" />
              <h3 className="font-display font-bold text-base text-[#050505] mb-1.5 group-hover:text-[#FF8A00] transition-colors">
                Membres & Secteurs occupés
              </h3>
              <p className="text-sm text-[#777777] leading-relaxed">
                Consultez les membres inscrits et les bases qu’ils occupent par quartier et commune.
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('inscription')}
              className="text-left p-6 rounded-xl border border-neutral-200 bg-white hover:border-[#FF8A00] transition-colors cursor-pointer group"
            >
              <Users className="w-5 h-5 text-[#FF8A00] mb-4" />
              <h3 className="font-display font-bold text-base text-[#050505] mb-1.5 group-hover:text-[#FF8A00] transition-colors">
                Recensement des exploitants
              </h3>
              <p className="text-sm text-[#777777] leading-relaxed">
                Créez votre fiche professionnelle, déclarez vos centrales Wi-Fi et suivez votre adhésion ANAPCIWI.
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate(firebaseUser ? 'implantation' : 'inscription')}
              className="text-left p-6 rounded-xl border border-neutral-200 bg-white hover:border-[#FF8A00] transition-colors cursor-pointer group"
            >
              <Compass className="w-5 h-5 text-[#FF8A00] mb-4" />
              <h3 className="font-display font-bold text-base text-[#050505] mb-1.5 group-hover:text-[#FF8A00] transition-colors">
                Étude de nouvelle implantation
              </h3>
              <p className="text-sm text-[#777777] leading-relaxed">
                Vérifiez la proximité des centrales existantes avant de déployer un nouveau point d’accès.
              </p>
            </button>
          </div>
        </div>
      </section>

      {/* Latest Official News */}
      <section className="py-16 border-b border-neutral-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-semibold text-[#FF8A00] mb-1.5">
                Communication & Vie de l’association
              </p>
              <h2 className="font-display text-2xl font-bold text-[#050505]">
                Derniers communiqués et rencontres
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('actualites')}
              className="text-sm font-semibold text-[#050505] hover:text-[#FF8A00] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Toutes les actualités
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {news.length === 0 ? (
            <div className="p-8 rounded-xl border border-neutral-200 bg-neutral-50 text-center text-sm text-[#777777]">
              Aucun communiqué officiel publié pour le moment. Les actualités et comptes rendus ajoutés par le bureau apparaîtront ici en temps réel.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {news.slice(0, 2).map((item) => (
                <article
                  key={item.id}
                  className="rounded-xl border border-neutral-200 overflow-hidden bg-white flex flex-col"
                >
                  <div className="h-52 bg-neutral-100 overflow-hidden">
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-[#050505] text-[#FF8A00]">
                        <ShieldCheck className="w-8 h-8" />
                      </div>
                    )}
                  </div>
                  <div className="p-6 flex-1 flex flex-col">
                    <div className="flex items-center gap-2 text-xs text-[#777777] mb-2">
                      <span>{NEWS_CATEGORY_LABELS[item.category]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.dateLabel}</span>
                      {item.isDemo && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#FF8A00] font-medium">Démonstration</span>
                        </>
                      )}
                    </div>
                    <h3 className="font-display font-bold text-lg text-[#050505] mb-2">
                      {item.title}
                    </h3>
                    <p className="text-sm text-[#777777] leading-relaxed line-clamp-3">
                      {item.description}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Quiet Institutional Footer */}
      <footer className="bg-[#050505] text-neutral-400 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
          <div className="flex items-center gap-4">
            <img
              src={logoUrl}
              alt="UAWB"
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-md object-cover border border-white/15"
            />
            <div>
              <div className="font-display font-bold text-white text-sm">
                UNION DES ACTEURS DU WIFI DE BONDOUKOU
              </div>
              <div className="text-xs text-neutral-400 mt-0.5">
                « Ensemble, structurons le Wi-Fi de proximité et construisons l’avenir de notre secteur. »
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs">
            <button
              type="button"
              onClick={onOpenPrivacy}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Confidentialité & Protection des données (Côte d’Ivoire)
            </button>
            <button
              type="button"
              onClick={() => onNavigate('carte')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Cartographie
            </button>
            <button
              type="button"
              onClick={() => onNavigate('actualites')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Actualités
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
