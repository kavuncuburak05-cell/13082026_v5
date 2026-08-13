import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { CheckCircle, ExternalLink, TrendingDown, TrendingUp, Minus, Award, Briefcase, ChevronLeft, ChevronRight } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { useAuth } from '../contexts/AuthContext';

interface AnalysisResult {
  id: string;
  user_id: string | null;
  cv_link: string;
  aranan_pozisyon: string;
  etiket: string;
  puan: number;
  aday_yorumu: string;
  turnover_olasiligi: string;
  cagri_merkezi_deneyimi: string;
  kariyer_onerisi?: string;
  statu: string;
  created_at: string;
}

const ITEMS_PER_PAGE = 20;

export default function SuitableCandidates() {
  const [candidates, setCandidates] = useState<AnalysisResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const { language } = useLanguage();
  const { user, userProfile } = useAuth();

  const translations = {
    tr: {
      title: 'Uygun Adaylar',
      subtitle: 'Pozisyona uygun bulunan adayların listesi',
      loading: 'Yükleniyor...',
      noResults: 'Henüz uygun aday yok',
      position: 'Pozisyon',
      score: 'Puan',
      turnover: 'Turnover Riski',
      callCenter: 'Çağrı Merkezi Deneyimi',
      comment: 'Aday Yorumu',
      tag: 'Etiket',
      careerSuggestion: 'Kariyer Önerisi',
      viewCV: 'CV Görüntüle',
      date: 'Tarih',
      low: 'Düşük',
      medium: 'Orta',
      high: 'Yüksek',
      yes: 'Var',
      no: 'Yok',
      page: 'Sayfa',
      of: '/',
      previous: 'Önceki',
      next: 'Sonraki',
      showing: 'Gösteriliyor',
      to: '-',
    },
    en: {
      title: 'Suitable Candidates',
      subtitle: 'List of candidates found suitable for the position',
      loading: 'Loading...',
      noResults: 'No suitable candidates yet',
      position: 'Position',
      score: 'Score',
      turnover: 'Turnover Risk',
      callCenter: 'Call Center Experience',
      comment: 'Candidate Comment',
      tag: 'Tag',
      careerSuggestion: 'Career Suggestion',
      viewCV: 'View CV',
      date: 'Date',
      low: 'Low',
      medium: 'Medium',
      high: 'High',
      yes: 'Yes',
      no: 'No',
      page: 'Page',
      of: 'of',
      previous: 'Previous',
      next: 'Next',
      showing: 'Showing',
      to: 'to',
    },
  };

  const t = translations[language];

  useEffect(() => {
    if (userProfile) {
      fetchSuitableCandidates();
    }
  }, [userProfile, currentPage]);

  const fetchSuitableCandidates = async () => {
    setLoading(true);

    if (!user?.email) {
      console.error('❌ No user email found');
      setLoading(false);
      return;
    }

    let countQuery = supabase
      .from('candidate_analysis_results')
      .select('*', { count: 'exact', head: true })
      .eq('statu', 'Uygun');

    let dataQuery = supabase
      .from('candidate_analysis_results')
      .select('*')
      .eq('statu', 'Uygun')
      .order('created_at', { ascending: false });

    // Non-admin users can only see their own records
    if (userProfile?.role !== 'admin' && userProfile?.role !== 'superadmin') {
      countQuery = countQuery.eq('user_email', user.email.toLowerCase());
      dataQuery = dataQuery.eq('user_email', user.email.toLowerCase());
    } else {
      // Admins can see all suitable candidates in their tenant
      countQuery = countQuery.eq('tenant_id', userProfile.tenant_id);
      dataQuery = dataQuery.eq('tenant_id', userProfile.tenant_id);
    }

    const from = currentPage * ITEMS_PER_PAGE;
    const to = from + ITEMS_PER_PAGE - 1;

    dataQuery = dataQuery.range(from, to);

    const [{ count }, { data, error }] = await Promise.all([
      countQuery,
      dataQuery
    ]);

    if (error) {
      console.error('Error fetching suitable candidates:', error);
    } else {
      console.log('✅ Fetched suitable candidates:', data?.length || 0, 'records, Total:', count);
      if (userProfile?.role === 'admin' || userProfile?.role === 'superadmin') {
        console.log('🔑 Admin view - showing all tenant suitable candidates');
      }
      setCandidates(data || []);
      setTotalCount(count || 0);
    }
    setLoading(false);
  };

  const getTurnoverIcon = (turnover: string) => {
    const lowerTurnover = turnover.toLowerCase();
    if (lowerTurnover.includes('düşük') || lowerTurnover.includes('low')) {
      return <TrendingDown className="w-5 h-5 text-green-600" />;
    } else if (lowerTurnover.includes('orta') || lowerTurnover.includes('medium')) {
      return <Minus className="w-5 h-5 text-yellow-600" />;
    } else {
      return <TrendingUp className="w-5 h-5 text-red-600" />;
    }
  };

  const getTurnoverColor = (turnover: string) => {
    const lowerTurnover = turnover.toLowerCase();
    if (lowerTurnover.includes('düşük') || lowerTurnover.includes('low')) {
      return 'bg-green-100 text-green-800';
    } else if (lowerTurnover.includes('orta') || lowerTurnover.includes('medium')) {
      return 'bg-yellow-100 text-yellow-800';
    } else {
      return 'bg-red-100 text-red-800';
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 8) return 'bg-green-500';
    if (score >= 6) return 'bg-blue-500';
    if (score >= 4) return 'bg-yellow-500';
    return 'bg-red-500';
  };

  const totalPages = Math.ceil(totalCount / ITEMS_PER_PAGE);
  const startItem = currentPage * ITEMS_PER_PAGE + 1;
  const endItem = Math.min((currentPage + 1) * ITEMS_PER_PAGE, totalCount);

  const handlePreviousPage = () => {
    if (currentPage > 0) {
      setCurrentPage(currentPage - 1);
    }
  };

  const handleNextPage = () => {
    if (currentPage < totalPages - 1) {
      setCurrentPage(currentPage + 1);
    }
  };

  const handlePageClick = (page: number) => {
    setCurrentPage(page);
  };

  const getPageNumbers = () => {
    const pages = [];
    const maxVisiblePages = 5;

    if (totalPages <= maxVisiblePages) {
      for (let i = 0; i < totalPages; i++) {
        pages.push(i);
      }
    } else {
      if (currentPage <= 2) {
        for (let i = 0; i < 4; i++) {
          pages.push(i);
        }
        pages.push(-1);
        pages.push(totalPages - 1);
      } else if (currentPage >= totalPages - 3) {
        pages.push(0);
        pages.push(-1);
        for (let i = totalPages - 4; i < totalPages; i++) {
          pages.push(i);
        }
      } else {
        pages.push(0);
        pages.push(-1);
        pages.push(currentPage - 1);
        pages.push(currentPage);
        pages.push(currentPage + 1);
        pages.push(-1);
        pages.push(totalPages - 1);
      }
    }

    return pages;
  };

  if (loading) {
    return (
      <section className="bg-gradient-to-br from-slate-50 to-blue-50 py-20 min-h-screen">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-center min-h-[400px]">
            <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
          </div>
        </div>
      </section>
    );
  }

  return (
    <section>
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-12 h-12 bg-gradient-to-br from-green-500 to-green-600 rounded-xl flex items-center justify-center">
              <CheckCircle className="w-7 h-7 text-white" />
            </div>
            <div>
              <h2 className="text-3xl font-bold text-slate-900">{t.title}</h2>
              <p className="text-gray-600">{t.subtitle}</p>
            </div>
          </div>
          <div className="flex items-center gap-4 text-sm text-gray-600">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
              <span>{totalCount} uygun aday</span>
            </div>
            {totalCount > 0 && (
              <span className="text-gray-500">
                ({t.showing} {startItem} {t.to} {endItem})
              </span>
            )}
          </div>
        </div>

        {candidates.length === 0 ? (
          <div className="bg-white rounded-2xl shadow-lg p-12 text-center border border-gray-200">
            <CheckCircle className="w-16 h-16 text-gray-400 mx-auto mb-4" />
            <p className="text-xl text-gray-600">{t.noResults}</p>
          </div>
        ) : (
          <div className="space-y-6">
            {candidates.map((candidate) => (
              <div
                key={candidate.id}
                className="bg-white rounded-2xl shadow-lg p-6 border border-gray-200 hover:shadow-xl transition-all"
              >
                <div className="flex flex-col lg:flex-row gap-6">
                  <div className="flex-1 space-y-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <Briefcase className="w-5 h-5 text-blue-600" />
                          <h3 className="text-xl font-bold text-slate-900">
                            {candidate.aranan_pozisyon}
                          </h3>
                        </div>
                        <div className="flex items-center gap-2 text-sm text-gray-500">
                          <span>{new Date(candidate.created_at).toLocaleDateString('tr-TR')}</span>
                          <span>•</span>
                          <span>{new Date(candidate.created_at).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="flex items-center gap-2">
                          <Award className="w-5 h-5 text-amber-600" />
                          <div className={`px-4 py-2 rounded-xl font-bold text-white ${getScoreColor(candidate.puan)}`}>
                            {candidate.puan}/10
                          </div>
                        </div>
                        <a
                          href={candidate.cv_link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-4 py-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors flex items-center gap-2"
                        >
                          <ExternalLink className="w-4 h-4" />
                          {t.viewCV}
                        </a>
                      </div>
                    </div>

                    <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                      <div className="flex items-start gap-2">
                        <div className="text-blue-600 font-semibold text-sm">{t.tag}:</div>
                        <div className="text-slate-700 text-sm flex-1">{candidate.etiket}</div>
                      </div>
                    </div>

                    <div className="grid md:grid-cols-2 gap-4">
                      <div className="bg-slate-50 rounded-xl p-4">
                        <div className="flex items-center gap-2 mb-2">
                          {getTurnoverIcon(candidate.turnover_olasiligi)}
                          <span className="font-semibold text-slate-700 text-sm">{t.turnover}</span>
                        </div>
                        <span className={`px-3 py-1 rounded-full text-xs font-semibold ${getTurnoverColor(candidate.turnover_olasiligi)}`}>
                          {candidate.turnover_olasiligi}
                        </span>
                      </div>

                      <div className="bg-slate-50 rounded-xl p-4">
                        <div className="font-semibold text-slate-700 text-sm mb-2">{t.callCenter}</div>
                        <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                          candidate.cagri_merkezi_deneyimi
                            ? 'bg-green-100 text-green-800'
                            : 'bg-gray-100 text-gray-800'
                        }`}>
                          {candidate.cagri_merkezi_deneyimi || t.no}
                        </span>
                      </div>
                    </div>

                    <div className="bg-slate-50 rounded-xl p-4">
                      <div className="font-semibold text-slate-700 text-sm mb-2">{t.comment}</div>
                      <p className="text-slate-600 text-sm leading-relaxed">{candidate.aday_yorumu}</p>
                    </div>

                    {candidate.kariyer_onerisi && (
                      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
                        <div className="font-semibold text-amber-800 text-sm mb-2">{t.careerSuggestion}</div>
                        <p className="text-amber-900 text-sm leading-relaxed">{candidate.kariyer_onerisi}</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <div className="mt-8 flex items-center justify-between bg-white rounded-2xl shadow-lg p-6 border border-gray-200">
            <button
              onClick={handlePreviousPage}
              disabled={currentPage === 0}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl font-semibold transition-all ${
                currentPage === 0
                  ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                  : 'bg-blue-600 text-white hover:bg-blue-700'
              }`}
            >
              <ChevronLeft className="w-5 h-5" />
              {t.previous}
            </button>

            <div className="flex items-center gap-2">
              {getPageNumbers().map((page, index) => {
                if (page === -1) {
                  return (
                    <span key={`ellipsis-${index}`} className="px-3 py-2 text-gray-500">
                      ...
                    </span>
                  );
                }

                return (
                  <button
                    key={page}
                    onClick={() => handlePageClick(page)}
                    className={`min-w-[40px] px-3 py-2 rounded-xl font-semibold transition-all ${
                      currentPage === page
                        ? 'bg-blue-600 text-white'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                  >
                    {page + 1}
                  </button>
                );
              })}
            </div>

            <button
              onClick={handleNextPage}
              disabled={currentPage === totalPages - 1}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl font-semibold transition-all ${
                currentPage === totalPages - 1
                  ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                  : 'bg-blue-600 text-white hover:bg-blue-700'
              }`}
            >
              {t.next}
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
