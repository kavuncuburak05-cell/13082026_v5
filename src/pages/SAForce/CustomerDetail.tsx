import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Mail, Phone, Building2, MapPin, Globe, Calendar, Tag, CreditCard as Edit, Trash2, Plus, FileText } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { useLanguage } from '../../contexts/LanguageContext';
import ActivityTimeline from '../../components/ActivityTimeline';
import LeadScoreBadge, { LeadScoreProgress } from '../../components/LeadScoreBadge';

interface Customer {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  company: string | null;
  title: string | null;
  industry: string | null;
  website: string | null;
  address: string | null;
  city: string | null;
  country: string | null;
  status: string;
  source: string | null;
  tags: string[] | null;
  notes: string | null;
  last_contact_date: string | null;
  next_follow_up_date: string | null;
  created_at: string;
  custom_fields: Record<string, any> | null;
  lead_score: number;
}

interface Interaction {
  id: string;
  type: string;
  subject: string;
  description: string | null;
  status: string;
  interaction_date: string;
  created_at: string;
}

export default function SAForceCustomerDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { t } = useLanguage();
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [interactions, setInteractions] = useState<Interaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'timeline' | 'interactions' | 'notes'>('overview');
  const [tenantId, setTenantId] = useState<string>('');

  useEffect(() => {
    loadCustomerData();
  }, [id, user]);

  const loadCustomerData = async () => {
    if (!user || !id) return;

    try {
      setLoading(true);

      const { data: profile } = await supabase
        .from('user_profiles')
        .select('tenant_id')
        .eq('id', user.id)
        .single();

      if (!profile) return;

      setTenantId(profile.tenant_id);

      // Load customer
      const { data: customerData, error: customerError } = await supabase
        .from('saforce_customers')
        .select('*')
        .eq('id', id)
        .eq('tenant_id', profile.tenant_id)
        .single();

      if (customerError) throw customerError;
      setCustomer(customerData);

      // Load interactions
      const { data: interactionsData } = await supabase
        .from('saforce_interactions')
        .select('*')
        .eq('customer_id', id)
        .eq('tenant_id', profile.tenant_id)
        .order('interaction_date', { ascending: false })
        .limit(10);

      setInteractions(interactionsData || []);
    } catch (error) {
      console.error('Error loading customer data:', error);
    } finally {
      setLoading(false);
    }
  };

  const deleteCustomer = async () => {
    if (!id || !confirm(t('saforce.customer.confirmDelete', 'Are you sure you want to delete this customer?'))) {
      return;
    }

    try {
      const { error } = await supabase.from('saforce_customers').delete().eq('id', id);

      if (error) throw error;

      navigate('/saforce/customers');
    } catch (error) {
      console.error('Error deleting customer:', error);
      alert(t('common.error', 'An error occurred'));
    }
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

  const getInteractionIcon = (type: string) => {
    switch (type) {
      case 'email':
        return <Mail className="w-5 h-5 text-purple-600" />;
      case 'call':
        return <Phone className="w-5 h-5 text-blue-600" />;
      case 'meeting':
        return <Calendar className="w-5 h-5 text-green-600" />;
      default:
        return <FileText className="w-5 h-5 text-gray-600" />;
    }
  };

  if (loading) {
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading customer...</p>
        </div>
      </div>
    );
  }

  if (!customer) {
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Customer not found</h2>
          <button
            onClick={() => navigate('/saforce/customers')}
            className="text-blue-600 hover:text-blue-700"
          >
            Back to customers
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-6">
          <button
            onClick={() => navigate('/saforce/customers')}
            className="flex items-center text-gray-600 hover:text-gray-900 mb-4"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            {t('common.back', 'Back')}
          </button>

          <div className="flex items-start justify-between">
            <div className="flex items-start space-x-4">
              <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center text-white font-bold text-2xl">
                {customer.name.charAt(0).toUpperCase()}
              </div>
              <div>
                <h1 className="text-3xl font-bold text-gray-900">{customer.name}</h1>
                <div className="flex items-center space-x-3 mt-2">
                  {customer.title && <span className="text-gray-600">{customer.title}</span>}
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(customer.status)}`}
                  >
                    {customer.status}
                  </span>
                </div>
                <div className="mt-3">
                  <LeadScoreBadge score={customer.lead_score || 0} />
                  <div className="mt-2">
                    <LeadScoreProgress score={customer.lead_score || 0} />
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center space-x-2">
              <button
                onClick={() => navigate(`/saforce/customers/${id}/edit`)}
                className="p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <Edit className="w-5 h-5" />
              </button>
              <button
                onClick={deleteCustomer}
                className="p-2 text-red-600 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors"
              >
                <Trash2 className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="bg-white rounded-t-xl shadow-sm border-b border-gray-200">
          <div className="flex space-x-8 px-6">
            <button
              onClick={() => setActiveTab('overview')}
              className={`py-4 border-b-2 font-medium text-sm transition-colors ${
                activeTab === 'overview'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              {t('saforce.customer.overview', 'Overview')}
            </button>
            <button
              onClick={() => setActiveTab('timeline')}
              className={`py-4 border-b-2 font-medium text-sm transition-colors ${
                activeTab === 'timeline'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              Activity Timeline
            </button>
            <button
              onClick={() => setActiveTab('interactions')}
              className={`py-4 border-b-2 font-medium text-sm transition-colors ${
                activeTab === 'interactions'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              {t('saforce.customer.interactions', 'Interactions')} ({interactions.length})
            </button>
            <button
              onClick={() => setActiveTab('notes')}
              className={`py-4 border-b-2 font-medium text-sm transition-colors ${
                activeTab === 'notes'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              {t('saforce.customer.notes', 'Notes')}
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="bg-white rounded-b-xl shadow-sm p-6">
          {activeTab === 'overview' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Contact Information */}
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-4">
                  {t('saforce.customer.contactInfo', 'Contact Information')}
                </h3>
                <div className="space-y-3">
                  {customer.email && (
                    <div className="flex items-center space-x-3 text-gray-700">
                      <Mail className="w-5 h-5 text-gray-400" />
                      <a href={`mailto:${customer.email}`} className="hover:text-blue-600">
                        {customer.email}
                      </a>
                    </div>
                  )}
                  {customer.phone && (
                    <div className="flex items-center space-x-3 text-gray-700">
                      <Phone className="w-5 h-5 text-gray-400" />
                      <a href={`tel:${customer.phone}`} className="hover:text-blue-600">
                        {customer.phone}
                      </a>
                    </div>
                  )}
                  {customer.website && (
                    <div className="flex items-center space-x-3 text-gray-700">
                      <Globe className="w-5 h-5 text-gray-400" />
                      <a
                        href={customer.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-blue-600"
                      >
                        {customer.website}
                      </a>
                    </div>
                  )}
                </div>
              </div>

              {/* Company Information */}
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-4">
                  {t('saforce.customer.companyInfo', 'Company Information')}
                </h3>
                <div className="space-y-3">
                  {customer.company && (
                    <div className="flex items-center space-x-3 text-gray-700">
                      <Building2 className="w-5 h-5 text-gray-400" />
                      <span>{customer.company}</span>
                    </div>
                  )}
                  {customer.industry && (
                    <div className="flex items-center space-x-3 text-gray-700">
                      <Tag className="w-5 h-5 text-gray-400" />
                      <span>{customer.industry}</span>
                    </div>
                  )}
                  {(customer.address || customer.city || customer.country) && (
                    <div className="flex items-start space-x-3 text-gray-700">
                      <MapPin className="w-5 h-5 text-gray-400 mt-0.5" />
                      <div>
                        {customer.address && <div>{customer.address}</div>}
                        {(customer.city || customer.country) && (
                          <div>
                            {customer.city}
                            {customer.city && customer.country && ', '}
                            {customer.country}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Tags */}
              {customer.tags && customer.tags.length > 0 && (
                <div className="lg:col-span-2">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">
                    {t('saforce.customer.tags', 'Tags')}
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {customer.tags.map((tag, index) => (
                      <span
                        key={index}
                        className="px-3 py-1 bg-gray-100 text-gray-700 rounded-full text-sm"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'timeline' && id && tenantId && (
            <div>
              <h3 className="text-lg font-semibold text-gray-900 mb-6">
                Activity Timeline
              </h3>
              <ActivityTimeline customerId={id} tenantId={tenantId} />
            </div>
          )}

          {activeTab === 'interactions' && (
            <div>
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-lg font-semibold text-gray-900">
                  {t('saforce.customer.recentInteractions', 'Recent Interactions')}
                </h3>
                <button
                  onClick={() => navigate(`/saforce/customers/${id}/add-interaction`)}
                  className="flex items-center space-x-2 px-4 py-2 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg hover:from-blue-700 hover:to-purple-700 transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>{t('saforce.customer.addInteraction', 'Add Interaction')}</span>
                </button>
              </div>

              {interactions.length === 0 ? (
                <div className="text-center py-12">
                  <FileText className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                  <p className="text-gray-600">
                    {t('saforce.customer.noInteractions', 'No interactions yet')}
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {interactions.map((interaction) => (
                    <div
                      key={interaction.id}
                      className="flex items-start space-x-4 p-4 rounded-lg hover:bg-gray-50 transition-colors"
                    >
                      <div className="p-2 bg-gray-100 rounded-lg">
                        {getInteractionIcon(interaction.type)}
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center justify-between mb-1">
                          <h4 className="font-medium text-gray-900">{interaction.subject}</h4>
                          <span className="text-sm text-gray-500">
                            {new Date(interaction.interaction_date).toLocaleDateString()}
                          </span>
                        </div>
                        {interaction.description && (
                          <p className="text-sm text-gray-600">{interaction.description}</p>
                        )}
                        <div className="flex items-center space-x-2 mt-2">
                          <span className="text-xs text-gray-500 capitalize">{interaction.type}</span>
                          <span className="text-xs text-gray-300">•</span>
                          <span className="text-xs text-gray-500 capitalize">{interaction.status}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'notes' && (
            <div>
              <h3 className="text-lg font-semibold text-gray-900 mb-4">
                {t('saforce.customer.notes', 'Notes')}
              </h3>
              {customer.notes ? (
                <div className="prose max-w-none">
                  <p className="text-gray-700 whitespace-pre-wrap">{customer.notes}</p>
                </div>
              ) : (
                <div className="text-center py-12">
                  <FileText className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                  <p className="text-gray-600">{t('saforce.customer.noNotes', 'No notes yet')}</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
