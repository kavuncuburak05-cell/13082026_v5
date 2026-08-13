import { useState, useRef } from 'react';
import { Upload, FileSpreadsheet, CheckCircle, XCircle, Download, X, AlertTriangle, Loader2 } from 'lucide-react';
import * as XLSX from 'xlsx';
import { supabase } from '../lib/supabase';

interface Tenant {
  id: string;
  tenant_code: string;
  tenant_name: string;
}

interface ParsedUser {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  tenantName: string;
  tenantId?: string;
}

interface UploadResult {
  email: string;
  fullName: string;
  password: string;
  tenantName: string;
  success: boolean;
  error?: string;
}

function generatePassword(): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghjkmnpqrstuvwxyz';
  const digits = '23456789';
  const special = '!@#$%&*';

  const pick = (chars: string) => chars[Math.floor(Math.random() * chars.length)];

  let password = pick(upper) + pick(upper) + pick(lower) + pick(lower) +
    pick(lower) + pick(digits) + pick(digits) + pick(special);

  const all = upper + lower + digits + special;
  while (password.length < 12) {
    password += pick(all);
  }

  return password.split('').sort(() => Math.random() - 0.5).join('');
}

function parseExcelData(data: ArrayBuffer): ParsedUser[] {
  const workbook = XLSX.read(data, { type: 'array' });
  const sheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];
  const rows: Record<string, string>[] = XLSX.utils.sheet_to_json(sheet, { defval: '' });

  const users: ParsedUser[] = [];

  for (const row of rows) {
    const keys = Object.keys(row);
    const firstName = (row[keys[0]] || '').toString().trim();
    const lastName = (row[keys[1]] || '').toString().trim();
    const email = (row[keys[2]] || '').toString().trim().toLowerCase();
    const tenantName = (row[keys[3]] || '').toString().trim();

    if (!email || !email.includes('@')) continue;

    users.push({
      firstName,
      lastName,
      email,
      password: generatePassword(),
      tenantName,
    });
  }

  return users;
}

function matchTenants(users: ParsedUser[], tenants: Tenant[]): { matched: ParsedUser[]; unmatched: string[] } {
  const unmatchedNames = new Set<string>();

  const matched = users.map(user => {
    if (!user.tenantName) return user;

    const normalizedInput = user.tenantName.toLowerCase().trim();
    const found = tenants.find(t =>
      t.tenant_name.toLowerCase().trim() === normalizedInput ||
      t.tenant_code.toLowerCase().trim() === normalizedInput
    );

    if (found) {
      return { ...user, tenantId: found.id };
    } else {
      unmatchedNames.add(user.tenantName);
      return user;
    }
  });

  return { matched, unmatched: Array.from(unmatchedNames) };
}

interface BulkUserUploadProps {
  tenants: Tenant[];
  onComplete: () => void;
  onClose: () => void;
}

