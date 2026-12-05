import React, { Suspense } from 'react';
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { AppShell } from '@/components/layout/AppShell';

const LoginPage = React.lazy(() =>
  import('@/features/auth/LoginPage').then((m) => ({ default: m.LoginPage })),
);
const DashboardPage = React.lazy(() =>
  import('@/features/dashboard/DashboardPage').then((m) => ({ default: m.DashboardPage })),
);

// Store — Sales
const SalesListPage = React.lazy(() =>
  import('@/features/store/sales/SalesListPage').then((m) => ({ default: m.SalesListPage })),
);
const SaleFormPage = React.lazy(() =>
  import('@/features/store/sales/SaleFormPage').then((m) => ({ default: m.SaleFormPage })),
);

// Store — Purchases
const PurchasesListPage = React.lazy(() =>
  import('@/features/store/purchases/PurchasesListPage').then((m) => ({
    default: m.PurchasesListPage,
  })),
);
const PurchaseDetailsPage = React.lazy(() =>
  import('@/features/store/purchases/PurchaseDetailsPage').then((m) => ({
    default: m.PurchaseDetailsPage,
  })),
);
const PurchaseFormPage = React.lazy(() =>
  import('@/features/store/purchases/PurchaseFormPage').then((m) => ({
    default: m.PurchaseFormPage,
  })),
);

// Store — Stock
const StockManagementPage = React.lazy(() =>
  import('@/features/store/stock/StockManagementPage').then((m) => ({
    default: m.StockManagementPage,
  })),
);
const ProductStockDetailPage = React.lazy(() =>
  import('@/features/store/stock/ProductStockDetailPage').then((m) => ({
    default: m.ProductStockDetailPage,
  })),
);
const ProductFormPage = React.lazy(() =>
  import('@/features/store/stock/ProductFormPage').then((m) => ({
    default: m.ProductFormPage,
  })),
);

// Store — Khata
const CustomersKhataPage = React.lazy(() =>
  import('@/features/store/khata/CustomersKhataPage').then((m) => ({
    default: m.CustomersKhataPage,
  })),
);
const CustomerKhataDetailPage = React.lazy(() =>
  import('@/features/store/khata/CustomerKhataDetailPage').then((m) => ({
    default: m.CustomerKhataDetailPage,
  })),
);
const SuppliersKhataPage = React.lazy(() =>
  import('@/features/store/khata/SuppliersKhataPage').then((m) => ({
    default: m.SuppliersKhataPage,
  })),
);
const SupplierKhataDetailPage = React.lazy(() =>
  import('@/features/store/khata/SupplierKhataDetailPage').then((m) => ({
    default: m.SupplierKhataDetailPage,
  })),
);

// Aarat — Farmers
const FarmersKhataPage = React.lazy(() =>
  import('@/features/aarat/farmers/FarmersKhataPage').then((m) => ({
    default: m.FarmersKhataPage,
  })),
);
const FarmerKhataDetailPage = React.lazy(() =>
  import('@/features/aarat/farmers/FarmerKhataDetailPage').then((m) => ({
    default: m.FarmerKhataDetailPage,
  })),
);
const FarmerFormPage = React.lazy(() =>
  import('@/features/aarat/farmers/FarmerFormPage').then((m) => ({
    default: m.FarmerFormPage,
  })),
);

// Aarat — Purchases
const AaratPurchasesPage = React.lazy(() =>
  import('@/features/aarat/purchases/AaratPurchasesPage').then((m) => ({
    default: m.AaratPurchasesPage,
  })),
);
const AaratPurchaseDetailPage = React.lazy(() =>
  import('@/features/aarat/purchases/AaratPurchaseDetailPage').then((m) => ({
    default: m.AaratPurchaseDetailPage,
  })),
);
const AaratPurchaseFormPage = React.lazy(() =>
  import('@/features/aarat/purchases/AaratPurchaseFormPage').then((m) => ({
    default: m.AaratPurchaseFormPage,
  })),
);

// Aarat — Commodity Stock
const CommodityStockPage = React.lazy(() =>
  import('@/features/aarat/commodity/CommodityStockPage').then((m) => ({
    default: m.CommodityStockPage,
  })),
);
const CommodityDetailPage = React.lazy(() =>
  import('@/features/aarat/commodity/CommodityDetailPage').then((m) => ({
    default: m.CommodityDetailPage,
  })),
);
const CommodityFormPage = React.lazy(() =>
  import('@/features/aarat/commodity/CommodityFormPage').then((m) => ({
    default: m.CommodityFormPage,
  })),
);

