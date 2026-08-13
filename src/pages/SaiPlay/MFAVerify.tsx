import { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Shield, Loader2, AlertCircle, ArrowRight } from 'lucide-react';
import { supabase } from '../../lib/supabase';

export default function MFAVerify() {
  const { tenantSlug } = useParams<{ tenantSlug: string }>();
  const navigate = useNavigate();

  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [loading, setLoading] = useState(true);
  const [factorId, setFactorId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    waitForSessionThenCheck();
  }, []);

  useEffect(() => {
    if (!loading && inputRef.current) {
      inputRef.current.focus();
    }
  }, [loading]);

  const waitForSessionThenCheck = async () => {
    const { data: { session } } = await supabase.auth.getSession();

    if (!session) {
      navigate(`/play/${tenantSlug}/login`, { replace: true });
      return;
    }

    await checkFactors();
  };

  const checkFactors = async () => {
    const { data, error: factorsError } = await supabase.auth.mfa.listFactors();

    if (factorsError) {
      setError(factorsError.message);
      setLoading(false);
      return;
    }

    const verifiedFactors = data.totp.filter(f => f.status === 'verified');

    if (verifiedFactors.length === 0) {
      navigate(`/play/${tenantSlug}/mfa/setup`, { replace: true });
      return;
    }

    setFactorId(verifiedFactors[0].id);
    setLoading(false);
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!factorId || verifying) return;

    const cleanCode = code.replace(/\s/g, '');
    if (cleanCode.length !== 6 || !/^\d{6}$/.test(cleanCode)) {
      setError('Lutfen 6 haneli bir kod girin.');
      return;
    }

    setVerifying(true);
    setError('');

    const { data: challengeData, error: challengeError } = await supabase.auth.mfa.challenge({
      factorId,
    });

    if (challengeError) {
      setError(challengeError.message);
      setVerifying(false);
      return;
    }

    const { error: verifyError } = await supabase.auth.mfa.verify({
      factorId,
      challengeId: challengeData.id,
      code: cleanCode,
    });

    if (verifyError) {
      setError('Kod gecersiz. Lutfen tekrar deneyin.');
      setVerifying(false);
      setCode('');
      inputRef.current?.focus();
      return;
    }

    navigate(`/play/${tenantSlug}/overview`, { replace: true });
  };

  const handleCodeChange = (value: string) => {
    const digits = value.replace(/\D/g, '').slice(0, 6);
    setCode(digits);
    setError('');
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    navigate(`/play/${tenantSlug}/login`, { replace: true });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-8 h-8 text-sky-400 animate-spin mx-auto mb-4" />
          <p className="text-slate-400 text-sm">Dogrulama hazirlaniyor...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center px-4">
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute top-1/3 left-1/3 w-96 h-96 bg-sky-500/5 rounded-full blur-3xl" />
        <div className="absolute bottom-1/3 right-1/3 w-80 h-80 bg-teal-500/5 rounded-full blur-3xl" />
      </div>

      <div className="relative max-w-sm w-full">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-sky-500/10 rounded-2xl border border-sky-500/20 mb-4 animate-pulse">
            <Shield className="w-8 h-8 text-sky-400" />
          </div>
          <h1 className="text-2xl font-bold text-white mb-2">
            Dogrulama Kodu
          </h1>
          <p className="text-slate-400 text-sm">
            Authenticator uygulamanizdan 6 haneli kodu girin
          </p>
        </div>

        <div className="bg-white/[0.03] backdrop-blur-xl border border-white/10 rounded-2xl p-7 shadow-2xl">
          <form onSubmit={handleVerify} className="space-y-5">
            {error && (
              <div className="bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-red-400 mt-0.5 flex-shrink-0" />
                <p className="text-sm text-red-300">{error}</p>
              </div>
            )}

            <div>
              <input
                ref={inputRef}
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={code}
                onChange={e => handleCodeChange(e.target.value)}
                placeholder="000000"
                className="w-full px-4 py-4 bg-white/5 border border-white/10 rounded-xl text-white text-center text-3xl font-mono tracking-[0.6em] placeholder-slate-700 focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500/40 outline-none transition-all"
              />
            </div>

            <button
              type="submit"
              disabled={verifying || code.length !== 6}
              className="w-full py-3 bg-gradient-to-r from-sky-500 to-teal-400 text-white rounded-xl font-semibold text-sm hover:shadow-lg hover:shadow-sky-500/20 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {verifying ? (
                <><Loader2 className="w-4 h-4 animate-spin" />Dogrulaniyor...</>
              ) : (
                <>Dogrula <ArrowRight className="w-4 h-4" /></>
              )}
            </button>
          </form>

          <div className="mt-4 pt-4 border-t border-white/5">
            <button
              type="button"
              onClick={handleSignOut}
              className="w-full text-center text-xs text-slate-500 hover:text-slate-300 transition-colors"
            >
              Farkli bir hesapla giris yap
            </button>
          </div>
        </div>

        <p className="text-center text-slate-600 text-xs mt-6">
          Powered by <span className="text-slate-400 font-medium">SAIPATH</span>
        </p>
      </div>
    </div>
  );
}
