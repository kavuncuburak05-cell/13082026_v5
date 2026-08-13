import { useState, useEffect } from 'react';
import { Brain, TrendingUp, MessageSquare, Users, Activity, PieChart, BarChart3, Download, RefreshCw, Sparkles, FileText, Clock, Target, AlertCircle, CheckCircle, XCircle, Award, Zap, TrendingDown, Minus, Star, Shield, Timer, Info } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';

interface Agent {
  id: string;
  name: string;
  name_tr?: string | null;
}

interface ConversationLog {
  id: string;
  agent_id: string;
  agent_name: string;
  agent_name_tr?: string | null;
  transcript?: string | null;
  call_successful: string;
  call_duration_secs: number;
  start_time_unix_secs: number;
  phone_number?: string | null;
  customer_number?: string | null;
  platform?: string | null;
}

interface AnalysisResult {
  summary: string;
  totalConversations: number;
  successRate: number;
  avgDuration: number;
  topics: {
    name: string;
    count: number;
    sentiment: 'positive' | 'neutral' | 'negative';
    examples: string[];
  }[];
  commonQuestions: {
    question: string;
    frequency: number;
  }[];
  customerSentiment: {
    positive: number;
    neutral: number;
    negative: number;
  };
  insights: string[];
  recommendations: string[];
  qualityScore?: number;
  responseQuality?: {
    clarity: number;
    professionalism: number;
    helpfulness: number;
    efficiency: number;
  };
  performanceMetrics?: {
    avgResponseTime: number;
    resolutionRate: number;
    customerSatisfaction: number;
  };
  trendingIssues?: {
    issue: string;
    count: number;
    trend: 'up' | 'down' | 'stable';
  }[];
}

