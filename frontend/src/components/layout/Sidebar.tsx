import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';

interface SidebarProps {
  desktopCollapsed: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface NavItem {
  label: string;
  to: string;
  icon: string;
  matchPrefixes: string[];
}

const STORE_LINKS: NavItem[] = [
  {
    label: 'Purchases',
    to: '/purchases',
    icon: 'shopping_bag',
    matchPrefixes: ['/purchases'],
  },
  {
    label: 'Stock Management',
    to: '/stock',
    icon: 'warehouse',
    matchPrefixes: ['/stock'],
  },
  {
    label: 'Sales',
    to: '/sales',
    icon: 'point_of_sale',
    matchPrefixes: ['/sales'],
  },
  {
    label: 'Suppliers Khata',
    to: '/suppliers-khata',
    icon: 'menu_book',
    matchPrefixes: ['/suppliers-khata'],
  },
  {
    label: 'Customers Khata',
    to: '/customers-khata',
    icon: 'groups',
    matchPrefixes: ['/customers-khata'],
  },
];

const AARAT_LINKS: NavItem[] = [
  {
    label: 'Farmers',
    to: '/aarat/farmers',
    icon: 'agriculture',
    matchPrefixes: ['/aarat/farmers'],
  },
  {
    label: 'Aarat Purchases',
    to: '/aarat/purchases',
    icon: 'scale',
    matchPrefixes: ['/aarat/purchases'],
  },
  {
    label: 'Commodity Stock',
    to: '/aarat/commodities',
    icon: 'grain',
    matchPrefixes: ['/aarat/commodities'],
  },
  {
    label: 'Aarat Sales',
    to: '/aarat/sales',
    icon: 'local_shipping',
    matchPrefixes: ['/aarat/sales'],
  },
];

export const Sidebar: React.FC<SidebarProps> = ({
  desktopCollapsed,
  mobileOpen,
  onCloseMobile,
}) => {
  const { pathname } = useLocation();
  const [storeOpen, setStoreOpen] = useState(true);
  const [aaratOpen, setAaratOpen] = useState(true);

  const isDashboard = pathname === '/' || pathname === '/dashboard';

  const isItemActive = (item: NavItem) =>
    item.matchPrefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));

  const renderLink = (item: NavItem, isOverview = false) => {
    const active = isOverview ? isDashboard : isItemActive(item);
    return (
      <Link
        key={item.to}
        to={item.to}
        title={item.label}
        onClick={onCloseMobile}
        className={
          active
            ? 'flex items-center gap-3 px-3 py-2.5 rounded bg-light-sidebar-active/20 text-light-on-sidebar border border-light-sidebar-active/40'
            : 'flex items-center gap-3 px-3 py-2 rounded text-light-sidebar-muted hover:text-light-on-sidebar hover:bg-light-on-sidebar/5 transition-colors duration-state-change'
        }
      >
        {active && (
          <span className="w-1 h-4 rounded-full bg-light-sidebar-active shrink-0" aria-hidden="true" />
        )}
        <span
          className={`material-symbols-outlined ${isOverview ? 'text-[20px]' : 'text-[18px]'} ${
            active ? 'text-primary-95' : ''
          }`}
        >
          {item.icon}
        </span>
        <span
          data-design-text-token={active ? 'label-lg' : 'body-md'}
          className={active ? 'font-label text-label-lg whitespace-nowrap' : 'font-body text-body-md whitespace-nowrap'}
        >
          {item.label}
        </span>
      </Link>
    );
  };

  return (
    <>
      {mobileOpen && (
        <div
          id="sidebar-backdrop"
          onClick={onCloseMobile}
          className="fixed inset-0 bg-deep-forest-navy/50 z-30 lg:hidden"
          aria-hidden="true"
        />
      )}

      <aside
        id="app-sidebar"
        data-collapsed={desktopCollapsed ? 'true' : undefined}
        className={`fixed lg:sticky top-0 left-0 z-40 w-sidebar-width bg-light-sidebar text-light-on-sidebar flex flex-col shrink-0 transition-all duration-surface-enter ease-surface-enter ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Brand Area */}
        <div className="h-topbar-height px-5 flex items-center justify-between border-b border-light-on-sidebar/10 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="bg-white rounded-md px-1.5 py-1 flex items-center justify-center shrink-0 shadow-sm">
              <img
                src="/assets/logo.png"
                alt="Bashir Agro Services"
                className="h-7 w-auto object-contain"
              />
            </div>
            <div className="flex flex-col proto-brand-text min-w-0">
              <span
                data-design-text-token="headline-sm"
                className="font-headline text-headline-sm text-light-on-sidebar leading-tight whitespace-nowrap truncate"
              >
                Agriculture Business
              </span>
              <span
                data-design-text-token="label-sm"
                className="font-label text-label-sm text-light-sidebar-muted whitespace-nowrap truncate"
              >
                Management System
              </span>
            </div>
          </div>
          <button
            id="close-sidebar-btn"
            type="button"
            onClick={onCloseMobile}
            aria-label="Collapse sidebar"
            className="lg:hidden inline-flex items-center justify-center w-8 h-8 rounded bg-light-on-sidebar/10 text-light-sidebar-muted hover:text-light-on-sidebar hover:bg-light-on-sidebar/15 transition-colors duration-state-change cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">chevron_left</span>
          </button>
        </div>

        {/* Sidebar Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-5 flex flex-col gap-5" aria-label="Main Navigation">
          {/* Group: OVERVIEW */}
          <div className="flex flex-col gap-1">
            <span
              data-design-text-token="label-sm"
              className="px-3 mb-1 font-label text-label-sm uppercase tracking-wider text-light-sidebar-muted"
            >
              Overview
            </span>
            {renderLink(
              { label: 'Dashboard', to: '/dashboard', icon: 'dashboard', matchPrefixes: ['/dashboard'] },
              true,
            )}
          </div>

          {/* Group: AGRICULTURE STORE */}
          <div className="flex flex-col gap-1">
            <button
              type="button"
              data-nav-toggle="nav-store"
              aria-expanded={storeOpen}
              onClick={() => setStoreOpen((v) => !v)}
              className="w-full flex items-center justify-between px-3 py-1 text-light-sidebar-muted hover:text-light-on-sidebar transition-colors duration-state-change cursor-pointer"
            >
              <span
                data-design-text-token="label-sm"
                className="font-label text-label-sm uppercase tracking-wider"
              >
                Agriculture Store
              </span>
              <span
                className={`material-symbols-outlined text-[16px] transition-transform duration-state-change ${
                  storeOpen ? '' : '-rotate-90'
                }`}
              >
                expand_more
              </span>
            </button>
            <div id="nav-store" className={`${storeOpen ? 'flex' : 'hidden'} flex-col gap-0.5 mt-1`}>
              {STORE_LINKS.map((item) => renderLink(item))}
            </div>
          </div>

          {/* Group: AARAT TRADING */}
          <div className="flex flex-col gap-1">
            <button
              type="button"
              data-nav-toggle="nav-aarat"
              aria-expanded={aaratOpen}
              onClick={() => setAaratOpen((v) => !v)}
              className="w-full flex items-center justify-between px-3 py-1 text-light-sidebar-muted hover:text-light-on-sidebar transition-colors duration-state-change cursor-pointer"
            >
              <span
                data-design-text-token="label-sm"
                className="font-label text-label-sm uppercase tracking-wider"
              >
                Aarat Trading
              </span>
              <span
                className={`material-symbols-outlined text-[16px] transition-transform duration-state-change ${
                  aaratOpen ? '' : '-rotate-90'
                }`}
              >
                expand_more
              </span>
            </button>
            <div id="nav-aarat" className={`${aaratOpen ? 'flex' : 'hidden'} flex-col gap-0.5 mt-1`}>
              {AARAT_LINKS.map((item) => renderLink(item))}
            </div>
          </div>
        </nav>

        {/* Software Developer Attribution Footer */}
        <div className="sidebar-dev-footer p-3 border-t border-light-on-sidebar/10 shrink-0">
          <a
            href="https://hamidsaifullah.vercel.app/"
            target="_blank"
            rel="noopener noreferrer"
            title="Developed by Code Envision Technologies — Visit Website"
            aria-label="Developed by Code Envision Technologies — Visit website"
            className="group flex items-center justify-between gap-2.5 w-full px-2.5 py-2 rounded-md bg-light-on-sidebar/[0.06] hover:bg-light-on-sidebar/[0.12] border border-light-on-sidebar/15 hover:border-light-on-sidebar/30 transition-all duration-state-change"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="bg-white rounded px-1.5 py-1 flex items-center justify-center shrink-0 shadow-sm">
                <img
                  src="/assets/code-envision-logo.jpg"
                  alt="Code Envision Technologies"
                  className="h-5 w-auto object-contain"
                />
              </div>
              <div className="proto-brand-text flex flex-col min-w-0">
                <span className="font-label text-[10px] uppercase tracking-wider text-light-sidebar-muted leading-none">
                  Developed by
                </span>
                <span className="font-headline text-label-md text-light-on-sidebar leading-tight truncate mt-0.5">
                  Code Envision
                </span>
                <span className="font-body text-[10px] text-light-sidebar-muted leading-none truncate mt-0.5">
                  Technologies
                </span>
              </div>
            </div>
            <span
              className="proto-brand-text material-symbols-outlined text-[16px] text-light-sidebar-muted group-hover:text-light-on-sidebar group-hover:translate-x-0.5 transition-all shrink-0"
              aria-hidden="true"
            >
              arrow_outward
            </span>
          </a>
        </div>
      </aside>
    </>
  );
};
