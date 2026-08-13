import { useState } from 'react';
import { callIyzico, isSuccess } from './api';
import {
  SectionCard, SubHeading, FieldLabel, Input,
  PrimaryButton, OutputPanel, Hint,
} from './shared';

interface Props {
  customerRef: string;
}

export function CustomerOps({ customerRef }: Props) {
  const [custRef, setCustRef] = useState('');
  const effectiveRef = custRef || customerRef;

  const [listPage, setListPage] = useState('1');
  const [listCount, setListCount] = useState('20');
  const [listOut, setListOut] = useState<string | null>(null);
  const [listOk, setListOk] = useState<boolean | undefined>();
  const [listLoading, setListLoading] = useState(false);

  const [detailOut, setDetailOut] = useState<string | null>(null);
  const [detailOk, setDetailOk] = useState<boolean | undefined>();
  const [detailLoading, setDetailLoading] = useState(false);

  const [cuName, setCuName] = useState('');
  const [cuSurname, setCuSurname] = useState('');
  const [cuEmail, setCuEmail] = useState('');
  const [cuGsm, setCuGsm] = useState('');
  const [cuTckn, setCuTckn] = useState('');
  const [cuBillAddr, setCuBillAddr] = useState('');
  const [cuBillZip, setCuBillZip] = useState('');
  const [cuBillContact, setCuBillContact] = useState('');
  const [cuBillCity, setCuBillCity] = useState('');
  const [cuBillDistrict, setCuBillDistrict] = useState('');
  const [cuBillCountry, setCuBillCountry] = useState('');
  const [cuShipAddr, setCuShipAddr] = useState('');
  const [cuShipZip, setCuShipZip] = useState('');
  const [cuShipContact, setCuShipContact] = useState('');
  const [cuShipCity, setCuShipCity] = useState('');
  const [cuShipDistrict, setCuShipDistrict] = useState('');
  const [cuShipCountry, setCuShipCountry] = useState('');
  const [updateOut, setUpdateOut] = useState<string | null>(null);
  const [updateOk, setUpdateOk] = useState<boolean | undefined>();
  const [updateLoading, setUpdateLoading] = useState(false);

  const handleList = async () => {
    setListLoading(true);
    setListOut(null);
    const result = await callIyzico('listCustomers', {
      page: Number(listPage),
      count: Number(listCount),
    });
    setListOut(JSON.stringify(result, null, 2));
    setListOk(isSuccess(result));
    setListLoading(false);
  };

  const handleDetail = async () => {
    if (!effectiveRef) return;
    setDetailLoading(true);
    setDetailOut(null);
    const result = await callIyzico('customerDetail', {
      customerReferenceCode: effectiveRef,
    });
    setDetailOut(JSON.stringify(result, null, 2));
    setDetailOk(isSuccess(result));
    setDetailLoading(false);
  };

  const handleUpdate = async () => {
    if (!effectiveRef) return;
    const body: Record<string, unknown> = { customerReferenceCode: effectiveRef };
    if (cuName.trim()) body.name = cuName.trim();
    if (cuSurname.trim()) body.surname = cuSurname.trim();
    if (cuEmail.trim()) body.email = cuEmail.trim();
    if (cuGsm.trim()) body.gsmNumber = cuGsm.trim();
    if (cuTckn.trim()) body.identityNumber = cuTckn.trim();

    const bill: Record<string, string> = {};
    if (cuBillAddr.trim()) bill.address = cuBillAddr.trim();
    if (cuBillZip.trim()) bill.zipCode = cuBillZip.trim();
    if (cuBillContact.trim()) bill.contactName = cuBillContact.trim();
    if (cuBillCity.trim()) bill.city = cuBillCity.trim();
    if (cuBillDistrict.trim()) bill.district = cuBillDistrict.trim();
    if (cuBillCountry.trim()) bill.country = cuBillCountry.trim();
    if (Object.keys(bill).length) body.billingAddress = bill;

    const ship: Record<string, string> = {};
    if (cuShipAddr.trim()) ship.address = cuShipAddr.trim();
    if (cuShipZip.trim()) ship.zipCode = cuShipZip.trim();
    if (cuShipContact.trim()) ship.contactName = cuShipContact.trim();
    if (cuShipCity.trim()) ship.city = cuShipCity.trim();
    if (cuShipDistrict.trim()) ship.district = cuShipDistrict.trim();
    if (cuShipCountry.trim()) ship.country = cuShipCountry.trim();
    if (Object.keys(ship).length) body.shippingAddress = ship;

    const hasFields = Object.keys(body).length > 1;
    if (!hasFields) {
      setUpdateOut(JSON.stringify({ error: 'En az bir alan doldurun' }, null, 2));
      setUpdateOk(false);
      return;
    }

    setUpdateLoading(true);
    setUpdateOut(null);
    const result = await callIyzico('updateCustomer', body);
    setUpdateOut(JSON.stringify(result, null, 2));
    setUpdateOk(isSuccess(result));
    setUpdateLoading(false);
  };

  return (
    <SectionCard step="5" title="Abone (musteri) islemleri">
      <Hint>
        Dokuman: <code className="text-[#b5b3a8]">GET /v2/subscription/customers</code> (sayfalama),{' '}
        <code className="text-[#b5b3a8]">GET /v2/subscription/customers/&#123;customerReferenceCode&#125;</code>,{' '}
        <code className="text-[#b5b3a8]">POST .../customers/&#123;customerReferenceCode&#125;</code> guncelleme - govde en az bir alan icermeli; yalnizca doldurdugunuz alanlar gonderilir.
      </Hint>

      <SubHeading>customerReferenceCode</SubHeading>
      <div className="mb-4">
        <FieldLabel>customerReferenceCode</FieldLabel>
        <Input value={custRef} onChange={setCustRef} placeholder={customerRef || 'Adim 3 yanitindan veya liste / detay'} />
        <Hint>Bosse "Mevcut musteri" alanindaki deger kullanilir (varsa).</Hint>
        {customerRef && (
          <div className="mt-2 text-xs text-[#8a877c] bg-[#121210] px-3 py-1.5 rounded-sm border border-dashed border-[#2e2e28]">
            <span className="font-bold text-[#6a9f7c]">Otomatik ref:</span>{' '}
            <code>{customerRef}</code>
          </div>
        )}
      </div>

      <SubHeading>Abone listeleme <span className="inline-flex items-center px-1.5 py-0 text-[10px] font-bold tracking-wider uppercase bg-[#2e2e28] text-[#8a877c] rounded-sm ml-1">GET .../customers</span></SubHeading>
      <div className="grid grid-cols-2 gap-3 mb-3">
        <div>
          <FieldLabel>page</FieldLabel>
          <Input type="number" value={listPage} onChange={setListPage} min="1" />
        </div>
        <div>
          <FieldLabel>count</FieldLabel>
          <Input type="number" value={listCount} onChange={setListCount} min="1" />
        </div>
      </div>
      <PrimaryButton onClick={handleList} loading={listLoading}>Listeyi getir</PrimaryButton>
      <OutputPanel data={listOut} ok={listOk} />

      <SubHeading>Abone detayi <span className="inline-flex items-center px-1.5 py-0 text-[10px] font-bold tracking-wider uppercase bg-[#2e2e28] text-[#8a877c] rounded-sm ml-1">GET .../customers/&#123;ref&#125;</span></SubHeading>
      <PrimaryButton onClick={handleDetail} loading={detailLoading} disabled={!effectiveRef}>
        Detayi getir
      </PrimaryButton>
      <OutputPanel data={detailOut} ok={detailOk} />

      <SubHeading>Abone guncelleme <span className="inline-flex items-center px-1.5 py-0 text-[10px] font-bold tracking-wider uppercase bg-[#2e2e28] text-[#8a877c] rounded-sm ml-1">POST .../customers/&#123;ref&#125;</span></SubHeading>
      <Hint>Fatura / kargo adresi: en az bir alt alan doldurulursa ilgili nesne gonderilir. Yalnizca degisecek alanlari doldurun; hepsi tek istekte birlestirilir.</Hint>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
        <div>
          <FieldLabel>name</FieldLabel>
          <Input value={cuName} onChange={setCuName} placeholder="Bos birakilabilir" />
        </div>
        <div>
          <FieldLabel>surname</FieldLabel>
          <Input value={cuSurname} onChange={setCuSurname} placeholder="Bos birakilabilir" />
        </div>
        <div>
          <FieldLabel>email</FieldLabel>
          <Input type="email" value={cuEmail} onChange={setCuEmail} placeholder="Bos birakilabilir" />
        </div>
        <div>
          <FieldLabel>gsmNumber (+90...)</FieldLabel>
          <Input value={cuGsm} onChange={setCuGsm} placeholder="+905551112233" />
        </div>
        <div>
          <FieldLabel>identityNumber</FieldLabel>
          <Input value={cuTckn} onChange={setCuTckn} placeholder="Bos birakilabilir" />
        </div>
      </div>

      <p className="text-xs font-bold text-[#8a877c] mt-5 mb-2">billingAddress</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <FieldLabel>address</FieldLabel>
          <Input value={cuBillAddr} onChange={setCuBillAddr} />
        </div>
        <div>
          <FieldLabel>zipCode</FieldLabel>
          <Input value={cuBillZip} onChange={setCuBillZip} />
        </div>
        <div>
          <FieldLabel>contactName</FieldLabel>
          <Input value={cuBillContact} onChange={setCuBillContact} />
        </div>
        <div>
          <FieldLabel>city</FieldLabel>
          <Input value={cuBillCity} onChange={setCuBillCity} />
        </div>
        <div>
          <FieldLabel>district</FieldLabel>
          <Input value={cuBillDistrict} onChange={setCuBillDistrict} placeholder="istege bagli" />
        </div>
        <div>
          <FieldLabel>country</FieldLabel>
          <Input value={cuBillCountry} onChange={setCuBillCountry} placeholder="Turkiye" />
        </div>
      </div>

      <p className="text-xs font-bold text-[#8a877c] mt-5 mb-2">shippingAddress (istege bagli)</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <FieldLabel>address</FieldLabel>
          <Input value={cuShipAddr} onChange={setCuShipAddr} />
        </div>
        <div>
          <FieldLabel>zipCode</FieldLabel>
          <Input value={cuShipZip} onChange={setCuShipZip} />
        </div>
        <div>
          <FieldLabel>contactName</FieldLabel>
          <Input value={cuShipContact} onChange={setCuShipContact} />
        </div>
        <div>
          <FieldLabel>city</FieldLabel>
          <Input value={cuShipCity} onChange={setCuShipCity} />
        </div>
        <div>
          <FieldLabel>district</FieldLabel>
          <Input value={cuShipDistrict} onChange={setCuShipDistrict} />
        </div>
        <div>
          <FieldLabel>country</FieldLabel>
          <Input value={cuShipCountry} onChange={setCuShipCountry} />
        </div>
      </div>

      <div className="mt-4">
        <PrimaryButton onClick={handleUpdate} loading={updateLoading} disabled={!effectiveRef}>
          Guncellemeyi gonder
        </PrimaryButton>
      </div>
      <OutputPanel data={updateOut} ok={updateOk} />
    </SectionCard>
  );
}