export function SAIAnalytics() {
  const { language } = useLanguage();
  const { userProfile } = useAuth();
  const [agents, setAgents] = useState<Agent[]>([]);
  const [selectedAgent, setSelectedAgent] = useState<string>('');
  const [conversations, setConversations] = useState<ConversationLog[]>([]);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string>('');

  useEffect(() => {
    loadAgents();
  }, []);

  useEffect(() => {
    if (selectedAgent) {
      loadConversations();
    }
  }, [selectedAgent]);

  const loadAgents = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        console.error('User not authenticated');
        return;
      }

      const { data: profile } = await supabase
        .from('user_profiles')
        .select('tenant_id')
        .eq('id', user.id)
        .maybeSingle();

      if (!profile?.tenant_id) {
        console.error('Tenant not found');
        return;
      }

      const { data, error } = await supabase
        .from('ai_agents')
        .select('id, name, name_tr')
        .eq('tenant_id', profile.tenant_id)
        .order('name');

      if (error) {
        console.error('Error loading agents:', error);
        return;
      }

      setAgents(data || []);
    } catch (err) {
      console.error('Error loading agents:', err);
    }
  };

  const loadConversations = async () => {
    try {
      setLoading(true);
      setError('');

      const { data, error } = await supabase
        .from('conversation_logs')
        .select('*')
        .eq('agent_id', selectedAgent)
        .order('start_time_unix_secs', { ascending: false });

      if (error) throw error;
      setConversations(data || []);
    } catch (err) {
      console.error('Error loading conversations:', err);
      setError(language === 'tr' ? 'Konuşmalar yüklenirken hata oluştu' : 'Error loading conversations');
    } finally {
      setLoading(false);
    }
  };

  const analyzeConversations = async () => {
    if (conversations.length === 0) {
      setError(language === 'tr' ? 'Analiz için konuşma bulunamadı' : 'No conversations found for analysis');
      return;
    }

    try {
      setAnalyzing(true);
      setError('');

      const conversationsWithTranscript = conversations.filter(c => c.transcript && c.transcript.trim().length > 0);

      if (conversationsWithTranscript.length === 0) {
        setError(language === 'tr' ? 'Analiz için transcript bulunamadı' : 'No transcripts found for analysis');
        setAnalyzing(false);
        return;
      }

      const transcripts = conversationsWithTranscript.map(c => c.transcript).join('\n\n---\n\n');

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('User not authenticated');

      const { data: profile } = await supabase
        .from('user_profiles')
        .select('tenant_id')
        .eq('id', user.id)
        .maybeSingle();

      if (!profile?.tenant_id) throw new Error('Tenant not found');

      const { data: tenant, error: tenantError } = await supabase
        .from('tenants')
        .select('groq_api_key, openai_api_key, gemini_api_key')
        .eq('id', profile.tenant_id)
        .maybeSingle();

      console.log('Tenant data:', tenant);
      console.log('Tenant error:', tenantError);
      console.log('Groq API Key exists:', !!tenant?.groq_api_key);
      console.log('OpenAI API Key exists:', !!tenant?.openai_api_key);
      console.log('Gemini API Key exists:', !!tenant?.gemini_api_key);

      const apiKey = tenant?.groq_api_key || tenant?.openai_api_key || tenant?.gemini_api_key;

      if (!apiKey) {
        setError(language === 'tr'
          ? 'AI analizi için API anahtarı bulunamadı. Lütfen API Yönetimi\'nden API anahtarınızı ekleyin.'
          : 'No AI API key found. Please add your API key in API Management.');
        setAnalyzing(false);
        return;
      }

      let analysisText = '';

      if (tenant?.groq_api_key) {
        try {
          const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${tenant.groq_api_key}`
            },
            body: JSON.stringify({
              model: 'llama-3.3-70b-versatile',
              messages: [
                {
                  role: 'system',
                  content: `You are an expert customer experience analyst. Analyze the conversation transcripts and provide a detailed JSON report in ${language === 'tr' ? 'Turkish' : 'English'} with the following structure:
{
  "summary": "Brief overview of all conversations",
  "topics": [{"name": "topic name", "count": number, "sentiment": "positive/neutral/negative", "examples": ["example1", "example2"]}],
  "commonQuestions": [{"question": "question text", "frequency": number}],
  "customerSentiment": {"positive": number, "neutral": number, "negative": number},
  "insights": ["insight1", "insight2"],
  "recommendations": ["recommendation1", "recommendation2"],
  "qualityScore": number (0-100, overall conversation quality),
  "responseQuality": {"clarity": number (0-100), "professionalism": number (0-100), "helpfulness": number (0-100), "efficiency": number (0-100)},
  "performanceMetrics": {"avgResponseTime": number (seconds), "resolutionRate": number (0-100), "customerSatisfaction": number (0-100)},
  "trendingIssues": [{"issue": "issue description", "count": number, "trend": "up/down/stable"}]
}`
                },
                {
                  role: 'user',
                  content: `Analyze these customer service conversations and extract key insights:\n\n${transcripts.slice(0, 15000)}`
                }
              ],
              temperature: 0.7,
              max_tokens: 2000
            })
          });

          if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            console.error('Groq API Error:', errorData);
            throw new Error(`Groq API error: ${response.status} - ${errorData.error?.message || 'Unknown error'}`);
          }
          const result = await response.json();
          analysisText = result.choices[0].message.content;
        } catch (groqError) {
          console.error('Groq API failed, trying OpenAI or Gemini...', groqError);
          if (tenant?.openai_api_key) {
            const response = await fetch('https://api.openai.com/v1/chat/completions', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${tenant.openai_api_key}`
              },
              body: JSON.stringify({
                model: 'gpt-4o-mini',
                messages: [
                  {
                    role: 'system',
                    content: `You are an expert customer experience analyst. Analyze the conversation transcripts and provide a detailed JSON report in ${language === 'tr' ? 'Turkish' : 'English'}.`
                  },
                  {
                    role: 'user',
                    content: `Analyze these conversations and provide a JSON with: summary, topics (name, count, sentiment, examples), commonQuestions (question, frequency), customerSentiment (positive, neutral, negative percentages), insights, recommendations, qualityScore (0-100), responseQuality (clarity, professionalism, helpfulness, efficiency each 0-100), performanceMetrics (avgResponseTime in seconds, resolutionRate 0-100, customerSatisfaction 0-100), trendingIssues (issue, count, trend):\n\n${transcripts.slice(0, 15000)}`
                  }
                ],
                temperature: 0.7,
                max_tokens: 2000
              })
            });
            if (!response.ok) throw new Error('OpenAI API request failed');
            const result = await response.json();
            analysisText = result.choices[0].message.content;
          } else if (tenant?.gemini_api_key) {
            try {
              const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-latest:generateContent?key=${tenant.gemini_api_key}`, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                  contents: [{
                    parts: [{
                      text: `You are an expert customer experience analyst. Analyze these conversation transcripts and provide a detailed JSON report in ${language === 'tr' ? 'Turkish' : 'English'} with: summary, topics (name, count, sentiment, examples), commonQuestions (question, frequency), customerSentiment (positive, neutral, negative percentages), insights, recommendations, qualityScore (0-100), responseQuality (clarity, professionalism, helpfulness, efficiency each 0-100), performanceMetrics (avgResponseTime in seconds, resolutionRate 0-100, customerSatisfaction 0-100), trendingIssues (issue, count, trend).\n\nConversations:\n${transcripts.slice(0, 15000)}`
                    }]
                  }],
                  generationConfig: {
                    temperature: 0.7,
                    maxOutputTokens: 2048
                  }
                })
              });
              if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                console.error('Gemini API Error:', errorData);
                throw new Error(`Gemini API error: ${response.status}`);
              }
              const result = await response.json();
              analysisText = result.candidates[0].content.parts[0].text;
            } catch (geminiError) {
              console.error('All AI APIs failed:', geminiError);
              throw new Error(language === 'tr'
                ? 'Tüm AI API\'leri başarısız oldu. Lütfen API anahtarlarınızı kontrol edin veya daha sonra tekrar deneyin.'
                : 'All AI APIs failed. Please check your API keys or try again later.');
            }
          } else {
            throw groqError;
          }
        }
      } else if (tenant?.openai_api_key) {
        const response = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${tenant.openai_api_key}`
          },
          body: JSON.stringify({
            model: 'gpt-4o-mini',
            messages: [
              {
                role: 'system',
                content: `You are an expert customer experience analyst. Analyze the conversation transcripts and provide a detailed JSON report in ${language === 'tr' ? 'Turkish' : 'English'}.`
              },
              {
                role: 'user',
                content: `Analyze these conversations and provide a JSON with: summary, topics (name, count, sentiment, examples), commonQuestions (question, frequency), customerSentiment (positive, neutral, negative percentages), insights, recommendations, qualityScore (0-100), responseQuality (clarity, professionalism, helpfulness, efficiency each 0-100), performanceMetrics (avgResponseTime in seconds, resolutionRate 0-100, customerSatisfaction 0-100), trendingIssues (issue, count, trend):\n\n${transcripts.slice(0, 15000)}`
              }
            ],
            temperature: 0.7,
            max_tokens: 2000
          })
        });

        if (!response.ok) throw new Error('OpenAI API request failed');
        const result = await response.json();
        analysisText = result.choices[0].message.content;
      } else if (tenant?.gemini_api_key) {
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-latest:generateContent?key=${tenant.gemini_api_key}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            contents: [{
              parts: [{
                text: `You are an expert customer experience analyst. Analyze these conversation transcripts and provide a detailed JSON report in ${language === 'tr' ? 'Turkish' : 'English'} with: summary, topics (name, count, sentiment, examples), commonQuestions (question, frequency), customerSentiment (positive, neutral, negative percentages), insights, recommendations, qualityScore (0-100), responseQuality (clarity, professionalism, helpfulness, efficiency each 0-100), performanceMetrics (avgResponseTime in seconds, resolutionRate 0-100, customerSatisfaction 0-100), trendingIssues (issue, count, trend).\n\nConversations:\n${transcripts.slice(0, 15000)}`
              }]
            }],
            generationConfig: {
              temperature: 0.7,
              maxOutputTokens: 2048
            }
          })
        });

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          console.error('Gemini API Error:', errorData);
          throw new Error(`Gemini API error: ${response.status}`);
        }
        const result = await response.json();
        analysisText = result.candidates[0].content.parts[0].text;
      }

      let parsedResult;
      try {
        const jsonMatch = analysisText.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          parsedResult = JSON.parse(jsonMatch[0]);
        } else {
          throw new Error('No JSON found in response');
        }
      } catch (parseError) {
        console.error('JSON parse error:', parseError);
        parsedResult = {
          summary: analysisText,
          topics: [],
          commonQuestions: [],
          customerSentiment: { positive: 0, neutral: 0, negative: 0 },
          insights: [analysisText],
          recommendations: []
        };
      }

      const successfulCalls = conversations.filter(c => c.call_successful === 'success').length;
      const totalDuration = conversations.reduce((sum, c) => sum + c.call_duration_secs, 0);

      setAnalysisResult({
        ...parsedResult,
        totalConversations: conversations.length,
        successRate: conversations.length > 0 ? (successfulCalls / conversations.length) * 100 : 0,
        avgDuration: conversations.length > 0 ? totalDuration / conversations.length : 0
      });

    } catch (err) {
      console.error('Error analyzing conversations:', err);
      setError(language === 'tr' ? 'Analiz sırasında hata oluştu' : 'Error during analysis');
    } finally {
      setAnalyzing(false);
    }
  };

  const exportReport = () => {
    if (!analysisResult) return;

    const reportText = `
SAI ANALYTICS REPORT
Generated: ${new Date().toLocaleString()}
Agent: ${agents.find(a => a.id === selectedAgent)?.name || 'Unknown'}

SUMMARY
${analysisResult.summary}

STATISTICS
Total Conversations: ${analysisResult.totalConversations}
Success Rate: ${analysisResult.successRate.toFixed(1)}%
Average Duration: ${Math.floor(analysisResult.avgDuration / 60)}m ${Math.floor(analysisResult.avgDuration % 60)}s

TOPICS
${analysisResult.topics.map(t => `- ${t.name} (${t.count} times, ${t.sentiment})`).join('\n')}

COMMON QUESTIONS
${analysisResult.commonQuestions.map(q => `- ${q.question} (${q.frequency} times)`).join('\n')}

CUSTOMER SENTIMENT
Positive: ${analysisResult.customerSentiment.positive}%
Neutral: ${analysisResult.customerSentiment.neutral}%
Negative: ${analysisResult.customerSentiment.negative}%

INSIGHTS
${analysisResult.insights.map(i => `- ${i}`).join('\n')}

RECOMMENDATIONS
${analysisResult.recommendations.map(r => `- ${r}`).join('\n')}
    `;

    const blob = new Blob([reportText], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sai-analytics-${selectedAgent}-${new Date().getTime()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const selectedAgentName = agents.find(a => a.id === selectedAgent);
  const displayAgentName = language === 'tr' && selectedAgentName?.name_tr
    ? selectedAgentName.name_tr
    : selectedAgentName?.name || '';

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50">
      <div className="w-full px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Agent Selection */}
        <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-6">
          <div className="flex items-center gap-3 mb-4">
            <Users className="w-6 h-6 text-blue-600" />
            <h2 className="text-xl font-bold text-gray-900">
              {language === 'tr' ? 'AI Asistan Seçimi' : 'Select AI Agent'}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <select
                value={selectedAgent}
                onChange={(e) => setSelectedAgent(e.target.value)}
                className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-lg"
              >
                <option value="">
                  {language === 'tr' ? 'Bir asistan seçin...' : 'Select an agent...'}
                </option>
                {agents.map((agent) => (
                  <option key={agent.id} value={agent.id}>
                    {language === 'tr' && agent.name_tr ? agent.name_tr : agent.name}
                  </option>
                ))}
              </select>
            </div>

            <button
              onClick={analyzeConversations}
              disabled={!selectedAgent || loading || analyzing || conversations.length === 0}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-lg font-semibold transition-all shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {analyzing ? (
                <>
                  <RefreshCw className="w-5 h-5 animate-spin" />
                  {language === 'tr' ? 'Analiz Ediliyor...' : 'Analyzing...'}
                </>
              ) : (
                <>
                  <Sparkles className="w-5 h-5" />
                  {language === 'tr' ? 'AI ile Analiz Et' : 'Analyze with AI'}
                </>
              )}
            </button>
          </div>

          {selectedAgent && !loading && (
            <div className="mt-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
              <div className="flex items-start gap-2">
                <FileText className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
                <div className="text-sm text-blue-900">
                  <span className="font-semibold">
                    {conversations.length} {language === 'tr' ? 'konuşma bulundu' : 'conversations found'}
                  </span>
                  <span className="text-blue-700">
                    {' '}({conversations.filter(c => c.transcript).length} {language === 'tr' ? 'transcript mevcut' : 'transcripts available'})
                  </span>
                </div>
              </div>
            </div>
          )}


          {error && (
            <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-5 h-5 text-red-600 mt-0.5 flex-shrink-0" />
                <div className="flex-1">
                  <p className="text-sm text-red-900">{error}</p>
                  {error.includes('API anahtarı') || error.includes('API key') ? (
                    <a
                      href="/api-management"
                      className="text-sm text-blue-600 hover:text-blue-700 underline mt-2 inline-block font-medium"
                    >
                      {language === 'tr' ? '→ API Anahtarlarını Ekle' : '→ Add API Keys'}
                    </a>
                  ) : null}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Information Section - Shown when no analysis is performed yet */}
        {!analysisResult && !analyzing && (
          <div className="mt-8 space-y-6">
            <div className="bg-gradient-to-br from-blue-50 via-white to-blue-50 rounded-2xl shadow-lg border border-blue-200 p-8">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-12 h-12 bg-gradient-to-br from-blue-600 to-blue-700 rounded-xl flex items-center justify-center">
                  <Brain className="w-6 h-6 text-white" />
                </div>
                <h2 className="text-2xl font-bold text-gray-900">
                  {language === 'tr'
                    ? 'AI Destekli Müşteri Deneyimi Analizi'
                    : 'AI-Powered Customer Experience Analysis'}
                </h2>
              </div>

              <div className="space-y-6">
                <div className="flex items-start gap-4">
                  <div className="flex-shrink-0 w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                    <Target className="w-5 h-5 text-blue-600" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">
                      {language === 'tr'
                        ? '1. Müşteri İhtiyaçlarını Anında Tespit Edin'
                        : '1. Instantly Identify Customer Needs'}
                    </h3>
                    <p className="text-gray-600 leading-relaxed">
                      {language === 'tr'
                        ? 'AI analizimiz, binlerce konuşmayı saniyeler içinde tarayarak müşterilerinizin gerçek ihtiyaçlarını, beklentilerini ve sıkıntılı noktalarını ortaya çıkarır. Manuel analiz saatler sürerken, AI ile dakikalar içinde derinlemesine içgörüler elde edin.'
                        : 'Our AI analysis scans thousands of conversations in seconds to uncover your customers\' real needs, expectations, and pain points. While manual analysis takes hours, get deep insights in minutes with AI.'}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <div className="flex-shrink-0 w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                    <TrendingUp className="w-5 h-5 text-green-600" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">
                      {language === 'tr'
                        ? '2. Dönüşüm Oranlarınızı Artırın'
                        : '2. Increase Your Conversion Rates'}
                    </h3>
                    <p className="text-gray-600 leading-relaxed">
                      {language === 'tr'
                        ? 'Hangi konuşmaların satışa dönüştüğünü, hangi soruların en sık sorulduğunu ve müşteri yolculuğundaki kritik anları keşfedin. Veriye dayalı kararlarla satış stratejilerinizi optimize edin ve dönüşüm oranlarınızı %30\'a kadar artırın.'
                        : 'Discover which conversations convert to sales, which questions are most frequently asked, and critical moments in the customer journey. Optimize your sales strategies with data-driven decisions and increase conversion rates by up to 30%.'}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <div className="flex-shrink-0 w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
                    <Users className="w-5 h-5 text-purple-600" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">
                      {language === 'tr'
                        ? '3. Müşteri Memnuniyetini Maksimize Edin'
                        : '3. Maximize Customer Satisfaction'}
                    </h3>
                    <p className="text-gray-600 leading-relaxed">
                      {language === 'tr'
                        ? 'Sentiment analizi ile müşteri duygularını anlık olarak ölçün. Olumlu, nötr ve olumsuz etkileşimleri kategorize ederek hizmet kalitenizi sürekli iyileştirin. Memnuniyetsiz müşterileri tespit edip proaktif önlemler alın.'
                        : 'Measure customer emotions instantly with sentiment analysis. Categorize positive, neutral, and negative interactions to continuously improve service quality. Identify dissatisfied customers and take proactive measures.'}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <div className="flex-shrink-0 w-10 h-10 bg-amber-100 rounded-lg flex items-center justify-center">
                    <Award className="w-5 h-5 text-amber-600" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">
                      {language === 'tr'
                        ? '4. Ekip Performansını Ölçün ve Geliştirin'
                        : '4. Measure and Improve Team Performance'}
                    </h3>
                    <p className="text-gray-600 leading-relaxed">
                      {language === 'tr'
                        ? 'AI ajanlarınızın performansını detaylı metriklerle değerlendirin. Yanıt kalitesi, profesyonellik, yardımcı olma ve verimlilik skorlarını takip ederek sürekli iyileştirme sağlayın. En iyi uygulamaları tespit edip tüm ekibe yayın.'
                        : 'Evaluate your AI agents\' performance with detailed metrics. Track response quality, professionalism, helpfulness, and efficiency scores for continuous improvement. Identify best practices and spread them across the team.'}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <div className="flex-shrink-0 w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center">
                    <Zap className="w-5 h-5 text-red-600" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">
                      {language === 'tr'
                        ? '5. Trendleri Önceden Görün ve Hızlı Aksiyon Alın'
                        : '5. Foresee Trends and Take Quick Action'}
                    </h3>
                    <p className="text-gray-600 leading-relaxed">
                      {language === 'tr'
                        ? 'Ortaya çıkan sorunları ve trendleri gerçek zamanlı olarak tespit edin. Küçük problemler büyümeden önce müdahale edin. AI önerileri ile stratejik kararlar alın ve rakiplerinizin önünde kalın.'
                        : 'Detect emerging issues and trends in real-time. Intervene before small problems grow. Make strategic decisions with AI recommendations and stay ahead of competitors.'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-8 p-6 bg-gradient-to-r from-blue-600 to-blue-700 rounded-xl text-white">
                <div className="flex items-start gap-4">
                  <Sparkles className="w-6 h-6 flex-shrink-0 mt-1" />
                  <div>
                    <h4 className="text-lg font-bold mb-2">
                      {language === 'tr' ? 'Hemen Başlayın' : 'Get Started Now'}
                    </h4>
                    <p className="text-blue-100 leading-relaxed">
                      {language === 'tr'
                        ? 'Yukarıdan bir AI ajanı seçin ve "AI ile Analiz Et" butonuna tıklayın. Saniyeler içinde kapsamlı müşteri deneyimi raporu alın ve işletmenizi bir üst seviyeye taşıyın.'
                        : 'Select an AI agent above and click the "Analyze with AI" button. Get a comprehensive customer experience report in seconds and take your business to the next level.'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Analysis Results */}
        {analysisResult && (
          <>
            {/* Key Metrics */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">
                      {language === 'tr' ? 'Toplam Konuşma' : 'Total Conversations'}
                    </p>
                    <p className="text-3xl font-bold text-gray-900 mt-1">
                      {analysisResult.totalConversations}
                    </p>
                  </div>
                  <MessageSquare className="w-12 h-12 text-blue-600 opacity-20" />
                </div>
              </div>

              <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">
                      {language === 'tr' ? 'Başarı Oranı' : 'Success Rate'}
                    </p>
                    <p className="text-3xl font-bold text-green-600 mt-1">
                      {analysisResult.successRate.toFixed(1)}%
                    </p>
                  </div>
                  <TrendingUp className="w-12 h-12 text-green-600 opacity-20" />
                </div>
              </div>

              <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">
                      {language === 'tr' ? 'Ortalama Süre' : 'Avg Duration'}
                    </p>
                    <p className="text-3xl font-bold text-indigo-600 mt-1">
                      {Math.floor(analysisResult.avgDuration / 60)}:{String(Math.floor(analysisResult.avgDuration % 60)).padStart(2, '0')}
                    </p>
                  </div>
                  <Clock className="w-12 h-12 text-indigo-600 opacity-20" />
                </div>
              </div>

              <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">
                      {language === 'tr' ? 'Konu Sayısı' : 'Topics Found'}
                    </p>
                    <p className="text-3xl font-bold text-purple-600 mt-1">
                      {analysisResult.topics.length}
                    </p>
                  </div>
                  <Target className="w-12 h-12 text-purple-600 opacity-20" />
                </div>
              </div>
            </div>

            {/* Summary */}
            <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <Brain className="w-6 h-6 text-blue-600" />
                  <div>
                    <h3 className="text-xl font-bold text-gray-900">
                      {language === 'tr' ? 'AI Özeti' : 'AI Summary'}
                    </h3>
                    <p className="text-xs text-blue-600 mt-0.5">
                      {language === 'tr'
                        ? `${conversations.filter(c => c.transcript).length} konuşmanın ortak analizi`
                        : `Collective analysis of ${conversations.filter(c => c.transcript).length} conversations`}
                    </p>
                  </div>
                </div>
                <button
                  onClick={exportReport}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg font-semibold transition-all shadow-md hover:shadow-lg"
                >
                  <Download className="w-4 h-4" />
                  {language === 'tr' ? 'Raporu İndir' : 'Export Report'}
                </button>
              </div>
              <p className="text-gray-700 leading-relaxed">{analysisResult.summary}</p>
            </div>

            {/* Customer Sentiment */}
            <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-6">
              <div className="flex items-center gap-3 mb-6">
                <Activity className="w-6 h-6 text-indigo-600" />
                <h3 className="text-xl font-bold text-gray-900">
                  {language === 'tr' ? 'Müşteri Duygu Analizi' : 'Customer Sentiment'}
                </h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-lg p-6 border border-green-200">
                  <div className="flex items-center gap-3 mb-2">
                    <CheckCircle className="w-8 h-8 text-green-600" />
                    <div>
                      <p className="text-sm font-medium text-green-700">
                        {language === 'tr' ? 'Pozitif' : 'Positive'}
                      </p>
                      <p className="text-3xl font-bold text-green-900">
                        {analysisResult.customerSentiment.positive}%
                      </p>
                    </div>
                  </div>
                </div>

                <div className="bg-gradient-to-br from-gray-50 to-slate-50 rounded-lg p-6 border border-gray-200">
                  <div className="flex items-center gap-3 mb-2">
                    <Activity className="w-8 h-8 text-gray-600" />
                    <div>
                      <p className="text-sm font-medium text-gray-700">
                        {language === 'tr' ? 'Nötr' : 'Neutral'}
                      </p>
                      <p className="text-3xl font-bold text-gray-900">
                        {analysisResult.customerSentiment.neutral}%
                      </p>
                    </div>
                  </div>
                </div>

                <div className="bg-gradient-to-br from-red-50 to-rose-50 rounded-lg p-6 border border-red-200">
                  <div className="flex items-center gap-3 mb-2">
                    <XCircle className="w-8 h-8 text-red-600" />
                    <div>
                      <p className="text-sm font-medium text-red-700">
                        {language === 'tr' ? 'Negatif' : 'Negative'}
                      </p>
                      <p className="text-3xl font-bold text-red-900">
                        {analysisResult.customerSentiment.negative}%
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Topics and Questions */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Topics */}
              <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-6">
                <div className="flex items-center gap-3 mb-6">
                  <PieChart className="w-6 h-6 text-purple-600" />
                  <h3 className="text-xl font-bold text-gray-900">
                    {language === 'tr' ? 'Popüler Konular' : 'Popular Topics'}
                  </h3>
                </div>

                <div className="space-y-3 max-h-[600px] overflow-y-auto">
                  {analysisResult.topics.slice(0, 10).map((topic, index) => (
                    <div key={index} className="border-l-4 border-purple-500 pl-4 py-2">
                      <div className="flex items-center justify-between mb-1">
                        <h4 className="font-semibold text-gray-900">{topic.name}</h4>
                        <span className={`px-2 py-1 rounded-full text-xs font-semibold ${
                          topic.sentiment === 'positive' ? 'bg-green-100 text-green-700' :
                          topic.sentiment === 'negative' ? 'bg-red-100 text-red-700' :
                          'bg-gray-100 text-gray-700'
                        }`}>
                          {topic.sentiment}
                        </span>
                      </div>
                      <p className="text-sm text-gray-600">
                        {language === 'tr' ? 'Bahsedilme:' : 'Mentioned:'} {topic.count} {language === 'tr' ? 'kez' : 'times'}
                      </p>
                      {topic.examples && topic.examples.length > 0 && (
                        <p className="text-xs text-gray-500 mt-1 italic">"{topic.examples[0]}"</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Common Questions */}
              <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-6">
                <div className="flex items-center gap-3 mb-6">
                  <BarChart3 className="w-6 h-6 text-orange-600" />
                  <h3 className="text-xl font-bold text-gray-900">
                    {language === 'tr' ? 'Sık Sorulan Sorular' : 'Common Questions'}
                  </h3>
                </div>

                <div className="space-y-3 max-h-[600px] overflow-y-auto">
                  {analysisResult.commonQuestions.slice(0, 10).map((question, index) => (
                    <div key={index} className="border-l-4 border-orange-500 pl-4 py-2">
                      <p className="font-medium text-gray-900">{question.question}</p>
                      <p className="text-sm text-gray-600 mt-1">
                        {language === 'tr' ? 'Sıklık:' : 'Frequency:'} {question.frequency} {language === 'tr' ? 'kez' : 'times'}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Insights */}
            {analysisResult.insights && analysisResult.insights.length > 0 && (
              <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-6">
                <div className="flex items-center gap-3 mb-6">
                  <Sparkles className="w-6 h-6 text-cyan-600" />
                  <h3 className="text-xl font-bold text-gray-900">
                    {language === 'tr' ? 'Önemli İçgörüler' : 'Key Insights'}
                  </h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {analysisResult.insights.map((insight, index) => (
                    <div key={index} className="flex items-start gap-3 p-4 bg-cyan-50 border border-cyan-200 rounded-lg">
                      <CheckCircle className="w-5 h-5 text-cyan-600 mt-0.5 flex-shrink-0" />
                      <p className="text-sm text-gray-700">{insight}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Recommendations */}
            {analysisResult.recommendations && analysisResult.recommendations.length > 0 && (
              <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-6">
                <div className="flex items-center gap-3 mb-6">
                  <Target className="w-6 h-6 text-pink-600" />
                  <h3 className="text-xl font-bold text-gray-900">
                    {language === 'tr' ? 'Öneriler' : 'Recommendations'}
                  </h3>
                </div>

                <div className="space-y-3">
                  {analysisResult.recommendations.map((recommendation, index) => (
                    <div key={index} className="flex items-start gap-3 p-4 bg-pink-50 border border-pink-200 rounded-lg">
                      <Target className="w-5 h-5 text-pink-600 mt-0.5 flex-shrink-0" />
                      <p className="text-sm text-gray-700">{recommendation}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Quality Score */}
            {analysisResult.qualityScore !== undefined && (
              <div className="bg-gradient-to-br from-amber-50 to-yellow-50 rounded-xl shadow-lg border border-amber-200 p-6">
                <div className="flex items-center gap-3 mb-6">
                  <Award className="w-6 h-6 text-amber-600" />
                  <h3 className="text-xl font-bold text-gray-900">
                    {language === 'tr' ? 'Genel Kalite Skoru' : 'Overall Quality Score'}
                  </h3>
                </div>

                <div className="flex items-center justify-center mb-6">
                  <div className="relative">
                    <svg className="w-48 h-48 transform -rotate-90">
                      <circle
                        cx="96"
                        cy="96"
                        r="88"
                        stroke="#f3f4f6"
                        strokeWidth="12"
                        fill="none"
                      />
                      <circle
                        cx="96"
                        cy="96"
                        r="88"
                        stroke={analysisResult.qualityScore >= 80 ? '#10b981' : analysisResult.qualityScore >= 60 ? '#f59e0b' : '#ef4444'}
                        strokeWidth="12"
                        fill="none"
                        strokeDasharray={`${2 * Math.PI * 88}`}
                        strokeDashoffset={`${2 * Math.PI * 88 * (1 - analysisResult.qualityScore / 100)}`}
                        strokeLinecap="round"
                        className="transition-all duration-1000"
                      />
                    </svg>
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="text-center">
                        <div className="text-5xl font-bold text-gray-900">{analysisResult.qualityScore}</div>
                        <div className="text-sm text-gray-600 mt-1">{language === 'tr' ? 'Puan' : 'Score'}</div>
                      </div>
                    </div>
                  </div>
                </div>

                <p className="text-center text-gray-700 max-w-2xl mx-auto">
                  {language === 'tr'
                    ? 'Bu skor, konuşmaların genel kalitesini, profesyonelliği ve müşteri memnuniyetini yansıtır.'
                    : 'This score reflects the overall quality, professionalism, and customer satisfaction of the conversations.'}
                </p>
              </div>
            )}

            {/* Response Quality Breakdown */}
            {analysisResult.responseQuality && (
              <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-6">
                <div className="flex items-center gap-3 mb-6">
                  <Star className="w-6 h-6 text-violet-600" />
                  <h3 className="text-xl font-bold text-gray-900">
                    {language === 'tr' ? 'Yanıt Kalite Analizi' : 'Response Quality Analysis'}
                  </h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-medium text-gray-700">
                          {language === 'tr' ? 'Açıklık' : 'Clarity'}
                        </span>
                        <span className="text-sm font-bold text-gray-900">{analysisResult.responseQuality.clarity}%</span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-3">
                        <div
                          className="bg-gradient-to-r from-blue-500 to-blue-600 h-3 rounded-full transition-all duration-500"
                          style={{ width: `${analysisResult.responseQuality.clarity}%` }}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-medium text-gray-700">
                          {language === 'tr' ? 'Profesyonellik' : 'Professionalism'}
                        </span>
                        <span className="text-sm font-bold text-gray-900">{analysisResult.responseQuality.professionalism}%</span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-3">
                        <div
                          className="bg-gradient-to-r from-purple-500 to-purple-600 h-3 rounded-full transition-all duration-500"
                          style={{ width: `${analysisResult.responseQuality.professionalism}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-medium text-gray-700">
                          {language === 'tr' ? 'Yardımseverlik' : 'Helpfulness'}
                        </span>
                        <span className="text-sm font-bold text-gray-900">{analysisResult.responseQuality.helpfulness}%</span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-3">
                        <div
                          className="bg-gradient-to-r from-green-500 to-green-600 h-3 rounded-full transition-all duration-500"
                          style={{ width: `${analysisResult.responseQuality.helpfulness}%` }}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-medium text-gray-700">
                          {language === 'tr' ? 'Verimlilik' : 'Efficiency'}
                        </span>
                        <span className="text-sm font-bold text-gray-900">{analysisResult.responseQuality.efficiency}%</span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-3">
                        <div
                          className="bg-gradient-to-r from-orange-500 to-orange-600 h-3 rounded-full transition-all duration-500"
                          style={{ width: `${analysisResult.responseQuality.efficiency}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Performance Metrics */}
            {analysisResult.performanceMetrics && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-gradient-to-br from-blue-50 to-cyan-50 rounded-xl shadow-lg border border-blue-200 p-6">
                  <div className="flex items-center justify-between mb-4">
                    <Timer className="w-8 h-8 text-blue-600" />
                    <span className="text-3xl font-bold text-blue-900">
                      {Math.floor(analysisResult.performanceMetrics.avgResponseTime)}s
                    </span>
                  </div>
                  <h4 className="text-sm font-semibold text-blue-900">
                    {language === 'tr' ? 'Ort. Yanıt Süresi' : 'Avg Response Time'}
                  </h4>
                  <p className="text-xs text-blue-700 mt-1">
                    {language === 'tr' ? 'Müşterilere ortalama cevap süresi' : 'Average time to respond to customers'}
                  </p>
                </div>

                <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-xl shadow-lg border border-green-200 p-6">
                  <div className="flex items-center justify-between mb-4">
                    <Shield className="w-8 h-8 text-green-600" />
                    <span className="text-3xl font-bold text-green-900">
                      {analysisResult.performanceMetrics.resolutionRate}%
                    </span>
                  </div>
                  <h4 className="text-sm font-semibold text-green-900">
                    {language === 'tr' ? 'Çözüm Oranı' : 'Resolution Rate'}
                  </h4>
                  <p className="text-xs text-green-700 mt-1">
                    {language === 'tr' ? 'Başarıyla çözülen sorunlar' : 'Successfully resolved issues'}
                  </p>
                </div>

                <div className="bg-gradient-to-br from-amber-50 to-yellow-50 rounded-xl shadow-lg border border-amber-200 p-6">
                  <div className="flex items-center justify-between mb-4">
                    <Star className="w-8 h-8 text-amber-600" />
                    <span className="text-3xl font-bold text-amber-900">
                      {analysisResult.performanceMetrics.customerSatisfaction}%
                    </span>
                  </div>
                  <h4 className="text-sm font-semibold text-amber-900">
                    {language === 'tr' ? 'Müşteri Memnuniyeti' : 'Customer Satisfaction'}
                  </h4>
                  <p className="text-xs text-amber-700 mt-1">
                    {language === 'tr' ? 'Tahmini müşteri memnuniyet skoru' : 'Estimated customer satisfaction score'}
                  </p>
                </div>
              </div>
            )}

            {/* Trending Issues */}
            {analysisResult.trendingIssues && analysisResult.trendingIssues.length > 0 && (
              <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-6">
                <div className="flex items-center gap-3 mb-6">
                  <Zap className="w-6 h-6 text-red-600" />
                  <h3 className="text-xl font-bold text-gray-900">
                    {language === 'tr' ? 'Trend Sorunlar' : 'Trending Issues'}
                  </h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {analysisResult.trendingIssues.map((issue, index) => (
                    <div key={index} className="border border-slate-200 rounded-lg p-4 hover:shadow-md transition-shadow">
                      <div className="flex items-start justify-between mb-2">
                        <h4 className="font-semibold text-gray-900 text-sm flex-1">{issue.issue}</h4>
                        {issue.trend === 'up' && <TrendingUp className="w-5 h-5 text-red-500 flex-shrink-0" />}
                        {issue.trend === 'down' && <TrendingDown className="w-5 h-5 text-green-500 flex-shrink-0" />}
                        {issue.trend === 'stable' && <Minus className="w-5 h-5 text-gray-500 flex-shrink-0" />}
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-gray-600">
                          {language === 'tr' ? 'Bahsedilme:' : 'Mentions:'}
                        </span>
                        <span className={`text-sm font-bold px-2 py-1 rounded-full ${
                          issue.trend === 'up' ? 'bg-red-100 text-red-700' :
                          issue.trend === 'down' ? 'bg-green-100 text-green-700' :
                          'bg-gray-100 text-gray-700'
                        }`}>
                          {issue.count}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {/* Empty State */}
        {!selectedAgent && !analysisResult && (
          <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-12 text-center">
            <Brain className="w-20 h-20 text-gray-300 mx-auto mb-4" />
            <h3 className="text-2xl font-bold text-gray-900 mb-2">
              {language === 'tr' ? 'AI ile Müşteri Deneyimi Analizi' : 'AI Customer Experience Analysis'}
            </h3>
            <p className="text-gray-600 max-w-2xl mx-auto">
              {language === 'tr'
                ? 'Bir AI asistanı seçin ve tüm konuşmaları analiz ederek müşteri deneyimi hakkında detaylı içgörüler edinin. AI, konuşma metinlerinden otomatik olarak konu, duygu ve trendleri çıkarır.'
                : 'Select an AI agent and analyze all conversations to gain detailed insights about customer experience. AI automatically extracts topics, sentiment, and trends from conversation transcripts.'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
