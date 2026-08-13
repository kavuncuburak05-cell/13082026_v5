import { useState, useEffect } from 'react';
import { Shield, ShieldCheck, ShieldX, Loader2, AlertCircle, Trash2, Plus } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useNavigate, useParams } from 'react-router-dom';

interface MFAFactor {
  id: string;
  friendly_name: string | null;
  status: string;
  created_at: string;
}

export default function PlaySecurity() {
  const { tenantSlug } = useParams<{ tenantSlug: string }>();
  const navigate = useNavigate();

  const [factors, setFactors] = useState<MFAFactor[]>([]);
  const [loading, setLoading] = useState(true);
  const [removing, setRemoving] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    loadFactors();
  }, []);

  const loadFactors = async () => {
    setLoading(true);
    const { data, error: err } = await supabase.auth.mfa.listFactors();

    if (err) {
      setError(err.message);
      setLoading(false);
      return;
    }

    setFactors(data.totp.map(f => ({
      id: f.id,
      friendly_name: f.friendly_name,
      status: f.status,
      created_at: f.created_at,
    })));
    setLoading(false);
  };

  const handleRemoveFactor = async (factorId: string) => {
    if (removing) return;

    setRemoving(factorId);
    setError('');
    setSuccess('');

    const { error: unenrollError } = await supabase.auth.mfa.unenroll({
      factorId,
    });

    if (unenrollError) {
      setError(unenrollError.message);
      setRemoving(null);
      return;
    }

    setSuccess('MFA basariyla kaldirildi. Bir sonraki giriste yeniden kurulum yapmaniz gerekecek.');
    setRemoving(null);
    await loadFactors();
  };

  const handleAddNew = () => {
    navigate(`/play/${tenantSlug}/mfa/setup`);
  };

  const verifiedFactors = factors.filter(f => f.status === 'verified');
  const hasMFA = verifiedFactors.length > 0;

  return (
    <div className="max-w-2xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-3">
          <Shield className="w-7 h-7 text-sky-500" />
          Guvenlik Ayarlari
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Hesabinizin guvenlik ayarlarini yonetin
        </p>
      </div>

      {/* MFA Status Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-100">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {hasMFA ? (
                <div className="w-10 h-10 bg-emerald-50 rounded-xl flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5 text-emerald-600" />
                </div>
              ) : (
                <div className="w-10 h-10 bg-amber-50 rounded-xl flex items-center justify-center">
                  <ShieldX className="w-5 h-5 text-amber-600" />
                </div>
              )}
              <div>
                <h2 className="font-semibold text-slate-900">Iki Faktorlu Dogrulama (2FA)</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {hasMFA
                    ? 'Hesabiniz iki faktorlu dogrulama ile korunuyor'
                    : 'Hesabiniz henuz iki faktorlu dogrulama ile korunmuyor'}
                </p>
              </div>
            </div>
            <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
              hasMFA ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
            }`}>
              {hasMFA ? 'Aktif' : 'Pasif'}
            </span>
          </div>
        </div>

        <div className="p-6">
          {error && (
            <div className="mb-4 bg-red-50 border border-red-200 rounded-xl px-4 py-3 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-500 mt-0.5 flex-shrink-0" />
              <p className="text-sm text-red-700">{error}</p>
            </div>
          )}

          {success && (
            <div className="mb-4 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-500 mt-0.5 flex-shrink-0" />
              <p className="text-sm text-emerald-700">{success}</p>
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-6 h-6 text-sky-500 animate-spin" />
            </div>
          ) : (
            <>
              {verifiedFactors.length > 0 ? (
                <div className="space-y-3 mb-6">
                  {verifiedFactors.map(factor => (
                    <div
                      key={factor.id}
                      className="flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-slate-100"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-sky-100 rounded-lg flex items-center justify-center">
                          <Shield className="w-4 h-4 text-sky-600" />
                        </div>
                        <div>
                          <p className="text-sm font-medium text-slate-800">
                            {factor.friendly_name || 'TOTP Authenticator'}
                          </p>
                          <p className="text-xs text-slate-500">
                            Eklendi: {new Date(factor.created_at).toLocaleDateString('tr-TR')}
                          </p>
                        </div>
                      </div>
                      <button
                        onClick={() => handleRemoveFactor(factor.id)}
                        disabled={!!removing}
                        className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50"
                        title="Kaldir"
                      >
                        {removing === factor.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Trash2 className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 mb-4">
                  <div className="w-14 h-14 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-3">
                    <ShieldX className="w-7 h-7 text-slate-400" />
                  </div>
                  <p className="text-sm text-slate-600 font-medium">MFA henuz ayarlanmamis</p>
                  <p className="text-xs text-slate-400 mt-1">
                    Hesabinizi korumak icin su anda bir authenticator eklemeniz zorunludur.
                  </p>
                </div>
              )}

              <button
                onClick={handleAddNew}
                className="w-full flex items-center justify-center gap-2 py-3 bg-gradient-to-r from-sky-500 to-teal-400 text-white rounded-xl font-semibold text-sm hover:shadow-lg hover:shadow-sky-500/20 transition-all duration-300"
              >
                <Plus className="w-4 h-4" />
                {hasMFA ? 'Yeni Authenticator Ekle' : 'MFA Kur'}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Info Box */}
      <div className="mt-6 bg-sky-50 border border-sky-200 rounded-2xl p-5">
        <h3 className="text-sm font-semibold text-sky-900 mb-2">2FA Hakkinda</h3>
        <ul className="space-y-2 text-xs text-sky-800">
          <li className="flex items-start gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-sky-400 mt-1.5 flex-shrink-0" />
            Iki faktorlu dogrulama, hesabiniza ek bir guvenlik katmani ekler.
          </li>
          <li className="flex items-start gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-sky-400 mt-1.5 flex-shrink-0" />
            Google Authenticator, Microsoft Authenticator gibi uygulamalar kullanilir.
          </li>
          <li className="flex items-start gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-sky-400 mt-1.5 flex-shrink-0" />
            MFA kaldirilirsa, bir sonraki giriste yeniden kurulum yapmaniz zorunludur.
          </li>
        </ul>
      </div>
    </div>
  );
}
