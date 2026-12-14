import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
  signOut,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  setDoc,
  onSnapshot,
  serverTimestamp,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  testConnection,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import type { CustomerProfile, StaffInvite, UserAccount, UserRole } from '../types/models';

interface AuthContextValue {
  authReady: boolean;
  loading: boolean;
  firebaseUser: FirebaseUser | null;
  userAccount: UserAccount | null;
  customerProfile: CustomerProfile | null;
  role: UserRole | null;
  isEmailVerified: boolean;
  connectionError: string | null;
  authNotice: string | null;
  clearAuthNotice: () => void;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (params: {
    fullName: string;
    phone: string;
    email: string;
    password: string;
  }) => Promise<{ needsVerification: boolean }>;
  sendPasswordReset: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshUserSession: () => Promise<void>;
  signOutUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [userAccount, setUserAccount] = useState<UserAccount | null>(null);
  const [customerProfile, setCustomerProfile] = useState<CustomerProfile | null>(null);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [pendingProfileMeta, setPendingProfileMeta] = useState<{ fullName?: string; phone?: string } | null>(null);

  useEffect(() => {
    testConnection().then((res) => {
      if (!res.ok && res.message) {
        setConnectionError(res.message);
      }
    });
  }, []);

  const ensureUserProvisioned = useCallback(
    async (fbUser: FirebaseUser, extra?: { fullName?: string; phone?: string } | null) => {
      if (!fbUser.emailVerified) {
        return;
      }
      const uid = fbUser.uid;
      const emailLower = (fbUser.email || '').trim().toLowerCase();
      const userRef = doc(db, 'users', uid);

      let existingSnap;
      try {
        existingSnap = await getDoc(userRef);
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `users/${uid}`);
      }

      if (!existingSnap.exists()) {
        let assignedRole: UserRole = 'customer';
        let inviteData: StaffInvite | null = null;

        if (emailLower === 'anamnetworks@gmail.com') {
          assignedRole = 'admin';
        } else if (emailLower) {
          try {
            const inviteSnap = await getDoc(doc(db, 'staffInvites', emailLower));
            if (inviteSnap.exists()) {
              const data = inviteSnap.data() as StaffInvite;
              if (data.isActive) {
                assignedRole = data.role;
                inviteData = data;
              }
            }
          } catch {
            // Non-invited user remains customer
          }
        }

        const displayName =
          extra?.fullName?.trim() ||
          inviteData?.displayName ||
          fbUser.displayName?.trim() ||
          emailLower.split('@')[0] ||
          'Anam User';
        const phone = extra?.phone?.trim() || inviteData?.phone || fbUser.phoneNumber || '';

        const accountPayload: Record<string, unknown> = {
          uid,
          email: emailLower,
          displayName,
          role: assignedRole,
          isActive: true,
          preferredLanguage: 'en',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          createdBy: uid,
          updatedBy: uid,
        };
        if (phone) accountPayload.phone = phone;
        if (inviteData?.specialization) accountPayload.specialization = inviteData.specialization;
        if (inviteData?.assignedZone) accountPayload.assignedZone = inviteData.assignedZone;

        try {
          await setDoc(userRef, accountPayload);
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `users/${uid}`);
        }
      }

