export function normalizePhoneDigits(raw: string): string {
  let cleaned = raw.trim().replace(/[\s\-().]/g, '');
  if (cleaned.startsWith('+')) {
    cleaned = cleaned.slice(1);
  } else if (cleaned.startsWith('00')) {
    cleaned = cleaned.slice(2);
  }
  const digits = cleaned.replace(/\D/g, '');
  if (!digits) return '';
  // Côte d'Ivoire 10-digit or 8-digit national format -> normalize with 225 prefix
  if ((digits.length === 10 && digits.startsWith('0')) || digits.length === 8) {
    return `225${digits}`;
  }
  return digits;
}

export function isValidPhoneInput(raw: string): boolean {
  const digits = normalizePhoneDigits(raw);
  return digits.length >= 8 && digits.length <= 15;
}

export function phoneToAuthEmail(rawPhone: string): string {
  const digits = normalizePhoneDigits(rawPhone);
  if (digits.length < 8) {
    throw new Error('Veuillez saisir un numéro de téléphone valide (au moins 8 chiffres).');
  }
  return `tel.${digits}@phone.uawb.ci`;
}

export function identifierToAuthEmail(identifier: string): string {
  const trimmed = identifier.trim();
  if (trimmed.includes('@')) {
    return trimmed.toLowerCase();
  }
  return phoneToAuthEmail(trimmed);
}

export function isSyntheticPhoneAuthEmail(email?: string | null): boolean {
  return Boolean(email && /^tel\.\d+@phone\.uawb\.ci$/i.test(email.trim()));
}

export function authEmailToPhoneDisplay(email?: string | null): string | null {
  if (!email) return null;
  const match = email.trim().match(/^tel\.(\d+)@phone\.uawb\.ci$/i);
  if (!match) return null;
  return `+${match[1]}`;
}

export function extractAuthErrorCode(err: unknown): string {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    return String((err as { code?: unknown }).code || '');
  }
  const msg = err instanceof Error ? err.message : String(err);
  const match = msg.match(/auth\/[a-z0-9-]+/i);
  return match ? match[0].toLowerCase() : '';
}

export function formatAuthErrorMessage(err: unknown): string {
  const code = extractAuthErrorCode(err);
  const msg = err instanceof Error ? err.message : String(err);

  if (code === 'auth/email-already-in-use' || msg.includes('email-already-in-use')) {
    return 'Ce numéro de téléphone (ou identifiant) est déjà associé à un compte. Utilisez l’onglet « Se connecter ».';
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found' ||
    msg.includes('invalid-credential') ||
    msg.includes('wrong-password') ||
    msg.includes('user-not-found')
  ) {
    return 'Numéro de téléphone (ou identifiant) ou mot de passe incorrect.';
  }
  if (code === 'auth/weak-password' || msg.includes('weak-password')) {
    return 'Le mot de passe doit contenir au moins 6 caractères.';
  }
  if (code === 'auth/invalid-email' || msg.includes('invalid-email')) {
    return 'Le format du numéro de téléphone ou de l’identifiant saisi est invalide.';
  }
  if (code === 'auth/too-many-requests' || msg.includes('too-many-requests')) {
    return 'Trop de tentatives de connexion. Patientez quelques minutes avant de réessayer.';
  }
  if (code === 'auth/operation-not-allowed' || msg.includes('operation-not-allowed')) {
    return 'La méthode « Adresse e-mail / Mot de passe » doit être activée dans Firebase Console (Authentication → Sign-in method) pour enregistrer les comptes par téléphone et mot de passe.';
  }
  if (code === 'auth/unauthorized-domain' || msg.includes('unauthorized-domain')) {
    return `Ce domaine (${typeof window !== 'undefined' ? window.location.hostname : 'GitHub Pages'}) doit être ajouté dans Firebase Console → Authentication → Settings → Authorized domains.`;
  }
  if (code === 'auth/network-request-failed' || msg.includes('network-request-failed')) {
    return 'Connexion réseau impossible vers Firebase Authentication. Vérifiez votre accès internet et réessayez.';
  }
  return msg || 'Erreur d’authentification.';
}
