import { useState } from 'react';
import { ProductStats } from './ProductStats';
import { ProductManagement } from './ProductManagement';
import { PlanManagement } from './PlanManagement';
import { SubscriptionSales } from './SubscriptionSales';
import { SubscriptionOps } from './SubscriptionOps';
import { CustomerOps } from './CustomerOps';

export function IyzicoSubscriptionManagement() {
  const [productRef, setProductRef] = useState('');
  const [planRef, setPlanRef] = useState('');
  const [subscriptionRef, setSubscriptionRef] = useState('');
  const [customerRef, setCustomerRef] = useState('');

  return (
    <div
      className="min-h-screen"
      style={{
        background: '#121210',
        fontFamily: "'DM Sans', system-ui, sans-serif",
      }}
    >
      <div className="max-w-3xl mx-auto px-4 py-12 sm:px-6">
        <header className="mb-10 text-center">
          <h1
            className="text-3xl sm:text-4xl font-bold tracking-tight text-[#e8e6e1] mb-3"
            style={{ fontFamily: "'Fraunces', serif" }}
          >
            Abonelik magazasi
          </h1>
          <p className="text-sm leading-relaxed text-[#8a877c] max-w-xl mx-auto">
            iyzico abonelik API'si: urunleri ve abone sayilarini ozetleyebilir, urun ve plan olusturabilir,
            NON3D / checkout form ile satis yapabilir, abonelikleri yonetebilir ve musteri islemlerini gerceklestirebilirsiniz.
          </p>
        </header>

        <div className="space-y-10">
          <ProductStats />

          <ProductManagement
            productRef={productRef}
            onProductRefChange={setProductRef}
          />

          <PlanManagement
            productRef={productRef}
            planRef={planRef}
            onPlanRefChange={setPlanRef}
          />

          <SubscriptionSales
            planRef={planRef}
            onSubscriptionRef={setSubscriptionRef}
            onCustomerRef={setCustomerRef}
          />

          <SubscriptionOps
            subscriptionRef={subscriptionRef}
            customerRef={customerRef}
            onSubscriptionRef={setSubscriptionRef}
          />

          <CustomerOps customerRef={customerRef} />
        </div>

        <footer className="mt-14 pt-6 border-t border-[#2e2e28] text-center">
          <p className="text-xs text-[#5a5850]">
            iyzico Subscription API v2 &mdash; sandbox & production
          </p>
        </footer>
      </div>
    </div>
  );
}
