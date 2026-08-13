import { useState, useEffect } from 'react';
import { MapPin, Phone, Globe, Building2, ExternalLink, Trash2, Search, RefreshCw, ArrowUpDown, ChevronLeft, ChevronRight, Download, Trash, FileText, CheckCircle, XCircle } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';

interface CompanyData {
  business_name?: string;
  name?: string;
  phone?: string;
  address?: string;
  website?: string;
  aranan_firma?: string;
  originalName?: string;
  durum?: string;
  found?: boolean;
  ticaret_sicil_no?: string;
  ticaretSicil?: string;
  unvan?: string;
  adres?: string;
  ilce?: string;
  uyelik_durumu?: string;
  uyelikDurumu?: string;
  [key: string]: any;
}

interface WebhookRecord {
  id: string;
  data: CompanyData;
  source: string;
  created_at: string;
}

type SortField = 'business_name' | 'phone' | 'address' | 'website' | 'created_at' | 'aranan_firma' | 'durum' | 'ticaret_sicil_no' | 'unvan' | 'adres' | 'ilce' | 'uyelik_durumu';
type SortOrder = 'asc' | 'desc';
type TabType = 'companies' | 'ito';

const ITEMS_PER_PAGE = 20;

export function SataMinerCompanies() {
  const { user } = useAuth();
  const [companies, setCompanies] = useState<WebhookRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortField, setSortField] = useState<SortField>('created_at');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');
  const [currentPage, setCurrentPage] = useState(1);
  const [showOnlyWithPhone, setShowOnlyWithPhone] = useState(false);
  const [activeTab, setActiveTab] = useState<TabType>('companies');

  useEffect(() => {
    loadCompanies();
  }, [user]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, showOnlyWithPhone]);

  const loadCompanies = async () => {
    if (!user) return;

    setIsLoading(true);
    try {
      let allCompanies: WebhookRecord[] = [];
      let from = 0;
      const batchSize = 1000;
      let hasMore = true;

      while (hasMore) {
        const { data, error } = await supabase
          .from('webhook_data')
          .select('*')
          .order('created_at', { ascending: false })
          .range(from, from + batchSize - 1);

        if (error) throw error;

        if (data && data.length > 0) {
          allCompanies = [...allCompanies, ...data];
          from += batchSize;

          if (data.length < batchSize) {
            hasMore = false;
          }
        } else {
          hasMore = false;
        }
      }

      setCompanies(allCompanies);
    } catch (error) {
      console.error('Error loading companies:', error);
      alert('Firmalar yüklenirken hata oluştu');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Bu kaydı silmek istediğinizden emin misiniz?')) return;

    try {
      const { error } = await supabase
        .from('webhook_data')
        .delete()
        .eq('id', id);

      if (error) throw error;

      setCompanies(companies.filter(c => c.id !== id));
    } catch (error) {
      console.error('Error deleting company:', error);
      alert('Silme işlemi başarısız oldu');
    }
  };

  const handleDeleteAll = async () => {
    const confirmMessage = `Toplam ${companies.length} firma kaydını silmek istediğinizden emin misiniz? Bu işlem geri alınamaz!`;
    if (!window.confirm(confirmMessage)) return;

    if (!window.confirm('Son onay: Tüm firma verileri kalıcı olarak silinecek. Devam etmek istiyor musunuz?')) return;

    try {
      const { error } = await supabase
        .from('webhook_data')
        .delete()
        .neq('id', '00000000-0000-0000-0000-000000000000');

      if (error) throw error;

      setCompanies([]);
      alert('Tüm firmalar başarıyla silindi');
    } catch (error) {
      console.error('Error deleting all companies:', error);
      alert('Toplu silme işlemi başarısız oldu');
    }
  };

  const handleExportCSV = () => {
    if (filteredAndSortedCompanies.length === 0) {
      alert('İndirilecek veri bulunamadı');
      return;
    }

    let headers: string[];
    let csvData: string[];

    if (activeTab === 'ito') {
      headers = ['Aranan Firma', 'Durum', 'Ticaret Sicil No', 'Ünvan', 'Adres', 'İlçe', 'Üyelik Durumu'];
      csvData = filteredAndSortedCompanies.map(record => {
        const company = record.data;
        const arananFirma = company.aranan_firma || company.originalName || '-';
        const durum = company.durum || (company.found ? 'Bulundu' : 'Bulunamadı') || '-';
        const ticaretSicilNo = company.ticaret_sicil_no || company.ticaretSicil || '-';
        const unvan = company.unvan || '-';
        const adres = company.adres || '-';
        const ilce = company.ilce || '-';
        const uyelikDurumu = company.uyelik_durumu || company.uyelikDurumu || '-';

        return [
          `"${arananFirma.replace(/"/g, '""')}"`,
          `"${durum.replace(/"/g, '""')}"`,
          `"${ticaretSicilNo.replace(/"/g, '""')}"`,
          `"${unvan.replace(/"/g, '""')}"`,
          `"${adres.replace(/"/g, '""')}"`,
          `"${ilce.replace(/"/g, '""')}"`,
          `"${uyelikDurumu.replace(/"/g, '""')}"`
        ].join(',');
      });
    } else {
      headers = ['İşletme Adı', 'Telefon', 'Adres', 'Website', 'Kayıt Tarihi'];
      csvData = filteredAndSortedCompanies.map(record => {
        const company = record.data;
        const businessName = company.business_name || company.name || '-';
        const phone = company.phone || '-';
        const address = company.address || '-';
        const website = company.website || '-';
        const createdAt = new Date(record.created_at).toLocaleDateString('tr-TR', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        });

        return [
          `"${businessName.replace(/"/g, '""')}"`,
          `"${phone.replace(/"/g, '""')}"`,
          `"${address.replace(/"/g, '""')}"`,
          `"${website.replace(/"/g, '""')}"`,
          `"${createdAt}"`
        ].join(',');
      });
    }

    const csv = [
      '\uFEFF',
      headers.join(','),
      ...csvData
    ].join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);

    const fileName = activeTab === 'ito' ? 'ito_verileri' : 'firmalar';
    link.setAttribute('href', url);
    link.setAttribute('download', `${fileName}_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

  const getCompanyValue = (company: CompanyData, field: SortField): string => {
    switch (field) {
      case 'business_name':
        return (company.business_name || company.name || '').toLowerCase();
      case 'phone':
        return company.phone || '';
      case 'address':
        return (company.address || '').toLowerCase();
      case 'website':
        return (company.website || '').toLowerCase();
      case 'aranan_firma':
        return (company.aranan_firma || company.originalName || '').toLowerCase();
      case 'durum':
        return (company.durum || (company.found ? 'Bulundu' : 'Bulunamadı') || '').toLowerCase();
      case 'ticaret_sicil_no':
        return (company.ticaret_sicil_no || company.ticaretSicil || '').toLowerCase();
      case 'unvan':
        return (company.unvan || '').toLowerCase();
      case 'adres':
        return (company.adres || '').toLowerCase();
      case 'ilce':
        return (company.ilce || '').toLowerCase();
      case 'uyelik_durumu':
        return (company.uyelik_durumu || company.uyelikDurumu || '').toLowerCase();
      default:
        return '';
    }
  };

  const isITOData = (record: WebhookRecord): boolean => {
    return record.source === 'ito' ||
           !!(record.data.ticaretSicil || record.data.ticaret_sicil_no || record.data.originalName || record.data.uyelikDurumu || record.data.uyelik_durumu);
  };

  const filteredAndSortedCompanies = companies
    .filter(company => {
      const isITO = isITOData(company);

      if (activeTab === 'companies' && isITO) {
        return false;
      }
      if (activeTab === 'ito' && !isITO) {
        return false;
      }

      if (showOnlyWithPhone && !company.data.phone) {
        return false;
      }

      if (!searchTerm) return true;
      const searchLower = searchTerm.toLowerCase();

      if (activeTab === 'ito') {
        const arananFirma = (company.data.aranan_firma || company.data.originalName || '').toLowerCase();
        const durum = (company.data.durum || (company.data.found ? 'Bulundu' : 'Bulunamadı') || '').toLowerCase();
        const ticaretSicilNo = (company.data.ticaret_sicil_no || company.data.ticaretSicil || '').toLowerCase();
        const unvan = (company.data.unvan || '').toLowerCase();
        const adres = (company.data.adres || '').toLowerCase();
        const ilce = (company.data.ilce || '').toLowerCase();
        const uyelikDurumu = (company.data.uyelik_durumu || company.data.uyelikDurumu || '').toLowerCase();

        return arananFirma.includes(searchLower) ||
               durum.includes(searchLower) ||
               ticaretSicilNo.includes(searchLower) ||
               unvan.includes(searchLower) ||
               adres.includes(searchLower) ||
               ilce.includes(searchLower) ||
               uyelikDurumu.includes(searchLower);
      } else {
        const companyName = (company.data.business_name || company.data.name || '').toLowerCase();
        const phone = (company.data.phone || '').toLowerCase();
        const address = (company.data.address || '').toLowerCase();
        const website = (company.data.website || '').toLowerCase();

        return companyName.includes(searchLower) ||
               phone.includes(searchLower) ||
               address.includes(searchLower) ||
               website.includes(searchLower);
      }
    })
    .sort((a, b) => {
      if (sortField === 'created_at') {
        const dateA = new Date(a.created_at).getTime();
        const dateB = new Date(b.created_at).getTime();
        return sortOrder === 'asc' ? dateA - dateB : dateB - dateA;
      }

      const valueA = getCompanyValue(a.data, sortField);
      const valueB = getCompanyValue(b.data, sortField);

      if (sortOrder === 'asc') {
        return valueA.localeCompare(valueB, 'tr');
      } else {
        return valueB.localeCompare(valueA, 'tr');
      }
    });

  const totalPages = Math.ceil(filteredAndSortedCompanies.length / ITEMS_PER_PAGE);
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const endIndex = startIndex + ITEMS_PER_PAGE;
  const paginatedCompanies = filteredAndSortedCompanies.slice(startIndex, endIndex);

  const goToPage = (page: number) => {
    if (page >= 1 && page <= totalPages) {
      setCurrentPage(page);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const getPageNumbers = () => {
    const pages = [];
    const maxVisiblePages = 5;

    if (totalPages <= maxVisiblePages) {
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i);
      }
    } else {
      if (currentPage <= 3) {
        for (let i = 1; i <= 4; i++) {
          pages.push(i);
        }
        pages.push(-1);
        pages.push(totalPages);
      } else if (currentPage >= totalPages - 2) {
        pages.push(1);
        pages.push(-1);
        for (let i = totalPages - 3; i <= totalPages; i++) {
          pages.push(i);
        }
      } else {
        pages.push(1);
        pages.push(-1);
        for (let i = currentPage - 1; i <= currentPage + 1; i++) {
          pages.push(i);
        }
        pages.push(-1);
        pages.push(totalPages);
      }
    }

    return pages;
  };

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-bold bg-gradient-to-r from-slate-900 to-slate-700 bg-clip-text text-transparent">
            Firmalar
          </h1>
          <p className="text-slate-600 mt-2 text-lg">
            Webhook üzerinden gelen firma bilgileri
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleExportCSV}
            disabled={isLoading || companies.length === 0}
            className="px-6 py-3 bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-white rounded-xl font-semibold shadow-lg hover:shadow-xl transition-all duration-300 flex items-center gap-3 disabled:opacity-50 disabled:cursor-not-allowed"
            title="CSV İndir"
          >
            <Download className="w-5 h-5" />
            CSV İndir
          </button>
          <button
            onClick={handleDeleteAll}
            disabled={isLoading || companies.length === 0}
            className="px-6 py-3 bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 text-white rounded-xl font-semibold shadow-lg hover:shadow-xl transition-all duration-300 flex items-center gap-3 disabled:opacity-50 disabled:cursor-not-allowed"
            title="Tümünü Sil"
          >
            <Trash className="w-5 h-5" />
            Tümünü Sil
          </button>
          <button
            onClick={loadCompanies}
            disabled={isLoading}
            className="px-6 py-3 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white rounded-xl font-semibold shadow-lg hover:shadow-xl transition-all duration-300 flex items-center gap-3 disabled:opacity-50"
            title="Yenile"
          >
            <RefreshCw className={`w-5 h-5 ${isLoading ? 'animate-spin' : ''}`} />
            Yenile
          </button>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <button
          onClick={() => {
            setActiveTab('companies');
            setCurrentPage(1);
          }}
          className={`flex items-center gap-2 px-6 py-3 rounded-xl font-semibold shadow-lg transition-all duration-300 ${
            activeTab === 'companies'
              ? 'bg-gradient-to-r from-blue-600 to-blue-700 text-white'
              : 'bg-white text-slate-700 border-2 border-slate-200 hover:border-blue-500'
          }`}
        >
          <Building2 className="w-5 h-5" />
          Firmalar
        </button>
        <button
          onClick={() => {
            setActiveTab('ito');
            setCurrentPage(1);
          }}
          className={`flex items-center gap-2 px-6 py-3 rounded-xl font-semibold shadow-lg transition-all duration-300 ${
            activeTab === 'ito'
              ? 'bg-gradient-to-r from-blue-600 to-blue-700 text-white'
              : 'bg-white text-slate-700 border-2 border-slate-200 hover:border-blue-500'
          }`}
        >
          <FileText className="w-5 h-5" />
          ITO
        </button>
      </div>

      <div className="bg-white rounded-xl p-6 shadow-lg border border-slate-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-blue-500 rounded-xl">
              <Building2 className="w-6 h-6 text-white" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-700">Toplam Firma</p>
              <p className="text-3xl font-bold text-slate-900">{filteredAndSortedCompanies.length}</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="relative w-96">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Ara..."
                className="w-full pl-10 pr-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
            <button
              onClick={() => setShowOnlyWithPhone(!showOnlyWithPhone)}
              className={`flex items-center gap-3 px-6 py-3 rounded-lg font-semibold transition-all border-2 whitespace-nowrap ${
                showOnlyWithPhone
                  ? 'bg-blue-600 text-white border-blue-600 shadow-lg'
                  : 'bg-white text-slate-700 border-slate-300 hover:border-blue-500 hover:bg-blue-50'
              }`}
              title="Telefon numarası olan firmaları göster"
            >
              <Phone className="w-5 h-5" />
              <span>Telefonlu</span>
            </button>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <RefreshCw className="w-8 h-8 text-blue-600 animate-spin" />
        </div>
      ) : filteredAndSortedCompanies.length === 0 ? (
        <div className="bg-white rounded-xl p-12 text-center shadow-lg border border-slate-200">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-slate-100 mb-4">
            <Building2 className="w-10 h-10 text-slate-400" />
          </div>
          <h3 className="text-xl font-bold text-slate-900 mb-2">Henüz Firma Verisi Yok</h3>
          <p className="text-slate-600 mb-6">
            {searchTerm
              ? 'Arama kriterlerine uygun firma bulunamadı'
              : 'Webhook üzerinden firma verileri geldiğinde burada görünecek'}
          </p>
          <div className="bg-slate-50 rounded-lg p-4 text-left max-w-2xl mx-auto">
            <p className="text-sm text-slate-700 font-medium mb-2">Webhook URL:</p>
            <code className="block bg-white px-4 py-2 rounded border border-slate-200 text-sm overflow-x-auto">
              POST {import.meta.env.VITE_SUPABASE_URL}/functions/v1/webhook-receiver
            </code>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-lg border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50 border-b border-slate-200">
                {activeTab === 'companies' ? (
                  <tr>
                    <th className="px-6 py-4 text-left">
                      <button
                        onClick={() => handleSort('business_name')}
                        className="flex items-center gap-2 font-semibold text-slate-700 hover:text-blue-600 transition-colors"
                      >
                        İŞLETME ADI
                        <ArrowUpDown className="w-4 h-4" />
                      </button>
                    </th>
                    <th className="px-6 py-4 text-left">
                      <button
                        onClick={() => handleSort('phone')}
                        className="flex items-center gap-2 font-semibold text-slate-700 hover:text-blue-600 transition-colors"
                      >
                        TELEFON
                        <ArrowUpDown className="w-4 h-4" />
                      </button>
                    </th>
                    <th className="px-6 py-4 text-left">
                      <button
                        onClick={() => handleSort('address')}
                        className="flex items-center gap-2 font-semibold text-slate-700 hover:text-blue-600 transition-colors"
                      >
                        ADRES
                        <ArrowUpDown className="w-4 h-4" />
                      </button>
                    </th>
                    <th className="px-6 py-4 text-left">
                      <button
                        onClick={() => handleSort('website')}
                        className="flex items-center gap-2 font-semibold text-slate-700 hover:text-blue-600 transition-colors"
                      >
                        WEBSITE
                        <ArrowUpDown className="w-4 h-4" />
                      </button>
                    </th>
                    <th className="px-6 py-4 text-left">
                      <button
                        onClick={() => handleSort('created_at')}
                        className="flex items-center gap-2 font-semibold text-slate-700 hover:text-blue-600 transition-colors"
                      >
                        KAYIT TARİHİ
                        <ArrowUpDown className="w-4 h-4" />
                      </button>
                    </th>
                    <th className="px-6 py-4 text-center">
                      <span className="font-semibold text-slate-700">İŞLEMLER</span>
                    </th>
                  </tr>
                ) : (
                  <tr>
                    <th className="px-6 py-4 text-left">
                      <button
                        onClick={() => handleSort('aranan_firma')}
                        className="flex items-center gap-2 font-semibold text-slate-700 hover:text-blue-600 transition-colors"
                      >
                        ARANAN FİRMA
                        <ArrowUpDown className="w-4 h-4" />
                      </button>
                    </th>
                    <th className="px-6 py-4 text-left">
                      <button
                        onClick={() => handleSort('durum')}
                        className="flex items-center gap-2 font-semibold text-slate-700 hover:text-blue-600 transition-colors"
                      >
                        DURUM
                        <ArrowUpDown className="w-4 h-4" />
                      </button>
                    </th>
                    <th className="px-6 py-4 text-left">
                      <button
                        onClick={() => handleSort('ticaret_sicil_no')}
                        className="flex items-center gap-2 font-semibold text-slate-700 hover:text-blue-600 transition-colors"
                      >
                        TİCARET SİCİL NO
                        <ArrowUpDown className="w-4 h-4" />
                      </button>
                    </th>
                    <th className="px-6 py-4 text-left">
                      <button
                        onClick={() => handleSort('unvan')}
                        className="flex items-center gap-2 font-semibold text-slate-700 hover:text-blue-600 transition-colors"
                      >
                        ÜNVAN
                        <ArrowUpDown className="w-4 h-4" />
                      </button>
                    </th>
                    <th className="px-6 py-4 text-left">
                      <button
                        onClick={() => handleSort('adres')}
                        className="flex items-center gap-2 font-semibold text-slate-700 hover:text-blue-600 transition-colors"
                      >
                        ADRES
                        <ArrowUpDown className="w-4 h-4" />
                      </button>
                    </th>
                    <th className="px-6 py-4 text-left">
                      <button
                        onClick={() => handleSort('ilce')}
                        className="flex items-center gap-2 font-semibold text-slate-700 hover:text-blue-600 transition-colors"
                      >
                        İLÇE
                        <ArrowUpDown className="w-4 h-4" />
                      </button>
                    </th>
                    <th className="px-6 py-4 text-left">
                      <button
                        onClick={() => handleSort('uyelik_durumu')}
                        className="flex items-center gap-2 font-semibold text-slate-700 hover:text-blue-600 transition-colors"
                      >
                        ÜYELİK DURUMU
                        <ArrowUpDown className="w-4 h-4" />
                      </button>
                    </th>
                    <th className="px-6 py-4 text-center">
                      <span className="font-semibold text-slate-700">İŞLEMLER</span>
                    </th>
                  </tr>
                )}
              </thead>
              <tbody className="divide-y divide-slate-200">
                {activeTab === 'companies' ? (
                  paginatedCompanies.map((record) => {
                    const company = record.data;
                    const businessName = company.business_name || company.name || '-';
                    const phone = company.phone || '-';
                    const address = company.address || '-';
                    const website = company.website || '';

                    return (
                      <tr key={record.id} className="hover:bg-slate-50 transition-colors">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="flex-shrink-0 w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                              <Building2 className="w-5 h-5 text-blue-600" />
                            </div>
                            <span className="font-medium text-slate-900">{businessName}</span>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          {phone !== '-' ? (
                            <a
                              href={`tel:${phone}`}
                              className="flex items-center gap-2 text-blue-600 hover:text-blue-700 transition-colors"
                            >
                              <Phone className="w-4 h-4" />
                              <span>{phone}</span>
                            </a>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-start gap-2 max-w-md">
                            <MapPin className="w-4 h-4 text-slate-500 flex-shrink-0 mt-0.5" />
                            <span className="text-slate-700">{address}</span>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          {website ? (
                            <a
                              href={website.startsWith('http') ? website : `https://${website}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-2 text-blue-600 hover:text-blue-700 transition-colors max-w-xs truncate"
                            >
                              <Globe className="w-4 h-4 flex-shrink-0" />
                              <span className="truncate">{website}</span>
                              <ExternalLink className="w-3 h-3 flex-shrink-0" />
                            </a>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <span className="text-slate-700">
                            {new Date(record.created_at).toLocaleDateString('tr-TR', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit'
                            })}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-center">
                          <button
                            onClick={() => handleDelete(record.id)}
                            className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                            title="Sil"
                          >
                            <Trash2 className="w-5 h-5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  paginatedCompanies.map((record) => {
                    const company = record.data;
                    const arananFirma = company.aranan_firma || company.originalName || '-';
                    const durum = company.durum || (company.found ? 'Bulundu' : 'Bulunamadı') || '-';
                    const ticaretSicilNo = company.ticaret_sicil_no || company.ticaretSicil || '-';
                    const unvan = company.unvan || '-';
                    const adres = company.adres || '-';
                    const ilce = company.ilce || '-';
                    const uyelikDurumu = company.uyelik_durumu || company.uyelikDurumu || '-';

                    return (
                      <tr key={record.id} className="hover:bg-slate-50 transition-colors">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="flex-shrink-0 w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                              <Building2 className="w-5 h-5 text-blue-600" />
                            </div>
                            <span className="font-medium text-slate-900">{arananFirma}</span>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          {durum === 'Bulundu' ? (
                            <div className="flex items-center gap-2">
                              <CheckCircle className="w-5 h-5 text-green-600" />
                              <span className="font-semibold text-green-700">{durum}</span>
                            </div>
                          ) : durum === 'Bulunamadı' ? (
                            <div className="flex items-center gap-2">
                              <XCircle className="w-5 h-5 text-red-600" />
                              <span className="font-semibold text-red-700">{durum}</span>
                            </div>
                          ) : (
                            <span className="text-slate-700">{durum}</span>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <span className="text-slate-700 font-mono">{ticaretSicilNo}</span>
                        </td>
                        <td className="px-6 py-4">
                          <span className="text-slate-700">{unvan}</span>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-start gap-2 max-w-md">
                            <MapPin className="w-4 h-4 text-slate-500 flex-shrink-0 mt-0.5" />
                            <span className="text-slate-700 text-sm">{adres}</span>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span className="text-slate-700 text-sm">{ilce}</span>
                        </td>
                        <td className="px-6 py-4">
                          {uyelikDurumu === 'Faal' ? (
                            <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-semibold bg-green-100 text-green-800">
                              {uyelikDurumu}
                            </span>
                          ) : uyelikDurumu === 'Terk' ? (
                            <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-semibold bg-red-100 text-red-800">
                              {uyelikDurumu}
                            </span>
                          ) : (
                            <span className="text-slate-700">{uyelikDurumu}</span>
                          )}
                        </td>
                        <td className="px-6 py-4 text-center">
                          <button
                            onClick={() => handleDelete(record.id)}
                            className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                            title="Sil"
                          >
                            <Trash2 className="w-5 h-5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="px-6 py-4 border-t border-slate-200 bg-slate-50">
              <div className="flex items-center justify-between">
                <div className="text-sm text-slate-600">
                  Toplam <span className="font-semibold text-slate-900">{filteredAndSortedCompanies.length}</span> firmadan{' '}
                  <span className="font-semibold text-slate-900">{startIndex + 1}</span> -{' '}
                  <span className="font-semibold text-slate-900">{Math.min(endIndex, filteredAndSortedCompanies.length)}</span> arası gösteriliyor
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => goToPage(currentPage - 1)}
                    disabled={currentPage === 1}
                    className="px-3 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-white hover:shadow transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:shadow-none"
                    title="Önceki Sayfa"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>

                  <div className="flex items-center gap-1">
                    {getPageNumbers().map((page, index) => {
                      if (page === -1) {
                        return (
                          <span key={`ellipsis-${index}`} className="px-3 py-2 text-slate-500">
                            ...
                          </span>
                        );
                      }

                      return (
                        <button
                          key={page}
                          onClick={() => goToPage(page)}
                          className={`min-w-[40px] px-3 py-2 rounded-lg font-medium transition-all ${
                            currentPage === page
                              ? 'bg-blue-600 text-white shadow-lg'
                              : 'border border-slate-300 text-slate-700 hover:bg-white hover:shadow'
                          }`}
                        >
                          {page}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    onClick={() => goToPage(currentPage + 1)}
                    disabled={currentPage === totalPages}
                    className="px-3 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-white hover:shadow transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:shadow-none"
                    title="Sonraki Sayfa"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