      // Ensure customerProfile exists for customer accounts (or fallback profile)
      const profileRef = doc(db, 'customerProfiles', uid);
      try {
        const profileSnap = await getDoc(profileRef);
        if (!profileSnap.exists()) {
          const displayName =
            extra?.fullName?.trim() ||
            fbUser.displayName?.trim() ||
            emailLower.split('@')[0] ||
            'Anam Customer';
          const phone = extra?.phone?.trim() || fbUser.phoneNumber || '9999999999';
          await setDoc(profileRef, {
            userId: uid,
            fullName: displayName,
            email: emailLower,
            phone,
            customerCode: `ANM-${uid.slice(0, 6).toUpperCase()}`,
            accountStatus: 'active',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            createdBy: uid,
            updatedBy: uid,
          });
        }
      } catch {
        // Profile creation might be deferred or handled on profile edit
      }
    },
    []
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (!fbUser) {
        setUserAccount(null);
        setCustomerProfile(null);
        setAuthReady(true);
        setLoading(false);
        return;
      }

      try {
        if (fbUser.emailVerified) {
          await ensureUserProvisioned(fbUser, pendingProfileMeta);
        }
      } catch (err) {
        console.error('Provisioning error:', err);
      } finally {
        setAuthReady(true);
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, [ensureUserProvisioned, pendingProfileMeta]);

  // Subscribe to users/{uid} and customerProfiles/{uid} only when authenticated
  const uid = firebaseUser?.uid;
  useEffect(() => {
    if (!authReady || !uid) return;

    const unsubUser = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          setUserAccount({ id: snap.id, ...(snap.data() as UserAccount) });
        } else {
          setUserAccount(null);
        }
      },
      (err) => {
        if (firebaseUser?.emailVerified) {
          handleFirestoreError(err, OperationType.GET, `users/${uid}`);
        }
      }
    );

    const unsubProfile = onSnapshot(
      doc(db, 'customerProfiles', uid),
      (snap) => {
        if (snap.exists()) {
          setCustomerProfile({ id: snap.id, ...(snap.data() as CustomerProfile) });
        } else {
          setCustomerProfile(null);
        }
      },
      () => {
        // Optional profile read
      }
    );

    return () => {
      unsubUser();
      unsubProfile();
    };
  }, [authReady, uid, firebaseUser?.emailVerified]);

  const signInWithGoogle = async () => {
    setAuthNotice(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (cred.user.emailVerified) {
        await ensureUserProvisioned(cred.user, null);
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/popup-closed-by-user') {
        throw new Error('Sign-in popup was closed before completion.');
      }
      if (code === 'auth/popup-blocked') {
        throw new Error('Sign-in popup was blocked by your browser. Please allow popups for this site and try again.');
      }
      if (code === 'auth/unauthorized-domain') {
        const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
        throw new Error(
          `Domain "${host}" is not yet authorized in Firebase Authentication. Add "${host}" under Firebase Console → Authentication → Settings → Authorized domains.`
        );
      }
      throw err;
    }
  };

  const signInWithEmail = async (email: string, password: string) => {
    setAuthNotice(null);
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      if (cred.user.emailVerified) {
        await ensureUserProvisioned(cred.user, null);
      } else {
        setAuthNotice('Please verify your email address using the link sent to your inbox, then click Refresh Status.');
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/operation-not-allowed') {
        throw new Error(
          'Email/Password sign-in is not yet enabled in Firebase Authentication Console. Use Google Sign-In or enable Email/Password under Firebase Console → Authentication → Sign-in method.'
        );
      }
      throw err;
    }
  };

  const registerWithEmail = async (params: {
    fullName: string;
    phone: string;
    email: string;
    password: string;
  }) => {
    setAuthNotice(null);
    setPendingProfileMeta({ fullName: params.fullName, phone: params.phone });
    try {
      const cred = await createUserWithEmailAndPassword(auth, params.email.trim(), params.password);
      await updateProfile(cred.user, { displayName: params.fullName.trim() });
      await sendEmailVerification(cred.user);
      setAuthNotice(
        `Verification email sent to ${params.email.trim()}. Please verify your email and click "I've Verified — Continue" below.`
      );
      return { needsVerification: !cred.user.emailVerified };
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/operation-not-allowed') {
        throw new Error(
          'Email/Password registration is not yet enabled in Firebase Console (Authentication → Sign-in method → Email/Password). You can sign in immediately using Google Sign-In.'
        );
      }
      throw err;
    }
  };

  const sendPasswordReset = async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const resendVerificationEmail = async () => {
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
    setAuthNotice('A fresh verification email has been sent to your inbox.');
  };

  const refreshUserSession = async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    const reloaded = auth.currentUser;
    setFirebaseUser({ ...reloaded } as FirebaseUser);
    if (reloaded.emailVerified) {
      await ensureUserProvisioned(reloaded, pendingProfileMeta);
      setAuthNotice(null);
    } else {
      setAuthNotice('Email is still not verified. Please click the verification link in your email inbox.');
    }
  };

  const signOutUser = async () => {
    await signOut(auth);
    setUserAccount(null);
    setCustomerProfile(null);
    setAuthNotice(null);
  };

  const effectiveRole: UserRole | null = (() => {
    if (!firebaseUser) return null;
    if (userAccount?.role) return userAccount.role;
    if (
      firebaseUser.email?.toLowerCase() === 'anamnetworks@gmail.com' &&
      firebaseUser.emailVerified
    ) {
      return 'admin';
    }
    return firebaseUser.emailVerified ? 'customer' : null;
  })();

  return (
    <AuthContext.Provider
      value={{
        authReady,
        loading,
        firebaseUser,
        userAccount,
        customerProfile,
        role: effectiveRole,
        isEmailVerified: Boolean(firebaseUser?.emailVerified),
        connectionError,
        authNotice,
        clearAuthNotice: () => setAuthNotice(null),
        signInWithGoogle,
        signInWithEmail,
        registerWithEmail,
        sendPasswordReset,
        resendVerificationEmail,
        refreshUserSession,
        signOutUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
