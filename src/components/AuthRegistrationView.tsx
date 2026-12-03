import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  HelpCircle,
  Info,
  Lock,
  LogOut,
  Mail,
  Phone,
  ShieldCheck,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useBranding } from '../contexts/BrandingContext';
import { compressUploadedImage } from '../lib/imageUtils';
import {
  authEmailToPhoneDisplay,
  isSyntheticPhoneAuthEmail,
  isValidPhoneInput,
} from '../lib/phoneAuth';
import { saveActorRegistration } from '../services/uawbService';
import { QuartierAutocomplete } from './QuartierAutocomplete';
import {
  type AnapciwiStatus,
  type ExperienceDuration,
  type OwnershipRole,
  type StationPublic,
  type Territory,
} from '../types/uawb';

interface AuthRegistrationViewProps {
  territories: Territory[];
  stations?: StationPublic[];
  initialMode?: 'register' | 'login';
  onComplete: () => void;
  onOpenPrivacy: () => void;
}

const FIREBASE_PROVIDERS_URL =
  'https://console.firebase.google.com/project/gen-lang-client-0832174179/authentication/providers';
const FIREBASE_SETTINGS_URL =
  'https://console.firebase.google.com/project/gen-lang-client-0832174179/authentication/settings';

export const AuthRegistrationView: React.FC<AuthRegistrationViewProps> = ({
  territories,
  stations = [],
  initialMode = 'register',
  onComplete,
  onOpenPrivacy,
}) => {
  const { logoUrl } = useBranding();
  const {
    firebaseUser,
    actorPublic,
    actorPrivate,
    registerWithCredentials,
    signInWithCredentials,
    sendPasswordReset,
    logout,
    authError,
    authErrorCode,
    clearAuthError,
  } = useAuth();

  const [authMode, setAuthMode] = useState<'register' | 'login'>(initialMode);
  const [useEmailAuth, setUseEmailAuth] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Login state
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [showForgotBox, setShowForgotBox] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetStatus, setResetStatus] = useState<string | null>(null);

  // Registration & profile state
  const [fullName, setFullName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [whatsappPhone, setWhatsappPhone] = useState('');
  const [proPhone, setProPhone] = useState('');
  const [email, setEmail] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [unionId, setUnionId] = useState('union_bondoukou');
  const [quartier, setQuartier] = useState('');
  const [experienceYears, setExperienceYears] = useState<ExperienceDuration>('1_3_ans');
  const [hasStation, setHasStation] = useState(true);
  const [stationCountDeclared, setStationCountDeclared] = useState(1);
  const [ownershipRole, setOwnershipRole] = useState<OwnershipRole>('proprietaire');

  const [anapciwiChoice, setAnapciwiChoice] = useState<'oui' | 'non' | 'en_cours'>('non');
  const [anapciwiMemberNumber, setAnapciwiMemberNumber] = useState('');
  const [anapciwiProofUrl, setAnapciwiProofUrl] = useState('');

  const [consentDataCollection, setConsentDataCollection] = useState(false);
  const [consentShareAnapciwi, setConsentShareAnapciwi] = useState(false);

  const [showAnapciwiModal, setShowAnapciwiModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState(false);
  const [postRegisterReady, setPostRegisterReady] = useState(false);

  const selectedTerritory =
    territories.find((t) => t.id === unionId) || territories[0];

  useEffect(() => {
    setAuthMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (firebaseUser) {
      if (!fullName && firebaseUser.displayName) {
        setFullName(firebaseUser.displayName);
      }
      if (!email && firebaseUser.email && !isSyntheticPhoneAuthEmail(firebaseUser.email)) {
        setEmail(firebaseUser.email);
      }
      if (!whatsappPhone && isSyntheticPhoneAuthEmail(firebaseUser.email)) {
        const extracted = authEmailToPhoneDisplay(firebaseUser.email);
        if (extracted) setWhatsappPhone(extracted);
      }
    }
  }, [firebaseUser]);

  useEffect(() => {
    if (actorPublic) {
      setFullName(actorPublic.fullName);
      setBusinessName(actorPublic.businessName);
      setUnionId(actorPublic.unionId || 'union_bondoukou');
      setQuartier(actorPublic.quartier);
      setExperienceYears(actorPublic.experienceYears);
      setHasStation(actorPublic.hasStation);
      setStationCountDeclared(actorPublic.stationCountDeclared);
      setOwnershipRole(actorPublic.ownershipRole);
      setConsentShareAnapciwi(actorPublic.consentShareAnapciwi);
      if (
        actorPublic.anapciwiStatus === 'membre_declare' ||
        actorPublic.anapciwiStatus === 'membre_verifie'
      ) {
        setAnapciwiChoice('oui');
      } else if (actorPublic.anapciwiStatus === 'en_cours') {
        setAnapciwiChoice('en_cours');
      } else {
        setAnapciwiChoice('non');
      }
    }
    if (actorPrivate) {
      setWhatsappPhone(actorPrivate.whatsappPhone || '');
      setProPhone(actorPrivate.proPhone || '');
      const fallbackEmail =
        firebaseUser?.email && !isSyntheticPhoneAuthEmail(firebaseUser.email)
          ? firebaseUser.email
          : '';
      setEmail(actorPrivate.email || fallbackEmail);
      setPhotoUrl(actorPrivate.photoUrl || '');
      setAnapciwiMemberNumber(actorPrivate.anapciwiMemberNumber || '');
      setAnapciwiProofUrl(actorPrivate.anapciwiProofUrl || '');
      setConsentDataCollection(actorPrivate.consentDataCollection);
    }
  }, [actorPublic, actorPrivate, firebaseUser]);

  const handleFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'photo' | 'proof'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    if (file.type.startsWith('image/')) {
      try {
        const compressed = await compressUploadedImage(file, target === 'photo' ? 512 : 960);
        if (compressed.length < 480000) {
          if (target === 'photo') setPhotoUrl(compressed);
          else setAnapciwiProofUrl(compressed);
        } else {
          setErrorMsg('Image encore trop volumineuse après compression (limite ~350 Ko).');
        }
      } catch {
        setErrorMsg("Impossible de traiter l'image sélectionnée.");
      }
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string' && reader.result.length < 480000) {
        if (target === 'photo') setPhotoUrl(reader.result);
        else setAnapciwiProofUrl(reader.result);
      } else {
        setErrorMsg('Fichier trop volumineux (limite ~350 Ko).');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    clearAuthError();

    const trimmed = loginIdentifier.trim();
    if (!trimmed) {
      setErrorMsg('Veuillez saisir votre numéro de téléphone (ou adresse e-mail administrateur).');
      return;
    }
    if (!trimmed.includes('@') && !isValidPhoneInput(trimmed)) {
      setErrorMsg('Veuillez saisir un numéro de téléphone valide (au moins 8 chiffres).');
      return;
    }
    if (loginPassword.length < 6) {
      setErrorMsg('Le mot de passe doit contenir au moins 6 caractères.');
      return;
    }

    setLoginLoading(true);
    try {
      await signInWithCredentials(trimmed, loginPassword);
      onComplete();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Échec de la connexion.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetStatus(null);
    setErrorMsg(null);
    const trimmed = resetEmail.trim();
    if (!trimmed.includes('@')) {
      setErrorMsg(
        'Saisissez une adresse e-mail valide pour recevoir le lien de réinitialisation. Pour les comptes inscrits uniquement par téléphone, contactez le bureau local UAWB.'
      );
      return;
    }
    try {
      await sendPasswordReset(trimmed);
      setResetStatus(
        `Un lien de réinitialisation vient d’être envoyé à ${trimmed} (pensez à vérifier vos courriers indésirables).`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Impossible d’envoyer le lien.');
    }
  };

  const handleRegistrationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    clearAuthError();

    const finalQuartier = quartier.trim();

    if (!firebaseUser) {
      if (useEmailAuth) {
        if (!email.trim() || !email.trim().includes('@')) {
          setErrorMsg('Veuillez saisir une adresse e-mail valide pour votre compte.');
          return;
        }
      } else if (!isValidPhoneInput(whatsappPhone)) {
        setErrorMsg('Veuillez saisir un numéro de téléphone valide (au moins 8 chiffres).');
        return;
      }

      if (password.length < 6) {
        setErrorMsg('Votre mot de passe doit contenir au moins 6 caractères.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('La confirmation du mot de passe ne correspond pas.');
        return;
      }
    }

    if (fullName.trim().length < 2 || businessName.trim().length < 2) {
      setErrorMsg('Veuillez renseigner votre nom complet et votre nom commercial.');
      return;
    }
    if (!isValidPhoneInput(whatsappPhone)) {
      setErrorMsg('Veuillez saisir un numéro de téléphone WhatsApp valide (au moins 8 chiffres).');
      return;
    }
    if (!finalQuartier || finalQuartier.length < 2) {
      setErrorMsg('Veuillez préciser votre quartier de résidence.');
      return;
    }
    if (!consentDataCollection) {
      setErrorMsg(
        'Votre consentement explicite à la politique de protection des données est requis.'
      );
      return;
    }

    const mappedStatus: Exclude<AnapciwiStatus, 'membre_verifie'> =
      anapciwiChoice === 'oui'
        ? 'membre_declare'
        : anapciwiChoice === 'en_cours'
        ? 'en_cours'
        : 'non_membre';

    setSaving(true);
    const wasAlreadySignedIn = Boolean(firebaseUser);
    try {
      let activeUid = firebaseUser?.uid;
      if (!activeUid) {
        const identifier = useEmailAuth ? email.trim() : whatsappPhone.trim();
        const createdUser = await registerWithCredentials(identifier, password);
        activeUid = createdUser.uid;
      }

      const cleanProfileEmail =
        email.trim() && !isSyntheticPhoneAuthEmail(email.trim()) ? email.trim() : '';

      await saveActorRegistration({
        uid: activeUid,
        isNewAccount: !actorPublic,
        fullName,
        businessName,
        whatsappPhone,
        proPhone,
        email: cleanProfileEmail || undefined,
        photoUrl,
        region: selectedTerritory?.region || 'Gontougo',
        city: selectedTerritory?.city || 'Bondoukou',
        commune: selectedTerritory?.commune || 'Bondoukou',
        quartier: finalQuartier,
        unionId: selectedTerritory?.id || 'union_bondoukou',
        experienceYears,
        hasStation,
        stationCountDeclared: hasStation ? stationCountDeclared : 0,
        ownershipRole,
        anapciwiStatus: mappedStatus,
        anapciwiMemberNumber: anapciwiChoice === 'oui' ? anapciwiMemberNumber : undefined,
        anapciwiProofUrl: anapciwiChoice === 'oui' ? anapciwiProofUrl : undefined,
        consentDataCollection,
        consentShareAnapciwi,
      });

      setSavedToast(true);
      if (!wasAlreadySignedIn) {
        const identifierToPrefill = useEmailAuth ? email.trim() : whatsappPhone.trim();
        const passToPrefill = password;
        try {
          await logout();
        } catch {
          // non-blocking
        }
        setLoginIdentifier(identifierToPrefill);
        setLoginPassword(passToPrefill);
        setPostRegisterReady(true);
        setAuthMode('login');
        setSavedToast(false);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        setTimeout(() => {
          setSavedToast(false);
          onComplete();
        }, 750);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erreur lors de l'enregistrement.");
    } finally {
      setSaving(false);
    }
  };

  const displayedError = errorMsg || authError;
  const needsEmailProviderHelp =
    authErrorCode === 'auth/operation-not-allowed' ||
    Boolean(displayedError && displayedError.includes('Authentication → Sign-in method'));
  const needsAuthorizedDomainHelp =
    authErrorCode === 'auth/unauthorized-domain' ||
    Boolean(displayedError && displayedError.includes('Authorized domains'));

  const renderFirebaseAuthSetupHelp = () => {
    if (!needsEmailProviderHelp && !needsAuthorizedDomainHelp) return null;
    return (
      <div className="p-4 sm:p-5 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 space-y-3 text-xs sm:text-sm">
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <div className="space-y-1.5">
            <div className="font-bold text-amber-950">
              {needsEmailProviderHelp
                ? 'Activation requise dans Firebase Console (1 seule fois)'
                : 'Autorisation de votre domaine GitHub Pages requise dans Firebase'}
            </div>
            {needsEmailProviderHelp ? (
              <ol className="list-decimal pl-4 space-y-1 text-xs leading-relaxed text-amber-900">
                <li>
                  Ouvrez <strong>Firebase Authentication → Sign-in method</strong> via le bouton ci-dessous (connecté avec <code className="bg-amber-100 px-1 rounded">ctechnumeriquevision@gmail.com</code>).
                </li>
                <li>
                  Cliquez sur <strong>Adresse e-mail / Mot de passe</strong> (<em>Email/Password</em>).
                </li>
                <li>
                  Activez le premier interrupteur <strong>Activer</strong> (laissez l’option sans mot de passe désactivée) puis cliquez sur <strong>Enregistrer</strong>.
                </li>
                <li>
                  Revenez sur cette page et validez à nouveau : l’inscription par téléphone et mot de passe fonctionnera aussitôt.
                </li>
              </ol>
            ) : (
              <p className="text-xs leading-relaxed text-amber-900">
                Ajoutez <code className="bg-amber-100 px-1.5 py-0.5 rounded font-mono">{typeof window !== 'undefined' ? window.location.hostname : 'votre-site.github.io'}</code> dans <strong>Authentication → Settings → Authorized domains</strong> puis réessayez.
              </p>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2 pt-1">
          <a
            href={needsEmailProviderHelp ? FIREBASE_PROVIDERS_URL : FIREBASE_SETTINGS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#050505] text-white text-xs font-semibold hover:bg-neutral-800 transition-colors"
          >
            Ouvrir Firebase Console
            <ExternalLink className="w-3.5 h-3.5 text-[#FF8A00]" />
          </a>
        </div>
      </div>
    );
  };

  // Unauthenticated Login View
  if (!firebaseUser && authMode === 'login') {
    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 py-12">
        <div className="rounded-xl border border-neutral-200 bg-white overflow-hidden">
          <div className="bg-[#050505] text-white p-7 flex items-center gap-4 border-b border-white/10">
            <img
              src={logoUrl}
              alt="Logo UAWB"
              referrerPolicy="no-referrer"
              className="w-12 h-12 rounded-lg object-cover border border-white/15 shrink-0"
            />
            <div>
              <h1 className="font-display text-xl font-bold">
                Connexion à votre espace UAWB
              </h1>
              <p className="text-xs text-neutral-400 mt-1">
                Connectez-vous avec votre numéro de téléphone et votre mot de passe.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 border-b border-neutral-200 bg-neutral-50 text-xs sm:text-sm font-semibold">
            <button
              type="button"
              onClick={() => {
                setAuthMode('register');
                setErrorMsg(null);
                clearAuthError();
              }}
              className="py-3.5 px-4 text-neutral-600 hover:text-[#050505] cursor-pointer flex items-center justify-center gap-2"
            >
              <UserPlus className="w-4 h-4" />
              Créer un compte
            </button>
            <button
              type="button"
              onClick={() => setAuthMode('login')}
              className="py-3.5 px-4 bg-white text-[#050505] border-b-2 border-[#FF8A00] cursor-pointer flex items-center justify-center gap-2"
            >
              <Lock className="w-4 h-4 text-[#FF8A00]" />
              Se connecter
            </button>
          </div>

          <div className="p-7 space-y-5">
            {postRegisterReady && (
              <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs sm:text-sm flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <span>
                  Inscription enregistrée avec succès ! Votre numéro et votre mot de passe sont déjà renseignés ci-dessous. Appuyez sur <strong>Continuer</strong> pour accéder directement à l’accueil en étant connecté(e).
                </span>
              </div>
            )}

            {displayedError && (
              <div className="space-y-3">
                <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm flex items-start justify-between gap-3">
                  <span>{displayedError}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      clearAuthError();
                    }}
                    className="text-xs underline shrink-0 cursor-pointer"
                  >
                    Fermer
                  </button>
                </div>
                {renderFirebaseAuthSetupHelp()}
              </div>
            )}

            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                  Numéro de téléphone (ou e-mail administrateur) *
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    required
                    value={loginIdentifier}
                    onChange={(e) => setLoginIdentifier(e.target.value)}
                    placeholder="Ex : +225 07 00 00 00 00"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-neutral-300 text-sm focus:outline-none focus:border-[#FF8A00]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                  Mot de passe *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showLoginPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Minimum 6 caractères"
                    className="w-full pl-10 pr-11 py-2.5 rounded-lg border border-neutral-300 text-sm focus:outline-none focus:border-[#FF8A00]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPassword((v) => !v)}
                    aria-label={
                      showLoginPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'
                    }
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-neutral-500 hover:text-[#050505] cursor-pointer"
                  >
                    {showLoginPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loginLoading}
                className="w-full py-3.5 px-5 rounded-lg bg-[#FF8A00] text-[#050505] font-semibold text-sm hover:bg-[#ff9c26] disabled:opacity-50 transition-colors cursor-pointer min-h-[48px]"
              >
                {loginLoading ? 'Connexion en cours...' : 'Continuer et accéder à l’accueil'}
              </button>
            </form>

            <div className="pt-4 border-t border-neutral-200 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setShowForgotBox((v) => !v);
                    setResetStatus(null);
                  }}
                  className="inline-flex items-center gap-1.5 text-[#050505] hover:text-[#FF8A00] underline cursor-pointer"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  Mot de passe oublié ?
                </button>
                <button
                  type="button"
                  onClick={onOpenPrivacy}
                  className="inline-flex items-center gap-1.5 text-[#777777] hover:text-[#050505] underline cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Confidentialité (Côte d’Ivoire)
                </button>
              </div>

              {showForgotBox && (
                <form
                  onSubmit={handleResetPassword}
                  className="p-4 rounded-lg bg-neutral-50 border border-neutral-200 space-y-3"
                >
                  <p className="text-xs text-neutral-700 leading-relaxed">
                    Si votre compte utilise une adresse e-mail, saisissez-la ci-dessous pour recevoir un lien de réinitialisation. Pour les comptes inscrits uniquement par numéro de téléphone, adressez-vous au bureau local UAWB Bondoukou.
                  </p>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="email"
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      placeholder="nom@exemple.ci"
                      className="flex-1 px-3 py-2 rounded-lg border border-neutral-300 bg-white text-xs"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-lg bg-[#050505] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      Envoyer le lien
                    </button>
                  </div>
                  {resetStatus && (
                    <p className="text-xs text-emerald-700 font-medium">{resetStatus}</p>
                  )}
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10">
      <div className="mb-8 border-b border-neutral-200 pb-5">
        <p className="text-xs font-semibold text-[#FF8A00] mb-1">
          Recensement des professionnels du Wi-Fi de proximité
        </p>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#050505]">
            {actorPublic
              ? 'Mettre à jour mon profil professionnel'
              : 'Inscription professionnelle UAWB'}
          </h1>
          {!firebaseUser ? (
            <button
              type="button"
              onClick={() => {
                setAuthMode('login');
                setErrorMsg(null);
                clearAuthError();
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-neutral-300 bg-white text-xs font-semibold text-[#050505] hover:border-[#FF8A00] cursor-pointer self-start sm:self-auto"
            >
              <Lock className="w-3.5 h-3.5 text-[#FF8A00]" />
              Déjà inscrit ? Se connecter
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                void logout();
                setAuthMode('login');
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-neutral-300 bg-white text-xs font-semibold text-neutral-700 hover:border-[#050505] cursor-pointer self-start sm:self-auto"
            >
              <LogOut className="w-3.5 h-3.5 text-[#FF8A00]" />
              Changer de compte
            </button>
          )}
        </div>
      </div>

      {displayedError && (
        <div className="mb-6 space-y-3">
          <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
            {displayedError}
          </div>
          {renderFirebaseAuthSetupHelp()}
        </div>
      )}
      {savedToast && (
        <div className="mb-6 p-4 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          Votre fiche professionnelle a été enregistrée avec succès.
        </div>
      )}

      <form onSubmit={handleRegistrationSubmit} className="space-y-8">
        {/* Account Credentials Section (shown only when creating a new account) */}
        {!firebaseUser && (
          <section className="p-6 rounded-xl border border-neutral-200 bg-white space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display font-bold text-lg text-[#050505]">
                  Identifiants de connexion (Téléphone & mot de passe)
                </h2>
                <p className="text-xs text-[#777777] mt-0.5">
                  Votre numéro de téléphone et votre mot de passe vous permettront d’accéder à votre espace membre à tout moment.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setUseEmailAuth((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#777777] hover:text-[#050505] underline cursor-pointer self-start sm:self-auto shrink-0"
              >
                <Mail className="w-3.5 h-3.5 text-[#FF8A00]" />
                {useEmailAuth
                  ? 'Revenir à l’inscription par téléphone'
                  : 'Compte administrateur par e-mail (optionnel)'}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {!useEmailAuth ? (
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                    Numéro de téléphone (identifiant de connexion & WhatsApp) *
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="tel"
                      required
                      value={whatsappPhone}
                      onChange={(e) => setWhatsappPhone(e.target.value)}
                      placeholder="Ex : +225 07 00 00 00 00"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-neutral-300 text-sm focus:outline-none focus:border-[#FF8A00]"
                    />
                  </div>
                </div>
              ) : (
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                    Adresse e-mail professionnelle (identifiant administrateur) *
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="admin@uawb.ci"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-neutral-300 text-sm focus:outline-none focus:border-[#FF8A00]"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                  Mot de passe * (minimum 6 caractères)
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Choisissez un mot de passe"
                    className="w-full pl-10 pr-11 py-2.5 rounded-lg border border-neutral-300 text-sm focus:outline-none focus:border-[#FF8A00]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={
                      showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'
                    }
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-neutral-500 hover:text-[#050505] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                  Confirmer le mot de passe *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Répétez le mot de passe"
                    className="w-full pl-10 pr-11 py-2.5 rounded-lg border border-neutral-300 text-sm focus:outline-none focus:border-[#FF8A00]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((v) => !v)}
                    aria-label={
                      showConfirmPassword
                        ? 'Masquer la confirmation'
                        : 'Afficher la confirmation'
                    }
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-neutral-500 hover:text-[#050505] cursor-pointer"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Section 1: Personal info */}
        <section className="p-6 rounded-xl border border-neutral-200 bg-white space-y-5">
          <h2 className="font-display font-bold text-lg text-[#050505]">
            1. Informations personnelles et territoriales
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                Nom et prénom *
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Ex : Kouassi Yao Bernard"
                className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-300 text-sm focus:outline-none focus:border-[#FF8A00]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                Nom commercial ou nom de l’activité *
              </label>
              <input
                type="text"
                required
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="Ex : Zanzan Connect WiFi"
                className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-300 text-sm focus:outline-none focus:border-[#FF8A00]"
              />
            </div>

            {(firebaseUser || useEmailAuth) && (
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                  Numéro de téléphone WhatsApp *
                </label>
                <input
                  type="tel"
                  required
                  value={whatsappPhone}
                  onChange={(e) => setWhatsappPhone(e.target.value)}
                  placeholder="Ex : +225 07 00 00 00 00"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-300 text-sm focus:outline-none focus:border-[#FF8A00]"
                />
              </div>
            )}

            {(!useEmailAuth || firebaseUser) && (
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                  Adresse e-mail (facultative)
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nom@exemple.ci"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-300 text-sm focus:outline-none focus:border-[#FF8A00]"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                Ville / Union locale *
              </label>
              <select
                value={unionId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setUnionId(nextId);
                  setQuartier('');
                }}
                className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-300 bg-white text-sm"
              >
                {territories.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.city} ({t.region}) — {t.unionCode}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                Quartier de résidence / secteur * (recherche automatique)
              </label>
              <QuartierAutocomplete
                value={quartier}
                onChange={setQuartier}
                quartiers={
                  selectedTerritory?.quartiers || [
                    'Zanzan',
                    'Kamagaya',
                    'Lycée',
                  ]
                }
                stationsInCity={stations.filter(
                  (s) => s.city === (selectedTerritory?.city || 'Bondoukou')
                )}
                placeholder={`Tapez votre quartier à ${
                  selectedTerritory?.city || 'Bonoua / Bondoukou'
                }...`}
              />
              <p className="text-[11px] text-[#777777] mt-1">
                Commencez à saisir le nom du quartier pour trouver la zone exacte et voir le nombre de bases déjà installées. S’il n’apparaît pas, écrivez-le simplement.
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1.5">
              Photo de profil (facultative)
            </label>
            <div className="flex items-center gap-4">
              {photoUrl && (
                <img
                  src={photoUrl}
                  alt="Aperçu profil"
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded-lg object-cover border border-neutral-200"
                />
              )}
              <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-neutral-300 text-xs font-medium hover:border-[#FF8A00] cursor-pointer">
                <Upload className="w-4 h-4 text-[#FF8A00]" />
                Téléverser une photo
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleFileUpload(e, 'photo')}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        </section>

        {/* Section 2: Professional info */}
        <section className="p-6 rounded-xl border border-neutral-200 bg-white space-y-5">
          <h2 className="font-display font-bold text-lg text-[#050505]">
            2. Informations professionnelles
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                Depuis combien de temps exercez-vous dans le Wi-Fi de proximité ?
              </label>
              <select
                value={experienceYears}
                onChange={(e) => setExperienceYears(e.target.value as ExperienceDuration)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-300 bg-white text-sm"
              >
                <option value="moins_1_an">Moins de 1 an</option>
                <option value="1_3_ans">1 à 3 ans</option>
                <option value="3_5_ans">3 à 5 ans</option>
                <option value="plus_5_ans">Plus de 5 ans</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                Rôle sur l’installation
              </label>
              <select
                value={ownershipRole}
                onChange={(e) => setOwnershipRole(e.target.value as OwnershipRole)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-300 bg-white text-sm"
              >
                <option value="proprietaire">Propriétaire</option>
                <option value="responsable">Responsable technique / gérant</option>
                <option value="les_deux">Propriétaire et exploitant</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                Disposez-vous actuellement d’une ou plusieurs centrales ?
              </label>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setHasStation(true)}
                  className={`flex-1 py-2.5 rounded-lg text-sm font-medium border cursor-pointer ${
                    hasStation
                      ? 'bg-[#050505] text-white border-[#050505]'
                      : 'bg-white text-neutral-700 border-neutral-300'
                  }`}
                >
                  Oui
                </button>
                <button
                  type="button"
                  onClick={() => setHasStation(false)}
                  className={`flex-1 py-2.5 rounded-lg text-sm font-medium border cursor-pointer ${
                    !hasStation
                      ? 'bg-[#050505] text-white border-[#050505]'
                      : 'bg-white text-neutral-700 border-neutral-300'
                  }`}
                >
                  Non (projet / en préparation)
                </button>
              </div>
            </div>

            {hasStation && (
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                  Combien de centrales exploitez-vous ?
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={stationCountDeclared}
                  onChange={(e) => setStationCountDeclared(Math.max(1, Number(e.target.value)))}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-300 text-sm font-mono tabular-nums"
                />
              </div>
            )}

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                Numéro de téléphone professionnel (si différent du WhatsApp)
              </label>
              <input
                type="tel"
                value={proPhone}
                onChange={(e) => setProPhone(e.target.value)}
                placeholder="Facultatif"
                className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-300 text-sm"
              />
            </div>
          </div>
        </section>

        {/* Section 3: Mandatory ANAPCIWI question */}
        <section className="p-6 rounded-xl border border-neutral-200 bg-white space-y-5">
          <div>
            <h2 className="font-display font-bold text-lg text-[#050505]">
              3. Adhésion à l’association nationale ANAPCIWI *
            </h2>
            <p className="text-sm text-[#777777] mt-1">
              Êtes-vous actuellement membre de l’ANAPCIWI ? (Cette information reste confidentielle et sert uniquement à l’accompagnement et aux statistiques globales.)
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {[
              { id: 'oui', label: 'Oui, je suis membre' },
              { id: 'non', label: 'Non, je ne suis pas encore membre' },
              { id: 'en_cours', label: 'Mon adhésion est en cours' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setAnapciwiChoice(opt.id as 'oui' | 'non' | 'en_cours')}
                className={`p-3.5 rounded-lg border text-left text-sm font-medium transition-colors cursor-pointer min-h-[48px] ${
                  anapciwiChoice === opt.id
                    ? 'bg-[#050505] text-white border-[#050505]'
                    : 'bg-white text-neutral-800 border-neutral-300 hover:border-[#FF8A00]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {anapciwiChoice === 'oui' && (
            <div className="p-4 rounded-lg bg-neutral-50 border border-neutral-200 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                  Numéro de membre ANAPCIWI (si disponible)
                </label>
                <input
                  type="text"
                  value={anapciwiMemberNumber}
                  onChange={(e) => setAnapciwiMemberNumber(e.target.value)}
                  placeholder="Ex : ANAP-CI-2026-045"
                  className="w-full px-3.5 py-2 rounded-lg border border-neutral-300 bg-white text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                  Preuve d’adhésion (facultative — carte / reçu)
                </label>
                <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-neutral-300 bg-white text-xs font-medium hover:border-[#FF8A00] cursor-pointer">
                  <Upload className="w-4 h-4 text-[#FF8A00]" />
                  {anapciwiProofUrl ? 'Document chargé (remplacer)' : 'Joindre un justificatif'}
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    onChange={(e) => handleFileUpload(e, 'proof')}
                    className="hidden"
                  />
                </label>
              </div>
              <p className="md:col-span-2 text-xs text-[#777777]">
                Votre statut sera enregistré comme membre déclaré puis confirmé par validation administrative.
              </p>
            </div>
          )}

          {anapciwiChoice === 'non' && (
            <div className="p-5 rounded-xl bg-neutral-50 border border-neutral-200 space-y-3">
              <div className="flex items-start gap-3">
                <Info className="w-5 h-5 text-[#FF8A00] shrink-0 mt-0.5" />
                <div className="space-y-1.5 text-sm text-neutral-700">
                  <div className="font-semibold text-[#050505]">
                    Pourquoi rejoindre l’association nationale ANAPCIWI ?
                  </div>
                  <p className="text-xs leading-relaxed">
                    L’ANAPCIWI fédère et défend les droits des professionnels du Wi-Fi de proximité partout en Côte d’Ivoire : accompagnement réglementaire auprès des autorités, formations techniques, médiation sectorielle et représentation officielle. Votre statut reste strictement confidentiel.
                  </p>
                </div>
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => setShowAnapciwiModal(true)}
                  className="px-4 py-2 rounded-lg bg-[#FF8A00] text-[#050505] text-xs font-semibold hover:bg-[#ff9c26] transition-colors cursor-pointer"
                >
                  M’informer sur l’adhésion
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Section 4: Privacy & Consent */}
        <section className="p-6 rounded-xl border border-neutral-200 bg-white space-y-4">
          <h2 className="font-display font-bold text-lg text-[#050505]">
            4. Consentement et protection des données personnelles
          </h2>

          <label className="flex items-start gap-3 text-sm text-neutral-700 cursor-pointer">
            <input
              type="checkbox"
              required
              checked={consentDataCollection}
              onChange={(e) => setConsentDataCollection(e.target.checked)}
              className="mt-1 accent-[#FF8A00] w-4 h-4 shrink-0"
            />
            <span>
              J’accepte la collecte et le traitement de mes informations professionnelles par l’UAWB conformément à la{' '}
              <button
                type="button"
                onClick={onOpenPrivacy}
                className="underline font-medium text-[#050505] hover:text-[#FF8A00] cursor-pointer"
              >
                politique de confidentialité applicable en Côte d’Ivoire
              </button>
              . Mes coordonnées GPS exactes, numéros de téléphone et documents ne seront jamais exposés publiquement. *
            </span>
          </label>

          <label className="flex items-start gap-3 text-sm text-neutral-700 cursor-pointer">
            <input
              type="checkbox"
              checked={consentShareAnapciwi}
              onChange={(e) => setConsentShareAnapciwi(e.target.checked)}
              className="mt-1 accent-[#FF8A00] w-4 h-4 shrink-0"
            />
            <span>
              J’autorise l’UAWB à inclure mes informations professionnelles autorisées dans les rapports de coordination transmis aux représentants habilités de l’association nationale ANAPCIWI (facultatif, révocable à tout moment).
            </span>
          </label>
        </section>

        <div className="flex justify-end gap-3">
          <button
            type="submit"
            disabled={saving}
            className="px-7 py-3.5 rounded-lg bg-[#FF8A00] text-[#050505] font-semibold text-sm hover:bg-[#ff9c26] disabled:opacity-50 transition-colors cursor-pointer min-h-[48px]"
          >
            {saving
              ? 'Enregistrement en cours...'
              : actorPublic
              ? 'Enregistrer les modifications'
              : 'Valider mon inscription UAWB'}
          </button>
        </div>
      </form>

      {/* Sensitization info modal */}
      {showAnapciwiModal && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white max-w-lg w-full rounded-xl border border-neutral-200 overflow-hidden">
            <div className="bg-[#050505] text-white px-6 py-4 flex items-center justify-between">
              <h3 className="font-display font-bold text-base">
                S’informer sur l’adhésion à l’ANAPCIWI
              </h3>
              <button
                type="button"
                onClick={() => setShowAnapciwiModal(false)}
                className="p-1.5 rounded hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-3 text-sm text-neutral-700 leading-relaxed">
              <p>
                L’adhésion à l’ANAPCIWI est volontaire et progressive. En collaboration avec le bureau local de l’UAWB Bondoukou, vous pouvez obtenir :
              </p>
              <ul className="list-disc pl-5 space-y-1.5 text-xs">
                <li>Les conditions d’adhésion et pièces à fournir pour les exploitants de Wi-Fi de proximité.</li>
                <li>L’accompagnement administratif et réglementaire (ARTCI / cadre légal).</li>
                <li>L’accès aux ateliers techniques, achats groupés et concertations territoriales.</li>
              </ul>
              <p className="text-xs text-[#777777]">
                Une fois votre dossier déposé, vous pourrez passer votre statut à « Mon adhésion est en cours » directement depuis votre espace personnel.
              </p>
            </div>
            <div className="px-6 py-4 border-t border-neutral-200 flex justify-end">
              <button
                type="button"
                onClick={() => setShowAnapciwiModal(false)}
                className="px-5 py-2 rounded-lg bg-[#050505] text-white text-sm font-medium cursor-pointer"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
