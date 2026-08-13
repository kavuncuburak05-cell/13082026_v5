import { Navigate } from 'react-router-dom';
import { useProduct } from '../contexts/ProductContext';
import { useAuth } from '../contexts/AuthContext';
import { MODULE_VISIBILITY_MAP } from '../utils/permissionDefinitions';
import { ReactNode } from 'react';

interface ModuleRouteProps {
  children: ReactNode;
  requiredModule: 'module_sanalyzer' | 'module_savatar' | 'module_sai_agent' | 'module_saforce' | 'module_sata_miner' | 'module_saliytcs' | 'module_roleplay' | 'module_sanormalizasyon' | 'module_sarecorder';
  redirectTo?: string;
}

export function ModuleRoute({ children, requiredModule, redirectTo = '/dashboard' }: ModuleRouteProps) {
  const { modulePermissions, loadingPermissions } = useProduct();
  const { hasPermission } = useAuth();

  if (loadingPermissions) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!modulePermissions || !modulePermissions[requiredModule]) {
    return <Navigate to={redirectTo} replace />;
  }

  const visibilityKey = MODULE_VISIBILITY_MAP[requiredModule];
  if (visibilityKey && !hasPermission(visibilityKey)) {
    return <Navigate to={redirectTo} replace />;
  }

  return <>{children}</>;
}
