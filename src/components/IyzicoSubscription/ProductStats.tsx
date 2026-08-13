import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { callIyzico, extractItems } from './api';
import { SectionCard, PrimaryButton, OutputPanel, Select } from './shared';

interface ProductRow {
  name: string;
  ref: string;
  count: number;
}

export function ProductStats() {
  const [rows, setRows] = useState<ProductRow[]>([]);
  const [meta, setMeta] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeOnly, setActiveOnly] = useState(true);
  const [pageSize, setPageSize] = useState('50');
  const [output, setOutput] = useState<string | null>(null);
  const [outputOk, setOutputOk] = useState<boolean | undefined>();

  const loadStats = async () => {
    setLoading(true);
    setMeta('Yukleniyor...');
    setRows([]);
    setOutput(null);

    try {
      const allProducts: Record<string, unknown>[] = [];
      let page = 1;
      let pageCount = 1;

      do {
        const res = await callIyzico('listProducts', { page, count: Number(pageSize) });
        if (res.status !== 'success') throw new Error(res.errorMessage || res.error || 'Urun listesi alinamadi');
        const items = extractItems(res) as Record<string, unknown>[];
        allProducts.push(...items);
        pageCount = Math.max(1, Number((res.data as Record<string, unknown>)?.pageCount) || 1);
        page++;
      } while (page <= pageCount && page <= 50);

      const productMap = new Map<string, string>();
      for (const p of allProducts) {
        const ref = String(p.referenceCode || p.productReferenceCode || '');
        const name = String(p.name || '(Isimsiz)');
        if (ref) productMap.set(ref, name);
      }

      const allSubs: Record<string, unknown>[] = [];
      page = 1;
      pageCount = 1;

      do {
        const params: Record<string, unknown> = { page, count: Number(pageSize), locale: 'tr' };
        if (activeOnly) params.subscriptionStatus = 'ACTIVE';
        const res = await callIyzico('searchSubscriptions', params);
        if (res.status !== 'success') throw new Error(res.errorMessage || res.error || 'Abonelik araması basarisiz');
        const items = extractItems(res) as Record<string, unknown>[];
        allSubs.push(...items);
        pageCount = Math.max(1, Number((res.data as Record<string, unknown>)?.pageCount) || 1);
        page++;
      } while (page <= pageCount && page <= 50);

      const counts = new Map<string, number>();
      for (const s of allSubs) {
        const pref = String(s.productReferenceCode || '');
        if (pref) counts.set(pref, (counts.get(pref) || 0) + 1);
      }

      const result: ProductRow[] = [];
      const sorted = [...productMap.entries()].sort((a, b) => a[1].localeCompare(b[1], 'tr'));
      for (const [ref, name] of sorted) {
        result.push({ name, ref, count: counts.get(ref) || 0 });
      }

      setRows(result);
      const mode = activeOnly ? 'ACTIVE' : 'tum durumlar';
      setMeta(`Urun: ${productMap.size} | Abonelik: ${allSubs.length} (${mode})`);
      setOutput(JSON.stringify({ totalProducts: productMap.size, totalSubscriptions: allSubs.length }, null, 2));
      setOutputOk(true);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setMeta('Hata: ' + msg);
      setOutput(JSON.stringify({ error: msg }, null, 2));
      setOutputOk(false);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SectionCard step="Ozet" title="Urunler ve abone sayisi" badge="GET products + search subscriptions" defaultOpen>
      <p className="text-xs text-[#8a877c] mb-3 leading-relaxed">
        iyzico panelindeki abonelik urunleri listelenir; abonelik kayitlari sectiginiz kritere gore sayfalanir ve{' '}
        <strong className="text-[#e8e6e1]">urun referansina</strong> gore gruplanir. Varsayilan: yalnizca{' '}
        <strong className="text-[#e8e6e1]">ACTIVE</strong> abonelikler.
      </p>

      <div className="flex flex-wrap items-center gap-4 mb-4">
        <PrimaryButton onClick={loadStats} loading={loading}>
          <span className="flex items-center gap-1.5">
            <RefreshCw className="w-3.5 h-3.5" />
            Tabloyu yenile
          </span>
        </PrimaryButton>

        <label className="flex items-center gap-2 text-sm text-[#e8e6e1] cursor-pointer">
          <input
            type="checkbox"
            checked={activeOnly}
            onChange={(e) => setActiveOnly(e.target.checked)}
            className="rounded-sm border-[#2e2e28] accent-[#e07a5f]"
          />
          Sadece ACTIVE abonelikleri say
        </label>

        <div className="flex items-center gap-2">
          <span className="text-xs text-[#8a877c]">Sayfa boyutu</span>
          <Select
            value={pageSize}
            onChange={setPageSize}
            options={[
              { value: '20', label: '20' },
              { value: '50', label: '50' },
              { value: '100', label: '100' },
            ]}
            className="!w-20"
          />
        </div>
      </div>

      {meta && <p className="text-xs text-[#8a877c] font-medium mb-3">{meta}</p>}

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr>
              <th className="border border-[#2e2e28] px-3 py-2.5 text-left text-[#8a877c] font-semibold bg-black/20">Urun</th>
              <th className="border border-[#2e2e28] px-3 py-2.5 text-left text-[#8a877c] font-semibold bg-black/20">Referans</th>
              <th className="border border-[#2e2e28] px-3 py-2.5 text-right text-[#8a877c] font-semibold bg-black/20">Abonelik adedi</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={3} className="border border-[#2e2e28] px-4 py-8 text-center text-[#8a877c] text-sm">
                  {loading ? 'Yukleniyor...' : 'Henuz yuklenmedi'}
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.ref} className="hover:bg-[rgba(224,122,95,0.06)] transition-colors">
                  <td className="border border-[#2e2e28] px-3 py-2.5 text-[#e8e6e1]">{r.name}</td>
                  <td className="border border-[#2e2e28] px-3 py-2.5">
                    <code className="text-xs text-[#8a877c]">{r.ref}</code>
                  </td>
                  <td className="border border-[#2e2e28] px-3 py-2.5 text-right font-semibold text-[#6a9f7c] tabular-nums">{r.count}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <OutputPanel data={output} ok={outputOk} />
    </SectionCard>
  );
}
