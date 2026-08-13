import { createContext, useContext, useEffect, useState, useRef, useCallback } from 'react';
import { User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';

interface UserProfile {
  id: string;
  email: string;
  full_name: string | null;
  plan_type: 'free' | 'basic' | 'plus';
  billing_period: 'monthly' | 'annual';
  subscription_status: 'active' | 'cancelled' | 'expired';
  cv_analyses_used: number;
  cv_analyses_limit: number;
  role: 'user' | 'admin' | 'superadmin';
  user_count: number;
  tenant_id: string;
  custom_role_id: string | null;
}

interface ResolvedPermissions {
  [key: string]: boolean;
}

interface AuthContextType {
  user: User | null;
  userProfile: UserProfile | null;
  loading: boolean;
  userPermissions: ResolvedPermissions;
  hasPermission: (key: string) => boolean;
  refreshPermissions: () => Promise<void>;
  signUp: (email: string, password: string, fullName: string, planType: string, userCount?: number, tenantCode?: string) => Promise<{ error: Error | null }>;
  signIn: (email: string, password: string, tenantCode: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [userPermissions, setUserPermissions] = useState<ResolvedPermissions>({});
  const suppressAuthRef = useRef(false);

  const fetchUserProfile = async (userId: string) => {
    const { data, error } = await supabase
      .from('user_profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      console.error('Error fetching user profile:', error);
      return null;
    }

    return data;
  };

  const fetchUserPermissions = useCallback(async (profile: UserProfile) => {
    if (!profile) {
      setUserPermissions({});
      return;
    }

    if (profile.role === 'superadmin') {
      setUserPermissions({});
      return;
    }

    const resolved: ResolvedPermissions = {};

    if (profile.custom_role_id) {
      const { data: rolePerms } = await supabase
        .from('role_permissions')
        .select('permission_key, allowed')
        .eq('role_id', profile.custom_role_id);

      if (rolePerms) {
        rolePerms.forEach(rp => {
          resolved[rp.permission_key] = rp.allowed;
        });
      }
    }

    const { data: userPerms } = await supabase
      .from('user_permissions')
      .select('permission_key, allowed')
      .eq('user_id', profile.id);

    if (userPerms) {
      userPerms.forEach(up => {
        resolved[up.permission_key] = up.allowed;
      });
    }

    setUserPermissions(resolved);
  }, []);

  const refreshPermissions = useCallback(async () => {
    if (userProfile) {
      await fetchUserPermissions(userProfile);
    }
  }, [userProfile, fetchUserPermissions]);

  const refreshProfile = async () => {
    if (user) {
      const profile = await fetchUserProfile(user.id);
      setUserProfile(profile);
      if (profile) {
        await fetchUserPermissions(profile);
      }
    }
  };

  const hasPermission = useCallback((key: string): boolean => {
    if (!userProfile) return false;
    if (userProfile.role === 'superadmin') return true;
    if (key in userPermissions) return userPermissions[key];
    if (userProfile.role === 'admin') return true;
    return false;
  }, [userProfile, userPermissions]);

  useEffect(() => {
    const wasEmailVerification = sessionStorage.getItem('email_verified') === 'true';

    if (wasEmailVerification) {
      sessionStorage.removeItem('email_verified');
      suppressAuthRef.current = true;
      supabase.auth.signOut().then(() => {
        suppressAuthRef.current = false;
        setUser(null);
        setUserProfile(null);
        setUserPermissions({});
        setLoading(false);
      });
    } else {
      supabase.auth.getSession().then(({ data: { session } }) => {
        setUser(session?.user ?? null);
        if (session?.user) {
          fetchUserProfile(session.user.id).then(profile => {
            setUserProfile(profile);
            if (profile) fetchUserPermissions(profile);
          });
        }
        setLoading(false);
      });
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (suppressAuthRef.current) {
        return;
      }
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchUserProfile(session.user.id).then(profile => {
          setUserProfile(profile);
          if (profile) fetchUserPermissions(profile);
        });
      } else {
        setUserProfile(null);
        setUserPermissions({});
      }
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) return;

    const channel = supabase
      .channel('user-profile-changes')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'user_profiles',
          filter: `id=eq.${user.id}`,
        },
        (payload) => {
          if (payload.new) {
            const newProfile = payload.new as UserProfile;
            setUserProfile(newProfile);
            fetchUserPermissions(newProfile);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id, fetchUserPermissions]);

  useEffect(() => {
    if (!userProfile?.custom_role_id) return;

    const roleId = userProfile.custom_role_id;
    const channel = supabase
      .channel('role-permissions-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'role_permissions',
          filter: `role_id=eq.${roleId}`,
        },
        () => {
          fetchUserPermissions(userProfile);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userProfile?.custom_role_id, userProfile, fetchUserPermissions]);

  useEffect(() => {
    if (!userProfile?.id) return;

    const channel = supabase
      .channel('user-permissions-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'user_permissions',
          filter: `user_id=eq.${userProfile.id}`,
        },
        () => {
          fetchUserPermissions(userProfile);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userProfile?.id, userProfile, fetchUserPermissions]);

  const signUp = async (email: string, password: string, fullName: string, planType: string, userCount: number = 1, tenantCode: string = 'sainovasyon') => {
    try {
      const { data: tenantRows, error: tenantError } = await supabase
        .rpc('validate_tenant_code', { p_tenant_code: tenantCode });

      if (tenantError) throw new Error('Failed to validate tenant');
      const tenant = tenantRows?.[0] ?? null;
      if (!tenant) throw new Error('Invalid tenant code');
      if (!tenant.is_active) throw new Error('Tenant is not active');

      suppressAuthRef.current = true;

      const { data: authData, error: authError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
            plan_type: planType,
            user_count: userCount,
            tenant_id: tenant.id,
          },
        },
      });

      if (authError) {
        suppressAuthRef.current = false;
        throw authError;
      }

      await supabase.auth.signOut();
      suppressAuthRef.current = false;

      return { error: null };
    } catch (error) {
      suppressAuthRef.current = false;
      return { error: error as Error };
    }
  };

  const signIn = async (email: string, password: string, tenantCode: string) => {
    try {
      const { data: tenantRows, error: tenantError } = await supabase
        .rpc('validate_tenant_code', { p_tenant_code: tenantCode });

      if (tenantError) throw new Error('Failed to validate tenant');
      const tenant = tenantRows?.[0] ?? null;
      if (!tenant) throw new Error('Invalid tenant code');
      if (!tenant.is_active) throw new Error('Tenant is not active');

      const { data: authData, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) throw error;

      const { data: profile, error: profileError } = await supabase
        .from('user_profiles')
        .select('tenant_id')
        .eq('id', authData.user.id)
        .maybeSingle();

      if (profileError) throw new Error('Failed to verify user profile');
      if (!profile || profile.tenant_id !== tenant.id) {
        await supabase.auth.signOut();
        throw new Error('User does not belong to this tenant');
      }

      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setUserProfile(null);
    setUserPermissions({});
  };

  return (
    <AuthContext.Provider value={{ user, userProfile, loading, userPermissions, hasPermission, refreshPermissions, signUp, signIn, signOut, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
