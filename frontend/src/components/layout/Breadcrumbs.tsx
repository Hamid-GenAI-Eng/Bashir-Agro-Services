import React from 'react';
import { Link, useLocation } from 'react-router-dom';

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

interface BreadcrumbsProps {
  items?: BreadcrumbItem[];
}

function getDefaultTrail(pathname: string): BreadcrumbItem[] | null {
  if (pathname === '/' || pathname === '/dashboard') {
    return [{ label: 'Overview' }, { label: 'Dashboard' }];
  }
  if (pathname === '/purchases') {
    return [{ label: 'Dashboard', to: '/dashboard' }, { label: 'Agriculture Store' }, { label: 'Purchases' }];
  }
  if (pathname.startsWith('/purchases/new') || pathname.endsWith('/edit')) {
    if (pathname.startsWith('/purchases')) {
      return [
        { label: 'Dashboard', to: '/dashboard' },
        { label: 'Agriculture Store' },
        { label: 'Purchases', to: '/purchases' },
        { label: pathname.includes('/edit') ? 'Edit Purchase' : 'Add New Purchase' },
      ];
    }
  }
  if (pathname.startsWith('/purchases/')) {
    return [
      { label: 'Dashboard', to: '/dashboard' },
      { label: 'Agriculture Store' },
      { label: 'Purchases', to: '/purchases' },
      { label: `Purchase Details — ${pathname.split('/').pop()}` },
    ];
  }
  if (pathname === '/stock') {
    return [{ label: 'Dashboard', to: '/dashboard' }, { label: 'Agriculture Store' }, { label: 'Stock Management' }];
  }
  if (pathname.startsWith('/stock/new') || (pathname.startsWith('/stock/') && pathname.endsWith('/edit'))) {
    return [
      { label: 'Dashboard', to: '/dashboard' },
      { label: 'Agriculture Store' },
      { label: 'Stock Management', to: '/stock' },
      { label: pathname.endsWith('/edit') ? 'Edit Product' : 'Add New Product' },
    ];
  }
  if (pathname.startsWith('/stock/')) {
    return [
      { label: 'Dashboard', to: '/dashboard' },
      { label: 'Agriculture Store' },
      { label: 'Stock Management', to: '/stock' },
      { label: 'Product Stock Details' },
    ];
  }
  if (pathname === '/sales' || /^\/sales\/INV-/i.test(pathname)) {
    return [{ label: 'Dashboard', to: '/dashboard' }, { label: 'Agriculture Store' }, { label: 'Sales' }];
  }
  if (pathname.startsWith('/sales/new') || (pathname.startsWith('/sales/') && pathname.endsWith('/edit'))) {
    return [
      { label: 'Dashboard', to: '/dashboard' },
      { label: 'Agriculture Store' },
      { label: 'Sales', to: '/sales' },
      { label: pathname.includes('/edit') ? 'Edit Sale' : 'Create New Sale' },
    ];
  }
  if (pathname === '/suppliers-khata') {
    return [{ label: 'Dashboard', to: '/dashboard' }, { label: 'Agriculture Store' }, { label: 'Suppliers Khata' }];
  }
  if (pathname.startsWith('/suppliers-khata/')) {
    return [
      { label: 'Dashboard', to: '/dashboard' },
      { label: 'Agriculture Store' },
      { label: 'Suppliers Khata', to: '/suppliers-khata' },
      { label: 'Supplier Khata' },
    ];
  }
  if (pathname === '/customers-khata') {
    return [{ label: 'Dashboard', to: '/dashboard' }, { label: 'Agriculture Store' }, { label: 'Customers Khata' }];
  }
  if (pathname.startsWith('/customers-khata/')) {
    return [
      { label: 'Dashboard', to: '/dashboard' },
      { label: 'Agriculture Store' },
      { label: 'Customers Khata', to: '/customers-khata' },
      { label: 'Customer Khata' },
    ];
  }
  if (pathname === '/aarat/farmers') {
    return [{ label: 'Dashboard', to: '/dashboard' }, { label: 'Aarat Trading' }, { label: 'Farmers Khata' }];
  }
  if (pathname === '/aarat/farmers/new' || (pathname.startsWith('/aarat/farmers/') && pathname.endsWith('/edit'))) {
    return [
      { label: 'Dashboard', to: '/dashboard' },
      { label: 'Aarat Trading' },
      { label: 'Farmers Khata', to: '/aarat/farmers' },
      { label: pathname.endsWith('/edit') ? 'Edit Farmer' : 'Add New Farmer' },
    ];
  }
  if (pathname.startsWith('/aarat/farmers/')) {
    return [
      { label: 'Dashboard', to: '/dashboard' },
      { label: 'Aarat Trading' },
      { label: 'Farmers Khata', to: '/aarat/farmers' },
      { label: 'Farmer Khata' },
    ];
  }
  if (pathname === '/aarat/purchases') {
    return [{ label: 'Dashboard', to: '/dashboard' }, { label: 'Aarat Trading' }, { label: 'Aarat Purchases' }];
  }
  if (pathname.startsWith('/aarat/purchases/new') || (pathname.startsWith('/aarat/purchases/') && pathname.endsWith('/edit'))) {
    return [
      { label: 'Dashboard', to: '/dashboard' },
      { label: 'Aarat Trading' },
      { label: 'Aarat Purchases', to: '/aarat/purchases' },
      { label: pathname.includes('/edit') ? 'Edit Aarat Purchase' : 'Add New Aarat Purchase' },
    ];
  }
  if (pathname.startsWith('/aarat/purchases/')) {
    return [
      { label: 'Dashboard', to: '/dashboard' },
      { label: 'Aarat Trading' },
      { label: 'Aarat Purchases', to: '/aarat/purchases' },
      { label: pathname.replace('/aarat/purchases/', '') },
    ];
  }
  if (pathname === '/aarat/commodities') {
    return [{ label: 'Dashboard', to: '/dashboard' }, { label: 'Aarat Trading' }, { label: 'Commodity Stock' }];
  }
  if (pathname.startsWith('/aarat/commodities/new') || (pathname.startsWith('/aarat/commodities/') && pathname.endsWith('/edit'))) {
    return [
      { label: 'Dashboard', to: '/dashboard' },
      { label: 'Aarat Trading' },
      { label: 'Commodity Stock', to: '/aarat/commodities' },
      { label: pathname.includes('/edit') ? 'Edit Commodity' : 'Add New Commodity' },
    ];
  }
  if (pathname.startsWith('/aarat/commodities/')) {
    return [
      { label: 'Dashboard', to: '/dashboard' },
      { label: 'Aarat Trading' },
      { label: 'Commodity Stock', to: '/aarat/commodities' },
      { label: pathname.replace('/aarat/commodities/', '') },
    ];
  }
  if (pathname === '/aarat/sales' || /^\/aarat\/sales\/AAR-/i.test(pathname)) {
    return [{ label: 'Dashboard', to: '/dashboard' }, { label: 'Aarat Trading' }, { label: 'Aarat Sales' }];
  }
  if (pathname.startsWith('/aarat/sales/new') || (pathname.startsWith('/aarat/sales/') && pathname.endsWith('/edit'))) {
    return [
      { label: 'Dashboard', to: '/dashboard' },
      { label: 'Aarat Trading' },
      { label: 'Aarat Sales', to: '/aarat/sales' },
      { label: pathname.includes('/edit') ? 'Edit Aarat Sale' : 'Create New Aarat Sale' },
    ];
  }
  return null;
}

export const Breadcrumbs: React.FC<BreadcrumbsProps> = ({ items }) => {
  const { pathname } = useLocation();
  const crumbs = items ?? getDefaultTrail(pathname);
  if (!crumbs || !crumbs.length) return null;

  return (
    <nav aria-label="Breadcrumb" className="flex items-center flex-wrap gap-1.5 text-light-on-surface-variant no-print">
      {crumbs.map((item, idx) => {
        const isLast = idx === crumbs.length - 1;
        return (
          <React.Fragment key={`${item.label}-${idx}`}>
            {idx > 0 && (
              <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                chevron_right
              </span>
            )}
            {isLast ? (
              <span
                aria-current="page"
                className="font-label text-label-md text-light-on-surface whitespace-nowrap"
              >
                {item.label}
              </span>
            ) : item.to ? (
              <Link
                to={item.to}
                className="font-body text-body-sm hover:text-light-primary whitespace-nowrap transition-colors duration-state-change"
              >
                {item.label}
              </Link>
            ) : (
              <span className="font-body text-body-sm whitespace-nowrap">{item.label}</span>
            )}
          </React.Fragment>
        );
      })}
    </nav>
  );
};
