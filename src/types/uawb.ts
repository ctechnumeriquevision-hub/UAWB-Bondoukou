import heroBondoukouImg from '../assets/images/hero_bondoukou_network_1795107255055.jpg';
import newsAssemblyImg from '../assets/images/news_ag_bondoukou_1795107256126.jpg';
import newsTrainingImg from '../assets/images/news_tech_training_1795107256740.jpg';
import uawbLogoImg from '../assets/images/uawb_logo_1795107254727.jpg';

export type UserRole = 'super_admin' | 'local_admin' | 'member' | 'anapciwi_rep' | 'visitor';

export type ExperienceDuration = 'moins_1_an' | '1_3_ans' | '3_5_ans' | 'plus_5_ans';

export type OwnershipRole = 'proprietaire' | 'responsable' | 'les_deux';

export type AnapciwiStatus = 'membre_declare' | 'membre_verifie' | 'en_cours' | 'non_membre';

export type AccountStatus = 'pending_verification' | 'verified' | 'suspended';

export type SensitizationStatus = 'non_contacte' | 'informe' | 'interesse' | 'adhesion_soumise';

export type InstallType = 'fibre_optique' | '4g_box' | 'faisceau_hertzien' | 'starlink_satellite' | 'hybride';

export type StationStatus = 'active' | 'inactive';

export type CoverageZoneType =
  | 'coverage_circle'
  | 'coverage_polygon'
  | 'underserved_opportunity'
  | 'high_density_attention';

export type ProjectStatus =
  | 'en_attente'
  | 'info_demandee'
  | 'concertation'
  | 'valide'
  | 'refuse'
  | 'archive';

export type NewsCategory =
  | 'communique'
  | 'reunion'
  | 'ag'
  | 'sensibilisation'
  | 'formation'
  | 'evolution'
  | 'compte_rendu';

