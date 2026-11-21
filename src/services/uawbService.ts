import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  assessImplantationProximity,
  BONDOUKOU_CENTER,
  DEFAULT_TERRITORIES,
  DEMO_PREVIEW_NEWS,
  DEMO_PREVIEW_STATIONS,
  DEMO_PREVIEW_ZONES,
  roundApproxCoord,
} from '../lib/geo';
import type {
  ActorPrivate,
  ActorPublic,
  AdminRoleRecord,
  AnapciwiReport,
  AnapciwiStatus,
  CoverageZone,
  CoverageZoneType,
  ExperienceDuration,
  ImplantationProject,
  InstallType,
  LatLngPoint,
  NewsArticle,
  NewsCategory,
  OwnershipRole,
  ProjectStatus,
  PublicStats,
  StationPrivate,
  StationPublic,
  StationStatus,
  Territory,
} from '../types/uawb';
import { BRAND_ASSETS } from '../types/uawb';

export function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export async function recomputePublicStats(): Promise<void> {
  const path = 'public_stats/global';
  try {
    const stationsSnap = await getDocs(
      query(collection(db, 'stations_public'), where('status', 'in', ['active', 'inactive']))
    );
    const zonesSnap = await getDocs(
      query(
        collection(db, 'coverage_zones'),
        where('zoneType', 'in', [
          'coverage_circle',
          'coverage_polygon',
          'underserved_opportunity',
          'high_density_attention',
        ])
      )
    );

    let actorsCount = 0;
    let anapciwiMembers = 0;
    let anapciwiNonMembers = 0;
    let anapciwiPending = 0;
    let projectsCount = 0;

    try {
      const actorsSnap = await getDocs(
        query(
          collection(db, 'actors_public'),
          where('accountStatus', 'in', ['pending_verification', 'verified'])
        )
      );
      actorsCount = actorsSnap.size;
      actorsSnap.forEach((d) => {
        const data = d.data() as ActorPublic;
        if (data.anapciwiStatus === 'membre_declare' || data.anapciwiStatus === 'membre_verifie') {
          anapciwiMembers += 1;
        } else if (data.anapciwiStatus === 'en_cours') {
          anapciwiPending += 1;
        } else {
          anapciwiNonMembers += 1;
        }
      });
    } catch {
      const existingSnap = await getDoc(doc(db, 'public_stats', 'global'));
      if (existingSnap.exists()) {
        const prev = existingSnap.data() as PublicStats;
        actorsCount = prev.totalActors || 0;
        anapciwiMembers = prev.anapciwiMembers || 0;
        anapciwiNonMembers = prev.anapciwiNonMembers || 0;
        anapciwiPending = prev.anapciwiPending || 0;
      }
    }

    try {
      const projSnap = await getDocs(collection(db, 'implantation_projects'));
      projectsCount = projSnap.size;
    } catch {
      const existingSnap = await getDoc(doc(db, 'public_stats', 'global'));
      if (existingSnap.exists()) {
        const prev = existingSnap.data() as PublicStats;
        projectsCount = prev.totalProjects || 0;
      }
    }

    let activeStations = 0;
    let inactiveStations = 0;
    stationsSnap.forEach((d) => {
      const st = d.data() as StationPublic;
      if (st.status === 'active') activeStations += 1;
      else inactiveStations += 1;
    });

    const statsPayload = {
      totalActors: actorsCount,
      totalStations: stationsSnap.size,
      activeStations,
      inactiveStations,
      anapciwiMembers,
      anapciwiNonMembers,
      anapciwiPending,
      totalZones: zonesSnap.size,
      totalProjects: projectsCount,
      updatedAt: serverTimestamp(),
    };

    const existingGlobal = await getDoc(doc(db, 'public_stats', 'global'));
    if (existingGlobal.exists()) {
      await updateDoc(doc(db, 'public_stats', 'global'), statsPayload);
    } else {
      await setDoc(doc(db, 'public_stats', 'global'), statsPayload);
    }
  } catch {
    // Best effort if triggered by non-admin before initial admin stats creation
  }
}

