export interface TemplateScene {
  name: string;
  description: string;
  hasAvatar: boolean;
  hasBackground: boolean;
  hasText: boolean;
  backgroundColor?: string;
  textContent?: string;
  textPosition?: { x: number; y: number };
  textSize?: { width: number; height: number };
  avatarPosition?: { x: number; y: number };
  avatarSize?: { width: number; height: number };
}

export interface PresentationTemplate {
  id: string;
  name: string;
  description: string;
  thumbnail: string;
  category: 'business' | 'education' | 'marketing' | 'social';
  scenes: TemplateScene[];
}

export const presentationTemplates: PresentationTemplate[] = [
  {
    id: 'simple-pitch',
    name: 'Simple Pitch',
    description: 'Tek sahneli basit sunum - Avatar ve arka plan',
    thumbnail: '🎯',
    category: 'business',
    scenes: [
      {
        name: 'Main Scene',
        description: 'Ana sahne',
        hasAvatar: true,
        hasBackground: true,
        hasText: false,
        backgroundColor: '#4F46E5',
      }
    ]
  },
  {
    id: 'title-content',
    name: 'Title + Content',
    description: 'Başlık sayfası ve içerik sayfası',
    thumbnail: '📊',
    category: 'business',
    scenes: [
      {
        name: 'Title Scene',
        description: 'Başlık sayfası',
        hasAvatar: true,
        hasBackground: true,
        hasText: true,
        backgroundColor: '#6366F1',
        textContent: 'Sunum Başlığınız',
      },
      {
        name: 'Content Scene',
        description: 'İçerik sayfası',
        hasAvatar: true,
        hasBackground: true,
        hasText: true,
        backgroundColor: '#4F46E5',
        textContent: 'İçerik Metniniz',
      }
    ]
  },
  {
    id: 'three-act',
    name: 'Three Act Structure',
    description: 'Giriş, içerik ve sonuç - Klasik 3 perdelik yapı',
    thumbnail: '🎬',
    category: 'business',
    scenes: [
      {
        name: 'Introduction',
        description: 'Giriş',
        hasAvatar: true,
        hasBackground: true,
        hasText: true,
        backgroundColor: '#818CF8',
        textContent: 'Giriş',
      },
      {
        name: 'Main Content',
        description: 'Ana içerik',
        hasAvatar: true,
        hasBackground: true,
        hasText: true,
        backgroundColor: '#6366F1',
        textContent: 'Ana Konu',
      },
      {
        name: 'Conclusion',
        description: 'Sonuç',
        hasAvatar: true,
        hasBackground: true,
        hasText: true,
        backgroundColor: '#4F46E5',
        textContent: 'Özet ve Sonuç',
      }
    ]
  },
  {
    id: 'educational',
    name: 'Educational Course',
    description: 'Eğitim içeriği - Başlık, 3 konu ve özet',
    thumbnail: '📚',
    category: 'education',
    scenes: [
      {
        name: 'Course Title',
        description: 'Kurs başlığı',
        hasAvatar: true,
        hasBackground: true,
        hasText: true,
        backgroundColor: '#10B981',
        textContent: 'Kurs Başlığı',
      },
      {
        name: 'Topic 1',
        description: 'Birinci konu',
        hasAvatar: true,
        hasBackground: true,
        hasText: true,
        backgroundColor: '#059669',
        textContent: 'Konu 1',
      },
      {
        name: 'Topic 2',
        description: 'İkinci konu',
        hasAvatar: true,
        hasBackground: true,
        hasText: true,
        backgroundColor: '#047857',
        textContent: 'Konu 2',
      },
      {
        name: 'Topic 3',
        description: 'Üçüncü konu',
        hasAvatar: true,
        hasBackground: true,
        hasText: true,
        backgroundColor: '#065F46',
        textContent: 'Konu 3',
      },
      {
        name: 'Summary',
        description: 'Özet',
        hasAvatar: true,
        hasBackground: true,
        hasText: true,
        backgroundColor: '#10B981',
        textContent: 'Özet',
      }
    ]
  },
  {
    id: 'product-demo',
    name: 'Product Demo',
    description: 'Ürün tanıtımı - Tanıtım, özellikler ve çağrı',
    thumbnail: '🚀',
    category: 'marketing',
    scenes: [
      {
        name: 'Product Intro',
        description: 'Ürün tanıtımı',
        hasAvatar: true,
        hasBackground: true,
        hasText: true,
        backgroundColor: '#F59E0B',
        textContent: 'Ürün Adı',
      },
      {
        name: 'Features',
        description: 'Özellikler',
        hasAvatar: true,
        hasBackground: true,
        hasText: true,
        backgroundColor: '#D97706',
        textContent: 'Temel Özellikler',
      },
      {
        name: 'Call to Action',
        description: 'Harekete geçirici çağrı',
        hasAvatar: true,
        hasBackground: true,
        hasText: true,
        backgroundColor: '#B45309',
        textContent: 'Hemen Deneyin!',
      }
    ]
  },
  {
    id: 'social-media-short',
    name: 'Social Media Short',
    description: 'Kısa sosyal medya içeriği - Tek sahne, dinamik',
    thumbnail: '📱',
    category: 'social',
    scenes: [
      {
        name: 'Short Content',
        description: 'Kısa içerik',
        hasAvatar: true,
        hasBackground: true,
        hasText: true,
        backgroundColor: '#EC4899',
        textContent: 'İlgi Çekici Başlık',
      }
    ]
  },
  {
    id: 'announcement',
    name: 'Announcement',
    description: 'Duyuru formatı - Duyuru ve detaylar',
    thumbnail: '📢',
    category: 'business',
    scenes: [
      {
        name: 'Announcement',
        description: 'Duyuru',
        hasAvatar: true,
        hasBackground: true,
        hasText: true,
        backgroundColor: '#EF4444',
        textContent: 'Önemli Duyuru',
      },
      {
        name: 'Details',
        description: 'Detaylar',
        hasAvatar: true,
        hasBackground: true,
        hasText: true,
        backgroundColor: '#DC2626',
        textContent: 'Detaylı Bilgi',
      }
    ]
  }
];

export function getTemplateById(id: string): PresentationTemplate | undefined {
  return presentationTemplates.find(t => t.id === id);
}

export function getTemplatesByCategory(category: PresentationTemplate['category']): PresentationTemplate[] {
  return presentationTemplates.filter(t => t.category === category);
}
