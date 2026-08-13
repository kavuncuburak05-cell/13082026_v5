import { useState } from 'react';
import { callIyzico, isSuccess, findRef } from './api';
import {
  SectionCard, SubHeading, FieldLabel, Input, Textarea,
  PrimaryButton, DangerButton, OutputPanel, Callout, Hint, RefBadge,
} from './shared';

interface Props {
  productRef: string;
  onProductRefChange: (ref: string) => void;
}

export function ProductManagement({ productRef, onProductRefChange }: Props) {
  const [name, setName] = useState('Premium uyelik');
  const [desc, setDesc] = useState('Aylik erisim paketi');
  const [loading, setLoading] = useState(false);
  const [output, setOutput] = useState<string | null>(null);
  const [outputOk, setOutputOk] = useState<boolean | undefined>();

  const [manageRef, setManageRef] = useState('');
  const [updateName, setUpdateName] = useState('');
  const [updateDesc, setUpdateDesc] = useState('');
  const [updateOut, setUpdateOut] = useState<string | null>(null);
  const [updateOk, setUpdateOk] = useState<boolean | undefined>();
  const [updateLoading, setUpdateLoading] = useState(false);
  const [deleteOut, setDeleteOut] = useState<string | null>(null);
  const [deleteOk, setDeleteOk] = useState<boolean | undefined>();
  const [deleteLoading, setDeleteLoading] = useState(false);

  const effectiveManageRef = manageRef || productRef;

  const handleCreate = async () => {
    setLoading(true);
    setOutput(null);
    const result = await callIyzico('createProduct', { name, description: desc });
    setOutput(JSON.stringify(result, null, 2));

    if (isSuccess(result)) {
      setOutputOk(true);
      const ref = findRef(result, ['referenceCode', 'productReferenceCode']);
      if (ref) {
        onProductRefChange(ref);
        setManageRef(ref);
      }
    } else {
      setOutputOk(false);
    }
    setLoading(false);
  };

  const handleUpdate = async () => {
    if (!effectiveManageRef) return;
    if (!updateName || !updateDesc) return;
    setUpdateLoading(true);
    setUpdateOut(null);
    const result = await callIyzico('updateProduct', {
      productReferenceCode: effectiveManageRef,
      name: updateName,
      description: updateDesc,
    });
    setUpdateOut(JSON.stringify(result, null, 2));
    setUpdateOk(isSuccess(result));
    setUpdateLoading(false);
  };

  const handleDelete = async () => {
    if (!effectiveManageRef) return;
    if (!window.confirm('Bu urunu kalici olarak silmek istediginize emin misiniz?')) return;
    setDeleteLoading(true);
    setDeleteOut(null);
    const result = await callIyzico('deleteProduct', {
      productReferenceCode: effectiveManageRef,
    });
    setDeleteOut(JSON.stringify(result, null, 2));
    setDeleteOk(isSuccess(result));
    if (isSuccess(result) && effectiveManageRef === productRef) {
      onProductRefChange('');
      setManageRef('');
    }
    setDeleteLoading(false);
  };

  return (
    <>
      <SectionCard step="1" title="Urun olustur" badge="POST /v2/subscription/products">
        <Callout>
          <strong className="text-[#e07a5f]">errorCode 100001 / Sistem hatasi:</strong> Cogu sandbox uye isyerinde{' '}
          <strong className="text-[#e8e6e1]">abonelik (subscription) urunu</strong> varsayilan olarak kapalidir.
          Normal odeme calisir; bu uclar icin iyzico'nun hesabinizda aboneligi acmasi gerekir.{' '}
          <a
            href="mailto:entegrasyon@iyzico.com?subject=Sandbox%20abonelik%20API%20acma%20talebi"
            className="text-[#e07a5f] font-semibold border-b border-[#c4614a] hover:text-[#f0a090] transition-colors"
          >
            entegrasyon@iyzico.com
          </a>
        </Callout>

        <div className="grid grid-cols-1 gap-4">
          <div>
            <FieldLabel>Urun adi</FieldLabel>
            <Input value={name} onChange={setName} placeholder="Orn. Premium uyelik" />
          </div>
          <div>
            <FieldLabel>Aciklama</FieldLabel>
            <Textarea value={desc} onChange={setDesc} placeholder="Kisa aciklama" rows={2} />
          </div>
        </div>

        <div className="mt-4">
          <PrimaryButton onClick={handleCreate} loading={loading}>Urunu olustur</PrimaryButton>
        </div>

        <RefBadge label="Urun referansi" value={productRef} />
        <OutputPanel data={output} ok={outputOk} />
      </SectionCard>

      <SectionCard step="1b" title="Urun guncelle / sil" badge="POST / DELETE ...products/{ref}">
        <Hint>Dokumanla uyumlu: guncelleme govdede locale, conversationId, name, description. Silmede urune bagli plan olmamalidir.</Hint>

        <div className="mt-3">
          <FieldLabel>Urun referans kodu <span className="inline-flex items-center px-1.5 py-0 text-[10px] font-bold tracking-wider uppercase bg-[#2e2e28] text-[#8a877c] rounded-sm ml-1">productReferenceCode</span></FieldLabel>
          <Input
            value={manageRef}
            onChange={setManageRef}
            placeholder={productRef || 'Urun referans kodunu girin'}
          />
          <Hint>Bos birakirsaniz en son "Urun olustur" ile gelen referans kullanilir.</Hint>
        </div>

        <SubHeading>Urun guncelleme</SubHeading>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <FieldLabel>Yeni urun adi</FieldLabel>
            <Input value={updateName} onChange={setUpdateName} placeholder="Guncel ad" />
          </div>
          <div>
            <FieldLabel>Yeni aciklama</FieldLabel>
            <Textarea value={updateDesc} onChange={setUpdateDesc} placeholder="Yeni aciklama" rows={2} />
          </div>
        </div>
        <div className="mt-3">
          <PrimaryButton
            onClick={handleUpdate}
            loading={updateLoading}
            disabled={!effectiveManageRef || !updateName || !updateDesc}
          >
            Urunu guncelle
          </PrimaryButton>
        </div>
        <OutputPanel data={updateOut} ok={updateOk} />

        <SubHeading>Urun silme</SubHeading>
        <Hint>Plan bagliysa iyzico silmeye izin vermez.</Hint>
        <div className="mt-3">
          <DangerButton
            onClick={handleDelete}
            loading={deleteLoading}
            disabled={!effectiveManageRef}
          >
            Urunu kalici olarak sil
          </DangerButton>
        </div>
        <OutputPanel data={deleteOut} ok={deleteOk} />
      </SectionCard>
    </>
  );
}
