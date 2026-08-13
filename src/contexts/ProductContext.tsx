import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from './AuthContext';

export type ProductType = 'Sanalyzer' | 'Sata Miner' | 'Savatar' | 'SAForce' | 'SaiPlay' | 'Sanormaliz' | 'SaRecorder';

interface ModulePermissions {
  module_sanalyzer: boolean;
  module_savatar: boolean;
  module_sai_agent: boolean;
  module_saforce: boolean;
  module_sata_miner: boolean;
  module_saliytcs: boolean;
  module_roleplay: boolean;
  module_sanormalizasyon: boolean;
  module_sarecorder: boolean;
}

interface ProductContextType {
  selectedProduct: ProductType;
  setSelectedProduct: (product: ProductType) => void;
  modulePermissions: ModulePermissions | null;
  loadingPermissions: boolean;
}

const ProductContext = createContext<ProductContextType | undefined>(undefined);

const moduleToProduct: { key: keyof ModulePermissions; product: ProductType }[] = [
  { key: 'module_sanalyzer', product: 'Sanalyzer' },
  { key: 'module_saforce', product: 'SAForce' },
  { key: 'module_roleplay', product: 'SaiPlay' },
  { key: 'module_sata_miner', product: 'Sata Miner' },
  { key: 'module_savatar', product: 'Savatar' },
  { key: 'module_sanormalizasyon', product: 'Sanormaliz' },
  { key: 'module_sarecorder', product: 'SaRecorder' },
];

export function ProductProvider({ children }: { children: ReactNode }) {
  const [selectedProduct, setSelectedProduct] = useState<ProductType>('Sanalyzer');
  const [modulePermissions, setModulePermissions] = useState<ModulePermissions | null>(null);
  const [loadingPermissions, setLoadingPermissions] = useState(true);
  const [hasAutoSelected, setHasAutoSelected] = useState(false);
  const { user, userProfile } = useAuth();

  useEffect(() => {
    const fetchModulePermissions = async () => {
      if (!userProfile?.tenant_id) {
        console.log('[ModulePermissions] No tenant_id found, setting default permissions');
        setModulePermissions({
          module_sanalyzer: true,
          module_savatar: false,
          module_sai_agent: false,
          module_saforce: false,
          module_sata_miner: false,
          module_saliytcs: false,
          module_roleplay: false,
          module_sanormalizasyon: false,
          module_sarecorder: false,
        });
        setLoadingPermissions(false);
        return;
      }

      try {
        setLoadingPermissions(true);
        console.log('[ModulePermissions] Fetching permissions for tenant:', userProfile.tenant_id);

        const { data, error } = await supabase
          .from('tenants')
          .select('module_sanalyzer, module_savatar, module_sai_agent, module_saforce, module_sata_miner, module_saliytcs, module_roleplay, module_sanormalizasyon, module_sarecorder')
          .eq('id', userProfile.tenant_id)
          .maybeSingle();

        if (error) {
          console.error('[ModulePermissions] Error:', error);
          throw error;
        }

        if (data) {
          console.log('[ModulePermissions] Permissions loaded:', data);
          setModulePermissions(data);
        } else {
          console.log('[ModulePermissions] No tenant data found, using defaults');
          setModulePermissions({
            module_sanalyzer: true,
            module_savatar: false,
            module_sai_agent: false,
            module_saforce: false,
            module_sata_miner: false,
            module_saliytcs: false,
            module_roleplay: false,
            module_sanormalizasyon: false,
            module_sarecorder: false,
          });
        }
      } catch (err) {
        console.error('[ModulePermissions] Catch error:', err);
        setModulePermissions({
          module_sanalyzer: true,
          module_savatar: false,
          module_sai_agent: false,
          module_saforce: false,
          module_sata_miner: false,
          module_saliytcs: false,
          module_roleplay: false,
          module_sanormalizasyon: false,
          module_sarecorder: false,
        });
      } finally {
        setLoadingPermissions(false);
      }
    };

    fetchModulePermissions();
  }, [userProfile?.tenant_id]);

  useEffect(() => {
    if (!modulePermissions || hasAutoSelected) return;
    if (userProfile?.role === 'superadmin') {
      setHasAutoSelected(true);
      return;
    }

    const currentModuleKey = moduleToProduct.find(m => m.product === selectedProduct)?.key;
    if (currentModuleKey && modulePermissions[currentModuleKey]) {
      setHasAutoSelected(true);
      return;
    }

    const firstAllowed = moduleToProduct.find(m => modulePermissions[m.key]);
    if (firstAllowed) {
      setSelectedProduct(firstAllowed.product);
    }
    setHasAutoSelected(true);
  }, [modulePermissions, userProfile?.role]);

  return (
    <ProductContext.Provider value={{ selectedProduct, setSelectedProduct, modulePermissions, loadingPermissions }}>
      {children}
    </ProductContext.Provider>
  );
}

export function useProduct() {
  const context = useContext(ProductContext);
  if (context === undefined) {
    throw new Error('useProduct must be used within a ProductProvider');
  }
  return context;
}
