import { UserCircle, Plus, Search } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useState } from 'react';

export function SavatarAvatars() {
  const { language } = useLanguage();
  const [searchTerm, setSearchTerm] = useState('');
  const [filter, setFilter] = useState('all');

  const avatars = [
    { id: '1', name: 'Emma', gender: 'female', style: 'professional', type: 'preset', preview: 'https://resource.heygen.ai/avatar/preview/Kristin_public_3_20240108.gif' },
    { id: '2', name: 'James', gender: 'male', style: 'casual', type: 'preset', preview: 'https://resource.heygen.ai/avatar/preview/Tyler_public_3_20240108.gif' },
    { id: '3', name: 'Sofia', gender: 'female', style: 'friendly', type: 'preset', preview: 'https://resource.heygen.ai/avatar/preview/Angela_public_3_20240108.gif' },
    { id: '4', name: 'Michael', gender: 'male', style: 'professional', type: 'preset', preview: 'https://resource.heygen.ai/avatar/preview/Josh_public_3_20240108.gif' },
    { id: '5', name: 'Aisha', gender: 'female', style: 'elegant', type: 'preset', preview: 'https://resource.heygen.ai/avatar/preview/Anna_public_3_20240108.gif' },
    { id: '6', name: 'David', gender: 'male', style: 'energetic', type: 'preset', preview: 'https://resource.heygen.ai/avatar/preview/Eric_public_pro2_20230608.gif' },
    { id: '7', name: 'Yuki', gender: 'female', style: 'modern', type: 'preset', preview: 'https://resource.heygen.ai/avatar/preview/Susan_public_2_20240328.gif' },
    { id: '8', name: 'Carlos', gender: 'male', style: 'confident', type: 'preset', preview: 'https://resource.heygen.ai/avatar/preview/Wayne_public_3_20240108.gif' },
  ];

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 mb-2">
            {language === 'tr' ? 'Avatar Kütüphanesi' : 'Avatar Library'}
          </h1>
          <p className="text-slate-600">
            {language === 'tr' ? '240+ hazır avatar veya özel avatarınızı oluşturun' : 'Browse 240+ pre-made avatars or create your own'}
          </p>
        </div>
        <button className="bg-gradient-to-r from-indigo-600 to-blue-500 text-white px-6 py-3 rounded-xl font-semibold hover:shadow-xl transition-all flex items-center gap-2">
          <Plus className="w-5 h-5" />
          {language === 'tr' ? 'Özel Avatar' : 'Custom Avatar'}
        </button>
      </div>

      <div className="bg-white rounded-2xl shadow-lg border border-slate-200 mb-6 p-6">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-5 h-5" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={language === 'tr' ? 'Avatar ara...' : 'Search avatars...'}
              className="w-full pl-10 pr-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            />
          </div>
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="px-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
          >
            <option value="all">{language === 'tr' ? 'Tüm Avatarlar' : 'All Avatars'}</option>
            <option value="male">{language === 'tr' ? 'Erkek' : 'Male'}</option>
            <option value="female">{language === 'tr' ? 'Kadın' : 'Female'}</option>
            <option value="custom">{language === 'tr' ? 'Özel' : 'Custom'}</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
        {avatars.map((avatar) => (
          <div key={avatar.id} className="bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden group hover:shadow-2xl transition-all cursor-pointer">
            <div className="aspect-[3/4] bg-gradient-to-br from-slate-100 to-slate-200 flex items-center justify-center relative overflow-hidden">
              <img
                src={avatar.preview}
                alt={avatar.name}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-all" />
            </div>
            <div className="p-4">
              <h3 className="font-semibold text-slate-900 mb-1">{avatar.name}</h3>
              <p className="text-sm text-slate-600">{avatar.style}</p>
              <div className="mt-3 flex gap-2">
                <span className="px-2 py-1 bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold">
                  {avatar.gender}
                </span>
                <span className="px-2 py-1 bg-indigo-100 text-indigo-700 rounded-lg text-xs font-semibold">
                  {avatar.type}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
