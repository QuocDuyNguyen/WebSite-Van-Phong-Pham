import React, { createContext, useContext, useEffect, useState } from 'react';
import { useAuth as useClerkAuth, useClerk, useUser } from '@clerk/react';
import { authenticatedFetch, setSessionTokenGetter } from '../services/authenticatedFetch';

export interface AppUser {
  id: number;
  full_name: string;
  email: string;
  role: string;
}

interface AuthContextType {
  user: AppUser | null;
  loading: boolean;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn, getToken } = useClerkAuth();
  const { user: clerkUser } = useUser();
  const { signOut } = useClerk();
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);

  setSessionTokenGetter(getToken);
  useEffect(() => { localStorage.removeItem('token'); }, []);

  useEffect(() => {
    let active = true;
    const syncUser = async () => {
      if (!isLoaded) return;
      if (!isSignedIn || !clerkUser) {
        if (active) { setUser(null); setLoading(false); }
        return;
      }
      setLoading(true);
      try {
        const response = await authenticatedFetch('/api/auth/me');
        if (!response.ok) throw new Error('Could not synchronize account with Stilo.');
        const data = await response.json();
        if (active) setUser(data);
      } catch (error) {
        console.error('Account synchronization failed', error);
        if (active) setUser(null);
      } finally {
        if (active) setLoading(false);
      }
    };
    void syncUser();
    return () => { active = false; };
  }, [isLoaded, isSignedIn, clerkUser?.id]);

  return <AuthContext.Provider value={{ user, loading: !isLoaded || loading, logout: () => { void signOut(); } }}>
    {children}
  </AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
}
