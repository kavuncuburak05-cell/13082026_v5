import { useState, useEffect, useRef } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import {
  Award, Download, Loader2, Search, Calendar, Star,
  CheckCircle2, Shield, Plus, X,
  AlertTriangle, User, Trash2, Wand2, Upload, Eye, Image as ImageIcon
} from 'lucide-react';
import CertificateGeneratorModal, { type GeneratedCertificate } from '../../components/CertificateGeneratorModal';
import { CERTIFICATE_TEMPLATES, renderCertificate, canvasToBlob, type CertificateData } from '../../utils/certificateTemplates';

interface Certificate {
  id: string;
  user_id: string;
  session_id: string | null;
  assignment_id: string | null;
  certificate_code: string;
  title: string;
  score: number;
  issued_at: string;
  expires_at: string | null;
  certificate_type: string;
  template_id: string | null;
  image_url: string | null;
  recipient_name: string;
  recipient_title: string;
  description: string;
  issuer_name: string;
  issuer_title: string;
}

interface Session {
  id: string;
  user_id: string;
  agent_id: string;
  assignment_id: string;
  status: string;
  completed_at: string | null;
  duration_seconds: number;
  score: number | null;
}

interface Assignment {
  id: string;
  title: string;
  agent_id: string;
}

interface UserProfile {
  id: string;
  email: string;
  full_name: string | null;
}

interface Agent {
  id: string;
  name: string;
  name_tr: string | null;
}

