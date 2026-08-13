import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Play,
  Save,
  Download,
  Plus,
  Trash2,
  Image as ImageIcon,
  Type,
  User,
  Square,
  Settings,
  Layers,
  Upload,
  Video,
  MessageSquare,
  Sliders,
  Eye,
  ChevronDown,
  ChevronUp,
  Globe,
  Key,
  AlertCircle,
  Loader2,
  Sparkles,
  X
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { presentationTemplates, getTemplateById, PresentationTemplate } from '../../utils/presentationTemplates';

interface Track {
  id: string;
  type: 'shape' | 'actor' | 'image' | 'rich_text' | 'video';
  position: { x: number; y: number };
  size: { width: number; height: number };
  rotation: number;
  referenceId: string;
  data: any;
}

interface Scene {
  id: string;
  name: string;
  tracks: Track[];
  script: any[];
}

interface VideoProject {
  name: string;
  resolution: '720p' | '1080p' | '4k';
  width: number;
  height: number;
  scenes: Scene[];
}

interface ColossyanAvatar {
  avatar_id: string;
  avatar_name: string;
  preview_image_url?: string;
  gender?: string;
  type?: string;
  age?: string;
  ethnicity?: string;
  features?: any;
}

interface ColossyanVoice {
  voice_id: string;
  display_name: string;
  language: string;
  gender?: string;
  style?: string;
  sample?: string;
  isClonedVoice?: boolean;
}

const LANGUAGES = [
  { code: 'en', name: 'English' },
  { code: 'tr', name: 'Türkçe' },
  { code: 'es', name: 'Español' },
  { code: 'de', name: 'Deutsch' },
  { code: 'fr', name: 'Français' },
];

