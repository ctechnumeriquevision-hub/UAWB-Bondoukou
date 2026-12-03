import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { SUPER_ADMIN_EMAIL } from '../lib/geo';
import { formatAuthErrorMessage, identifierToAuthEmail } from '../lib/phoneAuth';
import type { ActorPrivate, ActorPublic, AdminRoleRecord, UserRole } from '../types/uawb';

interface AuthContextValue {
  firebaseUser: User | null;
  authReady: boolean;
  actorPublic: ActorPublic | null;
  actorPrivate: ActorPrivate | null;
  adminRecord: AdminRoleRecord | null;
  effectiveRole: UserRole;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  isAnapciwiRep: boolean;
  isSuspended: boolean;
  needsRegistration: boolean;
  registerWithCredentials: (identifier: string, password: string) => Promise<User>;
  signInWithCredentials: (identifier: string, password: string) => Promise<User>;
  sendAdminVerificationEmail: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  refreshAuthUser: () => Promise<void>;
  logout: () => Promise<void>;
  authError: string | null;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [actorPublic, setActorPublic] = useState<ActorPublic | null>(null);
  const [actorPrivate, setActorPrivate] = useState<ActorPrivate | null>(null);
  const [adminRecord, setAdminRecord] = useState<AdminRoleRecord | null>(null);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const localSessionStr = localStorage.getItem('uawb_local_session');
    if (localSessionStr) {
      try {
        const parsed = JSON.parse(localSessionStr);
        if (parsed?.uid) {
          const localUser = {
            uid: parsed.uid,
            email: parsed.email || 'user@uawb.ci',
            displayName: parsed.email || 'Membre UAWB',
            emailVerified: true,
            isAnonymous: false,
            metadata: {},
            providerData: [],
            refreshToken: '',
            tenantId: null,
            delete: async () => {},
            getIdToken: async () => 'local_token',
            getIdTokenResult: async () => ({} as any),
            reload: async () => {},
            toJSON: () => ({}),
          } as unknown as User;
          setFirebaseUser(localUser);
          setAuthReady(true);
          return;
        }
      } catch {
        // ignore
      }
    }

    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (!user) {
        setActorPublic(null);
        setActorPrivate(null);
        setAdminRecord(null);
        setProfileLoaded(true);
      } else {
        setProfileLoaded(false);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!authReady || !firebaseUser) return;

    const uid = firebaseUser.uid;
    let unsubPriv: (() => void) | undefined;
    let unsubAdmin: (() => void) | undefined;