export default function BulkUserUpload({ tenants, onComplete, onClose }: BulkUserUploadProps) {
  const [step, setStep] = useState<'upload' | 'preview' | 'processing' | 'results'>('upload');
  const [parsedUsers, setParsedUsers] = useState<ParsedUser[]>([]);
  const [results, setResults] = useState<UploadResult[]>([]);
  const [selectedTenant, setSelectedTenant] = useState('');
  const [unmatchedTenants, setUnmatchedTenants] = useState<string[]>([]);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0 });
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const hasTenantColumn = parsedUsers.some(u => u.tenantName);
  const allHaveTenant = parsedUsers.length > 0 && parsedUsers.every(u => u.tenantId);

  const handleFile = async (file: File) => {
    if (!file.name.match(/\.(xlsx|xls)$/i)) {
      alert('Lutfen .xlsx veya .xls dosyasi yukleyin');
      return;
    }

    const data = await file.arrayBuffer();

    try {
      const users = parseExcelData(data);
      if (users.length === 0) {
        alert('Dosyada gecerli kullanici bulunamadi. Ilk 3 kolon: Ad, Soyad, Email olmalidir.');
        return;
      }
      const { matched, unmatched } = matchTenants(users, tenants);
      setParsedUsers(matched);
      setUnmatchedTenants(unmatched);
      setStep('preview');
    } catch {
      alert('Excel dosyasi okunamadi. Lutfen gecerli bir .xlsx dosyasi yukleyin.');
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  };

  const handleStartUpload = async () => {
    if (!allHaveTenant && !selectedTenant) {
      alert('Lutfen bir tenant secin (Excel dosyasinda tenant belirtilmeyen kullanicilar icin)');
      return;
    }

    setProcessing(true);
    setStep('processing');
    setProgress({ current: 0, total: parsedUsers.length });

    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      alert('Oturum bulunamadi');
      return;
    }

    const uploadResults: UploadResult[] = [];

    for (let i = 0; i < parsedUsers.length; i++) {
      const user = parsedUsers[i];
      const fullName = `${user.firstName} ${user.lastName}`.trim();
      const tenantId = user.tenantId || selectedTenant;

      if (!tenantId) {
        uploadResults.push({
          email: user.email,
          fullName,
          password: user.password,
          tenantName: user.tenantName || '-',
          success: false,
          error: 'Tenant bulunamadi',
        });
        setProgress({ current: i + 1, total: parsedUsers.length });
        setResults([...uploadResults]);
        continue;
      }

      try {
        const response = await fetch(
          `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/create-user`,
          {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${session.access_token}`,
              'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              email: user.email,
              password: user.password,
              fullName,
              planType: 'free',
              tenantId,
            }),
          }
        );

        const result = await response.json();

        if (!response.ok) {
          uploadResults.push({
            email: user.email,
            fullName,
            password: user.password,
            tenantName: user.tenantName || tenants.find(t => t.id === tenantId)?.tenant_name || '-',
            success: false,
            error: result.error || `HTTP ${response.status}`,
          });
        } else {
          uploadResults.push({
            email: user.email,
            fullName,
            password: user.password,
            tenantName: user.tenantName || tenants.find(t => t.id === tenantId)?.tenant_name || '-',
            success: true,
          });
        }
      } catch (err) {
        uploadResults.push({
          email: user.email,
          fullName,
          password: user.password,
          tenantName: user.tenantName || '-',
          success: false,
          error: err instanceof Error ? err.message : 'Bilinmeyen hata',
        });
      }

      setProgress({ current: i + 1, total: parsedUsers.length });
      setResults([...uploadResults]);
    }

    setResults(uploadResults);
    setProcessing(false);
    setStep('results');
  };

  const downloadResultsCSV = () => {
    const successResults = results.filter(r => r.success);
    if (successResults.length === 0) return;

    const header = 'Ad Soyad,Email,Sifre,Tenant\n';
    const rows = successResults.map(r => `"${r.fullName}","${r.email}","${r.password}","${r.tenantName}"`).join('\n');
    const csv = '\uFEFF' + header + rows;

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `kullanici_bilgileri_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between p-6 border-b border-slate-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center">
              <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900">Excel ile Toplu Kullanici Ekle</h2>
              <p className="text-sm text-slate-500">Sadece Superadmin erisimi</p>
            </div>
          </div>
          <button
            onClick={() => { if (step === 'results') onComplete(); onClose(); }}
            disabled={processing}
            className="text-slate-400 hover:text-slate-600 p-2 hover:bg-slate-100 rounded-lg transition-colors disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {step === 'upload' && (
            <div className="space-y-6">
              <div
                onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-2xl p-12 text-center cursor-pointer transition-all ${
                  dragOver
                    ? 'border-emerald-500 bg-emerald-50'
                    : 'border-slate-300 hover:border-sky-400 hover:bg-sky-50'
                }`}
              >
                <Upload className={`w-12 h-12 mx-auto mb-4 ${dragOver ? 'text-emerald-500' : 'text-slate-400'}`} />
                <p className="text-lg font-semibold text-slate-700 mb-2">
                  Excel dosyasini surukleyip birakin
                </p>
                <p className="text-sm text-slate-500 mb-4">veya dosya secmek icin tiklayin</p>
                <p className="text-xs text-slate-400">.xlsx veya .xls formati desteklenir</p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                <h4 className="font-semibold text-slate-700 mb-2">Beklenen Excel Formati:</h4>
                <div className="overflow-x-auto">
                  <table className="text-sm w-full">
                    <thead>
                      <tr className="text-left">
                        <th className="px-3 py-2 text-slate-600 font-semibold">A: Resmi Adi</th>
                        <th className="px-3 py-2 text-slate-600 font-semibold">B: Resmi Soyadi</th>
                        <th className="px-3 py-2 text-slate-600 font-semibold">C: Work Email</th>
                        <th className="px-3 py-2 text-slate-600 font-semibold">D: Tenant</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="text-slate-500">
                        <td className="px-3 py-1">Ilayda Su</td>
                        <td className="px-3 py-1">Dindar</td>
                        <td className="px-3 py-1">ilayda.dindar@ornek.com</td>
                        <td className="px-3 py-1">Concentrix</td>
                      </tr>
                      <tr className="text-slate-500">
                        <td className="px-3 py-1">Onur</td>
                        <td className="px-3 py-1">Saydam</td>
                        <td className="px-3 py-1">onur.saydam@ornek.com</td>
                        <td className="px-3 py-1">Concentrix</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <p className="text-xs text-slate-500 mt-2">D kolonu (Tenant) zorunlu degildir. Bos birakilirsa asagida sectiginiz tenant kullanilir.</p>
              </div>
            </div>
          )}

          {step === 'preview' && (
            <div className="space-y-6">
              <div className="flex items-center gap-2 text-emerald-600 bg-emerald-50 border border-emerald-200 rounded-xl p-4">
                <CheckCircle className="w-5 h-5 flex-shrink-0" />
                <span className="font-medium">{parsedUsers.length} kullanici basariyla okundu</span>
              </div>

              {unmatchedTenants.length > 0 && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-start gap-3">
                  <XCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                  <div className="text-sm text-red-800">
                    <p className="font-semibold mb-1">Eslesmeyen Tenant Adlari:</p>
                    <ul className="list-disc list-inside space-y-1 text-red-700">
                      {unmatchedTenants.map((name, i) => (
                        <li key={i}>"{name}" - sistemde bulunamadi</li>
                      ))}
                    </ul>
                    <p className="mt-2 text-red-600">Bu kullanicilar icin asagidan varsayilan tenant secin.</p>
                  </div>
                </div>
              )}

              {!allHaveTenant && (
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">
                    Varsayilan Tenant {hasTenantColumn ? '(Excel\'de eslesmeyenler icin)' : '*'}
                  </label>
                  <select
                    value={selectedTenant}
                    onChange={(e) => setSelectedTenant(e.target.value)}
                    required={!allHaveTenant}
                    className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                  >
                    <option value="">Tenant secin...</option>
                    {tenants.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.tenant_name} ({t.tenant_code})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {allHaveTenant && (
                <div className="flex items-center gap-2 text-sky-600 bg-sky-50 border border-sky-200 rounded-xl p-4">
                  <CheckCircle className="w-5 h-5 flex-shrink-0" />
                  <span className="font-medium">Tum kullanicilar Excel'deki tenant bilgisiyle eslestirildi</span>
                </div>
              )}

              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="max-h-64 overflow-y-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-sm">
                    <thead className="bg-slate-50 sticky top-0">
                      <tr>
                        <th className="px-4 py-3 text-left font-semibold text-slate-700">#</th>
                        <th className="px-4 py-3 text-left font-semibold text-slate-700">Ad Soyad</th>
                        <th className="px-4 py-3 text-left font-semibold text-slate-700">Email</th>
                        <th className="px-4 py-3 text-left font-semibold text-slate-700">Tenant</th>
                        <th className="px-4 py-3 text-left font-semibold text-slate-700">Sifre</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {parsedUsers.map((user, idx) => (
                        <tr key={idx} className={`hover:bg-slate-50 ${!user.tenantId && user.tenantName ? 'bg-red-50/50' : ''}`}>
                          <td className="px-4 py-2 text-slate-500">{idx + 1}</td>
                          <td className="px-4 py-2 font-medium text-slate-900">{user.firstName} {user.lastName}</td>
                          <td className="px-4 py-2 text-slate-600">{user.email}</td>
                          <td className="px-4 py-2">
                            {user.tenantId ? (
                              <span className="text-emerald-700 font-medium">{user.tenantName}</span>
                            ) : user.tenantName ? (
                              <span className="text-red-600 font-medium">{user.tenantName}</span>
                            ) : (
                              <span className="text-slate-400 italic">Varsayilan</span>
                            )}
                          </td>
                          <td className="px-4 py-2 font-mono text-xs text-slate-500">{user.password}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                <div className="text-sm text-amber-800">
                  <p className="font-semibold mb-1">Onemli:</p>
                  <ul className="list-disc list-inside space-y-1 text-amber-700">
                    <li>Her kullaniciya otomatik guclu sifre atanacaktir</li>
                    <li>Islem sonunda sifreleri CSV olarak indirebilirsiniz</li>
                    <li>Tum kullanicilar "free" plan ile olusturulur</li>
                    <li>Excel'deki Tenant kolonu, sistemdeki tenant adi veya koduyla eslestirilir</li>
                  </ul>
                </div>
              </div>
            </div>
          )}

          {step === 'processing' && (
            <div className="text-center py-12 space-y-6">
              <Loader2 className="w-16 h-16 text-sky-600 mx-auto animate-spin" />
              <div>
                <p className="text-lg font-semibold text-slate-900 mb-2">Kullanicilar olusturuluyor...</p>
                <p className="text-slate-500">
                  {progress.current} / {progress.total} tamamlandi
                </p>
              </div>
              <div className="max-w-md mx-auto">
                <div className="w-full bg-slate-200 rounded-full h-3">
                  <div
                    className="bg-gradient-to-r from-sky-500 to-emerald-500 h-3 rounded-full transition-all duration-300"
                    style={{ width: `${progress.total > 0 ? (progress.current / progress.total) * 100 : 0}%` }}
                  />
                </div>
              </div>
            </div>
          )}

          {step === 'results' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-center">
                  <CheckCircle className="w-8 h-8 text-emerald-600 mx-auto mb-2" />
                  <p className="text-2xl font-bold text-emerald-700">{results.filter(r => r.success).length}</p>
                  <p className="text-sm text-emerald-600">Basarili</p>
                </div>
                <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-center">
                  <XCircle className="w-8 h-8 text-red-600 mx-auto mb-2" />
                  <p className="text-2xl font-bold text-red-700">{results.filter(r => !r.success).length}</p>
                  <p className="text-sm text-red-600">Basarisiz</p>
                </div>
              </div>

              {results.filter(r => r.success).length > 0 && (
                <button
                  onClick={downloadResultsCSV}
                  className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-emerald-600 to-teal-600 text-white px-5 py-3 rounded-xl hover:from-emerald-700 hover:to-teal-700 transition-all shadow-lg font-semibold"
                >
                  <Download className="w-5 h-5" />
                  Kullanici Bilgilerini CSV Olarak Indir
                </button>
              )}

              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="max-h-64 overflow-y-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-sm">
                    <thead className="bg-slate-50 sticky top-0">
                      <tr>
                        <th className="px-4 py-3 text-left font-semibold text-slate-700">Durum</th>
                        <th className="px-4 py-3 text-left font-semibold text-slate-700">Ad Soyad</th>
                        <th className="px-4 py-3 text-left font-semibold text-slate-700">Email</th>
                        <th className="px-4 py-3 text-left font-semibold text-slate-700">Tenant</th>
                        <th className="px-4 py-3 text-left font-semibold text-slate-700">Detay</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {results.map((r, idx) => (
                        <tr key={idx} className={r.success ? 'bg-emerald-50/50' : 'bg-red-50/50'}>
                          <td className="px-4 py-2">
                            {r.success ? (
                              <CheckCircle className="w-5 h-5 text-emerald-600" />
                            ) : (
                              <XCircle className="w-5 h-5 text-red-600" />
                            )}
                          </td>
                          <td className="px-4 py-2 font-medium text-slate-900">{r.fullName}</td>
                          <td className="px-4 py-2 text-slate-600">{r.email}</td>
                          <td className="px-4 py-2 text-slate-600">{r.tenantName}</td>
                          <td className="px-4 py-2 text-xs text-slate-500">
                            {r.success ? (
                              <span className="font-mono">{r.password}</span>
                            ) : (
                              <span className="text-red-600">{r.error}</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="border-t border-slate-200 p-6 flex justify-end gap-3">
          {step === 'upload' && (
            <button
              onClick={onClose}
              className="px-6 py-2.5 border-2 border-slate-300 text-slate-700 rounded-xl hover:bg-slate-50 transition-colors font-semibold"
            >
              Kapat
            </button>
          )}
          {step === 'preview' && (
            <>
              <button
                onClick={() => { setStep('upload'); setParsedUsers([]); }}
                className="px-6 py-2.5 border-2 border-slate-300 text-slate-700 rounded-xl hover:bg-slate-50 transition-colors font-semibold"
              >
                Geri
              </button>
              <button
                onClick={handleStartUpload}
                disabled={!allHaveTenant && !selectedTenant}
                className="px-6 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-xl hover:from-emerald-700 hover:to-teal-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed font-semibold shadow-lg"
              >
                {parsedUsers.length} Kullaniciyi Olustur
              </button>
            </>
          )}
          {step === 'results' && (
            <>
              {results.filter(r => r.success).length > 0 && (
                <button
                  onClick={downloadResultsCSV}
                  className="flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-xl hover:from-emerald-700 hover:to-teal-700 transition-all font-semibold shadow-lg"
                >
                  <Download className="w-5 h-5" />
                  CSV Indir
                </button>
              )}
              <button
                onClick={() => { onComplete(); onClose(); }}
                className="px-6 py-2.5 bg-gradient-to-r from-sky-600 to-cyan-500 text-white rounded-xl hover:from-sky-700 hover:to-cyan-600 transition-all font-semibold shadow-lg"
              >
                Kapat
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}