import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { CreditCard, Lock, Check, ArrowLeft, ShieldCheck, CheckCircle, XCircle, Loader2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { supabase } from '../lib/supabase';
import logoWebsite from '../assets/logo_website.png';

type PaymentStatus = 'idle' | 'loading' | 'form_ready' | 'success' | 'failed';

export function Checkout() {
  const { language } = useLanguage();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const checkoutFormRef = useRef<HTMLDivElement>(null);

  const selectedPlan = searchParams.get('plan') || 'basic';
  const selectedProduct = searchParams.get('product') || 'cv-analyzer';
  const selectedBillingPeriod = searchParams.get('billing') || 'monthly';
  const callbackToken = searchParams.get('token');
  const callbackStatus = searchParams.get('status');

  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('idle');
  const [error, setError] = useState('');
  const [paymentResult, setPaymentResult] = useState<{ paymentId?: string; message?: string } | null>(null);

  useEffect(() => {
    if (!user) {
      navigate('/login');
    }
  }, [user, navigate]);

  const checkPaymentResult = useCallback(async (token: string) => {
    try {
      const { data } = await supabase
        .from('payments')
        .select('status, payment_id, plan, product, error_message')
        .eq('token', token)
        .maybeSingle();

      if (data) {
        if (data.status === 'success') {
          setPaymentStatus('success');
          setPaymentResult({
            paymentId: data.payment_id,
            message: language === 'tr' ? 'Ödemeniz başarıyla tamamlandı!' : 'Your payment was completed successfully!',
          });
        } else {
          setPaymentStatus('failed');
          setError(data.error_message || (language === 'tr' ? 'Ödeme başarısız oldu.' : 'Payment failed.'));
        }
      }
    } catch {
      setPaymentStatus('failed');
      setError(language === 'tr' ? 'Ödeme durumu kontrol edilemedi.' : 'Could not check payment status.');
    }
  }, [language]);

  useEffect(() => {
    if (callbackToken && callbackStatus) {
      if (callbackStatus === 'success') {
        setPaymentStatus('success');
        setPaymentResult({
          message: language === 'tr' ? 'Ödemeniz başarıyla tamamlandı!' : 'Your payment was completed successfully!',
        });
      } else {
        checkPaymentResult(callbackToken);
      }
    }
  }, [callbackToken, callbackStatus, checkPaymentResult, language]);

  const getPlanDetails = () => {
    const plans: Record<string, Record<string, {
      name: string;
      price: number;
      annualPrice: number;
      currency: string;
      limit: string;
      features: string[];
    }>> = {
      'cv-analyzer': {
        basic: {
          name: 'Basic',
          price: 99,
          annualPrice: 990,
          currency: '$',
          limit: language === 'tr' ? 'Ayda 100 CV analizi' : '100 CV analyses/month',
          features: [
            language === 'tr' ? 'Gelişmiş yapay zeka içgörüleri' : 'Advanced AI insights',
            language === 'tr' ? 'ATS optimizasyonu' : 'ATS optimization',
            language === 'tr' ? 'Anahtar kelime analizi' : 'Keyword analysis',
            language === 'tr' ? 'Öncelikli destek' : 'Priority support',
          ],
        },
        plus: {
          name: 'Plus',
          price: 599,
          annualPrice: 5990,
          currency: '$',
          limit: language === 'tr' ? 'Ayda 1500 CV analizi' : '1500 CV analyses/month',
          features: [
            language === 'tr' ? 'Premium yapay zeka içgörüleri' : 'Premium AI insights',
            language === 'tr' ? 'Gelişmiş ATS optimizasyonu' : 'Advanced ATS optimization',
            language === 'tr' ? 'API erişimi' : 'API access',
            language === 'tr' ? '7/24 öncelikli destek' : '24/7 priority support',
          ],
        },
      },
      'interview-scheduler': {
        basic: {
          name: 'Basic',
          price: 499,
          annualPrice: 4990,
          currency: '$',
          limit: language === 'tr' ? 'Ayda 1500 dakika' : '1500 minutes/month',
          features: [
            language === 'tr' ? 'Gelişmiş NLP' : 'Advanced NLP',
            language === 'tr' ? 'Çok dilli destek' : 'Multi-language support',
            language === 'tr' ? 'Telefon entegrasyonu' : 'Phone integration',
            language === 'tr' ? 'Öncelikli destek' : 'Priority support',
          ],
        },
        plus: {
          name: 'Plus',
          price: 1499,
          annualPrice: 14990,
          currency: '$',
          limit: language === 'tr' ? 'Ayda 6000 dakika' : '6000 minutes/month',
          features: [
            language === 'tr' ? 'Premium NLP ve AI' : 'Premium NLP & AI',
            language === 'tr' ? 'Çok kanallı entegrasyon' : 'Omnichannel integration',
            language === 'tr' ? 'API erişimi' : 'API access',
            language === 'tr' ? '7/24 öncelikli destek' : '24/7 priority support',
          ],
        },
      },
      'sata-miner': {
        basic: {
          name: 'Basic',
          price: 400,
          annualPrice: 4000,
          currency: '$',
          limit: language === 'tr' ? 'Ayda 2000 veri kaydı' : '2000 data records/month',
          features: [
            language === 'tr' ? 'Gelişmiş veri çıkarma' : 'Advanced data extraction',
            language === 'tr' ? 'Çoklu kaynak desteği' : 'Multi-source support',
            language === 'tr' ? 'API erişimi' : 'API access',
            language === 'tr' ? 'Öncelikli destek' : 'Priority support',
          ],
        },
        plus: {
          name: 'Plus',
          price: 750,
          annualPrice: 7500,
          currency: '$',
          limit: language === 'tr' ? 'Ayda 5000 veri kaydı' : '5000 data records/month',
          features: [
            language === 'tr' ? 'Premium veri çıkarma' : 'Premium data extraction',
            language === 'tr' ? 'Yapay zekâ destekli analiz' : 'AI-powered analysis',
            language === 'tr' ? 'Özel entegrasyonlar' : 'Custom integrations',
            language === 'tr' ? '7/24 öncelikli destek' : '24/7 priority support',
          ],
        },
      },
      'savatar': {
        basic: {
          name: 'Basic',
          price: 299,
          annualPrice: 2990,
          currency: '$',
          limit: language === 'tr' ? 'Ayda 100 video' : '100 videos/month',
          features: [
            language === 'tr' ? '50+ hazır avatar' : '50+ pre-made avatars',
            language === 'tr' ? 'Gelişmiş video düzenleme' : 'Advanced video editing',
            language === 'tr' ? 'Ses klonlama' : 'Voice cloning',
            language === 'tr' ? 'Öncelikli destek' : 'Priority support',
          ],
        },
        plus: {
          name: 'Plus',
          price: 699,
          annualPrice: 6990,
          currency: '$',
          limit: language === 'tr' ? 'Ayda 500 video' : '500 videos/month',
          features: [
            language === 'tr' ? '240+ hazır avatar' : '240+ pre-made avatars',
            language === 'tr' ? 'Özel avatar oluşturma' : 'Custom avatar creation',
            language === 'tr' ? 'API erişimi' : 'API access',
            language === 'tr' ? '7/24 öncelikli destek' : '24/7 priority support',
          ],
        },
      },
      'saliytcs': {
        basic: {
          name: 'Basic',
          price: 199,
          annualPrice: 1990,
          currency: '$',
          limit: language === 'tr' ? 'Ayda 500 saat analiz' : '500 hours of analysis/month',
          features: [
            language === 'tr' ? 'Gelişmiş duygu analizi' : 'Advanced sentiment analysis',
            language === 'tr' ? 'Sosyal medya izleme' : 'Social media monitoring',
            language === 'tr' ? 'Dashboard ve grafikler' : 'Dashboard & charts',
            language === 'tr' ? 'Öncelikli destek' : 'Priority support',
          ],
        },
        plus: {
          name: 'Plus',
          price: 499,
          annualPrice: 4990,
          currency: '$',
          limit: language === 'tr' ? 'Ayda 2000 saat analiz' : '2000 hours of analysis/month',
          features: [
            language === 'tr' ? 'Premium AI analizi' : 'Premium AI analysis',
            language === 'tr' ? 'Öngörücü analitik' : 'Predictive analytics',
            language === 'tr' ? 'API erişimi' : 'API access',
            language === 'tr' ? '7/24 öncelikli destek' : '24/7 priority support',
          ],
        },
      },
    };

    return plans[selectedProduct] || plans['cv-analyzer'];
  };

  const planDetails = getPlanDetails();
  const plan = planDetails[selectedPlan as keyof typeof planDetails];

  if (!plan && !callbackToken) {
    navigate('/pricing');
    return null;
  }

  const getDisplayPrice = () => {
    if (!plan) return 0;
    return selectedBillingPeriod === 'annual' ? plan.annualPrice : plan.price;
  };

  const displayPrice = getDisplayPrice();

  const productNames: Record<string, string> = {
    'cv-analyzer': 'Sanalyzer',
    'interview-scheduler': 'SAI Agent',
    'sata-miner': 'SAtA Miner',
    'savatar': 'Savatar',
    'saliytcs': 'Saliytcs',
  };

  const handleStartPayment = async () => {
    if (!user || !plan) return;
    setError('');
    setPaymentStatus('loading');

    try {
      const session = await supabase.auth.getSession();
      const accessToken = session.data.session?.access_token;

      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/iyzico-checkout`;
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
          'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY,
        },
        body: JSON.stringify({
          plan: selectedPlan,
          product: selectedProduct,
          billingPeriod: selectedBillingPeriod,
          amount: displayPrice,
          currency: 'TRY',
          buyerName: user.user_metadata?.full_name?.split(' ')[0] || 'Ad',
          buyerSurname: user.user_metadata?.full_name?.split(' ').slice(1).join(' ') || 'Soyad',
          buyerEmail: user.email,
        }),
      });

      const data = await response.json();

      if (!response.ok || data.error) {
        throw new Error(data.errorMessage || data.error || 'Payment initialization failed');
      }

      if (data.checkoutFormContent && checkoutFormRef.current) {
        checkoutFormRef.current.innerHTML = '';

        const div = document.createElement('div');
        div.id = 'iyzipay-checkout-form';
        div.className = 'responsive';
        checkoutFormRef.current.appendChild(div);

        const scriptContent = data.checkoutFormContent;
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = scriptContent;

        const scripts = tempDiv.querySelectorAll('script');
        scripts.forEach((script) => {
          const newScript = document.createElement('script');
          if (script.src) {
            newScript.src = script.src;
          } else {
            newScript.textContent = script.textContent;
          }
          newScript.type = script.type || 'text/javascript';
          document.head.appendChild(newScript);
        });

        setPaymentStatus('form_ready');
      } else if (data.paymentPageUrl) {
        window.location.href = data.paymentPageUrl;
      }
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      setError(language === 'tr'
        ? `Ödeme işlemi başlatılamadı: ${errorMessage}`
        : `Failed to start payment: ${errorMessage}`
      );
      setPaymentStatus('idle');
    }
  };

  const content = {
    tr: {
      title: 'Ödeme Bilgileri',
      subtitle: 'Güvenli ödeme ile aboneliğinizi başlatın',
      backButton: 'Geri Dön',
      orderSummary: 'Sipariş Özeti',
      selectedPlan: 'Seçili Plan',
      billingCycle: 'Faturalama Dönemi',
      total: 'Toplam',
      securePayment: 'Güvenli Ödeme',
      securityNote: 'Ödeme bilgileriniz SSL şifreleme ile korunur',
      startPayment: 'Ödeme Formunu Aç',
      processing: 'Yükleniyor...',
      iyzicoNote: 'iyzico güvenli ödeme ağ geçidini kullanacaksınız',
      termsNote: 'Devam ederek, Hizmet Şartlarını ve Gizlilik Politikasını kabul etmiş olursunuz.',
      paymentSuccess: 'Ödeme Başarılı!',
      paymentSuccessDesc: 'Aboneliğiniz aktif edildi. Artık tüm özellikleri kullanabilirsiniz.',
      paymentFailed: 'Ödeme Başarısız',
      paymentFailedDesc: 'Ödemeniz işlenemedi. Lütfen tekrar deneyin veya farklı bir kart kullanın.',
      goToDashboard: 'Dashboard\'a Git',
      tryAgain: 'Tekrar Dene',
      monthly: 'Aylık',
      annual: 'Yıllık',
    },
    en: {
      title: 'Payment Information',
      subtitle: 'Start your subscription with secure payment',
      backButton: 'Go Back',
      orderSummary: 'Order Summary',
      selectedPlan: 'Selected Plan',
      billingCycle: 'Billing Cycle',
      total: 'Total',
      securePayment: 'Secure Payment',
      securityNote: 'Your payment information is protected with SSL encryption',
      startPayment: 'Open Payment Form',
      processing: 'Loading...',
      iyzicoNote: 'You will use iyzico secure payment gateway',
      termsNote: 'By continuing, you agree to our Terms of Service and Privacy Policy.',
      paymentSuccess: 'Payment Successful!',
      paymentSuccessDesc: 'Your subscription is now active. You can start using all features.',
      paymentFailed: 'Payment Failed',
      paymentFailedDesc: 'Your payment could not be processed. Please try again or use a different card.',
      goToDashboard: 'Go to Dashboard',
      tryAgain: 'Try Again',
      monthly: 'Monthly',
      annual: 'Annual',
    },
  };

  const t = content[language];

  if (paymentStatus === 'success') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-slate-100 flex items-center justify-center py-12 px-4">
        <div className="max-w-lg w-full bg-white rounded-2xl shadow-xl p-8 text-center">
          <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <CheckCircle className="w-10 h-10 text-green-600" />
          </div>
          <h1 className="text-3xl font-bold text-slate-900 mb-3">{t.paymentSuccess}</h1>
          <p className="text-slate-600 mb-8">{t.paymentSuccessDesc}</p>
          {paymentResult?.paymentId && (
            <p className="text-sm text-slate-500 mb-6">
              {language === 'tr' ? 'Ödeme ID' : 'Payment ID'}: {paymentResult.paymentId}
            </p>
          )}
          <button
            onClick={() => navigate('/dashboard')}
            className="w-full bg-gradient-to-r from-green-600 to-emerald-500 text-white py-4 rounded-xl font-semibold text-lg hover:from-green-700 hover:to-emerald-600 transition-all duration-200 shadow-lg"
          >
            {t.goToDashboard}
          </button>
          <div className="mt-6 flex justify-center">
            <img
              src="/iyzico_ile_ode_colored_horizontal.png"
              alt="iyzico ile Öde"
              className="h-8 object-contain"
            />
          </div>
        </div>
      </div>
    );
  }

  if (paymentStatus === 'failed' && callbackToken) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-slate-100 flex items-center justify-center py-12 px-4">
        <div className="max-w-lg w-full bg-white rounded-2xl shadow-xl p-8 text-center">
          <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <XCircle className="w-10 h-10 text-red-600" />
          </div>
          <h1 className="text-3xl font-bold text-slate-900 mb-3">{t.paymentFailed}</h1>
          <p className="text-slate-600 mb-4">{t.paymentFailedDesc}</p>
          {error && (
            <p className="text-sm text-red-600 mb-6">{error}</p>
          )}
          <button
            onClick={() => navigate(`/checkout?plan=${selectedPlan}&product=${selectedProduct}&billing=${selectedBillingPeriod}`)}
            className="w-full bg-gradient-to-r from-blue-600 to-cyan-500 text-white py-4 rounded-xl font-semibold text-lg hover:from-blue-700 hover:to-cyan-600 transition-all duration-200 shadow-lg"
          >
            {t.tryAgain}
          </button>
          <div className="mt-6 flex justify-center">
            <img
              src="/iyzico_ile_ode_colored_horizontal.png"
              alt="iyzico ile Öde"
              className="h-8 object-contain"
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-slate-100 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto">
        <Link
          to="/pricing"
          className="inline-flex items-center gap-2 text-slate-600 hover:text-slate-900 mb-8 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          {t.backButton}
        </Link>

        <div className="grid lg:grid-cols-2 gap-8">
          <div className="bg-white rounded-2xl shadow-xl p-8">
            <div className="flex justify-center mb-6">
              <img
                src={logoWebsite}
                alt="SAIPATH"
                className="h-16 w-auto"
              />
            </div>

            <div className="mb-8">
              <h1 className="text-3xl font-bold text-slate-900 mb-2">{t.title}</h1>
              <p className="text-slate-600">{t.subtitle}</p>
            </div>

            {error && (
              <div className="mb-6 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
                {error}
              </div>
            )}

            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-6">
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm text-blue-900 font-medium mb-1">{t.iyzicoNote}</p>
                  <p className="text-xs text-blue-700">{t.securityNote}</p>
                </div>
              </div>
            </div>

            {paymentStatus === 'form_ready' ? (
              <div ref={checkoutFormRef} className="min-h-[400px]" />
            ) : (
              <div className="space-y-6">
                <div className="bg-slate-50 rounded-xl p-6 border border-slate-200">
                  <div className="flex items-center justify-center gap-4 mb-4">
                    <img
                      src="/iyzico_ile_ode_colored_horizontal.png"
                      alt="iyzico ile Öde"
                      className="h-8 object-contain"
                    />
                  </div>
                  <div className="flex justify-center">
                    <img
                      src="/logo_band_colored@1X.png"
                      alt="iyzico payment methods"
                      className="h-5 object-contain"
                    />
                  </div>
                </div>

                <button
                  onClick={handleStartPayment}
                  disabled={paymentStatus === 'loading'}
                  className="w-full bg-gradient-to-r from-green-600 to-emerald-500 text-white py-4 rounded-xl font-semibold text-lg hover:from-green-700 hover:to-emerald-600 transition-all duration-200 shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {paymentStatus === 'loading' ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      {t.processing}
                    </>
                  ) : (
                    <>
                      <CreditCard className="w-5 h-5" />
                      {t.startPayment}
                    </>
                  )}
                </button>

                <p className="text-xs text-center text-slate-500">
                  {t.termsNote}
                </p>
              </div>
            )}

            <div ref={paymentStatus !== 'form_ready' ? undefined : checkoutFormRef} />
          </div>

          {plan && (
            <div className="space-y-6">
              <div className="bg-white rounded-2xl shadow-xl p-8">
                <h2 className="text-2xl font-bold text-slate-900 mb-6">{t.orderSummary}</h2>

                <div className="space-y-6">
                  <div className="border-b border-slate-200 pb-6">
                    <div className="flex items-start justify-between mb-4">
                      <div>
                        <p className="text-sm text-slate-600 mb-1">{t.selectedPlan}</p>
                        <p className="text-xl font-bold text-slate-900">{plan.name}</p>
                        <p className="text-sm text-slate-600 mt-1">
                          {productNames[selectedProduct] || selectedProduct}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-2xl font-bold text-slate-900">
                          {plan.currency}{displayPrice}
                        </p>
                        <p className="text-sm text-slate-600">
                          {selectedBillingPeriod === 'annual' ? t.annual : t.monthly}
                        </p>
                      </div>
                    </div>

                    <div className="bg-slate-50 rounded-lg p-4">
                      <p className="text-sm font-medium text-slate-700 mb-3">{plan.limit}</p>
                      <div className="space-y-2">
                        {plan.features.map((feature, index) => (
                          <div key={index} className="flex items-start gap-2">
                            <Check className="w-4 h-4 text-green-600 flex-shrink-0 mt-0.5" />
                            <span className="text-sm text-slate-600">{feature}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="flex justify-between text-slate-600">
                      <span>{language === 'tr' ? 'Ara Toplam' : 'Subtotal'}</span>
                      <span className="font-medium">{plan.currency}{displayPrice}</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>{language === 'tr' ? 'KDV (20%)' : 'VAT (20%)'}</span>
                      <span className="font-medium">{plan.currency}{(displayPrice * 0.2).toFixed(2)}</span>
                    </div>
                    <div className="border-t-2 border-slate-200 pt-3 flex justify-between items-center">
                      <span className="text-lg font-bold text-slate-900">{t.total}</span>
                      <span className="text-2xl font-bold text-green-600">
                        {plan.currency}{(displayPrice * 1.2).toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-gradient-to-br from-green-600 to-emerald-500 rounded-2xl p-6 text-white shadow-xl">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center flex-shrink-0">
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-bold text-lg mb-2">
                      {language === 'tr' ? '14 Gün Para İade Garantisi' : '14-Day Money-Back Guarantee'}
                    </h3>
                    <p className="text-green-50 text-sm">
                      {language === 'tr'
                        ? 'Hizmetimizden memnun kalmazsanız, 14 gün içinde iade talebinde bulunabilirsiniz.'
                        : "If you're not satisfied with our service, you can request a refund within 14 days."
                      }
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-slate-50 rounded-xl p-6 border border-slate-200">
                <div className="flex items-start gap-3">
                  <Lock className="w-5 h-5 text-slate-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-semibold text-slate-900 mb-2">
                      {language === 'tr' ? 'Güvenli Ödeme' : 'Secure Payment'}
                    </h4>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      {language === 'tr'
                        ? 'Tüm ödemeler iyzico tarafından güvenli bir şekilde işlenir. Kredi kartı bilgileriniz hiçbir zaman sunucularımızda saklanmaz.'
                        : 'All payments are securely processed by iyzico. Your credit card information is never stored on our servers.'
                      }
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
