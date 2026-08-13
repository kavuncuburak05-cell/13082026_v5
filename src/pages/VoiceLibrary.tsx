import { useState, useMemo, useRef, useEffect } from 'react';
import { useLanguage } from '../contexts/LanguageContext';
import { PageHeader } from '../components/PageHeader';
import { Search, Volume2, ChevronDown, User, Users, Globe, Mic, Filter, X, Play, Pause, Square } from 'lucide-react';
import { Voice, providers, allVoices } from './voiceLibraryData';

const genderColors: Record<string, string> = {
  male: 'bg-blue-100 text-blue-700',
  female: 'bg-rose-100 text-rose-700',
  neutral: 'bg-slate-100 text-slate-700',
};

function VoiceCard({
  voice,
  isPlaying,
  onPlay,
  onStop,
}: {
  voice: Voice;
  isPlaying: boolean;
  onPlay: (voice: Voice) => void;
  onStop: () => void;
}) {
  const { language } = useLanguage();
  const providerInfo = providers.find(p => p.key === voice.provider);
  return (
    <div className="group relative bg-white rounded-2xl border border-slate-200/80 hover:border-slate-300 hover:shadow-lg transition-all duration-300 overflow-hidden">
      <div className="absolute top-0 left-0 right-0 h-1">
        <div className={`h-full bg-gradient-to-r ${providerInfo?.color || 'from-slate-400 to-slate-500'} opacity-0 group-hover:opacity-100 transition-opacity duration-300`} />
      </div>

      <div className="p-5">
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${providerInfo?.color || 'from-slate-400 to-slate-500'} flex items-center justify-center shadow-sm`}>
              <Mic className="w-4.5 h-4.5 text-white" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-900 text-sm leading-tight">{voice.name}</h3>
              <p className="text-xs text-slate-400 mt-0.5">{voice.style}</p>
            </div>
          </div>

          <button
            onClick={() => isPlaying ? onStop() : onPlay(voice)}
            className={`w-9 h-9 rounded-full flex items-center justify-center transition-all duration-200 ${
              isPlaying
                ? 'bg-teal-500 text-white shadow-md shadow-teal-500/30 scale-105'
                : 'bg-slate-100 text-slate-500 hover:bg-teal-50 hover:text-teal-600'
            }`}
          >
            {isPlaying ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
          </button>
        </div>

        {isPlaying && (
          <div className="mb-3 flex items-center gap-1.5">
            <div className="flex items-end gap-0.5 h-4">
              {[1, 2, 3, 4, 5].map(i => (
                <div
                  key={i}
                  className="w-1 bg-teal-500 rounded-full animate-pulse"
                  style={{
                    height: `${8 + Math.random() * 8}px`,
                    animationDelay: `${i * 0.1}s`,
                    animationDuration: `${0.4 + Math.random() * 0.4}s`,
                  }}
                />
              ))}
            </div>
            <span className="text-[11px] font-medium text-teal-600">
              {language === 'tr' ? 'Dinleniyor...' : 'Playing...'}
            </span>
          </div>
        )}

        <div className="flex flex-wrap gap-1.5 mb-3">
          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium ${genderColors[voice.gender]}`}>
            {voice.gender === 'neutral' ? <Users className="w-2.5 h-2.5" /> : <User className="w-2.5 h-2.5" />}
            {voice.gender === 'male' ? (language === 'tr' ? 'Erkek' : 'Male') : voice.gender === 'female' ? (language === 'tr' ? 'Kadin' : 'Female') : (language === 'tr' ? 'Notr' : 'Neutral')}
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-700">
            <Globe className="w-2.5 h-2.5" />
            {voice.accent}
          </span>
        </div>

        <div className="flex items-center gap-1 mb-3">
          {voice.languages.slice(0, 3).map(lang => (
            <span key={lang} className="text-[10px] font-medium text-slate-400 bg-slate-50 rounded px-1.5 py-0.5">
              {lang}
            </span>
          ))}
          {voice.languages.length > 3 && (
            <span className="text-[10px] font-medium text-slate-400">
              +{voice.languages.length - 3}
            </span>
          )}
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => isPlaying ? onStop() : onPlay(voice)}
            className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-medium transition-all duration-200 ${
              isPlaying
                ? 'bg-teal-50 text-teal-700 border border-teal-200'
                : 'bg-slate-50 text-slate-600 border border-slate-200 hover:bg-teal-50 hover:text-teal-700 hover:border-teal-200'
            }`}
          >
            {isPlaying ? (
              <>
                <Pause className="w-3.5 h-3.5" />
                {language === 'tr' ? 'Durdur' : 'Stop'}
              </>
            ) : (
              <>
                <Volume2 className="w-3.5 h-3.5" />
                {language === 'tr' ? 'Dinle' : 'Listen'}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

export function VoiceLibrary() {
  const { language } = useLanguage();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProvider, setSelectedProvider] = useState<string>('all');
  const [selectedGender, setSelectedGender] = useState<string>('all');
  const [selectedLanguage, setSelectedLanguage] = useState<string>('all');
  const [showFilters, setShowFilters] = useState(false);
  const [playingVoiceId, setPlayingVoiceId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const handlePlay = (voice: Voice) => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }

    const audio = new Audio(voice.previewUrl);
    audioRef.current = audio;
    setPlayingVoiceId(voice.id);

    audio.addEventListener('ended', () => {
      setPlayingVoiceId(null);
      audioRef.current = null;
    });

    audio.addEventListener('error', () => {
      setPlayingVoiceId(null);
      audioRef.current = null;
    });

    audio.play().catch(() => {
      setPlayingVoiceId(null);
      audioRef.current = null;
    });
  };

  const handleStop = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setPlayingVoiceId(null);
  };

  const uniqueLanguages = useMemo(() => {
    const langs = new Set<string>();
    allVoices.forEach(v => v.languages.forEach(l => langs.add(l)));
    return Array.from(langs).sort();
  }, []);

  const filteredVoices = useMemo(() => {
    return allVoices.filter(voice => {
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const matches = voice.name.toLowerCase().includes(q) ||
          voice.style.toLowerCase().includes(q) ||
          voice.accent.toLowerCase().includes(q);
        if (!matches) return false;
      }
      if (selectedProvider !== 'all' && voice.provider !== selectedProvider) return false;
      if (selectedGender !== 'all' && voice.gender !== selectedGender) return false;
      if (selectedLanguage !== 'all' && !voice.languages.includes(selectedLanguage)) return false;
      return true;
    });
  }, [searchQuery, selectedProvider, selectedGender, selectedLanguage]);

  const activeFilterCount = [selectedProvider !== 'all', selectedGender !== 'all', selectedLanguage !== 'all'].filter(Boolean).length;

  const clearFilters = () => {
    setSelectedProvider('all');
    setSelectedGender('all');
    setSelectedLanguage('all');
    setSearchQuery('');
  };

  const renderVoiceGrid = (voices: Voice[]) => (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
      {voices.map(voice => (
        <VoiceCard
          key={voice.id}
          voice={voice}
          isPlaying={playingVoiceId === voice.id}
          onPlay={handlePlay}
          onStop={handleStop}
        />
      ))}
    </div>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={language === 'tr' ? 'Ses Kutuphanesi' : 'Voice Library'}
        description={language === 'tr' ? 'AI asistanlariniz icin kullanilabilir ses koleksiyonunu kesfet' : 'Explore available voice collection for your AI assistants'}
        icon={Volume2}
        gradient="from-teal-500 to-emerald-500"
      />

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={language === 'tr' ? 'Ses ara... (isim, stil, aksan)' : 'Search voices... (name, style, accent)'}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-400 transition-all"
            />
          </div>

          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-medium transition-all ${
              showFilters || activeFilterCount > 0
                ? 'bg-teal-50 border-teal-200 text-teal-700'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Filter className="w-4 h-4" />
            {language === 'tr' ? 'Filtrele' : 'Filters'}
            {activeFilterCount > 0 && (
              <span className="w-5 h-5 rounded-full bg-teal-500 text-white text-[10px] font-bold flex items-center justify-center">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>

        {showFilters && (
          <div className="mt-3 pt-3 border-t border-slate-100">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="flex-1">
                <label className="block text-[11px] font-medium text-slate-500 uppercase tracking-wider mb-1.5">
                  {language === 'tr' ? 'Saglayici' : 'Provider'}
                </label>
                <div className="relative">
                  <select
                    value={selectedProvider}
                    onChange={(e) => setSelectedProvider(e.target.value)}
                    className="w-full appearance-none pl-3 pr-8 py-2 rounded-lg border border-slate-200 bg-slate-50/50 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-400"
                  >
                    <option value="all">{language === 'tr' ? 'Tumu' : 'All Providers'}</option>
                    {providers.map(p => (
                      <option key={p.key} value={p.key}>{p.label}</option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                </div>
              </div>

              <div className="flex-1">
                <label className="block text-[11px] font-medium text-slate-500 uppercase tracking-wider mb-1.5">
                  {language === 'tr' ? 'Cinsiyet' : 'Gender'}
                </label>
                <div className="relative">
                  <select
                    value={selectedGender}
                    onChange={(e) => setSelectedGender(e.target.value)}
                    className="w-full appearance-none pl-3 pr-8 py-2 rounded-lg border border-slate-200 bg-slate-50/50 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-400"
                  >
                    <option value="all">{language === 'tr' ? 'Tumu' : 'All'}</option>
                    <option value="male">{language === 'tr' ? 'Erkek' : 'Male'}</option>
                    <option value="female">{language === 'tr' ? 'Kadin' : 'Female'}</option>
                    <option value="neutral">{language === 'tr' ? 'Notr' : 'Neutral'}</option>
                  </select>
                  <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                </div>
              </div>

              <div className="flex-1">
                <label className="block text-[11px] font-medium text-slate-500 uppercase tracking-wider mb-1.5">
                  {language === 'tr' ? 'Dil' : 'Language'}
                </label>
                <div className="relative">
                  <select
                    value={selectedLanguage}
                    onChange={(e) => setSelectedLanguage(e.target.value)}
                    className="w-full appearance-none pl-3 pr-8 py-2 rounded-lg border border-slate-200 bg-slate-50/50 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-400"
                  >
                    <option value="all">{language === 'tr' ? 'Tumu' : 'All Languages'}</option>
                    {uniqueLanguages.map(lang => (
                      <option key={lang} value={lang}>{lang}</option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                </div>
              </div>
            </div>

            {activeFilterCount > 0 && (
              <button
                onClick={clearFilters}
                className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-700 transition-colors"
              >
                <X className="w-3 h-3" />
                {language === 'tr' ? 'Filtreleri Temizle' : 'Clear Filters'}
              </button>
            )}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500">
          <span className="font-semibold text-slate-700">{filteredVoices.length}</span>{' '}
          {language === 'tr' ? 'ses bulundu' : 'voices found'}
        </p>
      </div>

      {renderVoiceGrid(filteredVoices)}

      {filteredVoices.length === 0 && (
        <div className="text-center py-16">
          <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto mb-4">
            <Search className="w-7 h-7 text-slate-400" />
          </div>
          <h3 className="text-lg font-semibold text-slate-700 mb-1">
            {language === 'tr' ? 'Ses bulunamadi' : 'No voices found'}
          </h3>
          <p className="text-sm text-slate-500 mb-4">
            {language === 'tr' ? 'Farkli filtreler veya arama terimleri deneyin' : 'Try different filters or search terms'}
          </p>
          <button
            onClick={clearFilters}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-sm font-medium hover:bg-slate-200 transition-colors"
          >
            <X className="w-4 h-4" />
            {language === 'tr' ? 'Filtreleri Temizle' : 'Clear Filters'}
          </button>
        </div>
      )}
    </div>
  );
}
