import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Mail, Phone, Calendar, FileText, CheckCircle2, TrendingUp, User, MessageSquare, AlertCircle } from 'lucide-react';

interface TimelineActivity {
  id: string;
  activity_type: string;
  title: string;
  description: string;
  metadata: any;
  created_at: string;
  user_id: string;
}

interface ActivityTimelineProps {
  customerId: string;
  tenantId: string;
}

const ACTIVITY_ICONS: Record<string, React.ReactNode> = {
  'Note': <MessageSquare className="w-5 h-5 text-blue-600" />,
  'Call': <Phone className="w-5 h-5 text-green-600" />,
  'Meeting': <Calendar className="w-5 h-5 text-purple-600" />,
  'Email': <Mail className="w-5 h-5 text-orange-600" />,
  'Task': <CheckCircle2 className="w-5 h-5 text-teal-600" />,
  'Deal': <TrendingUp className="w-5 h-5 text-indigo-600" />,
  'Status Change': <AlertCircle className="w-5 h-5 text-yellow-600" />,
  'Customer Created': <User className="w-5 h-5 text-gray-600" />,
  'Customer Updated': <FileText className="w-5 h-5 text-gray-600" />,
};

const ACTIVITY_COLORS: Record<string, string> = {
  'Note': 'bg-blue-100 border-blue-200',
  'Call': 'bg-green-100 border-green-200',
  'Meeting': 'bg-purple-100 border-purple-200',
  'Email': 'bg-orange-100 border-orange-200',
  'Task': 'bg-teal-100 border-teal-200',
  'Deal': 'bg-indigo-100 border-indigo-200',
  'Status Change': 'bg-yellow-100 border-yellow-200',
  'Customer Created': 'bg-gray-100 border-gray-200',
  'Customer Updated': 'bg-gray-100 border-gray-200',
};

export default function ActivityTimeline({ customerId, tenantId }: ActivityTimelineProps) {
  const [activities, setActivities] = useState<TimelineActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>('all');

  useEffect(() => {
    fetchActivities();
  }, [customerId, tenantId, filter]);

  const fetchActivities = async () => {
    try {
      let query = supabase
        .from('saforce_timeline')
        .select('*')
        .eq('customer_id', customerId)
        .eq('tenant_id', tenantId)
        .order('created_at', { ascending: false });

      if (filter !== 'all') {
        query = query.eq('activity_type', filter);
      }

      const { data, error } = await query;

      if (error) throw error;
      setActivities(data || []);
    } catch (error) {
      console.error('Error fetching activities:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

    if (diffInSeconds < 60) return 'Just now';
    if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)} minutes ago`;
    if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)} hours ago`;
    if (diffInSeconds < 604800) return `${Math.floor(diffInSeconds / 86400)} days ago`;

    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="text-gray-600">Loading timeline...</div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 mb-4">
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="px-4 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        >
          <option value="all">All Activities</option>
          <option value="Note">Notes</option>
          <option value="Call">Calls</option>
          <option value="Meeting">Meetings</option>
          <option value="Email">Emails</option>
          <option value="Task">Tasks</option>
          <option value="Deal">Deals</option>
          <option value="Status Change">Status Changes</option>
        </select>
      </div>

      <div className="relative">
        <div className="absolute left-6 top-0 bottom-0 w-0.5 bg-gray-200"></div>

        <div className="space-y-6">
          {activities.map((activity, index) => (
            <div key={activity.id} className="relative flex gap-4">
              <div className={`flex-shrink-0 w-12 h-12 rounded-full flex items-center justify-center border-2 bg-white z-10 ${ACTIVITY_COLORS[activity.activity_type]}`}>
                {ACTIVITY_ICONS[activity.activity_type] || <FileText className="w-5 h-5 text-gray-600" />}
              </div>

              <div className="flex-1 pb-8">
                <div className="bg-white rounded-lg border border-gray-200 p-4 shadow-sm hover:shadow-md transition">
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <h4 className="font-semibold text-gray-900">{activity.title}</h4>
                      <p className="text-xs text-gray-500 mt-1">{formatDate(activity.created_at)}</p>
                    </div>
                    <span className={`text-xs px-2 py-1 rounded-full border ${ACTIVITY_COLORS[activity.activity_type]}`}>
                      {activity.activity_type}
                    </span>
                  </div>

                  {activity.description && (
                    <p className="text-sm text-gray-600 mt-2">{activity.description}</p>
                  )}

                  {activity.metadata && Object.keys(activity.metadata).length > 0 && (
                    <div className="mt-3 pt-3 border-t border-gray-100">
                      <div className="flex flex-wrap gap-2">
                        {activity.metadata.priority && (
                          <span className="text-xs bg-gray-100 px-2 py-1 rounded">
                            Priority: {activity.metadata.priority}
                          </span>
                        )}
                        {activity.metadata.status && (
                          <span className="text-xs bg-gray-100 px-2 py-1 rounded">
                            Status: {activity.metadata.status}
                          </span>
                        )}
                        {activity.metadata.amount && (
                          <span className="text-xs bg-gray-100 px-2 py-1 rounded">
                            Amount: ${activity.metadata.amount}
                          </span>
                        )}
                        {activity.metadata.due_date && (
                          <span className="text-xs bg-gray-100 px-2 py-1 rounded">
                            Due: {new Date(activity.metadata.due_date).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}

          {activities.length === 0 && (
            <div className="text-center py-12 text-gray-500">
              <FileText className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <p>No activities yet</p>
              <p className="text-sm mt-1">Start by creating a task, sending an email, or adding a note</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}