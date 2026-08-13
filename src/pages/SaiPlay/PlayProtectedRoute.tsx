import { Navigate, useParams } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';

type AALCheck = 'loading' | 'aal2' | 'needs_setup' | 'needs_verify';

export default function PlayProtectedRoute({ children }: { children: React.ReactNode }) {
  const { tenantSlug } = useParams<{ tenantSlug: string }>();
  const { user, loading } = useAuth();
  const [mfaStatus, setMfaStatus] = useState<AALCheck>('loading');

  useEffect(() => {
    if (!loading && user) {
      checkMFA();
    }
  }, [loading, user]);

  const checkMFA = async () => {
    const { data: aalData, error: aalError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();

    if (aalError) {
      setMfaStatus('needs_setup');
      return;
    }

    if (aalData.currentLevel === 'aal2') {
      setMfaStatus('aal2');
      return;
    }

    const { data: factorsData } = await supabase.auth.mfa.listFactors();
    const verifiedFactors = factorsData?.totp?.filter(f => f.status === 'verified') ?? [];

    if (verifiedFactors.length > 0) {
      setMfaStatus('needs_verify');
    } else {
      setMfaStatus('needs_setup');
    }
  };

  if (loading || (user && mfaStatus === 'loading')) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-sky-400 animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to={`/play/${tenantSlug}/login`} replace />;
  }

  if (mfaStatus === 'needs_setup') {
    return <Navigate to={`/play/${tenantSlug}/mfa/setup`} replace />;
  }

  if (mfaStatus === 'needs_verify') {
    return <Navigate to={`/play/${tenantSlug}/mfa/verify`} replace />;
  }

  return <>{children}</>;
}
