import { useState } from 'react';
import { callIyzico, isSuccess } from './api';
import {
  SectionCard, SubHeading, FieldLabel, Input, Select,
  PrimaryButton, DangerButton, OutputPanel, Hint, PayLink,
} from './shared';

interface Props {
  subscriptionRef: string;
  customerRef: string;
  onSubscriptionRef: (ref: string) => void;
}

export function SubscriptionOps({ subscriptionRef, customerRef, onSubscriptionRef }: Props) {
  const [subRef, setSubRef] = useState('');
  const [detailOut, setDetailOut] = useState<string | null>(null);
  const [detailOk, setDetailOk] = useState<boolean | undefined>();
  const [detailLoading, setDetailLoading] = useState(false);

  const [activateCancelOut, setActivateCancelOut] = useState<string | null>(null);
  const [activateCancelOk, setActivateCancelOk] = useState<boolean | undefined>();
  const [activateLoading, setActivateLoading] = useState(false);
  const [cancelLoading, setCancelLoading] = useState(false);

  const [retryRef, setRetryRef] = useState('');
  const [retryOut, setRetryOut] = useState<string | null>(null);
  const [retryOk, setRetryOk] = useState<boolean | undefined>();
  const [retryLoading, setRetryLoading] = useState(false);

  const [upNewPlan, setUpNewPlan] = useState('');
  const [upPeriod, setUpPeriod] = useState('NOW');
  const [upUseTrial, setUpUseTrial] = useState(false);
  const [upResetRecurrence, setUpResetRecurrence] = useState(false);
  const [upgradeOut, setUpgradeOut] = useState<string | null>(null);
  const [upgradeOk, setUpgradeOk] = useState<boolean | undefined>();
  const [upgradeLoading, setUpgradeLoading] = useState(false);

  const [cardCb, setCardCb] = useState('');
  const [cardCustRef, setCardCustRef] = useState('');
  const [cardSubRef, setCardSubRef] = useState('');
  const [cardLocale, setCardLocale] = useState('tr');
  const [cardOut, setCardOut] = useState<string | null>(null);
  const [cardOk, setCardOk] = useState<boolean | undefined>();
  const [cardLoading, setCardLoading] = useState(false);
  const [cardLink, setCardLink] = useState('');

  const effectiveRef = subRef || subscriptionRef;
  const effectiveCardCust = cardCustRef || customerRef;

  const handleDetail = async () => {
    if (!effectiveRef) return;
    setDetailLoading(true);
    setDetailOut(null);
    const result = await callIyzico('subscriptionDetail', { subscriptionReferenceCode: effectiveRef });
    setDetailOut(JSON.stringify(result, null, 2));
    setDetailOk(isSuccess(result));
    setDetailLoading(false);
  };

  const handleActivate = async () => {
    if (!effectiveRef) return;
    setActivateLoading(true);
    setActivateCancelOut(null);
    const result = await callIyzico('activateSubscription', { subscriptionReferenceCode: effectiveRef });
    setActivateCancelOut(JSON.stringify(result, null, 2));
    setActivateCancelOk(isSuccess(result));
    setActivateLoading(false);
  };

  const handleCancel = async () => {
    if (!effectiveRef) return;
    if (!window.confirm('Bu aboneligi iptal etmek istediginize emin misiniz?')) return;
    setCancelLoading(true);
    setActivateCancelOut(null);
    const result = await callIyzico('cancelSubscription', { subscriptionReferenceCode: effectiveRef });
    setActivateCancelOut(JSON.stringify(result, null, 2));
    setActivateCancelOk(isSuccess(result));
    setCancelLoading(false);
  };

  const handleRetry = async () => {
    if (!retryRef) return;
    setRetryLoading(true);
    setRetryOut(null);
    const result = await callIyzico('retryPayment', { referenceCode: retryRef });
    setRetryOut(JSON.stringify(result, null, 2));
    setRetryOk(isSuccess(result));
    setRetryLoading(false);
  };

  const handleUpgrade = async () => {
    if (!effectiveRef || !upNewPlan) return;
    setUpgradeLoading(true);
    setUpgradeOut(null);
    const result = await callIyzico('upgradeSubscription', {
      subscriptionReferenceCode: effectiveRef,
      newPricingPlanReferenceCode: upNewPlan,
      upgradePeriod: upPeriod,
      useTrial: upUseTrial,
      resetRecurrenceCount: upResetRecurrence,
    });
    setUpgradeOut(JSON.stringify(result, null, 2));
    setUpgradeOk(isSuccess(result));
    if (isSuccess(result) && result.data) {
      const d = result.data as Record<string, unknown>;
      if (d.referenceCode) onSubscriptionRef(String(d.referenceCode));
    }
    setUpgradeLoading(false);
  };

  const handleCardUpdate = async () => {
    if (!cardCb || !effectiveCardCust) return;
    setCardLoading(true);
    setCardOut(null);
    setCardLink('');
    const params: Record<string, unknown> = {
      callbackUrl: cardCb,
      customerReferenceCode: effectiveCardCust,
      locale: cardLocale,
    };
    const effCardSub = cardSubRef || effectiveRef;
    if (effCardSub) params.subscriptionReferenceCode = effCardSub;

    const result = await callIyzico('updateSubscriptionCard', params);
    setCardOut(JSON.stringify(result, null, 2));
    setCardOk(isSuccess(result));

    if (isSuccess(result)) {
      const d = (result.data || result) as Record<string, unknown>;
      const token = String(d.token || result.token || '');
      const url = String(d.paymentPageUrl || d.payWithIyzicoPageUrl || '');
      if (url) setCardLink(url);
      else if (token) setCardLink(`https://sandbox-cpp.iyzipay.com/?token=${encodeURIComponent(token)}`);
    }
    setCardLoading(false);
  };

  return (
    <SectionCard step="4" title="Abonelik islemleri">
      <Hint>
        Dokuman: <strong className="text-[#e8e6e1]">aktifestirme</strong> ve <strong className="text-[#e8e6e1]">iptal</strong> path'te subscriptionReferenceCode;{' '}
        <strong className="text-[#e8e6e1]">retry</strong> icin webhook'taki orderReferenceCode (govde referenceCode);{' '}
        <strong className="text-[#e8e6e1]">yukseltmede</strong> yeni plan ayni urun ve ayni paymentInterval / paymentIntervalCount olmali;{' '}
        <strong className="text-[#e8e6e1]">kart guncelleme</strong> yalnizca iyzico odeme formu (1 TL provizyon/iade).
      </Hint>

      <SubHeading>Ortak: abonelik referansi</SubHeading>
      <div className="mb-4">
        <FieldLabel>subscriptionReferenceCode</FieldLabel>
        <Input value={subRef} onChange={setSubRef} placeholder={subscriptionRef || 'NON3D veya checkout form sonucu data.referenceCode'} />
        <Hint>Adim 3'te basarili yanittaki otomatik dolar. Isterseniz elle yapistin.</Hint>
        {subscriptionRef && (
          <div className="mt-2 text-xs text-[#8a877c] bg-[#121210] px-3 py-1.5 rounded-sm border border-dashed border-[#2e2e28]">
            <span className="font-bold text-[#6a9f7c]">Otomatik ref:</span>{' '}
            <code>{subscriptionRef}</code>
          </div>
        )}
      </div>

      <SubHeading>Abonelik detayi <span className="inline-flex items-center px-1.5 py-0 text-[10px] font-bold tracking-wider uppercase bg-[#2e2e28] text-[#8a877c] rounded-sm ml-1">GET .../subscriptions/&#123;ref&#125;</span></SubHeading>
      <PrimaryButton onClick={handleDetail} loading={detailLoading} disabled={!effectiveRef}>
        Detayi getir
      </PrimaryButton>
      <OutputPanel data={detailOut} ok={detailOk} />

      <SubHeading>Aktifestirme / iptal</SubHeading>
      <Hint>Aktifestir: PENDING ile olusturulan abonelik. Iptal: aktif abonelik.</Hint>
      <div className="flex flex-wrap gap-3 mt-3">
        <PrimaryButton onClick={handleActivate} loading={activateLoading} disabled={!effectiveRef}>
          Aboneligi aktifestir
        </PrimaryButton>
        <DangerButton onClick={handleCancel} loading={cancelLoading} disabled={!effectiveRef}>
          Aboneligi iptal et
        </DangerButton>
      </div>
      <OutputPanel data={activateCancelOut} ok={activateCancelOk} />

      <SubHeading>Odeme tekrarlama (retry) <span className="inline-flex items-center px-1.5 py-0 text-[10px] font-bold tracking-wider uppercase bg-[#2e2e28] text-[#8a877c] rounded-sm ml-1">POST .../operation/retry</span></SubHeading>
      <Hint>Basarisiz periyot odemesinde webhook'taki orderReferenceCode degerini gonderin.</Hint>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
        <div>
          <FieldLabel>referenceCode (orderReferenceCode)</FieldLabel>
          <Input value={retryRef} onChange={setRetryRef} placeholder="Webhook'tan" />
        </div>
      </div>
      <div className="mt-3">
        <PrimaryButton onClick={handleRetry} loading={retryLoading} disabled={!retryRef}>
          Odemeyi yeniden dene
        </PrimaryButton>
      </div>
      <OutputPanel data={retryOut} ok={retryOk} />

      <SubHeading>Plan yukseltme <span className="inline-flex items-center px-1.5 py-0 text-[10px] font-bold tracking-wider uppercase bg-[#2e2e28] text-[#8a877c] rounded-sm ml-1">POST .../upgrade</span></SubHeading>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
        <div>
          <FieldLabel>newPricingPlanReferenceCode</FieldLabel>
          <Input value={upNewPlan} onChange={setUpNewPlan} placeholder="Ayni urun + ayni periyot araligi" />
        </div>
        <div>
          <FieldLabel>upgradePeriod</FieldLabel>
          <Select value={upPeriod} onChange={setUpPeriod} options={[
            { value: 'NOW', label: 'NOW' },
            { value: 'NEXT_PERIOD', label: 'NEXT_PERIOD' },
          ]} />
        </div>
        <label className="flex items-center gap-2 text-sm text-[#e8e6e1] cursor-pointer">
          <input type="checkbox" checked={upUseTrial} onChange={(e) => setUpUseTrial(e.target.checked)} className="accent-[#e07a5f]" />
          useTrial
        </label>
        <label className="flex items-center gap-2 text-sm text-[#e8e6e1] cursor-pointer">
          <input type="checkbox" checked={upResetRecurrence} onChange={(e) => setUpResetRecurrence(e.target.checked)} className="accent-[#e07a5f]" />
          resetRecurrenceCount
        </label>
      </div>
      <div className="mt-3">
        <PrimaryButton onClick={handleUpgrade} loading={upgradeLoading} disabled={!effectiveRef || !upNewPlan}>
          Yukselt
        </PrimaryButton>
      </div>
      <OutputPanel data={upgradeOut} ok={upgradeOk} />

      <SubHeading>Kart guncelleme (checkout form) <span className="inline-flex items-center px-1.5 py-0 text-[10px] font-bold tracking-wider uppercase bg-[#2e2e28] text-[#8a877c] rounded-sm ml-1">card-update/checkoutform/initialize</span></SubHeading>
      <Hint>Validasyon icin 1 TL alinir ve iade edilir. Donen token ile odeme sayfasi acilir.</Hint>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
        <div>
          <FieldLabel>callbackUrl</FieldLabel>
          <Input value={cardCb} onChange={setCardCb} placeholder="https://siteniz.com/kart/callback" />
        </div>
        <div>
          <FieldLabel>customerReferenceCode</FieldLabel>
          <Input value={cardCustRef} onChange={setCardCustRef} placeholder={customerRef || 'Musteri ref (Adim 3 ile doldurulabilir)'} />
        </div>
        <div>
          <FieldLabel>subscriptionReferenceCode <span className="text-[#8a877c] text-[10px]">(istege bagli)</span></FieldLabel>
          <Input value={cardSubRef} onChange={setCardSubRef} placeholder="Bos birakilabilir" />
        </div>
        <div>
          <FieldLabel>locale</FieldLabel>
          <Select value={cardLocale} onChange={setCardLocale} options={[
            { value: 'tr', label: 'tr' },
            { value: 'en', label: 'en' },
          ]} />
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <PrimaryButton onClick={handleCardUpdate} loading={cardLoading} disabled={!cardCb || !effectiveCardCust}>
          Kart guncelleme formunu olustur
        </PrimaryButton>
        {cardLink && (
          <PayLink href={cardLink}>Kart guncelleme sayfasi</PayLink>
        )}
      </div>
      <OutputPanel data={cardOut} ok={cardOk} />
    </SectionCard>
  );
}