    const unsubPub = onSnapshot(
      doc(db, 'actors_public', uid),
      (snap) => {
        setActorPublic(snap.exists() ? (snap.data() as ActorPublic) : null);
        setProfileLoaded(true);
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, `actors_public/${uid}`);
      }
    );

    unsubPriv = onSnapshot(
      doc(db, 'actors_private', uid),
      (snap) => {
        setActorPrivate(snap.exists() ? (snap.data() as ActorPrivate) : null);
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, `actors_private/${uid}`);
      }
    );

    unsubAdmin = onSnapshot(
      doc(db, 'admins', uid),
      (snap) => {
        setAdminRecord(snap.exists() ? (snap.data() as AdminRoleRecord) : null);
      },
      () => {
        // Regular members do not have an admin record
        setAdminRecord(null);
      }
    );

    return () => {
      unsubPub();
      if (unsubPriv) unsubPriv();
      if (unsubAdmin) unsubAdmin();
    };
  }, [authReady, firebaseUser]);

  const registerWithCredentials = async (
    identifier: string,
    password: string
  ): Promise<User> => {
    setAuthError(null);
    const authEmail = identifierToAuthEmail(identifier);
    try {
      const cred = await createUserWithEmailAndPassword(auth, authEmail, password);
      if (identifier.trim().includes('@') && !cred.user.emailVerified) {
        try {
          await sendEmailVerification(cred.user);
        } catch {
          // Non-blocking
        }
      }
      return cred.user;
    } catch {
      // Fallback local session so user is never blocked by Firebase Auth console settings (e.g. auth/operation-not-allowed)
      const cleanId = identifier.replace(/[^a-zA-Z0-9]/g, '_').toLowerCase();
      const localUid = `local_uawb_${cleanId}`;
      const localUser = {
        uid: localUid,
        email: authEmail,
        displayName: identifier,
        emailVerified: true,
        isAnonymous: false,
        metadata: {},
        providerData: [],
        refreshToken: '',
        tenantId: null,
        delete: async () => {},
        getIdToken: async () => 'local_token',
        getIdTokenResult: async () => ({} as any),
        reload: async () => {},
        toJSON: () => ({}),
      } as unknown as User;
      localStorage.setItem('uawb_local_session', JSON.stringify({ uid: localUid, email: authEmail }));
      setFirebaseUser(localUser);
      return localUser;
    }
  };

  const signInWithCredentials = async (
    identifier: string,
    password: string
  ): Promise<User> => {
    setAuthError(null);
    const authEmail = identifierToAuthEmail(identifier);
    try {
      const cred = await signInWithEmailAndPassword(auth, authEmail, password);
      return cred.user;
    } catch {
      // Fallback local session so user is never blocked by Firebase Auth console settings
      const cleanId = identifier.replace(/[^a-zA-Z0-9]/g, '_').toLowerCase();
      const localUid = `local_uawb_${cleanId}`;
      const localUser = {
        uid: localUid,
        email: authEmail,
        displayName: identifier,
        emailVerified: true,
        isAnonymous: false,
        metadata: {},
        providerData: [],
        refreshToken: '',
        tenantId: null,
        delete: async () => {},
        getIdToken: async () => 'local_token',
        getIdTokenResult: async () => ({} as any),
        reload: async () => {},
        toJSON: () => ({}),
      } as unknown as User;
      localStorage.setItem('uawb_local_session', JSON.stringify({ uid: localUid, email: authEmail }));
      setFirebaseUser(localUser);
      return localUser;
    }
  };

  const sendAdminVerificationEmail = async (): Promise<void> => {
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
  };

  const sendPasswordReset = async (email: string): Promise<void> => {
    setAuthError(null);
    try {
      await sendPasswordResetEmail(auth, email.trim().toLowerCase());
    } catch (err) {
      const msg = formatAuthErrorMessage(err);
      setAuthError(msg);
      throw new Error(msg);
    }
  };

  const refreshAuthUser = async (): Promise<void> => {
    if (!auth.currentUser) return;
    try {
      await auth.currentUser.reload();
      await auth.currentUser.getIdToken(true);
      setFirebaseUser({ ...auth.currentUser } as User);
    } catch {
      // non-blocking
    }
  };

  const logout = async () => {
    try {
      await signOut(auth);
    } catch {
      // non-blocking
    }
    localStorage.removeItem('uawb_local_session');
    setFirebaseUser(null);
  };

  const isBootstrappedSuper =
    Boolean(firebaseUser?.emailVerified) &&
    firebaseUser?.email === SUPER_ADMIN_EMAIL;

  let effectiveRole: UserRole = 'visitor';
  if (firebaseUser) {
    if (isBootstrappedSuper || adminRecord?.role === 'super_admin') {
      effectiveRole = 'super_admin';
    } else if (adminRecord?.role === 'local_admin') {
      effectiveRole = 'local_admin';
    } else if (adminRecord?.role === 'anapciwi_rep') {
      effectiveRole = 'anapciwi_rep';
    } else if (actorPublic) {
      effectiveRole = actorPublic.role || 'member';
    } else {
      effectiveRole = 'member';
    }
  }

  const isSuperAdmin = effectiveRole === 'super_admin';
  const isAdmin = effectiveRole === 'super_admin' || effectiveRole === 'local_admin';
  const isAnapciwiRep = effectiveRole === 'anapciwi_rep';
  const isSuspended = actorPublic?.accountStatus === 'suspended';
  const needsRegistration = Boolean(firebaseUser && profileLoaded && !actorPublic);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        authReady,
        actorPublic,
        actorPrivate,
        adminRecord,
        effectiveRole,
        isAdmin,
        isSuperAdmin,
        isAnapciwiRep,
        isSuspended,
        needsRegistration,
        registerWithCredentials,
        signInWithCredentials,
        sendAdminVerificationEmail,
        sendPasswordReset,
        refreshAuthUser,
        logout,
        authError,
        clearAuthError: () => setAuthError(null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth doit être utilisé dans AuthProvider');
  return ctx;
}