export interface Territory {
  id: string;
  region: string;
  city: string;
  commune?: string;
  unionName: string;
  unionCode: string;
  quartiers: string[];
  centerLat: number;
  centerLng: number;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ActorPublic {
  uid: string;
  fullName: string;
  businessName: string;
  region: string;
  city: string;
  commune?: string;
  quartier: string;
  unionId: string;
  experienceYears: ExperienceDuration;
  hasStation: boolean;
  stationCountDeclared: number;
  ownershipRole: OwnershipRole;
  anapciwiStatus: AnapciwiStatus;
  accountStatus: AccountStatus;
  role: Exclude<UserRole, 'visitor'>;
  consentShareAnapciwi: boolean;
  photoUrl?: string;
  isDemo: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ActorPrivate {
  ownerUid: string;
  whatsappPhone: string;
  proPhone?: string;
  email?: string;
  photoUrl?: string;
  anapciwiMemberNumber?: string;
  anapciwiProofUrl?: string;
  sensitizationStatus: SensitizationStatus;
  consentDataCollection: boolean;
  consentShareAnapciwi: boolean;
  consentTimestamp?: string;
  isDemo: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StationPublic {
  id: string;
  ownerUid: string;
  operatorName: string;
  stationName: string;
  region: string;
  city: string;
  commune?: string;
  quartier: string;
  sector: string;
  approxLat: number;
  approxLng: number;
  installType: InstallType;
  status: StationStatus;
  coverageRadiusMeters: number;
  commissionDate?: string;
  isVerified: boolean;
  isDemo: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StationPrivate {
  id: string;
  ownerUid: string;
  exactLat: number;
  exactLng: number;
  addressDirections: string;
  operatorPhone?: string;
  description?: string;
  photoUrl?: string;
  isDemo: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface CoverageZone {
  id: string;
  name: string;
  city: string;
  quartier: string;
  zoneType: CoverageZoneType;
  centerLat: number;
  centerLng: number;
  radiusMeters: number;
  polygonPoints?: LatLngPoint[];
  description?: string;
  createdBy: string;
  isDemo: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ImplantationProject {
  id: string;
  ownerUid: string;
  applicantName: string;
  futureStationName: string;
  city: string;
  quartier: string;
  proposedLat: number;
  proposedLng: number;
  description: string;
  plannedLaunchDate: string;
  status: ProjectStatus;
  proximityLevel: 'high_density' | 'low_density';
  nearbyCount: number;
  adminNotes?: string;
  decisionReason?: string;
  reviewedBy?: string;
  isDemo: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ProjectHistoryEvent {
  id: string;
  action: string;
  note?: string;
  actorUid: string;
  actorName: string;
  createdAt?: unknown;
}

export interface NewsArticle {
  id: string;
  title: string;
  category: NewsCategory;
  dateLabel: string;
  description: string;
  imageUrl?: string;
  authorUid: string;
  authorName: string;
  isPublished: boolean;
  isDemo: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface NotificationItem {
  id: string;
  recipientUid: string;
  title: string;
  message: string;
  notifType: 'account' | 'station' | 'project' | 'news' | 'anapciwi' | 'admin';
  channelHint: 'in_app' | 'whatsapp_ready';
  isRead: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AnapciwiReport {
  id: string;
  title: string;
  periodLabel: string;
  territoryCity: string;
  generatedByUid: string;
  generatedByName: string;
  shareToken: string;
  isShareActive: boolean;
  totalActors: number;
  anapciwiMembers: number;
  anapciwiVerified: number;
  anapciwiPending: number;
  nonMembers: number;
  totalStations: number;
  recommendations: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AuditLog {
  id: string;
  actorUid: string;
  actorEmail?: string;
  actionType: string;
  targetCollection: string;
  targetId: string;
  details: string;
  createdAt?: unknown;
}

export interface PublicStats {
  totalActors: number;
  totalStations: number;
  activeStations: number;
  inactiveStations: number;
  anapciwiMembers: number;
  anapciwiNonMembers: number;
  anapciwiPending: number;
  totalZones: number;
  totalProjects: number;
  updatedAt?: unknown;
}

export interface AdminRoleRecord {
  uid: string;
  email: string;
  role: 'super_admin' | 'local_admin' | 'anapciwi_rep';
  assignedCity: string;
  grantedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AppBrandingSettings {
  id: 'branding';
  logoUrl: string;
  faviconUrl: string;
  applyLogoEverywhere: boolean;
  updatedBy: string;
  updatedAt?: unknown;
}

export const EXPERIENCE_LABELS: Record<ExperienceDuration, string> = {
  moins_1_an: 'Moins de 1 an',
  '1_3_ans': '1 à 3 ans',
  '3_5_ans': '3 à 5 ans',
  plus_5_ans: 'Plus de 5 ans',
};

export const OWNERSHIP_LABELS: Record<OwnershipRole, string> = {
  proprietaire: 'Propriétaire',
  responsable: 'Responsable technique / gérant',
  les_deux: 'Propriétaire et exploitant',
};

export const ANAPCIWI_LABELS: Record<AnapciwiStatus, string> = {
  membre_declare: 'Membre déclaré (en attente de vérification)',
  membre_verifie: 'Membre vérifié ANAPCIWI',
  en_cours: 'Adhésion en cours',
  non_membre: 'Non encore membre',
};

export const INSTALL_TYPE_LABELS: Record<InstallType, string> = {
  fibre_optique: 'Fibre optique (FTTH / FTTB)',
  '4g_box': 'Box 4G / LTE Pro',
  faisceau_hertzien: 'Faisceau hertzien / Relais PtP',
  starlink_satellite: 'Satellite haut débit',
  hybride: 'Installation hybride multi-liens',
};

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  en_attente: "EN ATTENTE D'EXAMEN",
  info_demandee: 'Informations demandées',
  concertation: 'Concertation en cours',
  valide: 'Validé administrativement',
  refuse: 'Refusé (motivé)',
  archive: 'Archivé',
};

export const NEWS_CATEGORY_LABELS: Record<NewsCategory, string> = {
  communique: 'Communiqué officiel',
  reunion: 'Réunion',
  ag: 'Assemblée générale',
  sensibilisation: 'Sensibilisation ANAPCIWI',
  formation: 'Formation technique',
  evolution: 'Évolution du secteur',
  compte_rendu: 'Compte rendu',
};

export const ZONE_TYPE_LABELS: Record<CoverageZoneType, string> = {
  coverage_circle: 'Zone de couverture (cercle)',
  coverage_polygon: 'Périmètre couvert (polygone)',
  underserved_opportunity: 'Zone peu couverte / opportunité',
  high_density_attention: 'Zone à forte concentration',
};

export const BRAND_ASSETS = {
  logo: uawbLogoImg,
  heroNetwork: heroBondoukouImg,
  newsAssembly: newsAssemblyImg,
  newsTraining: newsTrainingImg,
};
