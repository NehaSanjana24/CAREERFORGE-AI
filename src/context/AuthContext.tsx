import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { auth, logOutFirebase, signInWithGoogle } from '../lib/firebase';

export interface AuthUser {
  uid: string;
  email: string;
  displayName: string | null;
  photoURL?: string | null;
  authProvider: 'google' | 'email';
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  aiAvailable: boolean | null;
  signInGoogle: () => Promise<void>;
  signInEmail: (email: string, password: string) => Promise<void>;
  registerEmail: (email: string, password: string, displayName: string) => Promise<void>;
  signOut: () => Promise<void>;
  getAuthToken: () => Promise<string>;
  authFetch: (input: string, init?: RequestInit) => Promise<Response>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [emailUser, setEmailUser] = useState<AuthUser | null>(null);
  const [memoryToken, setMemoryToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [aiAvailable, setAiAvailable] = useState<boolean | null>(null);

  useEffect(() => {
    fetch('/api/health')
      .then((res) => res.json())
      .then((data) => {
        if (typeof data?.aiAvailable === 'boolean') {
          setAiAvailable(data.aiAvailable);
        }
      })
      .catch(() => setAiAvailable(null));
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (fbUser) {
        try {
          const token = await fbUser.getIdToken();
          await fetch('/api/auth/sync', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
          });
        } catch (err) {
          console.error('Failed to sync Google account:', err);
        }
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const user: AuthUser | null = firebaseUser
    ? {
        uid: firebaseUser.uid,
        email: firebaseUser.email || '',
        displayName: firebaseUser.displayName,
        photoURL: firebaseUser.photoURL,
        authProvider: 'google',
      }
    : emailUser;

  const signInGoogle = useCallback(async () => {
    const cred = await signInWithGoogle();
    setEmailUser(null);
    setMemoryToken(null);
    const token = await cred.user.getIdToken();
    await fetch('/api/auth/sync', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });
  }, []);

  const signInEmail = useCallback(async (email: string, password: string) => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Failed to sign in.');
    }
    setMemoryToken(data.token);
    setEmailUser({
      uid: data.user.uid,
      email: data.user.email,
      displayName: data.user.displayName,
      authProvider: 'email',
    });
  }, []);

  const registerEmail = useCallback(
    async (email: string, password: string, displayName: string) => {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, displayName }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to register.');
      }
      setMemoryToken(data.token);
      setEmailUser({
        uid: data.user.uid,
        email: data.user.email,
        displayName: data.user.displayName,
        authProvider: 'email',
      });
    },
    [],
  );

  const signOut = useCallback(async () => {
    setEmailUser(null);
    setMemoryToken(null);
    if (auth.currentUser) {
      await logOutFirebase();
    }
  }, []);

  const getAuthToken = useCallback(async (): Promise<string> => {
    if (auth.currentUser) {
      return auth.currentUser.getIdToken();
    }
    if (memoryToken) {
      return memoryToken;
    }
    throw new Error('Authentication required. Please sign in.');
  }, [memoryToken]);

  const authFetch = useCallback(
    async (input: string, init: RequestInit = {}): Promise<Response> => {
      const token = await getAuthToken();
      const headers = new Headers(init.headers);
      headers.set('Authorization', `Bearer ${token}`);
      if (typeof init.body === 'string' && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      return fetch(input, { ...init, headers });
    },
    [getAuthToken],
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        aiAvailable,
        signInGoogle,
        signInEmail,
        registerEmail,
        signOut,
        getAuthToken,
        authFetch,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