export default function Certificates() {
  const { language } = useLanguage();
  const { user, userProfile, hasPermission } = useAuth();
  const tr = language === 'tr';
  const isAdmin = userProfile?.role === 'admin' || userProfile?.role === 'superadmin';
  const canCreate = hasPermission('roleplay.certificates.create');
  const downloadCanvasRef = useRef<HTMLCanvasElement>(null);

  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showIssueModal, setShowIssueModal] = useState(false);
  const [selectedSession, setSelectedSession] = useState<string>('');
  const [issuing, setIssuing] = useState(false);
  const [showVerifyModal, setShowVerifyModal] = useState(false);
  const [verifyCode, setVerifyCode] = useState('');
  const [verifyResult, setVerifyResult] = useState<Certificate | null>(null);
  const [verifyError, setVerifyError] = useState('');
  const [showGeneratorModal, setShowGeneratorModal] = useState(false);
  const [previewCert, setPreviewCert] = useState<Certificate | null>(null);
  const [filterType, setFilterType] = useState<'all' | 'session' | 'custom' | 'uploaded' | 'quiz'>('all');

  useEffect(() => {
    if (userProfile?.tenant_id) fetchData();
  }, [userProfile?.tenant_id]);

  const fetchData = async () => {
    if (!userProfile?.tenant_id) return;
    try {
      setLoading(true);
      const [certsRes, sessionsRes, assignmentsRes, usersRes, agentsRes] = await Promise.all([
        supabase
          .from('roleplay_certificates')
          .select('*')
          .eq('tenant_id', userProfile.tenant_id)
          .order('issued_at', { ascending: false }),
        supabase
          .from('roleplay_sessions')
          .select('id, user_id, agent_id, assignment_id, status, completed_at, duration_seconds, score')
          .eq('tenant_id', userProfile.tenant_id)
          .eq('status', 'completed'),
        supabase
          .from('roleplay_assignments')
          .select('id, title, agent_id')
          .eq('tenant_id', userProfile.tenant_id),
        supabase
          .from('user_profiles')
          .select('id, email, full_name')
          .eq('tenant_id', userProfile.tenant_id),
        supabase
          .from('ai_agents')
          .select('id, name, name_tr')
          .eq('tenant_id', userProfile.tenant_id),
      ]);
      setCertificates(certsRes.data || []);
      setSessions(sessionsRes.data || []);
      setAssignments(assignmentsRes.data || []);
      setAllUsers(usersRes.data || []);
      setAgents(agentsRes.data || []);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  };

  const getUserName = (userId: string) => {
    const u = allUsers.find(usr => usr.id === userId);
    return u?.full_name || u?.email || '-';
  };

  const getAssignment = (assignmentId: string) => assignments.find(a => a.id === assignmentId);

  const formatDate = (date: string) =>
    new Date(date).toLocaleDateString(tr ? 'tr-TR' : 'en-US', {
      year: 'numeric', month: 'long', day: 'numeric'
    });

  const eligibleSessions = sessions.filter(s => {
    const hasCert = certificates.some(c => c.session_id === s.id);
    return !hasCert && s.score !== null && s.score >= 60;
  });

  const handleIssueCertificate = async () => {
    if (!selectedSession || !userProfile?.tenant_id) return;
    const session = sessions.find(s => s.id === selectedSession);
    if (!session) return;
    const assignment = getAssignment(session.assignment_id);

    try {
      setIssuing(true);
      const { error } = await supabase.from('roleplay_certificates').insert({
        tenant_id: userProfile.tenant_id,
        user_id: session.user_id,
        session_id: session.id,
        assignment_id: session.assignment_id,
        title: assignment?.title || (tr ? 'Simulasyon Sertifikasi' : 'Simulation Certificate'),
        score: session.score || 0,
        certificate_type: 'session',
        recipient_name: getUserName(session.user_id),
      });
      if (error) throw error;
      setShowIssueModal(false);
      setSelectedSession('');
      fetchData();
    } catch {
      // silent
    } finally {
      setIssuing(false);
    }
  };

  const handleGenerateCertificate = async (generated: GeneratedCertificate) => {
    if (!userProfile?.tenant_id || !user?.id) return;

    const fileName = `${userProfile.tenant_id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.png`;
    const { error: uploadError } = await supabase.storage
      .from('certificates')
      .upload(fileName, generated.blob, { contentType: 'image/png' });
    if (uploadError) throw uploadError;

    const { data: urlData } = supabase.storage.from('certificates').getPublicUrl(fileName);
    const imageUrl = urlData.publicUrl;

    const { error } = await supabase.from('roleplay_certificates').insert({
      tenant_id: userProfile.tenant_id,
      user_id: user.id,
      title: generated.data.title,
      score: generated.data.score || 0,
      certificate_type: generated.type === 'uploaded' ? 'uploaded' : 'custom',
      template_id: generated.templateId,
      image_url: imageUrl,
      recipient_name: generated.data.recipientName,
      recipient_title: generated.data.recipientTitle || '',
      description: generated.data.description || '',
      issuer_name: generated.data.issuerName || '',
      issuer_title: generated.data.issuerTitle || '',
    });
    if (error) throw error;
    fetchData();
  };

  const handleVerify = async () => {
    if (!verifyCode.trim()) return;
    setVerifyError('');
    setVerifyResult(null);
    const { data, error } = await supabase
      .from('roleplay_certificates')
      .select('*')
      .eq('certificate_code', verifyCode.trim())
      .maybeSingle();

    if (error || !data) {
      setVerifyError(tr ? 'Sertifika bulunamadi' : 'Certificate not found');
    } else {
      setVerifyResult(data);
    }
  };

  const downloadCertificateVisual = async (cert: Certificate) => {
    if (cert.image_url) {
      const link = document.createElement('a');
      link.href = cert.image_url;
      link.download = `saiplay-certificate-${cert.certificate_code.slice(0, 8)}.png`;
      link.target = '_blank';
      link.click();
      return;
    }

    if (cert.template_id && cert.template_id !== 'uploaded' && downloadCanvasRef.current) {
      const tmpl = CERTIFICATE_TEMPLATES.find(t => t.id === cert.template_id) || CERTIFICATE_TEMPLATES[0];
      const certData: CertificateData = {
        recipientName: cert.recipient_name || getUserName(cert.user_id),
        recipientTitle: cert.recipient_title || '',
        title: cert.title,
        description: cert.description || '',
        issuerName: cert.issuer_name || '',
        issuerTitle: cert.issuer_title || '',
        date: formatDate(cert.issued_at),
        score: cert.score || undefined,
        certificateCode: cert.certificate_code,
      };
      renderCertificate(downloadCanvasRef.current, certData, tmpl);
      const blob = await canvasToBlob(downloadCanvasRef.current);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `saiplay-certificate-${cert.certificate_code.slice(0, 8)}.png`;
      link.click();
      URL.revokeObjectURL(url);
      return;
    }

    const userName = cert.recipient_name || getUserName(cert.user_id);
    const content = `
========================================
       SAIPLAY SIMULATION CERTIFICATE
========================================

${tr ? 'Sertifika Sahibi' : 'Certificate Holder'}: ${userName}
${tr ? 'Baslik' : 'Title'}: ${cert.title}
${tr ? 'Puan' : 'Score'}: ${cert.score}/100
${tr ? 'Verilis Tarihi' : 'Date Issued'}: ${formatDate(cert.issued_at)}
${tr ? 'Sertifika Kodu' : 'Certificate Code'}: ${cert.certificate_code}

========================================
`;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `saiplay-certificate-${cert.certificate_code.slice(0, 8)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDeleteCertificate = async (certId: string) => {
    if (!confirm(tr ? 'Bu sertifikayi kalici olarak silmek istediginize emin misiniz?' : 'Are you sure you want to permanently delete this certificate?')) return;
    await supabase.from('roleplay_certificates').delete().eq('id', certId);
    fetchData();
  };

  const filteredCerts = certificates.filter(c => {
    if (!isAdmin && c.user_id !== user?.id) return false;
    if (filterType !== 'all' && c.certificate_type !== filterType) return false;
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      const userName = (c.recipient_name || getUserName(c.user_id)).toLowerCase();
      const title = c.title.toLowerCase();
      return userName.includes(term) || title.includes(term) || c.certificate_code.includes(term);
    }
    return true;
  });

  const typeCounts = {
    all: certificates.filter(c => isAdmin || c.user_id === user?.id).length,
    session: certificates.filter(c => (isAdmin || c.user_id === user?.id) && c.certificate_type === 'session').length,
    custom: certificates.filter(c => (isAdmin || c.user_id === user?.id) && c.certificate_type === 'custom').length,
    uploaded: certificates.filter(c => (isAdmin || c.user_id === user?.id) && c.certificate_type === 'uploaded').length,
    quiz: certificates.filter(c => (isAdmin || c.user_id === user?.id) && c.certificate_type === 'quiz').length,
  };

  const getCertTypeBadge = (type: string) => {
    switch (type) {
      case 'custom':
        return { label: tr ? 'AI Olusturulmus' : 'AI Generated', color: 'bg-teal-100 text-teal-700' };
      case 'uploaded':
        return { label: tr ? 'Yuklenmis' : 'Uploaded', color: 'bg-amber-100 text-amber-700' };
      case 'quiz':
        return { label: tr ? 'Quiz Sertifikasi' : 'Quiz Certificate', color: 'bg-emerald-100 text-emerald-700' };
      default:
        return { label: tr ? 'Oturum' : 'Session', color: 'bg-sky-100 text-sky-700' };
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24">
        <Loader2 className="w-10 h-10 animate-spin text-sky-500 mb-4" />
        <p className="text-slate-500 text-sm">{tr ? 'Veriler yukleniyor...' : 'Loading...'}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <canvas ref={downloadCanvasRef} className="hidden" />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {tr ? 'Sertifikalar' : 'Certificates'}
          </h1>
          <p className="text-slate-500 mt-1">
            {tr ? 'Gorsel sertifika olusturun, yukleyin veya oturum sertifikalari yonetin' : 'Create visual certificates, upload, or manage session certificates'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowVerifyModal(true)}
            className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors"
          >
            <Shield className="w-4 h-4" />
            {tr ? 'Dogrula' : 'Verify'}
          </button>
          {canCreate && eligibleSessions.length > 0 && (
            <button
              onClick={() => setShowIssueModal(true)}
              className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors"
            >
              <Plus className="w-4 h-4" />
              {tr ? 'Oturum Sertifikasi' : 'Session Cert'}
            </button>
          )}
          {canCreate && (
            <button
              onClick={() => setShowGeneratorModal(true)}
              className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-gradient-to-r from-sky-500 to-cyan-500 rounded-xl hover:from-sky-600 hover:to-cyan-600 transition-all shadow-sm"
            >
              <Wand2 className="w-4 h-4" />
              {tr ? 'Sertifika Olustur' : 'Create Certificate'}
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">{tr ? 'Toplam' : 'Total'}</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{typeCounts.all}</p>
            </div>
            <div className="w-10 h-10 bg-sky-100 rounded-xl flex items-center justify-center">
              <Award className="w-5 h-5 text-sky-600" />
            </div>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">{tr ? 'AI Olusturulmus' : 'AI Generated'}</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{typeCounts.custom}</p>
            </div>
            <div className="w-10 h-10 bg-teal-100 rounded-xl flex items-center justify-center">
              <Wand2 className="w-5 h-5 text-teal-600" />
            </div>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">Quiz</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{typeCounts.quiz}</p>
            </div>
            <div className="w-10 h-10 bg-emerald-100 rounded-xl flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            </div>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">{tr ? 'Ort. Puan' : 'Avg Score'}</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">
                {filteredCerts.length > 0 ? Math.round(filteredCerts.reduce((s, c) => s + c.score, 0) / filteredCerts.length) : '-'}
              </p>
            </div>
            <div className="w-10 h-10 bg-rose-100 rounded-xl flex items-center justify-center">
              <Star className="w-5 h-5 text-rose-600" />
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="p-5 border-b border-slate-100 space-y-3">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder={tr ? 'Sertifika ara...' : 'Search certificates...'}
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none"
              />
            </div>
            <div className="flex items-center gap-1.5 bg-slate-100 rounded-xl p-1">
              {(['all', 'session', 'quiz', 'custom', 'uploaded'] as const).map(type => (
                <button
                  key={type}
                  onClick={() => setFilterType(type)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all ${
                    filterType === type
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  {type === 'all' ? (tr ? 'Tumu' : 'All')
                    : type === 'session' ? (tr ? 'Oturum' : 'Session')
                    : type === 'quiz' ? 'Quiz'
                    : type === 'custom' ? (tr ? 'AI' : 'AI')
                    : (tr ? 'Yuklenen' : 'Uploaded')}
                  <span className="ml-1 text-slate-400">({typeCounts[type]})</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredCerts.length === 0 ? (
          <div className="p-16 text-center">
            <div className="w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Award className="w-8 h-8 text-slate-400" />
            </div>
            <h3 className="text-lg font-bold text-slate-700 mb-1">
              {tr ? 'Henuz sertifika yok' : 'No certificates yet'}
            </h3>
            <p className="text-sm text-slate-400 mb-4">
              {tr ? 'Sertifikalar burada gorunecek' : 'Certificates will appear here'}
            </p>
            {isAdmin && (
              <button
                onClick={() => setShowGeneratorModal(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-gradient-to-r from-sky-500 to-cyan-500 rounded-xl hover:from-sky-600 hover:to-cyan-600 transition-all"
              >
                <Wand2 className="w-4 h-4" />
                {tr ? 'Ilk Sertifikanizi Olusturun' : 'Create Your First Certificate'}
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 p-5">
            {filteredCerts.map(cert => {
              const badge = getCertTypeBadge(cert.certificate_type);
              return (
                <div
                  key={cert.id}
                  className="relative bg-gradient-to-br from-slate-50 to-white border border-slate-200 rounded-2xl overflow-hidden hover:shadow-lg transition-all group"
                >
                  {cert.image_url ? (
                    <div
                      className="h-40 bg-cover bg-center cursor-pointer relative"
                      style={{ backgroundImage: `url(${cert.image_url})` }}
                      onClick={() => setPreviewCert(cert)}
                    >
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-all flex items-center justify-center">
                        <Eye className="w-6 h-6 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                      </div>
                    </div>
                  ) : (
                    <div
                      className="h-40 bg-gradient-to-br from-slate-100 to-slate-50 flex items-center justify-center cursor-pointer relative"
                      onClick={() => setPreviewCert(cert)}
                    >
                      <div className="text-center">
                        <Award className="w-12 h-12 text-slate-300 mx-auto mb-2" />
                        <p className="text-xs text-slate-400">{tr ? 'Onizleme icin tikla' : 'Click to preview'}</p>
                      </div>
                    </div>
                  )}

                  <div className="p-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${badge.color}`}>
                        {badge.label}
                      </span>
                      {cert.score > 0 && (
                        <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                          cert.score >= 90 ? 'bg-amber-100 text-amber-700'
                            : cert.score >= 75 ? 'bg-sky-100 text-sky-700'
                            : 'bg-emerald-100 text-emerald-700'
                        }`}>
                          {cert.score}/100
                        </span>
                      )}
                    </div>

                    <h4 className="text-sm font-bold text-slate-900 truncate mb-1">{cert.title}</h4>
                    <p className="text-xs text-slate-500 flex items-center gap-1 mb-1">
                      <User className="w-3 h-3" />
                      {cert.recipient_name || getUserName(cert.user_id)}
                    </p>
                    <p className="text-xs text-slate-400 flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {formatDate(cert.issued_at)}
                    </p>

                    <div className="flex items-center gap-2 mt-3 pt-3 border-t border-slate-100">
                      <button
                        onClick={() => downloadCertificateVisual(cert)}
                        className="flex-1 flex items-center justify-center gap-1.5 py-2 bg-slate-100 hover:bg-slate-200 rounded-xl text-xs font-medium text-slate-700 transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" />
                        {tr ? 'Indir' : 'Download'}
                      </button>
                      <button
                        onClick={() => setPreviewCert(cert)}
                        className="flex items-center justify-center gap-1.5 py-2 px-3 bg-slate-100 hover:bg-slate-200 rounded-xl text-xs font-medium text-slate-700 transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      {isAdmin && (
                        <button
                          onClick={() => handleDeleteCertificate(cert.id)}
                          className="p-2 hover:bg-red-50 rounded-xl transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-red-400 hover:text-red-600" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {showIssueModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-bold text-slate-900">{tr ? 'Oturum Sertifikasi Ver' : 'Issue Session Certificate'}</h3>
              <button onClick={() => setShowIssueModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium text-slate-700 mb-1.5 block">
                  {tr ? 'Uygun Oturum Sec' : 'Select Eligible Session'}
                </label>
                <select
                  value={selectedSession}
                  onChange={e => setSelectedSession(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none"
                >
                  <option value="">{tr ? 'Oturum secin...' : 'Select session...'}</option>
                  {eligibleSessions.map(s => {
                    const assignment = getAssignment(s.assignment_id);
                    return (
                      <option key={s.id} value={s.id}>
                        {assignment?.title || s.id.slice(0, 8)} - {getUserName(s.user_id)} ({tr ? 'Puan' : 'Score'}: {s.score})
                      </option>
                    );
                  })}
                </select>
              </div>
              <p className="text-xs text-slate-500">
                {tr ? 'Sadece 60 puan ve uzeri oturumlar icin sertifika verilebilir.' : 'Only sessions with a score of 60+ are eligible for certificates.'}
              </p>
              <button
                onClick={handleIssueCertificate}
                disabled={!selectedSession || issuing}
                className="w-full flex items-center justify-center gap-2 py-2.5 bg-gradient-to-r from-sky-500 to-cyan-500 text-white rounded-xl text-sm font-medium disabled:opacity-50 hover:from-sky-600 hover:to-cyan-600 transition-all"
              >
                {issuing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Award className="w-4 h-4" />}
                {tr ? 'Sertifika Olustur' : 'Create Certificate'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showVerifyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-bold text-slate-900">{tr ? 'Sertifika Dogrula' : 'Verify Certificate'}</h3>
              <button onClick={() => { setShowVerifyModal(false); setVerifyResult(null); setVerifyError(''); setVerifyCode(''); }} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium text-slate-700 mb-1.5 block">
                  {tr ? 'Sertifika Kodu' : 'Certificate Code'}
                </label>
                <input
                  type="text"
                  value={verifyCode}
                  onChange={e => setVerifyCode(e.target.value)}
                  placeholder={tr ? 'Sertifika kodunu girin...' : 'Enter certificate code...'}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm font-mono focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none"
                />
              </div>
              <button
                onClick={handleVerify}
                className="w-full flex items-center justify-center gap-2 py-2.5 bg-gradient-to-r from-sky-500 to-cyan-500 text-white rounded-xl text-sm font-medium hover:from-sky-600 hover:to-cyan-600 transition-all"
              >
                <Shield className="w-4 h-4" />
                {tr ? 'Dogrula' : 'Verify'}
              </button>
              {verifyError && (
                <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-xl">
                  <AlertTriangle className="w-4 h-4 text-red-500 flex-shrink-0" />
                  <p className="text-sm text-red-700">{verifyError}</p>
                </div>
              )}
              {verifyResult && (
                <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl space-y-2">
                  <div className="flex items-center gap-2 mb-3">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    <span className="font-bold text-emerald-700">{tr ? 'Sertifika Gecerli!' : 'Certificate Valid!'}</span>
                  </div>
                  <p className="text-sm text-slate-700"><strong>{tr ? 'Baslik' : 'Title'}:</strong> {verifyResult.title}</p>
                  <p className="text-sm text-slate-700"><strong>{tr ? 'Sahibi' : 'Holder'}:</strong> {verifyResult.recipient_name || getUserName(verifyResult.user_id)}</p>
                  <p className="text-sm text-slate-700"><strong>{tr ? 'Puan' : 'Score'}:</strong> {verifyResult.score}/100</p>
                  <p className="text-sm text-slate-700"><strong>{tr ? 'Tarih' : 'Date'}:</strong> {formatDate(verifyResult.issued_at)}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {previewCert && (
        <CertificatePreviewModal
          cert={previewCert}
          onClose={() => setPreviewCert(null)}
          getUserName={getUserName}
          formatDate={formatDate}
          tr={tr}
          onDownload={() => downloadCertificateVisual(previewCert)}
          downloadCanvasRef={downloadCanvasRef}
        />
      )}

      <CertificateGeneratorModal
        isOpen={showGeneratorModal}
        onClose={() => setShowGeneratorModal(false)}
        onGenerate={handleGenerateCertificate}
        language={language as 'tr' | 'en'}
      />
    </div>
  );
}

function CertificatePreviewModal({
  cert,
  onClose,
  getUserName,
  formatDate,
  tr,
  onDownload,
  downloadCanvasRef,
}: {
  cert: Certificate;
  onClose: () => void;
  getUserName: (id: string) => string;
  formatDate: (d: string) => string;
  tr: boolean;
  onDownload: () => void;
  downloadCanvasRef: React.RefObject<HTMLCanvasElement | null>;
}) {
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const hasVisual = !!cert.image_url;
  const hasTemplate = cert.template_id && cert.template_id !== 'uploaded';

  useEffect(() => {
    if (hasTemplate && previewCanvasRef.current) {
      const tmpl = CERTIFICATE_TEMPLATES.find(t => t.id === cert.template_id) || CERTIFICATE_TEMPLATES[0];
      const certData: CertificateData = {
        recipientName: cert.recipient_name || getUserName(cert.user_id),
        recipientTitle: cert.recipient_title || '',
        title: cert.title,
        description: cert.description || '',
        issuerName: cert.issuer_name || '',
        issuerTitle: cert.issuer_title || '',
        date: formatDate(cert.issued_at),
        score: cert.score || undefined,
        certificateCode: cert.certificate_code,
      };
      renderCertificate(previewCanvasRef.current, certData, tmpl);
    }
  }, [cert, hasTemplate]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between p-5 border-b border-slate-100">
          <div>
            <h3 className="text-lg font-bold text-slate-900">{cert.title}</h3>
            <p className="text-sm text-slate-500">
              {cert.recipient_name || getUserName(cert.user_id)} - {formatDate(cert.issued_at)}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onDownload}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 rounded-xl hover:bg-slate-200 transition-colors"
            >
              <Download className="w-4 h-4" />
              {tr ? 'Indir' : 'Download'}
            </button>
            <button onClick={onClose} className="text-slate-400 hover:text-slate-600 p-1">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 bg-slate-50">
          {hasVisual ? (
            <div className="flex items-center justify-center">
              <img
                src={cert.image_url!}
                alt={cert.title}
                className="max-w-full max-h-[60vh] rounded-xl shadow-lg"
              />
            </div>
          ) : hasTemplate ? (
            <div className="flex items-center justify-center">
              <canvas
                ref={previewCanvasRef}
                className="max-w-full h-auto rounded-xl shadow-lg"
                style={{ maxHeight: '60vh' }}
              />
            </div>
          ) : (
            <div className="max-w-lg mx-auto bg-white rounded-2xl border border-slate-200 p-8 shadow-sm text-center">
              <div className="w-20 h-20 bg-gradient-to-br from-sky-100 to-cyan-100 rounded-full flex items-center justify-center mx-auto mb-6">
                <Award className="w-10 h-10 text-sky-600" />
              </div>
              <h4 className="text-xl font-bold text-slate-900 mb-2">{cert.title}</h4>
              <p className="text-slate-500 mb-4">{cert.recipient_name || getUserName(cert.user_id)}</p>
              {cert.score > 0 && (
                <div className="inline-flex items-center gap-1.5 px-4 py-2 bg-sky-50 rounded-full mb-4">
                  <Star className="w-4 h-4 text-sky-600" />
                  <span className="text-sm font-bold text-sky-700">{cert.score}/100</span>
                </div>
              )}
              <div className="text-sm text-slate-400 space-y-1">
                <p>{formatDate(cert.issued_at)}</p>
                <p className="font-mono text-xs">{cert.certificate_code}</p>
              </div>
            </div>
          )}
        </div>

        <div className="p-4 border-t border-slate-100 bg-white">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{tr ? 'Sertifika Kodu' : 'Certificate Code'}: <span className="font-mono">{cert.certificate_code}</span></span>
            <span>{getCertTypeBadgeInline(cert.certificate_type, tr)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function getCertTypeBadgeInline(type: string, tr: boolean) {
  switch (type) {
    case 'custom': return tr ? 'AI Olusturulmus' : 'AI Generated';
    case 'uploaded': return tr ? 'Yuklenmis' : 'Uploaded';
    case 'quiz': return tr ? 'Quiz Sertifikasi' : 'Quiz Certificate';
    default: return tr ? 'Oturum Sertifikasi' : 'Session Certificate';
  }
}
