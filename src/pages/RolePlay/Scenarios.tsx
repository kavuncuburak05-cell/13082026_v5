import { useState, useEffect, useRef } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { Save, Play, Settings, MessageSquare, Brain, Mic, Volume2, Sparkles, ChevronDown, Plus, X, Loader2, Upload, FileText, Trash2, Key, RefreshCw, Phone, CreditCard as Edit3, Bot, User, ClipboardList, GripVertical, Search, LayoutGrid, List } from 'lucide-react';
import Vapi from '@vapi-ai/web';

interface Document {
  id: string;
  document_name: string;
  document_type: string;
  file_size: number;
  created_at: string;
}

interface SipTrunk {
  id: string;
  name: string;
  sip_username: string;
  sip_password: string;
  sip_server: string;
  sip_port: number;
  elevenlabs_telephony_id: string | null;
  created_at: string;
}

interface ScoringCriterion {
  id: string;
  name: string;
  description: string;
  maxScore: number;
}

interface AvatarOption {
  id: string;
  label: { tr: string; en: string };
  url: string;
  category: string;
  animated?: boolean;
  animationClass?: string;
}

const PREDEFINED_AVATARS: AvatarOption[] = [
  { id: 'cs-female-1', label: { tr: 'Musteri Temsilcisi (Kadin)', en: 'Customer Rep (Female)' }, url: 'https://images.pexels.com/photos/3756679/pexels-photo-3756679.jpeg?auto=compress&cs=tinysrgb&w=300&h=300&fit=crop', category: 'customer_service' },
  { id: 'cs-male-1', label: { tr: 'Musteri Temsilcisi (Erkek)', en: 'Customer Rep (Male)' }, url: 'https://images.pexels.com/photos/2379004/pexels-photo-2379004.jpeg?auto=compress&cs=tinysrgb&w=300&h=300&fit=crop', category: 'customer_service' },
  { id: 'manager-female', label: { tr: 'Yonetici (Kadin)', en: 'Manager (Female)' }, url: 'https://images.pexels.com/photos/3769021/pexels-photo-3769021.jpeg?auto=compress&cs=tinysrgb&w=300&h=300&fit=crop', category: 'management' },
  { id: 'manager-male', label: { tr: 'Yonetici (Erkek)', en: 'Manager (Male)' }, url: 'https://images.pexels.com/photos/2182970/pexels-photo-2182970.jpeg?auto=compress&cs=tinysrgb&w=300&h=300&fit=crop', category: 'management' },
  { id: 'sales-female', label: { tr: 'Satis Uzmani (Kadin)', en: 'Sales Expert (Female)' }, url: 'https://images.pexels.com/photos/3184405/pexels-photo-3184405.jpeg?auto=compress&cs=tinysrgb&w=300&h=300&fit=crop', category: 'sales' },
  { id: 'sales-male', label: { tr: 'Satis Uzmani (Erkek)', en: 'Sales Expert (Male)' }, url: 'https://images.pexels.com/photos/3785079/pexels-photo-3785079.jpeg?auto=compress&cs=tinysrgb&w=300&h=300&fit=crop', category: 'sales' },
  { id: 'tech-female', label: { tr: 'Teknik Destek (Kadin)', en: 'Tech Support (Female)' }, url: 'https://images.pexels.com/photos/3861958/pexels-photo-3861958.jpeg?auto=compress&cs=tinysrgb&w=300&h=300&fit=crop', category: 'technical' },
  { id: 'tech-male', label: { tr: 'Teknik Destek (Erkek)', en: 'Tech Support (Male)' }, url: 'https://images.pexels.com/photos/2379005/pexels-photo-2379005.jpeg?auto=compress&cs=tinysrgb&w=300&h=300&fit=crop', category: 'technical' },
  { id: 'doctor-female', label: { tr: 'Saglik Uzmani (Kadin)', en: 'Healthcare (Female)' }, url: 'https://images.pexels.com/photos/5215024/pexels-photo-5215024.jpeg?auto=compress&cs=tinysrgb&w=300&h=300&fit=crop', category: 'healthcare' },
  { id: 'doctor-male', label: { tr: 'Saglik Uzmani (Erkek)', en: 'Healthcare (Male)' }, url: 'https://images.pexels.com/photos/5452293/pexels-photo-5452293.jpeg?auto=compress&cs=tinysrgb&w=300&h=300&fit=crop', category: 'healthcare' },
  { id: 'finance-female', label: { tr: 'Finans Danismani (Kadin)', en: 'Finance Advisor (Female)' }, url: 'https://images.pexels.com/photos/7621138/pexels-photo-7621138.jpeg?auto=compress&cs=tinysrgb&w=300&h=300&fit=crop', category: 'finance' },
  { id: 'finance-male', label: { tr: 'Finans Danismani (Erkek)', en: 'Finance Advisor (Male)' }, url: 'https://images.pexels.com/photos/5669619/pexels-photo-5669619.jpeg?auto=compress&cs=tinysrgb&w=300&h=300&fit=crop', category: 'finance' },
  { id: 'hr-female', label: { tr: 'IK Uzmani (Kadin)', en: 'HR Specialist (Female)' }, url: 'https://images.pexels.com/photos/3760263/pexels-photo-3760263.jpeg?auto=compress&cs=tinysrgb&w=300&h=300&fit=crop', category: 'hr' },
  { id: 'hr-male', label: { tr: 'IK Uzmani (Erkek)', en: 'HR Specialist (Male)' }, url: 'https://images.pexels.com/photos/3184611/pexels-photo-3184611.jpeg?auto=compress&cs=tinysrgb&w=300&h=300&fit=crop', category: 'hr' },
  { id: 'angry-customer', label: { tr: 'Kizgin Musteri', en: 'Angry Customer' }, url: 'https://images.pexels.com/photos/3807517/pexels-photo-3807517.jpeg?auto=compress&cs=tinysrgb&w=300&h=300&fit=crop', category: 'customer' },
  { id: 'elderly-customer', label: { tr: 'Yasli Musteri', en: 'Elderly Customer' }, url: 'https://images.pexels.com/photos/3823488/pexels-photo-3823488.jpeg?auto=compress&cs=tinysrgb&w=300&h=300&fit=crop', category: 'customer' },
];

const ANIMATED_AVATARS: AvatarOption[] = [
  { id: 'anim-agent-female', label: { tr: 'Canli Agent (Kadin)', en: 'Animated Agent (Female)' }, url: 'https://images.pexels.com/photos/3756679/pexels-photo-3756679.jpeg?auto=compress&cs=tinysrgb&w=300&h=300&fit=crop', category: 'animated', animated: true, animationClass: 'avatar-animated-float' },
  { id: 'anim-agent-male', label: { tr: 'Canli Agent (Erkek)', en: 'Animated Agent (Male)' }, url: 'https://images.pexels.com/photos/2379004/pexels-photo-2379004.jpeg?auto=compress&cs=tinysrgb&w=300&h=300&fit=crop', category: 'animated', animated: true, animationClass: 'avatar-animated-float' },
  { id: 'anim-manager-f', label: { tr: 'Canli Yonetici (Kadin)', en: 'Animated Manager (F)' }, url: 'https://images.pexels.com/photos/3769021/pexels-photo-3769021.jpeg?auto=compress&cs=tinysrgb&w=300&h=300&fit=crop', category: 'animated', animated: true, animationClass: 'avatar-animated-breathe' },
  { id: 'anim-manager-m', label: { tr: 'Canli Yonetici (Erkek)', en: 'Animated Manager (M)' }, url: 'https://images.pexels.com/photos/2182970/pexels-photo-2182970.jpeg?auto=compress&cs=tinysrgb&w=300&h=300&fit=crop', category: 'animated', animated: true, animationClass: 'avatar-animated-breathe' },
  { id: 'anim-sales-f', label: { tr: 'Canli Satis (Kadin)', en: 'Animated Sales (F)' }, url: 'https://images.pexels.com/photos/3184405/pexels-photo-3184405.jpeg?auto=compress&cs=tinysrgb&w=300&h=300&fit=crop', category: 'animated', animated: true, animationClass: 'avatar-animated-pulse' },
  { id: 'anim-sales-m', label: { tr: 'Canli Satis (Erkek)', en: 'Animated Sales (M)' }, url: 'https://images.pexels.com/photos/3785079/pexels-photo-3785079.jpeg?auto=compress&cs=tinysrgb&w=300&h=300&fit=crop', category: 'animated', animated: true, animationClass: 'avatar-animated-pulse' },
  { id: 'anim-tech-f', label: { tr: 'Canli Teknik (Kadin)', en: 'Animated Tech (F)' }, url: 'https://images.pexels.com/photos/3861958/pexels-photo-3861958.jpeg?auto=compress&cs=tinysrgb&w=300&h=300&fit=crop', category: 'animated', animated: true, animationClass: 'avatar-animated-glow' },
  { id: 'anim-tech-m', label: { tr: 'Canli Teknik (Erkek)', en: 'Animated Tech (M)' }, url: 'https://images.pexels.com/photos/2379005/pexels-photo-2379005.jpeg?auto=compress&cs=tinysrgb&w=300&h=300&fit=crop', category: 'animated', animated: true, animationClass: 'avatar-animated-glow' },
  { id: 'anim-angry', label: { tr: 'Canli Kizgin Musteri', en: 'Animated Angry Customer' }, url: 'https://images.pexels.com/photos/3807517/pexels-photo-3807517.jpeg?auto=compress&cs=tinysrgb&w=300&h=300&fit=crop', category: 'animated', animated: true, animationClass: 'avatar-animated-pulse' },
  { id: 'anim-elderly', label: { tr: 'Canli Yasli Musteri', en: 'Animated Elderly' }, url: 'https://images.pexels.com/photos/3823488/pexels-photo-3823488.jpeg?auto=compress&cs=tinysrgb&w=300&h=300&fit=crop', category: 'animated', animated: true, animationClass: 'avatar-animated-breathe' },
];

interface AgentConfig {
  name: string;
  description: string;
  provider: string;
  model: string;
  voiceProvider: string;
  voice: string;
  language: string;
  temperature: number;
  maxTokens: number;
  systemPrompt: string;
  firstMessage: string;
  interruptible: boolean;
  endCallMessage: string;
  tools: Tool[];
  knowledgeBase: string[];
  avatarUrl?: string;
  stability?: number;
  similarityBoost?: number;
  style?: number;
  speed?: number;
  optimizeStreamingLatency?: number;
  useSpeakerBoost?: boolean;
  responseDelaySeconds?: number;
  llmRequestDelaySeconds?: number;
  numWordsToInterruptAssistant?: number;
  maxDurationSeconds?: number;
  backgroundSound?: string;
  backgroundSoundUrl?: string;
  inputMinCharacters?: number;
  punctuationBoundaries?: string[];
  transcriberProvider?: string;
  transcriberModel?: string;
  transcriberLanguage?: string;
  confidenceThreshold?: number;
  useNumerals?: boolean;
  keyterms?: string[];
  backchannelingEnabled?: boolean;
  backgroundDenoisingEnabled?: boolean;
  modelOutputInMessagesEnabled?: boolean;
  persona?: string;
  taskProperties?: string;
  scoringCriteria?: ScoringCriterion[];
  analysisLanguage?: string;
  analysisChannel?: string;
}

interface Tool {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
}

function parseAvatarUrl(avatarUrl: string | null | undefined): { url: string; animationClass: string; isAnimated: boolean } {
  if (!avatarUrl) return { url: '', animationClass: '', isAnimated: false };
  if (avatarUrl.startsWith('animated:')) {
    const parts = avatarUrl.split(':');
    const animClass = parts[1] || '';
    const url = parts.slice(2).join(':');
    return { url, animationClass: animClass, isAnimated: true };
  }
  return { url: avatarUrl, animationClass: '', isAnimated: false };
}

