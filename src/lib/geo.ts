import type {
  CoverageZone,
  NewsArticle,
  PublicStats,
  StationPublic,
  Territory,
} from '../types/uawb';
import { BRAND_ASSETS } from '../types/uawb';

export const BONDOUKOU_CENTER = {
  lat: 8.0402,
  lng: -2.8000,
};

export const BONOUA_CENTER = {
  lat: 5.2725,
  lng: -3.5963,
};

export const SUPER_ADMIN_EMAIL = 'ctechnumeriquevision@gmail.com';

export function roundApproxCoord(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function calculateDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export interface ProximityAssessment {
  proximityLevel: 'high_density' | 'low_density';
  nearbyCount: number;
  closestDistanceMeters: number | null;
  nearbyStations: Array<{ station: StationPublic; distanceMeters: number }>;
  advisoryMessage: string;
}

export function assessImplantationProximity(
  proposedLat: number,
  proposedLng: number,
  existingStations: StationPublic[],
  radiusThresholdMeters = 450
): ProximityAssessment {
  const activeStations = existingStations.filter((s) => s.status === 'active');
  const nearbyStations = activeStations
    .map((station) => ({
      station,
      distanceMeters: calculateDistanceMeters(
        proposedLat,
        proposedLng,
        station.approxLat,
        station.approxLng
      ),
    }))
    .filter((entry) => entry.distanceMeters <= radiusThresholdMeters)
    .sort((a, b) => a.distanceMeters - b.distanceMeters);

  const closest = nearbyStations.length > 0 ? nearbyStations[0].distanceMeters : null;
  const isHighDensity = nearbyStations.length >= 2 || (closest !== null && closest <= 220);

  return {
    proximityLevel: isHighDensity ? 'high_density' : 'low_density',
    nearbyCount: nearbyStations.length,
    closestDistanceMeters: closest,
    nearbyStations,
    advisoryMessage: isHighDensity
      ? 'Attention : cette zone présente déjà des installations Wi-Fi recensées. Une vérification et une concertation avec les acteurs concernés sont recommandées avant toute nouvelle implantation.'
      : "Cette zone semble présenter une faible présence d'installations enregistrées. Une étude complémentaire est recommandée.",
  };
}

export const DEFAULT_TERRITORIES: Territory[] = [
  {
    id: 'union_bondoukou',
    region: 'Gontougo',
    city: 'Bondoukou',
    commune: 'Bondoukou',
    unionName: 'Union des Acteurs du WiFi de Bondoukou (UAWB)',
    unionCode: 'UAWB-BDK',
    quartiers: [
      'Zanzan',
      'Kamagaya',
      'Lycée',
      'Abattoir',
      'Château',
      'Gare Routière',
      'Mont Zanzan',
      'Soko',
      'Sorobango',
      'Hôpital',
      'Marché Central',
      'Commerce',
    ],
    centerLat: 8.0402,
    centerLng: -2.8,
    isActive: true,
  },
  {
    id: 'union_bonoua',
    region: 'Sud-Comoé',
    city: 'Bonoua',
    commune: 'Bonoua',
    unionName: 'Union des Acteurs du WiFi de Bonoua',
    unionCode: 'UAWB-BNA',
    quartiers: [
      'Koumassi',
      'Bronoukro',
      'Yaou',
      'Begneri',
      'Mabouo',
      'Château',
      'Dioulabougou',
      'Samo',
      'Adiaho',
      'Abrobakro',
      'Tchintchibé',
      'Bregbo',
      'Weyssou',
      'Cité',
      'Centre-Ville',
      'Marché',
      'Gare Routière',
      'Route de Grand-Bassam',
      "Route d'Aboisso",
      'Quartier Résidentiel',
      'Hôpital',
      'Lycée',
      'Carrefour A100',
      'Allohoun',
      'Kimoukro',
    ],
    centerLat: 5.2725,
    centerLng: -3.5963,
    isActive: true,
  },
  {
    id: 'union_abidjan',
    region: 'District Autonome d’Abidjan',
    city: 'Abidjan',
    commune: 'Yopougon / Abobo / Cocody',
    unionName: "Union des Acteurs du Wi-Fi d'Abidjan",
    unionCode: 'UAWA-ABJ',
    quartiers: ['Yopougon Selmer', 'Abobo Gare', 'Koumassi Remblais', 'Marcory', 'Cocody Angré'],
    centerLat: 5.36,
    centerLng: -4.0083,
    isActive: false,
  },
  {
    id: 'union_bouake',
    region: 'Gbêkê',
    city: 'Bouaké',
    commune: 'Bouaké',
    unionName: 'Union des Acteurs du Wi-Fi de Bouaké',
    unionCode: 'UAWB-BKE',
    quartiers: ['Air France', 'Koko', 'Dar-es-Salam', 'Nimbo', 'Commerce'],
    centerLat: 7.69,
    centerLng: -5.03,
    isActive: false,
  },
];

export function mergeTerritoriesWithDefaults(liveTerritories: Territory[]): Territory[] {
  const byId = new Map<string, Territory>();
  for (const def of DEFAULT_TERRITORIES) {
    byId.set(def.id, def);
  }
  for (const live of liveTerritories) {
    byId.set(live.id, live);
  }
  return Array.from(byId.values());
}

export const ZERO_PUBLIC_STATS: PublicStats = {
  totalActors: 0,
  totalStations: 0,
  activeStations: 0,
  inactiveStations: 0,
  anapciwiMembers: 0,
  anapciwiNonMembers: 0,
  anapciwiPending: 0,
  totalZones: 0,
  totalProjects: 0,
};

export const DEMO_PREVIEW_STATS: PublicStats = ZERO_PUBLIC_STATS;

export const DEMO_PREVIEW_STATIONS: StationPublic[] = [
  {
    id: 'demo_station_zanzan_1',
    ownerUid: 'demo_actor_1',
    operatorName: 'Kouassi WiFi Services (Démo)',
    stationName: 'Centrale Zanzan Nord',
    region: 'Gontougo',
    city: 'Bondoukou',
    commune: 'Bondoukou',
    quartier: 'Zanzan',
    sector: 'Carrefour Mosquée Zanzan',
    approxLat: 8.044,
    approxLng: -2.802,
    installType: 'fibre_optique',
    status: 'active',
    coverageRadiusMeters: 280,
    commissionDate: '2024-06-15',
    isVerified: true,
    isDemo: true,
  },
  {
    id: 'demo_station_lycee_1',
    ownerUid: 'demo_actor_2',
    operatorName: 'Zanzan Connect (Démo)',
    stationName: 'Centrale Lycée Moderne',
    region: 'Gontougo',
    city: 'Bondoukou',
    commune: 'Bondoukou',
    quartier: 'Lycée',
    sector: 'Avenue du Lycée',
    approxLat: 8.037,
    approxLng: -2.796,
    installType: 'hybride',
    status: 'active',
    coverageRadiusMeters: 300,
    commissionDate: '2024-09-02',
    isVerified: true,
    isDemo: true,
  },
  {
    id: 'demo_station_kamagaya_1',
    ownerUid: 'demo_actor_3',
    operatorName: 'Gontougo Net (Démo)',
    stationName: 'Relais Kamagaya Centre',
    region: 'Gontougo',
    city: 'Bondoukou',
    commune: 'Bondoukou',
    quartier: 'Kamagaya',
    sector: 'Secteur Écoles',
    approxLat: 8.041,
    approxLng: -2.806,
    installType: 'faisceau_hertzien',
    status: 'active',
    coverageRadiusMeters: 250,
    commissionDate: '2025-01-12',
    isVerified: true,
    isDemo: true,
  },
  {
    id: 'demo_station_gare_1',
    ownerUid: 'demo_actor_4',
    operatorName: 'Abou Telecom Zone (Démo)',
    stationName: 'Hotspot Gare Routière',
    region: 'Gontougo',
    city: 'Bondoukou',
    commune: 'Bondoukou',
    quartier: 'Gare Routière',
    sector: 'Entrée Principale',
    approxLat: 8.039,
    approxLng: -2.801,
    installType: 'fibre_optique',
    status: 'active',
    coverageRadiusMeters: 220,
    commissionDate: '2023-11-20',
    isVerified: true,
    isDemo: true,
  },
  {
    id: 'demo_station_abattoir_1',
    ownerUid: 'demo_actor_5',
    operatorName: 'Bini Hotspot (Démo)',
    stationName: 'Point WiFi Abattoir Est',
    region: 'Gontougo',
    city: 'Bondoukou',
    commune: 'Bondoukou',
    quartier: 'Abattoir',
    sector: 'Axe Soko',
    approxLat: 8.035,
    approxLng: -2.792,
    installType: '4g_box',
    status: 'inactive',
    coverageRadiusMeters: 180,
    commissionDate: '2024-03-10',
    isVerified: false,
    isDemo: true,
  },
];

export const DEMO_PREVIEW_ZONES: CoverageZone[] = [
  {
    id: 'demo_zone_concentration_centre',
    name: 'Forte concentration — Centre & Gare Routière',
    city: 'Bondoukou',
    quartier: 'Gare Routière',
    zoneType: 'high_density_attention',
    centerLat: 8.0395,
    centerLng: -2.8005,
    radiusMeters: 380,
    description: 'Zone présentant plusieurs centrales actives rapprochées. Concertation conseillée.',
    createdBy: 'system_demo',
    isDemo: true,
  },
  {
    id: 'demo_zone_soko_opportunite',
    name: 'Zone d’extension — Soko / Périphérie Est',
    city: 'Bondoukou',
    quartier: 'Soko',
    zoneType: 'underserved_opportunity',
    centerLat: 8.032,
    centerLng: -2.785,
    radiusMeters: 480,
    description: 'Faible couverture recensée, secteur favorable à une étude de nouvelle implantation.',
    createdBy: 'system_demo',
    isDemo: true,
  },
];

export const DEMO_PREVIEW_NEWS: NewsArticle[] = [
  {
    id: 'demo_news_ag_2026',
    title: 'Lancement du recensement numérique officiel des centrales Wi-Fi de Bondoukou',
    category: 'communique',
    dateLabel: 'Novembre 2026',
    description:
      "L'Union des Acteurs du WiFi de Bondoukou (UAWB) invite l'ensemble des exploitants de proximité à enregistrer leurs installations et à vérifier leur statut ANAPCIWI afin de structurer le secteur et prévenir les chevauchements de zones.",
    imageUrl: BRAND_ASSETS.newsAssembly,
    authorUid: 'system_demo',
    authorName: 'Bureau Exécutif UAWB',
    isPublished: true,
    isDemo: true,
  },
  {
    id: 'demo_news_formation_2026',
    title: 'Atelier technique : optimisation des antennes sectorielles et alimentation solaire',
    category: 'formation',
    dateLabel: 'Novembre 2026',
    description:
      'Session pratique destinée aux propriétaires et gérants techniques de Bondoukou sur le dimensionnement des liens fibre/faisceau, la continuité énergétique solaire et la qualité de service.',
    imageUrl: BRAND_ASSETS.newsTraining,
    authorUid: 'system_demo',
    authorName: 'Commission Technique UAWB',
    isPublished: true,
    isDemo: true,
  },
];
