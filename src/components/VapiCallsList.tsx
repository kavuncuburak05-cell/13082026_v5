import { useState, useEffect } from 'react';
import { Clock, Phone, DollarSign, FileText, Volume2, X, Calendar, Bot, ChevronLeft, ChevronRight } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface VapiCall {
  id: string;
  assistantId: string;
  phoneNumberId?: string;
  customerId?: string;
  type: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  startedAt?: string;
  endedAt?: string;
  cost?: number;
  costBreakdown?: {
    transport?: number;
    stt?: number;
    llm?: number;
    tts?: number;
    vapi?: number;
    total?: number;
  };
  analysis?: {
    summary?: string;
    structuredData?: any;
    successEvaluation?: string;
  };
  artifact?: {
    messages?: Array<{
      role: string;
      message: string;
      time: number;
    }>;
    recordingUrl?: string;
    stereoRecordingUrl?: string;
    transcript?: string;
  };
  phoneNumber?: {
    number: string;
  };
  customer?: {
    number: string;
    name?: string;
  };
}

interface VapiCallsListProps {
  calls: VapiCall[];
  language: 'tr' | 'en';
  selectedAgentId?: string;
  vapiAssistantNames?: Record<string, string>;
}

const ITEMS_PER_PAGE = 10;

export function VapiCallsList({ calls, language, selectedAgentId = 'all', vapiAssistantNames: externalNames = {} }: VapiCallsListProps) {
  const [selectedCall, setSelectedCall] = useState<VapiCall | null>(null);
  const [assistantNames, setAssistantNames] = useState<Record<string, string>>({});
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    loadAssistantNames();
    setCurrentPage(1);
  }, [calls, selectedAgentId]);

  const loadAssistantNames = async () => {
    const assistantIds = [...new Set(calls.map(call => call.assistantId))];
    if (assistantIds.length === 0) return;

    try {
      const { data, error } = await supabase
        .from('ai_agents')
        .select('vapi_assistant_id, name')
        .in('vapi_assistant_id', assistantIds);

      if (error) throw error;

      const nameMap: Record<string, string> = { ...externalNames };
      data?.forEach(agent => {
        if (agent.vapi_assistant_id) {
          nameMap[agent.vapi_assistant_id] = agent.name;
        }
      });
      setAssistantNames(nameMap);
    } catch (error) {
      console.error('Error loading assistant names:', error);
      setAssistantNames({ ...externalNames });
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleString(language === 'tr' ? 'tr-TR' : 'en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatDuration = (startedAt?: string, endedAt?: string) => {
    if (!startedAt || !endedAt) return 'N/A';
    const start = new Date(startedAt).getTime();
    const end = new Date(endedAt).getTime();
    const seconds = Math.floor((end - start) / 1000);
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
  };

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'ended':
        return 'bg-green-100 text-green-800';
      case 'in-progress':
        return 'bg-yellow-100 text-yellow-800';
      case 'queued':
        return 'bg-blue-100 text-blue-800';
      case 'failed':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusText = (status: string) => {
    if (language === 'tr') {
      switch (status.toLowerCase()) {
        case 'ended':
          return 'Tamamlandı';
        case 'in-progress':
          return 'Devam Ediyor';
        case 'queued':
          return 'Beklemede';
        case 'failed':
          return 'Başarısız';
        default:
          return status;
      }
    }
    return status;
  };

  const filteredCalls = selectedAgentId === 'all'
    ? calls
    : calls.filter(call => call.assistantId === selectedAgentId);

  const totalPages = Math.ceil(filteredCalls.length / ITEMS_PER_PAGE);
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const endIndex = startIndex + ITEMS_PER_PAGE;
  const paginatedCalls = filteredCalls.slice(startIndex, endIndex);

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (filteredCalls.length === 0) {
    return (
      <div className="text-center py-12">
        <Phone className="w-16 h-16 text-gray-300 mx-auto mb-4" />
        <p className="text-gray-500">
          {language === 'tr' ? 'Henüz arama kaydı yok' : 'No call records yet'}
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-4">
        {paginatedCalls.map((call) => (
          <div
            key={call.id}
            className="bg-white border border-gray-200 rounded-xl p-6 hover:shadow-lg transition-all cursor-pointer"
            onClick={() => setSelectedCall(call)}
          >
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-2">
                  <Bot className="w-5 h-5 text-green-600" />
                  <span className="font-semibold text-gray-900">
                    {assistantNames[call.assistantId] || (language === 'tr' ? 'Asistan' : 'Assistant')}
                  </span>
                  <span className={`px-3 py-1 rounded-full text-xs font-semibold ${getStatusColor(call.status)}`}>
                    {getStatusText(call.status)}
                  </span>
                </div>

                {(call.customer?.number || call.phoneNumber?.number) && (
                  <div className="flex items-center gap-2 text-sm text-gray-600 mb-2">
                    <Phone className="w-4 h-4" />
                    <span>{call.customer?.number || call.phoneNumber?.number}</span>
                  </div>
                )}

                <div className="grid grid-cols-3 gap-4 mt-4 text-sm">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-gray-400" />
                    <span className="text-gray-600">{formatDate(call.createdAt)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-gray-400" />
                    <span className="text-gray-600">{formatDuration(call.startedAt, call.endedAt)}</span>
                  </div>
                  {call.cost !== undefined && (
                    <div className="flex items-center gap-2">
                      <DollarSign className="w-4 h-4 text-gray-400" />
                      <span className="text-gray-600">${call.cost.toFixed(4)}</span>
                    </div>
                  )}
                </div>

                {call.analysis?.summary && (
                  <div className="mt-3 text-sm text-gray-600 line-clamp-2">
                    {call.analysis.summary}
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="mt-8 flex items-center justify-between border-t border-gray-200 pt-6">
          <div className="text-sm text-gray-600">
            {language === 'tr'
              ? `${startIndex + 1}-${Math.min(endIndex, filteredCalls.length)} arası gösteriliyor (Toplam ${filteredCalls.length})`
              : `Showing ${startIndex + 1}-${Math.min(endIndex, filteredCalls.length)} of ${filteredCalls.length}`
            }
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => handlePageChange(currentPage - 1)}
              disabled={currentPage === 1}
              className="p-2 rounded-lg border border-gray-300 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              aria-label={language === 'tr' ? 'Önceki sayfa' : 'Previous page'}
            >
              <ChevronLeft className="w-5 h-5 text-gray-600" />
            </button>

            <div className="flex items-center gap-1">
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => {
                const isCurrentPage = page === currentPage;
                const showPage =
                  page === 1 ||
                  page === totalPages ||
                  (page >= currentPage - 1 && page <= currentPage + 1);

                if (!showPage) {
                  if (page === currentPage - 2 || page === currentPage + 2) {
                    return (
                      <span key={page} className="px-2 text-gray-400">
                        ...
                      </span>
                    );
                  }
                  return null;
                }

                return (
                  <button
                    key={page}
                    onClick={() => handlePageChange(page)}
                    className={`min-w-[40px] h-10 px-3 rounded-lg font-medium transition-all ${
                      isCurrentPage
                        ? 'bg-gradient-to-r from-green-600 to-teal-600 text-white shadow-lg'
                        : 'border border-gray-300 text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    {page}
                  </button>
                );
              })}
            </div>

            <button
              onClick={() => handlePageChange(currentPage + 1)}
              disabled={currentPage === totalPages}
              className="p-2 rounded-lg border border-gray-300 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              aria-label={language === 'tr' ? 'Sonraki sayfa' : 'Next page'}
            >
              <ChevronRight className="w-5 h-5 text-gray-600" />
            </button>
          </div>
        </div>
      )}

      {selectedCall && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50"
          onClick={() => setSelectedCall(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 border-b border-gray-200 bg-gradient-to-r from-green-50 to-teal-50">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
                    <Bot className="w-7 h-7 text-green-600" />
                    {assistantNames[selectedCall.assistantId] || (language === 'tr' ? 'Arama Detayları' : 'Call Details')}
                  </h2>
                  <div className="flex items-center gap-4 mt-2">
                    {(selectedCall.customer?.number || selectedCall.phoneNumber?.number) && (
                      <p className="text-gray-600 flex items-center gap-2">
                        <Phone className="w-4 h-4" />
                        {selectedCall.customer?.number || selectedCall.phoneNumber?.number}
                      </p>
                    )}
                    <p className="text-xs text-gray-500">
                      ID: {selectedCall.id.substring(0, 8)}...
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedCall(null)}
                  className="text-gray-400 hover:text-gray-600 p-2 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>
            </div>

            <div className="p-8 space-y-6">
              {/* Assistant Info */}
              <div className="bg-gradient-to-r from-green-50 to-teal-50 rounded-xl p-6 border-2 border-green-200">
                <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                  <Bot className="w-5 h-5 text-green-600" />
                  {language === 'tr' ? 'Asistan Bilgileri' : 'Assistant Information'}
                </h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <div className="text-sm text-gray-600 mb-1">{language === 'tr' ? 'Asistan Adı' : 'Assistant Name'}</div>
                    <div className="text-base font-semibold text-gray-900">
                      {assistantNames[selectedCall.assistantId] || (language === 'tr' ? 'İsimsiz Asistan' : 'Unnamed Assistant')}
                    </div>
                  </div>
                  <div>
                    <div className="text-sm text-gray-600 mb-1">{language === 'tr' ? 'Asistan ID' : 'Assistant ID'}</div>
                    <div className="text-xs font-mono text-gray-700 bg-white px-2 py-1 rounded">
                      {selectedCall.assistantId}
                    </div>
                  </div>
                </div>
              </div>

              {/* Status & Info */}
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-gray-50 rounded-xl p-4">
                  <div className="text-sm text-gray-600 mb-1">{language === 'tr' ? 'Durum' : 'Status'}</div>
                  <div className={`inline-block px-3 py-1 rounded-full text-sm font-semibold ${getStatusColor(selectedCall.status)}`}>
                    {getStatusText(selectedCall.status)}
                  </div>
                </div>
                <div className="bg-gray-50 rounded-xl p-4">
                  <div className="text-sm text-gray-600 mb-1">{language === 'tr' ? 'Süre' : 'Duration'}</div>
                  <div className="text-lg font-semibold text-gray-900">
                    {formatDuration(selectedCall.startedAt, selectedCall.endedAt)}
                  </div>
                </div>
              </div>

              {/* Cost Breakdown */}
              {selectedCall.costBreakdown && (
                <div className="bg-gradient-to-br from-blue-50 to-cyan-50 rounded-xl p-6">
                  <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                    <DollarSign className="w-5 h-5 text-blue-600" />
                    {language === 'tr' ? 'Maliyet Dağılımı' : 'Cost Breakdown'}
                  </h3>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                    {selectedCall.costBreakdown.transport !== undefined && (
                      <div>
                        <div className="text-sm text-gray-600">Transport</div>
                        <div className="text-lg font-semibold text-gray-900">${selectedCall.costBreakdown.transport.toFixed(4)}</div>
                      </div>
                    )}
                    {selectedCall.costBreakdown.stt !== undefined && (
                      <div>
                        <div className="text-sm text-gray-600">STT</div>
                        <div className="text-lg font-semibold text-gray-900">${selectedCall.costBreakdown.stt.toFixed(4)}</div>
                      </div>
                    )}
                    {selectedCall.costBreakdown.llm !== undefined && (
                      <div>
                        <div className="text-sm text-gray-600">LLM</div>
                        <div className="text-lg font-semibold text-gray-900">${selectedCall.costBreakdown.llm.toFixed(4)}</div>
                      </div>
                    )}
                    {selectedCall.costBreakdown.tts !== undefined && (
                      <div>
                        <div className="text-sm text-gray-600">TTS</div>
                        <div className="text-lg font-semibold text-gray-900">${selectedCall.costBreakdown.tts.toFixed(4)}</div>
                      </div>
                    )}
                    {selectedCall.costBreakdown.vapi !== undefined && (
                      <div>
                        <div className="text-sm text-gray-600">VAPI</div>
                        <div className="text-lg font-semibold text-gray-900">${selectedCall.costBreakdown.vapi.toFixed(4)}</div>
                      </div>
                    )}
                    {selectedCall.costBreakdown.total !== undefined && (
                      <div className="col-span-2 md:col-span-3 border-t border-blue-200 pt-3 mt-2">
                        <div className="text-sm text-gray-600">{language === 'tr' ? 'Toplam' : 'Total'}</div>
                        <div className="text-xl font-bold text-blue-600">${selectedCall.costBreakdown.total.toFixed(4)}</div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Analysis Summary */}
              {selectedCall.analysis?.summary && (
                <div className="bg-gray-50 rounded-xl p-6">
                  <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                    <FileText className="w-5 h-5 text-gray-600" />
                    {language === 'tr' ? 'Özet' : 'Summary'}
                  </h3>
                  <p className="text-gray-700 leading-relaxed">{selectedCall.analysis.summary}</p>
                </div>
              )}

              {/* Transcript */}
              {selectedCall.artifact?.messages && selectedCall.artifact.messages.length > 0 && (
                <div className="bg-white border-2 border-gray-200 rounded-xl p-6">
                  <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                    <FileText className="w-5 h-5 text-gray-600" />
                    {language === 'tr' ? 'Görüşme Kaydı' : 'Transcript'}
                  </h3>
                  <div className="space-y-3 max-h-96 overflow-y-auto">
                    {selectedCall.artifact.messages.map((msg, idx) => (
                      <div
                        key={idx}
                        className={`p-4 rounded-lg ${
                          msg.role === 'assistant'
                            ? 'bg-blue-50 border-l-4 border-blue-500'
                            : 'bg-gray-50 border-l-4 border-gray-500'
                        }`}
                      >
                        <div className="text-xs font-semibold text-gray-600 mb-1">
                          {msg.role === 'assistant' ? (language === 'tr' ? 'Asistan' : 'Assistant') : (language === 'tr' ? 'Kullanıcı' : 'User')}
                        </div>
                        <div className="text-gray-900">{msg.message}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Recording */}
              {selectedCall.artifact?.recordingUrl && (
                <div className="bg-gradient-to-r from-purple-50 to-pink-50 rounded-xl p-6">
                  <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                    <Volume2 className="w-5 h-5 text-purple-600" />
                    {language === 'tr' ? 'Ses Kaydı' : 'Audio Recording'}
                  </h3>
                  <audio controls className="w-full" src={selectedCall.artifact.recordingUrl}>
                    {language === 'tr' ? 'Tarayıcınız ses çalmayı desteklemiyor.' : 'Your browser does not support audio playback.'}
                  </audio>
                </div>
              )}
            </div>

            <div className="p-6 border-t border-gray-200 bg-gray-50">
              <button
                onClick={() => setSelectedCall(null)}
                className="w-full px-4 py-3 bg-gradient-to-r from-green-600 to-teal-600 text-white rounded-xl hover:from-green-700 hover:to-teal-700 transition-all font-semibold shadow-lg"
              >
                {language === 'tr' ? 'Kapat' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