export default function RolePlayScenarios() {
  const { language } = useLanguage();
  const { user, userProfile, hasPermission } = useAuth();
  const canCreate = hasPermission('roleplay.scenarios.create');
  const canEdit = hasPermission('roleplay.scenarios.edit');
  const [activeTab, setActiveTab] = useState<'general' | 'model' | 'voice' | 'tools' | 'knowledge' | 'advanced' | 'persona' | 'taskProperties' | 'settings'>('general');
  const [avatarTab, setAvatarTab] = useState<'static' | 'animated'>('static');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [uploadedDocuments, setUploadedDocuments] = useState<Document[]>([]);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [savedAgentId, setSavedAgentId] = useState<string | null>(null);
  const [savedElevenlabsId, setSavedElevenlabsId] = useState<string | null>(null);
  const [savedVapiId, setSavedVapiId] = useState<string | null>(null);
  const [showTestModal, setShowTestModal] = useState(false);
  const [elevenlabsApiKey, setElevenlabsApiKey] = useState('');
  const [vapiApiKey, setVapiApiKey] = useState('');
  const [vapiPublicKey, setVapiPublicKey] = useState('');
  const [aiPlatform, setAiPlatform] = useState<'elevenlabs' | 'vapi'>('elevenlabs');
  const [isVapiCallActive, setIsVapiCallActive] = useState(false);
  const vapiInstanceRef = useRef<any>(null);
  const [isLoadingApiData, setIsLoadingApiData] = useState(false);
  const [apiKeyStatus, setApiKeyStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [sipTrunks, setSipTrunks] = useState<SipTrunk[]>([]);
  const [showSipModal, setShowSipModal] = useState(false);
  const [isSavingSip, setIsSavingSip] = useState(false);
  const [sipFormData, setSipFormData] = useState({
    name: '',
    sip_username: '',
    sip_password: '',
    sip_server: '',
    sip_port: 5060
  });
  const [savedAgents, setSavedAgents] = useState<any[]>([]);
  const [isLoadingSavedAgents, setIsLoadingSavedAgents] = useState(false);
  const [editingAgentId, setEditingAgentId] = useState<string | null>(null);
  const [agentSearchQuery, setAgentSearchQuery] = useState('');
  const [agentViewMode, setAgentViewMode] = useState<'grid' | 'list'>('list');
  const [config, setConfig] = useState<AgentConfig>({
    name: language === 'tr' ? 'Yeni Asistan' : 'New Assistant',
    description: '',
    provider: 'openai',
    model: 'gpt-4o-mini-2024-07-18',
    voiceProvider: 'playht',
    voice: '',
    language: 'tr-TR',
    temperature: 0.7,
    maxTokens: 1000,
    systemPrompt: '',
    firstMessage: language === 'tr' ? 'Merhaba! Size nasıl yardımcı olabilirim?' : 'Hello! How can I help you?',
    interruptible: true,
    endCallMessage: language === 'tr' ? 'Görüşmek üzere, iyi günler!' : 'Goodbye, have a great day!',
    stability: 0.5,
    similarityBoost: 0.75,
    style: 0,
    speed: 1.0,
    optimizeStreamingLatency: 0,
    useSpeakerBoost: true,
    responseDelaySeconds: 0.4,
    llmRequestDelaySeconds: 0.1,
    numWordsToInterruptAssistant: 3,
    maxDurationSeconds: 1800,
    backgroundSound: 'off',
    backgroundSoundUrl: '',
    inputMinCharacters: 30,
    punctuationBoundaries: [],
    transcriberProvider: 'deepgram',
    transcriberModel: 'nova-2',
    transcriberLanguage: language === 'tr' ? 'tr' : 'en',
    confidenceThreshold: 0.4,
    useNumerals: false,
    keyterms: [],
    backchannelingEnabled: false,
    backgroundDenoisingEnabled: true,
    modelOutputInMessagesEnabled: false,
    persona: '',
    taskProperties: '',
    scoringCriteria: [],
    analysisLanguage: 'tr',
    analysisChannel: 'user',
    tools: [
      { id: 'end_call', name: language === 'tr' ? 'Aramayı Sonlandır' : 'End call', description: language === 'tr' ? 'Asistana kullanıcıyla aramayı sonlandırma yeteneği verir' : 'Gives agent the ability to end the call with the user', enabled: false },
      { id: 'detect_language', name: language === 'tr' ? 'Dil Algılama' : 'Detect language', description: language === 'tr' ? 'Asistana konuşma sırasında dili değiştirme yeteneği verir' : 'Gives agent the ability to change the language during conversation', enabled: false },
      { id: 'skip_turn', name: language === 'tr' ? 'Sıra Atlama' : 'Skip turn', description: language === 'tr' ? 'Kullanıcı açıkça belirtirse asistan sırasını atlar' : 'Agent will skip its turn if user explicitly indicates they need a moment', enabled: false },
      { id: 'transfer_to_agent', name: language === 'tr' ? 'Asistana Aktar' : 'Transfer to agent', description: language === 'tr' ? 'Asistana aramayı başka bir yapay zeka asistanına aktarma yeteneği verir' : 'Gives agent the ability to transfer the call to another AI agent', enabled: false },
      { id: 'transfer_to_number', name: language === 'tr' ? 'Numaraya Aktar' : 'Transfer to number', description: language === 'tr' ? 'Asistana aramayı bir insana aktarma yeteneği verir' : 'Gives agent the ability to transfer the call to a human', enabled: false },
      { id: 'play_keypad_tone', name: language === 'tr' ? 'Tuş Tonu Çalma' : 'Play keypad touch tone', description: language === 'tr' ? 'Asistana telefon araması sırasında tuş tonları çalma yeteneği verir' : 'Gives agent the ability to play keypad touch tones during a phone call', enabled: false },
      { id: 'voicemail_detection', name: language === 'tr' ? 'Sesli Mesaj Algılama' : 'Voicemail detection', description: language === 'tr' ? 'Asistanın sesli mesaj sistemlerini algılamasını ve isteğe bağlı olarak mesaj bırakmasını sağlar' : 'Allows agent to detect voicemail systems and optionally leave a message', enabled: false }
    ],
    knowledgeBase: []
  });

  const elevenLabsProviders = [
    { value: 'openai', label: 'ChatGPT (OpenAI)' },
    { value: 'google', label: 'Gemini (Google)' },
    { value: 'anthropic', label: 'Claude (Anthropic)' }
  ];

  const vapiProviders = [
    { value: 'openai', label: 'OpenAI' },
    { value: 'anthropic', label: 'Anthropic' },
    { value: 'google', label: 'Google' },
    { value: 'groq', label: 'Groq' },
    { value: 'deepseek', label: 'DeepSeek' },
    { value: 'together-ai', label: 'Together AI' },
    { value: 'anyscale', label: 'Anyscale' },
    { value: 'perplexity-ai', label: 'Perplexity AI' },
    { value: 'openrouter', label: 'OpenRouter' },
    { value: 'custom-llm', label: 'Custom LLM' }
  ];

  const providers = aiPlatform === 'vapi' ? vapiProviders : elevenLabsProviders;

  const elevenLabsModelsByProvider: Record<string, { value: string; label: string }[]> = {
    openai: [
      { value: 'gpt-4o-mini-2024-07-18', label: 'GPT-4o Mini' },
      { value: 'gpt-4o-2024-11-20', label: 'GPT-4o (Nov 2024)' },
      { value: 'gpt-4o-2024-08-06', label: 'GPT-4o (Aug 2024)' },
      { value: 'gpt-4o-2024-05-13', label: 'GPT-4o (May 2024)' },
      { value: 'gpt-4-turbo-2024-04-09', label: 'GPT-4 Turbo' },
      { value: 'gpt-4-0613', label: 'GPT-4' },
      { value: 'gpt-4-0314', label: 'GPT-4 (Mar)' },
      { value: 'gpt-3.5-turbo-0125', label: 'GPT-3.5 Turbo' },
      { value: 'gpt-3.5-turbo-1106', label: 'GPT-3.5 Turbo (1106)' }
    ],
    google: [
      { value: 'gemini-2.0-flash-lite-001', label: 'Gemini 2.0 Flash Lite' },
      { value: 'gemini-2.0-flash-001', label: 'Gemini 2.0 Flash' },
      { value: 'gemini-1.5-flash-002', label: 'Gemini 1.5 Flash (002)' },
      { value: 'gemini-1.5-flash-001', label: 'Gemini 1.5 Flash (001)' },
      { value: 'gemini-1.5-pro-002', label: 'Gemini 1.5 Pro (002)' },
      { value: 'gemini-1.5-pro-001', label: 'Gemini 1.5 Pro (001)' }
    ],
    anthropic: [
      { value: 'claude-3-5-sonnet-v1', label: 'Claude 3.5 Sonnet v1' },
      { value: 'claude-3-5-sonnet@20240620', label: 'Claude 3.5 Sonnet (Jun 2024)' },
      { value: 'claude-sonnet-4-5@20250929', label: 'Claude Sonnet 4.5' },
      { value: 'claude-sonnet-4@20250514', label: 'Claude Sonnet 4' },
      { value: 'claude-3-haiku-4-5@20251001', label: 'Claude 3 Haiku 4.5' },
      { value: 'claude-3-haiku@20240307', label: 'Claude 3 Haiku' }
    ]
  };

  interface ModelInfo {
    value: string;
    label: string;
    cost?: string;
    latency?: string;
  }

  const vapiModelsByProvider: Record<string, ModelInfo[]> = {
    openai: [
      { value: 'gpt-4o-mini', label: 'GPT-4o Mini', cost: '$0.15 / $0.60', latency: '~0.6s' },
      { value: 'gpt-4o-mini-2024-07-18', label: 'GPT-4o Mini (2024-07-18)', cost: '$0.15 / $0.60', latency: '~0.6s' },
      { value: 'gpt-4o', label: 'GPT-4o', cost: '$2.50 / $10.00', latency: '~1.0s' },
      { value: 'gpt-4o-2024-11-20', label: 'GPT-4o (2024-11-20)', cost: '$2.50 / $10.00', latency: '~1.0s' },
      { value: 'gpt-4o-2024-08-06', label: 'GPT-4o (2024-08-06)', cost: '$2.50 / $10.00', latency: '~1.0s' },
      { value: 'gpt-4o-2024-05-13', label: 'GPT-4o (2024-05-13)', cost: '$5.00 / $15.00', latency: '~1.2s' },
      { value: 'gpt-4o-realtime-preview', label: 'GPT-4o Realtime Preview', cost: '$5.00 / $20.00', latency: '~0.3s' },
      { value: 'gpt-4o-realtime-preview-2024-10-01', label: 'GPT-4o Realtime Preview (2024-10-01)', cost: '$5.00 / $20.00', latency: '~0.3s' },
      { value: 'o1', label: 'o1', cost: '$15.00 / $60.00', latency: '~3.0s' },
      { value: 'o1-preview', label: 'o1 Preview', cost: '$15.00 / $60.00', latency: '~3.0s' },
      { value: 'o1-mini', label: 'o1 Mini', cost: '$3.00 / $12.00', latency: '~2.0s' },
      { value: 'gpt-4-turbo', label: 'GPT-4 Turbo', cost: '$10.00 / $30.00', latency: '~1.5s' },
      { value: 'gpt-4-turbo-2024-04-09', label: 'GPT-4 Turbo (2024-04-09)', cost: '$10.00 / $30.00', latency: '~1.5s' },
      { value: 'gpt-4', label: 'GPT-4', cost: '$30.00 / $60.00', latency: '~2.0s' },
      { value: 'gpt-4-0613', label: 'GPT-4 (0613)', cost: '$30.00 / $60.00', latency: '~2.0s' },
      { value: 'gpt-3.5-turbo', label: 'GPT-3.5 Turbo', cost: '$0.50 / $1.50', latency: '~0.4s' },
      { value: 'gpt-3.5-turbo-0125', label: 'GPT-3.5 Turbo (0125)', cost: '$0.50 / $1.50', latency: '~0.4s' }
    ],
    anthropic: [
      { value: 'claude-3-5-sonnet-20241022', label: 'Claude 3.5 Sonnet (Latest)', cost: '$3.00 / $15.00', latency: '~1.2s' },
      { value: 'claude-3-5-sonnet-20240620', label: 'Claude 3.5 Sonnet (Jun 2024)', cost: '$3.00 / $15.00', latency: '~1.2s' },
      { value: 'claude-3-5-haiku-20241022', label: 'Claude 3.5 Haiku', cost: '$0.80 / $4.00', latency: '~0.6s' },
      { value: 'claude-3-opus-20240229', label: 'Claude 3 Opus', cost: '$15.00 / $75.00', latency: '~2.5s' },
      { value: 'claude-3-sonnet-20240229', label: 'Claude 3 Sonnet', cost: '$3.00 / $15.00', latency: '~1.5s' },
      { value: 'claude-3-haiku-20240307', label: 'Claude 3 Haiku', cost: '$0.25 / $1.25', latency: '~0.5s' }
    ],
    google: [
      { value: 'gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash Lite', cost: '$0.01 / $0.04', latency: '~0.7s' },
      { value: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro', cost: '$1.25 / $5.00', latency: '~1.0s' },
      { value: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash', cost: '$0.075 / $0.30', latency: '~0.8s' },
      { value: 'gemini-2.0-flash-exp', label: 'Gemini 2.0 Flash (Experimental)', cost: '$0.00 / $0.00', latency: '~0.5s' },
      { value: 'gemini-2.0-flash-thinking-exp', label: 'Gemini 2.0 Flash Thinking (Experimental)', cost: '$0.00 / $0.00', latency: '~0.8s' },
      { value: 'gemini-2.0-flash-multimodal-live', label: 'Gemini 2.0 Flash Multimodal Live API (Experimental)', cost: '$0.00 / $0.00', latency: '~0.5s' },
      { value: 'gemini-1.5-flash', label: 'Gemini 1.5 Flash', cost: '$0.075 / $0.30', latency: '~0.5s' },
      { value: 'gemini-1.5-flash-8b', label: 'Gemini 1.5 Flash 8B', cost: '$0.0375 / $0.15', latency: '~0.3s' },
      { value: 'gemini-1.5-pro', label: 'Gemini 1.5 Pro', cost: '$1.25 / $5.00', latency: '~1.0s' },
      { value: 'gemini-1.0-pro', label: 'Gemini 1.0 Pro', cost: '$0.50 / $1.50', latency: '~0.8s' },
      { value: 'gemma-3-via-openrouter', label: 'Gemma-3 (via OpenRouter)', cost: '$0.09 / $0.09', latency: '~1.0s' }
    ],
    groq: [
      { value: 'llama-3.3-70b-versatile', label: 'Llama 3.3 70B Versatile', cost: '$0.59 / $0.79', latency: '~0.2s' },
      { value: 'llama-3.1-8b-instant', label: 'Llama 3.1 8B Instant', cost: '$0.05 / $0.08', latency: '~0.1s' },
      { value: 'llama3-70b-8192', label: 'Llama 3 70B', cost: '$0.59 / $0.79', latency: '~0.2s' },
      { value: 'llama3-8b-8192', label: 'Llama 3 8B', cost: '$0.05 / $0.08', latency: '~0.1s' },
      { value: 'mixtral-8x7b-32768', label: 'Mixtral 8x7B', cost: '$0.24 / $0.24', latency: '~0.2s' },
      { value: 'gemma2-9b-it', label: 'Gemma 2 9B', cost: '$0.20 / $0.20', latency: '~0.15s' },
      { value: 'gemma-7b-it', label: 'Gemma 7B', cost: '$0.07 / $0.07', latency: '~0.1s' }
    ],
    deepseek: [
      { value: 'deepseek-chat', label: 'DeepSeek Chat', cost: '$0.14 / $0.28', latency: '~0.8s' },
      { value: 'deepseek-coder', label: 'DeepSeek Coder', cost: '$0.14 / $0.28', latency: '~0.8s' }
    ],
    'together-ai': [
      { value: 'meta-llama/Meta-Llama-3.1-405B-Instruct-Turbo', label: 'Llama 3.1 405B Instruct Turbo', cost: '$3.50 / $3.50', latency: '~1.5s' },
      { value: 'meta-llama/Meta-Llama-3.1-70B-Instruct-Turbo', label: 'Llama 3.1 70B Instruct Turbo', cost: '$0.88 / $0.88', latency: '~0.8s' },
      { value: 'meta-llama/Meta-Llama-3.1-8B-Instruct-Turbo', label: 'Llama 3.1 8B Instruct Turbo', cost: '$0.18 / $0.18', latency: '~0.4s' },
      { value: 'meta-llama/Llama-3-70b-chat-hf', label: 'Llama 3 70B Chat', cost: '$0.88 / $0.88', latency: '~0.9s' },
      { value: 'meta-llama/Llama-3-8b-chat-hf', label: 'Llama 3 8B Chat', cost: '$0.18 / $0.18', latency: '~0.5s' },
      { value: 'mistralai/Mixtral-8x7B-Instruct-v0.1', label: 'Mixtral 8x7B Instruct', cost: '$0.60 / $0.60', latency: '~0.7s' },
      { value: 'mistralai/Mixtral-8x22B-Instruct-v0.1', label: 'Mixtral 8x22B Instruct', cost: '$1.20 / $1.20', latency: '~1.2s' },
      { value: 'Qwen/Qwen2.5-72B-Instruct-Turbo', label: 'Qwen 2.5 72B Instruct Turbo', cost: '$0.88 / $0.88', latency: '~0.8s' }
    ],
    anyscale: [
      { value: 'meta-llama/Meta-Llama-3.1-405B-Instruct', label: 'Llama 3.1 405B Instruct', cost: '$3.00 / $3.00', latency: '~1.8s' },
      { value: 'meta-llama/Meta-Llama-3.1-70B-Instruct', label: 'Llama 3.1 70B Instruct', cost: '$1.00 / $1.00', latency: '~1.0s' },
      { value: 'meta-llama/Meta-Llama-3.1-8B-Instruct', label: 'Llama 3.1 8B Instruct', cost: '$0.15 / $0.15', latency: '~0.5s' },
      { value: 'meta-llama/Llama-3-70b-chat-hf', label: 'Llama 3 70B Chat', cost: '$1.00 / $1.00', latency: '~1.1s' },
      { value: 'meta-llama/Llama-3-8b-chat-hf', label: 'Llama 3 8B Chat', cost: '$0.15 / $0.15', latency: '~0.6s' },
      { value: 'mistralai/Mixtral-8x7B-Instruct-v0.1', label: 'Mixtral 8x7B Instruct', cost: '$0.50 / $0.50', latency: '~0.8s' },
      { value: 'mistralai/Mixtral-8x22B-Instruct-v0.1', label: 'Mixtral 8x22B Instruct', cost: '$0.90 / $0.90', latency: '~1.4s' }
    ],
    'perplexity-ai': [
      { value: 'llama-3.1-sonar-large-128k-online', label: 'Llama 3.1 Sonar Large 128K Online', cost: '$1.00 / $1.00', latency: '~1.5s' },
      { value: 'llama-3.1-sonar-small-128k-online', label: 'Llama 3.1 Sonar Small 128K Online', cost: '$0.20 / $0.20', latency: '~0.8s' },
      { value: 'llama-3.1-sonar-large-128k-chat', label: 'Llama 3.1 Sonar Large 128K Chat', cost: '$1.00 / $1.00', latency: '~1.2s' },
      { value: 'llama-3.1-sonar-small-128k-chat', label: 'Llama 3.1 Sonar Small 128K Chat', cost: '$0.20 / $0.20', latency: '~0.6s' }
    ],
    openrouter: [
      { value: 'openai/gpt-4o', label: 'GPT-4o', cost: '$2.50 / $10.00', latency: '~1.0s' },
      { value: 'openai/gpt-4o-mini', label: 'GPT-4o Mini', cost: '$0.15 / $0.60', latency: '~0.6s' },
      { value: 'anthropic/claude-3.5-sonnet', label: 'Claude 3.5 Sonnet', cost: '$3.00 / $15.00', latency: '~1.2s' },
      { value: 'anthropic/claude-3-opus', label: 'Claude 3 Opus', cost: '$15.00 / $75.00', latency: '~2.5s' },
      { value: 'google/gemini-pro-1.5', label: 'Gemini Pro 1.5', cost: '$1.25 / $5.00', latency: '~1.0s' },
      { value: 'meta-llama/llama-3.1-405b-instruct', label: 'Llama 3.1 405B Instruct', cost: '$3.00 / $3.00', latency: '~1.5s' },
      { value: 'meta-llama/llama-3.1-70b-instruct', label: 'Llama 3.1 70B Instruct', cost: '$0.88 / $0.88', latency: '~0.8s' },
      { value: 'mistralai/mixtral-8x7b-instruct', label: 'Mixtral 8x7B Instruct', cost: '$0.54 / $0.54', latency: '~0.7s' }
    ],
    'custom-llm': [
      { value: 'custom-model', label: 'Custom Model', cost: 'Varies', latency: 'Varies' }
    ]
  };

  const modelsByProvider = aiPlatform === 'vapi' ? vapiModelsByProvider : elevenLabsModelsByProvider;
  const availableModels = modelsByProvider[config.provider] || [];

  useEffect(() => {
    const loadApiKey = async () => {
      if (!userProfile?.tenant_id) return;

      try {
        const { data, error } = await supabase
          .from('tenants')
          .select('elevenlabs_api_key, vapi_api_key, vapi_public_key')
          .eq('id', userProfile.tenant_id)
          .maybeSingle();

        if (error) throw error;

        if (data?.elevenlabs_api_key) {
          setElevenlabsApiKey(data.elevenlabs_api_key);
        }
        if (data?.vapi_api_key) {
          setVapiApiKey(data.vapi_api_key);
        }
        if (data?.vapi_public_key) {
          setVapiPublicKey(data.vapi_public_key);
        }
      } catch (error) {
        console.error('Error loading API key:', error);
      }
    };

    const loadSipTrunks = async () => {
      if (!userProfile?.tenant_id) return;

      try {
        const { data, error } = await supabase
          .from('sip_trunks')
          .select('*')
          .eq('tenant_id', userProfile.tenant_id)
          .order('created_at', { ascending: false });

        if (error) throw error;
        setSipTrunks(data || []);
      } catch (error) {
        console.error('Error loading SIP trunks:', error);
      }
    };

    const loadSavedAgents = async () => {
      if (!userProfile?.tenant_id) return;

      try {
        setIsLoadingSavedAgents(true);
        let query = supabase
          .from('ai_agents')
          .select('*')
          .eq('tenant_id', userProfile.tenant_id)
          .order('created_at', { ascending: false });

        if (userProfile.role === 'admin') {
          query = query.eq('user_id', user?.id);
        }

        const { data, error } = await query;

        if (error) throw error;
        setSavedAgents(data || []);
      } catch (error) {
        console.error('Error loading saved agents:', error);
      } finally {
        setIsLoadingSavedAgents(false);
      }
    };

    loadApiKey();
    loadSipTrunks();
    loadSavedAgents();
  }, [userProfile?.tenant_id]);

  const voicesByLanguage: Record<string, { value: string; label: string; languages: string[] }[]> = {
    'en-US': [
      { value: 'pNInz6obpgDQGcFmaJgB', label: 'Adam - Deep', languages: ['en-US', 'en-GB'] },
      { value: '21m00Tcm4TlvDq8ikWAM', label: 'Rachel - Calm', languages: ['en-US', 'en-GB'] },
      { value: 'EXAVITQu4vr4xnSDxMaL', label: 'Bella - Soft', languages: ['en-US', 'en-GB'] },
      { value: 'ErXwobaYiN019PkySvjV', label: 'Antoni - Well-rounded', languages: ['en-US', 'en-GB'] },
      { value: 'MF3mGyEYCl7XYWbV9V6O', label: 'Elli - Emotional', languages: ['en-US', 'en-GB'] },
      { value: 'TxGEqnHWrfWFTfGW9XjX', label: 'Josh - Young', languages: ['en-US', 'en-GB'] },
      { value: 'VR6AewLTigWG4xSOukaG', label: 'Arnold - Crisp', languages: ['en-US', 'en-GB'] },
      { value: 'pqHfZKP75CvOlQylNhV4', label: 'Bill - Strong', languages: ['en-US', 'en-GB'] },
      { value: 'N2lVS1w4EtoT3dr4eOWO', label: 'Callum - Intense', languages: ['en-US', 'en-GB'] },
      { value: 'IKne3meq5aSn9XLyUdCD', label: 'Charlie - Casual', languages: ['en-US', 'en-GB'] },
      { value: 'XB0fDUnXU5powFXDhCwa', label: 'Charlotte - Seductive', languages: ['en-US', 'en-GB'] },
      { value: 'iP95p4xoKVk53GoZ742B', label: 'Chris - Conversational', languages: ['en-US', 'en-GB'] },
      { value: 'onwK4e9ZLuTAKqWW03F9', label: 'Daniel - Deep', languages: ['en-US', 'en-GB'] },
      { value: 'cjVigY5qzO86Huf0OWal', label: 'Eric - Friendly', languages: ['en-US', 'en-GB'] },
      { value: 'JBFqnCBsd6RMkjVDRZzb', label: 'George - Raspy', languages: ['en-US', 'en-GB'] },
      { value: 'cgSgspJ2msm6clMCkdW9', label: 'Jessica - Expressive', languages: ['en-US', 'en-GB'] },
      { value: 'FGY2WhTYpPnrIDTdsKH5', label: 'Laura - Upbeat', languages: ['en-US', 'en-GB'] },
      { value: 'jBpfuIE2acCO8z3wKNLl', label: 'Lily - Warm', languages: ['en-US', 'en-GB'] },
      { value: 'jsCqWAovK2LkecY7zXl4', label: 'Matilda - Pleasant', languages: ['en-US', 'en-GB'] },
      { value: 'XrExE9yKIg1WjnnlVkGX', label: 'Natasha - Conversational', languages: ['en-US', 'en-GB'] }
    ],
    'tr-TR': [
      { value: '21m00Tcm4TlvDq8ikWAM', label: 'Rachel', languages: ['tr-TR'] },
      { value: 'pNInz6obpgDQGcFmaJgB', label: 'Adam', languages: ['tr-TR'] },
      { value: 'EXAVITQu4vr4xnSDxMaL', label: 'Bella', languages: ['tr-TR'] },
      { value: 'ErXwobaYiN019PkySvjV', label: 'Antoni', languages: ['tr-TR'] }
    ],
    'es-ES': [
      { value: '21m00Tcm4TlvDq8ikWAM', label: 'Rachel', languages: ['es-ES'] },
      { value: 'pNInz6obpgDQGcFmaJgB', label: 'Adam', languages: ['es-ES'] },
      { value: 'EXAVITQu4vr4xnSDxMaL', label: 'Bella', languages: ['es-ES'] }
    ],
    'de-DE': [
      { value: '21m00Tcm4TlvDq8ikWAM', label: 'Rachel', languages: ['de-DE'] },
      { value: 'pNInz6obpgDQGcFmaJgB', label: 'Adam', languages: ['de-DE'] }
    ],
    'fr-FR': [
      { value: '21m00Tcm4TlvDq8ikWAM', label: 'Rachel', languages: ['fr-FR'] },
      { value: 'pNInz6obpgDQGcFmaJgB', label: 'Adam', languages: ['fr-FR'] }
    ],
    'it-IT': [
      { value: '21m00Tcm4TlvDq8ikWAM', label: 'Rachel', languages: ['it-IT'] },
      { value: 'pNInz6obpgDQGcFmaJgB', label: 'Adam', languages: ['it-IT'] }
    ],
    'pt-BR': [
      { value: '21m00Tcm4TlvDq8ikWAM', label: 'Rachel', languages: ['pt-BR'] },
      { value: 'pNInz6obpgDQGcFmaJgB', label: 'Adam', languages: ['pt-BR'] }
    ],
    'pl-PL': [
      { value: '21m00Tcm4TlvDq8ikWAM', label: 'Rachel', languages: ['pl-PL'] },
      { value: 'pNInz6obpgDQGcFmaJgB', label: 'Adam', languages: ['pl-PL'] }
    ],
    'nl-NL': [
      { value: '21m00Tcm4TlvDq8ikWAM', label: 'Rachel', languages: ['nl-NL'] },
      { value: 'pNInz6obpgDQGcFmaJgB', label: 'Adam', languages: ['nl-NL'] }
    ],
    'ar-SA': [
      { value: '21m00Tcm4TlvDq8ikWAM', label: 'Rachel', languages: ['ar-SA'] },
      { value: 'pNInz6obpgDQGcFmaJgB', label: 'Adam', languages: ['ar-SA'] }
    ],
    'ja-JP': [
      { value: '21m00Tcm4TlvDq8ikWAM', label: 'Rachel', languages: ['ja-JP'] },
      { value: 'pNInz6obpgDQGcFmaJgB', label: 'Adam', languages: ['ja-JP'] }
    ],
    'ko-KR': [
      { value: '21m00Tcm4TlvDq8ikWAM', label: 'Rachel', languages: ['ko-KR'] },
      { value: 'pNInz6obpgDQGcFmaJgB', label: 'Adam', languages: ['ko-KR'] }
    ],
    'zh-CN': [
      { value: '21m00Tcm4TlvDq8ikWAM', label: 'Rachel', languages: ['zh-CN'] },
      { value: 'pNInz6obpgDQGcFmaJgB', label: 'Adam', languages: ['zh-CN'] }
    ],
    'hi-IN': [
      { value: '21m00Tcm4TlvDq8ikWAM', label: 'Rachel', languages: ['hi-IN'] },
      { value: 'pNInz6obpgDQGcFmaJgB', label: 'Adam', languages: ['hi-IN'] }
    ],
    'sv-SE': [
      { value: '21m00Tcm4TlvDq8ikWAM', label: 'Rachel', languages: ['sv-SE'] },
      { value: 'pNInz6obpgDQGcFmaJgB', label: 'Adam', languages: ['sv-SE'] }
    ]
  };

  const voiceProviders = [
    { value: 'playht', label: 'PlayHT (Vapi)' },
    { value: '11labs', label: '11labs' },
    { value: 'cartesia', label: 'Cartesia' },
    { value: 'rime-ai', label: 'Rime AI' },
    { value: 'deepgram', label: 'Deepgram' },
    { value: 'openai', label: 'OpenAI' },
    { value: 'azure', label: 'Azure' },
    { value: 'lmnt', label: 'LMNT' },
    { value: 'neets', label: 'Neets' },
    { value: 'minimax', label: 'MiniMax' },
    { value: 'neuphonic', label: 'Neuphonic' },
    { value: 'smallest-ai', label: 'Smallest AI' },
  ];

  const vapiVoicesByProvider: Record<string, Record<string, { value: string; label: string }[]>> = {
    '11labs': {
      'en-US': [
        { value: 'bVMeCyTHy58xNoL34h3p', label: 'Jeremy' },
        { value: 'pNInz6obpgDQGcFmaJgB', label: 'Adam' },
        { value: '21m00Tcm4TlvDq8ikWAM', label: 'Rachel' },
        { value: 'EXAVITQu4vr4xnSDxMaL', label: 'Bella' },
        { value: 'ErXwobaYiN019PkySvjV', label: 'Antoni' },
        { value: 'MF3mGyEYCl7XYWbV9V6O', label: 'Elli' },
        { value: 'TxGEqnHWrfWFTfGW9XjX', label: 'Josh' },
        { value: 'VR6AewLTigWG4xSOukaG', label: 'Arnold' },
      ],
      'tr-TR': [
        { value: 'nPczCjzI2devNBz1zQrb', label: 'Brian' },
        { value: 'Xb7hH8MSUJpSbSDYk0k2', label: 'Alice' },
        { value: 'onwK4e9ZLuTAKqWW03F9', label: 'Daniel' },
        { value: 'cgSgspJ2msm6clMCkdW9', label: 'Jessica' },
        { value: 'iP95p4xoKVk53GoZ742B', label: 'Chris' },
        { value: 'XB0fDUnXU5powFXDhCwa', label: 'Charlotte' },
        { value: 'pFZP5JQG7iQjIQuC4Bku', label: 'Lily' },
        { value: 'EXAVITQu4vr4xnSDxMaL', label: 'Bella' },
      ],
    },
    'cartesia': {
      'en-US': [
        { value: 'a0e99841-438c-4a64-b679-ae501e7d6091', label: 'Barbershop Man' },
        { value: '79a125e8-cd45-4c13-8a67-188112f4dd22', label: 'British Lady' },
        { value: '71a7ad14-091c-4e8e-a314-022ece01c121', label: 'Calm Lady' },
        { value: '638efaaa-4d0c-442e-b701-3fae16aad012', label: 'Classy British Man' },
        { value: '95856005-0332-41b0-935f-352e296aa0df', label: 'Confident British Man' },
        { value: '9e1d7bc3-d31d-4eab-9b94-38d65c5e3a80', label: 'Female Nurse' },
        { value: 'f9836c6e-a0bd-460e-9d3c-f7299fa60f94', label: 'Friendly Reading Man' },
        { value: 'f114a467-c40a-4db8-964d-aaba89cd08fa', label: 'Friendly Sidekick' },
        { value: '6e3c1e5c-8b1e-485d-99de-a2810b4a9e4c', label: 'Helpful Lady' },
        { value: '82f89d7c-ac67-4615-8ff8-e0f2c4547c33', label: 'Indian Lady' },
        { value: '294ff626-f96d-4feb-ad06-e1c57acb9a33', label: 'Interviewer' },
        { value: 'c2ac25f9-ecc4-4f56-9095-651354df60c0', label: 'Kentucky Man' },
        { value: 'fb26447f-308b-471e-8b00-8e9f04284eb5', label: 'Midwestern Woman' },
        { value: '573e3144-a684-4e72-ac2b-9b2063a50b53', label: 'Newsman' },
        { value: 'a3520a8f-226a-428d-9fcd-b0a4711a6829', label: 'Polite Man' },
        { value: '54c78c05-7a9b-4d86-b3f8-19befaefe08b', label: 'Reading Lady' },
        { value: 'db832bb3-f3b8-4fdf-b351-f4f7e79e2c62', label: 'Salesman' },
        { value: 'e13cae5c-ec59-4f71-b0a6-266df3c9eac0', label: 'Southern Man' },
        { value: '69267136-1bdc-412f-ad78-0caad210fb40', label: 'Storyteller' },
        { value: '53a5ed13-7bfe-4c11-822d-9f5c4db8aef3', label: 'Toymaker' },
        { value: '50d6beb4-80ea-4802-8387-6c948fe84208', label: 'Indian Lady' },
        { value: '41534e16-2966-4c6b-9670-111411def906', label: 'Newslady' },
        { value: '846d6cb0-2301-48b6-9683-48f5618ea2f6', label: 'Pleasant Man' },
      ],
      'tr-TR': [
        { value: 'a0e99841-438c-4a64-b679-ae501e7d6091', label: 'Erkek 1' },
        { value: '79a125e8-cd45-4c13-8a67-188112f4dd22', label: 'Kadın 1' },
        { value: '71a7ad14-091c-4e8e-a314-022ece01c121', label: 'Kadın 2' },
        { value: '638efaaa-4d0c-442e-b701-3fae16aad012', label: 'Erkek 2' },
      ],
    },
    'deepgram': {
      'en-US': [
        { value: 'aura-asteria-en', label: 'Asteria (English)' },
        { value: 'aura-luna-en', label: 'Luna (English)' },
        { value: 'aura-stella-en', label: 'Stella (English)' },
        { value: 'aura-athena-en', label: 'Athena (English)' },
        { value: 'aura-hera-en', label: 'Hera (English)' },
        { value: 'aura-orion-en', label: 'Orion (English)' },
        { value: 'aura-arcas-en', label: 'Arcas (English)' },
        { value: 'aura-perseus-en', label: 'Perseus (English)' },
        { value: 'aura-angus-en', label: 'Angus (English)' },
        { value: 'aura-orpheus-en', label: 'Orpheus (English)' },
        { value: 'aura-helios-en', label: 'Helios (English)' },
        { value: 'aura-zeus-en', label: 'Zeus (English)' },
      ],
      'tr-TR': [
        { value: 'aura-asteria-en', label: 'Asteria' },
        { value: 'aura-luna-en', label: 'Luna' },
        { value: 'aura-orion-en', label: 'Orion' },
      ],
    },
    'openai': {
      'en-US': [
        { value: 'alloy', label: 'Alloy' },
        { value: 'echo', label: 'Echo' },
        { value: 'shimmer', label: 'Shimmer' },
        { value: 'ash', label: 'Ash' },
        { value: 'ballad', label: 'Ballad' },
        { value: 'coral', label: 'Coral' },
        { value: 'sage', label: 'Sage' },
        { value: 'verse', label: 'Verse' },
      ],
      'tr-TR': [
        { value: 'alloy', label: 'Alloy' },
        { value: 'echo', label: 'Echo' },
        { value: 'shimmer', label: 'Shimmer' },
      ],
    },
    'playht': {
      'en-US': [
        { value: 's3://voice-cloning-zero-shot/d9ff78ba-d016-47f6-b0ef-dd630f59414e/female-cs/manifest.json', label: 'Jennifer (Female)' },
        { value: 's3://voice-cloning-zero-shot/775ae416-49bb-4fb6-bd45-740f205d20a1/jennifersaad/manifest.json', label: 'Donna (Female)' },
        { value: 's3://voice-cloning-zero-shot/baf1b145-08b0-4074-a940-8c4a0c3b7658/sarahelizabeth/manifest.json', label: 'Sarah (Female)' },
        { value: 's3://voice-cloning-zero-shot/e040bd1b-f190-4bdb-83f0-75ef85b18f84/female-cs/manifest.json', label: 'Melissa (Female)' },
        { value: 's3://voice-cloning-zero-shot/baf1b145-08b0-4074-a940-8c4a0c3b7658/sarah/manifest.json', label: 'Ashley (Female)' },
        { value: 's3://voice-cloning-zero-shot/7360f116-6306-4e9a-b487-1235f35a0f21/male-cs/manifest.json', label: 'Will (Male)' },
        { value: 's3://voice-cloning-zero-shot/e040bd1b-f190-4bdb-83f0-75ef85b18f84/male-cs/manifest.json', label: 'James (Male)' },
        { value: 's3://voice-cloning-zero-shot/b7f86448-c08a-4591-8e9e-f84a7711df32/male-cs/manifest.json', label: 'Henry (Male)' },
      ],
      'tr-TR': [
        { value: 's3://voice-cloning-zero-shot/d9ff78ba-d016-47f6-b0ef-dd630f59414e/female-cs/manifest.json', label: 'Jennifer' },
        { value: 's3://voice-cloning-zero-shot/775ae416-49bb-4fb6-bd45-740f205d20a1/jennifersaad/manifest.json', label: 'Donna' },
      ],
    },
    'rime-ai': {
      'en-US': [
        { value: 'hudson', label: 'Hudson' },
        { value: 'nova', label: 'Nova' },
      ],
      'tr-TR': [
        { value: 'hudson', label: 'Hudson' },
        { value: 'nova', label: 'Nova' },
      ],
    },
    'azure': {
      'en-US': [
        { value: 'en-US-AndrewMultilingualNeural', label: 'Andrew (Male)' },
        { value: 'en-US-AvaMultilingualNeural', label: 'Ava (Female)' },
        { value: 'en-US-BrianMultilingualNeural', label: 'Brian (Male)' },
        { value: 'en-US-EmmaMultilingualNeural', label: 'Emma (Female)' },
      ],
      'tr-TR': [
        { value: 'tr-TR-AhmetNeural', label: 'Ahmet (Erkek)' },
        { value: 'tr-TR-EmelNeural', label: 'Emel (Kadın)' },
      ],
    },
    'lmnt': {
      'en-US': [
        { value: 'lily', label: 'Lily' },
        { value: 'daniel', label: 'Daniel' },
        { value: 'rebecca', label: 'Rebecca' },
        { value: 'liam', label: 'Liam' },
        { value: 'mia', label: 'Mia' },
      ],
      'tr-TR': [
        { value: 'lily', label: 'Lily' },
        { value: 'mia', label: 'Mia' },
      ],
    },
    'neets': {
      'en-US': [
        { value: 'vits', label: 'VITS (Female)' },
        { value: 'ar_male', label: 'AR Male' },
        { value: 'ar_female', label: 'AR Female' },
      ],
      'tr-TR': [
        { value: 'vits', label: 'VITS' },
      ],
    },
    'minimax': {
      'en-US': [
        { value: 'female-1', label: 'Female Voice 1' },
        { value: 'male-1', label: 'Male Voice 1' },
      ],
      'tr-TR': [
        { value: 'female-1', label: 'Female Voice 1' },
      ],
    },
    'neuphonic': {
      'en-US': [
        { value: 'ebdde6e2-8c38-4e52-887f-00e91bc434e4', label: 'Luna (Female)' },
        { value: '3d8c8e5b-1c6a-4f9e-8a7d-9e3f1b2c4d5e', label: 'Aurora (Female)' },
        { value: '7f9e1d2c-3b4a-5e6f-7a8b-9c0d1e2f3a4b', label: 'Orion (Male)' },
      ],
      'tr-TR': [
        { value: 'ebdde6e2-8c38-4e52-887f-00e91bc434e4', label: 'Luna' },
      ],
    },
    'smallest-ai': {
      'en-US': [
        { value: 'alpha', label: 'Alpha' },
        { value: 'beta', label: 'Beta' },
        { value: 'gamma', label: 'Gamma' },
      ],
      'tr-TR': [
        { value: 'alpha', label: 'Alpha' },
      ],
    },
  };

  // Get language base code (e.g., 'en-US' or 'en-GB' -> use 'en-US' voices)
  const getLanguageKey = (lang: string): string => {
    if (lang.startsWith('en-')) return 'en-US';
    return lang;
  };

  const getAvailableVoices = () => {
    if (aiPlatform === 'vapi') {
      const providerVoices = vapiVoicesByProvider[config.voiceProvider];
      if (!providerVoices) return [];
      return providerVoices[getLanguageKey(config.language)] || providerVoices['en-US'] || [];
    }
    return voicesByLanguage[getLanguageKey(config.language)] || voicesByLanguage['en-US'];
  };

  const availableVoices = getAvailableVoices();

  const languages = [
    { value: 'tr-TR', label: '🇹🇷 Türkçe' },
    { value: 'en-US', label: '🇺🇸 English (US)' },
    { value: 'en-GB', label: '🇬🇧 English (UK)' },
    { value: 'es-ES', label: '🇪🇸 Español' },
    { value: 'de-DE', label: '🇩🇪 Deutsch' },
    { value: 'fr-FR', label: '🇫🇷 Français' },
    { value: 'it-IT', label: '🇮🇹 Italiano' },
    { value: 'pt-BR', label: '🇧🇷 Português (BR)' },
    { value: 'pl-PL', label: '🇵🇱 Polski' },
    { value: 'nl-NL', label: '🇳🇱 Nederlands' },
    { value: 'ar-SA', label: '🇸🇦 العربية' },
    { value: 'zh-CN', label: '🇨🇳 中文' },
    { value: 'ja-JP', label: '🇯🇵 日本語' },
    { value: 'ko-KR', label: '🇰🇷 한국어' },
    { value: 'hi-IN', label: '🇮🇳 हिन्दी' }
  ];

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    const newFiles = Array.from(files);
    setPendingFiles(prev => [...prev, ...newFiles]);
    setSuccess(
      language === 'tr'
        ? `${newFiles.length} dosya seçildi. Asistanı kaydettiğinizde yüklenecek.`
        : `${newFiles.length} file(s) selected. They will be uploaded when you save the assistant.`
    );
  };

  const removePendingFile = (index: number) => {
    setPendingFiles(prev => prev.filter((_, i) => i !== index));
  };

  const uploadPendingDocuments = async (agentId: string, elevenlabsAgentId?: string, vapiAssistantId?: string) => {
    if (pendingFiles.length === 0) return;

    setIsUploading(true);
    try {
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const { data: { session } } = await supabase.auth.getSession();

      if (!session) {
        throw new Error('No active session');
      }

      for (const file of pendingFiles) {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('agent_id', agentId);
        formData.append('platform', aiPlatform);

        if (aiPlatform === 'elevenlabs' && elevenlabsAgentId) {
          formData.append('elevenlabs_agent_id', elevenlabsAgentId);
        } else if (aiPlatform === 'vapi' && vapiAssistantId) {
          formData.append('vapi_assistant_id', vapiAssistantId);
        }

        if (userProfile?.tenant_id) {
          formData.append('tenant_id', userProfile.tenant_id);
        }

        const response = await fetch(
          `${supabaseUrl}/functions/v1/upload-agent-document`,
          {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${session.access_token}`,
              'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY,
            },
            body: formData,
          }
        );

        const result = await response.json();

        if (!result.success) {
          throw new Error(result.error || 'Failed to upload document');
        }

        setUploadedDocuments(prev => [...prev, result.document]);
      }

      setPendingFiles([]);
      setSuccess(language === 'tr' ? 'Tüm dokümanlar yüklendi!' : 'All documents uploaded successfully!');
    } catch (err: any) {
      console.error('Error uploading document:', err);
      throw err;
    } finally {
      setIsUploading(false);
    }
  };

  const handleDeleteDocument = async (documentId: string) => {
    try {
      const { error } = await supabase
        .from('agent_knowledge_base')
        .delete()
        .eq('id', documentId);

      if (error) throw error;

      setUploadedDocuments(prev => prev.filter(doc => doc.id !== documentId));
      setSuccess(language === 'tr' ? 'Doküman silindi' : 'Document deleted');
    } catch (err: any) {
      setError(language === 'tr' ? `Silme hatası: ${err.message}` : `Delete error: ${err.message}`);
    }
  };

  const handleSave = async () => {
    if (!user || !userProfile) {
      setError(language === 'tr' ? 'Kullanıcı bilgisi bulunamadı' : 'User information not found');
      return;
    }

    if (editingAgentId) {
      const { count } = await supabase
        .from('roleplay_sessions')
        .select('*', { count: 'exact', head: true })
        .eq('agent_id', editingAgentId)
        .eq('status', 'active');
      if (count && count > 0) {
        setError(language === 'tr'
          ? 'Bu asistan şu anda aktif bir simülasyonda kullanılıyor. Simülasyon bitene kadar değişiklik yapılamaz.'
          : 'This assistant is currently in an active simulation. Changes cannot be made until the session ends.');
        return;
      }
    }

    setIsSaving(true);
    setError(null);
    setSuccess(null);

    try {
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const { data: { session } } = await supabase.auth.getSession();

      if (!session) {
        throw new Error('No active session');
      }

      let agentResult: { agent_id?: string; assistant_id?: string; success: boolean; error?: string } = { success: true };

      // Update or create agent in ElevenLabs/VAPI
      if (editingAgentId) {
        // Update existing agent based on current platform
        if (aiPlatform === 'elevenlabs' && savedElevenlabsId) {
          // Update ElevenLabs agent
          const elevenlabsResponse = await fetch(
            `${supabaseUrl}/functions/v1/update-elevenlabs-agent`,
            {
              method: 'POST',
              headers: {
                'Authorization': `Bearer ${session.access_token}`,
                'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                agentId: savedElevenlabsId,
                name: config.name,
                description: config.description,
                provider: config.provider,
                model: config.model,
                voice: config.voice,
                language: config.language,
                temperature: config.temperature,
                maxTokens: config.maxTokens,
                systemPrompt: config.systemPrompt,
                firstMessage: config.firstMessage,
                interruptible: config.interruptible,
                endCallMessage: config.endCallMessage,
                tools: config.tools,
              }),
            }
          );

          agentResult = await elevenlabsResponse.json();

          if (!agentResult.success) {
            throw new Error(agentResult.error || 'Failed to update agent in ElevenLabs');
          }
        } else if (aiPlatform === 'vapi') {
          if (!savedVapiId) {
            throw new Error(language === 'tr'
              ? 'Asistan ID bulunamadı. Lütfen yeni bir asistan oluşturun.'
              : 'Assistant ID not found. Please create a new assistant.');
          }

          const vapiResponse = await fetch(
            `${supabaseUrl}/functions/v1/update-vapi-agent`,
            {
              method: 'POST',
              headers: {
                'Authorization': `Bearer ${session.access_token}`,
                'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                assistantId: savedVapiId,
                name: config.name,
                description: config.description,
                provider: config.provider,
                model: config.model,
                voiceProvider: config.voiceProvider,
                voice: config.voice,
                language: config.language,
                temperature: config.temperature,
                maxTokens: config.maxTokens,
                systemPrompt: config.systemPrompt,
                firstMessage: config.firstMessage,
                interruptible: config.interruptible,
                endCallMessage: config.endCallMessage,
                tools: config.tools,
                stability: config.stability,
                similarityBoost: config.similarityBoost,
                style: config.style,
                speed: config.speed,
                optimizeStreamingLatency: config.optimizeStreamingLatency,
                useSpeakerBoost: config.useSpeakerBoost,
              }),
            }
          );

          agentResult = await vapiResponse.json();

          if (!agentResult.success) {
            throw new Error(agentResult.error || 'Failed to update agent in VAPI');
          }
        }
      } else {
        // Create new agent
        if (aiPlatform === 'elevenlabs') {
          // Create agent in ElevenLabs
          const elevenlabsResponse = await fetch(
            `${supabaseUrl}/functions/v1/create-elevenlabs-agent`,
            {
              method: 'POST',
              headers: {
                'Authorization': `Bearer ${session.access_token}`,
                'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                name: config.name,
                description: config.description,
                provider: config.provider,
                model: config.model,
                voice: config.voice,
                language: config.language,
                temperature: config.temperature,
                maxTokens: config.maxTokens,
                systemPrompt: config.systemPrompt,
                firstMessage: config.firstMessage,
                interruptible: config.interruptible,
                endCallMessage: config.endCallMessage,
                tools: config.tools,
              }),
            }
          );

          agentResult = await elevenlabsResponse.json();

          if (!agentResult.success) {
            throw new Error(agentResult.error || 'Failed to create agent in ElevenLabs');
          }
        } else {
          // Create agent in VAPI
          const vapiResponse = await fetch(
            `${supabaseUrl}/functions/v1/create-vapi-agent`,
            {
              method: 'POST',
              headers: {
                'Authorization': `Bearer ${session.access_token}`,
                'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                ...config,
              }),
            }
          );

          agentResult = await vapiResponse.json();

          if (!agentResult.success) {
            throw new Error(agentResult.error || 'Failed to create agent in VAPI');
          }
        }
      }

      // Save to database
      let agentData;
      let dbError;

      if (editingAgentId) {
        // Update existing agent
        const { data, error } = await supabase
          .from('ai_agents')
          .update({
            name: config.name,
            description: config.description,
            provider: config.provider,
            model: config.model,
            voice: config.voice,
            voice_provider: config.voiceProvider,
            language: config.language,
            temperature: config.temperature,
            max_tokens: config.maxTokens,
            system_prompt: config.systemPrompt,
            first_message: config.firstMessage,
            interruptible: config.interruptible,
            end_call_message: config.endCallMessage,
            platform: aiPlatform,
            tools: config.tools,
            knowledge_base: config.knowledgeBase,
            avatar_url: config.avatarUrl || null,
            persona: config.persona || '',
            task_properties: config.taskProperties || '',
            scoring_criteria: config.scoringCriteria || [],
            analysis_language: config.analysisLanguage || 'tr',
            analysis_channel: config.analysisChannel || 'user',
            updated_at: new Date().toISOString(),
          })
          .eq('id', editingAgentId)
          .select()
          .single();

        agentData = data;
        dbError = error;
      } else {
        // Insert new agent
        const { data, error } = await supabase
          .from('ai_agents')
          .insert({
            user_id: user.id,
            tenant_id: userProfile.tenant_id,
            name: config.name,
            description: config.description,
            provider: config.provider,
            model: config.model,
            voice: config.voice,
            voice_provider: config.voiceProvider,
            language: config.language,
            temperature: config.temperature,
            max_tokens: config.maxTokens,
            system_prompt: config.systemPrompt,
            first_message: config.firstMessage,
            interruptible: config.interruptible,
            end_call_message: config.endCallMessage,
            platform: aiPlatform,
            tools: config.tools,
            knowledge_base: config.knowledgeBase,
            avatar_url: config.avatarUrl || null,
            persona: config.persona || '',
            task_properties: config.taskProperties || '',
            scoring_criteria: config.scoringCriteria || [],
            analysis_language: config.analysisLanguage || 'tr',
            analysis_channel: config.analysisChannel || 'user',
            elevenlabs_agent_id: aiPlatform === 'elevenlabs' ? agentResult.agent_id : null,
            vapi_assistant_id: aiPlatform === 'vapi' ? agentResult.assistant_id : null,
            status: 'active',
          })
          .select()
          .single();

        agentData = data;
        dbError = error;
      }

      if (dbError) throw dbError;

      // Save agent IDs for document upload
      setSavedAgentId(agentData.id);
      if (aiPlatform === 'elevenlabs') {
        setSavedElevenlabsId(agentResult.agent_id!);
      } else {
        setSavedVapiId(agentResult.assistant_id!);
      }

      // Reload saved agents list
      if (userProfile?.tenant_id) {
        const { data: updatedAgents } = await supabase
          .from('ai_agents')
          .select('*')
          .eq('tenant_id', userProfile.tenant_id)
          .order('created_at', { ascending: false });

        if (updatedAgents) {
          setSavedAgents(updatedAgents);
        }
      }

      // Upload pending documents if any
      if (pendingFiles.length > 0 && !editingAgentId) {
        if (aiPlatform === 'elevenlabs') {
          await uploadPendingDocuments(agentData.id, agentResult.agent_id!, undefined);
        } else if (aiPlatform === 'vapi') {
          await uploadPendingDocuments(agentData.id, undefined, agentResult.assistant_id!);
        }
        setSuccess(
          language === 'tr'
            ? `Asistan ve ${pendingFiles.length} doküman başarıyla yüklendi!`
            : `Assistant and ${pendingFiles.length} document(s) uploaded successfully!`
        );
      } else {
        const platformName = aiPlatform === 'elevenlabs' ? 'Sasistan A' : 'Sasistan B';
        if (editingAgentId) {
          setSuccess(
            language === 'tr'
              ? `Asistan başarıyla güncellendi!`
              : `Assistant updated successfully!`
          );
        } else {
          setSuccess(
            language === 'tr'
              ? `Asistan ${platformName}'da başarıyla oluşturuldu! Şimdi bilgi tabanına doküman yükleyebilirsiniz.`
              : `Assistant created successfully in ${platformName}! You can now upload documents to the knowledge base.`
          );
        }
      }

      // Show detailed results
      console.log(`${aiPlatform.toUpperCase()} Result:`, agentResult);
    } catch (err: any) {
      console.error('Error saving agent:', err);
      setError(
        language === 'tr'
          ? `Hata: ${err.message}`
          : `Error: ${err.message}`
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleTest = () => {
    if (!savedAgentId) {
      setError(language === 'tr'
        ? 'Test edebilmek için önce asistanı kaydetmeniz gerekiyor.'
        : 'You need to save the assistant first before testing.');
      return;
    }
    if (aiPlatform === 'elevenlabs' && !savedElevenlabsId) {
      setError(language === 'tr'
        ? 'Test edebilmek için önce asistanı kaydetmeniz gerekiyor.'
        : 'You need to save the assistant first before testing.');
      return;
    }
    if (aiPlatform === 'vapi' && !savedVapiId) {
      setError(language === 'tr'
        ? 'Test edebilmek için önce asistanı kaydetmeniz gerekiyor.'
        : 'You need to save the assistant first before testing.');
      return;
    }
    setShowTestModal(true);
  };

  const startVapiCall = async () => {
    if (!vapiPublicKey) {
      setError(language === 'tr'
        ? 'Public Key bulunamadı. Lütfen ayarlardan ekleyin.'
        : 'Public Key not found. Please add it in settings.');
      return;
    }

    if (!savedVapiId) {
      setError(language === 'tr'
        ? 'Asistan ID bulunamadı.'
        : 'Assistant ID not found.');
      return;
    }

    try {
      console.log('Creating VAPI instance with public key');
      vapiInstanceRef.current = new Vapi(vapiPublicKey);

      vapiInstanceRef.current.on('call-start', () => {
        setIsVapiCallActive(true);
        setError(null);
      });

      vapiInstanceRef.current.on('call-end', () => {
        setIsVapiCallActive(false);
      });

      vapiInstanceRef.current.on('error', (error: any) => {
        console.error('VAPI Error:', error);
        setIsVapiCallActive(false);
        setError(language === 'tr'
          ? `Arama hatası: ${error.message || 'Bilinmeyen hata'}`
          : `Call error: ${error.message || 'Unknown error'}`);
      });

      await vapiInstanceRef.current.start(savedVapiId);
    } catch (err: any) {
      console.error('Error starting VAPI call:', err);
      setIsVapiCallActive(false);
      setError(language === 'tr'
        ? `Arama başlatılamadı: ${err.message}`
        : `Failed to start call: ${err.message}`);
    }
  };

  const endVapiCall = () => {
    if (vapiInstanceRef.current) {
      vapiInstanceRef.current.stop();
      setIsVapiCallActive(false);
    }
  };

  useEffect(() => {
    return () => {
      if (vapiInstanceRef.current) {
        vapiInstanceRef.current.stop();
      }
    };
  }, []);

  const handleEditAgent = (agent: any) => {
    if (!canEdit) return;
    setEditingAgentId(agent.id);
    setSavedAgentId(agent.id);
    setSavedElevenlabsId(agent.elevenlabs_agent_id);
    setSavedVapiId(agent.vapi_assistant_id);

    // Set platform based on saved data
    const agentPlatform = agent.platform || (agent.elevenlabs_agent_id ? 'elevenlabs' : 'vapi');
    setAiPlatform(agentPlatform);

    setConfig({
      name: agent.name,
      description: agent.description || '',
      provider: agent.provider,
      model: agent.model,
      voice: agent.voice,
      voiceProvider: agent.voice_provider || 'elevenlabs',
      language: agent.language,
      temperature: agent.temperature,
      maxTokens: agent.max_tokens,
      systemPrompt: agent.system_prompt || '',
      firstMessage: agent.first_message,
      interruptible: agent.interruptible,
      endCallMessage: agent.end_call_message,
      tools: agent.tools || [],
      knowledgeBase: agent.knowledge_base || [],
      avatarUrl: agent.avatar_url || '',
      persona: agent.persona || '',
      taskProperties: agent.task_properties || '',
      scoringCriteria: Array.isArray(agent.scoring_criteria) ? agent.scoring_criteria : [],
      analysisLanguage: agent.analysis_language || 'tr',
      analysisChannel: agent.analysis_channel || 'user',
    });

    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCancelEdit = () => {
    setEditingAgentId(null);
    setSavedAgentId(null);
    setSavedElevenlabsId(null);
    setSavedVapiId(null);

    setConfig({
      name: language === 'tr' ? 'Yeni Asistan' : 'New Assistant',
      description: '',
      provider: 'openai',
      model: 'gpt-4o-mini-2024-07-18',
      voiceProvider: 'playht',
      voice: '',
      language: 'tr-TR',
      temperature: 0.7,
      maxTokens: 1000,
      systemPrompt: '',
      firstMessage: language === 'tr' ? 'Merhaba! Size nasıl yardımcı olabilirim?' : 'Hello! How can I help you?',
      interruptible: true,
      endCallMessage: language === 'tr' ? 'Görüşmek üzere, iyi günler!' : 'Goodbye, have a great day!',
      stability: 0.5,
      similarityBoost: 0.75,
      style: 0,
      speed: 1.0,
      optimizeStreamingLatency: 0,
      useSpeakerBoost: true,
      responseDelaySeconds: 0.4,
      llmRequestDelaySeconds: 0.1,
      numWordsToInterruptAssistant: 3,
      maxDurationSeconds: 1800,
      backgroundSound: 'off',
      backgroundSoundUrl: '',
      inputMinCharacters: 30,
      punctuationBoundaries: [],
      transcriberProvider: 'deepgram',
      transcriberModel: 'nova-2',
      transcriberLanguage: language === 'tr' ? 'tr' : 'en',
      confidenceThreshold: 0.4,
      useNumerals: false,
      keyterms: [],
      backchannelingEnabled: false,
      backgroundDenoisingEnabled: true,
      modelOutputInMessagesEnabled: false,
      tools: [
        { id: 'end_call', name: language === 'tr' ? 'Aramayı Sonlandır' : 'End call', description: language === 'tr' ? 'Asistana kullanıcıyla aramayı sonlandırma yeteneği verir' : 'Gives agent the ability to end the call with the user', enabled: false },
        { id: 'detect_language', name: language === 'tr' ? 'Dil Algılama' : 'Detect language', description: language === 'tr' ? 'Asistana konuşma sırasında dili değiştirme yeteneği verir' : 'Gives agent the ability to change the language during conversation', enabled: false },
        { id: 'skip_turn', name: language === 'tr' ? 'Sıra Atlama' : 'Skip turn', description: language === 'tr' ? 'Kullanıcı açıkça belirtirse asistan sırasını atlar' : 'Agent will skip its turn if user explicitly indicates they need a moment', enabled: false },
        { id: 'transfer_to_agent', name: language === 'tr' ? 'Asistana Aktar' : 'Transfer to agent', description: language === 'tr' ? 'Asistana aramayı başka bir yapay zeka asistanına aktarma yeteneği verir' : 'Gives agent the ability to transfer the call to another AI agent', enabled: false },
        { id: 'transfer_to_number', name: language === 'tr' ? 'Numaraya Aktar' : 'Transfer to number', description: language === 'tr' ? 'Asistana aramayı bir insana aktarma yeteneği verir' : 'Gives agent the ability to transfer the call to a human', enabled: false },
        { id: 'play_keypad_tone', name: language === 'tr' ? 'Tuş Tonu Çalma' : 'Play keypad touch tone', description: language === 'tr' ? 'Asistana telefon araması sırasında tuş tonları çalma yeteneği verir' : 'Gives agent the ability to play keypad touch tones during a phone call', enabled: false },
        { id: 'voicemail_detection', name: language === 'tr' ? 'Sesli Mesaj Algılama' : 'Voicemail detection', description: language === 'tr' ? 'Asistanın sesli mesaj sistemlerini algılamasını ve isteğe bağlı olarak mesaj bırakmasını sağlar' : 'Allows agent to detect voicemail systems and optionally leave a message', enabled: false }
      ],
      knowledgeBase: [],
      persona: '',
      taskProperties: '',
      scoringCriteria: [],
      analysisLanguage: 'tr',
      analysisChannel: 'user',
    });
  };

  const handleDeleteAgent = async (agentId: string) => {
    if (!confirm(language === 'tr'
      ? 'Bu asistanı silmek istediğinize emin misiniz?'
      : 'Are you sure you want to delete this assistant?')) {
      return;
    }

    try {
      const { error } = await supabase
        .from('ai_agents')
        .delete()
        .eq('id', agentId);

      if (error) throw error;

      setSavedAgents(savedAgents.filter(agent => agent.id !== agentId));
      setSuccess(language === 'tr' ? 'Asistan silindi' : 'Assistant deleted');

      if (editingAgentId === agentId) {
        handleCancelEdit();
      }
    } catch (error) {
      console.error('Error deleting agent:', error);
      setError(language === 'tr' ? 'Asistan silinirken hata oluştu' : 'Error deleting assistant');
    }
  };

  const handleSaveSipTrunk = async () => {
    if (!sipFormData.name || !sipFormData.sip_username || !sipFormData.sip_password || !sipFormData.sip_server) {
      setError(language === 'tr' ? 'Tüm alanları doldurun' : 'Please fill all fields');
      return;
    }

    try {
      setIsSavingSip(true);
      setError(null);
      const { data: { session } } = await supabase.auth.getSession();

      if (!session) {
        throw new Error('No session');
      }

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/import-sip-trunk`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
            'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(sipFormData)
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to import SIP trunk');
      }

      const result = await response.json();

      setSipTrunks([result.data.sip_trunk, ...sipTrunks]);
      setShowSipModal(false);
      setSipFormData({
        name: '',
        sip_username: '',
        sip_password: '',
        sip_server: '',
        sip_port: 5060
      });
      setSuccess(language === 'tr' ? 'SIP trunk başarıyla eklendi!' : 'SIP trunk added successfully!');
    } catch (error) {
      console.error('Error saving SIP trunk:', error);
      setError(error instanceof Error ? error.message : 'Failed to save SIP trunk');
    } finally {
      setIsSavingSip(false);
    }
  };

  const handleDeleteSipTrunk = async (id: string) => {
    if (!confirm(language === 'tr'
      ? 'Bu SIP trunk\'ı silmek istediğinize emin misiniz?'
      : 'Are you sure you want to delete this SIP trunk?')) {
      return;
    }

    try {
      const { error } = await supabase
        .from('sip_trunks')
        .delete()
        .eq('id', id);

      if (error) throw error;

      setSipTrunks(sipTrunks.filter(trunk => trunk.id !== id));
      setSuccess(language === 'tr' ? 'SIP trunk silindi' : 'SIP trunk deleted');
    } catch (error) {
      console.error('Error deleting SIP trunk:', error);
      setError(language === 'tr' ? 'SIP trunk silinirken hata oluştu' : 'Error deleting SIP trunk');
    }
  };

  const handleSaveVapiApiKey = async () => {
    if (!vapiApiKey.trim() && !vapiPublicKey.trim()) {
      setError(language === 'tr' ? 'En az bir API key girilmelidir' : 'At least one API key must be provided');
      return;
    }

    if (!userProfile?.tenant_id) {
      setError(language === 'tr' ? 'Tenant bilgisi bulunamadı' : 'Tenant information not found');
      return;
    }

    try {
      setIsLoadingApiData(true);

      const updateData: any = {};
      if (vapiApiKey.trim()) updateData.vapi_api_key = vapiApiKey;
      if (vapiPublicKey.trim()) updateData.vapi_public_key = vapiPublicKey;

      const { error: updateError } = await supabase
        .from('tenants')
        .update(updateData)
        .eq('id', userProfile.tenant_id);

      if (updateError) throw updateError;

      setSuccess(language === 'tr' ? 'API key\'leri başarıyla kaydedildi!' : 'API keys saved successfully!');
      setTimeout(() => setSuccess(null), 3000);
    } catch (error) {
      console.error('Error saving VAPI API keys:', error);
      setError(language === 'tr'
        ? 'API key\'leri kaydedilirken bir hata oluştu.'
        : 'An error occurred while saving API keys.');
      setTimeout(() => setError(null), 5000);
    } finally {
      setIsLoadingApiData(false);
    }
  };

  const handleSaveApiKey = async () => {
    if (!elevenlabsApiKey.trim()) {
      setError(language === 'tr' ? 'API key boş olamaz' : 'API key cannot be empty');
      return;
    }

    if (!userProfile?.tenant_id) {
      setError(language === 'tr' ? 'Tenant bilgisi bulunamadı' : 'Tenant information not found');
      return;
    }

    try {
      setIsLoadingApiData(true);
      setApiKeyStatus('idle');

      const { error: updateError } = await supabase
        .from('tenants')
        .update({ elevenlabs_api_key: elevenlabsApiKey })
        .eq('id', userProfile.tenant_id);

      if (updateError) throw updateError;

      setApiKeyStatus('success');
      setSuccess(language === 'tr' ? 'API key başarıyla kaydedildi!' : 'API key saved successfully!');

      await fetchElevenlabsData();
    } catch (error) {
      console.error('Error saving API key:', error);
      setApiKeyStatus('error');
      setError(language === 'tr'
        ? 'API key kaydedilirken bir hata oluştu.'
        : 'An error occurred while saving the API key.');
    } finally {
      setIsLoadingApiData(false);
    }
  };

  const fetchElevenlabsData = async () => {
    if (!elevenlabsApiKey.trim()) {
      setError(language === 'tr' ? 'Lütfen önce API key girin' : 'Please enter an API key first');
      return;
    }

    try {
      setIsLoadingApiData(true);
      setApiKeyStatus('idle');

      const response = await fetch('https://api.elevenlabs.io/v1/voices', {
        headers: {
          'xi-api-key': elevenlabsApiKey
        }
      });

      if (!response.ok) {
        throw new Error('Invalid API key or API error');
      }

      const data = await response.json();

      setApiKeyStatus('success');
      setSuccess(language === 'tr'
        ? `API key doğrulandı! ${data.voices?.length || 0} ses bulundu.`
        : `API key validated! Found ${data.voices?.length || 0} voices.`);

      console.log('ElevenLabs API Data:', data);
    } catch (error) {
      console.error('Error fetching ElevenLabs data:', error);
      setApiKeyStatus('error');
      setError(language === 'tr'
        ? 'Geçersiz API key veya API hatası.'
        : 'Invalid API key or API error.');
    } finally {
      setIsLoadingApiData(false);
    }
  };

  const tabs = [
    { id: 'general', label: language === 'tr' ? 'Genel' : 'General', icon: Brain },
    { id: 'model', label: language === 'tr' ? 'Model' : 'Model', icon: Settings },
    { id: 'voice', label: language === 'tr' ? 'Ses' : 'Voice', icon: Mic },
    { id: 'tools', label: language === 'tr' ? 'Araçlar' : 'Tools', icon: Sparkles },
    { id: 'knowledge', label: language === 'tr' ? 'Bilgi Tabanı' : 'Knowledge', icon: MessageSquare },
    { id: 'advanced', label: language === 'tr' ? 'Gelişmiş' : 'Advanced', icon: Volume2 },
    { id: 'persona', label: 'Persona', icon: User },
    { id: 'taskProperties', label: language === 'tr' ? 'Görev Özellikleri' : 'Task Properties', icon: ClipboardList },
    { id: 'settings', label: language === 'tr' ? 'Ayarlar' : 'Settings', icon: Key }
  ];

  return (
    <div>
      <div className="max-w-7xl mx-auto">
        {savedAgents.length > 0 && (() => {
          const filteredAgents = savedAgents.filter(agent =>
            agent.name?.toLowerCase().includes(agentSearchQuery.toLowerCase()) ||
            agent.description?.toLowerCase().includes(agentSearchQuery.toLowerCase())
          );
          return (
          <div className="mb-8 bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 bg-gradient-to-r from-slate-50 to-gray-50">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Bot className="w-5 h-5 text-blue-600" />
                  <h3 className="text-lg font-semibold text-gray-900">
                    {language === 'tr' ? 'Kayıtlı Asistanlar' : 'Saved Assistants'}
                  </h3>
                  <span className="px-2 py-0.5 text-xs font-medium bg-blue-100 text-blue-700 rounded-full">
                    {filteredAgents.length}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {editingAgentId && (
                    <button
                      onClick={handleCancelEdit}
                      className="px-3 py-1.5 text-sm bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 rounded-lg flex items-center gap-1.5 transition-colors font-medium"
                    >
                      <X className="w-3.5 h-3.5" />
                      {language === 'tr' ? 'İptal' : 'Cancel'}
                    </button>
                  )}
                  <div className="flex items-center bg-gray-100 rounded-lg p-0.5">
                    <button
                      onClick={() => setAgentViewMode('list')}
                      className={`p-1.5 rounded-md transition-colors ${agentViewMode === 'list' ? 'bg-white shadow-sm text-blue-600' : 'text-gray-500 hover:text-gray-700'}`}
                    >
                      <List className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setAgentViewMode('grid')}
                      className={`p-1.5 rounded-md transition-colors ${agentViewMode === 'grid' ? 'bg-white shadow-sm text-blue-600' : 'text-gray-500 hover:text-gray-700'}`}
                    >
                      <LayoutGrid className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
              {savedAgents.length > 4 && (
                <div className="mt-3 relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="text"
                    value={agentSearchQuery}
                    onChange={(e) => setAgentSearchQuery(e.target.value)}
                    placeholder={language === 'tr' ? 'Asistan ara...' : 'Search assistants...'}
                    className="w-full sm:w-72 pl-9 pr-3 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-100 focus:border-blue-300 bg-white"
                  />
                </div>
              )}
            </div>

            {isLoadingSavedAgents ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
              </div>
            ) : filteredAgents.length === 0 ? (
              <div className="py-8 text-center text-gray-500 text-sm">
                {language === 'tr' ? 'Eşleşen asistan bulunamadı' : 'No matching assistants found'}
              </div>
            ) : agentViewMode === 'list' ? (
              <div className="divide-y divide-gray-100 max-h-[400px] overflow-y-auto">
                {filteredAgents.map((agent) => (
                  <div
                    key={agent.id}
                    className={`flex items-center gap-4 px-5 py-3 transition-colors cursor-pointer group ${
                      editingAgentId === agent.id
                        ? 'bg-blue-50 border-l-4 border-l-blue-500'
                        : 'hover:bg-gray-50 border-l-4 border-l-transparent'
                    }`}
                    onClick={() => handleEditAgent(agent)}
                  >
                    <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 overflow-hidden ${
                      editingAgentId === agent.id
                        ? 'bg-blue-100'
                        : 'bg-gray-100 group-hover:bg-blue-50'
                    } ${parseAvatarUrl(agent.avatar_url).isAnimated ? parseAvatarUrl(agent.avatar_url).animationClass : ''}`}>
                      {agent.avatar_url ? (
                        <img src={parseAvatarUrl(agent.avatar_url).url} alt={agent.name} className="w-full h-full object-cover" />
                      ) : (
                        <Bot className={`w-4.5 h-4.5 ${editingAgentId === agent.id ? 'text-blue-600' : 'text-gray-500 group-hover:text-blue-500'}`} />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <h4 className="font-medium text-gray-900 text-sm truncate">{agent.name}</h4>
                        {editingAgentId === agent.id && (
                          <span className="px-1.5 py-0.5 text-[10px] font-semibold bg-blue-100 text-blue-700 rounded">
                            {language === 'tr' ? 'Düzenleniyor' : 'Editing'}
                          </span>
                        )}
                      </div>
                      {agent.description && (
                        <p className="text-xs text-gray-500 truncate mt-0.5">{agent.description}</p>
                      )}
                    </div>
                    <div className="hidden sm:flex items-center gap-4 text-xs text-gray-400 flex-shrink-0">
                      {canEdit && (
                        <span className="flex items-center gap-1">
                          <Brain className="w-3 h-3" />
                          {agent.model?.split('-').slice(0, 2).join('-')}
                        </span>
                      )}
                      <span className="flex items-center gap-1">
                        <Mic className="w-3 h-3" />
                        {agent.language}
                      </span>
                    </div>
                    {canEdit && (
                    <div className="flex items-center gap-1 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={(e) => { e.stopPropagation(); handleEditAgent(agent); }}
                        className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
                        title={language === 'tr' ? 'Düzenle' : 'Edit'}
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); handleDeleteAgent(agent.id); }}
                        className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                        title={language === 'tr' ? 'Sil' : 'Delete'}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 max-h-[400px] overflow-y-auto">
                {filteredAgents.map((agent) => (
                  <div
                    key={agent.id}
                    onClick={() => handleEditAgent(agent)}
                    className={`rounded-xl p-3.5 border transition-all cursor-pointer group ${
                      editingAgentId === agent.id
                        ? 'border-blue-400 bg-blue-50 shadow-sm'
                        : 'border-gray-200 hover:border-blue-300 hover:shadow-md bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-3 mb-2">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center overflow-hidden ${
                        editingAgentId === agent.id ? 'bg-blue-100' : 'bg-gray-100 group-hover:bg-blue-50'
                      } ${parseAvatarUrl(agent.avatar_url).isAnimated ? parseAvatarUrl(agent.avatar_url).animationClass : ''}`}>
                        {agent.avatar_url ? (
                          <img src={parseAvatarUrl(agent.avatar_url).url} alt={agent.name} className="w-full h-full object-cover" />
                        ) : (
                          <Bot className={`w-4 h-4 ${editingAgentId === agent.id ? 'text-blue-600' : 'text-gray-500 group-hover:text-blue-500'}`} />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="font-medium text-gray-900 text-sm truncate">{agent.name}</h4>
                      </div>
                      {editingAgentId === agent.id && (
                        <span className="px-1.5 py-0.5 text-[10px] font-semibold bg-blue-100 text-blue-700 rounded flex-shrink-0">
                          {language === 'tr' ? 'Aktif' : 'Active'}
                        </span>
                      )}
                    </div>
                    {agent.description && (
                      <p className="text-xs text-gray-500 line-clamp-1 mb-2">{agent.description}</p>
                    )}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3 text-[11px] text-gray-400">
                        {canEdit && (
                          <span className="flex items-center gap-1">
                            <Brain className="w-3 h-3" />
                            {agent.model?.split('-').slice(0, 2).join('-')}
                          </span>
                        )}
                        <span className="flex items-center gap-1">
                          <Mic className="w-3 h-3" />
                          {agent.language}
                        </span>
                      </div>
                      {canEdit && (
                      <button
                        onClick={(e) => { e.stopPropagation(); handleDeleteAgent(agent.id); }}
                        className="p-1 text-gray-300 hover:text-red-500 rounded transition-colors opacity-0 group-hover:opacity-100"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          );
        })()}

        <div className="flex items-center justify-end mb-8">
          <div className="flex items-center space-x-3">
            <button
              onClick={handleTest}
              disabled={isSaving}
              className="flex items-center space-x-2 px-6 py-3 bg-white border-2 border-gray-300 rounded-xl hover:bg-gray-50 hover:border-blue-400 hover:shadow-md transition-all disabled:opacity-50 disabled:cursor-not-allowed font-semibold"
            >
              <Play className="w-4 h-4" />
              <span>{language === 'tr' ? 'Test Et' : 'Test'}</span>
            </button>
            <button
              onClick={handleSave}
              disabled={isSaving}
              className={`flex items-center space-x-2 px-6 py-3 text-white rounded-xl shadow-lg hover:shadow-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed font-semibold ${
                aiPlatform === 'elevenlabs'
                  ? 'bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700'
                  : 'bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700'
              }`}
            >
              {isSaving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>
                {isSaving
                  ? (language === 'tr' ? 'Kaydediliyor...' : 'Saving...')
                  : editingAgentId
                    ? (language === 'tr' ? 'Güncelle' : 'Update')
                    : (language === 'tr' ? 'Kaydet' : 'Save')}
              </span>
            </button>
          </div>
        </div>

        {error && (
          <div className="mb-6 p-5 bg-gradient-to-r from-red-50 to-pink-50 border-2 border-red-200 rounded-xl shadow-md">
            <div className="flex items-start space-x-3">
              <div className="flex-shrink-0">
                <svg className="w-5 h-5 text-red-600" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                </svg>
              </div>
              <div className="flex-1">
                <h3 className="text-sm font-medium text-red-800">
                  {language === 'tr' ? 'Hata Oluştu' : 'Error Occurred'}
                </h3>
                <p className="text-sm text-red-700 mt-1">{error}</p>
              </div>
              <button
                onClick={() => setError(null)}
                className="flex-shrink-0 text-red-400 hover:text-red-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}

        {success && (
          <div className="mb-6 p-5 bg-gradient-to-r from-green-50 to-emerald-50 border-2 border-green-200 rounded-xl shadow-md">
            <div className="flex items-start space-x-3">
              <div className="flex-shrink-0">
                <svg className="w-5 h-5 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
              </div>
              <div className="flex-1">
                <h3 className="text-sm font-medium text-green-800">
                  {language === 'tr' ? 'Başarılı!' : 'Success!'}
                </h3>
                <p className="text-sm text-green-700 mt-1">{success}</p>
              </div>
              <button
                onClick={() => setSuccess(null)}
                className="flex-shrink-0 text-green-400 hover:text-green-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          <div className="lg:col-span-1">
            <div className="bg-white rounded-2xl shadow-xl border-2 border-gray-100 overflow-hidden">
              <div className="p-6 bg-gradient-to-br from-blue-50 to-purple-50 border-b-2 border-gray-200">
                <h2 className="text-lg font-bold text-gray-900">
                  {language === 'tr' ? 'Yapılandırma' : 'Configuration'}
                </h2>
              </div>
              <nav className="p-3">
                {tabs.map((tab) => {
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id as any)}
                      className={`group w-full flex items-center space-x-3 px-4 py-3 rounded-xl transition-all duration-200 ${
                        activeTab === tab.id
                          ? 'bg-gradient-to-r from-blue-500 to-cyan-500 text-white shadow-lg scale-[1.02]'
                          : 'text-gray-700 hover:bg-gradient-to-r hover:from-blue-50 hover:to-cyan-50 hover:shadow-md'
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                      <span className="font-medium">{tab.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
          </div>

          <div className="lg:col-span-3">
            <div className="bg-white rounded-2xl shadow-xl border-2 border-gray-100 p-8">
              {activeTab === 'general' && (
                <div className="space-y-6">
                  <div>
                    <label className="block text-sm font-semibold text-gray-800 mb-3">
                      {language === 'tr' ? 'AI Platform' : 'AI Platform'}
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        disabled={editingAgentId !== null}
                        onClick={() => {
                          setAiPlatform('elevenlabs');
                          setConfig({
                            ...config,
                            voiceProvider: 'elevenlabs',
                            voice: '',
                            provider: 'openai',
                            model: 'gpt-4o-mini-2024-07-18'
                          });
                        }}
                        className={`flex items-center justify-center space-x-3 p-4 rounded-xl border-2 transition-all ${
                          editingAgentId !== null
                            ? 'opacity-50 cursor-not-allowed bg-gray-100'
                            : aiPlatform === 'elevenlabs'
                            ? 'border-blue-600 bg-blue-50 shadow-md'
                            : 'border-gray-300 hover:border-blue-400 hover:bg-blue-50'
                        }`}
                      >
                        <Volume2 className={`w-5 h-5 ${aiPlatform === 'elevenlabs' ? 'text-blue-600' : 'text-gray-600'}`} />
                        <span className={`font-medium ${aiPlatform === 'elevenlabs' ? 'text-blue-900' : 'text-gray-700'}`}>
                          Sasistan A
                        </span>
                      </button>
                      <button
                        type="button"
                        disabled={editingAgentId !== null}
                        onClick={() => {
                          setAiPlatform('vapi');
                          setConfig({
                            ...config,
                            voiceProvider: 'playht',
                            voice: '',
                            provider: 'openai',
                            model: 'gpt-4o-mini'
                          });
                        }}
                        className={`flex items-center justify-center space-x-3 p-4 rounded-xl border-2 transition-all ${
                          editingAgentId !== null
                            ? 'opacity-50 cursor-not-allowed bg-gray-100'
                            : aiPlatform === 'vapi'
                            ? 'border-green-600 bg-green-50 shadow-md'
                            : 'border-gray-300 hover:border-green-400 hover:bg-green-50'
                        }`}
                      >
                        <Phone className={`w-5 h-5 ${aiPlatform === 'vapi' ? 'text-green-600' : 'text-gray-600'}`} />
                        <span className={`font-medium ${aiPlatform === 'vapi' ? 'text-green-900' : 'text-gray-700'}`}>
                          Sasistan B
                        </span>
                      </button>
                    </div>
                    <p className="mt-2 text-xs text-gray-600">
                      {aiPlatform === 'elevenlabs'
                        ? (language === 'tr' ? 'Sasistan A: En doğal ses senteziyle sesli asistanlar' : 'Sasistan A: Voice assistants with the most natural speech synthesis')
                        : (language === 'tr' ? 'Sasistan B: Gelişmiş telefon entegrasyonlu yapay zeka asistanları' : 'Sasistan B: Advanced AI assistants with phone integration')}
                    </p>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-800 mb-2">
                      {language === 'tr' ? 'Asistan Adı' : 'Assistant Name'}
                    </label>
                    <input
                      type="text"
                      value={config.name}
                      onChange={(e) => setConfig({ ...config, name: e.target.value })}
                      className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all hover:border-blue-400"
                      placeholder={language === 'tr' ? 'Asistan adını girin' : 'Enter assistant name'}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-800 mb-2">
                      {language === 'tr' ? 'Açıklama' : 'Description'}
                    </label>
                    <textarea
                      value={config.description}
                      onChange={(e) => setConfig({ ...config, description: e.target.value })}
                      rows={3}
                      className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all hover:border-blue-400"
                      placeholder={language === 'tr' ? 'Asistan açıklamasını girin' : 'Enter assistant description'}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-800 mb-2">
                      {language === 'tr' ? 'Avatar / Profil Resmi' : 'Avatar / Profile Image'}
                    </label>
                    <p className="text-xs text-gray-500 mb-3">
                      {language === 'tr' ? 'Asistanin gorunumunu secin - senaryolarda ve listelerde gorunur' : 'Choose the assistant appearance - shown in scenarios and lists'}
                    </p>

                    <div className="flex gap-1 mb-3 bg-gray-100 rounded-lg p-0.5">
                      <button
                        type="button"
                        onClick={() => setAvatarTab('static')}
                        className={`flex-1 py-1.5 px-3 rounded-md text-xs font-semibold transition-all ${avatarTab === 'static' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                      >
                        {language === 'tr' ? 'Statik Avatarlar' : 'Static Avatars'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setAvatarTab('animated')}
                        className={`flex-1 py-1.5 px-3 rounded-md text-xs font-semibold transition-all flex items-center justify-center gap-1.5 ${avatarTab === 'animated' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                      >
                        <Sparkles className="w-3 h-3" />
                        {language === 'tr' ? 'Hareketli Avatarlar' : 'Animated Avatars'}
                      </button>
                    </div>

                    <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-8 gap-2">
                      <button
                        type="button"
                        onClick={() => setConfig({ ...config, avatarUrl: '' })}
                        className={`relative aspect-square rounded-xl border-2 flex items-center justify-center transition-all ${
                          !config.avatarUrl ? 'border-blue-500 bg-blue-50 shadow-md ring-2 ring-blue-200' : 'border-gray-200 hover:border-gray-300 bg-gray-50'
                        }`}
                      >
                        <Bot className={`w-5 h-5 ${!config.avatarUrl ? 'text-blue-600' : 'text-gray-400'}`} />
                        {!config.avatarUrl && (
                          <div className="absolute -top-1 -right-1 w-4 h-4 bg-blue-500 rounded-full flex items-center justify-center">
                            <svg className="w-2.5 h-2.5 text-white" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" /></svg>
                          </div>
                        )}
                      </button>
                      {(avatarTab === 'static' ? PREDEFINED_AVATARS : ANIMATED_AVATARS).map((avatar) => {
                        const avatarValue = avatar.animated ? `animated:${avatar.animationClass}:${avatar.url}` : avatar.url;
                        const isSelected = config.avatarUrl === avatarValue;
                        return (
                          <button
                            key={avatar.id}
                            type="button"
                            onClick={() => setConfig({ ...config, avatarUrl: avatarValue })}
                            className={`relative aspect-square rounded-xl border-2 overflow-hidden transition-all ${
                              isSelected ? 'border-blue-500 shadow-md ring-2 ring-blue-200' : 'border-gray-200 hover:border-blue-300 hover:shadow-sm'
                            } ${avatar.animated ? avatar.animationClass : ''}`}
                            title={language === 'tr' ? avatar.label.tr : avatar.label.en}
                          >
                            <img src={avatar.url} alt={language === 'tr' ? avatar.label.tr : avatar.label.en} className="w-full h-full object-cover" />
                            {isSelected && (
                              <div className="absolute -top-1 -right-1 w-4 h-4 bg-blue-500 rounded-full flex items-center justify-center z-10">
                                <svg className="w-2.5 h-2.5 text-white" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" /></svg>
                              </div>
                            )}
                            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent p-1">
                              <span className="text-[8px] text-white font-medium leading-tight block truncate">
                                {language === 'tr' ? avatar.label.tr : avatar.label.en}
                              </span>
                            </div>
                            {avatar.animated && (
                              <div className="absolute top-0.5 left-0.5 px-1 py-0.5 bg-gradient-to-r from-blue-500 to-cyan-500 rounded text-[7px] text-white font-bold">
                                GIF
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-800 mb-2">
                      {language === 'tr' ? 'İlk Mesaj' : 'First Message'}
                    </label>
                    <textarea
                      value={config.firstMessage}
                      onChange={(e) => setConfig({ ...config, firstMessage: e.target.value })}
                      rows={2}
                      className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all hover:border-blue-400"
                    />

                    <div className="mt-3 flex items-center justify-between p-4 bg-gradient-to-r from-blue-50 to-cyan-50 rounded-xl border-2 border-blue-200">
                      <div className="flex-1">
                        <h4 className="text-sm font-medium text-gray-900">
                          {language === 'tr' ? 'Kesintiye Uğratılabilir' : 'Interruptible'}
                        </h4>
                        <p className="text-xs text-gray-600 mt-0.5">
                          {language === 'tr'
                            ? 'Asistan konuşurken kullanıcı tarafından kesilebilir'
                            : 'Allow user to interrupt the assistant while speaking'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setConfig({ ...config, interruptible: !config.interruptible })}
                        className={`relative inline-flex h-7 w-12 items-center rounded-full transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 shadow-md ${
                          config.interruptible ? 'bg-gradient-to-r from-blue-600 to-cyan-600' : 'bg-gray-300'
                        }`}
                      >
                        <span
                          className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-lg transition-transform ${
                            config.interruptible ? 'translate-x-6' : 'translate-x-1'
                          }`}
                        />
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-800 mb-2">
                      {language === 'tr' ? 'Kapanış Mesajı' : 'End Call Message'}
                    </label>
                    <textarea
                      value={config.endCallMessage}
                      onChange={(e) => setConfig({ ...config, endCallMessage: e.target.value })}
                      rows={2}
                      className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all hover:border-blue-400"
                    />
                  </div>
                </div>
              )}

              {activeTab === 'model' && (
                <div className="space-y-6">
                  <div>
                    <label className="block text-sm font-semibold text-gray-800 mb-2">
                      {language === 'tr' ? 'Sağlayıcı Seçimi' : 'Provider Selection'}
                    </label>
                    <select
                      value={config.provider}
                      onChange={(e) => {
                        const newProvider = e.target.value;
                        const firstModel = modelsByProvider[newProvider]?.[0]?.value || '';
                        setConfig({ ...config, provider: newProvider, model: firstModel });
                      }}
                      className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all hover:border-blue-400 bg-white font-medium cursor-pointer"
                    >
                      {providers.map((provider) => (
                        <option key={provider.value} value={provider.value}>
                          {provider.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-800 mb-2">
                      {language === 'tr' ? 'Model Seçimi' : 'Model Selection'}
                    </label>
                    <select
                      value={config.model}
                      onChange={(e) => setConfig({ ...config, model: e.target.value })}
                      className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all hover:border-blue-400 bg-white font-medium cursor-pointer"
                    >
                      {availableModels.map((model) => (
                        <option key={model.value} value={model.value}>
                          {model.label}
                        </option>
                      ))}
                    </select>

                    {(() => {
                      const selectedModel = availableModels.find(m => m.value === config.model);
                      if (selectedModel && (selectedModel.cost || selectedModel.latency)) {
                        return (
                          <div className="mt-3 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                            <div className="flex items-center justify-between text-sm">
                              {selectedModel.cost && (
                                <div className="flex items-center gap-2">
                                  <span className="font-semibold text-blue-900">
                                    {language === 'tr' ? 'Maliyet:' : 'Cost:'}
                                  </span>
                                  <span className="text-blue-700 font-mono">
                                    {selectedModel.cost}
                                    <span className="text-xs text-blue-600 ml-1">
                                      {language === 'tr' ? '/ 1M token' : '/ 1M tokens'}
                                    </span>
                                  </span>
                                </div>
                              )}
                              {selectedModel.latency && (
                                <div className="flex items-center gap-2">
                                  <span className="font-semibold text-blue-900">
                                    {language === 'tr' ? 'Gecikme:' : 'Latency:'}
                                  </span>
                                  <span className="text-blue-700 font-mono">
                                    {selectedModel.latency}
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      }
                      return null;
                    })()}
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-800 mb-2">
                      {language === 'tr' ? 'Sistem İstemi' : 'System Prompt'}
                    </label>
                    <textarea
                      value={config.systemPrompt}
                      onChange={(e) => setConfig({ ...config, systemPrompt: e.target.value })}
                      rows={8}
                      className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all hover:border-blue-400 font-mono text-sm bg-gray-50"
                      placeholder={language === 'tr'
                        ? 'Asistanın davranışını ve rolünü tanımlayan sistem istemine girin...\n\nÖrnek: "Sen profesyonel bir İnsan Kaynakları asistanısın. Adaylarla samimi ve profesyonel bir şekilde konuş. Sorularına net ve açık cevaplar ver."'
                        : 'Enter the system prompt that defines the assistant behavior and role...\n\nExample: "You are a professional HR assistant. Speak with candidates in a friendly and professional manner. Provide clear and concise answers to their questions."'}
                    />
                    <p className="text-xs text-gray-600 mt-2 italic">
                      {language === 'tr'
                        ? 'Sistem istemi, asistanın kişiliğini, görevlerini ve davranış şeklini belirler'
                        : 'System prompt defines the assistant\'s personality, tasks, and behavior'}
                    </p>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-800 mb-2">
                      {language === 'tr' ? 'Sıcaklık (Temperature)' : 'Temperature'}
                    </label>
                    <div className="flex items-center space-x-4">
                      <input
                        type="range"
                        min="0"
                        max="2"
                        step="0.1"
                        value={config.temperature}
                        onChange={(e) => setConfig({ ...config, temperature: parseFloat(e.target.value) })}
                        className="flex-1 h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                        style={{
                          background: `linear-gradient(to right, rgb(37, 99, 235) 0%, rgb(37, 99, 235) ${(config.temperature / 2) * 100}%, rgb(229, 231, 235) ${(config.temperature / 2) * 100}%, rgb(229, 231, 235) 100%)`
                        }}
                      />
                      <span className="text-base font-bold text-blue-600 w-12 text-right">{config.temperature}</span>
                    </div>
                    <p className="text-xs text-gray-600 mt-2 italic">
                      {language === 'tr'
                        ? 'Düşük değerler daha tutarlı, yüksek değerler daha yaratıcı sonuçlar verir'
                        : 'Lower values for consistent, higher values for creative responses'}
                    </p>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-800 mb-2">
                      {language === 'tr' ? 'Maksimum Token' : 'Max Tokens'}
                    </label>
                    <input
                      type="number"
                      value={config.maxTokens}
                      onChange={(e) => setConfig({ ...config, maxTokens: parseInt(e.target.value) })}
                      className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all hover:border-blue-400 font-semibold"
                    />
                  </div>

                  {aiPlatform === 'elevenlabs' && (
                    <>
                      <div className="pt-4 border-t-2 border-gray-200">
                        <h3 className="text-base font-bold text-gray-900 mb-4 flex items-center">
                          <Volume2 className="w-5 h-5 mr-2 text-blue-600" />
                          {language === 'tr' ? 'Ses İnce Ayarları' : 'Voice Fine-Tuning'}
                        </h3>
                      </div>

                      <div>
                        <label className="flex justify-between items-center text-sm font-semibold text-gray-800 mb-2">
                          <span>{language === 'tr' ? 'Kararlılık (Stability)' : 'Stability'}</span>
                          <span className="text-blue-600">{config.stability?.toFixed(2)}</span>
                        </label>
                        <div className="flex items-center space-x-3">
                          <input
                            type="range"
                            min="0"
                            max="1"
                            step="0.01"
                            value={config.stability || 0.5}
                            onChange={(e) => setConfig({ ...config, stability: parseFloat(e.target.value) })}
                            className="flex-1 h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                            style={{
                              background: `linear-gradient(to right, rgb(37, 99, 235) 0%, rgb(37, 99, 235) ${(config.stability || 0.5) * 100}%, rgb(229, 231, 235) ${(config.stability || 0.5) * 100}%, rgb(229, 231, 235) 100%)`
                            }}
                          />
                        </div>
                        <p className="text-xs text-gray-600 mt-2 italic">
                          {language === 'tr'
                            ? 'Düşük değerler daha değişken, yüksek değerler daha tutarlı ses üretir'
                            : 'Lower values for more variable, higher values for more consistent voice'}
                        </p>
                      </div>

                      <div>
                        <label className="flex justify-between items-center text-sm font-semibold text-gray-800 mb-2">
                          <span>{language === 'tr' ? 'Benzerlik Artırma (Similarity Boost)' : 'Similarity Boost'}</span>
                          <span className="text-blue-600">{config.similarityBoost?.toFixed(2)}</span>
                        </label>
                        <div className="flex items-center space-x-3">
                          <input
                            type="range"
                            min="0"
                            max="1"
                            step="0.01"
                            value={config.similarityBoost || 0.75}
                            onChange={(e) => setConfig({ ...config, similarityBoost: parseFloat(e.target.value) })}
                            className="flex-1 h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                            style={{
                              background: `linear-gradient(to right, rgb(37, 99, 235) 0%, rgb(37, 99, 235) ${(config.similarityBoost || 0.75) * 100}%, rgb(229, 231, 235) ${(config.similarityBoost || 0.75) * 100}%, rgb(229, 231, 235) 100%)`
                            }}
                          />
                        </div>
                        <p className="text-xs text-gray-600 mt-2 italic">
                          {language === 'tr'
                            ? 'Orijinal sese ne kadar yakın olacağını kontrol eder'
                            : 'Controls how similar the output is to the original voice'}
                        </p>
                      </div>

                      <div>
                        <label className="flex justify-between items-center text-sm font-semibold text-gray-800 mb-2">
                          <span>{language === 'tr' ? 'Stil Yoğunluğu (Style)' : 'Style Exaggeration'}</span>
                          <span className="text-blue-600">{config.style?.toFixed(2)}</span>
                        </label>
                        <div className="flex items-center space-x-3">
                          <input
                            type="range"
                            min="0"
                            max="1"
                            step="0.01"
                            value={config.style || 0}
                            onChange={(e) => setConfig({ ...config, style: parseFloat(e.target.value) })}
                            className="flex-1 h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                            style={{
                              background: `linear-gradient(to right, rgb(37, 99, 235) 0%, rgb(37, 99, 235) ${(config.style || 0) * 100}%, rgb(229, 231, 235) ${(config.style || 0) * 100}%, rgb(229, 231, 235) 100%)`
                            }}
                          />
                        </div>
                        <p className="text-xs text-gray-600 mt-2 italic">
                          {language === 'tr'
                            ? 'Sesin duygusal stilini ne kadar abartılı yapacağını belirler'
                            : 'Controls how exaggerated the emotional style of the voice will be'}
                        </p>
                      </div>

                      <div>
                        <label className="flex items-center space-x-3 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={config.useSpeakerBoost || false}
                            onChange={(e) => setConfig({ ...config, useSpeakerBoost: e.target.checked })}
                            className="w-5 h-5 text-blue-600 border-2 border-gray-300 rounded focus:ring-2 focus:ring-blue-500 cursor-pointer"
                          />
                          <div>
                            <span className="text-sm font-semibold text-gray-800">
                              {language === 'tr' ? 'Konuşmacı Güçlendirme' : 'Speaker Boost'}
                            </span>
                            <p className="text-xs text-gray-600 mt-1">
                              {language === 'tr'
                                ? 'Ses netliğini ve benzerliğini artırır (önerilir)'
                                : 'Enhances voice clarity and similarity (recommended)'}
                            </p>
                          </div>
                        </label>
                      </div>
                    </>
                  )}
                </div>
              )}

              {activeTab === 'voice' && (
                <div className="space-y-6">
                  {aiPlatform === 'vapi' && (
                    <div>
                      <label className="block text-sm font-semibold text-gray-800 mb-2">
                        {language === 'tr' ? 'Ses Sağlayıcı' : 'Voice Provider'}
                      </label>
                      <select
                        value={config.voiceProvider}
                        onChange={(e) => {
                          const newProvider = e.target.value;
                          setConfig({ ...config, voiceProvider: newProvider, voice: '' });
                        }}
                        className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all hover:border-blue-400 bg-white font-medium cursor-pointer"
                      >
                        {voiceProviders.map((provider) => (
                          <option key={provider.value} value={provider.value}>
                            {provider.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div>
                    <label className="block text-sm font-semibold text-gray-800 mb-2">
                      {language === 'tr' ? 'Ses Seçimi' : 'Voice Selection'}
                    </label>
                    <select
                      value={config.voice}
                      onChange={(e) => setConfig({ ...config, voice: e.target.value })}
                      className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all hover:border-blue-400 bg-white font-medium cursor-pointer"
                    >
                      {availableVoices.map((voice) => (
                        <option key={voice.value} value={voice.value}>
                          {voice.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-800 mb-2">
                      {language === 'tr' ? 'Dil' : 'Language'}
                    </label>
                    <select
                      value={config.language}
                      onChange={(e) => {
                        const newLanguage = e.target.value;
                        setConfig({ ...config, language: newLanguage, voice: '' });
                      }}
                      className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all hover:border-blue-400 bg-white font-medium cursor-pointer"
                    >
                      {languages.map((lang) => (
                        <option key={lang.value} value={lang.value}>
                          {lang.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {aiPlatform === 'vapi' && (
                    <div className="space-y-6 pt-6 border-t-2 border-gray-200">
                      <h3 className="text-lg font-bold text-gray-900 mb-4">
                        {language === 'tr' ? 'Ses Ayarları' : 'Voice Settings'}
                      </h3>

                      <div>
                        <label className="flex items-center justify-between text-sm font-semibold text-gray-800 mb-3">
                          <span>Stability</span>
                          <span className="text-green-600 font-mono">{config.stability?.toFixed(2) || '0.50'}</span>
                        </label>
                        <input
                          type="range"
                          min="0"
                          max="1"
                          step="0.01"
                          value={config.stability || 0.5}
                          onChange={(e) => setConfig({ ...config, stability: parseFloat(e.target.value) })}
                          className="w-full h-2 bg-gradient-to-r from-orange-200 via-green-200 to-cyan-200 rounded-lg appearance-none cursor-pointer"
                        />
                        <div className="flex justify-between text-xs text-gray-600 mt-1">
                          <span>{language === 'tr' ? 'Daha Değişken' : 'More Variable'}</span>
                          <span>{language === 'tr' ? 'Daha Kararlı' : 'More Stable'}</span>
                        </div>
                      </div>

                      <div>
                        <label className="flex items-center justify-between text-sm font-semibold text-gray-800 mb-3">
                          <span>Clarity + Similarity</span>
                          <span className="text-green-600 font-mono">{config.similarityBoost?.toFixed(2) || '0.75'}</span>
                        </label>
                        <input
                          type="range"
                          min="0"
                          max="1"
                          step="0.01"
                          value={config.similarityBoost || 0.75}
                          onChange={(e) => setConfig({ ...config, similarityBoost: parseFloat(e.target.value) })}
                          className="w-full h-2 bg-gradient-to-r from-blue-200 via-green-200 to-cyan-200 rounded-lg appearance-none cursor-pointer"
                        />
                        <div className="flex justify-between text-xs text-gray-600 mt-1">
                          <span>Low</span>
                          <span>High</span>
                        </div>
                      </div>

                      <div>
                        <label className="flex items-center justify-between text-sm font-semibold text-gray-800 mb-3">
                          <span>Speed</span>
                          <span className="text-green-600 font-mono">{config.speed?.toFixed(2) || '1.00'}</span>
                        </label>
                        <input
                          type="range"
                          min="0.5"
                          max="2"
                          step="0.01"
                          value={config.speed || 1.0}
                          onChange={(e) => setConfig({ ...config, speed: parseFloat(e.target.value) })}
                          className="w-full h-2 bg-gradient-to-r from-blue-200 via-gray-200 to-red-200 rounded-lg appearance-none cursor-pointer"
                        />
                        <div className="flex justify-between text-xs text-gray-600 mt-1">
                          <span>{language === 'tr' ? 'Daha Yavaş' : 'Slower'}</span>
                          <span>{language === 'tr' ? 'Daha Hızlı' : 'Faster'}</span>
                        </div>
                      </div>

                      <div>
                        <label className="flex items-center justify-between text-sm font-semibold text-gray-800 mb-3">
                          <span>Style Exaggeration</span>
                          <span className="text-green-600 font-mono">{config.style?.toFixed(1) || '0.0'}</span>
                        </label>
                        <input
                          type="range"
                          min="0"
                          max="1"
                          step="0.1"
                          value={config.style || 0}
                          onChange={(e) => setConfig({ ...config, style: parseFloat(e.target.value) })}
                          className="w-full h-2 bg-gradient-to-r from-gray-200 via-purple-200 to-pink-200 rounded-lg appearance-none cursor-pointer"
                        />
                        <div className="flex justify-between text-xs text-gray-600 mt-1">
                          <span>{language === 'tr' ? 'Yok (En Hızlı)' : 'None (Fastest)'}</span>
                          <span>{language === 'tr' ? 'Abartılı' : 'Exaggerated'}</span>
                        </div>
                      </div>

                      <div>
                        <label className="flex items-center justify-between text-sm font-semibold text-gray-800 mb-3">
                          <span>Optimize Streaming Latency</span>
                          <span className="text-green-600 font-mono">
                            {config.optimizeStreamingLatency === undefined || config.optimizeStreamingLatency === 0 ? 'N/A' : config.optimizeStreamingLatency.toFixed(1)}
                          </span>
                        </label>
                        <input
                          type="range"
                          min="0"
                          max="4"
                          step="1"
                          value={config.optimizeStreamingLatency || 0}
                          onChange={(e) => setConfig({ ...config, optimizeStreamingLatency: parseFloat(e.target.value) })}
                          className="w-full h-2 bg-gradient-to-r from-red-200 via-yellow-200 to-green-200 rounded-lg appearance-none cursor-pointer"
                        />
                        <div className="flex justify-between text-xs text-gray-600 mt-1">
                          <span>{language === 'tr' ? 'Daha Fazla Gecikme' : 'More Latency'}</span>
                          <span>{language === 'tr' ? 'Daha Az Gecikme' : 'Less Latency'}</span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl border-2 border-gray-200">
                        <div>
                          <label className="text-sm font-semibold text-gray-800">
                            Use Speaker Boost
                          </label>
                          <p className="text-xs text-gray-600 mt-1">
                            {language === 'tr'
                              ? 'Sentezlenen konuşmanın benzerliğini ve sesi artırır, ancak üretim hızını biraz düşürür.'
                              : 'Boost the similarity of the synthesized speech and the voice at the cost of some generation speed.'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setConfig({ ...config, useSpeakerBoost: !config.useSpeakerBoost })}
                          className={`relative inline-flex h-8 w-14 items-center rounded-full transition-colors ${
                            config.useSpeakerBoost ? 'bg-green-600' : 'bg-gray-300'
                          }`}
                        >
                          <span
                            className={`inline-block h-6 w-6 transform rounded-full bg-white transition-transform ${
                              config.useSpeakerBoost ? 'translate-x-7' : 'translate-x-1'
                            }`}
                          />
                        </button>
                      </div>

                      <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl border-2 border-gray-200">
                        <div>
                          <label className="text-sm font-semibold text-gray-800">
                            Auto Mode
                          </label>
                          <p className="text-xs text-gray-600 mt-1">
                            {language === 'tr'
                              ? 'Tam cümleler için gecikmeyi azaltır, ancak kısmi ifadelerle kaliteyi etkileyebilir.'
                              : 'Reduces latency for complete sentences but may affect quality with partial phrases.'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const currentMode = config.inputMinCharacters === 0;
                            setConfig({ ...config, inputMinCharacters: currentMode ? 30 : 0 });
                          }}
                          className={`relative inline-flex h-8 w-14 items-center rounded-full transition-colors ${
                            config.inputMinCharacters === 0 ? 'bg-green-600' : 'bg-gray-300'
                          }`}
                        >
                          <span
                            className={`inline-block h-6 w-6 transform rounded-full bg-white transition-transform ${
                              config.inputMinCharacters === 0 ? 'translate-x-7' : 'translate-x-1'
                            }`}
                          />
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="bg-gradient-to-r from-blue-50 to-purple-50 border-2 border-blue-200 rounded-xl p-5 shadow-md">
                    <div className="flex items-start space-x-3">
                      <Volume2 className="w-5 h-5 text-blue-600 mt-0.5" />
                      <div>
                        <h4 className="text-sm font-medium text-blue-900 mb-1">
                          {language === 'tr' ? 'Ses Önizleme' : 'Voice Preview'}
                        </h4>
                        <p className="text-sm text-blue-700">
                          {language === 'tr'
                            ? 'Seçili sesi test etmek için "Test Et" butonuna tıklayın'
                            : 'Click "Test" button to preview the selected voice'}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'tools' && (
                <div className="space-y-6">
                  <div className="mb-6">
                    <h3 className="text-xl font-bold text-gray-900 mb-2">
                      {language === 'tr' ? 'Araçlar' : 'Tools'}
                    </h3>
                    <p className="text-sm text-gray-600">
                      {language === 'tr'
                        ? 'Asistanın belirli eylemleri gerçekleştirmesine izin verin.'
                        : 'Let the agent perform specific actions.'}
                    </p>
                  </div>

                  <div className="space-y-3">
                    {config.tools.map((tool) => (
                      <div
                        key={tool.id}
                        className="group flex items-start space-x-4 p-5 bg-gradient-to-r from-white to-blue-50 rounded-xl border-2 border-gray-200 hover:border-blue-400 hover:shadow-md transition-all duration-200"
                      >
                        <label className="flex items-start space-x-3 flex-1 cursor-pointer">
                          <div className="flex items-center h-6">
                            <input
                              type="checkbox"
                              checked={tool.enabled}
                              onChange={(e) => {
                                const newTools = config.tools.map((t) =>
                                  t.id === tool.id ? { ...t, enabled: e.target.checked } : t
                                );
                                setConfig({ ...config, tools: newTools });
                              }}
                              className="w-5 h-5 text-blue-600 border-2 border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 cursor-pointer accent-blue-600"
                            />
                          </div>
                          <div className="flex-1">
                            <h4 className="font-semibold text-gray-900 mb-1 group-hover:text-blue-700 transition-colors">{tool.name}</h4>
                            <p className="text-sm text-gray-600 leading-relaxed">{tool.description}</p>
                          </div>
                        </label>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === 'knowledge' && (
                <div className="space-y-6">
                  <div>
                    <h3 className="text-xl font-bold text-gray-900 mb-4">
                      {language === 'tr' ? 'Bilgi Tabanı' : 'Knowledge Base'}
                    </h3>

                    {!savedAgentId && pendingFiles.length === 0 && (
                      <div className="bg-blue-50 border-2 border-blue-200 rounded-xl p-4 mb-4">
                        <div className="flex items-start space-x-3">
                          <Sparkles className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
                          <div>
                            <h4 className="text-sm font-semibold text-blue-900 mb-1">
                              {language === 'tr' ? 'Doküman Seçin' : 'Select Documents'}
                            </h4>
                            <p className="text-sm text-blue-700">
                              {language === 'tr'
                                ? 'Asistanı kaydetmeden önce doküman seçebilirsiniz. Seçilen dokümanlar asistan oluşturulduğunda otomatik yüklenecek.'
                                : 'You can select documents before saving the assistant. Selected documents will be automatically uploaded when the assistant is created.'}
                            </p>
                          </div>
                        </div>
                      </div>
                    )}

                    <label
                      className="block border-2 border-dashed border-gray-300 rounded-xl p-12 text-center bg-gradient-to-br from-gray-50 to-blue-50 transition-all cursor-pointer hover:border-blue-400 hover:bg-blue-50"
                    >
                      <input
                        type="file"
                        multiple
                        accept=".txt,.pdf,.doc,.docx,.md"
                        onChange={handleFileSelect}
                        className="hidden"
                        disabled={isUploading}
                      />
                      {isUploading ? (
                        <>
                          <Loader2 className="w-12 h-12 text-blue-600 mx-auto mb-4 animate-spin" />
                          <p className="text-gray-600">
                            {language === 'tr' ? 'Yükleniyor...' : 'Uploading...'}
                          </p>
                        </>
                      ) : (
                        <>
                          <Upload className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                          <p className="text-gray-600 mb-2">
                            {language === 'tr'
                              ? 'Asistanınıza bilgi eklemek için dosya yükleyin'
                              : 'Upload files to add knowledge to your assistant'}
                          </p>
                          <p className="text-sm text-gray-500 mb-4">
                            {language === 'tr'
                              ? 'Desteklenen formatlar: TXT, PDF, DOC, DOCX, MD'
                              : 'Supported formats: TXT, PDF, DOC, DOCX, MD'}
                          </p>
                          <div className="inline-flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
                            <Upload className="w-4 h-4" />
                            <span>{language === 'tr' ? 'Dosya Seç' : 'Choose Files'}</span>
                          </div>
                        </>
                      )}
                    </label>
                  </div>

                  {pendingFiles.length > 0 && (
                    <div className="space-y-3">
                      <h4 className="text-sm font-semibold text-gray-800 flex items-center space-x-2">
                        <span>{language === 'tr' ? 'Seçilen Dosyalar (Yükleme Bekliyor)' : 'Selected Files (Pending Upload)'}</span>
                        <span className="bg-yellow-100 text-yellow-800 text-xs px-2 py-1 rounded-full">{pendingFiles.length}</span>
                      </h4>
                      <div className="space-y-2">
                        {pendingFiles.map((file, index) => (
                          <div
                            key={index}
                            className="flex items-center justify-between p-4 bg-gradient-to-r from-white to-yellow-50 border-2 border-yellow-200 rounded-xl hover:shadow-md transition-all"
                          >
                            <div className="flex items-center space-x-3">
                              <FileText className="w-5 h-5 text-yellow-600" />
                              <div>
                                <p className="text-sm font-medium text-gray-900">{file.name}</p>
                                <p className="text-xs text-gray-500">
                                  {(file.size / 1024).toFixed(2)} KB
                                </p>
                              </div>
                            </div>
                            <button
                              onClick={() => removePendingFile(index)}
                              className="text-red-600 hover:text-red-700 hover:bg-red-50 p-2 rounded-lg transition-colors"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                      <div className="bg-yellow-50 border-2 border-yellow-200 rounded-xl p-3">
                        <p className="text-sm text-yellow-700">
                          {language === 'tr'
                            ? '💡 Bu dosyalar asistanı kaydettiğinizde otomatik olarak yüklenecek.'
                            : '💡 These files will be automatically uploaded when you save the assistant.'}
                        </p>
                      </div>
                    </div>
                  )}

                  {uploadedDocuments.length > 0 && (
                    <div className="space-y-3">
                      <h4 className="text-sm font-semibold text-gray-800">
                        {language === 'tr' ? 'Yüklenen Dosyalar' : 'Uploaded Files'}
                      </h4>
                      <div className="space-y-2">
                        {uploadedDocuments.map((doc) => (
                          <div
                            key={doc.id}
                            className="flex items-center justify-between p-4 bg-gradient-to-r from-white to-green-50 border-2 border-green-200 rounded-xl hover:shadow-md transition-all"
                          >
                            <div className="flex items-center space-x-3">
                              <FileText className="w-5 h-5 text-green-600" />
                              <div>
                                <p className="text-sm font-medium text-gray-900">{doc.document_name}</p>
                                <p className="text-xs text-gray-500">
                                  {(doc.file_size / 1024).toFixed(2)} KB
                                </p>
                              </div>
                            </div>
                            <button
                              onClick={() => handleDeleteDocument(doc.id)}
                              className="text-red-600 hover:text-red-700 hover:bg-red-50 p-2 rounded-lg transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'advanced' && (
                <div className="space-y-6">
                  <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-6">
                    <p className="text-sm text-blue-800">
                      {language === 'tr'
                        ? 'Gelismis ayarlar. Bu ayarlar sesli asistan deneyimini ince ayar yapmaniza olanak tanir.'
                        : 'Advanced settings. These settings allow you to fine-tune the voice assistant experience.'}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Response Delay */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        {language === 'tr' ? 'Yanıt Gecikmesi (saniye)' : 'Response Delay (seconds)'}
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        max="5"
                        value={config.responseDelaySeconds}
                        onChange={(e) => setConfig({ ...config, responseDelaySeconds: parseFloat(e.target.value) || 0.4 })}
                        className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                      <p className="text-xs text-gray-500 mt-1">
                        {language === 'tr'
                          ? 'Asistanın yanıt vermeden önce bekleyeceği süre. Varsayılan: 0.4'
                          : 'Time the assistant waits before responding. Default: 0.4'}
                      </p>
                    </div>

                    {/* LLM Request Delay */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        {language === 'tr' ? 'LLM İstek Gecikmesi (saniye)' : 'LLM Request Delay (seconds)'}
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        max="5"
                        value={config.llmRequestDelaySeconds}
                        onChange={(e) => setConfig({ ...config, llmRequestDelaySeconds: parseFloat(e.target.value) || 0.1 })}
                        className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                      <p className="text-xs text-gray-500 mt-1">
                        {language === 'tr'
                          ? 'LLM isteği göndermeden önceki gecikme. Varsayılan: 0.1'
                          : 'Delay before sending LLM request. Default: 0.1'}
                      </p>
                    </div>

                    {/* Interrupt Words */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        {language === 'tr' ? 'Kesme Kelime Sayısı' : 'Words to Interrupt'}
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="10"
                        value={config.numWordsToInterruptAssistant}
                        onChange={(e) => setConfig({ ...config, numWordsToInterruptAssistant: parseInt(e.target.value) || 3 })}
                        className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                      <p className="text-xs text-gray-500 mt-1">
                        {language === 'tr'
                          ? 'Asistanı kesmek için gereken kelime sayısı. Varsayılan: 3'
                          : 'Number of words needed to interrupt assistant. Default: 3'}
                      </p>
                    </div>

                    {/* Max Duration */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        {language === 'tr' ? 'Maksimum Süre (saniye)' : 'Max Duration (seconds)'}
                      </label>
                      <input
                        type="number"
                        min="60"
                        max="7200"
                        step="60"
                        value={config.maxDurationSeconds}
                        onChange={(e) => setConfig({ ...config, maxDurationSeconds: parseInt(e.target.value) || 1800 })}
                        className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                      <p className="text-xs text-gray-500 mt-1">
                        {language === 'tr'
                          ? 'Aramanın maksimum süresi. Varsayılan: 1800 (30 dakika)'
                          : 'Maximum call duration. Default: 1800 (30 minutes)'}
                      </p>
                    </div>

                    {/* Background Sound */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        {language === 'tr' ? 'Arkaplan Sesi' : 'Background Sound'}
                      </label>
                      <select
                        value={config.backgroundSound || 'off'}
                        onChange={(e) => setConfig({ ...config, backgroundSound: e.target.value })}
                        className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      >
                        <option value="off">{language === 'tr' ? 'Kapalı' : 'Off'}</option>
                        <option value="office">{language === 'tr' ? 'Ofis' : 'Office'}</option>
                      </select>
                      <p className="text-xs text-gray-500 mt-1">
                        {language === 'tr'
                          ? 'Arama sırasında arkaplan sesi ekler'
                          : 'Adds background sound during call'}
                      </p>
                    </div>

                    {/* Background Sound URL */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        {language === 'tr' ? 'Arkaplan Sesi URL' : 'Background Sound URL'}
                      </label>
                      <input
                        type="url"
                        value={config.backgroundSoundUrl || ''}
                        onChange={(e) => setConfig({ ...config, backgroundSoundUrl: e.target.value })}
                        placeholder="https://www.soundjay.com/ambient/sounds/..."
                        className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                      <p className="text-xs text-gray-500 mt-1">
                        {language === 'tr'
                          ? 'Özel arkaplan sesi için URL'
                          : 'Custom background sound URL'}
                      </p>
                    </div>

                    {/* Input Min Characters */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        {language === 'tr' ? 'Minimum Giriş Karakter Sayısı' : 'Input Min Characters'}
                      </label>
                      <input
                        type="number"
                        min="10"
                        max="100"
                        value={config.inputMinCharacters || 30}
                        onChange={(e) => setConfig({ ...config, inputMinCharacters: parseInt(e.target.value) || 30 })}
                        className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                      <p className="text-xs text-gray-500 mt-1">
                        {language === 'tr'
                          ? 'Transkripsiyon için minimum karakter sayısı. Varsayılan: 30'
                          : 'Minimum characters for transcription. Default: 30'}
                      </p>
                    </div>

                    {/* Transcriber Provider */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        {language === 'tr' ? 'Transkripsiyon Sağlayıcısı' : 'Transcriber Provider'}
                      </label>
                      <select
                        value={config.transcriberProvider || 'deepgram'}
                        onChange={(e) => setConfig({ ...config, transcriberProvider: e.target.value })}
                        className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      >
                        <option value="deepgram">Deepgram</option>
                        <option value="talkscriber">Talkscriber</option>
                      </select>
                      <p className="text-xs text-gray-500 mt-1">
                        {language === 'tr'
                          ? 'Ses tanıma sağlayıcısı'
                          : 'Speech recognition provider'}
                      </p>
                    </div>

                    {/* Transcriber Model */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        {language === 'tr' ? 'Transkripsiyon Modeli' : 'Transcriber Model'}
                      </label>
                      <select
                        value={config.transcriberModel || 'nova-2'}
                        onChange={(e) => setConfig({ ...config, transcriberModel: e.target.value })}
                        className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      >
                        <option value="nova-2">Nova 2</option>
                        <option value="nova">Nova</option>
                        <option value="enhanced">Enhanced</option>
                        <option value="base">Base</option>
                      </select>
                      <p className="text-xs text-gray-500 mt-1">
                        {language === 'tr'
                          ? 'Deepgram model versiyonu'
                          : 'Deepgram model version'}
                      </p>
                    </div>

                    {/* Confidence Threshold */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        {language === 'tr' ? 'Güven Eşiği' : 'Confidence Threshold'}
                      </label>
                      <div className="space-y-2">
                        <input
                          type="range"
                          min="0"
                          max="1"
                          step="0.01"
                          value={config.confidenceThreshold || 0.4}
                          onChange={(e) => setConfig({ ...config, confidenceThreshold: parseFloat(e.target.value) })}
                          className="w-full"
                        />
                        <div className="flex justify-between text-sm text-gray-600">
                          <span>0</span>
                          <span className="font-semibold text-blue-600">{(config.confidenceThreshold || 0.4).toFixed(2)}</span>
                          <span>1.0</span>
                        </div>
                      </div>
                      <p className="text-xs text-gray-500 mt-1">
                        {language === 'tr'
                          ? 'Bu eşiğin altındaki transkriptler filtrelenir. Varsayılan: 0.4'
                          : 'Transcripts below this threshold are filtered. Default: 0.4'}
                      </p>
                    </div>
                  </div>

                  {/* Boolean Toggles */}
                  <div className="space-y-4 mt-6 pt-6 border-t border-gray-200">
                    <h4 className="font-semibold text-gray-900 mb-4">
                      {language === 'tr' ? 'Ek Özellikler' : 'Additional Features'}
                    </h4>

                    <label className="flex items-center justify-between p-4 bg-gray-50 rounded-xl cursor-pointer hover:bg-gray-100 transition-colors">
                      <div>
                        <span className="font-medium text-gray-900">
                          {language === 'tr' ? 'Arka Kanal Etkin' : 'Backchanneling Enabled'}
                        </span>
                        <p className="text-xs text-gray-500 mt-1">
                          {language === 'tr'
                            ? 'Asistanın "hmm", "uh-huh" gibi onaylayıcı sesler çıkarmasını sağlar'
                            : 'Enables assistant to make affirming sounds like "hmm", "uh-huh"'}
                        </p>
                      </div>
                      <input
                        type="checkbox"
                        checked={config.backchannelingEnabled || false}
                        onChange={(e) => setConfig({ ...config, backchannelingEnabled: e.target.checked })}
                        className="w-5 h-5 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
                      />
                    </label>

                    <label className="flex items-center justify-between p-4 bg-gray-50 rounded-xl cursor-pointer hover:bg-gray-100 transition-colors">
                      <div>
                        <span className="font-medium text-gray-900">
                          {language === 'tr' ? 'Arkaplan Gürültü Giderme' : 'Background Denoising'}
                        </span>
                        <p className="text-xs text-gray-500 mt-1">
                          {language === 'tr'
                            ? 'Arkaplan gürültüsünü azaltır'
                            : 'Reduces background noise'}
                        </p>
                      </div>
                      <input
                        type="checkbox"
                        checked={config.backgroundDenoisingEnabled ?? true}
                        onChange={(e) => setConfig({ ...config, backgroundDenoisingEnabled: e.target.checked })}
                        className="w-5 h-5 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
                      />
                    </label>

                    <label className="flex items-center justify-between p-4 bg-gray-50 rounded-xl cursor-pointer hover:bg-gray-100 transition-colors">
                      <div>
                        <span className="font-medium text-gray-900">
                          {language === 'tr' ? 'Sayıları Rakamla Yaz' : 'Use Numerals'}
                        </span>
                        <p className="text-xs text-gray-500 mt-1">
                          {language === 'tr'
                            ? 'Sayıları kelime yerine rakamla transkript eder (örn: "beş" → "5")'
                            : 'Converts numbers from words to digits in transcription (e.g., "five" → "5")'}
                        </p>
                      </div>
                      <input
                        type="checkbox"
                        checked={config.useNumerals || false}
                        onChange={(e) => setConfig({ ...config, useNumerals: e.target.checked })}
                        className="w-5 h-5 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
                      />
                    </label>

                    <label className="flex items-center justify-between p-4 bg-gray-50 rounded-xl cursor-pointer hover:bg-gray-100 transition-colors">
                      <div>
                        <span className="font-medium text-gray-900">
                          {language === 'tr' ? 'Model Çıktısını Mesajlarda Göster' : 'Model Output in Messages'}
                        </span>
                        <p className="text-xs text-gray-500 mt-1">
                          {language === 'tr'
                            ? 'Model çıktılarını mesajlarda gösterir (debug için)'
                            : 'Shows model outputs in messages (for debugging)'}
                        </p>
                      </div>
                      <input
                        type="checkbox"
                        checked={config.modelOutputInMessagesEnabled || false}
                        onChange={(e) => setConfig({ ...config, modelOutputInMessagesEnabled: e.target.checked })}
                        className="w-5 h-5 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
                      />
                    </label>
                  </div>

                  {/* Punctuation Boundaries & Keyterms Section */}
                  <div className="space-y-6 mt-6 pt-6 border-t border-gray-200">
                    <h4 className="font-semibold text-gray-900 mb-4">
                      {language === 'tr' ? 'Transkripsiyon Detayları' : 'Transcription Details'}
                    </h4>

                    {/* Punctuation Boundaries */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        {language === 'tr' ? 'Noktalama Sınırları' : 'Punctuation Boundaries'}
                      </label>
                      <textarea
                        value={(config.punctuationBoundaries || []).join(', ')}
                        onChange={(e) => {
                          const values = e.target.value.split(',').map(v => v.trim()).filter(v => v);
                          setConfig({ ...config, punctuationBoundaries: values });
                        }}
                        placeholder={language === 'tr' ? '. , ! ? ; : virgül, nokta gibi girin' : '. , ! ? ; : enter punctuation marks'}
                        rows={2}
                        className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent font-mono text-sm"
                      />
                      <p className="text-xs text-gray-500 mt-1">
                        {language === 'tr'
                          ? 'Ses sağlayıcısına gönderilen chunk\'ların sınırları olarak kabul edilecek noktalama işaretleri (virgülle ayırın)'
                          : 'Punctuation marks considered as valid boundaries for voice provider chunks (comma separated)'}
                      </p>
                    </div>

                    {/* Keyterms */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        {language === 'tr' ? 'Anahtar Kelimeler' : 'Keyterms'}
                      </label>
                      <textarea
                        value={(config.keyterms || []).join(', ')}
                        onChange={(e) => {
                          const values = e.target.value.split(',').map(v => v.trim()).filter(v => v);
                          setConfig({ ...config, keyterms: values });
                        }}
                        placeholder={language === 'tr' ? 'COVID-19, Dr. Smith, gibi özel terimleri girin' : 'COVID-19, Dr. Smith, etc.'}
                        rows={3}
                        className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent font-mono text-sm"
                      />
                      <p className="text-xs text-gray-500 mt-1">
                        {language === 'tr'
                          ? 'Transkripsiyon sırasında doğru tanınması gereken özel kelimeler, kısaltmalar veya terimler (virgülle ayırın)'
                          : 'Special words, abbreviations or terms that should be recognized correctly during transcription (comma separated)'}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'persona' && (
                <div className="space-y-6">
                  <div>
                    <h3 className="text-xl font-bold text-gray-900 mb-2 flex items-center gap-2">
                      <User className="w-6 h-6 text-sky-600" />
                      Persona
                    </h3>
                    <p className="text-sm text-gray-500 mb-4">
                      {language === 'tr'
                        ? 'SaiPlay senaryosunda AI asistanın canlandıracağı kişilik/karakter tanımını buraya yazın. Bu bilgi oturum başlamadan önce kullanıcıya gösterilecektir.'
                        : 'Define the personality/character the AI assistant will portray in this SaiPlay scenario. This will be shown to users before starting a session.'}
                    </p>
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-800 mb-2">
                      {language === 'tr' ? 'Persona Tanımı' : 'Persona Description'}
                    </label>
                    <textarea
                      value={config.persona || ''}
                      onChange={(e) => setConfig({ ...config, persona: e.target.value })}
                      className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition-all hover:border-sky-400 resize-none"
                      rows={10}
                      placeholder={language === 'tr'
                        ? 'Örnek: Siz büyük bir teknoloji şirketinin İK müdürüsünüz. 15 yıllık deneyiminiz var. Adayları değerlendirirken hem teknik bilgilerini hem de kültürel uyumlarını ölçersiniz. Profesyonel ama samimi bir tavır sergilersiniz...'
                        : 'Example: You are the HR Director of a large tech company. You have 15 years of experience. You evaluate candidates for both technical skills and cultural fit. You maintain a professional but friendly demeanor...'}
                    />
                  </div>
                </div>
              )}

              {activeTab === 'taskProperties' && (
                <div className="space-y-6">
                  <div>
                    <h3 className="text-xl font-bold text-gray-900 mb-2 flex items-center gap-2">
                      <ClipboardList className="w-6 h-6 text-emerald-600" />
                      {language === 'tr' ? 'Gorev Ozellikleri' : 'Task Properties'}
                    </h3>
                    <p className="text-sm text-gray-500 mb-4">
                      {language === 'tr'
                        ? 'Bu SaiPlay gorevinin detaylarini, kurallarini ve beklentilerini tanimlayin. Bu bilgiler oturum baslamadan once kullaniciya gosterilecektir.'
                        : 'Define the details, rules, and expectations for this SaiPlay task. This information will be shown to users before starting a session.'}
                    </p>
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-800 mb-2">
                      {language === 'tr' ? 'Gorev Detaylari' : 'Task Details'}
                    </label>
                    <textarea
                      value={config.taskProperties || ''}
                      onChange={(e) => setConfig({ ...config, taskProperties: e.target.value })}
                      className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all hover:border-emerald-400 resize-none"
                      rows={8}
                      placeholder={language === 'tr'
                        ? 'Ornek:\n- Gorusme suresi: Maksimum 15 dakika\n- Senaryo: Musteri sikayet yonetimi simulasyonu\n- Beklenen davranislar: Empati kurma, cozum odakli yaklasim...'
                        : 'Example:\n- Interview duration: Maximum 15 minutes\n- Scenario: Customer complaint management simulation\n- Expected behaviors: Empathy, solution-oriented approach...'}
                    />
                  </div>

                  <div className="border-t border-gray-200 pt-6">
                    <h3 className="text-lg font-bold text-gray-900 mb-2 flex items-center gap-2">
                      <Settings className="w-5 h-5 text-sky-600" />
                      {language === 'tr' ? 'AI Analiz Ayarlari' : 'AI Analysis Settings'}
                    </h3>
                    <p className="text-xs text-gray-500 mb-4">
                      {language === 'tr'
                        ? 'Cagri sonrasi otomatik AI analizinin dilini ve hangi kanala gore calisacagini belirleyin.'
                        : 'Configure the language and channel for the automatic post-call AI analysis.'}
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                      <div>
                        <label className="block text-sm font-semibold text-gray-800 mb-2">
                          {language === 'tr' ? 'Analiz Dili' : 'Analysis Language'}
                        </label>
                        <select
                          value={config.analysisLanguage || 'tr'}
                          onChange={(e) => setConfig({ ...config, analysisLanguage: e.target.value })}
                          className="w-full px-4 py-2.5 border-2 border-gray-300 rounded-xl focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition-all hover:border-sky-400 text-sm"
                        >
                          <option value="tr">{language === 'tr' ? 'Turkce' : 'Turkish'}</option>
                          <option value="en">{language === 'tr' ? 'Ingilizce' : 'English'}</option>
                          <option value="de">{language === 'tr' ? 'Almanca' : 'German'}</option>
                          <option value="fr">{language === 'tr' ? 'Fransizca' : 'French'}</option>
                          <option value="es">{language === 'tr' ? 'Ispanyolca' : 'Spanish'}</option>
                          <option value="ar">{language === 'tr' ? 'Arapca' : 'Arabic'}</option>
                          <option value="ru">{language === 'tr' ? 'Rusca' : 'Russian'}</option>
                          <option value="pt">{language === 'tr' ? 'Portekizce' : 'Portuguese'}</option>
                          <option value="it">{language === 'tr' ? 'Italyanca' : 'Italian'}</option>
                          <option value="nl">{language === 'tr' ? 'Hollandaca' : 'Dutch'}</option>
                          <option value="ja">{language === 'tr' ? 'Japonca' : 'Japanese'}</option>
                          <option value="ko">{language === 'tr' ? 'Korece' : 'Korean'}</option>
                          <option value="zh">{language === 'tr' ? 'Cince' : 'Chinese'}</option>
                        </select>
                        <p className="text-[11px] text-gray-400 mt-1.5">
                          {language === 'tr'
                            ? 'AI analiz sonuclari bu dilde olusturulacaktir'
                            : 'AI analysis results will be generated in this language'}
                        </p>
                      </div>
                      <div>
                        <label className="block text-sm font-semibold text-gray-800 mb-2">
                          {language === 'tr' ? 'Analiz Kanali' : 'Analysis Channel'}
                        </label>
                        <select
                          value={config.analysisChannel || 'user'}
                          onChange={(e) => setConfig({ ...config, analysisChannel: e.target.value })}
                          className="w-full px-4 py-2.5 border-2 border-gray-300 rounded-xl focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition-all hover:border-sky-400 text-sm"
                        >
                          <option value="user">{language === 'tr' ? 'Kullanici (Arayan Kisi)' : 'User (Caller)'}</option>
                          <option value="assistant">{language === 'tr' ? 'Asistan (AI Agent)' : 'Assistant (AI Agent)'}</option>
                          <option value="both">{language === 'tr' ? 'Her Ikisi' : 'Both'}</option>
                        </select>
                        <p className="text-[11px] text-gray-400 mt-1.5">
                          {language === 'tr'
                            ? config.analysisChannel === 'user'
                              ? 'Kalite analizi kullanicinin konusmalarini degerlendirerek yapilacaktir'
                              : config.analysisChannel === 'assistant'
                                ? 'Kalite analizi asistanin konusmalarini degerlendirerek yapilacaktir'
                                : 'Kalite analizi tum konusmalar uzerinden yapilacaktir'
                            : config.analysisChannel === 'user'
                              ? 'Quality analysis will evaluate the user\'s conversations'
                              : config.analysisChannel === 'assistant'
                                ? 'Quality analysis will evaluate the assistant\'s conversations'
                                : 'Quality analysis will evaluate all conversations'}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-gray-200 pt-6">
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                          <Brain className="w-5 h-5 text-sky-600" />
                          {language === 'tr' ? 'Kalite Puan Kriterleri' : 'Quality Scoring Criteria'}
                        </h3>
                        <p className="text-xs text-gray-500 mt-1">
                          {language === 'tr'
                            ? 'Her kriter icin puan dagilimi belirleyin. Analiz sirasinda AI bu kriterlere gore degerlendirme yapacaktir.'
                            : 'Define the score distribution for each criterion. During analysis, AI will evaluate based on these criteria.'}
                        </p>
                      </div>
                      <button
                        onClick={() => {
                          const newCriteria: ScoringCriterion = {
                            id: `sc_${Date.now()}`,
                            name: '',
                            description: '',
                            maxScore: 10,
                          };
                          setConfig({
                            ...config,
                            scoringCriteria: [...(config.scoringCriteria || []), newCriteria],
                          });
                        }}
                        className="flex items-center gap-1.5 px-3 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-xs font-semibold transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        {language === 'tr' ? 'Kriter Ekle' : 'Add Criterion'}
                      </button>
                    </div>

                    {(config.scoringCriteria || []).length > 0 && (
                      <div className="mb-3 flex items-center gap-2 px-3 py-2 bg-sky-50 border border-sky-200 rounded-lg">
                        <span className="text-xs font-bold text-sky-800">
                          {language === 'tr' ? 'Toplam Puan:' : 'Total Score:'}
                        </span>
                        <span className="text-sm font-bold text-sky-900">
                          {(config.scoringCriteria || []).reduce((sum, c) => sum + (c.maxScore || 0), 0)}
                        </span>
                      </div>
                    )}

                    <div className="space-y-3">
                      {(config.scoringCriteria || []).map((criterion, idx) => (
                        <div
                          key={criterion.id}
                          className="bg-white border-2 border-gray-200 rounded-xl p-4 hover:border-sky-300 transition-colors"
                        >
                          <div className="flex items-start gap-3">
                            <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-slate-100 text-slate-500 text-xs font-bold flex-shrink-0 mt-1">
                              {idx + 1}
                            </div>
                            <div className="flex-1 space-y-3">
                              <div className="flex items-center gap-3">
                                <input
                                  type="text"
                                  value={criterion.name}
                                  onChange={(e) => {
                                    const updated = [...(config.scoringCriteria || [])];
                                    updated[idx] = { ...updated[idx], name: e.target.value };
                                    setConfig({ ...config, scoringCriteria: updated });
                                  }}
                                  className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm font-medium focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none"
                                  placeholder={language === 'tr' ? 'Kriter adi (orn: Iletisim Kalitesi)' : 'Criterion name (e.g., Communication Quality)'}
                                />
                                <div className="flex items-center gap-1.5 flex-shrink-0">
                                  <label className="text-[10px] font-bold text-gray-500 uppercase">
                                    {language === 'tr' ? 'Maks' : 'Max'}
                                  </label>
                                  <input
                                    type="number"
                                    min={1}
                                    max={100}
                                    value={criterion.maxScore}
                                    onChange={(e) => {
                                      const updated = [...(config.scoringCriteria || [])];
                                      updated[idx] = { ...updated[idx], maxScore: parseInt(e.target.value) || 0 };
                                      setConfig({ ...config, scoringCriteria: updated });
                                    }}
                                    className="w-16 px-2 py-2 border border-gray-300 rounded-lg text-sm font-bold text-center focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none"
                                  />
                                  <span className="text-xs text-gray-400 font-medium">
                                    {language === 'tr' ? 'puan' : 'pts'}
                                  </span>
                                </div>
                                <button
                                  onClick={() => {
                                    const updated = (config.scoringCriteria || []).filter((_, i) => i !== idx);
                                    setConfig({ ...config, scoringCriteria: updated });
                                  }}
                                  className="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              </div>
                              <textarea
                                value={criterion.description}
                                onChange={(e) => {
                                  const updated = [...(config.scoringCriteria || [])];
                                  updated[idx] = { ...updated[idx], description: e.target.value };
                                  setConfig({ ...config, scoringCriteria: updated });
                                }}
                                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm text-gray-600 focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none resize-none"
                                rows={2}
                                placeholder={language === 'tr'
                                  ? 'Bu kriterin aciklamasi ve puanlama kurallari...'
                                  : 'Description of this criterion and scoring rules...'}
                              />
                            </div>
                          </div>
                        </div>
                      ))}

                      {(config.scoringCriteria || []).length === 0 && (
                        <div className="text-center py-8 bg-gray-50 rounded-xl border-2 border-dashed border-gray-300">
                          <Brain className="w-8 h-8 text-gray-300 mx-auto mb-2" />
                          <p className="text-sm text-gray-400 font-medium">
                            {language === 'tr'
                              ? 'Henuz kalite kriteri eklenmedi'
                              : 'No quality criteria added yet'}
                          </p>
                          <p className="text-xs text-gray-400 mt-1">
                            {language === 'tr'
                              ? '"Kriter Ekle" butonuyla puan dagilimi olusturun'
                              : 'Use "Add Criterion" to create a score distribution'}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'settings' && (
                <div className="space-y-8">
                  {/* ElevenLabs API Settings */}
                  <div>
                    <h3 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
                      <Volume2 className="w-6 h-6 text-blue-600" />
                      {language === 'tr' ? 'Sasistan A API Ayarları' : 'Sasistan A API Settings'}
                    </h3>

                    <div className="bg-gradient-to-br from-blue-50 to-purple-50 border-2 border-blue-200 rounded-xl p-6 mb-6">
                      <div className="flex items-start space-x-3 mb-4">
                        <div className="flex-shrink-0 w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                          <span className="text-xl">🔑</span>
                        </div>
                        <div>
                          <h4 className="text-base font-semibold text-blue-900 mb-2">
                            {language === 'tr' ? 'API Key Nasıl Alınır?' : 'How to Get API Key?'}
                          </h4>
                          <ol className="text-sm text-blue-800 space-y-2 list-decimal list-inside">
                            <li>
                              {language === 'tr'
                                ? 'Sasistan A hesabınıza giriş yapın: '
                                : 'Log in to your Sasistan A account: '}
                              <a
                                href="https://elevenlabs.io"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-blue-600 hover:text-blue-700 underline font-medium"
                              >
                                elevenlabs.io
                              </a>
                            </li>
                            <li>
                              {language === 'tr'
                                ? 'Profil menüsünden "Profile + API key" bölümüne gidin'
                                : 'Go to "Profile + API key" from profile menu'}
                            </li>
                            <li>
                              {language === 'tr'
                                ? 'API key\'inizi kopyalayın ve aşağıya yapıştırın'
                                : 'Copy your API key and paste it below'}
                            </li>
                          </ol>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">
                          {language === 'tr' ? 'Sasistan A API Key' : 'Sasistan A API Key'}
                        </label>
                        <div className="flex gap-3">
                          <input
                            type="password"
                            value={elevenlabsApiKey}
                            onChange={(e) => setElevenlabsApiKey(e.target.value)}
                            placeholder={language === 'tr' ? 'sk_...' : 'sk_...'}
                            className="flex-1 px-4 py-3 border-2 border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                          />
                          <button
                            onClick={handleSaveApiKey}
                            disabled={isLoadingApiData || !elevenlabsApiKey.trim()}
                            className="px-6 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-xl hover:from-blue-700 hover:to-purple-700 transition-all font-semibold shadow-lg disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                          >
                            {isLoadingApiData ? (
                              <>
                                <Loader2 className="w-5 h-5 animate-spin" />
                                {language === 'tr' ? 'Kaydediliyor...' : 'Saving...'}
                              </>
                            ) : (
                              <>
                                <Save className="w-5 h-5" />
                                {language === 'tr' ? 'Kaydet & Doğrula' : 'Save & Validate'}
                              </>
                            )}
                          </button>
                        </div>

                        {apiKeyStatus === 'success' && (
                          <div className="mt-3 flex items-center gap-2 text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg p-3">
                            <div className="w-5 h-5 bg-green-500 rounded-full flex items-center justify-center">
                              <span className="text-white text-xs">✓</span>
                            </div>
                            {success}
                          </div>
                        )}

                        {apiKeyStatus === 'error' && (
                          <div className="mt-3 flex items-center gap-2 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
                            <div className="w-5 h-5 bg-red-500 rounded-full flex items-center justify-center">
                              <span className="text-white text-xs">✕</span>
                            </div>
                            {error}
                          </div>
                        )}
                      </div>

                      <div className="bg-gradient-to-br from-green-50 to-blue-50 border-2 border-green-200 rounded-xl p-4">
                        <div className="flex items-start space-x-3">
                          <div className="flex-shrink-0 w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
                            <span className="text-green-600 font-bold text-sm">✓</span>
                          </div>
                          <div>
                            <h4 className="text-sm font-semibold text-green-900 mb-1">
                              {language === 'tr' ? 'Otomatik Entegrasyon' : 'Automatic Integration'}
                            </h4>
                            <p className="text-xs text-green-700">
                              {language === 'tr'
                                ? 'API key kaydedildiğinde tüm veriler otomatik olarak Sasistan A\'dan çekilir ve uygulamayla senkronize edilir.'
                                : 'When API key is saved, all data is automatically fetched from Sasistan A and synchronized with the application.'}
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="bg-gray-50 border-2 border-gray-200 rounded-xl p-4">
                        <div className="flex items-start space-x-3">
                          <div className="flex-shrink-0 w-8 h-8 bg-gray-200 rounded-full flex items-center justify-center">
                            <span className="text-gray-600 font-bold text-sm">💡</span>
                          </div>
                          <div>
                            <h4 className="text-sm font-semibold text-gray-900 mb-1">
                              {language === 'tr' ? 'Güvenlik' : 'Security'}
                            </h4>
                            <ul className="text-xs text-gray-600 space-y-1">
                              <li>• {language === 'tr' ? 'API key tenant seviyesinde saklanır' : 'API key is stored at tenant level'}</li>
                              <li>• {language === 'tr' ? 'Tenant\'taki tüm kullanıcılar aynı key\'i kullanır' : 'All users in the tenant use the same key'}</li>
                              <li>• {language === 'tr' ? 'Sadece admin kullanıcılar key\'i değiştirebilir' : 'Only admin users can modify the key'}</li>
                              <li>• {language === 'tr' ? 'API key ile tüm Sasistan A özelliklerine erişim sağlanır' : 'API key provides access to all Sasistan A features'}</li>
                            </ul>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* VAPI API Settings */}
                  <div>
                    <h3 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
                      <Phone className="w-6 h-6 text-green-600" />
                      {language === 'tr' ? 'Sasistan B API Ayarları' : 'Sasistan B API Settings'}
                    </h3>

                    <div className="bg-gradient-to-br from-green-50 to-emerald-50 border-2 border-green-200 rounded-xl p-6 mb-6">
                      <div className="flex items-start space-x-3 mb-4">
                        <div className="flex-shrink-0 w-10 h-10 bg-green-100 rounded-full flex items-center justify-center">
                          <span className="text-xl">🔑</span>
                        </div>
                        <div>
                          <h4 className="text-base font-semibold text-green-900 mb-2">
                            {language === 'tr' ? 'API Key\'leri Nasıl Alınır?' : 'How to Get API Keys?'}
                          </h4>
                          <ol className="text-sm text-green-800 space-y-2 list-decimal list-inside">
                            <li>
                              {language === 'tr'
                                ? 'Sasistan B hesabınıza giriş yapın: '
                                : 'Log in to your Sasistan B account: '}
                              <a
                                href="https://vapi.ai"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-green-600 hover:text-green-700 underline font-medium"
                              >
                                Sasistan B
                              </a>
                            </li>
                            <li>
                              {language === 'tr'
                                ? 'Dashboard\'dan "API Keys" bölümüne gidin'
                                : 'Go to "API Keys" section from dashboard'}
                            </li>
                            <li>
                              {language === 'tr'
                                ? '"Private Key" (Backend için) ve "Public Key" (Web SDK için) olmak üzere iki farklı key göreceksiniz'
                                : 'You will see two different keys: "Private Key" (for backend) and "Public Key" (for Web SDK)'}
                            </li>
                            <li>
                              {language === 'tr'
                                ? 'Her iki key\'i de kopyalayıp aşağıya yapıştırın'
                                : 'Copy both keys and paste them below'}
                            </li>
                          </ol>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">
                          {language === 'tr' ? 'Sasistan B Private API Key (Backend)' : 'Sasistan B Private API Key (Backend)'}
                        </label>
                        <p className="text-xs text-gray-600 mb-2">
                          {language === 'tr'
                            ? 'Asistan oluşturma ve yönetim işlemleri için kullanılır'
                            : 'Used for creating and managing assistants'}
                        </p>
                        <input
                          type="password"
                          value={vapiApiKey}
                          onChange={(e) => setVapiApiKey(e.target.value)}
                          placeholder="..."
                          className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">
                          {language === 'tr' ? 'Sasistan B Public API Key (Web SDK)' : 'Sasistan B Public API Key (Web SDK)'}
                        </label>
                        <p className="text-xs text-gray-600 mb-2">
                          {language === 'tr'
                            ? 'Test aramaları ve sesli konuşmalar için kullanılır (Güvenlidir, client tarafında kullanılabilir)'
                            : 'Used for test calls and voice conversations (Safe for client-side use)'}
                        </p>
                        <input
                          type="password"
                          value={vapiPublicKey}
                          onChange={(e) => setVapiPublicKey(e.target.value)}
                          placeholder="..."
                          className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all"
                        />
                      </div>

                      <button
                        onClick={handleSaveVapiApiKey}
                        disabled={isLoadingApiData || (!vapiApiKey.trim() && !vapiPublicKey.trim())}
                        className="w-full px-6 py-3 bg-gradient-to-r from-green-600 to-emerald-600 text-white rounded-xl hover:from-green-700 hover:to-emerald-700 transition-all font-semibold shadow-lg disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                      >
                        {isLoadingApiData ? (
                          <>
                            <Loader2 className="w-5 h-5 animate-spin" />
                            {language === 'tr' ? 'Kaydediliyor...' : 'Saving...'}
                          </>
                        ) : (
                          <>
                            <Save className="w-5 h-5" />
                            {language === 'tr' ? 'Kaydet' : 'Save'}
                          </>
                        )}
                      </button>

                      {success && (vapiApiKey || vapiPublicKey) && (
                        <div className="mt-3 flex items-center gap-2 text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg p-3">
                          <div className="w-5 h-5 bg-green-500 rounded-full flex items-center justify-center">
                            <span className="text-white text-xs">✓</span>
                          </div>
                          {success}
                        </div>
                      )}

                      {error && (vapiApiKey || vapiPublicKey) && (
                        <div className="mt-3 flex items-center gap-2 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
                          <div className="w-5 h-5 bg-red-500 rounded-full flex items-center justify-center">
                            <span className="text-white text-xs">✕</span>
                          </div>
                          {error}
                        </div>
                      )}

                      <div className="bg-gradient-to-br from-emerald-50 to-green-50 border-2 border-emerald-200 rounded-xl p-4">
                        <div className="flex items-start space-x-3">
                          <div className="flex-shrink-0 w-8 h-8 bg-emerald-100 rounded-full flex items-center justify-center">
                            <span className="text-emerald-600 font-bold text-sm">✓</span>
                          </div>
                          <div>
                            <h4 className="text-sm font-semibold text-emerald-900 mb-1">
                              {language === 'tr' ? 'Sasistan B Özellikleri' : 'Sasistan B Features'}
                            </h4>
                            <p className="text-xs text-emerald-700">
                              {language === 'tr'
                                ? 'Sasistan B ile telefon entegrasyonlu, gerçek zamanlı sesli asistanlar oluşturun. Gelişmiş arama yönetimi ve CRM entegrasyonları.'
                                : 'Create phone-integrated, real-time voice assistants with Sasistan B. Advanced call management and CRM integrations.'}
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="bg-gray-50 border-2 border-gray-200 rounded-xl p-4">
                        <div className="flex items-start space-x-3">
                          <div className="flex-shrink-0 w-8 h-8 bg-gray-200 rounded-full flex items-center justify-center">
                            <span className="text-gray-600 font-bold text-sm">💡</span>
                          </div>
                          <div>
                            <h4 className="text-sm font-semibold text-gray-900 mb-1">
                              {language === 'tr' ? 'Key Türleri & Güvenlik' : 'Key Types & Security'}
                            </h4>
                            <ul className="text-xs text-gray-600 space-y-1">
                              <li>• {language === 'tr' ? 'Private Key: Backend işlemleri için (Asla client\'ta kullanılmamalı!)' : 'Private Key: For backend operations (Never use in client!)'}</li>
                              <li>• {language === 'tr' ? 'Public Key: Web SDK için (Client\'ta kullanılabilir, güvenlidir)' : 'Public Key: For Web SDK (Safe for client-side use)'}</li>
                              <li>• {language === 'tr' ? 'Her iki key de tenant seviyesinde saklanır' : 'Both keys are stored at tenant level'}</li>
                              <li>• {language === 'tr' ? 'Sadece admin kullanıcılar key\'leri değiştirebilir' : 'Only admin users can modify keys'}</li>
                            </ul>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-8 pt-8 border-t border-gray-200">
                    <div className="mb-6">
                      <div className="flex items-center justify-between mb-4">
                        <h3 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
                          <div className="w-12 h-12 bg-gradient-to-br from-green-500 to-emerald-600 rounded-xl flex items-center justify-center shadow-lg">
                            <Phone className="w-7 h-7 text-white" />
                          </div>
                          {language === 'tr' ? 'SIP Trunk Yönetimi' : 'SIP Trunk Management'}
                        </h3>
                        <button
                          onClick={() => setShowSipModal(true)}
                          className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-green-600 to-emerald-600 text-white rounded-xl hover:from-green-700 hover:to-emerald-700 transition-all font-semibold shadow-lg hover:shadow-xl transform hover:scale-105"
                        >
                          <Plus className="w-5 h-5" />
                          {language === 'tr' ? 'Yeni SIP Trunk' : 'New SIP Trunk'}
                        </button>
                      </div>

                      <div className="bg-gradient-to-br from-green-50 via-emerald-50 to-teal-50 border-2 border-green-200 rounded-xl p-5">
                        <div className="flex items-start gap-4">
                          <div className="flex-shrink-0 w-10 h-10 bg-gradient-to-br from-green-500 to-emerald-600 rounded-full flex items-center justify-center shadow-md">
                            <span className="text-xl">📞</span>
                          </div>
                          <div className="flex-1">
                            <h4 className="text-base font-bold text-green-900 mb-2 flex items-center gap-2">
                              {language === 'tr' ? 'Sasistan A Otomatik Entegrasyon' : 'Sasistan A Auto Integration'}
                              <span className="px-2 py-0.5 bg-green-600 text-white text-xs font-bold rounded-full">AUTO</span>
                            </h4>
                            <p className="text-sm text-green-800 leading-relaxed mb-3">
                              {language === 'tr'
                                ? 'SIP trunk bilgileriniz otomatik olarak Sasistan A API\'sine aktarılır. Telephony Provider ID\'si alınarak database\'e kaydedilir.'
                                : 'Your SIP trunk details are automatically imported to Sasistan A API. Telephony Provider ID is received and saved to database.'}
                            </p>
                            <div className="flex flex-wrap gap-2">
                              <div className="flex items-center gap-1 text-xs bg-white/80 px-3 py-1.5 rounded-full text-green-700 font-medium border border-green-200">
                                <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
                                {language === 'tr' ? 'Anlık Senkronizasyon' : 'Real-time Sync'}
                              </div>
                              <div className="flex items-center gap-1 text-xs bg-white/80 px-3 py-1.5 rounded-full text-green-700 font-medium border border-green-200">
                                <span className="w-2 h-2 bg-green-500 rounded-full"></span>
                                {language === 'tr' ? 'Güvenli Bağlantı' : 'Secure Connection'}
                              </div>
                              <div className="flex items-center gap-1 text-xs bg-white/80 px-3 py-1.5 rounded-full text-green-700 font-medium border border-green-200">
                                <span className="w-2 h-2 bg-green-500 rounded-full"></span>
                                {language === 'tr' ? 'Çift Yönlü Kayıt' : 'Dual Storage'}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {sipTrunks.length === 0 ? (
                      <div className="relative overflow-hidden bg-gradient-to-br from-gray-50 via-green-50/30 to-emerald-50/30 border-2 border-dashed border-gray-300 rounded-2xl p-12 text-center">
                        <div className="absolute top-0 right-0 w-64 h-64 bg-green-200/20 rounded-full blur-3xl -mr-32 -mt-32"></div>
                        <div className="absolute bottom-0 left-0 w-64 h-64 bg-emerald-200/20 rounded-full blur-3xl -ml-32 -mb-32"></div>

                        <div className="relative z-10">
                          <div className="w-20 h-20 bg-gradient-to-br from-gray-200 to-gray-300 rounded-2xl flex items-center justify-center mx-auto mb-5 shadow-lg">
                            <Phone className="w-10 h-10 text-gray-400" />
                          </div>
                          <h4 className="text-xl font-bold text-gray-900 mb-2">
                            {language === 'tr'
                              ? 'Henüz SIP Trunk Eklenmemiş'
                              : 'No SIP Trunks Added Yet'}
                          </h4>
                          <p className="text-gray-600 mb-6 max-w-md mx-auto">
                            {language === 'tr'
                              ? 'İlk SIP trunk\'ınızı ekleyerek Sasistan A ile telefon entegrasyonunu başlatın'
                              : 'Add your first SIP trunk to start phone integration with Sasistan A'}
                          </p>
                          <button
                            onClick={() => setShowSipModal(true)}
                            className="inline-flex items-center gap-2 px-8 py-4 bg-gradient-to-r from-green-600 to-emerald-600 text-white rounded-xl hover:from-green-700 hover:to-emerald-700 transition-all font-bold shadow-lg hover:shadow-xl transform hover:scale-105"
                          >
                            <Plus className="w-6 h-6" />
                            {language === 'tr' ? 'İlk SIP Trunk\'ınızı Ekleyin' : 'Add Your First SIP Trunk'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {sipTrunks.map((trunk, index) => (
                          <div
                            key={trunk.id}
                            className="group relative overflow-hidden bg-white border-2 border-gray-200 rounded-2xl p-6 hover:border-green-400 hover:shadow-xl transition-all duration-300"
                          >
                            <div className="absolute top-0 left-0 w-2 h-full bg-gradient-to-b from-green-500 to-emerald-600"></div>

                            <div className="flex items-start gap-4">
                              <div className="flex-shrink-0">
                                <div className="w-14 h-14 bg-gradient-to-br from-green-100 to-emerald-100 rounded-xl flex items-center justify-center group-hover:from-green-200 group-hover:to-emerald-200 transition-all shadow-md">
                                  <Phone className="w-7 h-7 text-green-600" />
                                </div>
                              </div>

                              <div className="flex-1 min-w-0">
                                <div className="flex items-start justify-between mb-3">
                                  <div className="flex-1">
                                    <div className="flex items-center gap-3 mb-2">
                                      <h4 className="text-lg font-bold text-gray-900">{trunk.name}</h4>
                                      <span className="px-2.5 py-0.5 bg-green-100 text-green-700 text-xs font-bold rounded-full border border-green-200">
                                        #{index + 1}
                                      </span>
                                      {trunk.elevenlabs_telephony_id && (
                                        <div className="flex items-center gap-1 px-2.5 py-0.5 bg-blue-100 text-blue-700 text-xs font-bold rounded-full border border-blue-200">
                                          <span className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-pulse"></span>
                                          {language === 'tr' ? 'Bağlı' : 'Connected'}
                                        </div>
                                      )}
                                    </div>
                                    <p className="text-xs text-gray-500 mb-4">
                                      {language === 'tr' ? 'Oluşturulma:' : 'Created:'} {new Date(trunk.created_at).toLocaleDateString(language === 'tr' ? 'tr-TR' : 'en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                    </p>
                                  </div>
                                  <button
                                    onClick={() => handleDeleteSipTrunk(trunk.id)}
                                    className="p-2.5 text-red-600 hover:bg-red-50 rounded-xl transition-all hover:shadow-md"
                                    title={language === 'tr' ? 'Sil' : 'Delete'}
                                  >
                                    <Trash2 className="w-5 h-5" />
                                  </button>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                  <div className="flex items-center gap-2 bg-gray-50 rounded-lg px-3 py-2.5 border border-gray-200">
                                    <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center flex-shrink-0">
                                      <span className="text-sm">👤</span>
                                    </div>
                                    <div className="min-w-0 flex-1">
                                      <p className="text-xs font-medium text-gray-500 mb-0.5">{language === 'tr' ? 'Kullanıcı Adı' : 'Username'}</p>
                                      <p className="text-sm font-semibold text-gray-900 truncate">{trunk.sip_username}</p>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-2 bg-gray-50 rounded-lg px-3 py-2.5 border border-gray-200">
                                    <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center flex-shrink-0">
                                      <span className="text-sm">🌐</span>
                                    </div>
                                    <div className="min-w-0 flex-1">
                                      <p className="text-xs font-medium text-gray-500 mb-0.5">{language === 'tr' ? 'Sunucu' : 'Server'}</p>
                                      <p className="text-sm font-semibold text-gray-900 truncate">{trunk.sip_server}</p>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-2 bg-gray-50 rounded-lg px-3 py-2.5 border border-gray-200">
                                    <div className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center flex-shrink-0">
                                      <span className="text-sm">🔌</span>
                                    </div>
                                    <div className="min-w-0 flex-1">
                                      <p className="text-xs font-medium text-gray-500 mb-0.5">Port</p>
                                      <p className="text-sm font-semibold text-gray-900">{trunk.sip_port}</p>
                                    </div>
                                  </div>

                                  {trunk.elevenlabs_telephony_id && (
                                    <div className="flex items-center gap-2 bg-gradient-to-br from-green-50 to-emerald-50 rounded-lg px-3 py-2.5 border border-green-200">
                                      <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center flex-shrink-0">
                                        <span className="text-sm">🔗</span>
                                      </div>
                                      <div className="min-w-0 flex-1">
                                        <p className="text-xs font-medium text-green-600 mb-0.5">Sasistan A ID</p>
                                        <p className="text-xs font-mono font-semibold text-green-700 truncate">{trunk.elevenlabs_telephony_id}</p>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {showSipModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-3xl w-full shadow-2xl max-h-[90vh] overflow-y-auto animate-slideUp">
            <div className="sticky top-0 bg-gradient-to-r from-green-600 to-emerald-600 text-white p-6 rounded-t-3xl">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center">
                    <Phone className="w-8 h-8 text-white" />
                  </div>
                  <div>
                    <h3 className="text-2xl font-bold">
                      {language === 'tr' ? 'Yeni SIP Trunk Ekle' : 'Add New SIP Trunk'}
                    </h3>
                    <p className="text-sm text-green-100 mt-1">
                      {language === 'tr' ? 'Sasistan A ile otomatik senkronizasyon' : 'Auto sync with Sasistan A'}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setShowSipModal(false)}
                  className="p-2 hover:bg-white/20 rounded-xl transition-colors"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>
            </div>

            <div className="p-6 space-y-5">
              <div className="bg-gradient-to-br from-green-50 to-emerald-50 border-2 border-green-200 rounded-xl p-4">
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 bg-green-600 rounded-lg flex items-center justify-center flex-shrink-0">
                    <span className="text-white font-bold text-sm">ℹ</span>
                  </div>
                  <div className="text-sm text-green-800">
                    <p className="font-semibold mb-1">{language === 'tr' ? 'Otomatik Entegrasyon Aktif' : 'Auto Integration Active'}</p>
                    <p className="text-xs text-green-700 leading-relaxed">
                      {language === 'tr'
                        ? 'Girdiğiniz bilgiler hem database\'e kaydedilecek hem de Sasistan A API\'sine import edilecektir.'
                        : 'Your entries will be saved to database and imported to Sasistan A API automatically.'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="md:col-span-2">
                  <label className="flex items-center gap-2 text-sm font-bold text-gray-700 mb-2">
                    <span className="w-6 h-6 bg-blue-100 rounded-lg flex items-center justify-center text-xs">📝</span>
                    {language === 'tr' ? 'Trunk İsmi' : 'Trunk Name'}
                  </label>
                  <input
                    type="text"
                    value={sipFormData.name}
                    onChange={(e) => setSipFormData({ ...sipFormData, name: e.target.value })}
                    placeholder={language === 'tr' ? 'Örn: Ana SIP Trunk' : 'e.g., Main SIP Trunk'}
                    className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-green-500 transition-all"
                  />
                </div>

                <div>
                  <label className="flex items-center gap-2 text-sm font-bold text-gray-700 mb-2">
                    <span className="w-6 h-6 bg-purple-100 rounded-lg flex items-center justify-center text-xs">👤</span>
                    {language === 'tr' ? 'SIP Kullanıcı Adı' : 'SIP Username'}
                  </label>
                  <input
                    type="text"
                    value={sipFormData.sip_username}
                    onChange={(e) => setSipFormData({ ...sipFormData, sip_username: e.target.value })}
                    placeholder={language === 'tr' ? 'SIP kullanıcı adı' : 'SIP username'}
                    className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-green-500 transition-all"
                  />
                </div>

                <div>
                  <label className="flex items-center gap-2 text-sm font-bold text-gray-700 mb-2">
                    <span className="w-6 h-6 bg-red-100 rounded-lg flex items-center justify-center text-xs">🔒</span>
                    {language === 'tr' ? 'SIP Şifre' : 'SIP Password'}
                  </label>
                  <input
                    type="password"
                    value={sipFormData.sip_password}
                    onChange={(e) => setSipFormData({ ...sipFormData, sip_password: e.target.value })}
                    placeholder={language === 'tr' ? 'SIP şifre' : 'SIP password'}
                    className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-green-500 transition-all"
                  />
                </div>

                <div>
                  <label className="flex items-center gap-2 text-sm font-bold text-gray-700 mb-2">
                    <span className="w-6 h-6 bg-green-100 rounded-lg flex items-center justify-center text-xs">🌐</span>
                    {language === 'tr' ? 'SIP Sunucu Adresi' : 'SIP Server Address'}
                  </label>
                  <input
                    type="text"
                    value={sipFormData.sip_server}
                    onChange={(e) => setSipFormData({ ...sipFormData, sip_server: e.target.value })}
                    placeholder={language === 'tr' ? 'Örn: sip.example.com' : 'e.g., sip.example.com'}
                    className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-green-500 transition-all"
                  />
                </div>

                <div>
                  <label className="flex items-center gap-2 text-sm font-bold text-gray-700 mb-2">
                    <span className="w-6 h-6 bg-orange-100 rounded-lg flex items-center justify-center text-xs">🔌</span>
                    {language === 'tr' ? 'SIP Port' : 'SIP Port'}
                  </label>
                  <input
                    type="number"
                    value={sipFormData.sip_port}
                    onChange={(e) => setSipFormData({ ...sipFormData, sip_port: parseInt(e.target.value) })}
                    placeholder="5060"
                    className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-green-500 transition-all"
                  />
                </div>
              </div>

              {error && (
                <div className="bg-red-50 border-2 border-red-200 rounded-xl p-4 flex items-start gap-3">
                  <div className="w-6 h-6 bg-red-600 rounded-full flex items-center justify-center flex-shrink-0">
                    <span className="text-white text-xs font-bold">!</span>
                  </div>
                  <p className="text-sm text-red-700 font-medium">{error}</p>
                </div>
              )}

              <div className="flex gap-3 pt-4 border-t-2 border-gray-100">
                <button
                  onClick={() => setShowSipModal(false)}
                  className="flex-1 px-6 py-4 border-2 border-gray-300 text-gray-700 rounded-xl hover:bg-gray-50 transition-all font-bold text-base"
                >
                  {language === 'tr' ? 'İptal' : 'Cancel'}
                </button>
                <button
                  onClick={handleSaveSipTrunk}
                  disabled={isSavingSip}
                  className="flex-1 px-6 py-4 bg-gradient-to-r from-green-600 to-emerald-600 text-white rounded-xl hover:from-green-700 hover:to-emerald-700 transition-all font-bold text-base disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-lg hover:shadow-xl"
                >
                  {isSavingSip ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      {language === 'tr' ? 'Sasistan A\'ya Aktarılıyor...' : 'Importing to Sasistan A...'}
                    </>
                  ) : (
                    <>
                      <Save className="w-5 h-5" />
                      {language === 'tr' ? 'Kaydet & Sasistan A\'ya Aktar' : 'Save & Import to Sasistan A'}
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showTestModal && savedAgentId && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50"
          onClick={() => setShowTestModal(false)}
        >
          <div
            className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className={`p-6 border-b border-gray-200 ${
              aiPlatform === 'elevenlabs'
                ? 'bg-gradient-to-r from-blue-50 to-purple-50'
                : 'bg-gradient-to-r from-green-50 to-emerald-50'
            }`}>
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
                    {aiPlatform === 'elevenlabs' ? (
                      <Volume2 className="w-7 h-7 text-blue-600" />
                    ) : (
                      <Phone className="w-7 h-7 text-green-600" />
                    )}
                    {language === 'tr' ? 'Asistanı Test Et' : 'Test Assistant'}
                  </h2>
                  <p className="text-gray-600 mt-1">
                    {aiPlatform === 'elevenlabs'
                      ? (language === 'tr' ? 'Asistanınızla konuşmaya başlayın' : 'Start talking to your assistant')
                      : (language === 'tr' ? 'Asistanınızı sesli arayın' : 'Call your assistant')}
                  </p>
                </div>
                <button
                  onClick={() => {
                    setShowTestModal(false);
                    if (aiPlatform === 'vapi' && isVapiCallActive) {
                      endVapiCall();
                    }
                  }}
                  className="text-gray-400 hover:text-gray-600 p-2 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>
            </div>

            <div className="p-8">
              <div className={`bg-gradient-to-br border-2 rounded-xl p-6 mb-6 ${
                aiPlatform === 'elevenlabs'
                  ? 'from-blue-50 to-purple-50 border-blue-200'
                  : 'from-green-50 to-emerald-50 border-green-200'
              }`}>
                <div className="flex items-start gap-3">
                  {aiPlatform === 'elevenlabs' ? (
                    <Volume2 className="w-6 h-6 text-blue-600 mt-0.5 flex-shrink-0" />
                  ) : (
                    <Phone className="w-6 h-6 text-green-600 mt-0.5 flex-shrink-0" />
                  )}
                  <div>
                    <h3 className="font-semibold text-gray-900 mb-2">
                      {aiPlatform === 'elevenlabs'
                        ? (language === 'tr' ? '🎤 Sesli konuşma hazır!' : '🎤 Voice conversation ready!')
                        : (language === 'tr' ? '📞 Arama sistemi hazır!' : '📞 Call system ready!')}
                    </h3>
                    <p className="text-sm text-gray-700 mb-2">
                      {aiPlatform === 'elevenlabs'
                        ? (language === 'tr' ? 'Aşağıdaki butona tıklayarak asistanınızla konuşmaya başlayın.' : 'Click the button below to start talking to your assistant.')
                        : (language === 'tr' ? 'Aramayı başlatmak için butona tıklayın ve asistanınızla konuşun.' : 'Click the button to start the call and talk to your assistant.')}
                    </p>
                    <ul className="text-sm text-gray-600 space-y-1 list-disc list-inside">
                      <li>{language === 'tr' ? 'Mikrofon erişimine izin verin' : 'Allow microphone access'}</li>
                      <li>{language === 'tr' ? 'Doğal bir şekilde konuşun' : 'Speak naturally'}</li>
                      <li>{language === 'tr' ? 'Asistan gerçek zamanlı yanıt verecek' : 'Assistant will respond in real-time'}</li>
                      {aiPlatform === 'vapi' && (
                        <li>{language === 'tr' ? 'Aramayı istediğiniz zaman sonlandırabilirsiniz' : 'You can end the call anytime'}</li>
                      )}
                    </ul>
                  </div>
                </div>
              </div>

              <div className="flex flex-col items-center justify-center py-8">
                {aiPlatform === 'elevenlabs' && savedElevenlabsId && (
                  <div className="w-full max-w-md">
                    <elevenlabs-convai agent-id={savedElevenlabsId}></elevenlabs-convai>
                  </div>
                )}

                {aiPlatform === 'vapi' && savedVapiId && (
                  <div className="w-full max-w-md flex flex-col items-center gap-6">
                    <div className="relative">
                      <div className={`w-32 h-32 rounded-full flex items-center justify-center transition-all duration-300 ${
                        isVapiCallActive
                          ? 'bg-gradient-to-br from-green-400 to-emerald-500 animate-pulse shadow-2xl'
                          : 'bg-gradient-to-br from-green-500 to-emerald-600 shadow-lg'
                      }`}>
                        <Phone className={`w-16 h-16 text-white transition-transform ${
                          isVapiCallActive ? 'rotate-12' : ''
                        }`} />
                      </div>
                      {isVapiCallActive && (
                        <div className="absolute -inset-4 border-4 border-green-400 rounded-full animate-ping opacity-75"></div>
                      )}
                    </div>

                    <div className="text-center">
                      <p className="text-lg font-semibold text-gray-900 mb-2">
                        {isVapiCallActive
                          ? (language === 'tr' ? '🎙️ Arama Aktif' : '🎙️ Call Active')
                          : (language === 'tr' ? 'Aramaya Hazır' : 'Ready to Call')}
                      </p>
                      <p className="text-sm text-gray-600">
                        {isVapiCallActive
                          ? (language === 'tr' ? 'Asistanınızla konuşabilirsiniz' : 'You can talk to your assistant')
                          : (language === 'tr' ? 'Aramayı başlatmak için butona tıklayın' : 'Click the button to start the call')}
                      </p>
                    </div>

                    <button
                      onClick={isVapiCallActive ? endVapiCall : startVapiCall}
                      className={`px-8 py-4 rounded-xl font-semibold text-white flex items-center gap-3 shadow-lg transition-all transform hover:scale-105 ${
                        isVapiCallActive
                          ? 'bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700'
                          : 'bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700'
                      }`}
                    >
                      <Phone className={`w-5 h-5 ${isVapiCallActive ? 'animate-pulse' : ''}`} />
                      {isVapiCallActive
                        ? (language === 'tr' ? 'Aramayı Sonlandır' : 'End Call')
                        : (language === 'tr' ? 'Aramayı Başlat' : 'Start Call')}
                    </button>
                  </div>
                )}
              </div>

              <div className="mt-6 bg-gray-50 border border-gray-200 rounded-xl p-4">
                <div className="flex items-start gap-3">
                  <div className="flex-shrink-0">
                    <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                      <span className="text-blue-600 font-bold text-sm">💡</span>
                    </div>
                  </div>
                  <div>
                    <h4 className="font-semibold text-gray-900 text-sm mb-1">
                      {language === 'tr' ? 'İpuçları' : 'Tips'}
                    </h4>
                    <ul className="text-xs text-gray-600 space-y-1">
                      <li>• {language === 'tr' ? 'Sessiz bir ortamda test edin' : 'Test in a quiet environment'}</li>
                      <li>• {language === 'tr' ? 'Mikrofonunuzun çalıştığından emin olun' : 'Make sure your microphone is working'}</li>
                      <li>• {language === 'tr' ? 'Farklı senaryolar deneyin' : 'Try different scenarios'}</li>
                      <li>• {language === 'tr' ? 'Asistanın yanıtlarını değerlendirin' : 'Evaluate the assistant\'s responses'}</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-6 border-t border-gray-200 bg-gray-50">
              <button
                onClick={() => setShowTestModal(false)}
                className="w-full px-4 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-xl hover:from-blue-700 hover:to-purple-700 transition-all font-semibold shadow-lg"
              >
                {language === 'tr' ? 'Kapat' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
