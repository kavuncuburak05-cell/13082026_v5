import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, Phone, Mail, CheckCircle, Clock, Plus, Search, Users, X, AlertCircle, TrendingUp, Video, MessageSquare } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';

interface Activity {
  id: string;
  customer_id: string;
  type: 'call' | 'meeting' | 'email' | 'task';
  subject: string;
  description: string | null;
  due_date: string | null;
  status: 'pending' | 'completed' | 'cancelled';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  created_at: string;
  customer: {
    name: string;
    company: string | null;
  };
}

const activityTypes = [
  { value: 'call', label: 'Phone Call', icon: Phone, color: 'from-blue-500 to-blue-600', bgColor: 'bg-blue-50', textColor: 'text-blue-700', borderColor: 'border-blue-200' },
  { value: 'meeting', label: 'Meeting', icon: Video, color: 'from-green-500 to-green-600', bgColor: 'bg-green-50', textColor: 'text-green-700', borderColor: 'border-green-200' },
  { value: 'email', label: 'Email', icon: Mail, color: 'from-purple-500 to-purple-600', bgColor: 'bg-purple-50', textColor: 'text-purple-700', borderColor: 'border-purple-200' },
  { value: 'task', label: 'Task', icon: CheckCircle, color: 'from-orange-500 to-orange-600', bgColor: 'bg-orange-50', textColor: 'text-orange-700', borderColor: 'border-orange-200' },
];

const priorities = [
  { value: 'low', label: 'Low', color: 'bg-slate-100 text-slate-700 border-slate-200' },
  { value: 'medium', label: 'Medium', color: 'bg-blue-100 text-blue-700 border-blue-200' },
  { value: 'high', label: 'High', color: 'bg-orange-100 text-orange-700 border-orange-200' },
  { value: 'urgent', label: 'Urgent', color: 'bg-red-100 text-red-700 border-red-200' },
];

const statuses = [
  { value: 'pending', label: 'Pending', color: 'bg-yellow-100 text-yellow-700 border-yellow-200' },
  { value: 'completed', label: 'Completed', color: 'bg-green-100 text-green-700 border-green-200' },
  { value: 'cancelled', label: 'Cancelled', color: 'bg-gray-100 text-gray-700 border-gray-200' },
];

