import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Shield, Copy, Check, Loader2, AlertCircle, ArrowRight, Key } from 'lucide-react';
import { supabase } from '../../lib/supabase';

interface EnrollmentData {
  id: string;
  totp: {
    qr_code: string;
    secret: string;
    uri: string;
  };
}

export default function MFASetup() {
  const { tenantSlug } = useParams<{ tenantSlug: string }>();
  const navigate = useNavigate();

  const [enrollment, setEnrollment] = useState<EnrollmentData | null>(null);
  const [verifyCode, setVerifyCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showManualKey, setShowManualKey] = useState(false);

  useEffect(() => {
    waitForSessionThenEnroll();
  }, []);

  const waitForSessionThenEnroll = async () => {
    const { data: { session } } = await supabase.auth.getSession();

    if (!session) {
      navigate(`/play/${tenantSlug}/login`, { replace: true });
      return;
    }

    await enrollMFA();
  };

  const enrollMFA = async () => {
    setLoading(true);
    setError('');

    const { data: existingFactors } = await supabase.auth.mfa.listFactors();
    if (existingFactors) {
      const verifiedFactors = existingFactors.totp.filter(f => f.status === 'verified');
      if (verifiedFactors.length > 0) {
        navigate(`/play/${tenantSlug}/mfa/verify`, { replace: true });
        return;
      }

      // Remove ALL existing unverified factors before enrolling a new one
      const unverifiedFactors = existingFactors.totp.filter(f => f.status === 'unverified');
      for (const factor of unverifiedFactors) {
        try {
          await supabase.auth.mfa.unenroll({ factorId: factor.id });
        } catch {
          // If unenroll fails silently, continue - we'll handle the enroll error below
        }
      }
    }

    // First attempt to enroll
    let { data, error: enrollError } = await supabase.auth.mfa.enroll({
      factorType: 'totp',
      friendlyName: 'TOTP Authenticator',
    });

    // If we get "already exists" error, try to clean up and retry
    if (enrollError && enrollError.message.toLowerCase().includes('already exist')) {
      // Re-fetch factors and force unenroll all TOTP factors
      const { data: retryFactors } = await supabase.auth.mfa.listFactors();
      if (retryFactors) {
        for (const factor of retryFactors.totp) {
          if (factor.status === 'unverified') {
            await supabase.auth.mfa.unenroll({ factorId: factor.id });
          }
        }
      }

      // Wait a moment for the backend to process
      await new Promise(resolve => setTimeout(resolve, 500));

      // Retry enrollment with a different friendly name to avoid conflict
      const retryResult = await supabase.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName: `TOTP Authenticator ${Date.now()}`,
      });
      data = retryResult.data;
      enrollError = retryResult.error;
    }

    if (enrollError) {
      setError(enrollError.message);
      setLoading(false);
      return;
    }

    setEnrollment(data as EnrollmentData);
    setLoading(false);
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enrollment || verifying) return;

    const code = verifyCode.replace(/\s/g, '');
    if (code.length !== 6 || !/^\d{6}$/.test(code)) {
      setError('Lutfen 6 haneli bir kod girin.');
      return;
    }

    setVerifying(true);
    setError('');

    const { data: challengeData, error: challengeError } = await supabase.auth.mfa.challenge({
      factorId: enrollment.id,
    });

    if (challengeError) {
      setError(challengeError.message);
      setVerifying(false);
      return;
    }

    const { error: verifyError } = await supabase.auth.mfa.verify({
      factorId: enrollment.id,
      challengeId: challengeData.id,
      code,
    });

    if (verifyError) {
      setError('Kod gecersiz. Lutfen tekrar deneyin.');
      setVerifying(false);
      setVerifyCode('');
      return;
    }

    navigate(`/play/${tenantSlug}/overview`, { replace: true });
  };

  const copySecret = async () => {
    if (!enrollment) return;
    await navigator.clipboard.writeText(enrollment.totp.secret);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCodeChange = (value: string) => {
    const digits = value.replace(/\D/g, '').slice(0, 6);
    setVerifyCode(digits);
    setError('');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-8 h-8 text-sky-400 animate-spin mx-auto mb-4" />
          <p className="text-slate-400 text-sm">MFA ayarlaniyor...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center px-4">
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-sky-500/5 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-teal-500/5 rounded-full blur-3xl" />
      </div>

      <div className="relative max-w-md w-full">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-sky-500/10 rounded-2xl border border-sky-500/20 mb-4">
            <Shield className="w-8 h-8 text-sky-400" />
          </div>
          <h1 className="text-2xl font-bold text-white mb-2">
            Iki Faktorlu Dogrulama
          </h1>
          <p className="text-slate-400 text-sm">
            Hesabinizi korumak icin authenticator uygulamanizi ayarlayin
          </p>
        </div>

        <div className="bg-white/[0.03] backdrop-blur-xl border border-white/10 rounded-2xl p-6 shadow-2xl">
          <div className="space-y-6">
            {/* Step 1: QR Code */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <div className="w-6 h-6 bg-sky-500 rounded-full flex items-center justify-center text-white text-xs font-bold">1</div>
                <p className="text-sm font-medium text-white">QR Kodu Tarayin</p>
              </div>
              <p className="text-xs text-slate-400 mb-4 ml-8">
                Google Authenticator, Microsoft Authenticator veya benzeri bir uygulama ile asagidaki QR kodu tarayin.
              </p>

              {enrollment && (
                <div className="flex justify-center mb-4">
                  <div className="bg-white rounded-xl p-3">
                    <img
                      src={enrollment.totp.qr_code}
                      alt="MFA QR Code"
                      className="w-48 h-48"
                    />
                  </div>
                </div>
              )}

              {/* Manual key toggle */}
              <div className="ml-8">
                <button
                  type="button"
                  onClick={() => setShowManualKey(!showManualKey)}
                  className="text-xs text-sky-400 hover:text-sky-300 transition-colors flex items-center gap-1"
                >
                  <Key className="w-3 h-3" />
                  {showManualKey ? 'Anahtari gizle' : 'QR tarayamiyorum, anahtari goster'}
                </button>

                {showManualKey && enrollment && (
                  <div className="mt-3 bg-slate-800/50 border border-white/5 rounded-xl p-3">
                    <p className="text-xs text-slate-400 mb-2">Manuel anahtar:</p>
                    <div className="flex items-center gap-2">
                      <code className="flex-1 text-xs text-sky-300 font-mono break-all bg-slate-900/50 rounded-lg px-3 py-2">
                        {enrollment.totp.secret}
                      </code>
                      <button
                        type="button"
                        onClick={copySecret}
                        className="flex-shrink-0 p-2 text-slate-400 hover:text-white transition-colors rounded-lg hover:bg-white/5"
                      >
                        {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Step 2: Verify */}
            <div className="border-t border-white/5 pt-6">
              <div className="flex items-center gap-2 mb-3">
                <div className="w-6 h-6 bg-sky-500 rounded-full flex items-center justify-center text-white text-xs font-bold">2</div>
                <p className="text-sm font-medium text-white">Dogrulama Kodunu Girin</p>
              </div>
              <p className="text-xs text-slate-400 mb-4 ml-8">
                Authenticator uygulamanizda gorunen 6 haneli kodu girin.
              </p>

              <form onSubmit={handleVerify} className="ml-8 space-y-4">
                {error && (
                  <div className="bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-red-400 mt-0.5 flex-shrink-0" />
                    <p className="text-xs text-red-300">{error}</p>
                  </div>
                )}

                <div>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    value={verifyCode}
                    onChange={e => handleCodeChange(e.target.value)}
                    placeholder="000000"
                    className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white text-center text-2xl font-mono tracking-[0.5em] placeholder-slate-700 focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500/40 outline-none transition-all"
                  />
                </div>

                <button
                  type="submit"
                  disabled={verifying || verifyCode.length !== 6}
                  className="w-full py-3 bg-gradient-to-r from-sky-500 to-teal-400 text-white rounded-xl font-semibold text-sm hover:shadow-lg hover:shadow-sky-500/20 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {verifying ? (
                    <><Loader2 className="w-4 h-4 animate-spin" />Dogrulaniyor...</>
                  ) : (
                    <>Etkinlestir <ArrowRight className="w-4 h-4" /></>
                  )}
                </button>
              </form>
            </div>
          </div>
        </div>

        <p className="text-center text-slate-600 text-xs mt-6">
          Powered by <span className="text-slate-400 font-medium">SAIPATH</span>
        </p>
        <button
          type="button"
          onClick={async () => {
            await supabase.auth.signOut();
            navigate(`/play/${tenantSlug}/login`, { replace: true });
          }}
          className="block mx-auto mt-3 text-xs text-slate-500 hover:text-slate-300 transition-colors underline"
        >
          Cikis yap ve farkli hesapla giris yap
        </button>
      </div>
    </div>
  );
}
