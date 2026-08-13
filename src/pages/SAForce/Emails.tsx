import React, { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { Mail, Send, Eye, MousePointer, Reply, Clock, Plus, Search, X, TrendingUp } from 'lucide-react';

interface Email {
  id: string;
  subject: string;
  body: string;
  to_email: string;
  cc_emails: string[] | null;
  sent_at: string;
  opened_at: string | null;
  clicked_at: string | null;
  replied_at: string | null;
  status: 'Draft' | 'Sent' | 'Failed';
  customer_id: string;
  customer?: {
    name: string;
    company: string;
  };
}

export default function Emails() {
  const { user, userProfile } = useAuth();
  const [emails, setEmails] = useState<Email[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showNewEmailModal, setShowNewEmailModal] = useState(false);
  const [newEmail, setNewEmail] = useState({
    customer_id: '',
    subject: '',
    body: '',
    to_email: '',
  });
  const [customers, setCustomers] = useState<any[]>([]);
  const [selectedEmail, setSelectedEmail] = useState<Email | null>(null);

  useEffect(() => {
    fetchEmails();
    fetchCustomers();
  }, [userProfile]);

  const fetchEmails = async () => {
    if (!userProfile?.tenant_id) return;

    try {
      const { data, error } = await supabase
        .from('saforce_emails')
        .select(`
          *,
          customer:saforce_customers(name, company)
        `)
        .eq('tenant_id', userProfile.tenant_id)
        .order('sent_at', { ascending: false });

      if (error) throw error;
      setEmails(data || []);
    } catch (error) {
      console.error('Error fetching emails:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchCustomers = async () => {
    if (!userProfile?.tenant_id) return;

    try {
      const { data, error } = await supabase
        .from('saforce_customers')
        .select('id, name, email, company')
        .eq('tenant_id', userProfile.tenant_id)
        .not('email', 'is', null)
        .order('name');

      if (error) throw error;
      setCustomers(data || []);
    } catch (error) {
      console.error('Error fetching customers:', error);
    }
  };

  const handleSendEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userProfile?.tenant_id || !user) return;

    try {
      const { error } = await supabase
        .from('saforce_emails')
        .insert({
          ...newEmail,
          tenant_id: userProfile.tenant_id,
          user_id: user.id,
          status: 'Sent',
          sent_at: new Date().toISOString(),
        });

      if (error) throw error;

      setNewEmail({
        customer_id: '',
        subject: '',
        body: '',
        to_email: '',
      });
      setShowNewEmailModal(false);
      fetchEmails();
    } catch (error) {
      console.error('Error sending email:', error);
    }
  };

  const handleCustomerChange = (customerId: string) => {
    const customer = customers.find(c => c.id === customerId);
    setNewEmail({
      ...newEmail,
      customer_id: customerId,
      to_email: customer?.email || '',
    });
  };

  const filteredEmails = emails.filter(email =>
    searchTerm === '' ||
    email.subject.toLowerCase().includes(searchTerm.toLowerCase()) ||
    email.to_email.toLowerCase().includes(searchTerm.toLowerCase()) ||
    email.customer?.name?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getEmailStats = () => {
    return {
      total: emails.length,
      sent: emails.filter(e => e.status === 'Sent').length,
      opened: emails.filter(e => e.opened_at !== null).length,
      clicked: emails.filter(e => e.clicked_at !== null).length,
      replied: emails.filter(e => e.replied_at !== null).length,
      openRate: emails.length > 0
        ? Math.round((emails.filter(e => e.opened_at !== null).length / emails.length) * 100)
        : 0,
    };
  };

  const stats = getEmailStats();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-gray-600">Loading emails...</div>
      </div>
    );
  }

  return (
    <div>
      <div className="max-w-7xl mx-auto">
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Email Tracking</h1>
          <p className="text-gray-600">Track and analyze customer email communications</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mb-6">
          <div className="bg-white rounded-lg shadow-sm p-4 border border-gray-200">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-gray-600">Total Sent</p>
              <Send className="w-5 h-5 text-blue-600" />
            </div>
            <p className="text-2xl font-bold text-gray-900">{stats.sent}</p>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-4 border border-gray-200">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-gray-600">Opened</p>
              <Eye className="w-5 h-5 text-green-600" />
            </div>
            <p className="text-2xl font-bold text-gray-900">{stats.opened}</p>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-4 border border-gray-200">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-gray-600">Clicked</p>
              <MousePointer className="w-5 h-5 text-purple-600" />
            </div>
            <p className="text-2xl font-bold text-gray-900">{stats.clicked}</p>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-4 border border-gray-200">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-gray-600">Replied</p>
              <Reply className="w-5 h-5 text-orange-600" />
            </div>
            <p className="text-2xl font-bold text-gray-900">{stats.replied}</p>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-4 border border-gray-200">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-gray-600">Open Rate</p>
              <TrendingUp className="w-5 h-5 text-indigo-600" />
            </div>
            <p className="text-2xl font-bold text-gray-900">{stats.openRate}%</p>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm border border-gray-200 mb-6 p-4">
          <div className="flex items-center gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
              <input
                type="text"
                placeholder="Search emails..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            <button
              onClick={() => setShowNewEmailModal(true)}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition flex items-center gap-2"
            >
              <Plus className="w-5 h-5" />
              New Email
            </button>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm border border-gray-200">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Subject
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    To
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Sent
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Engagement
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {filteredEmails.map(email => (
                  <tr
                    key={email.id}
                    onClick={() => setSelectedEmail(email)}
                    className="hover:bg-gray-50 cursor-pointer"
                  >
                    <td className="px-6 py-4">
                      <div>
                        <div className="font-medium text-gray-900">{email.subject}</div>
                        <div className="text-sm text-gray-500">{email.customer?.name || 'Unknown'}</div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-sm text-gray-900">{email.to_email}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-2 text-sm text-gray-600">
                        <Clock className="w-4 h-4" />
                        {new Date(email.sent_at).toLocaleDateString()}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        email.status === 'Sent'
                          ? 'bg-green-100 text-green-800'
                          : email.status === 'Failed'
                          ? 'bg-red-100 text-red-800'
                          : 'bg-gray-100 text-gray-800'
                      }`}>
                        {email.status}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className={`flex items-center gap-1 ${email.opened_at ? 'text-green-600' : 'text-gray-400'}`}>
                          <Eye className="w-4 h-4" />
                          {email.opened_at && <span className="text-xs">Opened</span>}
                        </div>
                        <div className={`flex items-center gap-1 ${email.clicked_at ? 'text-purple-600' : 'text-gray-400'}`}>
                          <MousePointer className="w-4 h-4" />
                          {email.clicked_at && <span className="text-xs">Clicked</span>}
                        </div>
                        <div className={`flex items-center gap-1 ${email.replied_at ? 'text-orange-600' : 'text-gray-400'}`}>
                          <Reply className="w-4 h-4" />
                          {email.replied_at && <span className="text-xs">Replied</span>}
                        </div>
                      </div>
                    </td>
                  </tr>
                ))}

                {filteredEmails.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center text-gray-500">
                      No emails found
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {showNewEmailModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold text-gray-900">New Email</h2>
                <button
                  onClick={() => setShowNewEmailModal(false)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <form onSubmit={handleSendEmail} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Customer *
                  </label>
                  <select
                    required
                    value={newEmail.customer_id}
                    onChange={(e) => handleCustomerChange(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="">Select customer</option>
                    {customers.map(customer => (
                      <option key={customer.id} value={customer.id}>
                        {customer.name} {customer.company && `(${customer.company})`} - {customer.email}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    To *
                  </label>
                  <input
                    type="email"
                    required
                    value={newEmail.to_email}
                    onChange={(e) => setNewEmail({ ...newEmail, to_email: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="customer@example.com"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Subject *
                  </label>
                  <input
                    type="text"
                    required
                    value={newEmail.subject}
                    onChange={(e) => setNewEmail({ ...newEmail, subject: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="Enter email subject"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Message *
                  </label>
                  <textarea
                    required
                    value={newEmail.body}
                    onChange={(e) => setNewEmail({ ...newEmail, body: e.target.value })}
                    rows={10}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="Enter email message"
                  />
                </div>

                <div className="flex justify-end gap-4 pt-4">
                  <button
                    type="button"
                    onClick={() => setShowNewEmailModal(false)}
                    className="px-6 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition flex items-center gap-2"
                  >
                    <Send className="w-5 h-5" />
                    Send Email
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {selectedEmail && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold text-gray-900">{selectedEmail.subject}</h2>
                <button
                  onClick={() => setSelectedEmail(null)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between pb-4 border-b">
                  <div>
                    <p className="text-sm text-gray-600">To: {selectedEmail.to_email}</p>
                    <p className="text-sm text-gray-600">From: {selectedEmail.customer?.name}</p>
                    <p className="text-sm text-gray-600">
                      Sent: {new Date(selectedEmail.sent_at).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex gap-3">
                    {selectedEmail.opened_at && (
                      <div className="flex items-center gap-1 text-green-600">
                        <Eye className="w-4 h-4" />
                        <span className="text-xs">Opened</span>
                      </div>
                    )}
                    {selectedEmail.clicked_at && (
                      <div className="flex items-center gap-1 text-purple-600">
                        <MousePointer className="w-4 h-4" />
                        <span className="text-xs">Clicked</span>
                      </div>
                    )}
                    {selectedEmail.replied_at && (
                      <div className="flex items-center gap-1 text-orange-600">
                        <Reply className="w-4 h-4" />
                        <span className="text-xs">Replied</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="prose max-w-none">
                  <p className="text-gray-700 whitespace-pre-wrap">{selectedEmail.body}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}