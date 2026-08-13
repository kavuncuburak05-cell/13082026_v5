import { FolderOpen, Plus, Calendar } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';

export function SavatarProjects() {
  const { language } = useLanguage();

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 mb-2">
            {language === 'tr' ? 'Projelerim' : 'My Projects'}
          </h1>
          <p className="text-slate-600">
            {language === 'tr' ? 'Video projelerinizi düzenleyin' : 'Organize your video projects'}
          </p>
        </div>
        <button className="bg-gradient-to-r from-indigo-600 to-blue-500 text-white px-6 py-3 rounded-xl font-semibold hover:shadow-xl transition-all flex items-center gap-2">
          <Plus className="w-5 h-5" />
          {language === 'tr' ? 'Yeni Proje' : 'New Project'}
        </button>
      </div>

      <div className="bg-white rounded-2xl shadow-lg p-12 text-center">
        <FolderOpen className="w-16 h-16 text-slate-300 mx-auto mb-4" />
        <h3 className="text-lg font-semibold text-slate-900 mb-2">
          {language === 'tr' ? 'Henüz proje yok' : 'No projects yet'}
        </h3>
        <p className="text-slate-600 mb-6">
          {language === 'tr'
            ? 'Videolarınızı organize etmek için bir proje oluşturun'
            : 'Create a project to organize your videos'}
        </p>
        <button className="bg-gradient-to-r from-indigo-600 to-blue-500 text-white px-6 py-3 rounded-xl font-semibold hover:shadow-xl transition-all inline-flex items-center gap-2">
          <Plus className="w-5 h-5" />
          {language === 'tr' ? 'İlk Projenizi Oluşturun' : 'Create Your First Project'}
        </button>
      </div>
    </div>
  );
}