export default function VideoStudio() {
  const navigate = useNavigate();
  const { userProfile } = useAuth();

  const [project, setProject] = useState<VideoProject>({
    name: 'Untitled Project',
    resolution: '1080p',
    width: 1920,
    height: 1080,
    scenes: []
  });

  const [selectedSceneIndex, setSelectedSceneIndex] = useState(0);
  const [selectedTrackId, setSelectedTrackId] = useState<string | null>(null);
  const [activePanel, setActivePanel] = useState<'project' | 'scene' | 'track'>('project');
  const [isGenerating, setIsGenerating] = useState(false);
  const [expandedSections, setExpandedSections] = useState({
    avatar: true,
    script: true,
    background: false,
    text: true,
    image: false,
    voice: false
  });

  const [colossyanApiKey, setColossyanApiKey] = useState('');
  const [hasApiKey, setHasApiKey] = useState(false);
  const [showApiKeyInput, setShowApiKeyInput] = useState(false);
  const [savingApiKey, setSavingApiKey] = useState(false);

  const [avatars, setAvatars] = useState<ColossyanAvatar[]>([]);
  const [voices, setVoices] = useState<ColossyanVoice[]>([]);
  const [loadingAssets, setLoadingAssets] = useState(false);

  const [showAIGenerator, setShowAIGenerator] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiLanguage, setAiLanguage] = useState('tr');
  const [aiAvatarId, setAiAvatarId] = useState('');
  const [aiVoiceId, setAiVoiceId] = useState('');
  const [generatingAI, setGeneratingAI] = useState(false);

  const [showScriptGenerator, setShowScriptGenerator] = useState(false);
  const [scriptPrompt, setScriptPrompt] = useState('');
  const [generatingScript, setGeneratingScript] = useState(false);
  const [generatedScript, setGeneratedScript] = useState('');
  const [chatHistory, setChatHistory] = useState<Array<{ role: 'user' | 'assistant'; content: string }>>([]);

  const [uploadingVideo, setUploadingVideo] = useState(false);

  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<'business' | 'education' | 'marketing' | 'social'>('business');

  const currentScene = project.scenes[selectedSceneIndex];
  const selectedTrack = currentScene?.tracks.find(t => t.id === selectedTrackId);

  useEffect(() => {
    checkApiKey();
  }, [userProfile?.tenant_id]);

  useEffect(() => {
    if (hasApiKey) {
      loadAvatarsAndVoices();
    }
  }, [hasApiKey]);

  useEffect(() => {
    if (project.scenes.length === 0) {
      const timer = setTimeout(() => setShowTemplateModal(true), 500);
      return () => clearTimeout(timer);
    }
  }, []);

  const checkApiKey = async () => {
    console.log('Checking API key...');
    console.log('User profile:', userProfile);

    if (!userProfile?.tenant_id) {
      console.error('No tenant_id found in user profile');
      setShowApiKeyInput(true);
      return;
    }

    try {
      const { data: tenant, error } = await supabase
        .from('tenants')
        .select('colossyan_api_key')
        .eq('id', userProfile.tenant_id)
        .maybeSingle();

      if (error) {
        console.error('Error fetching tenant:', error);
        throw error;
      }

      console.log('Tenant data:', {
        tenant_id: userProfile.tenant_id,
        has_api_key: !!tenant?.colossyan_api_key
      });

      if (tenant?.colossyan_api_key) {
        setHasApiKey(true);
        setColossyanApiKey(tenant.colossyan_api_key);
        setShowApiKeyInput(false);
      } else {
        setHasApiKey(false);
        setShowApiKeyInput(true);
      }
    } catch (error) {
      console.error('Error checking API key:', error);
    }
  };

  const handleSaveApiKey = async () => {
    console.log('Saving API key...');
    console.log('User profile tenant_id:', userProfile?.tenant_id);

    if (!colossyanApiKey.trim()) {
      alert('Please enter API key');
      return;
    }

    if (!userProfile?.tenant_id) {
      alert('User profile not loaded. Please logout and login again.');
      return;
    }

    try {
      setSavingApiKey(true);

      console.log('Updating tenant with API key...');
      const { data, error } = await supabase
        .from('tenants')
        .update({ colossyan_api_key: colossyanApiKey.trim() })
        .eq('id', userProfile.tenant_id)
        .select();

      if (error) {
        console.error('Supabase error:', error);
        throw error;
      }

      console.log('Update result:', data);

      setHasApiKey(true);
      setShowApiKeyInput(false);
      alert('API Key saved successfully! Loading avatars and voices...');

      await loadAvatarsAndVoices();

    } catch (error: any) {
      console.error('Error saving API key:', error);
      alert(`Error saving API key: ${error.message}\n\nPlease try:\n1. Logout and login again\n2. Check if you have permission to update API keys`);
    } finally {
      setSavingApiKey(false);
    }
  };

  const loadAvatarsAndVoices = async () => {
    try {
      setLoadingAssets(true);
      const { data: { session } } = await supabase.auth.getSession();

      if (!session) {
        console.error('No session found');
        alert('Session not found. Please login again.');
        return;
      }

      console.log('Loading avatars from Colossyan API...');
      const avatarsUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/list-colossyan-avatars`;
      const avatarsResponse = await fetch(avatarsUrl, {
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
        },
      });

      const avatarsData = await avatarsResponse.json();
      console.log('Avatars response:', avatarsData);

      if (avatarsData.success && avatarsData.avatars && avatarsData.avatars.length > 0) {
        setAvatars(avatarsData.avatars);
        console.log(`Loaded ${avatarsData.avatars.length} avatars`);
      } else {
        console.error('Failed to load avatars:', avatarsData.error);
        alert(`Failed to load avatars: ${avatarsData.error || 'Unknown error'}\n\nPlease check:\n1. Your Colossyan API key is correct\n2. API key is saved in the system\n3. You have access to Colossyan API`);
      }

      console.log('Loading voices from Colossyan API...');
      const voicesUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/list-colossyan-voices`;
      const voicesResponse = await fetch(voicesUrl, {
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
        },
      });

      const voicesData = await voicesResponse.json();
      console.log('Voices response:', voicesData);

      if (voicesData.success && voicesData.voices && voicesData.voices.length > 0) {
        setVoices(voicesData.voices);
        console.log(`Loaded ${voicesData.voices.length} voices`);
      } else {
        console.error('Failed to load voices:', voicesData.error);
        alert(`Failed to load voices: ${voicesData.error || 'Unknown error'}\n\nPlease check:\n1. Your Colossyan API key is correct\n2. API key is saved in the system\n3. You have access to Colossyan API`);
      }
    } catch (error: any) {
      console.error('Error loading avatars and voices:', error);
      alert(`Error loading assets: ${error.message || 'Unknown error'}`);
    } finally {
      setLoadingAssets(false);
    }
  };

  const toggleSection = (section: keyof typeof expandedSections) => {
    setExpandedSections(prev => ({ ...prev, [section]: !prev[section] }));
  };

  const updateProject = (updates: Partial<VideoProject>) => {
    setProject(prev => ({ ...prev, ...updates }));
  };

  const updateScene = (sceneId: string, updates: Partial<Scene>) => {
    setProject(prev => ({
      ...prev,
      scenes: prev.scenes.map(scene =>
        scene.id === sceneId ? { ...scene, ...updates } : scene
      )
    }));
  };

  const createProjectFromTemplate = (template: PresentationTemplate) => {
    const defaultAvatar = avatars.length > 0 ? avatars[0].avatar_id : 'riley2';
    const defaultVoice = voices.length > 0 ? voices[0].voice_id : 'English_intellect_female_1';
    const videoWidth = project.width;
    const videoHeight = project.height;

    const newScenes: Scene[] = template.scenes.map((templateScene, index) => {
      const tracks: Track[] = [];

      if (templateScene.hasBackground) {
        tracks.push({
          id: `track-bg-${Date.now()}-${index}`,
          type: 'shape',
          position: { x: 0, y: 0 },
          size: { width: videoWidth, height: videoHeight },
          rotation: 0,
          referenceId: `ref-bg-${Date.now()}-${index}`,
          data: {
            shapeName: 'Background',
            bgColor: templateScene.backgroundColor || '#4F46E5'
          }
        });
      }

      if (templateScene.hasAvatar) {
        const avatarTrack: Track = {
          id: `track-avatar-${Date.now()}-${index}`,
          type: 'actor',
          position: templateScene.avatarPosition || { x: 420, y: 0 },
          size: templateScene.avatarSize || { width: 1080, height: 1080 },
          rotation: 0,
          referenceId: `ref-avatar-${Date.now()}-${index}`,
          data: {
            actor: defaultAvatar,
            voice: defaultVoice,
            removeBackground: true,
            hasSubtitles: false
          }
        };
        tracks.push(avatarTrack);
      }

      if (templateScene.hasText && templateScene.textContent) {
        const textWidth = Math.floor(videoWidth * 0.8);
        const textHeight = Math.floor(videoHeight * 0.15);
        const textX = Math.floor(videoWidth * 0.1);
        const textY = Math.floor(videoHeight * 0.75);

        tracks.push({
          id: `track-text-${Date.now()}-${index}`,
          type: 'rich_text',
          position: templateScene.textPosition || { x: textX, y: textY },
          size: templateScene.textSize || { width: textWidth, height: textHeight },
          rotation: 0,
          referenceId: `ref-text-${Date.now()}-${index}`,
          data: {
            content: `<p class="editor-paragraph" dir="ltr" style="text-align: center;"><span style="color: rgb(255, 255, 255); font-family: Inter; font-size: 80px; font-weight: bold; white-space: pre-wrap;">${templateScene.textContent}</span></p>`
          }
        });
      }

      const avatarTrack = tracks.find(t => t.type === 'actor');
      const scene: Scene = {
        id: `scene-${Date.now()}-${index}`,
        name: templateScene.name,
        tracks,
        script: avatarTrack ? [{
          blockId: `block-${Date.now()}-${index}`,
          actorTrackId: avatarTrack.id,
          children: [{ text: templateScene.description || '' }],
          voiceSettings: { speed: 1, pitch: 1, pause: 0 },
          speakerId: defaultVoice,
          type: 'paragraph',
          languageCode: 'tr'
        }] : []
      };

      return scene;
    });

    setProject(prev => ({
      ...prev,
      name: template.name,
      scenes: newScenes
    }));

    setSelectedSceneIndex(0);
    if (newScenes[0]?.tracks.length > 0) {
      setSelectedTrackId(newScenes[0].tracks.find(t => t.type === 'actor')?.id || null);
    }
    setActivePanel('scene');
    setShowTemplateModal(false);
  };

  const addTrack = (type: Track['type']) => {
    if (type === 'actor') {
      const newTrack: Track = {
        id: `track-${Date.now()}`,
        type,
        position: { x: 100, y: 100 },
        size: { width: 1080, height: 1080 },
        rotation: 0,
        referenceId: `ref-${Date.now()}`,
        data: getDefaultTrackData(type)
      };

      const defaultVoice = voices.length > 0 ? voices[0].voice_id : 'English_intellect_female_1';

      const newScene: Scene = {
        id: `scene-${Date.now()}`,
        name: `Scene ${project.scenes.length + 1}`,
        tracks: [newTrack],
        script: [{
          blockId: `block-${Date.now()}`,
          actorTrackId: newTrack.id,
          children: [{ text: '' }],
          voiceSettings: { speed: 1, pitch: 1, pause: 0 },
          speakerId: newTrack.data.voice || defaultVoice,
          type: 'paragraph',
          languageCode: 'en'
        }]
      };

      setProject(prev => ({
        ...prev,
        scenes: [...prev.scenes, newScene]
      }));

      setSelectedSceneIndex(project.scenes.length);
      setSelectedTrackId(newTrack.id);
      setActivePanel('track');
    } else {
      if (project.scenes.length === 0) {
        alert('Lütfen önce bir Avatar sahnesi ekleyin!');
        return;
      }

      let trackSize = { width: 400, height: 300 };
      let trackPosition = { x: 100, y: 100 };

      if (type === 'shape') {
        trackPosition = { x: 0, y: 0 };
        trackSize = {
          width: project.width,
          height: project.height
        };
      } else if (type === 'rich_text') {
        const videoWidth = project.width;
        const videoHeight = project.height;
        trackSize = {
          width: Math.floor(videoWidth * 0.8),
          height: Math.floor(videoHeight * 0.15)
        };
        trackPosition = {
          x: Math.floor(videoWidth * 0.1),
          y: Math.floor(videoHeight * 0.1)
        };
      } else if (type === 'image') {
        const videoWidth = project.width;
        const videoHeight = project.height;
        trackSize = {
          width: Math.floor(videoWidth * 0.4),
          height: Math.floor(videoHeight * 0.4)
        };
        trackPosition = {
          x: Math.floor(videoWidth * 0.3),
          y: Math.floor(videoHeight * 0.3)
        };
      } else if (type === 'video') {
        const videoWidth = project.width;
        const videoHeight = project.height;
        trackSize = {
          width: Math.floor(videoWidth * 0.5),
          height: Math.floor(videoHeight * 0.5)
        };
        trackPosition = {
          x: Math.floor(videoWidth * 0.25),
          y: Math.floor(videoHeight * 0.25)
        };
      }

      const newTrack: Track = {
        id: `track-${Date.now()}`,
        type,
        position: trackPosition,
        size: trackSize,
        rotation: 0,
        referenceId: `ref-${Date.now()}`,
        data: getDefaultTrackData(type)
      };

      const currentSceneId = project.scenes[selectedSceneIndex]?.id;
      if (!currentSceneId) return;

      updateScene(currentSceneId, {
        tracks: [...project.scenes[selectedSceneIndex].tracks, newTrack]
      });

      setSelectedTrackId(newTrack.id);
      setActivePanel('track');
    }
  };

  const getDefaultTrackData = (type: Track['type']) => {
    switch (type) {
      case 'shape':
        return { shapeName: 'Background', bgColor: '#ffffff' };
      case 'actor':
        const defaultAvatar = avatars.length > 0 ? avatars[0].avatar_id : 'riley2';
        const defaultVoice = voices.length > 0 ? voices[0].voice_id : 'English_intellect_female_1';
        return {
          actor: defaultAvatar,
          voice: defaultVoice,
          removeBackground: true,
          hasSubtitles: false
        };
      case 'image':
        return { imageUrl: '' };
      case 'rich_text':
        return { content: '<p>Enter text here...</p>' };
      case 'video':
        return { videoUrl: '', loop: true, muted: false };
      default:
        return {};
    }
  };

  const updateTrack = (trackId: string, updates: any) => {
    updateScene(currentScene.id, {
      tracks: currentScene.tracks.map(track =>
        track.id === trackId ? { ...track, ...updates } : track
      )
    });
  };

  const deleteScene = (sceneId: string) => {
    setProject(prev => ({
      ...prev,
      scenes: prev.scenes.filter(scene => scene.id !== sceneId)
    }));

    if (selectedSceneIndex >= project.scenes.length - 1) {
      setSelectedSceneIndex(Math.max(0, project.scenes.length - 2));
    }

    setSelectedTrackId(null);
  };

  const deleteElementFromScene = (sceneId: string, trackId: string) => {
    const scene = project.scenes.find(s => s.id === sceneId);
    if (!scene) return;

    const updatedTracks = scene.tracks.filter(track => track.id !== trackId);

    updateScene(sceneId, {
      tracks: updatedTracks
    });

    if (selectedTrackId === trackId) {
      setSelectedTrackId(scene.tracks[0]?.id || null);
    }
  };

  const deleteTrack = (trackId: string) => {
    const sceneIndex = project.scenes.findIndex(scene =>
      scene.tracks.some(track => track.id === trackId)
    );

    if (sceneIndex !== -1) {
      setProject(prev => ({
        ...prev,
        scenes: prev.scenes.filter((_, index) => index !== sceneIndex)
      }));

      if (selectedSceneIndex >= project.scenes.length - 1) {
        setSelectedSceneIndex(Math.max(0, project.scenes.length - 2));
      }

      if (selectedTrackId === trackId) {
        setSelectedTrackId(null);
      }
    }
  };

  const handleVideoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (project.scenes.length === 0) {
      alert('Lütfen önce bir Avatar sahnesi ekleyin!');
      event.target.value = '';
      return;
    }

    if (!file.type.startsWith('video/')) {
      alert('Lütfen bir video dosyası seçin');
      return;
    }

    if (file.size > 100 * 1024 * 1024) {
      alert('Video dosyası 100MB\'den küçük olmalıdır');
      return;
    }

    try {
      setUploadingVideo(true);

      const fileExt = file.name.split('.').pop();
      const fileName = `${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExt}`;
      const filePath = `${userProfile?.tenant_id}/videos/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('savatar')
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('savatar')
        .getPublicUrl(filePath);

      const newTrack: Track = {
        id: `track-${Date.now()}`,
        type: 'video',
        position: { x: 100, y: 100 },
        size: { width: 1080, height: 720 },
        rotation: 0,
        referenceId: `ref-${Date.now()}`,
        data: {
          videoUrl: publicUrl,
          loop: true,
          muted: false
        }
      };

      const currentSceneId = project.scenes[selectedSceneIndex]?.id;
      if (!currentSceneId) return;

      updateScene(currentSceneId, {
        tracks: [...project.scenes[selectedSceneIndex].tracks, newTrack]
      });

      setSelectedTrackId(newTrack.id);
      setActivePanel('track');
      alert('Video başarıyla yüklendi!');
    } catch (error: any) {
      console.error('Video upload error:', error);
      alert(`Video yükleme hatası: ${error.message}`);
    } finally {
      setUploadingVideo(false);
      event.target.value = '';
    }
  };

  const updateScript = (text: string, voiceSettings: any, speakerId: string, languageCode: string) => {
    const scriptBlock = {
      blockId: `block-${Date.now()}`,
      actorTrackId: currentScene.tracks.find(t => t.type === 'actor')?.id || '',
      children: [{ text }],
      voiceSettings,
      speakerId,
      type: 'paragraph',
      languageCode
    };

    updateScene(currentScene.id, {
      script: [scriptBlock]
    });
  };

  const generateScriptWithAI = async () => {
    if (!scriptPrompt.trim()) {
      alert('Lütfen bir prompt girin');
      return;
    }

    try {
      setGeneratingScript(true);

      setChatHistory(prev => [...prev, { role: 'user', content: scriptPrompt }]);

      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('Not authenticated');
      }

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-scene-script`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            prompt: scriptPrompt,
            language: currentScene?.script[0]?.languageCode || 'tr',
            maxLength: 200,
          }),
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Script generation failed');
      }

      const data = await response.json();

      if (data.success && data.script) {
        setGeneratedScript(data.script);
        setChatHistory(prev => [...prev, { role: 'assistant', content: data.script }]);
        setScriptPrompt('');
      } else {
        throw new Error('Invalid response from AI');
      }
    } catch (error: any) {
      console.error('Script generation error:', error);
      alert(`Script oluşturma hatası: ${error.message}`);
      setChatHistory(prev => prev.slice(0, -1));
    } finally {
      setGeneratingScript(false);
    }
  };

  const addGeneratedToScript = () => {
    if (!generatedScript || !currentScene) {
      alert('Önce bir script oluşturun');
      return;
    }

    const actorTrack = currentScene.tracks.find(t => t.type === 'actor');
    const voiceId = actorTrack?.data?.voice || (voices.length > 0 ? voices[0].voice_id : 'English_intellect_female_1');

    updateScript(
      generatedScript,
      { speed: 1, pitch: 1, pause: 0 },
      voiceId,
      currentScene.script[0]?.languageCode || 'tr'
    );

    alert('Script sahneye eklendi!');
  };

  const clearChatHistory = () => {
    setChatHistory([]);
    setGeneratedScript('');
    setScriptPrompt('');
  };

  const generateAIContent = async () => {
    if (!aiPrompt.trim()) {
      alert('Lütfen bir prompt girin');
      return;
    }

    try {
      setGeneratingAI(true);

      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('Not authenticated');
      }

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-ai-video-content`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            prompt: aiPrompt,
            language: aiLanguage,
            avatarId: aiAvatarId || 'riley2',
            voiceId: aiVoiceId || 'English_intellect_female_1',
            videoSize: {
              width: project.width,
              height: project.height,
            },
          }),
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'AI generation failed');
      }

      const data = await response.json();
      console.log('AI Generation Response:', data);
      console.log('Number of scenes received:', data.videoCreative?.scenes?.length);

      if (data.success && data.videoCreative) {
        const aiScenes = data.videoCreative.scenes || [];
        console.log('Processing AI scenes:', aiScenes);

        const convertedScenes: Scene[] = aiScenes.map((scene: any, index: number) => ({
          id: `scene-ai-${Date.now()}-${index}`,
          name: scene.name || `AI Scene ${index + 1}`,
          tracks: (scene.tracks || []).map((track: any) => {
            // Track tipine göre data objesini oluştur
            let trackData: any = {};

            if (track.type === 'actor') {
              trackData = {
                actor: track.actor || 'riley2',
                voice: track.voice || track.speakerId || 'English_intellect_female_1',
                removeBackground: track.removeBackground !== false,
                hasSubtitles: track.hasSubtitles || false,
                quality: track.quality || 'studio',
                view: track.view || 'front',
                variant: track.variant || 'shoulder',
              };
            } else if (track.type === 'shape') {
              trackData = {
                shapeName: track.shapeName || 'Background',
                bgColor: track.bgColor || '#ffffff'
              };
            } else if (track.type === 'image') {
              trackData = {
                imageUrl: track.imageUrl || ''
              };
            } else if (track.type === 'rich_text') {
              trackData = {
                content: track.content || '<p>Enter text here...</p>'
              };
            }

            return {
              id: `track-${Date.now()}-${Math.random()}`,
              type: track.type,
              position: track.position || { x: 0, y: 0 },
              size: track.size || { width: 100, height: 100 },
              rotation: track.rotation || 0,
              referenceId: track.referenceId || `ref-${Date.now()}`,
              data: trackData,
            };
          }),
          script: scene.script || [],
        }));

        setProject(prev => ({
          ...prev,
          name: data.videoCreative.settings?.name || prev.name,
          scenes: [...prev.scenes, ...convertedScenes],
        }));

        // İlk AI sahnesini seç
        if (convertedScenes.length > 0) {
          setSelectedSceneIndex(project.scenes.length);
        }

        setShowAIGenerator(false);
        setAiPrompt('');
        alert(`AI içeriği başarıyla oluşturuldu! ${convertedScenes.length} sahne projenize eklendi.`);
      } else {
        throw new Error('Invalid AI response');
      }
    } catch (error: any) {
      console.error('AI generation error:', error);
      alert(`AI içerik oluşturma hatası: ${error.message}`);
    } finally {
      setGeneratingAI(false);
    }
  };

  const generateVideo = async () => {
    try {
      setIsGenerating(true);
      console.log('Starting video generation...');

      // Check if API key is configured
      if (!hasApiKey) {
        setShowApiKeyInput(true);
        throw new Error('Please configure your Colossyan API key first');
      }

      // Validate that we have scenes
      if (project.scenes.length === 0) {
        throw new Error('Please add at least one layer/scene to your video');
      }

      console.log('Total scenes:', project.scenes.length);
      console.log('Project structure:', JSON.stringify(project, null, 2));

      const apiPayload = {
        videoCreative: {
          scenes: project.scenes.map(scene => {
            console.log('Processing scene:', scene.name);
            console.log('Scene tracks:', scene.tracks.length);
            console.log('Scene script:', scene.script);

            const sortedTracks = [...scene.tracks].sort((a, b) => {
              if (a.type === 'shape' && b.type !== 'shape') return -1;
              if (a.type !== 'shape' && b.type === 'shape') return 1;
              return 0;
            });

            return {
              name: scene.name,
              tracks: sortedTracks.map(track => {
                const baseTrack = {
                  position: track.position,
                  size: track.size,
                  rotation: track.rotation,
                  type: track.type,
                  referenceId: track.referenceId,
                };

                if (track.type === 'actor') {
                  return {
                    ...baseTrack,
                    trackId: track.id,
                    actor: track.data.actor || 'riley2',
                    quality: 'studio',
                    view: 'front',
                    variant: 'shoulder',
                    removeBackground: track.data.removeBackground !== false,
                    inferenceModel: 'neo',
                    crop: { top: 0, bottom: 0, left: 0, right: 0 },
                    hasSubtitles: track.data.hasSubtitles || false,
                    animationTimingMode: 'words'
                  };
                } else if (track.type === 'shape') {
                  return {
                    ...baseTrack,
                    shapeName: track.data.shapeName || 'Background',
                    bgColor: track.data.bgColor || '#ffffff'
                  };
                } else if (track.type === 'image') {
                  return {
                    ...baseTrack,
                    imageUrl: track.data.imageUrl || ''
                  };
                } else if (track.type === 'rich_text') {
                  return {
                    ...baseTrack,
                    content: track.data.content || '<p>Enter text here...</p>'
                  };
                } else if (track.type === 'video') {
                  return {
                    ...baseTrack,
                    videoUrl: track.data.videoUrl || '',
                    loop: track.data.loop !== false,
                    muted: track.data.muted || false
                  };
                }

                return baseTrack;
              }),
              intrinsicDurationTrackReference: scene.tracks.find(t => t.type === 'actor')?.referenceId,
              script: scene.script.length > 0 ? scene.script : [{
                blockId: `block-${Date.now()}`,
                actorTrackId: scene.tracks.find(t => t.type === 'actor')?.id || '',
                children: [{ text: 'Create dynamic, powerful and informative videos with an avatar as your host.' }],
                voiceSettings: { speed: 1, pitch: 1, pause: 0 },
                speakerId: scene.tracks.find(t => t.type === 'actor')?.data?.voice || voices[0]?.voice_id || 'English_intellect_female_1',
                type: 'paragraph',
                languageCode: 'en'
              }]
            };
          }),
          settings: {
            name: project.name,
            generationResolution: project.resolution,
            videogenBackend: 'forge',
            videoSize: {
              width: project.width,
              height: project.height
            }
          }
        }
      };

      console.log('API Payload:', JSON.stringify(apiPayload, null, 2));

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { data: profile } = await supabase
        .from('user_profiles')
        .select('tenant_id')
        .eq('id', user.id)
        .maybeSingle();

      if (!profile?.tenant_id) {
        throw new Error('User profile not found');
      }

      console.log('Calling edge function...');
      const response = await supabase.functions.invoke('create-colossyan-video', {
        body: {
          videoPayload: apiPayload,
          tenantId: profile.tenant_id
        }
      });

      console.log('Edge function response:', response);

      if (response.error) {
        console.error('Edge function error:', response.error);
        throw response.error;
      }

      if (!response.data?.success) {
        throw new Error(response.data?.error || 'Unknown error occurred');
      }

      alert('Video generation started! Check the Videos page for status.');
      navigate('/savatar/videos');

    } catch (error: any) {
      console.error('Error generating video:', error);
      alert('Failed to generate video: ' + error.message);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="h-screen flex flex-col bg-slate-50">
      <div className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Video className="w-6 h-6 text-blue-600" />
          <input
            type="text"
            value={project.name}
            onChange={(e) => updateProject({ name: e.target.value })}
            className="text-xl font-semibold bg-transparent border-none outline-none focus:ring-2 focus:ring-blue-500 rounded px-2"
          />
        </div>

        <div className="flex items-center gap-3">
          {!hasApiKey && (
            <button
              onClick={() => setShowApiKeyInput(!showApiKeyInput)}
              className="px-4 py-2 bg-amber-100 text-amber-700 hover:bg-amber-200 rounded-lg transition-colors flex items-center gap-2 font-medium"
            >
              <Key className="w-4 h-4" />
              Add API Key
            </button>
          )}
          <button
            onClick={() => setShowTemplateModal(true)}
            className="px-4 py-2 bg-slate-100 text-slate-700 hover:bg-slate-200 rounded-lg transition-colors flex items-center gap-2 font-medium"
          >
            <Layers className="w-4 h-4" />
            Templates
          </button>
          {hasApiKey && (
            <button
              onClick={() => setShowAIGenerator(true)}
              className="px-4 py-2 bg-gradient-to-r from-purple-500 to-pink-500 text-white rounded-lg hover:from-purple-600 hover:to-pink-600 transition-all flex items-center gap-2 font-medium shadow-lg"
            >
              <Sparkles className="w-4 h-4" />
              AI Generator
            </button>
          )}
          <button
            onClick={() => setActivePanel('project')}
            className={`p-2 rounded-lg transition-colors ${
              activePanel === 'project' ? 'bg-blue-50 text-blue-600' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Settings className="w-5 h-5" />
          </button>
          <button className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg transition-colors flex items-center gap-2">
            <Save className="w-4 h-4" />
            Save
          </button>
          <button
            onClick={generateVideo}
            disabled={isGenerating || project.scenes.length === 0}
            className="px-6 py-2 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg hover:from-blue-700 hover:to-purple-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 shadow-lg"
          >
            {isGenerating ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
                Generating...
              </>
            ) : (
              <>
                <Play className="w-4 h-4" />
                Generate Video
              </>
            )}
          </button>
        </div>
      </div>

      {showApiKeyInput && (
        <div className="bg-amber-50 border-b border-amber-200 px-6 py-4">
          <div className="max-w-4xl mx-auto">
            <div className="flex items-start gap-4">
              <Key className="w-6 h-6 text-amber-600 flex-shrink-0 mt-1" />
              <div className="flex-1">
                <h3 className="text-lg font-bold text-amber-900 mb-2">
                  Colossyan API Key Required
                </h3>
                <p className="text-sm text-amber-800 mb-4">
                  You need to add your Colossyan API key to create videos. Get your API key from{' '}
                  <a
                    href="https://app.colossyan.com/account/api"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold underline hover:text-amber-900"
                  >
                    Colossyan Dashboard
                  </a>
                </p>
                <div className="flex gap-3">
                  <input
                    type="password"
                    value={colossyanApiKey}
                    onChange={(e) => setColossyanApiKey(e.target.value)}
                    placeholder="Paste your Colossyan API Key here"
                    className="flex-1 max-w-md px-4 py-2.5 rounded-lg border-2 border-amber-300 focus:ring-2 focus:ring-amber-500 focus:border-amber-500 transition-all"
                  />
                  <button
                    onClick={handleSaveApiKey}
                    disabled={savingApiKey || !colossyanApiKey.trim()}
                    className="px-6 py-2.5 bg-amber-600 text-white rounded-lg font-semibold hover:bg-amber-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 transition-all"
                  >
                    {savingApiKey ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      <>
                        <Save className="w-4 h-4" />
                        Save API Key
                      </>
                    )}
                  </button>
                  <button
                    onClick={() => setShowApiKeyInput(false)}
                    className="px-4 py-2.5 bg-white border-2 border-amber-300 text-amber-700 rounded-lg font-semibold hover:bg-amber-50 transition-all"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="flex-1 flex overflow-hidden">
        <div className="w-96 bg-white border-r border-slate-200 overflow-y-auto flex flex-col">
          {/* Scene Selector */}
          {project.scenes.length > 1 && (
            <div className="p-4 border-b border-slate-200 bg-slate-50">
              <h3 className="text-sm font-semibold text-slate-700 mb-2">Scenes ({project.scenes.length})</h3>
              <div className="flex gap-2 overflow-x-auto pb-2">
                {project.scenes.map((scene, index) => (
                  <button
                    key={scene.id}
                    onClick={() => setSelectedSceneIndex(index)}
                    className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
                      selectedSceneIndex === index
                        ? 'bg-blue-600 text-white shadow-lg'
                        : 'bg-white border border-slate-300 text-slate-700 hover:border-blue-400 hover:bg-blue-50'
                    }`}
                  >
                    {scene.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Script Editor - Clean Main Input */}
          {currentScene && (
            <div className="p-6 border-b border-slate-200 flex-1 flex flex-col">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                  <MessageSquare className="w-5 h-5 text-blue-600" />
                  Video Script
                </h3>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setShowScriptGenerator(true)}
                    className="px-4 py-2 bg-gradient-to-r from-purple-500 to-pink-500 text-white rounded-lg hover:from-purple-600 hover:to-pink-600 transition-all flex items-center gap-2 font-medium shadow-sm"
                  >
                    <Sparkles className="w-4 h-4" />
                    AI Generate
                  </button>
                  <button
                    onClick={() => {
                      const actorTrack = currentScene.tracks.find(t => t.type === 'actor');
                      if (!actorTrack) {
                        addTrack('actor');
                      }
                    }}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2 font-medium shadow-sm"
                  >
                    <User className="w-4 h-4" />
                    {currentScene.tracks.find(t => t.type === 'actor') ? 'Avatar Added' : 'Add Avatar'}
                  </button>
                </div>
              </div>

              <div className="flex-1 flex flex-col overflow-hidden bg-white rounded-xl border-2 border-slate-200 shadow-sm">
                <textarea
                  value={currentScene.script[0]?.children?.[0]?.text || ''}
                  onChange={(e) => {
                    const actorTrack = currentScene.tracks.find(t => t.type === 'actor');
                    const voiceId = actorTrack?.data?.voice || currentScene.script[0]?.speakerId || (voices.length > 0 ? voices[0].voice_id : 'English_intellect_female_1');
                    const voiceSettings = currentScene.script[0]?.voiceSettings || { speed: 1, pitch: 1, pause: 0 };
                    const languageCode = currentScene.script[0]?.languageCode || 'en';
                    updateScript(e.target.value, voiceSettings, voiceId, languageCode);
                  }}
                  placeholder="Write your video script here... Select an avatar from the right panel to configure voice settings."
                  className="flex-1 w-full p-6 resize-none focus:outline-none font-sans text-base leading-relaxed overflow-y-auto"
                  style={{ minHeight: '500px' }}
                />
                <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-sm">
                  <span className="text-slate-600 flex items-center gap-2">
                    <Type className="w-4 h-4" />
                    {currentScene.script[0]?.children?.[0]?.text?.length || 0} characters
                  </span>
                  <span className="flex items-center gap-2 text-slate-600">
                    <AlertCircle className="w-4 h-4" />
                    Estimated: ~{Math.ceil((currentScene.script[0]?.children?.[0]?.text?.length || 0) / 150)} min
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Add New Scene Section */}
          <div className="border-t border-slate-200">
            <div className="p-4">
              <h3 className="font-semibold text-slate-900 mb-3 flex items-center gap-2">
                <Plus className="w-4 h-4" />
                Yeni Sahne Ekle
              </h3>
              <button
                onClick={() => addTrack('actor')}
                className="w-full p-4 border-2 border-dashed border-blue-300 rounded-lg hover:border-blue-500 hover:bg-blue-50 transition-colors flex items-center justify-center gap-3 bg-blue-50/50"
              >
                <User className="w-6 h-6 text-blue-600" />
                <span className="text-base font-medium text-blue-700">Avatar Sahnesi Oluştur</span>
              </button>
            </div>
          </div>

          {/* Add Elements to Current Scene */}
          {project.scenes.length > 0 && (
            <div className="border-t border-slate-200">
              <button
                onClick={() => toggleSection('text')}
                className="w-full p-4 flex items-center justify-between hover:bg-slate-50 transition-colors"
              >
                <h3 className="font-semibold text-slate-900 flex items-center gap-2">
                  <Layers className="w-4 h-4" />
                  Sahneye Element Ekle
                </h3>
                {expandedSections.text ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>

              {expandedSections.text && (
                <div className="p-4 pt-0">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => addTrack('rich_text')}
                      className="p-3 border-2 border-dashed border-slate-300 rounded-lg hover:border-purple-500 hover:bg-purple-50 transition-colors flex flex-col items-center gap-2"
                    >
                      <Type className="w-5 h-5 text-slate-600" />
                      <span className="text-sm text-slate-700">Text</span>
                    </button>
                    <button
                      onClick={() => addTrack('image')}
                      className="p-3 border-2 border-dashed border-slate-300 rounded-lg hover:border-purple-500 hover:bg-purple-50 transition-colors flex flex-col items-center gap-2"
                    >
                      <ImageIcon className="w-5 h-5 text-slate-600" />
                      <span className="text-sm text-slate-700">Image</span>
                    </button>
                    <button
                      onClick={() => addTrack('shape')}
                      className="p-3 border-2 border-dashed border-slate-300 rounded-lg hover:border-purple-500 hover:bg-purple-50 transition-colors flex flex-col items-center gap-2"
                    >
                      <Square className="w-5 h-5 text-slate-600" />
                      <span className="text-sm text-slate-700">Background</span>
                    </button>
                    <label
                      className={`p-3 border-2 border-dashed border-slate-300 rounded-lg hover:border-purple-500 hover:bg-purple-50 transition-colors flex flex-col items-center gap-2 cursor-pointer ${uploadingVideo ? 'opacity-50 cursor-not-allowed' : ''}`}
                    >
                      <input
                        type="file"
                        accept="video/*"
                        onChange={handleVideoUpload}
                        disabled={uploadingVideo}
                        className="hidden"
                      />
                      {uploadingVideo ? (
                        <Loader2 className="w-5 h-5 text-slate-600 animate-spin" />
                      ) : (
                        <Video className="w-5 h-5 text-slate-600" />
                      )}
                      <span className="text-sm text-slate-700">
                        {uploadingVideo ? 'Yükleniyor...' : 'Video'}
                      </span>
                    </label>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Scenes/Layers Section */}
          {project.scenes.length > 0 && (
            <div className="p-4 border-t border-slate-200">
              <h3 className="font-semibold text-slate-900 mb-3 flex items-center gap-2">
                <Layers className="w-4 h-4" />
                Sahneler ({project.scenes.length})
              </h3>
              <div className="space-y-3">
                {project.scenes.map((scene, index) => (
                  <div
                    key={scene.id}
                    className={`rounded-lg border transition-colors ${
                      selectedSceneIndex === index
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-slate-200'
                    }`}
                  >
                    <div
                      onClick={() => {
                        setSelectedSceneIndex(index);
                        setSelectedTrackId(scene.tracks[0]?.id);
                        setActivePanel('track');
                      }}
                      className="p-3 cursor-pointer hover:bg-slate-50"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <User className="w-4 h-4 text-blue-600" />
                          <div>
                            <span className="text-sm font-medium block">{scene.name}</span>
                            <span className="text-xs text-slate-500">
                              {scene.tracks.length} element
                            </span>
                          </div>
                        </div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteScene(scene.id);
                          }}
                          className="p-1 hover:bg-red-100 rounded text-red-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {scene.tracks.length > 1 && (
                      <div className="px-3 pb-3 space-y-1">
                        {scene.tracks.slice(1).map((track) => (
                          <div
                            key={track.id}
                            onClick={() => {
                              setSelectedSceneIndex(index);
                              setSelectedTrackId(track.id);
                              setActivePanel('track');
                            }}
                            className={`p-2 rounded cursor-pointer transition-colors flex items-center justify-between ${
                              selectedTrackId === track.id
                                ? 'bg-purple-100 border border-purple-300'
                                : 'bg-white hover:bg-slate-50 border border-slate-200'
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              {track.type === 'rich_text' && <Type className="w-3.5 h-3.5 text-slate-500" />}
                              {track.type === 'image' && <ImageIcon className="w-3.5 h-3.5 text-slate-500" />}
                              {track.type === 'shape' && <Square className="w-3.5 h-3.5 text-slate-500" />}
                              {track.type === 'video' && <Video className="w-3.5 h-3.5 text-slate-500" />}
                              <span className="text-xs text-slate-600">
                                {track.type === 'rich_text' && 'Text'}
                                {track.type === 'image' && 'Image'}
                                {track.type === 'shape' && 'Background'}
                                {track.type === 'video' && 'Video'}
                              </span>
                            </div>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                deleteElementFromScene(scene.id, track.id);
                              }}
                              className="p-0.5 hover:bg-red-100 rounded text-red-500"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex-1 bg-slate-100 p-8 overflow-auto">
          <div className="max-w-5xl mx-auto">
            <div
              className="bg-white rounded-lg shadow-lg overflow-hidden"
              style={{ aspectRatio: `${project.width}/${project.height}` }}
            >
              <div className="relative w-full h-full bg-slate-900 flex items-center justify-center">
                {!currentScene || currentScene.tracks.length === 0 ? (
                  <div className="text-center text-slate-400">
                    <Video className="w-16 h-16 mx-auto mb-4 opacity-50" />
                    <p className="text-lg">Add elements to start creating your video</p>
                  </div>
                ) : (
                  <div className="relative w-full h-full">
                    {currentScene.tracks.some(t => t.type === 'video') ? (
                      currentScene.tracks.map((track) => {
                        if (track.type === 'video' && track.data.videoUrl) {
                          return (
                            <div key={track.id} className="absolute inset-0 flex items-center justify-center">
                              <video
                                src={track.data.videoUrl}
                                controls
                                loop={track.data.loop}
                                muted={track.data.muted}
                                className="max-w-full max-h-full"
                                style={{
                                  width: track.size.width,
                                  height: track.size.height,
                                }}
                              >
                                Your browser does not support the video tag.
                              </video>
                            </div>
                          );
                        }
                        return null;
                      })
                    ) : (
                      <div className="text-slate-400 text-center absolute inset-0 flex flex-col items-center justify-center">
                        <Eye className="w-12 h-12 mx-auto mb-2 opacity-50" />
                        <p>Preview will be available after generation</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="w-96 bg-white border-l border-slate-200 overflow-y-auto">
          {activePanel === 'project' && (
            <div className="p-6">
              <h3 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
                <Settings className="w-5 h-5" />
                Project Settings
              </h3>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Resolution
                  </label>
                  <select
                    value={project.resolution}
                    onChange={(e) => {
                      const resolution = e.target.value as any;
                      const dimensions = {
                        '720p': { width: 1280, height: 720 },
                        '1080p': { width: 1920, height: 1080 },
                        '4k': { width: 3840, height: 2160 }
                      };
                      updateProject({
                        resolution,
                        ...dimensions[resolution]
                      });
                    }}
                    className="w-full p-2 border border-slate-300 rounded-lg"
                  >
                    <option value="720p">720p (1280x720)</option>
                    <option value="1080p">1080p (1920x1080)</option>
                    <option value="4k">4K (3840x2160)</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      Width
                    </label>
                    <input
                      type="number"
                      value={project.width}
                      onChange={(e) => updateProject({ width: parseInt(e.target.value) })}
                      className="w-full p-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      Height
                    </label>
                    <input
                      type="number"
                      value={project.height}
                      onChange={(e) => updateProject({ height: parseInt(e.target.value) })}
                      className="w-full p-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {activePanel === 'track' && selectedTrack && (
            <div className="p-6">
              <h3 className="text-lg font-semibold text-slate-900 mb-4 capitalize">
                {selectedTrack.type} Settings
              </h3>

              {selectedTrack.type === 'actor' && (
                <div className="space-y-6">
                  {/* Avatar Selection */}
                  <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl p-4 border-2 border-blue-200">
                    <h4 className="font-semibold text-slate-900 mb-3 flex items-center gap-2">
                      <User className="w-4 h-4 text-blue-600" />
                      Avatar Character
                    </h4>
                    {loadingAssets ? (
                      <div className="text-center py-4">
                        <Loader2 className="w-6 h-6 animate-spin mx-auto text-blue-600" />
                        <p className="text-sm text-slate-600 mt-2">Loading avatars...</p>
                      </div>
                    ) : avatars.length === 0 ? (
                      <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                        <p className="text-sm text-amber-800">
                          No avatars found. Please check your API key.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <select
                          value={selectedTrack.data.actor}
                          onChange={(e) => updateTrack(selectedTrack.id, { data: { ...selectedTrack.data, actor: e.target.value } })}
                          className="w-full p-3 border border-slate-300 rounded-lg font-medium"
                        >
                          {avatars.map(avatar => (
                            <option key={avatar.avatar_id} value={avatar.avatar_id}>
                              {avatar.avatar_name} {avatar.gender ? `(${avatar.gender})` : ''}
                            </option>
                          ))}
                        </select>
                        {selectedTrack.data.actor && (
                          <div className="text-xs text-slate-600 bg-white rounded-lg p-3 border border-slate-200">
                            {(() => {
                              const selectedAvatar = avatars.find(a => a.avatar_id === selectedTrack.data.actor);
                              if (!selectedAvatar) return null;
                              return (
                                <div className="space-y-1">
                                  {selectedAvatar.type && <div><span className="font-medium">Type:</span> {selectedAvatar.type}</div>}
                                  {selectedAvatar.age && <div><span className="font-medium">Age:</span> {selectedAvatar.age}</div>}
                                  {selectedAvatar.ethnicity && <div><span className="font-medium">Ethnicity:</span> {selectedAvatar.ethnicity}</div>}
                                </div>
                              );
                            })()}
                          </div>
                        )}
                        <div className="flex items-center gap-2 pt-2">
                          <input
                            type="checkbox"
                            checked={selectedTrack.data.removeBackground}
                            onChange={(e) => updateTrack(selectedTrack.id, { data: { ...selectedTrack.data, removeBackground: e.target.checked } })}
                            className="rounded"
                          />
                          <label className="text-sm text-slate-700 font-medium">Remove Background</label>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Voice Settings */}
                  <div className="bg-gradient-to-br from-purple-50 to-pink-50 rounded-xl p-4 border-2 border-purple-200">
                    <h4 className="font-semibold text-slate-900 mb-3 flex items-center gap-2">
                      <MessageSquare className="w-4 h-4 text-purple-600" />
                      Voice & Language Settings
                    </h4>

                    {loadingAssets ? (
                      <div className="text-center py-4">
                        <Loader2 className="w-6 h-6 animate-spin mx-auto text-purple-600" />
                        <p className="text-sm text-slate-600 mt-2">Loading voices...</p>
                      </div>
                    ) : voices.length === 0 ? (
                      <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                        <p className="text-sm text-amber-800">
                          No voices found. Please check your API key.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {/* Language Selection */}
                        <div>
                          <label className="block text-sm font-medium text-slate-700 mb-2 flex items-center gap-2">
                            <Globe className="w-4 h-4" />
                            Language
                          </label>
                          <select
                            value={currentScene.script[0]?.languageCode || 'en'}
                            onChange={(e) => {
                              updateScript(
                                currentScene.script[0]?.children?.[0]?.text || '',
                                currentScene.script[0]?.voiceSettings || { speed: 1, pitch: 1, pause: 0 },
                                selectedTrack.data.voice || (voices.length > 0 ? voices[0].voice_id : 'English_intellect_female_1'),
                                e.target.value
                              );
                            }}
                            className="w-full p-3 border border-slate-300 rounded-lg font-medium"
                          >
                            {LANGUAGES.map(lang => (
                              <option key={lang.code} value={lang.code}>{lang.name}</option>
                            ))}
                          </select>
                        </div>

                        {/* Voice Selection */}
                        <div>
                          <label className="block text-sm font-medium text-slate-700 mb-2 flex items-center gap-2">
                            <MessageSquare className="w-4 h-4" />
                            Voice
                          </label>
                          <select
                            value={selectedTrack.data.voice}
                            onChange={(e) => {
                              updateTrack(selectedTrack.id, { data: { ...selectedTrack.data, voice: e.target.value } });
                              updateScript(
                                currentScene.script[0]?.children?.[0]?.text || '',
                                currentScene.script[0]?.voiceSettings || { speed: 1, pitch: 1, pause: 0 },
                                e.target.value,
                                currentScene.script[0]?.languageCode || 'en'
                              );
                            }}
                            className="w-full p-3 border border-slate-300 rounded-lg font-medium"
                          >
                            {voices.map(voice => (
                              <option key={voice.voice_id} value={voice.voice_id}>
                                {voice.display_name} ({voice.language}) {voice.gender ? `- ${voice.gender}` : ''}
                              </option>
                            ))}
                          </select>
                          {selectedTrack.data.voice && (
                            <div className="mt-3 text-xs text-slate-600 bg-white rounded-lg p-3 border border-slate-200">
                              {(() => {
                                const selectedVoice = voices.find(v => v.voice_id === selectedTrack.data.voice);
                                if (!selectedVoice) return null;
                                return (
                                  <div className="space-y-2">
                                    {selectedVoice.style && <div><span className="font-medium">Style:</span> {selectedVoice.style}</div>}
                                    {selectedVoice.isClonedVoice && <div className="text-purple-600 font-medium">✨ Cloned Voice</div>}
                                    {selectedVoice.sample && (
                                      <div>
                                        <div className="font-medium mb-1">Preview:</div>
                                        <audio controls className="w-full" src={selectedVoice.sample}>
                                          Your browser does not support audio.
                                        </audio>
                                      </div>
                                    )}
                                  </div>
                                );
                              })()}
                            </div>
                          )}
                        </div>

                        {/* Voice Settings */}
                        <div className="pt-2 border-t border-purple-200">
                          <label className="block text-sm font-medium text-slate-700 mb-3 flex items-center gap-2">
                            <Sliders className="w-4 h-4" />
                            Voice Controls
                          </label>
                          <div className="space-y-4">
                            <div>
                              <div className="flex justify-between text-sm mb-2">
                                <span className="text-slate-600">Speed</span>
                                <span className="font-medium text-slate-900">{currentScene.script[0]?.voiceSettings?.speed || 1}x</span>
                              </div>
                              <input
                                type="range"
                                min="0.5"
                                max="2"
                                step="0.1"
                                value={currentScene.script[0]?.voiceSettings?.speed || 1}
                                onChange={(e) => {
                                  const newSettings = { ...(currentScene.script[0]?.voiceSettings || { speed: 1, pitch: 1, pause: 0 }), speed: parseFloat(e.target.value) };
                                  updateScript(
                                    currentScene.script[0]?.children?.[0]?.text || '',
                                    newSettings,
                                    selectedTrack.data.voice || (voices.length > 0 ? voices[0].voice_id : 'English_intellect_female_1'),
                                    currentScene.script[0]?.languageCode || 'en'
                                  );
                                }}
                                className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-purple-600"
                              />
                            </div>

                            <div>
                              <div className="flex justify-between text-sm mb-2">
                                <span className="text-slate-600">Pitch</span>
                                <span className="font-medium text-slate-900">{currentScene.script[0]?.voiceSettings?.pitch || 1}</span>
                              </div>
                              <input
                                type="range"
                                min="0.5"
                                max="2"
                                step="0.1"
                                value={currentScene.script[0]?.voiceSettings?.pitch || 1}
                                onChange={(e) => {
                                  const newSettings = { ...(currentScene.script[0]?.voiceSettings || { speed: 1, pitch: 1, pause: 0 }), pitch: parseFloat(e.target.value) };
                                  updateScript(
                                    currentScene.script[0]?.children?.[0]?.text || '',
                                    newSettings,
                                    selectedTrack.data.voice || (voices.length > 0 ? voices[0].voice_id : 'English_intellect_female_1'),
                                    currentScene.script[0]?.languageCode || 'en'
                                  );
                                }}
                                className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-purple-600"
                              />
                            </div>

                            <div>
                              <div className="flex justify-between text-sm mb-2">
                                <span className="text-slate-600">Pause After</span>
                                <span className="font-medium text-slate-900">{currentScene.script[0]?.voiceSettings?.pause || 0}s</span>
                              </div>
                              <input
                                type="range"
                                min="0"
                                max="5"
                                step="0.5"
                                value={currentScene.script[0]?.voiceSettings?.pause || 0}
                                onChange={(e) => {
                                  const newSettings = { ...(currentScene.script[0]?.voiceSettings || { speed: 1, pitch: 1, pause: 0 }), pause: parseFloat(e.target.value) };
                                  updateScript(
                                    currentScene.script[0]?.children?.[0]?.text || '',
                                    newSettings,
                                    selectedTrack.data.voice || (voices.length > 0 ? voices[0].voice_id : 'English_intellect_female_1'),
                                    currentScene.script[0]?.languageCode || 'en'
                                  );
                                }}
                                className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-purple-600"
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Position & Size */}
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-3">Position & Size</label>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs text-slate-600 mb-1">X</label>
                        <input
                          type="number"
                          value={selectedTrack.position.x}
                          onChange={(e) => updateTrack(selectedTrack.id, { position: { ...selectedTrack.position, x: parseInt(e.target.value) || 0 } })}
                          className="w-full p-2 border border-slate-300 rounded-lg text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-600 mb-1">Y</label>
                        <input
                          type="number"
                          value={selectedTrack.position.y}
                          onChange={(e) => updateTrack(selectedTrack.id, { position: { ...selectedTrack.position, y: parseInt(e.target.value) || 0 } })}
                          className="w-full p-2 border border-slate-300 rounded-lg text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-600 mb-1">Width</label>
                        <input
                          type="number"
                          value={selectedTrack.size.width}
                          onChange={(e) => updateTrack(selectedTrack.id, { size: { ...selectedTrack.size, width: parseInt(e.target.value) || 0 } })}
                          className="w-full p-2 border border-slate-300 rounded-lg text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-600 mb-1">Height</label>
                        <input
                          type="number"
                          value={selectedTrack.size.height}
                          onChange={(e) => updateTrack(selectedTrack.id, { size: { ...selectedTrack.size, height: parseInt(e.target.value) || 0 } })}
                          className="w-full p-2 border border-slate-300 rounded-lg text-sm"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {selectedTrack.type === 'rich_text' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">Text Content</label>
                    <textarea
                      value={selectedTrack.data.content.replace(/<[^>]*>/g, '')}
                      onChange={(e) => updateTrack(selectedTrack.id, {
                        data: { ...selectedTrack.data, content: `<p class="editor-paragraph" dir="ltr" style="text-align: left;"><span style="color: rgb(13, 13, 13); font-family: Inter; font-size: 110px; white-space: pre-wrap;">${e.target.value}</span></p>` }
                      })}
                      rows={4}
                      className="w-full p-3 border border-slate-300 rounded-lg"
                      placeholder="Enter your text..."
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">Position & Size</label>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        placeholder="X"
                        value={selectedTrack.position.x}
                        onChange={(e) => updateTrack(selectedTrack.id, { position: { ...selectedTrack.position, x: parseInt(e.target.value) || 0 } })}
                        className="p-2 border border-slate-300 rounded-lg text-sm"
                      />
                      <input
                        type="number"
                        placeholder="Y"
                        value={selectedTrack.position.y}
                        onChange={(e) => updateTrack(selectedTrack.id, { position: { ...selectedTrack.position, y: parseInt(e.target.value) || 0 } })}
                        className="p-2 border border-slate-300 rounded-lg text-sm"
                      />
                      <input
                        type="number"
                        placeholder="Width"
                        value={selectedTrack.size.width}
                        onChange={(e) => updateTrack(selectedTrack.id, { size: { ...selectedTrack.size, width: parseInt(e.target.value) || 0 } })}
                        className="p-2 border border-slate-300 rounded-lg text-sm"
                      />
                      <input
                        type="number"
                        placeholder="Height"
                        value={selectedTrack.size.height}
                        onChange={(e) => updateTrack(selectedTrack.id, { size: { ...selectedTrack.size, height: parseInt(e.target.value) || 0 } })}
                        className="p-2 border border-slate-300 rounded-lg text-sm"
                      />
                    </div>
                  </div>
                </div>
              )}

              {selectedTrack.type === 'image' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">Image URL</label>
                    <input
                      type="text"
                      value={selectedTrack.data.imageUrl}
                      onChange={(e) => updateTrack(selectedTrack.id, { data: { ...selectedTrack.data, imageUrl: e.target.value } })}
                      placeholder="https://example.com/image.png"
                      className="w-full p-2 border border-slate-300 rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">Position & Size</label>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        placeholder="X"
                        value={selectedTrack.position.x}
                        onChange={(e) => updateTrack(selectedTrack.id, { position: { ...selectedTrack.position, x: parseInt(e.target.value) || 0 } })}
                        className="p-2 border border-slate-300 rounded-lg text-sm"
                      />
                      <input
                        type="number"
                        placeholder="Y"
                        value={selectedTrack.position.y}
                        onChange={(e) => updateTrack(selectedTrack.id, { position: { ...selectedTrack.position, y: parseInt(e.target.value) || 0 } })}
                        className="p-2 border border-slate-300 rounded-lg text-sm"
                      />
                      <input
                        type="number"
                        placeholder="Width"
                        value={selectedTrack.size.width}
                        onChange={(e) => updateTrack(selectedTrack.id, { size: { ...selectedTrack.size, width: parseInt(e.target.value) || 0 } })}
                        className="p-2 border border-slate-300 rounded-lg text-sm"
                      />
                      <input
                        type="number"
                        placeholder="Height"
                        value={selectedTrack.size.height}
                        onChange={(e) => updateTrack(selectedTrack.id, { size: { ...selectedTrack.size, height: parseInt(e.target.value) || 0 } })}
                        className="p-2 border border-slate-300 rounded-lg text-sm"
                      />
                    </div>
                  </div>
                </div>
              )}

              {selectedTrack.type === 'video' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">Video URL</label>
                    <input
                      type="text"
                      value={selectedTrack.data.videoUrl}
                      onChange={(e) => updateTrack(selectedTrack.id, { data: { ...selectedTrack.data, videoUrl: e.target.value } })}
                      placeholder="https://example.com/video.mp4"
                      className="w-full p-2 border border-slate-300 rounded-lg"
                      disabled
                    />
                    <p className="text-xs text-slate-500 mt-1">Video yüklenmiş</p>
                  </div>

                  <div className="space-y-3">
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={selectedTrack.data.loop}
                        onChange={(e) => updateTrack(selectedTrack.id, { data: { ...selectedTrack.data, loop: e.target.checked } })}
                        className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      <span className="text-sm text-slate-700">Döngüde Oynat</span>
                    </label>

                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={selectedTrack.data.muted}
                        onChange={(e) => updateTrack(selectedTrack.id, { data: { ...selectedTrack.data, muted: e.target.checked } })}
                        className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      <span className="text-sm text-slate-700">Sessiz</span>
                    </label>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">Position & Size</label>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        placeholder="X"
                        value={selectedTrack.position.x}
                        onChange={(e) => updateTrack(selectedTrack.id, { position: { ...selectedTrack.position, x: parseInt(e.target.value) || 0 } })}
                        className="p-2 border border-slate-300 rounded-lg text-sm"
                      />
                      <input
                        type="number"
                        placeholder="Y"
                        value={selectedTrack.position.y}
                        onChange={(e) => updateTrack(selectedTrack.id, { position: { ...selectedTrack.position, y: parseInt(e.target.value) || 0 } })}
                        className="p-2 border border-slate-300 rounded-lg text-sm"
                      />
                      <input
                        type="number"
                        placeholder="Width"
                        value={selectedTrack.size.width}
                        onChange={(e) => updateTrack(selectedTrack.id, { size: { ...selectedTrack.size, width: parseInt(e.target.value) || 0 } })}
                        className="p-2 border border-slate-300 rounded-lg text-sm"
                      />
                      <input
                        type="number"
                        placeholder="Height"
                        value={selectedTrack.size.height}
                        onChange={(e) => updateTrack(selectedTrack.id, { size: { ...selectedTrack.size, height: parseInt(e.target.value) || 0 } })}
                        className="p-2 border border-slate-300 rounded-lg text-sm"
                      />
                    </div>
                  </div>
                </div>
              )}

              {selectedTrack.type === 'shape' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">Background Color</label>
                    <input
                      type="color"
                      value={selectedTrack.data.bgColor}
                      onChange={(e) => updateTrack(selectedTrack.id, { data: { ...selectedTrack.data, bgColor: e.target.value } })}
                      className="w-full h-12 border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {activePanel === 'scene' && (
            <div className="p-6">
              <h3 className="text-lg font-semibold text-slate-900 mb-4">Scene Settings</h3>
              <p className="text-sm text-slate-600">Scene configuration options will appear here.</p>
            </div>
          )}
        </div>
      </div>

      {showScriptGenerator && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-3xl w-full h-[80vh] flex flex-col">
            <div className="p-6 border-b border-slate-200 bg-gradient-to-r from-purple-500 to-pink-500 flex items-center justify-between">
              <h2 className="text-xl font-bold text-white flex items-center gap-2">
                <Sparkles className="w-5 h-5" />
                AI Script Generator
              </h2>
              <div className="flex items-center gap-2">
                {chatHistory.length > 0 && (
                  <button
                    onClick={clearChatHistory}
                    className="px-3 py-1.5 bg-white/20 hover:bg-white/30 text-white rounded-lg text-sm font-medium transition-all"
                  >
                    Yeni Sohbet
                  </button>
                )}
                <button
                  onClick={() => {
                    setShowScriptGenerator(false);
                    clearChatHistory();
                  }}
                  className="p-2 hover:bg-white/30 rounded-lg transition-all text-white"
                  title="Kapat"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-slate-50">
              {chatHistory.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center">
                  <div className="w-20 h-20 bg-gradient-to-br from-purple-500 to-pink-500 rounded-2xl flex items-center justify-center mb-4">
                    <Sparkles className="w-10 h-10 text-white" />
                  </div>
                  <h3 className="text-xl font-bold text-slate-900 mb-2">
                    AI Script Generator
                  </h3>
                  <p className="text-slate-600 max-w-md mb-6">
                    Video scriptinizi oluşturmak için konunuzu veya fikirlerinizi yazın. AI size profesyonel bir script hazırlayacak.
                  </p>
                  <div className="bg-white rounded-lg p-4 max-w-md">
                    <p className="text-sm font-semibold text-slate-700 mb-2">Örnek Promptlar:</p>
                    <ul className="text-sm text-slate-600 space-y-1 text-left list-disc list-inside">
                      <li>Yeni ürünümüzü tanıtan 30 saniyelik bir script yaz</li>
                      <li>Şirket kültürümüzü anlatan samimi bir metin oluştur</li>
                      <li>E-ticaret platformumuz için satış odaklı bir sunum hazırla</li>
                    </ul>
                  </div>
                </div>
              ) : (
                chatHistory.map((message, index) => (
                  <div
                    key={index}
                    className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[75%] rounded-xl p-4 ${
                        message.role === 'user'
                          ? 'bg-gradient-to-r from-purple-500 to-pink-500 text-white'
                          : 'bg-white text-slate-900 border border-slate-200 shadow-sm'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        {message.role === 'assistant' && (
                          <div className="w-8 h-8 bg-gradient-to-br from-purple-500 to-pink-500 rounded-full flex items-center justify-center flex-shrink-0">
                            <Sparkles className="w-4 h-4 text-white" />
                          </div>
                        )}
                        <div className="flex-1">
                          <p className="text-sm font-medium mb-1">
                            {message.role === 'user' ? 'Siz' : 'AI Assistant'}
                          </p>
                          <p className="whitespace-pre-wrap leading-relaxed">{message.content}</p>
                          {message.role === 'assistant' && index === chatHistory.length - 1 && (
                            <div className="mt-4 pt-3 border-t border-slate-200 flex gap-2">
                              <button
                                onClick={() => {
                                  setGeneratedScript(message.content);
                                  addGeneratedToScript();
                                }}
                                className="px-4 py-2 bg-gradient-to-r from-purple-500 to-pink-500 text-white rounded-lg text-sm font-medium hover:from-purple-600 hover:to-pink-600 transition-all"
                              >
                                Script'e Ekle
                              </button>
                              <button
                                onClick={() => {
                                  navigator.clipboard.writeText(message.content);
                                  alert('Kopyalandı!');
                                }}
                                className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg text-sm font-medium hover:bg-slate-200 transition-all"
                              >
                                Kopyala
                              </button>
                            </div>
                          )}
                        </div>
                        {message.role === 'user' && (
                          <div className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center flex-shrink-0">
                            <User className="w-4 h-4 text-white" />
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
              {generatingScript && (
                <div className="flex justify-start">
                  <div className="max-w-[75%] rounded-xl p-4 bg-white border border-slate-200 shadow-sm">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-gradient-to-br from-purple-500 to-pink-500 rounded-full flex items-center justify-center">
                        <Loader2 className="w-4 h-4 text-white animate-spin" />
                      </div>
                      <p className="text-slate-600">AI düşünüyor...</p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="p-4 border-t border-slate-200 bg-white">
              <div className="flex gap-3">
                <textarea
                  value={scriptPrompt}
                  onChange={(e) => setScriptPrompt(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      generateScriptWithAI();
                    }
                  }}
                  placeholder="Mesajınızı yazın... (Enter ile gönder, Shift+Enter ile yeni satır)"
                  className="flex-1 p-3 border border-slate-300 rounded-lg resize-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  rows={2}
                />
                <button
                  onClick={generateScriptWithAI}
                  disabled={generatingScript || !scriptPrompt.trim()}
                  className="px-6 bg-gradient-to-r from-purple-500 to-pink-500 text-white rounded-lg font-medium hover:from-purple-600 hover:to-pink-600 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center transition-all"
                >
                  {generatingScript ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <Sparkles className="w-5 h-5" />
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showAIGenerator && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col">
            <div className="p-6 border-b border-slate-200 flex items-center justify-between bg-gradient-to-r from-purple-500 to-pink-500">
              <h2 className="text-2xl font-bold text-white flex items-center gap-2">
                <Sparkles className="w-6 h-6" />
                AI Video İçerik Oluşturucu
              </h2>
              <button
                onClick={() => setShowAIGenerator(false)}
                className="p-2 hover:bg-white/20 rounded-lg transition-colors text-white"
              >
                <Type className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Video Konusu / Prompt
                </label>
                <textarea
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder="Örnek: Satış temsilcisi eğitimi için kapsamlı bir video içeriği oluştur. Temel satış teknikleri, ikna becerileri ve müzakere stratejilerini anlat."
                  className="w-full p-3 border border-slate-300 rounded-lg resize-none h-32 focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                />
                <p className="text-xs text-slate-500 mt-1">
                  AI, girdiğiniz konuya göre otomatik olarak sahneler, metinler ve tasarımlar oluşturacak
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    <Globe className="w-4 h-4 inline mr-1" />
                    Dil
                  </label>
                  <select
                    value={aiLanguage}
                    onChange={(e) => setAiLanguage(e.target.value)}
                    className="w-full p-2 border border-slate-300 rounded-lg"
                  >
                    {LANGUAGES.map(lang => (
                      <option key={lang.code} value={lang.code}>
                        {lang.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    <User className="w-4 h-4 inline mr-1" />
                    Avatar (Opsiyonel)
                  </label>
                  <select
                    value={aiAvatarId}
                    onChange={(e) => setAiAvatarId(e.target.value)}
                    className="w-full p-2 border border-slate-300 rounded-lg"
                  >
                    <option value="">Varsayılan (riley2)</option>
                    {avatars.map(avatar => (
                      <option key={avatar.avatar_id} value={avatar.avatar_id}>
                        {avatar.avatar_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  <MessageSquare className="w-4 h-4 inline mr-1" />
                  Ses (Opsiyonel)
                </label>
                <select
                  value={aiVoiceId}
                  onChange={(e) => setAiVoiceId(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg"
                >
                  <option value="">Varsayılan</option>
                  {voices.map(voice => (
                    <option key={voice.voice_id} value={voice.voice_id}>
                      {voice.display_name} ({voice.language})
                    </option>
                  ))}
                </select>
              </div>

              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <div className="flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                  <div className="text-sm text-blue-800">
                    <p className="font-medium mb-1">AI Nasıl Çalışır?</p>
                    <ul className="list-disc list-inside space-y-1 text-xs">
                      <li>Girdiğiniz konuya göre otomatik sahneler oluşturulur</li>
                      <li>Her sahne için uygun metinler ve görseller hazırlanır</li>
                      <li>Profesyonel tasarımlar ve animasyonlar eklenir</li>
                      <li>Oluşturulan içerik projenize otomatik olarak eklenir</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-6 border-t border-slate-200 bg-slate-50 flex gap-3 justify-end">
              <button
                onClick={() => {
                  setShowAIGenerator(false);
                  setAiPrompt('');
                }}
                className="px-6 py-2 bg-white border-2 border-slate-300 text-slate-700 rounded-lg font-semibold hover:bg-slate-50 transition-all"
              >
                İptal
              </button>
              <button
                onClick={generateAIContent}
                disabled={generatingAI || !aiPrompt.trim()}
                className="px-6 py-2 bg-gradient-to-r from-purple-500 to-pink-500 text-white rounded-lg font-semibold hover:from-purple-600 hover:to-pink-600 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 transition-all shadow-lg"
              >
                {generatingAI ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Oluşturuluyor...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    AI ile Oluştur
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {showTemplateModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-5xl w-full max-h-[90vh] overflow-hidden">
            <div className="p-6 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-bold text-slate-800">Presentation Template Seçin</h2>
                <p className="text-slate-600 mt-1">Hazır sunum şablonlarından birini seçerek hızlıca başlayın</p>
              </div>
              <button
                onClick={() => setShowTemplateModal(false)}
                className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 flex gap-4 border-b border-slate-200">
              {(['business', 'education', 'marketing', 'social'] as const).map((category) => (
                <button
                  key={category}
                  onClick={() => setSelectedCategory(category)}
                  className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                    selectedCategory === category
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {category === 'business' && '💼 İş'}
                  {category === 'education' && '📚 Eğitim'}
                  {category === 'marketing' && '🚀 Pazarlama'}
                  {category === 'social' && '📱 Sosyal Medya'}
                </button>
              ))}
            </div>

            <div className="p-6 overflow-y-auto max-h-[calc(90vh-240px)]">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {presentationTemplates
                  .filter(t => t.category === selectedCategory)
                  .map((template) => (
                    <button
                      key={template.id}
                      onClick={() => createProjectFromTemplate(template)}
                      className="group p-6 bg-gradient-to-br from-slate-50 to-slate-100 hover:from-blue-50 hover:to-purple-50 border-2 border-slate-200 hover:border-blue-400 rounded-xl transition-all hover:shadow-lg text-left"
                    >
                      <div className="text-4xl mb-3">{template.thumbnail}</div>
                      <h3 className="text-lg font-bold text-slate-800 mb-2 group-hover:text-blue-600 transition-colors">
                        {template.name}
                      </h3>
                      <p className="text-sm text-slate-600 mb-3">{template.description}</p>
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <Layers className="w-4 h-4" />
                        <span>{template.scenes.length} Sahne</span>
                      </div>
                    </button>
                  ))}
              </div>
            </div>

            <div className="p-6 border-t border-slate-200 bg-slate-50">
              <button
                onClick={() => setShowTemplateModal(false)}
                className="w-full px-4 py-3 border-2 border-slate-300 text-slate-700 hover:border-slate-400 hover:bg-white rounded-lg transition-colors font-medium"
              >
                Template Kullanmadan Devam Et
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
