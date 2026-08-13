import { useState } from 'react';
import { callIyzico, isSuccess, extractItems, findRef } from './api';
import {
  SectionCard, SubHeading, FieldLabel, Input, Select,
  PrimaryButton, DangerButton, OutputPanel, Hint, RefBadge,
} from './shared';

interface Props {
  productRef: string;
  planRef: string;
  onPlanRefChange: (ref: string) => void;
}

export function PlanManagement({ productRef, planRef, onPlanRefChange }: Props) {
  const [planName, setPlanName] = useState('Aylik Plan');
  const [price, setPrice] = useState('99.99');
  const [currency, setCurrency] = useState('TRY');
  const [interval, setInterval] = useState('MONTHLY');
  const [intervalCount, setIntervalCount] = useState('1');
  const [paymentType, setPaymentType] = useState('RECURRING');
  const [trial, setTrial] = useState('0');
  const [recurrence, setRecurrence] = useState('12');
  const [createOut, setCreateOut] = useState<string | null>(null);
  const [createOk, setCreateOk] = useState<boolean | undefined>();
  const [createLoading, setCreateLoading] = useState(false);

  const [listPage, setListPage] = useState('1');
  const [listCount, setListCount] = useState('20');
  const [listRows, setListRows] = useState<Record<string, unknown>[]>([]);
  const [listOut, setListOut] = useState<string | null>(null);
  const [listOk, setListOk] = useState<boolean | undefined>();
  const [listLoading, setListLoading] = useState(false);

  const [manageRef, setManageRef] = useState('');
  const [detailOut, setDetailOut] = useState<string | null>(null);
  const [detailOk, setDetailOk] = useState<boolean | undefined>();
  const [detailLoading, setDetailLoading] = useState(false);

  const [updName, setUpdName] = useState('');
  const [updTrial, setUpdTrial] = useState('5');
  const [updateOut, setUpdateOut] = useState<string | null>(null);
  const [updateOk, setUpdateOk] = useState<boolean | undefined>();
  const [updateLoading, setUpdateLoading] = useState(false);

  const [deleteOut, setDeleteOut] = useState<string | null>(null);
  const [deleteOk, setDeleteOk] = useState<boolean | undefined>();
  const [deleteLoading, setDeleteLoading] = useState(false);

  const effectivePlanRef = manageRef || planRef;

  const handleCreatePlan = async () => {
    if (!productRef) return;
    setCreateLoading(true);
    setCreateOut(null);
    const params: Record<string, unknown> = {
      productReferenceCode: productRef,
      name: planName,
      price: Number(price),
      currencyCode: currency,
      paymentInterval: interval,
      paymentIntervalCount: Number(intervalCount),
      planPaymentType: paymentType,
      trialPeriodDays: Number(trial),
    };
    if (recurrence.trim()) params.recurrenceCount = Number(recurrence);
    const result = await callIyzico('createPlan', params);
    setCreateOut(JSON.stringify(result, null, 2));
    setCreateOk(isSuccess(result));
    if (isSuccess(result)) {
      const ref = findRef(result, ['referenceCode', 'pricingPlanReferenceCode']);
      if (ref) {
        onPlanRefChange(ref);
        setManageRef(ref);
      }
    }
    setCreateLoading(false);
  };

  const handleListPlans = async () => {
    if (!productRef) return;
    setListLoading(true);
    setListOut(null);
    setListRows([]);
    const result = await callIyzico('listPlans', {
      productReferenceCode: productRef,
      page: Number(listPage),
      count: Number(listCount),
    });
    setListOut(JSON.stringify(result, null, 2));
    setListOk(isSuccess(result));
    if (isSuccess(result)) {
      setListRows(extractItems(result) as Record<string, unknown>[]);
    }
    setListLoading(false);
  };

  const handlePlanDetail = async () => {
    if (!effectivePlanRef) return;
    setDetailLoading(true);
    setDetailOut(null);
    const result = await callIyzico('planDetail', {
      pricingPlanReferenceCode: effectivePlanRef,
    });
    setDetailOut(JSON.stringify(result, null, 2));
    setDetailOk(isSuccess(result));
    setDetailLoading(false);
  };

  const handleUpdatePlan = async () => {
    if (!effectivePlanRef || !updName) return;
    setUpdateLoading(true);
    setUpdateOut(null);
    const result = await callIyzico('updatePlan', {
      pricingPlanReferenceCode: effectivePlanRef,
      name: updName,
      trialPeriodDays: Number(updTrial),
    });
    setUpdateOut(JSON.stringify(result, null, 2));
    setUpdateOk(isSuccess(result));
    setUpdateLoading(false);
  };

  const handleDeletePlan = async () => {
    if (!effectivePlanRef) return;
    if (!window.confirm('Bu odeme planini silmek istediginize emin misiniz?')) return;
    setDeleteLoading(true);
    setDeleteOut(null);
    const result = await callIyzico('deletePlan', {
      pricingPlanReferenceCode: effectivePlanRef,
    });
    setDeleteOut(JSON.stringify(result, null, 2));
    setDeleteOk(isSuccess(result));
    if (isSuccess(result) && effectivePlanRef === planRef) {
      onPlanRefChange('');
      setManageRef('');
    }
    setDeleteLoading(false);
  };

  return (
    <SectionCard step="2" title="Odeme plani (pricing plan)" badge="v2/subscription/...">
      <Hint>Urun kodu: son olusturulan urun veya "Urun guncelle / sil" bolumundeki referans. Dokumandaki alan adlari ve uclar kullanilir.</Hint>

      <SubHeading>Odeme plani olusturma</SubHeading>
      <Hint>
        <code className="text-[#b5b3a8]">POST /v2/subscription/products/&#123;productReferenceCode&#125;/pricing-plans</code> - govde: locale, conversationId, name, price, currencyCode, paymentInterval, planPaymentType, paymentIntervalCount, trialPeriodDays, recurrenceCount (istege bagli).
      </Hint>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
        <div>
          <FieldLabel>name</FieldLabel>
          <Input value={planName} onChange={setPlanName} />
        </div>
        <div>
          <FieldLabel>price</FieldLabel>
          <Input type="number" value={price} onChange={setPrice} min="0.01" step="0.01" />
        </div>
        <div>
          <FieldLabel>currencyCode</FieldLabel>
          <Select value={currency} onChange={setCurrency} options={[
            { value: 'TRY', label: 'TRY' },
            { value: 'USD', label: 'USD' },
            { value: 'EUR', label: 'EUR' },
          ]} />
        </div>
        <div>
          <FieldLabel>paymentInterval</FieldLabel>
          <Select value={interval} onChange={setInterval} options={[
            { value: 'DAILY', label: 'DAILY' },
            { value: 'WEEKLY', label: 'WEEKLY' },
            { value: 'MONTHLY', label: 'MONTHLY' },
            { value: 'YEARLY', label: 'YEARLY' },
          ]} />
        </div>
        <div>
          <FieldLabel>paymentIntervalCount</FieldLabel>
          <Input type="number" value={intervalCount} onChange={setIntervalCount} min="1" />
          <Hint>Orn. 2 + WEEKLY = 2 haftada bir</Hint>
        </div>
        <div>
          <FieldLabel>planPaymentType</FieldLabel>
          <Select value={paymentType} onChange={setPaymentType} options={[
            { value: 'RECURRING', label: 'RECURRING' },
          ]} />
        </div>
        <div>
          <FieldLabel>trialPeriodDays</FieldLabel>
          <Input type="number" value={trial} onChange={setTrial} min="0" />
        </div>
        <div>
          <FieldLabel>recurrenceCount</FieldLabel>
          <Input type="number" value={recurrence} onChange={setRecurrence} min="1" placeholder="Bos = suresiz" />
          <Hint>Bos birakirsaniz gonderilmez (iptale kadar surer).</Hint>
        </div>
      </div>
      <div className="mt-3">
        <PrimaryButton onClick={handleCreatePlan} loading={createLoading} disabled={!productRef}>
          Plan olustur
        </PrimaryButton>
        {!productRef && <Hint>Once bir urun olusturun veya referans kodu girin.</Hint>}
      </div>
      <OutputPanel data={createOut} ok={createOk} />

      <SubHeading>Planlari listele</SubHeading>
      <Hint>
        <code className="text-[#b5b3a8]">GET .../products/&#123;productReferenceCode&#125;/pricing-plans?page=&count=</code>
      </Hint>
      <div className="grid grid-cols-2 gap-3 mt-3 mb-3">
        <div>
          <FieldLabel>page</FieldLabel>
          <Input type="number" value={listPage} onChange={setListPage} min="1" />
        </div>
        <div>
          <FieldLabel>count</FieldLabel>
          <Input type="number" value={listCount} onChange={setListCount} min="1" />
        </div>
      </div>
      <PrimaryButton onClick={handleListPlans} loading={listLoading} disabled={!productRef}>
        Planlari listele
      </PrimaryButton>

      {listRows.length > 0 && (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                <th className="border border-[#2e2e28] px-3 py-2.5 text-left text-[#8a877c] font-semibold bg-black/20">Ad</th>
                <th className="border border-[#2e2e28] px-3 py-2.5 text-left text-[#8a877c] font-semibold bg-black/20">referenceCode</th>
                <th className="border border-[#2e2e28] px-3 py-2.5 text-right text-[#8a877c] font-semibold bg-black/20">Fiyat</th>
                <th className="border border-[#2e2e28] px-3 py-2.5 text-left text-[#8a877c] font-semibold bg-black/20">Periyot</th>
                <th className="border border-[#2e2e28] px-3 py-2.5 text-left text-[#8a877c] font-semibold bg-black/20">Durum</th>
              </tr>
            </thead>
            <tbody>
              {listRows.map((r, i) => (
                <tr key={i} className="hover:bg-[rgba(224,122,95,0.06)] transition-colors">
                  <td className="border border-[#2e2e28] px-3 py-2.5 text-[#e8e6e1] font-medium">{String(r.name || '-')}</td>
                  <td className="border border-[#2e2e28] px-3 py-2.5">
                    <code className="text-xs text-[#8a877c]">{String(r.referenceCode || '')}</code>
                  </td>
                  <td className="border border-[#2e2e28] px-3 py-2.5 text-right font-semibold text-[#6a9f7c] tabular-nums">
                    {String(r.price ?? '-')} {String(r.currencyCode || '')}
                  </td>
                  <td className="border border-[#2e2e28] px-3 py-2.5 text-[#e8e6e1]">
                    {String(r.paymentInterval || '')}
                    {r.paymentIntervalCount ? ` x${r.paymentIntervalCount}` : ''}
                  </td>
                  <td className="border border-[#2e2e28] px-3 py-2.5 text-[#e8e6e1]">{String(r.status || '-')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <OutputPanel data={listOut} ok={listOk} />

      <SubHeading>Plan detayi</SubHeading>
      <Hint>
        <code className="text-[#b5b3a8]">GET /v2/subscription/pricing-plans/&#123;pricingPlanReferenceCode&#125;</code>
      </Hint>
      <div className="mt-3 mb-3">
        <FieldLabel>pricingPlanReferenceCode</FieldLabel>
        <Input value={manageRef} onChange={setManageRef} placeholder={planRef || 'Plan referans kodu'} />
        <Hint>Plan olusturunca otomatik dolar; elle de girebilirsiniz.</Hint>
      </div>

      <PrimaryButton onClick={handlePlanDetail} loading={detailLoading} disabled={!effectivePlanRef}>
        Plan detayini getir
      </PrimaryButton>
      <OutputPanel data={detailOut} ok={detailOk} />

      <SubHeading>Plan guncelleme</SubHeading>
      <Hint>
        Sadece <code className="text-[#b5b3a8]">name</code> ve <code className="text-[#b5b3a8]">trialPeriodDays</code>.{' '}
        <code className="text-[#b5b3a8]">POST /v2/subscription/pricing-plans/&#123;pricingPlanReferenceCode&#125;</code>
      </Hint>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
        <div>
          <FieldLabel>name</FieldLabel>
          <Input value={updName} onChange={setUpdName} placeholder="Guncel Plan" />
        </div>
        <div>
          <FieldLabel>trialPeriodDays</FieldLabel>
          <Input type="number" value={updTrial} onChange={setUpdTrial} min="0" />
        </div>
      </div>
      <div className="mt-3">
        <PrimaryButton onClick={handleUpdatePlan} loading={updateLoading} disabled={!effectivePlanRef || !updName}>
          Plani guncelle
        </PrimaryButton>
      </div>
      <OutputPanel data={updateOut} ok={updateOk} />

      <SubHeading>Plan silme</SubHeading>
      <Hint>
        <code className="text-[#b5b3a8]">DELETE /v2/subscription/pricing-plans/&#123;pricingPlanReferenceCode&#125;</code> - aktif aboneligi olan plan silinmez.
      </Hint>
      <div className="mt-3">
        <DangerButton onClick={handleDeletePlan} loading={deleteLoading} disabled={!effectivePlanRef}>
          Plani sil
        </DangerButton>
      </div>
      <RefBadge label="Son plan referansi" value={planRef} />
      <OutputPanel data={deleteOut} ok={deleteOk} />
    </SectionCard>
  );
}