export async function logAuditAction(params: {
  actorUid: string;
  actorEmail?: string;
  actionType: string;
  targetCollection: string;
  targetId: string;
  details: string;
}): Promise<void> {
  const id = makeId('log');
  const path = `audit_logs/${id}`;
  try {
    const payload: Record<string, unknown> = {
      id,
      actorUid: params.actorUid,
      actionType: params.actionType.slice(0, 80),
      targetCollection: params.targetCollection.slice(0, 80),
      targetId: params.targetId.slice(0, 128),
      details: params.details.slice(0, 600),
      createdAt: serverTimestamp(),
    };
    if (params.actorEmail) {
      payload.actorEmail = params.actorEmail.slice(0, 160);
    }
    await setDoc(doc(db, 'audit_logs', id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function createNotification(params: {
  recipientUid: string;
  title: string;
  message: string;
  notifType: 'account' | 'station' | 'project' | 'news' | 'anapciwi' | 'admin';
  channelHint?: 'in_app' | 'whatsapp_ready';
}): Promise<void> {
  const id = makeId('notif');
  const path = `notifications/${id}`;
  try {
    await setDoc(doc(db, 'notifications', id), {
      id,
      recipientUid: params.recipientUid,
      title: params.title.slice(0, 160),
      message: params.message.slice(0, 600),
      notifType: params.notifType,
      channelHint: params.channelHint || 'whatsapp_ready',
      isRead: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export interface RegisterActorInput {
  uid: string;
  isNewAccount: boolean;
  fullName: string;
  businessName: string;
  whatsappPhone: string;
  proPhone?: string;
  email?: string;
  photoUrl?: string;
  region: string;
  city: string;
  commune?: string;
  quartier: string;
  unionId: string;
  experienceYears: ExperienceDuration;
  hasStation: boolean;
  stationCountDeclared: number;
  ownershipRole: OwnershipRole;
  anapciwiStatus: Exclude<AnapciwiStatus, 'membre_verifie'>;
  anapciwiMemberNumber?: string;
  anapciwiProofUrl?: string;
  consentDataCollection: boolean;
  consentShareAnapciwi: boolean;
}

export async function saveActorRegistration(input: RegisterActorInput): Promise<void> {
  const pubRef = doc(db, 'actors_public', input.uid);
  const privRef = doc(db, 'actors_private', input.uid);

  const publicData: Record<string, unknown> = {
    uid: input.uid,
    fullName: input.fullName.trim().slice(0, 120),
    businessName: input.businessName.trim().slice(0, 120),
    region: input.region.trim().slice(0, 80),
    city: input.city.trim().slice(0, 80),
    quartier: input.quartier.trim().slice(0, 80),
    unionId: input.unionId.slice(0, 64),
    experienceYears: input.experienceYears,
    hasStation: input.hasStation,
    stationCountDeclared: Math.max(0, Math.min(100, Number(input.stationCountDeclared) || 0)),
    ownershipRole: input.ownershipRole,
    anapciwiStatus: input.anapciwiStatus,
    consentShareAnapciwi: Boolean(input.consentShareAnapciwi),
    updatedAt: serverTimestamp(),
  };
  if (input.commune?.trim()) {
    publicData.commune = input.commune.trim().slice(0, 80);
  }
  if (input.photoUrl?.trim()) {
    publicData.photoUrl = input.photoUrl.slice(0, 500000);
  }

  const privateData: Record<string, unknown> = {
    ownerUid: input.uid,
    whatsappPhone: input.whatsappPhone.trim().slice(0, 32),
    consentDataCollection: Boolean(input.consentDataCollection),
    consentShareAnapciwi: Boolean(input.consentShareAnapciwi),
    consentTimestamp: new Date().toISOString(),
    updatedAt: serverTimestamp(),
  };
  if (input.proPhone?.trim()) privateData.proPhone = input.proPhone.trim().slice(0, 32);
  if (input.email?.trim()) privateData.email = input.email.trim().slice(0, 160);
  if (input.photoUrl?.trim()) privateData.photoUrl = input.photoUrl.slice(0, 500000);
  if (input.anapciwiMemberNumber?.trim()) {
    privateData.anapciwiMemberNumber = input.anapciwiMemberNumber.trim().slice(0, 64);
  }
  if (input.anapciwiProofUrl?.trim()) {
    privateData.anapciwiProofUrl = input.anapciwiProofUrl.slice(0, 500000);
  }

  try {
    const existingPub = await getDoc(pubRef);
    if (!existingPub.exists()) {
      await setDoc(pubRef, {
        ...publicData,
        accountStatus: 'pending_verification',
        role: 'member',
        isDemo: false,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(pubRef, publicData);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `actors_public/${input.uid}`);
  }

  try {
    const existingPriv = await getDoc(privRef);
    if (!existingPriv.exists()) {
      await setDoc(privRef, {
        ...privateData,
        sensitizationStatus: input.anapciwiStatus === 'non_membre' ? 'informe' : 'adhesion_soumise',
        isDemo: false,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(privRef, privateData);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `actors_private/${input.uid}`);
  }

  if (input.isNewAccount) {
    await createNotification({
      recipientUid: input.uid,
      title: 'Compte professionnel UAWB créé',
      message: `Bienvenue ${input.fullName}. Votre fiche professionnelle pour ${input.businessName} (${input.quartier}) est enregistrée et prête pour l’ajout de vos centrales Wi-Fi.`,
      notifType: 'account',
      channelHint: 'whatsapp_ready',
    });

    if (input.anapciwiStatus === 'non_membre') {
      await createNotification({
        recipientUid: input.uid,
        title: "Information sur l'adhésion ANAPCIWI",
        message:
          "Rejoindre l'association nationale ANAPCIWI vous permet de bénéficier d’une représentation légale et de formations sectorielles. Consultez votre espace membre pour en savoir plus.",
        notifType: 'anapciwi',
        channelHint: 'whatsapp_ready',
      });
    }
  }

  await logAuditAction({
    actorUid: input.uid,
    actorEmail: input.email,
    actionType: input.isNewAccount ? 'ACTOR_REGISTER' : 'ACTOR_UPDATE_PROFILE',
    targetCollection: 'actors_public',
    targetId: input.uid,
    details: `${input.fullName} (${input.businessName}) — ${input.city}, ${input.quartier}`,
  });

  await recomputePublicStats();
}

export interface SaveStationInput {
  id?: string;
  ownerUid: string;
  operatorName: string;
  stationName: string;
  region: string;
  city: string;
  commune?: string;
  quartier: string;
  sector: string;
  exactLat: number;
  exactLng: number;
  addressDirections: string;
  operatorPhone?: string;
  installType: InstallType;
  status: StationStatus;
  coverageRadiusMeters: number;
  commissionDate?: string;
  description?: string;
  photoUrl?: string;
}

export async function saveStation(input: SaveStationInput): Promise<string> {
  const isNew = !input.id;
  const stationId = input.id || makeId('stn');

  const pubPayload: Record<string, unknown> = {
    id: stationId,
    ownerUid: input.ownerUid,
    operatorName: input.operatorName.trim().slice(0, 120),
    stationName: input.stationName.trim().slice(0, 120),
    region: input.region.trim().slice(0, 80),
    city: input.city.trim().slice(0, 80),
    quartier: input.quartier.trim().slice(0, 80),
    sector: input.sector.trim().slice(0, 120),
    approxLat: roundApproxCoord(input.exactLat),
    approxLng: roundApproxCoord(input.exactLng),
    installType: input.installType,
    status: input.status,
    coverageRadiusMeters: Math.max(20, Math.min(5000, Number(input.coverageRadiusMeters) || 250)),
    updatedAt: serverTimestamp(),
  };
  if (input.commune?.trim()) pubPayload.commune = input.commune.trim().slice(0, 80);
  if (input.commissionDate?.trim()) pubPayload.commissionDate = input.commissionDate.trim().slice(0, 32);

  const privPayload: Record<string, unknown> = {
    id: stationId,
    ownerUid: input.ownerUid,
    exactLat: Number(input.exactLat),
    exactLng: Number(input.exactLng),
    addressDirections: input.addressDirections.trim().slice(0, 400),
    updatedAt: serverTimestamp(),
  };
  if (input.operatorPhone?.trim()) privPayload.operatorPhone = input.operatorPhone.trim().slice(0, 32);
  if (input.description?.trim()) privPayload.description = input.description.trim().slice(0, 1000);
  if (input.photoUrl?.trim()) privPayload.photoUrl = input.photoUrl.slice(0, 500000);

  try {
    if (isNew) {
      await setDoc(doc(db, 'stations_public', stationId), {
        ...pubPayload,
        isVerified: false,
        isDemo: false,
        createdAt: serverTimestamp(),
      });
    } else {
      const { id: _i, ownerUid: _o, ...updateFields } = pubPayload;
      await updateDoc(doc(db, 'stations_public', stationId), updateFields);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `stations_public/${stationId}`);
  }

  try {
    if (isNew) {
      await setDoc(doc(db, 'stations_private', stationId), {
        ...privPayload,
        isDemo: false,
        createdAt: serverTimestamp(),
      });
    } else {
      const { id: _i, ownerUid: _o, ...updatePrivFields } = privPayload;
      await updateDoc(doc(db, 'stations_private', stationId), updatePrivFields);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `stations_private/${stationId}`);
  }

  await createNotification({
    recipientUid: input.ownerUid,
    title: isNew ? 'Nouvelle centrale Wi-Fi enregistrée' : 'Centrale Wi-Fi mise à jour',
    message: `La centrale « ${input.stationName} » (${input.quartier}) a été ${
      isNew ? 'enregistrée sous identifiant ' + stationId : 'actualisée'
    }.`,
    notifType: 'station',
    channelHint: 'whatsapp_ready',
  });

  await logAuditAction({
    actorUid: input.ownerUid,
    actionType: isNew ? 'STATION_CREATE' : 'STATION_UPDATE',
    targetCollection: 'stations_public',
    targetId: stationId,
    details: `${input.stationName} (${input.city} - ${input.quartier})`,
  });

  await recomputePublicStats();
  return stationId;
}

export async function toggleStationStatus(
  stationId: string,
  newStatus: StationStatus,
  actorUid: string
): Promise<void> {
  const path = `stations_public/${stationId}`;
  try {
    await updateDoc(doc(db, 'stations_public', stationId), {
      status: newStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
  await createNotification({
    recipientUid: actorUid,
    title: newStatus === 'inactive' ? 'Centrale déclarée inactive' : 'Centrale réactivée',
    message: `Le statut de la centrale ${stationId} est maintenant : ${
      newStatus === 'active' ? 'Active' : 'Inactive'
    }.`,
    notifType: 'station',
  });
  await recomputePublicStats();
}

export async function deleteStationAdmin(stationId: string, adminUid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'stations_public', stationId));
    await deleteDoc(doc(db, 'stations_private', stationId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `stations_public/${stationId}`);
  }
  await logAuditAction({
    actorUid: adminUid,
    actionType: 'STATION_DELETE',
    targetCollection: 'stations_public',
    targetId: stationId,
    details: `Suppression administrative de la centrale ${stationId}`,
  });
  await recomputePublicStats();
}

export interface SubmitProjectInput {
  ownerUid: string;
  applicantName: string;
  futureStationName: string;
  city: string;
  quartier: string;
  proposedLat: number;
  proposedLng: number;
  description: string;
  plannedLaunchDate: string;
  existingStations: StationPublic[];
}

export async function submitImplantationProject(input: SubmitProjectInput): Promise<ImplantationProject> {
  const projectId = makeId('prj');
  const assessment = assessImplantationProximity(
    input.proposedLat,
    input.proposedLng,
    input.existingStations
  );

  const payload = {
    id: projectId,
    ownerUid: input.ownerUid,
    applicantName: input.applicantName.trim().slice(0, 120),
    futureStationName: input.futureStationName.trim().slice(0, 120),
    city: input.city.trim().slice(0, 80),
    quartier: input.quartier.trim().slice(0, 80),
    proposedLat: Number(input.proposedLat),
    proposedLng: Number(input.proposedLng),
    description: input.description.trim().slice(0, 1000),
    plannedLaunchDate: input.plannedLaunchDate.trim().slice(0, 32),
    status: 'en_attente' as ProjectStatus,
    proximityLevel: assessment.proximityLevel,
    nearbyCount: assessment.nearbyCount,
    isDemo: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'implantation_projects', projectId), payload);
    const evtId = makeId('evt');
    await setDoc(doc(db, 'implantation_projects', projectId, 'history', evtId), {
      id: evtId,
      action: 'Soumission du dossier',
      note: `Analyse de proximité automatique : ${assessment.nearbyCount} centrale(s) active(s) à proximité.`,
      actorUid: input.ownerUid,
      actorName: input.applicantName.trim().slice(0, 120),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `implantation_projects/${projectId}`);
  }

  await createNotification({
    recipientUid: input.ownerUid,
    title: "Demande d'implantation soumise",
    message: `Votre projet « ${input.futureStationName} » (${input.quartier}) est passé au statut EN ATTENTE D'EXAMEN.`,
    notifType: 'project',
    channelHint: 'whatsapp_ready',
  });

  await recomputePublicStats();
  return payload as ImplantationProject;
}

export async function reviewImplantationProject(params: {
  project: ImplantationProject;
  newStatus: ProjectStatus;
  adminNotes: string;
  decisionReason: string;
  adminUid: string;
  adminName: string;
}): Promise<void> {
  const { project, newStatus, adminNotes, decisionReason, adminUid, adminName } = params;
  const path = `implantation_projects/${project.id}`;
  try {
    await updateDoc(doc(db, 'implantation_projects', project.id), {
      status: newStatus,
      adminNotes: adminNotes.trim().slice(0, 1000),
      decisionReason: decisionReason.trim().slice(0, 600),
      reviewedBy: adminUid,
      updatedAt: serverTimestamp(),
    });

    const evtId = makeId('evt');
    await setDoc(doc(db, 'implantation_projects', project.id, 'history', evtId), {
      id: evtId,
      action: `Décision : ${newStatus}`,
      note: decisionReason.trim() || adminNotes.trim() || 'Examen administratif effectué.',
      actorUid: adminUid,
      actorName: adminName,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }

  await createNotification({
    recipientUid: project.ownerUid,
    title: `Mise à jour de votre projet « ${project.futureStationName} »`,
    message: `Nouveau statut : ${newStatus}. ${decisionReason || adminNotes || ''}`.trim().slice(0, 580),
    notifType: 'project',
    channelHint: 'whatsapp_ready',
  });

  await logAuditAction({
    actorUid: adminUid,
    actionType: 'PROJECT_REVIEW',
    targetCollection: 'implantation_projects',
    targetId: project.id,
    details: `Statut changé à ${newStatus} pour ${project.futureStationName}`,
  });
}

export async function adminUpdateActor(params: {
  uid: string;
  adminUid: string;
  updates: Partial<Pick<ActorPublic, 'accountStatus' | 'anapciwiStatus' | 'role' | 'quartier' | 'city'>>;
  sensitizationStatus?: ActorPrivate['sensitizationStatus'];
  note: string;
}): Promise<void> {
  try {
    await updateDoc(doc(db, 'actors_public', params.uid), {
      ...params.updates,
      updatedAt: serverTimestamp(),
    });
    if (params.sensitizationStatus) {
      await updateDoc(doc(db, 'actors_private', params.uid), {
        sensitizationStatus: params.sensitizationStatus,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `actors_public/${params.uid}`);
  }

  await createNotification({
    recipientUid: params.uid,
    title: 'Mise à jour administrative de votre profil',
    message: params.note.slice(0, 580),
    notifType: 'admin',
    channelHint: 'whatsapp_ready',
  });

  await logAuditAction({
    actorUid: params.adminUid,
    actionType: 'ACTOR_ADMIN_UPDATE',
    targetCollection: 'actors_public',
    targetId: params.uid,
    details: params.note,
  });

  await recomputePublicStats();
}

export async function saveCoverageZone(input: {
  id?: string;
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
}): Promise<string> {
  const isNew = !input.id;
  const zoneId = input.id || makeId('zone');
  const payload: Record<string, unknown> = {
    id: zoneId,
    name: input.name.trim().slice(0, 120),
    city: input.city.trim().slice(0, 80),
    quartier: input.quartier.trim().slice(0, 80),
    zoneType: input.zoneType,
    centerLat: Number(input.centerLat),
    centerLng: Number(input.centerLng),
    radiusMeters: Math.max(50, Math.min(25000, Number(input.radiusMeters) || 350)),
    createdBy: input.createdBy,
    isDemo: false,
    updatedAt: serverTimestamp(),
  };
  if (input.polygonPoints && input.polygonPoints.length >= 3) {
    payload.polygonPoints = input.polygonPoints.slice(0, 20);
  }
  if (input.description?.trim()) {
    payload.description = input.description.trim().slice(0, 500);
  }

  try {
    if (isNew) {
      await setDoc(doc(db, 'coverage_zones', zoneId), {
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      const { id: _i, createdBy: _c, isDemo: _d, ...upd } = payload;
      await updateDoc(doc(db, 'coverage_zones', zoneId), upd);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `coverage_zones/${zoneId}`);
  }
  await recomputePublicStats();
  return zoneId;
}

export async function deleteCoverageZone(zoneId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'coverage_zones', zoneId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `coverage_zones/${zoneId}`);
  }
  await recomputePublicStats();
}

export async function saveNewsArticle(input: {
  id?: string;
  title: string;
  category: NewsCategory;
  dateLabel: string;
  description: string;
  imageUrl?: string;
  authorUid: string;
  authorName: string;
  isPublished: boolean;
}): Promise<string> {
  const isNew = !input.id;
  const newsId = input.id || makeId('news');
  const payload: Record<string, unknown> = {
    id: newsId,
    title: input.title.trim().slice(0, 180),
    category: input.category,
    dateLabel: input.dateLabel.trim().slice(0, 40),
    description: input.description.trim().slice(0, 3000),
    authorUid: input.authorUid,
    authorName: input.authorName.trim().slice(0, 120),
    isPublished: input.isPublished,
    isDemo: false,
    updatedAt: serverTimestamp(),
  };
  if (input.imageUrl?.trim()) {
    payload.imageUrl = input.imageUrl.slice(0, 500000);
  }

  try {
    if (isNew) {
      await setDoc(doc(db, 'news', newsId), {
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      const { id: _i, authorUid: _a, authorName: _n, isDemo: _d, ...upd } = payload;
      await updateDoc(doc(db, 'news', newsId), upd);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `news/${newsId}`);
  }
  return newsId;
}

export async function deleteNewsArticle(newsId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'news', newsId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `news/${newsId}`);
  }
}

export async function saveTerritory(
  input: Territory,
  auditContext?: { adminUid: string; adminEmail?: string; details?: string }
): Promise<void> {
  const tid = input.id || makeId('union');
  const path = `territories/${tid}`;
  const cleanQuartiers = Array.from(
    new Set(
      input.quartiers
        .map((q) => q.trim().slice(0, 80))
        .filter((q) => q.length > 0)
    )
  ).slice(0, 120);

  try {
    const existing = await getDoc(doc(db, 'territories', tid));
    const payload: Record<string, unknown> = {
      id: tid,
      region: input.region.trim().slice(0, 80),
      city: input.city.trim().slice(0, 80),
      unionName: input.unionName.trim().slice(0, 120),
      unionCode: input.unionCode.trim().slice(0, 24),
      quartiers: cleanQuartiers,
      centerLat: Number(input.centerLat),
      centerLng: Number(input.centerLng),
      isActive: Boolean(input.isActive),
      updatedAt: serverTimestamp(),
    };
    if (input.commune?.trim()) payload.commune = input.commune.trim().slice(0, 80);

    if (existing.exists()) {
      const { id: _i, ...upd } = payload;
      await updateDoc(doc(db, 'territories', tid), upd);
    } else {
      await setDoc(doc(db, 'territories', tid), {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }

    if (auditContext) {
      await logAuditAction({
        actorUid: auditContext.adminUid,
        actorEmail: auditContext.adminEmail,
        actionType: 'TERRITORY_UPDATE',
        targetCollection: 'territories',
        targetId: tid,
        details:
          auditContext.details ||
          `Mise à jour du territoire ${input.city} (${cleanQuartiers.length} quartiers)`,
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveAppBranding(params: {
  logoUrl: string;
  faviconUrl: string;
  applyLogoEverywhere: boolean;
  updatedBy: string;
  updatedByEmail?: string;
}): Promise<void> {
  const path = 'app_settings/branding';
  try {
    const ref = doc(db, 'app_settings', 'branding');
    const existing = await getDoc(ref);
    const payload = {
      id: 'branding',
      logoUrl: params.logoUrl.slice(0, 500000),
      faviconUrl: params.faviconUrl.slice(0, 500000),
      applyLogoEverywhere: Boolean(params.applyLogoEverywhere),
      updatedBy: params.updatedBy,
      updatedAt: serverTimestamp(),
    };
    if (existing.exists()) {
      await updateDoc(ref, {
        logoUrl: payload.logoUrl,
        faviconUrl: payload.faviconUrl,
        applyLogoEverywhere: payload.applyLogoEverywhere,
        updatedBy: payload.updatedBy,
        updatedAt: payload.updatedAt,
      });
    } else {
      await setDoc(ref, payload);
    }

    await logAuditAction({
      actorUid: params.updatedBy,
      actorEmail: params.updatedByEmail,
      actionType: 'BRANDING_UPDATE',
      targetCollection: 'app_settings',
      targetId: 'branding',
      details: `Mise à jour logo principal (${
        params.applyLogoEverywhere ? 'appliqué partout' : 'logo principal uniquement'
      }) et favicon`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function assignAdminRole(params: {
  uid: string;
  email: string;
  role: AdminRoleRecord['role'];
  assignedCity: string;
  grantedBy: string;
}): Promise<void> {
  const path = `admins/${params.uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', params.uid));
    if (snap.exists()) {
      await updateDoc(doc(db, 'admins', params.uid), {
        role: params.role,
        assignedCity: params.assignedCity.slice(0, 80),
        grantedBy: params.grantedBy,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'admins', params.uid), {
        uid: params.uid,
        email: params.email.slice(0, 160),
        role: params.role,
        assignedCity: params.assignedCity.slice(0, 80),
        grantedBy: params.grantedBy,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await updateDoc(doc(db, 'actors_public', params.uid), {
      role: params.role,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
  await logAuditAction({
    actorUid: params.grantedBy,
    actionType: 'ROLE_ASSIGN',
    targetCollection: 'admins',
    targetId: params.uid,
    details: `Attribution du rôle ${params.role} à ${params.email}`,
  });
}

export async function generateAnapciwiReport(params: {
  title: string;
  periodLabel: string;
  territoryCity: string;
  generatedByUid: string;
  generatedByName: string;
  totalActors: number;
  anapciwiMembers: number;
  anapciwiVerified: number;
  anapciwiPending: number;
  nonMembers: number;
  totalStations: number;
  recommendations: string;
}): Promise<AnapciwiReport> {
  const id = makeId('rep');
  const shareToken = makeId('tok');
  const payload = {
    id,
    title: params.title.trim().slice(0, 180),
    periodLabel: params.periodLabel.trim().slice(0, 80),
    territoryCity: params.territoryCity.trim().slice(0, 80),
    generatedByUid: params.generatedByUid,
    generatedByName: params.generatedByName.trim().slice(0, 120),
    shareToken,
    isShareActive: true,
    totalActors: params.totalActors,
    anapciwiMembers: params.anapciwiMembers,
    anapciwiVerified: params.anapciwiVerified,
    anapciwiPending: params.anapciwiPending,
    nonMembers: params.nonMembers,
    totalStations: params.totalStations,
    recommendations: params.recommendations.trim().slice(0, 2000),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'anapciwi_reports', id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `anapciwi_reports/${id}`);
  }

  await logAuditAction({
    actorUid: params.generatedByUid,
    actionType: 'ANAPCIWI_REPORT_GENERATE',
    targetCollection: 'anapciwi_reports',
    targetId: id,
    details: `Rapport généré pour ${params.territoryCity} (${params.periodLabel})`,
  });

  return payload as AnapciwiReport;
}

export async function getSharedReportById(reportId: string): Promise<AnapciwiReport | null> {
  try {
    const snap = await getDoc(doc(db, 'anapciwi_reports', reportId));
    if (!snap.exists()) return null;
    return snap.data() as AnapciwiReport;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `anapciwi_reports/${reportId}`);
  }
}

export async function markNotificationRead(notifId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notifId), {
      isRead: true,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `notifications/${notifId}`);
  }
}

export async function seedDemoData(adminUid: string, adminEmail: string): Promise<void> {
  try {
    const batch = writeBatch(db);

    for (const territory of DEFAULT_TERRITORIES) {
      batch.set(doc(db, 'territories', territory.id), {
        ...territory,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const demoActors: Array<{ pub: Omit<ActorPublic, 'createdAt' | 'updatedAt'>; priv: Omit<ActorPrivate, 'createdAt' | 'updatedAt'> }> = [
      {
        pub: {
          uid: 'demo_actor_1',
          fullName: 'Kouassi Yao Bernard (Démo)',
          businessName: 'Kouassi WiFi Services',
          region: 'Gontougo',
          city: 'Bondoukou',
          commune: 'Bondoukou',
          quartier: 'Zanzan',
          unionId: 'union_bondoukou',
          experienceYears: 'plus_5_ans',
          hasStation: true,
          stationCountDeclared: 2,
          ownershipRole: 'proprietaire',
          anapciwiStatus: 'membre_verifie',
          accountStatus: 'verified',
          role: 'member',
          consentShareAnapciwi: true,
          isDemo: true,
        },
        priv: {
          ownerUid: 'demo_actor_1',
          whatsappPhone: '+225 07 00 00 01',
          email: 'demo1@uawb.ci',
          anapciwiMemberNumber: 'ANAP-BDK-001',
          sensitizationStatus: 'adhesion_soumise',
          consentDataCollection: true,
          consentShareAnapciwi: true,
          consentTimestamp: new Date().toISOString(),
          isDemo: true,
        },
      },
      {
        pub: {
          uid: 'demo_actor_2',
          fullName: 'Ouattara Mariam (Démo)',
          businessName: 'Zanzan Connect',
          region: 'Gontougo',
          city: 'Bondoukou',
          commune: 'Bondoukou',
          quartier: 'Lycée',
          unionId: 'union_bondoukou',
          experienceYears: '3_5_ans',
          hasStation: true,
          stationCountDeclared: 1,
          ownershipRole: 'les_deux',
          anapciwiStatus: 'membre_declare',
          accountStatus: 'verified',
          role: 'member',
          consentShareAnapciwi: true,
          isDemo: true,
        },
        priv: {
          ownerUid: 'demo_actor_2',
          whatsappPhone: '+225 05 00 00 02',
          anapciwiMemberNumber: 'ANAP-BDK-014',
          sensitizationStatus: 'adhesion_soumise',
          consentDataCollection: true,
          consentShareAnapciwi: true,
          consentTimestamp: new Date().toISOString(),
          isDemo: true,
        },
      },
      {
        pub: {
          uid: 'demo_actor_3',
          fullName: 'Adou Koffi Michel (Démo)',
          businessName: 'Gontougo Net',
          region: 'Gontougo',
          city: 'Bondoukou',
          commune: 'Bondoukou',
          quartier: 'Kamagaya',
          unionId: 'union_bondoukou',
          experienceYears: '1_3_ans',
          hasStation: true,
          stationCountDeclared: 1,
          ownershipRole: 'proprietaire',
          anapciwiStatus: 'en_cours',
          accountStatus: 'verified',
          role: 'member',
          consentShareAnapciwi: true,
          isDemo: true,
        },
        priv: {
          ownerUid: 'demo_actor_3',
          whatsappPhone: '+225 01 00 00 03',
          sensitizationStatus: 'interesse',
          consentDataCollection: true,
          consentShareAnapciwi: true,
          consentTimestamp: new Date().toISOString(),
          isDemo: true,
        },
      },
      {
        pub: {
          uid: 'demo_actor_4',
          fullName: 'Traoré Aboubacar (Démo)',
          businessName: 'Abou Telecom Zone',
          region: 'Gontougo',
          city: 'Bondoukou',
          commune: 'Bondoukou',
          quartier: 'Gare Routière',
          unionId: 'union_bondoukou',
          experienceYears: '3_5_ans',
          hasStation: true,
          stationCountDeclared: 1,
          ownershipRole: 'les_deux',
          anapciwiStatus: 'non_membre',
          accountStatus: 'verified',
          role: 'member',
          consentShareAnapciwi: false,
          isDemo: true,
        },
        priv: {
          ownerUid: 'demo_actor_4',
          whatsappPhone: '+225 07 00 00 04',
          sensitizationStatus: 'informe',
          consentDataCollection: true,
          consentShareAnapciwi: false,
          consentTimestamp: new Date().toISOString(),
          isDemo: true,
        },
      },
      {
        pub: {
          uid: 'demo_actor_5',
          fullName: 'Bini Kra Sylvain (Démo)',
          businessName: 'Bini Hotspot',
          region: 'Gontougo',
          city: 'Bondoukou',
          commune: 'Bondoukou',
          quartier: 'Abattoir',
          unionId: 'union_bondoukou',
          experienceYears: 'moins_1_an',
          hasStation: true,
          stationCountDeclared: 1,
          ownershipRole: 'responsable',
          anapciwiStatus: 'non_membre',
          accountStatus: 'pending_verification',
          role: 'member',
          consentShareAnapciwi: false,
          isDemo: true,
        },
        priv: {
          ownerUid: 'demo_actor_5',
          whatsappPhone: '+225 05 00 00 05',
          sensitizationStatus: 'non_contacte',
          consentDataCollection: true,
          consentShareAnapciwi: false,
          consentTimestamp: new Date().toISOString(),
          isDemo: true,
        },
      },
    ];

    for (const item of demoActors) {
      batch.set(doc(db, 'actors_public', item.pub.uid), {
        ...item.pub,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'actors_private', item.priv.ownerUid), {
        ...item.priv,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const st of DEMO_PREVIEW_STATIONS) {
      batch.set(doc(db, 'stations_public', st.id), {
        ...st,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'stations_private', st.id), {
        id: st.id,
        ownerUid: st.ownerUid,
        exactLat: st.approxLat + 0.0004,
        exactLng: st.approxLng - 0.0003,
        addressDirections: `${st.sector}, quartier ${st.quartier}, Bondoukou`,
        description: 'Installation de démonstration pour tests de cartographie UAWB.',
        isDemo: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const z of DEMO_PREVIEW_ZONES) {
      batch.set(doc(db, 'coverage_zones', z.id), {
        ...z,
        createdBy: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const n of DEMO_PREVIEW_NEWS) {
      batch.set(doc(db, 'news', n.id), {
        ...n,
        authorUid: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(doc(db, 'implantation_projects', 'demo_proj_soko_1'), {
      id: 'demo_proj_soko_1',
      ownerUid: 'demo_actor_3',
      applicantName: 'Adou Koffi Michel (Démo)',
      futureStationName: 'Relais Soko Extension',
      city: 'Bondoukou',
      quartier: 'Soko',
      proposedLat: 8.0315,
      proposedLng: -2.7852,
      description: 'Projet d’installation solaire avec antenne sectorielle pour couvrir l’entrée de Soko.',
      plannedLaunchDate: '2027-01-15',
      status: 'en_attente',
      proximityLevel: 'low_density',
      nearbyCount: 0,
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'implantation_projects', 'demo_proj_centre_2'), {
      id: 'demo_proj_centre_2',
      ownerUid: 'demo_actor_4',
      applicantName: 'Traoré Aboubacar (Démo)',
      futureStationName: 'Zone Marché Central Bis',
      city: 'Bondoukou',
      quartier: 'Gare Routière',
      proposedLat: BONDOUKOU_CENTER.lat,
      proposedLng: BONDOUKOU_CENTER.lng,
      description: 'Extension proposée à proximité de la gare routière.',
      plannedLaunchDate: '2026-12-20',
      status: 'concertation',
      proximityLevel: 'high_density',
      nearbyCount: 2,
      adminNotes: 'Concertation recommandée avec les deux opérateurs déjà présents dans le secteur.',
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();

    await logAuditAction({
      actorUid: adminUid,
      actorEmail: adminEmail,
      actionType: 'DEMO_DATA_SEED',
      targetCollection: 'system',
      targetId: 'demo_seed',
      details: 'Chargement des données de démonstration UAWB Bondoukou (isDemo=true)',
    });
    await recomputePublicStats();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'demo_seed');
  }
}

export async function purgeDemoData(adminUid: string, adminEmail: string): Promise<number> {
  let deletedCount = 0;
  const collectionsToClean = [
    'actors_public',
    'actors_private',
    'stations_public',
    'stations_private',
    'coverage_zones',
    'implantation_projects',
    'news',
  ];

  try {
    for (const colName of collectionsToClean) {
      const q = query(collection(db, colName), where('isDemo', '==', true));
      const snap = await getDocs(q);
      for (const d of snap.docs) {
        await deleteDoc(doc(db, colName, d.id));
        deletedCount += 1;
      }
    }

    await logAuditAction({
      actorUid: adminUid,
      actorEmail: adminEmail,
      actionType: 'DEMO_DATA_PURGE',
      targetCollection: 'system',
      targetId: 'demo_purge',
      details: `Suppression de ${deletedCount} enregistrements de démonstration avant mise en production`,
    });
    await recomputePublicStats();
    return deletedCount;
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, 'demo_purge');
  }
}

export { BRAND_ASSETS };
