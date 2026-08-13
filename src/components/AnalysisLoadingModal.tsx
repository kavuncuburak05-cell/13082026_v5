import { useEffect, useState } from 'react';
import { FileSearch, Database, Brain, CheckCircle, Loader2, AlertTriangle, X } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { Confetti } from './Confetti';

interface AnalysisLoadingModalProps {
  isOpen: boolean;
  userEmail: string;
  isCompleted?: boolean;
  error?: string | null;
  onClose?: () => void;
}

interface Stage {
  id: number;
  icon: typeof FileSearch;
  labelTr: string;
  labelEn: string;
}

const stages: Stage[] = [
  {
    id: 1,
    icon: FileSearch,
    labelTr: 'Dosya İşleniyor',
    labelEn: 'Processing File'
  },
  {
    id: 2,
    icon: Database,
    labelTr: 'Veriler Çıkarılıyor',
    labelEn: 'Extracting Data'
  },
  {
    id: 3,
    icon: Brain,
    labelTr: 'AI Analizi Yapılıyor',
    labelEn: 'AI Analysis Running'
  },
  {
    id: 4,
    icon: CheckCircle,
    labelTr: 'Sonuçlar Hazırlanıyor',
    labelEn: 'Preparing Results'
  }
];

export function AnalysisLoadingModal({ isOpen, userEmail, isCompleted = false, error = null, onClose }: AnalysisLoadingModalProps) {
  const { language } = useLanguage();
  const [currentStage, setCurrentStage] = useState(0);

  useEffect(() => {
    if (!isOpen) {
      setCurrentStage(0);
      return;
    }

    const interval = setInterval(() => {
      setCurrentStage((prev) => (prev + 1) % stages.length);
    }, 3000);

    return () => clearInterval(interval);
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
      {isCompleted && <Confetti />}
      <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full p-8 relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-2 bg-gray-200">
          <div
            className={`h-full transition-all duration-1000 ease-in-out ${
              error ? 'bg-gradient-to-r from-red-500 to-orange-500' : 'bg-gradient-to-r from-green-500 to-emerald-500'
            }`}
            style={{ width: `${((currentStage + 1) / stages.length) * 100}%` }}
          />
        </div>

        <div className="text-center mb-8 mt-4">
          {error ? (
            <>
              <div className="inline-flex items-center justify-center w-20 h-20 bg-gradient-to-br from-red-100 to-orange-100 rounded-full mb-4">
                <AlertTriangle className="w-10 h-10 text-red-600" />
              </div>
              <h2 className="text-2xl font-bold text-red-600 mb-2">
                {language === 'tr' ? '⚠️ Flowise Hatası' : '⚠️ Flowise Error'}
              </h2>
              <div className="bg-red-50 border-2 border-red-200 rounded-xl p-4 mt-4">
                <p className="text-sm text-red-800 font-mono text-left whitespace-pre-wrap break-words">
                  {error}
                </p>
              </div>
              <p className="text-gray-600 text-sm mt-4">
                {language === 'tr'
                  ? 'İşlem durduruldu. Lütfen daha sonra tekrar deneyin.'
                  : 'Process stopped. Please try again later.'}
              </p>
              {onClose && (
                <button
                  onClick={onClose}
                  className="mt-6 w-full bg-red-600 hover:bg-red-700 text-white font-semibold py-3 px-6 rounded-xl transition-colors flex items-center justify-center gap-2"
                >
                  <X className="w-5 h-5" />
                  {language === 'tr' ? 'Kapat' : 'Close'}
                </button>
              )}
            </>
          ) : (
            <>
              <div className="inline-flex items-center justify-center w-20 h-20 bg-gradient-to-br from-green-100 to-emerald-100 rounded-full mb-4 animate-pulse">
                <Loader2 className="w-10 h-10 text-green-600 animate-spin" />
              </div>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">
                {isCompleted
                  ? (language === 'tr' ? '✨ Analiz Tamamlandı! ✨' : '✨ Analysis Completed! ✨')
                  : (language === 'tr' ? 'Analiz Devam Ediyor' : 'Analysis in Progress')}
              </h2>
              <p className="text-gray-600 text-sm">
                {isCompleted
                  ? (language === 'tr'
                    ? 'Sonuçlarınız başarıyla hazırlandı!'
                    : 'Your results are ready!')
                  : (language === 'tr'
                    ? 'Lütfen bekleyin, verileriniz işleniyor...'
                    : 'Please wait, processing your data...')}
              </p>
              {userEmail && (
                <p className="text-xs text-gray-500 mt-2">
                  {userEmail}
                </p>
              )}
            </>
          )}
        </div>

        <div className="space-y-4">
          {stages.map((stage, index) => {
            const Icon = stage.icon;
            const isActive = index === currentStage;
            const isCompleted = index < currentStage;

            return (
              <div
                key={stage.id}
                className={`flex items-center gap-4 p-4 rounded-xl transition-all duration-500 ${
                  isActive
                    ? 'bg-gradient-to-r from-green-50 to-emerald-50 border-2 border-green-300 scale-105'
                    : isCompleted
                    ? 'bg-green-50 border border-green-200'
                    : 'bg-gray-50 border border-gray-200'
                }`}
              >
                <div
                  className={`flex-shrink-0 w-12 h-12 rounded-full flex items-center justify-center transition-all duration-500 ${
                    isActive
                      ? 'bg-green-500 scale-110'
                      : isCompleted
                      ? 'bg-green-400'
                      : 'bg-gray-300'
                  }`}
                >
                  <Icon
                    className={`w-6 h-6 ${
                      isActive || isCompleted ? 'text-white' : 'text-gray-500'
                    } ${isActive ? 'animate-pulse' : ''}`}
                  />
                </div>
                <div className="flex-1">
                  <p
                    className={`font-semibold transition-colors ${
                      isActive
                        ? 'text-green-700'
                        : isCompleted
                        ? 'text-green-600'
                        : 'text-gray-500'
                    }`}
                  >
                    {language === 'tr' ? stage.labelTr : stage.labelEn}
                  </p>
                </div>
                {isActive && (
                  <div className="flex-shrink-0">
                    <div className="flex gap-1">
                      <div className="w-2 h-2 bg-green-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                      <div className="w-2 h-2 bg-green-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                      <div className="w-2 h-2 bg-green-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                    </div>
                  </div>
                )}
                {isCompleted && (
                  <CheckCircle className="w-6 h-6 text-green-600 flex-shrink-0" />
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-6 text-center">
          <p className="text-sm text-gray-500">
            {language === 'tr'
              ? 'Bu işlem birkaç dakika sürebilir'
              : 'This process may take a few minutes'}
          </p>
        </div>
      </div>
    </div>
  );
}
