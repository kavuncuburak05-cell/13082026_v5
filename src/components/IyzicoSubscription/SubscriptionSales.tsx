import { useState } from 'react';
import { callIyzico, isSuccess } from './api';
import {
  SectionCard, SubHeading, FieldLabel, Input, Select, Textarea,
  PrimaryButton, OutputPanel, Hint, PayLink,
} from './shared';

interface Props {
  planRef: string;
  onSubscriptionRef: (ref: string) => void;
  onCustomerRef: (ref: string) => void;
}

export function SubscriptionSales({ planRef, onSubscriptionRef, onCustomerRef }: Props) {
  const [subStatus, setSubStatus] = useState('ACTIVE');
  const [custName, setCustName] = useState('Ayse');
  const [custSurname, setCustSurname] = useState('Yilmaz');
  const [custEmail, setCustEmail] = useState('musteri@ornek.com');
  const [custGsm, setCustGsm] = useState('+905551112233');
  const [custTckn, setCustTckn] = useState('74300864791');
  const [custCity, setCustCity] = useState('Istanbul');
  const [custAddress, setCustAddress] = useState('Ornek Mah. Test Sok. No:1');

  const [cardName, setCardName] = useState('Test User');
  const [cardNumber, setCardNumber] = useState('5528790000000008');
  const [cardMm, setCardMm] = useState('12');
  const [cardYy, setCardYy] = useState('2030');
  const [cardCvc, setCardCvc] = useState('123');
  const [non3dOut, setNon3dOut] = useState<string | null>(null);
  const [non3dOk, setNon3dOk] = useState<boolean | undefined>();
  const [non3dLoading, setNon3dLoading] = useState(false);

  const [callbackUrl, setCallbackUrl] = useState('');
  const [checkoutLocale, setCheckoutLocale] = useState('tr');
  const [checkoutOut, setCheckoutOut] = useState<string | null>(null);
  const [checkoutOk, setCheckoutOk] = useState<boolean | undefined>();
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [payLink, setPayLink] = useState('');

  const [cfToken, setCfToken] = useState('');
  const [cfConv, setCfConv] = useState('');
  const [cfOut, setCfOut] = useState<string | null>(null);
  const [cfOk, setCfOk] = useState<boolean | undefined>();
  const [cfLoading, setCfLoading] = useState(false);

  const [existingCustRef, setExistingCustRef] = useState('');
  const [withCustOut, setWithCustOut] = useState<string | null>(null);
  const [withCustOk, setWithCustOk] = useState<boolean | undefined>();
  const [withCustLoading, setWithCustLoading] = useState(false);

  const buildCustomer = () => ({
    name: custName,
    surname: custSurname,
    email: custEmail,
    gsmNumber: custGsm,
    identityNumber: custTckn,
    billingAddress: {
      address: custAddress,
      zipCode: '34000',
      contactName: `${custName} ${custSurname}`.trim(),
      city: custCity,
      country: 'Turkiye',
    },
  });

  const fillSubRef = (data: Record<string, unknown>) => {
    if (data?.referenceCode) onSubscriptionRef(String(data.referenceCode));
    if (data?.customerReferenceCode) {
      onCustomerRef(String(data.customerReferenceCode));
      setExistingCustRef(String(data.customerReferenceCode));
    }
  };

  const handleNon3D = async () => {
    if (!planRef) return;
    setNon3dLoading(true);
    setNon3dOut(null);
    const result = await callIyzico('initSubscriptionNon3D', {
      pricingPlanReferenceCode: planRef,
      subscriptionInitialStatus: subStatus,
      customer: buildCustomer(),
      paymentCard: {
        cardHolderName: cardName,
        cardNumber: cardNumber.replace(/\s+/g, ''),
        expireMonth: cardMm,
        expireYear: cardYy,
        cvc: cardCvc,
      },
    });
    setNon3dOut(JSON.stringify(result, null, 2));
    setNon3dOk(isSuccess(result));
    if (isSuccess(result) && result.data) fillSubRef(result.data as Record<string, unknown>);
    setNon3dLoading(false);
  };

  const handleCheckout = async () => {
    if (!planRef || !callbackUrl) return;
    setCheckoutLoading(true);
    setCheckoutOut(null);
    setPayLink('');
    const result = await callIyzico('initSubscriptionCheckout', {
      pricingPlanReferenceCode: planRef,
      subscriptionInitialStatus: subStatus,
      callbackUrl,
      locale: checkoutLocale,
      customer: buildCustomer(),
    });
    setCheckoutOut(JSON.stringify(result, null, 2));
    setCheckoutOk(isSuccess(result));

    if (isSuccess(result)) {
      const d = (result.data || result) as Record<string, unknown>;
      const token = String(d.token || result.token || '');
      if (token) setCfToken(token);
      const url = String(d.paymentPageUrl || d.payWithIyzicoPageUrl || result.paymentPageUrl || '');
      if (url) {
        setPayLink(url);
      } else if (token) {
        setPayLink(`https://sandbox-cpp.iyzipay.com/?token=${encodeURIComponent(token)}`);
      }
    }
    setCheckoutLoading(false);
  };

  const handleCheckoutResult = async () => {
    if (!cfToken) return;
    setCfLoading(true);
    setCfOut(null);
    const result = await callIyzico('checkoutFormResult', { token: cfToken });
    setCfOut(JSON.stringify(result, null, 2));
    setCfOk(isSuccess(result));
    if (isSuccess(result) && result.data) fillSubRef(result.data as Record<string, unknown>);
    setCfLoading(false);
  };

  const handleWithCustomer = async () => {
    if (!planRef || !existingCustRef) return;
    setWithCustLoading(true);
    setWithCustOut(null);
    const result = await callIyzico('initSubscriptionWithCustomer', {
      pricingPlanReferenceCode: planRef,
      subscriptionInitialStatus: subStatus,
      customerReferenceCode: existingCustRef,
    });
    setWithCustOut(JSON.stringify(result, null, 2));
    setWithCustOk(isSuccess(result));
    if (isSuccess(result) && result.data) fillSubRef(result.data as Record<string, unknown>);
    setWithCustLoading(false);
  };

  return (
    <SectionCard step="3" title="Satis: abonelik baslatma">
      <Hint>
        Dokuman: <code className="text-[#b5b3a8]">POST /v2/subscription/initialize</code> (NON3D),{' '}
        <code className="text-[#b5b3a8]">POST /v2/subscription/checkoutform/initialize</code>,{' '}
        <code className="text-[#b5b3a8]">GET /v2/subscription/checkoutform/&#123;token&#125;</code>,{' '}
        <code className="text-[#b5b3a8]">POST /v2/subscription/initialize/with-customer</code>.{' '}
        <strong className="text-[#e8e6e1]">PENDING</strong> ile olusturulan abonelik odeme baslamaz. NON3D ve odeme formunda sandbox test karti kullanin.
      </Hint>

      <SubHeading>Ortak: musteri ve baslangic durumu</SubHeading>
      <Hint>NON3D ve iyzico odeme formu bu bilgileri paylasir. Plan kodu icin yukaridaki plan olustur veya plan-manage-ref.</Hint>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
        <div>
          <FieldLabel>subscriptionInitialStatus</FieldLabel>
          <Select value={subStatus} onChange={setSubStatus} options={[
            { value: 'ACTIVE', label: 'ACTIVE' },
            { value: 'PENDING', label: 'PENDING' },
          ]} />
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
        <div>
          <FieldLabel>Musteri ad</FieldLabel>
          <Input value={custName} onChange={setCustName} />
        </div>
        <div>
          <FieldLabel>Soyad</FieldLabel>
          <Input value={custSurname} onChange={setCustSurname} />
        </div>
        <div>
          <FieldLabel>E-posta</FieldLabel>
          <Input type="email" value={custEmail} onChange={setCustEmail} />
        </div>
        <div>
          <FieldLabel>GSM (+90...)</FieldLabel>
          <Input value={custGsm} onChange={setCustGsm} />
        </div>
        <div>
          <FieldLabel>T.C. kimlik (sandbox)</FieldLabel>
          <Input value={custTckn} onChange={setCustTckn} />
        </div>
        <div>
          <FieldLabel>Sehir</FieldLabel>
          <Input value={custCity} onChange={setCustCity} />
        </div>
      </div>
      <div className="mt-3">
        <FieldLabel>Fatura adresi</FieldLabel>
        <Textarea value={custAddress} onChange={setCustAddress} rows={2} />
      </div>

      <SubHeading>Abonelik baslatma (NON3D) <span className="inline-flex items-center px-1.5 py-0 text-[10px] font-bold tracking-wider uppercase bg-[#2e2e28] text-[#8a877c] rounded-sm ml-1">/v2/subscription/initialize</span></SubHeading>
      <Hint>Kendi odemenizeki kart alanlari; iyzico odeme formu kullanilmaz.</Hint>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
        <div>
          <FieldLabel>Kart uzerindeki isim</FieldLabel>
          <Input value={cardName} onChange={setCardName} placeholder="JOHN DOE" />
        </div>
        <div>
          <FieldLabel>Kart numarasi (sandbox)</FieldLabel>
          <Input value={cardNumber} onChange={setCardNumber} />
        </div>
        <div>
          <FieldLabel>Son kullanma (ay)</FieldLabel>
          <Input value={cardMm} onChange={setCardMm} maxLength={2} />
        </div>
        <div>
          <FieldLabel>Son kullanma (yil)</FieldLabel>
          <Input value={cardYy} onChange={setCardYy} maxLength={4} />
        </div>
        <div>
          <FieldLabel>CVC</FieldLabel>
          <Input value={cardCvc} onChange={setCardCvc} maxLength={4} />
        </div>
      </div>
      <div className="mt-3">
        <PrimaryButton onClick={handleNon3D} loading={non3dLoading} disabled={!planRef}>
          NON3D ile aboneligi baslat
        </PrimaryButton>
      </div>
      <OutputPanel data={non3dOut} ok={non3dOk} />

      <SubHeading>iyzico odeme formu <span className="inline-flex items-center px-1.5 py-0 text-[10px] font-bold tracking-wider uppercase bg-[#2e2e28] text-[#8a877c] rounded-sm ml-1">checkoutform/initialize</span></SubHeading>
      <Hint>
        <strong className="text-[#e8e6e1]">callbackUrl</strong> iyzico'nun cagirabileceyi, disaridan erisilen HTTPS olmali (yerel test icin ngrok). Donen{' '}
        <strong className="text-[#e8e6e1]">token</strong> asagidaki "form sonucu" alanina da yazilir.
      </Hint>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
        <div>
          <FieldLabel>callbackUrl</FieldLabel>
          <Input value={callbackUrl} onChange={setCallbackUrl} placeholder="https://siteniz.com/abonelik/callback" />
        </div>
        <div>
          <FieldLabel>locale (govde)</FieldLabel>
          <Select value={checkoutLocale} onChange={setCheckoutLocale} options={[
            { value: 'tr', label: 'tr' },
            { value: 'en', label: 'en' },
          ]} />
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <PrimaryButton onClick={handleCheckout} loading={checkoutLoading} disabled={!planRef || !callbackUrl}>
          Odeme sayfasini olustur
        </PrimaryButton>
        {payLink && (
          <PayLink href={payLink}>Odeme sayfasina git</PayLink>
        )}
      </div>
      <OutputPanel data={checkoutOut} ok={checkoutOk} />

      <SubHeading>Odeme formu sonucu <span className="inline-flex items-center px-1.5 py-0 text-[10px] font-bold tracking-wider uppercase bg-[#2e2e28] text-[#8a877c] rounded-sm ml-1">GET checkoutform/&#123;token&#125;</span></SubHeading>
      <Hint>Checkout tamamlandiktan sonra token ile abonelik sonucunu sorgulayin. Initialize yanitindaki token otomatik dolar.</Hint>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
        <div>
          <FieldLabel>token</FieldLabel>
          <Input value={cfToken} onChange={setCfToken} placeholder="checkoutform/initialize yanitindan" />
        </div>
        <div>
          <FieldLabel>conversationId (istege bagli)</FieldLabel>
          <Input value={cfConv} onChange={setCfConv} placeholder="Bos birakilabilir" />
        </div>
      </div>
      <div className="mt-3">
        <PrimaryButton onClick={handleCheckoutResult} loading={cfLoading} disabled={!cfToken}>
          Form sonucunu getir
        </PrimaryButton>
      </div>
      <OutputPanel data={cfOut} ok={cfOk} />

      <SubHeading>Mevcut musteri <span className="inline-flex items-center px-1.5 py-0 text-[10px] font-bold tracking-wider uppercase bg-[#2e2e28] text-[#8a877c] rounded-sm ml-1">initialize/with-customer</span></SubHeading>
      <Hint>Dokuman: Yalnizca halihazirda aktif aboneligi olan musteri icin customerReferenceCode ile yeni abonelik baslatilir.</Hint>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
        <div>
          <FieldLabel>customerReferenceCode</FieldLabel>
          <Input value={existingCustRef} onChange={setExistingCustRef} placeholder="Onceki abonelik yanitindan" />
        </div>
      </div>
      <div className="mt-3">
        <PrimaryButton onClick={handleWithCustomer} loading={withCustLoading} disabled={!planRef || !existingCustRef}>
          Mevcut musteri ile baslat
        </PrimaryButton>
      </div>
      <OutputPanel data={withCustOut} ok={withCustOk} />
    </SectionCard>
  );
}