// Aarat — Sales
const AaratSalesPage = React.lazy(() =>
  import('@/features/aarat/sales/AaratSalesPage').then((m) => ({
    default: m.AaratSalesPage,
  })),
);
const AaratSaleFormPage = React.lazy(() =>
  import('@/features/aarat/sales/AaratSaleFormPage').then((m) => ({
    default: m.AaratSaleFormPage,
  })),
);

const RouteFallback: React.FC = () => (
  <div className="min-h-[240px] flex items-center justify-center">
    <div className="px-4 py-2 rounded bg-light-surface border border-light-outline font-label text-label-md text-light-on-surface-variant">
      Loading workspace...
    </div>
  </div>
);

const ProtectedRoute: React.FC = () => {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) return <RouteFallback />;
  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }
  return <Outlet />;
};

const PublicOnlyRoute: React.FC = () => {
  const { isAuthenticated, isLoading } = useAuth();
  if (isLoading) return <RouteFallback />;
  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }
  return <Outlet />;
};

export const AppRoutes: React.FC = () => {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route element={<PublicOnlyRoute />}>
          <Route path="/login" element={<LoginPage />} />
        </Route>

        <Route element={<ProtectedRoute />}>
          <Route element={<AppShell />}>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<DashboardPage />} />

            {/* Agriculture Store — Sales */}
            <Route path="/sales" element={<SalesListPage />} />
            <Route path="/sales/new" element={<SaleFormPage />} />
            <Route path="/sales/:id" element={<SalesListPage />} />
            <Route path="/sales/:id/edit" element={<SaleFormPage />} />

            {/* Agriculture Store — Purchases */}
            <Route path="/purchases" element={<PurchasesListPage />} />
            <Route path="/purchases/new" element={<PurchaseFormPage />} />
            <Route path="/purchases/:id" element={<PurchaseDetailsPage />} />
            <Route path="/purchases/:id/edit" element={<PurchaseFormPage />} />

            {/* Agriculture Store — Stock */}
            <Route path="/stock" element={<StockManagementPage />} />
            <Route path="/stock/new" element={<ProductFormPage />} />
            <Route path="/stock/:code" element={<ProductStockDetailPage />} />
            <Route path="/stock/:code/edit" element={<ProductFormPage />} />

            {/* Agriculture Store — Khata */}
            <Route path="/customers-khata" element={<CustomersKhataPage />} />
            <Route path="/customers-khata/:code" element={<CustomerKhataDetailPage />} />
            <Route path="/suppliers-khata" element={<SuppliersKhataPage />} />
            <Route path="/suppliers-khata/:code" element={<SupplierKhataDetailPage />} />

            {/* Aarat Trading — Farmers */}
            <Route path="/aarat/farmers" element={<FarmersKhataPage />} />
            <Route path="/aarat/farmers/new" element={<FarmerFormPage />} />
            <Route path="/aarat/farmers/:code" element={<FarmerKhataDetailPage />} />
            <Route path="/aarat/farmers/:code/edit" element={<FarmerFormPage />} />

            {/* Aarat Trading — Purchases */}
            <Route path="/aarat/purchases" element={<AaratPurchasesPage />} />
            <Route path="/aarat/purchases/new" element={<AaratPurchaseFormPage />} />
            <Route path="/aarat/purchases/:id" element={<AaratPurchaseDetailPage />} />
            <Route path="/aarat/purchases/:id/edit" element={<AaratPurchaseFormPage />} />

            {/* Aarat Trading — Commodity Stock */}
            <Route path="/aarat/commodities" element={<CommodityStockPage />} />
            <Route path="/aarat/commodities/new" element={<CommodityFormPage />} />
            <Route path="/aarat/commodities/:code" element={<CommodityDetailPage />} />
            <Route path="/aarat/commodities/:code/edit" element={<CommodityFormPage />} />

            {/* Aarat Trading — Sales */}
            <Route path="/aarat/sales" element={<AaratSalesPage />} />
            <Route path="/aarat/sales/new" element={<AaratSaleFormPage />} />
            <Route path="/aarat/sales/:id" element={<AaratSalesPage />} />
            <Route path="/aarat/sales/:id/edit" element={<AaratSaleFormPage />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </Suspense>
  );
};
