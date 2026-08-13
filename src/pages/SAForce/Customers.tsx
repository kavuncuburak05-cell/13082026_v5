import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Plus, Mail, Phone, Building2, Filter, Download, Upload, Instagram, Linkedin, Twitter, Facebook, ChevronLeft, ChevronRight, CreditCard as Edit2, Check, X, Trash2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { useLanguage } from '../../contexts/LanguageContext';

interface Customer {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  company: string | null;
  title: string | null;
  industry: string | null;
  status: string;
  source: string | null;
  tags: string[] | null;
  last_contact_date: string | null;
  instagram: string | null;
  linkedin: string | null;
  twitter: string | null;
  facebook: string | null;
  created_at: string;
}

export default function SAForceCustomers() {
  const navigate = useNavigate();
  const { user, hasPermission } = useAuth();
  const { t } = useLanguage();
  const canCreate = hasPermission('saforce.customers.create');
  const canEdit = hasPermission('saforce.customers.edit');
  const canDelete = hasPermission('saforce.customers.delete');
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [filteredCustomers, setFilteredCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 20;
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedCustomers, setSelectedCustomers] = useState<Set<string>>(new Set());
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [newCustomer, setNewCustomer] = useState({
    name: '',
    email: '',
    phone: '',
    company: '',
    title: '',
    industry: '',
    status: 'prospect',
    source: 'manual',
    instagram: '',
    linkedin: '',
  });

  useEffect(() => {
    loadCustomers();
  }, [user]);

  useEffect(() => {
    filterCustomers();
    setCurrentPage(1);
  }, [searchQuery, statusFilter, sourceFilter, customers]);

  const loadCustomers = async () => {
    if (!user) return;

    try {
      setLoading(true);

      const { data: profile } = await supabase
        .from('user_profiles')
        .select('tenant_id')
        .eq('id', user.id)
        .single();

      if (!profile) return;

      const { data, error } = await supabase
        .from('saforce_customers')
        .select('*')
        .eq('tenant_id', profile.tenant_id)
        .order('created_at', { ascending: false });

      if (error) throw error;

      setCustomers(data || []);
    } catch (error) {
      console.error('Error loading customers:', error);
    } finally {
      setLoading(false);
    }
  };

  const filterCustomers = () => {
    let filtered = customers;

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (customer) =>
          customer.name.toLowerCase().includes(query) ||
          customer.email?.toLowerCase().includes(query) ||
          customer.company?.toLowerCase().includes(query) ||
          customer.phone?.includes(query)
      );
    }

    if (statusFilter !== 'all') {
      filtered = filtered.filter((customer) => customer.status === statusFilter);
    }

    if (sourceFilter !== 'all') {
      filtered = filtered.filter((customer) => customer.source === sourceFilter);
    }

    setFilteredCustomers(filtered);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
      case 'customer':
        return 'bg-green-100 text-green-800';
      case 'prospect':
        return 'bg-blue-100 text-blue-800';
      case 'inactive':
        return 'bg-gray-100 text-gray-800';
      case 'lost':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const exportToCSV = () => {
    const headers = ['Name', 'Email', 'Phone', 'Company', 'Title', 'Industry', 'Status', 'Source'];
    const csvContent = [
      headers.join(','),
      ...filteredCustomers.map((customer) =>
        [
          customer.name,
          customer.email || '',
          customer.phone || '',
          customer.company || '',
          customer.title || '',
          customer.industry || '',
          customer.status,
          customer.source || '',
        ]
          .map((field) => `"${field}"`)
          .join(',')
      ),
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `customers_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
  };

  const totalPages = Math.ceil(filteredCustomers.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedCustomers = filteredCustomers.slice(startIndex, endIndex);

  const goToPage = (page: number) => {
    setCurrentPage(Math.max(1, Math.min(page, totalPages)));
  };

  const startEditing = (customer: Customer, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(customer.id);
    setEditingName(customer.name);
  };

  const saveEdit = async (customerId: string) => {
    if (!editingName.trim()) return;

    try {
      const { error } = await supabase
        .from('saforce_customers')
        .update({ name: editingName.trim() })
        .eq('id', customerId);

      if (error) throw error;

      setCustomers((prev) =>
        prev.map((c) => (c.id === customerId ? { ...c, name: editingName.trim() } : c))
      );
      setEditingId(null);
      setEditingName('');
    } catch (error) {
      console.error('Error updating name:', error);
    }
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditingName('');
  };

  const handleAddCustomer = async () => {
    if (!newCustomer.name || !newCustomer.email) {
      alert('İsim ve email zorunludur!');
      return;
    }

    if (!user) return;

    try {
      const { data: profile } = await supabase
        .from('user_profiles')
        .select('tenant_id')
        .eq('id', user.id)
        .single();

      if (!profile) {
        alert('Kullanıcı profili bulunamadı!');
        return;
      }

      const { data, error } = await supabase
        .from('saforce_customers')
        .insert([
          {
            tenant_id: profile.tenant_id,
            created_by: user.id,
            name: newCustomer.name,
            email: newCustomer.email,
            phone: newCustomer.phone || null,
            company: newCustomer.company || null,
            title: newCustomer.title || null,
            industry: newCustomer.industry || null,
            status: newCustomer.status,
            source: newCustomer.source,
            instagram: newCustomer.instagram || null,
            linkedin: newCustomer.linkedin || null,
          },
        ])
        .select();

      if (error) throw error;

      if (data) {
        setCustomers([...customers, data[0]]);
      }

      setShowAddModal(false);
      setNewCustomer({
        name: '',
        email: '',
        phone: '',
        company: '',
        title: '',
        industry: '',
        status: 'prospect',
        source: 'manual',
        instagram: '',
        linkedin: '',
      });
    } catch (error) {
      console.error('Error adding customer:', error);
      alert('Müşteri eklenirken hata oluştu!');
    }
  };

  const handleStatusChange = async (customerId: string, newStatus: string) => {
    try {
      const { error } = await supabase
        .from('saforce_customers')
        .update({ status: newStatus })
        .eq('id', customerId);

      if (error) throw error;

      setCustomers((prev) =>
        prev.map((c) => (c.id === customerId ? { ...c, status: newStatus } : c))
      );
    } catch (error) {
      console.error('Error updating status:', error);
    }
  };

  const toggleSelectAll = () => {
    if (selectedCustomers.size === paginatedCustomers.length) {
      setSelectedCustomers(new Set());
    } else {
      setSelectedCustomers(new Set(paginatedCustomers.map(c => c.id)));
    }
  };

  const toggleSelectCustomer = (customerId: string) => {
    const newSelected = new Set(selectedCustomers);
    if (newSelected.has(customerId)) {
      newSelected.delete(customerId);
    } else {
      newSelected.add(customerId);
    }
    setSelectedCustomers(newSelected);
  };

  const handleBulkDelete = async () => {
    if (selectedCustomers.size === 0) return;

    try {
      const { error } = await supabase
        .from('saforce_customers')
        .delete()
        .in('id', Array.from(selectedCustomers));

      if (error) throw error;

      setCustomers(prev => prev.filter(c => !selectedCustomers.has(c.id)));
      setSelectedCustomers(new Set());
      setShowDeleteConfirm(false);
    } catch (error) {
      console.error('Error deleting customers:', error);
      alert('Müşteriler silinirken hata oluştu!');
    }
  };

  if (loading) {
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading customers...</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="max-w-[1600px] mx-auto px-3 sm:px-4 lg:px-6 py-4">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 mb-1">
              {t('saforce.customers.title', 'Müşteriler')}
            </h1>
            <p className="text-sm text-gray-600">
              {t('saforce.customers.subtitle', 'Müşteri veritabanınızı yönetin')}
            </p>
          </div>
          <div className="flex items-center space-x-2 mt-3 sm:mt-0">
            {selectedCustomers.size > 0 && (
              <button
                onClick={() => setShowDeleteConfirm(true)}
                className="flex items-center space-x-1 px-3 py-2 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                <span>Sil ({selectedCustomers.size})</span>
              </button>
            )}
            <button
              onClick={exportToCSV}
              className="flex items-center space-x-1 px-3 py-2 text-sm bg-white border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
            >
              <Download className="w-4 h-4" />
              <span className="hidden sm:inline">{t('common.export', 'Dışa Aktar')}</span>
            </button>
            <button
              onClick={() => navigate('/saforce/customers/import')}
              className="flex items-center space-x-1 px-3 py-2 text-sm bg-white border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
            >
              <Upload className="w-4 h-4" />
              <span className="hidden sm:inline">{t('common.import', 'İçe Aktar')}</span>
            </button>
            {canCreate && (
              <button
                onClick={() => setShowAddModal(true)}
                className="flex items-center space-x-1 px-3 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors shadow-md"
              >
                <Plus className="w-4 h-4" />
                <span>Müşteri Ekle</span>
              </button>
            )}
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white rounded-lg shadow-sm p-3 mb-3 border border-gray-100">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <input
                type="text"
                placeholder="Müşteri ara..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            <div className="relative">
              <Filter className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent appearance-none bg-white"
              >
                <option value="all">Tüm Durumlar</option>
                <option value="prospect">Prospect</option>
                <option value="active">Active</option>
                <option value="customer">Customer</option>
                <option value="inactive">Inactive</option>
                <option value="lost">Lost</option>
              </select>
            </div>
            <div className="relative">
              <Filter className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <select
                value={sourceFilter}
                onChange={(e) => setSourceFilter(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent appearance-none bg-white"
              >
                <option value="all">All Sources</option>
                <option value="n8n_email_import">📧 Email</option>
                <option value="manual">✍️ Manual</option>
                <option value="website">🌐 Website</option>
                <option value="referral">🤝 Referral</option>
              </select>
            </div>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-3">
          <div className="bg-white rounded-lg shadow-sm p-3 border border-gray-100">
            <p className="text-xs text-gray-600 mb-1">Total</p>
            <p className="text-xl font-bold text-gray-900">{customers.length}</p>
          </div>
          <div className="bg-white rounded-lg shadow-sm p-3 border border-gray-100">
            <p className="text-xs text-gray-600 mb-1">Prospects</p>
            <p className="text-xl font-bold text-blue-600">
              {customers.filter((c) => c.status === 'prospect').length}
            </p>
          </div>
          <div className="bg-white rounded-lg shadow-sm p-3 border border-gray-100">
            <p className="text-xs text-gray-600 mb-1">Active</p>
            <p className="text-xl font-bold text-green-600">
              {customers.filter((c) => c.status === 'active' || c.status === 'customer').length}
            </p>
          </div>
          <div className="bg-white rounded-lg shadow-sm p-3 border border-gray-100">
            <p className="text-xs text-gray-600 mb-1">This Month</p>
            <p className="text-xl font-bold text-purple-600">
              {
                customers.filter(
                  (c) => new Date(c.created_at) > new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
                ).length
              }
            </p>
          </div>
        </div>

        {/* Results Count */}
        <div className="mb-2 text-xs text-gray-600">
          {filteredCustomers.length > 0 && (
            <span>
              Showing {startIndex + 1}-{Math.min(endIndex, filteredCustomers.length)} of {filteredCustomers.length} customers
            </span>
          )}
        </div>

        {/* Customer List */}
        <div className="bg-white rounded-lg shadow-sm overflow-hidden border border-gray-100">
          {filteredCustomers.length === 0 ? (
            <div className="text-center py-12">
              <Building2 className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">
                {t('saforce.customers.noResults', 'No customers found')}
              </h3>
              <p className="text-gray-600 mb-6">
                {searchQuery || statusFilter !== 'all'
                  ? t('saforce.customers.tryDifferentFilters', 'Try different filters')
                  : t('saforce.customers.addFirstCustomer', 'Add your first customer to get started')}
              </p>
              {!searchQuery && statusFilter === 'all' && (
                <button
                  onClick={() => navigate('/saforce/customers/new')}
                  className="px-6 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg hover:from-blue-700 hover:to-purple-700 transition-colors"
                >
                  {t('saforce.customers.addNew', 'Add Customer')}
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-2 text-left">
                      <input
                        type="checkbox"
                        checked={paginatedCustomers.length > 0 && selectedCustomers.size === paginatedCustomers.length}
                        onChange={toggleSelectAll}
                        className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                      />
                    </th>
                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      ŞİRKET
                    </th>
                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      İSİM
                    </th>
                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      İLETİŞİM
                    </th>
                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      DURUM
                    </th>
                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      SOURCE
                    </th>
                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      SON İLETİŞİM
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {paginatedCustomers.map((customer) => (
                    <tr
                      key={customer.id}
                      className="hover:bg-gray-50 transition-colors"
                    >
                      <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={selectedCustomers.has(customer.id)}
                          onChange={() => toggleSelectCustomer(customer.id)}
                          className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                        />
                      </td>
                      <td
                        className="px-4 py-3 cursor-pointer"
                        onClick={() => navigate(`/saforce/customers/${customer.id}`)}
                      >
                        <div className="flex items-center">
                          <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center text-white font-semibold text-sm mr-2 flex-shrink-0">
                            {(customer.company || customer.name).charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-gray-900 truncate">{customer.company || customer.name}</div>
                            {customer.industry && (
                              <div className="text-xs text-gray-500 truncate">{customer.industry}</div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td
                        className="px-4 py-3 cursor-pointer"
                        onClick={(e) => {
                          if (editingId !== customer.id) {
                            navigate(`/saforce/customers/${customer.id}`);
                          }
                        }}
                      >
                        {editingId === customer.id ? (
                          <div className="flex items-center space-x-2">
                            <input
                              type="text"
                              value={editingName}
                              onChange={(e) => setEditingName(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') saveEdit(customer.id);
                                if (e.key === 'Escape') cancelEdit();
                              }}
                              className="px-2 py-1 border border-blue-500 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                              autoFocus
                            />
                            <button
                              onClick={() => saveEdit(customer.id)}
                              className="p-1 text-green-600 hover:bg-green-50 rounded"
                            >
                              <Check className="w-4 h-4" />
                            </button>
                            <button
                              onClick={cancelEdit}
                              className="p-1 text-red-600 hover:bg-red-50 rounded"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center space-x-2 group">
                            <div>
                              <div className="text-sm font-medium text-gray-900">{customer.name}</div>
                              {customer.title && (
                                <div className="text-sm text-gray-500">{customer.title}</div>
                              )}
                            </div>
                            <button
                              onClick={(e) => startEditing(customer, e)}
                              className="opacity-0 group-hover:opacity-100 p-1 text-gray-400 hover:text-blue-600 transition-opacity"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </td>
                      <td
                        className="px-4 py-3 cursor-pointer"
                        onClick={() => navigate(`/saforce/customers/${customer.id}`)}
                      >
                        <div className="space-y-0.5">
                          {customer.email && (
                            <div className="flex items-center text-xs text-gray-600">
                              <Mail className="w-3 h-3 mr-1 flex-shrink-0" />
                              <span className="truncate">{customer.email}</span>
                            </div>
                          )}
                          {customer.phone && (
                            <div className="flex items-center text-xs text-gray-600">
                              <Phone className="w-3 h-3 mr-1 flex-shrink-0" />
                              <span>{customer.phone}</span>
                            </div>
                          )}
                          {customer.instagram && (
                            <a
                              href={customer.instagram.startsWith('http') ? customer.instagram : `https://www.instagram.com/${customer.instagram.replace('@', '')}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="flex items-center text-xs text-pink-600 hover:text-pink-700"
                            >
                              <Instagram className="w-3 h-3 mr-1 flex-shrink-0" />
                              <span className="truncate">Instagram</span>
                            </a>
                          )}
                          {customer.linkedin && (
                            <a
                              href={customer.linkedin.startsWith('http') ? customer.linkedin : `https://www.linkedin.com/in/${customer.linkedin}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="flex items-center text-xs text-blue-600 hover:text-blue-700"
                            >
                              <Linkedin className="w-3 h-3 mr-1 flex-shrink-0" />
                              <span className="truncate">LinkedIn</span>
                            </a>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <select
                          onClick={(e) => e.stopPropagation()}
                          value={customer.status}
                          onChange={(e) => handleStatusChange(customer.id, e.target.value)}
                          className={`px-2 py-0.5 text-xs leading-5 font-semibold rounded-full border-0 cursor-pointer focus:ring-2 focus:ring-blue-500 ${getStatusColor(
                            customer.status
                          )}`}
                        >
                          <option value="prospect">Prospect</option>
                          <option value="qualified">Qualified</option>
                          <option value="customer">Customer</option>
                          <option value="active">Active</option>
                          <option value="inactive">Inactive</option>
                        </select>
                      </td>
                      <td
                        className="px-4 py-3 whitespace-nowrap cursor-pointer"
                        onClick={() => navigate(`/saforce/customers/${customer.id}`)}
                      >
                        <span className="text-xs text-gray-600">
                          {customer.source === 'n8n_email_import' && '📧 Email'}
                          {customer.source === 'manual' && '✍️ Manual'}
                          {customer.source === 'website' && '🌐 Website'}
                          {customer.source === 'referral' && '🤝 Referral'}
                          {!customer.source && '-'}
                        </span>
                      </td>
                      <td
                        className="px-4 py-3 whitespace-nowrap text-xs text-gray-500 cursor-pointer"
                        onClick={() => navigate(`/saforce/customers/${customer.id}`)}
                      >
                        {customer.last_contact_date
                          ? new Date(customer.last_contact_date).toLocaleDateString()
                          : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Pagination */}
        {filteredCustomers.length > itemsPerPage && (
          <div className="mt-3 flex items-center justify-between bg-white rounded-lg shadow-sm px-4 py-3 border border-gray-100">
            <div className="flex items-center space-x-2">
              <button
                onClick={() => goToPage(currentPage - 1)}
                disabled={currentPage === 1}
                className="flex items-center space-x-1 px-3 py-1.5 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
                <span className="hidden sm:inline">Previous</span>
              </button>
              <button
                onClick={() => goToPage(currentPage + 1)}
                disabled={currentPage === totalPages}
                className="flex items-center space-x-1 px-3 py-1.5 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <span className="hidden sm:inline">Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center space-x-1">
              {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                let pageNum;
                if (totalPages <= 5) {
                  pageNum = i + 1;
                } else if (currentPage <= 3) {
                  pageNum = i + 1;
                } else if (currentPage >= totalPages - 2) {
                  pageNum = totalPages - 4 + i;
                } else {
                  pageNum = currentPage - 2 + i;
                }

                return (
                  <button
                    key={i}
                    onClick={() => goToPage(pageNum)}
                    className={`px-3 py-1.5 text-sm rounded-lg transition-colors ${
                      currentPage === pageNum
                        ? 'bg-blue-600 text-white'
                        : 'border border-gray-300 hover:bg-gray-50'
                    }`}
                  >
                    {pageNum}
                  </button>
                );
              })}
            </div>

            <div className="text-xs text-gray-600">
              <span className="hidden sm:inline">Page {currentPage} of {totalPages}</span>
              <span className="sm:hidden">{currentPage}/{totalPages}</span>
            </div>
          </div>
        )}

        {/* Add Customer Modal */}
        {showAddModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
              <div className="p-6 border-b border-gray-200">
                <h2 className="text-2xl font-bold text-gray-900">Yeni Müşteri Ekle</h2>
              </div>

              <div className="p-6 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      İsim <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={newCustomer.name}
                      onChange={(e) => setNewCustomer({ ...newCustomer, name: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="Müşteri adı"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Email <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="email"
                      value={newCustomer.email}
                      onChange={(e) => setNewCustomer({ ...newCustomer, email: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="ornek@email.com"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Telefon</label>
                    <input
                      type="tel"
                      value={newCustomer.phone}
                      onChange={(e) => setNewCustomer({ ...newCustomer, phone: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="+90 555 123 4567"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Şirket</label>
                    <input
                      type="text"
                      value={newCustomer.company}
                      onChange={(e) => setNewCustomer({ ...newCustomer, company: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="Şirket adı"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Ünvan</label>
                    <input
                      type="text"
                      value={newCustomer.title}
                      onChange={(e) => setNewCustomer({ ...newCustomer, title: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="Örn: CEO, Manager"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Sektör</label>
                    <input
                      type="text"
                      value={newCustomer.industry}
                      onChange={(e) => setNewCustomer({ ...newCustomer, industry: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="Örn: Teknoloji, Finans"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Durum</label>
                    <select
                      value={newCustomer.status}
                      onChange={(e) => setNewCustomer({ ...newCustomer, status: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    >
                      <option value="prospect">Prospect</option>
                      <option value="qualified">Qualified</option>
                      <option value="customer">Customer</option>
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Kaynak</label>
                    <select
                      value={newCustomer.source}
                      onChange={(e) => setNewCustomer({ ...newCustomer, source: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    >
                      <option value="manual">Manuel</option>
                      <option value="website">Website</option>
                      <option value="referral">Referral</option>
                      <option value="n8n_email_import">Email Import</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Instagram</label>
                    <input
                      type="text"
                      value={newCustomer.instagram}
                      onChange={(e) => setNewCustomer({ ...newCustomer, instagram: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="@kullaniciadi veya tam URL"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">LinkedIn</label>
                    <input
                      type="text"
                      value={newCustomer.linkedin}
                      onChange={(e) => setNewCustomer({ ...newCustomer, linkedin: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="LinkedIn profil URL"
                    />
                  </div>
                </div>
              </div>

              <div className="p-6 border-t border-gray-200 flex justify-end space-x-3">
                <button
                  onClick={() => setShowAddModal(false)}
                  className="px-6 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  İptal
                </button>
                <button
                  onClick={handleAddCustomer}
                  className="px-6 py-2 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg hover:from-blue-700 hover:to-purple-700 transition-colors"
                >
                  Müşteri Ekle
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Delete Confirmation Modal */}
        {showDeleteConfirm && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6">
              <div className="flex items-center justify-center w-12 h-12 rounded-full bg-red-100 mx-auto mb-4">
                <Trash2 className="w-6 h-6 text-red-600" />
              </div>
              <h3 className="text-xl font-bold text-gray-900 text-center mb-2">
                Müşterileri Sil
              </h3>
              <p className="text-gray-600 text-center mb-6">
                {selectedCustomers.size} müşteriyi silmek istediğinize emin misiniz? Bu işlem geri alınamaz.
              </p>
              <div className="flex space-x-3">
                <button
                  onClick={() => setShowDeleteConfirm(false)}
                  className="flex-1 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  İptal
                </button>
                <button
                  onClick={handleBulkDelete}
                  className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                >
                  Sil
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
