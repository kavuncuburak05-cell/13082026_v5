import { useState, useRef, useEffect, useCallback } from 'react';
import {
  X, Wand2, Upload, Eye, Download, Loader2, ChevronLeft,
  ChevronRight, User, Briefcase, FileText, Award, Palette,
  Calendar, Type, Image as ImageIcon
} from 'lucide-react';
import {
  CERTIFICATE_TEMPLATES,
  renderCertificate,
  canvasToBlob,
  type CertificateData,
  type TemplateConfig,
} from '../utils/certificateTemplates';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onGenerate: (data: GeneratedCertificate) => Promise<void>;
  language: 'tr' | 'en';
}

export interface GeneratedCertificate {
  blob: Blob;
  data: CertificateData;
  templateId: string;
  type: 'generated' | 'uploaded';
}

type TabMode = 'generate' | 'upload';
type Step = 'info' | 'template' | 'preview';

export default function CertificateGeneratorModal({ isOpen, onClose, onGenerate, language }: Props) {
  const tr = language === 'tr';
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [tab, setTab] = useState<TabMode>('generate');
  const [step, setStep] = useState<Step>('info');
  const [saving, setSaving] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<TemplateConfig>(CERTIFICATE_TEMPLATES[0]);

  const [formData, setFormData] = useState({
    recipientName: '',
    recipientTitle: '',
    title: tr ? 'BASARI SERTIFIKASI' : 'CERTIFICATE OF ACHIEVEMENT',
    description: tr
      ? 'Basarili bir sekilde egitim programini tamamladigi icin bu sertifika verilmistir.'
      : 'Has successfully completed the training program with distinction.',
    issuerName: '',
    issuerTitle: '',
    date: new Date().toLocaleDateString(tr ? 'tr-TR' : 'en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
    score: '',
  });

  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [uploadPreview, setUploadPreview] = useState<string | null>(null);
  const [uploadRecipientName, setUploadRecipientName] = useState('');
  const [uploadTitle, setUploadTitle] = useState(tr ? 'Yuklenen Sertifika' : 'Uploaded Certificate');

  const certificateData: CertificateData = {
    recipientName: formData.recipientName,
    recipientTitle: formData.recipientTitle,
    title: formData.title,
    description: formData.description,
    issuerName: formData.issuerName,
    issuerTitle: formData.issuerTitle,
    date: formData.date,
    score: formData.score ? parseInt(formData.score) : undefined,
    certificateCode: 'PREVIEW-XXXXXXXXXXXXXXXX',
  };

  const renderPreview = useCallback(() => {
    if (!canvasRef.current || tab !== 'generate') return;
    renderCertificate(canvasRef.current, certificateData, selectedTemplate);
  }, [certificateData, selectedTemplate, tab]);

  useEffect(() => {
    if (step === 'preview' || step === 'template') {
      requestAnimationFrame(renderPreview);
    }
  }, [step, renderPreview]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/') && file.type !== 'application/pdf') return;
    setUploadedFile(file);
    if (file.type.startsWith('image/')) {
      const url = URL.createObjectURL(file);
      setUploadPreview(url);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      if (tab === 'generate') {
        if (!canvasRef.current) return;
        renderCertificate(canvasRef.current, certificateData, selectedTemplate);
        const blob = await canvasToBlob(canvasRef.current);
        await onGenerate({
          blob,
          data: certificateData,
          templateId: selectedTemplate.id,
          type: 'generated',
        });
      } else {
        if (!uploadedFile) return;
        const blob = uploadedFile;
        await onGenerate({
          blob,
          data: {
            recipientName: uploadRecipientName,
            recipientTitle: '',
            title: uploadTitle,
            description: '',
            issuerName: '',
            issuerTitle: '',
            date: new Date().toLocaleDateString(tr ? 'tr-TR' : 'en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
            certificateCode: 'UPLOAD',
          },
          templateId: 'uploaded',
          type: 'uploaded',
        });
      }
      onClose();
    } catch {
      // handled by parent
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadPreview = () => {
    if (!canvasRef.current) return;
    renderCertificate(canvasRef.current, certificateData, selectedTemplate);
    const link = document.createElement('a');
    link.download = `certificate-preview-${Date.now()}.png`;
    link.href = canvasRef.current.toDataURL('image/png');
    link.click();
  };

  if (!isOpen) return null;

  const canGenerate = tab === 'generate' ? formData.recipientName.trim() !== '' : (uploadedFile !== null && uploadRecipientName.trim() !== '');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between p-5 border-b border-slate-100">
          <div>
            <h3 className="text-lg font-bold text-slate-900">
              {tr ? 'Sertifika Olustur' : 'Create Certificate'}
            </h3>
            <p className="text-sm text-slate-500 mt-0.5">
              {tr ? 'Gorsel sertifika olusturun veya yukleyin' : 'Generate a visual certificate or upload one'}
            </p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 transition-colors p-1">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex border-b border-slate-100">
          <button
            onClick={() => { setTab('generate'); setStep('info'); }}
            className={`flex items-center gap-2 px-6 py-3 text-sm font-medium border-b-2 transition-colors ${
              tab === 'generate'
                ? 'border-sky-500 text-sky-600'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <Wand2 className="w-4 h-4" />
            {tr ? 'AI ile Olustur' : 'AI Generate'}
          </button>
          <button
            onClick={() => setTab('upload')}
            className={`flex items-center gap-2 px-6 py-3 text-sm font-medium border-b-2 transition-colors ${
              tab === 'upload'
                ? 'border-sky-500 text-sky-600'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <Upload className="w-4 h-4" />
            {tr ? 'Sertifika Yukle' : 'Upload Certificate'}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'generate' ? (
            <GenerateTab
              step={step}
              setStep={setStep}
              formData={formData}
              setFormData={setFormData}
              selectedTemplate={selectedTemplate}
              setSelectedTemplate={setSelectedTemplate}
              canvasRef={canvasRef}
              tr={tr}
              onDownload={handleDownloadPreview}
            />
          ) : (
            <UploadTab
              tr={tr}
              fileInputRef={fileInputRef}
              uploadedFile={uploadedFile}
              uploadPreview={uploadPreview}
              uploadRecipientName={uploadRecipientName}
              uploadTitle={uploadTitle}
              onFileChange={handleFileChange}
              onRecipientNameChange={setUploadRecipientName}
              onTitleChange={setUploadTitle}
            />
          )}
        </div>

        <div className="flex items-center justify-between p-5 border-t border-slate-100 bg-slate-50/50">
          <div>
            {tab === 'generate' && step !== 'info' && (
              <button
                onClick={() => setStep(step === 'preview' ? 'template' : 'info')}
                className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
                {tr ? 'Geri' : 'Back'}
              </button>
            )}
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2.5 text-sm font-medium text-slate-600 hover:text-slate-800 transition-colors"
            >
              {tr ? 'Iptal' : 'Cancel'}
            </button>
            {tab === 'generate' && step !== 'preview' ? (
              <button
                onClick={() => setStep(step === 'info' ? 'template' : 'preview')}
                disabled={step === 'info' && !formData.recipientName.trim()}
                className="flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-gradient-to-r from-sky-500 to-cyan-500 rounded-xl hover:from-sky-600 hover:to-cyan-600 transition-all shadow-sm disabled:opacity-50"
              >
                {tr ? 'Ileri' : 'Next'}
                <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                onClick={handleSave}
                disabled={!canGenerate || saving}
                className="flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-gradient-to-r from-sky-500 to-cyan-500 rounded-xl hover:from-sky-600 hover:to-cyan-600 transition-all shadow-sm disabled:opacity-50"
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : tab === 'generate' ? (
                  <Wand2 className="w-4 h-4" />
                ) : (
                  <Upload className="w-4 h-4" />
                )}
                {saving
                  ? (tr ? 'Kaydediliyor...' : 'Saving...')
                  : tab === 'generate'
                    ? (tr ? 'Sertifika Olustur' : 'Generate Certificate')
                    : (tr ? 'Sertifika Yukle' : 'Upload Certificate')}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function GenerateTab({
  step,
  setStep: _setStep,
  formData,
  setFormData,
  selectedTemplate,
  setSelectedTemplate,
  canvasRef,
  tr,
  onDownload,
}: {
  step: Step;
  setStep: (s: Step) => void;
  formData: Record<string, string>;
  setFormData: (fn: (prev: Record<string, string>) => Record<string, string>) => void;
  selectedTemplate: TemplateConfig;
  setSelectedTemplate: (t: TemplateConfig) => void;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  tr: boolean;
  onDownload: () => void;
}) {
  const update = (key: string, value: string) => setFormData(prev => ({ ...prev, [key]: value }));

  if (step === 'info') {
    return (
      <div className="max-w-2xl mx-auto space-y-5">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 bg-sky-100 rounded-xl flex items-center justify-center">
            <User className="w-5 h-5 text-sky-600" />
          </div>
          <div>
            <h4 className="font-semibold text-slate-900">
              {tr ? 'Sertifika Bilgileri' : 'Certificate Information'}
            </h4>
            <p className="text-xs text-slate-500">
              {tr ? 'Sertifikada gorunecek bilgileri girin' : 'Enter the details that will appear on the certificate'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label className="text-sm font-medium text-slate-700 mb-1.5 flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-slate-400" />
              {tr ? 'Ad Soyad' : 'Full Name'} *
            </label>
            <input
              type="text"
              value={formData.recipientName}
              onChange={e => update('recipientName', e.target.value)}
              placeholder={tr ? 'Kişinin tam adı' : "Recipient's full name"}
              className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none transition-all"
            />
          </div>

          <div>
            <label className="text-sm font-medium text-slate-700 mb-1.5 flex items-center gap-1.5">
              <Briefcase className="w-3.5 h-3.5 text-slate-400" />
              {tr ? 'Unvan / Pozisyon' : 'Title / Position'}
            </label>
            <input
              type="text"
              value={formData.recipientTitle}
              onChange={e => update('recipientTitle', e.target.value)}
              placeholder={tr ? 'Ornegin: Satis Muduru' : 'e.g., Sales Manager'}
              className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none transition-all"
            />
          </div>

          <div>
            <label className="text-sm font-medium text-slate-700 mb-1.5 flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5 text-slate-400" />
              {tr ? 'Sertifika Basligi' : 'Certificate Title'}
            </label>
            <input
              type="text"
              value={formData.title}
              onChange={e => update('title', e.target.value)}
              placeholder={tr ? 'Ornegin: BASARI SERTIFIKASI' : 'e.g., CERTIFICATE OF ACHIEVEMENT'}
              className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none transition-all"
            />
          </div>

          <div className="md:col-span-2">
            <label className="text-sm font-medium text-slate-700 mb-1.5 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-slate-400" />
              {tr ? 'Aciklama' : 'Description'}
            </label>
            <textarea
              value={formData.description}
              onChange={e => update('description', e.target.value)}
              rows={3}
              placeholder={tr ? 'Sertifika uzerinde gorunecek aciklama metni' : 'Description text that will appear on the certificate'}
              className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none resize-none transition-all"
            />
          </div>

          <div>
            <label className="text-sm font-medium text-slate-700 mb-1.5 flex items-center gap-1.5">
              <Type className="w-3.5 h-3.5 text-slate-400" />
              {tr ? 'Veren Kisi' : 'Issued By'}
            </label>
            <input
              type="text"
              value={formData.issuerName}
              onChange={e => update('issuerName', e.target.value)}
              placeholder={tr ? 'Sertifika veren kisi adi' : 'Name of the issuer'}
              className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none transition-all"
            />
          </div>

          <div>
            <label className="text-sm font-medium text-slate-700 mb-1.5 flex items-center gap-1.5">
              <Briefcase className="w-3.5 h-3.5 text-slate-400" />
              {tr ? 'Veren Kisi Unvani' : 'Issuer Title'}
            </label>
            <input
              type="text"
              value={formData.issuerTitle}
              onChange={e => update('issuerTitle', e.target.value)}
              placeholder={tr ? 'Ornegin: Egitim Muduru' : 'e.g., Training Director'}
              className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none transition-all"
            />
          </div>

          <div>
            <label className="text-sm font-medium text-slate-700 mb-1.5 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              {tr ? 'Tarih' : 'Date'}
            </label>
            <input
              type="text"
              value={formData.date}
              onChange={e => update('date', e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none transition-all"
            />
          </div>

          <div>
            <label className="text-sm font-medium text-slate-700 mb-1.5 flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5 text-slate-400" />
              {tr ? 'Puan (Opsiyonel)' : 'Score (Optional)'}
            </label>
            <input
              type="number"
              min="0"
              max="100"
              value={formData.score}
              onChange={e => update('score', e.target.value)}
              placeholder="0-100"
              className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none transition-all"
            />
          </div>
        </div>
      </div>
    );
  }

  if (step === 'template') {
    return (
      <div className="space-y-5">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 bg-sky-100 rounded-xl flex items-center justify-center">
            <Palette className="w-5 h-5 text-sky-600" />
          </div>
          <div>
            <h4 className="font-semibold text-slate-900">
              {tr ? 'Sablon Secin' : 'Choose Template'}
            </h4>
            <p className="text-xs text-slate-500">
              {tr ? 'Sertifika icin gorsel tema secin' : 'Select a visual theme for your certificate'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {CERTIFICATE_TEMPLATES.map(tmpl => (
            <button
              key={tmpl.id}
              onClick={() => setSelectedTemplate(tmpl)}
              className={`relative p-3 rounded-2xl border-2 transition-all text-left ${
                selectedTemplate.id === tmpl.id
                  ? 'border-sky-500 shadow-lg shadow-sky-100 ring-2 ring-sky-200'
                  : 'border-slate-200 hover:border-slate-300 hover:shadow-md'
              }`}
            >
              <div className={`h-24 rounded-xl ${tmpl.preview} mb-3 flex items-center justify-center`}>
                <Award className="w-8 h-8" style={{ color: tmpl.accentColor, opacity: 0.6 }} />
              </div>
              <p className="text-sm font-medium text-slate-800">
                {tr ? tmpl.nameTr : tmpl.name}
              </p>
              {selectedTemplate.id === tmpl.id && (
                <div className="absolute top-2 right-2 w-5 h-5 bg-sky-500 rounded-full flex items-center justify-center">
                  <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
              )}
            </button>
          ))}
        </div>

        <div className="mt-6 bg-slate-50 rounded-2xl p-4">
          <p className="text-xs font-medium text-slate-500 mb-3 uppercase tracking-wider">
            {tr ? 'Canli Onizleme' : 'Live Preview'}
          </p>
          <div className="bg-white rounded-xl border border-slate-200 p-3 overflow-hidden">
            <canvas
              ref={canvasRef}
              className="w-full h-auto rounded-lg"
              style={{ maxHeight: '300px', objectFit: 'contain' }}
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 bg-sky-100 rounded-xl flex items-center justify-center">
          <Eye className="w-5 h-5 text-sky-600" />
        </div>
        <div>
          <h4 className="font-semibold text-slate-900">
            {tr ? 'Onizleme' : 'Preview'}
          </h4>
          <p className="text-xs text-slate-500">
            {tr ? 'Sertifikanizin son halini kontrol edin' : 'Review the final version of your certificate'}
          </p>
        </div>
      </div>

      <div className="bg-slate-50 rounded-2xl p-4">
        <div className="bg-white rounded-xl border border-slate-200 p-3 shadow-sm">
          <canvas
            ref={canvasRef}
            className="w-full h-auto rounded-lg"
          />
        </div>
      </div>

      <div className="flex items-center justify-center">
        <button
          onClick={onDownload}
          className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors"
        >
          <Download className="w-4 h-4" />
          {tr ? 'Onizleme Indir (PNG)' : 'Download Preview (PNG)'}
        </button>
      </div>
    </div>
  );
}

function UploadTab({
  tr,
  fileInputRef,
  uploadedFile,
  uploadPreview,
  uploadRecipientName,
  uploadTitle,
  onFileChange,
  onRecipientNameChange,
  onTitleChange,
}: {
  tr: boolean;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  uploadedFile: File | null;
  uploadPreview: string | null;
  uploadRecipientName: string;
  uploadTitle: string;
  onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRecipientNameChange: (v: string) => void;
  onTitleChange: (v: string) => void;
}) {
  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 bg-sky-100 rounded-xl flex items-center justify-center">
          <Upload className="w-5 h-5 text-sky-600" />
        </div>
        <div>
          <h4 className="font-semibold text-slate-900">
            {tr ? 'Sertifika Yukle' : 'Upload Certificate'}
          </h4>
          <p className="text-xs text-slate-500">
            {tr ? 'Mevcut bir sertifika gorselini yukleyin' : 'Upload an existing certificate image'}
          </p>
        </div>
      </div>

      <div
        onClick={() => fileInputRef.current?.click()}
        className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all ${
          uploadedFile
            ? 'border-sky-300 bg-sky-50/50'
            : 'border-slate-300 hover:border-sky-400 hover:bg-sky-50/30'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={onFileChange}
          className="hidden"
        />
        {uploadPreview ? (
          <div className="space-y-3">
            <img
              src={uploadPreview}
              alt="Preview"
              className="max-h-64 mx-auto rounded-xl shadow-md"
            />
            <p className="text-sm text-sky-600 font-medium">{uploadedFile?.name}</p>
            <p className="text-xs text-slate-500">
              {tr ? 'Degistirmek icin tiklayin' : 'Click to change'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto">
              <ImageIcon className="w-8 h-8 text-slate-400" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-700">
                {tr ? 'Sertifika gorselini buraya yukleyin' : 'Upload certificate image here'}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                PNG, JPG {tr ? 'dosya tipleri desteklenir' : 'file types supported'}
              </p>
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="text-sm font-medium text-slate-700 mb-1.5 flex items-center gap-1.5">
            <User className="w-3.5 h-3.5 text-slate-400" />
            {tr ? 'Sertifika Sahibi' : 'Certificate Holder'} *
          </label>
          <input
            type="text"
            value={uploadRecipientName}
            onChange={e => onRecipientNameChange(e.target.value)}
            placeholder={tr ? 'Ad soyad' : 'Full name'}
            className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none transition-all"
          />
        </div>
        <div>
          <label className="text-sm font-medium text-slate-700 mb-1.5 flex items-center gap-1.5">
            <Award className="w-3.5 h-3.5 text-slate-400" />
            {tr ? 'Sertifika Basligi' : 'Certificate Title'}
          </label>
          <input
            type="text"
            value={uploadTitle}
            onChange={e => onTitleChange(e.target.value)}
            placeholder={tr ? 'Sertifika adi' : 'Certificate name'}
            className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none transition-all"
          />
        </div>
      </div>
    </div>
  );
}