export default function SAForceActivities() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('pending');
  const [selectedPriority, setSelectedPriority] = useState<string>('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [customers, setCustomers] = useState<any[]>([]);
  const [newActivity, setNewActivity] = useState({
    customer_id: '',
    type: 'call',
    subject: '',
    description: '',
    due_date: '',
    status: 'pending',
    priority: 'medium',
  });

  useEffect(() => {
    loadActivities();
    loadCustomers();
  }, [user]);

  const loadActivities = async () => {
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
        .from('saforce_activities')
        .select(`
          *,
          customer:saforce_customers(name, company)
        `)
        .eq('tenant_id', profile.tenant_id)
        .order('due_date', { ascending: true, nullsFirst: false });

      if (error) throw error;
      setActivities(data || []);
    } catch (error) {
      console.error('Error loading activities:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadCustomers = async () => {
    if (!user) return;

    try {
      const { data: profile } = await supabase
        .from('user_profiles')
        .select('tenant_id')
        .eq('id', user.id)
        .single();

      if (!profile) return;

      const { data, error } = await supabase
        .from('saforce_customers')
        .select('id, name, company')
        .eq('tenant_id', profile.tenant_id)
        .order('name');

      if (error) throw error;
      setCustomers(data || []);
    } catch (error) {
      console.error('Error loading customers:', error);
    }
  };

  const handleAddActivity = async () => {
    if (!newActivity.customer_id || !newActivity.subject) {
      alert('Customer and subject are required!');
      return;
    }

    try {
      const { data: profile } = await supabase
        .from('user_profiles')
        .select('tenant_id')
        .eq('id', user.id)
        .single();

      if (!profile) return;

      const { data, error } = await supabase
        .from('saforce_activities')
        .insert([
          {
            tenant_id: profile.tenant_id,
            customer_id: newActivity.customer_id,
            created_by: user.id,
            type: newActivity.type,
            subject: newActivity.subject,
            description: newActivity.description || null,
            due_date: newActivity.due_date || null,
            status: newActivity.status,
            priority: newActivity.priority,
          },
        ])
        .select(`
          *,
          customer:saforce_customers(name, company)
        `);

      if (error) throw error;

      if (data) {
        setActivities([...activities, data[0]]);
      }

      setShowAddModal(false);
      setNewActivity({
        customer_id: '',
        type: 'call',
        subject: '',
        description: '',
        due_date: '',
        status: 'pending',
        priority: 'medium',
      });
    } catch (error) {
      console.error('Error adding activity:', error);
      alert('Error adding activity!');
    }
  };

  const handleMarkComplete = async (activityId: string) => {
    try {
      const { error } = await supabase
        .from('saforce_activities')
        .update({ status: 'completed' })
        .eq('id', activityId);

      if (error) throw error;
      loadActivities();
    } catch (error) {
      console.error('Error updating activity:', error);
    }
  };

  const filteredActivities = activities.filter(activity => {
    const matchesSearch =
      activity.subject.toLowerCase().includes(searchQuery.toLowerCase()) ||
      activity.customer?.name.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesType = selectedType === 'all' || activity.type === selectedType;
    const matchesStatus = selectedStatus === 'all' || activity.status === selectedStatus;
    const matchesPriority = selectedPriority === 'all' || activity.priority === selectedPriority;

    return matchesSearch && matchesType && matchesStatus && matchesPriority;
  });

  const todayActivities = filteredActivities.filter(a => {
    if (!a.due_date) return false;
    const today = new Date().setHours(0, 0, 0, 0);
    const dueDate = new Date(a.due_date).setHours(0, 0, 0, 0);
    return dueDate === today;
  });

  const upcomingActivities = filteredActivities.filter(a => {
    if (!a.due_date) return false;
    const today = new Date().setHours(0, 0, 0, 0);
    const dueDate = new Date(a.due_date).setHours(0, 0, 0, 0);
    return dueDate > today;
  });

  const overdueActivities = filteredActivities.filter(a => {
    if (!a.due_date) return false;
    const today = new Date().setHours(0, 0, 0, 0);
    const dueDate = new Date(a.due_date).setHours(0, 0, 0, 0);
    return dueDate < today && a.status === 'pending';
  });

  const completedActivities = filteredActivities.filter(a => a.status === 'completed');

  const formatDate = (date: string | null) => {
    if (!date) return 'No date';
    return new Date(date).toLocaleDateString('en-US', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  const formatTime = (date: string | null) => {
    if (!date) return '';
    return new Date(date).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const isOverdue = (dueDate: string | null, status: string) => {
    if (!dueDate || status !== 'pending') return false;
    return new Date(dueDate) < new Date();
  };

  const getActivityTypeData = (type: string) => {
    return activityTypes.find(t => t.value === type) || activityTypes[0];
  };

  if (loading) {
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-4 border-blue-600 border-t-transparent mx-auto"></div>
          <p className="mt-4 text-gray-600 font-medium">Loading activities...</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="max-w-[1600px] mx-auto px-3 sm:px-4 lg:px-6 py-4">
        <div className="mb-4">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 mb-1">Activities Dashboard</h1>
              <p className="text-sm text-gray-600">Track and manage all customer interactions</p>
            </div>
            <button
              onClick={() => setShowAddModal(true)}
              className="flex items-center space-x-2 bg-blue-600 text-white px-4 py-2 text-sm rounded-lg hover:bg-blue-700 transition-colors shadow-md"
            >
              <Plus className="w-4 h-4" />
              <span>New Activity</span>
            </button>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-3">
            <div className="bg-white rounded-2xl shadow-sm p-6 border-l-4 border-red-500 hover:shadow-lg transition-all">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600 mb-1">Overdue</p>
                  <p className="text-3xl font-bold text-red-600">{overdueActivities.length}</p>
                </div>
                <div className="p-4 bg-gradient-to-br from-red-100 to-red-50 rounded-xl">
                  <AlertCircle className="w-8 h-8 text-red-600" />
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl shadow-sm p-6 border-l-4 border-blue-500 hover:shadow-lg transition-all">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600 mb-1">Today</p>
                  <p className="text-3xl font-bold text-blue-600">{todayActivities.length}</p>
                </div>
                <div className="p-4 bg-gradient-to-br from-blue-100 to-blue-50 rounded-xl">
                  <Calendar className="w-8 h-8 text-blue-600" />
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl shadow-sm p-6 border-l-4 border-green-500 hover:shadow-lg transition-all">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600 mb-1">Upcoming</p>
                  <p className="text-3xl font-bold text-green-600">{upcomingActivities.length}</p>
                </div>
                <div className="p-4 bg-gradient-to-br from-green-100 to-green-50 rounded-xl">
                  <TrendingUp className="w-8 h-8 text-green-600" />
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl shadow-sm p-6 border-l-4 border-purple-500 hover:shadow-lg transition-all">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600 mb-1">Completed</p>
                  <p className="text-3xl font-bold text-purple-600">{completedActivities.length}</p>
                </div>
                <div className="p-4 bg-gradient-to-br from-purple-100 to-purple-50 rounded-xl">
                  <CheckCircle className="w-8 h-8 text-purple-600" />
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-sm p-6 mb-6">
            <div className="flex flex-col lg:flex-row gap-4">
              <div className="flex-1 relative">
                <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                <input
                  type="text"
                  placeholder="Search activities or customers..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-12 pr-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                />
              </div>

              <div className="flex flex-wrap gap-3">
                <select
                  value={selectedType}
                  onChange={(e) => setSelectedType(e.target.value)}
                  className="px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white transition-all"
                >
                  <option value="all">All Types</option>
                  {activityTypes.map(type => (
                    <option key={type.value} value={type.value}>{type.label}</option>
                  ))}
                </select>

                <select
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                  className="px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white transition-all"
                >
                  <option value="all">All Statuses</option>
                  {statuses.map(status => (
                    <option key={status.value} value={status.value}>{status.label}</option>
                  ))}
                </select>

                <select
                  value={selectedPriority}
                  onChange={(e) => setSelectedPriority(e.target.value)}
                  className="px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white transition-all"
                >
                  <option value="all">All Priorities</option>
                  {priorities.map(priority => (
                    <option key={priority.value} value={priority.value}>{priority.label}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          {filteredActivities.length === 0 ? (
            <div className="bg-white rounded-2xl shadow-sm p-12 text-center">
              <Calendar className="w-20 h-20 text-gray-300 mx-auto mb-4" />
              <h3 className="text-xl font-semibold text-gray-900 mb-2">No activities found</h3>
              <p className="text-gray-500 mb-6">Get started by creating your first activity</p>
              <button
                onClick={() => setShowAddModal(true)}
                className="inline-flex items-center space-x-2 bg-gradient-to-r from-blue-600 to-blue-700 text-white px-6 py-3 rounded-xl hover:from-blue-700 hover:to-blue-800 transition-all shadow-lg"
              >
                <Plus className="w-5 h-5" />
                <span>Create Activity</span>
              </button>
            </div>
          ) : (
            filteredActivities.map(activity => {
              const activityTypeData = getActivityTypeData(activity.type);
              const priority = priorities.find(p => p.value === activity.priority);
              const status = statuses.find(s => s.value === activity.status);
              const Icon = activityTypeData.icon;
              const overdue = isOverdue(activity.due_date, activity.status);

              return (
                <div
                  key={activity.id}
                  className={`bg-white rounded-2xl shadow-sm hover:shadow-lg transition-all p-6 border-l-4 ${
                    overdue ? 'border-red-500 bg-red-50' : `${activityTypeData.borderColor}`
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-start space-x-4 flex-1">
                      <div className={`p-4 rounded-xl bg-gradient-to-br ${activityTypeData.color}`}>
                        <Icon className="w-6 h-6 text-white" />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center space-x-3 mb-2">
                          <h3 className="text-lg font-semibold text-gray-900">{activity.subject}</h3>
                          {overdue && (
                            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-red-100 text-red-700 border border-red-200">
                              <AlertCircle className="w-3 h-3 mr-1" />
                              Overdue
                            </span>
                          )}
                        </div>

                        {activity.description && (
                          <p className="text-sm text-gray-600 mb-3 line-clamp-2">
                            {activity.description}
                          </p>
                        )}

                        <div className="flex items-center space-x-6 text-sm text-gray-500">
                          <div className="flex items-center">
                            <Users className="w-4 h-4 mr-2 text-gray-400" />
                            <span className="font-medium">{activity.customer?.name}</span>
                            {activity.customer?.company && (
                              <span className="ml-1 text-gray-400">• {activity.customer.company}</span>
                            )}
                          </div>

                          {activity.due_date && (
                            <div className="flex items-center">
                              <Clock className="w-4 h-4 mr-2 text-gray-400" />
                              <span>{formatDate(activity.due_date)} {formatTime(activity.due_date)}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center space-x-3 ml-4">
                      <span className={`inline-flex px-3 py-1 rounded-full text-xs font-semibold border ${priority?.color}`}>
                        {priority?.label}
                      </span>
                      <span className={`inline-flex px-3 py-1 rounded-full text-xs font-semibold border ${status?.color}`}>
                        {status?.label}
                      </span>
                      {activity.status === 'pending' && (
                        <button
                          onClick={() => handleMarkComplete(activity.id)}
                          className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-all text-sm font-medium"
                        >
                          Complete
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {showAddModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50 backdrop-blur-sm">
            <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
              <div className="p-8 border-b border-gray-200">
                <div className="flex items-center justify-between">
                  <h2 className="text-3xl font-bold text-gray-900">Create New Activity</h2>
                  <button
                    onClick={() => setShowAddModal(false)}
                    className="text-gray-400 hover:text-gray-600 transition-colors"
                  >
                    <X className="w-6 h-6" />
                  </button>
                </div>
              </div>

              <div className="p-8 space-y-6">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Customer <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={newActivity.customer_id}
                    onChange={(e) => setNewActivity({ ...newActivity, customer_id: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="">Select Customer</option>
                    {customers.map((customer) => (
                      <option key={customer.id} value={customer.id}>
                        {customer.name} {customer.company ? `(${customer.company})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">Type</label>
                    <select
                      value={newActivity.type}
                      onChange={(e) => setNewActivity({ ...newActivity, type: e.target.value })}
                      className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    >
                      {activityTypes.map(type => (
                        <option key={type.value} value={type.value}>{type.label}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">Priority</label>
                    <select
                      value={newActivity.priority}
                      onChange={(e) => setNewActivity({ ...newActivity, priority: e.target.value })}
                      className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    >
                      {priorities.map(priority => (
                        <option key={priority.value} value={priority.value}>{priority.label}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Subject <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={newActivity.subject}
                    onChange={(e) => setNewActivity({ ...newActivity, subject: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="Activity subject"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Description</label>
                  <textarea
                    value={newActivity.description}
                    onChange={(e) => setNewActivity({ ...newActivity, description: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    rows={4}
                    placeholder="Detailed description"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">Due Date</label>
                    <input
                      type="datetime-local"
                      value={newActivity.due_date}
                      onChange={(e) => setNewActivity({ ...newActivity, due_date: e.target.value })}
                      className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">Status</label>
                    <select
                      value={newActivity.status}
                      onChange={(e) => setNewActivity({ ...newActivity, status: e.target.value })}
                      className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    >
                      {statuses.map(status => (
                        <option key={status.value} value={status.value}>{status.label}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="p-8 border-t border-gray-200 flex justify-end space-x-4">
                <button
                  onClick={() => setShowAddModal(false)}
                  className="px-6 py-3 border border-gray-300 rounded-xl hover:bg-gray-50 transition-all font-medium"
                >
                  Cancel
                </button>
                <button
                  onClick={handleAddActivity}
                  className="px-6 py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-xl hover:from-blue-700 hover:to-blue-800 transition-all font-medium shadow-lg"
                >
                  Create Activity
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
