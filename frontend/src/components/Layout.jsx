import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Boxes,
  ShoppingCart,
  BrainCircuit,
  Users,
  LogOut,
  Truck,
  ShieldCheck,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import AiChatWidget from './AiChatWidget';

const NAV_ITEMS = [
  {
    to: '/dashboard',
    label: 'Executive Dashboard',
    icon: LayoutDashboard,
    roles: ['ADMIN', 'SUPPLY_CHAIN_MANAGER', 'INVENTORY_MANAGER', 'WAREHOUSE_MANAGER'],
  },
  {
    to: '/inventory',
    label: 'Inventory & Products',
    icon: Boxes,
    roles: ['ADMIN', 'SUPPLY_CHAIN_MANAGER', 'INVENTORY_MANAGER', 'WAREHOUSE_MANAGER'],
  },
  {
    to: '/orders',
    label: 'Order Management',
    icon: ShoppingCart,
    roles: ['ADMIN', 'SUPPLY_CHAIN_MANAGER', 'INVENTORY_MANAGER', 'WAREHOUSE_MANAGER'],
  },
  {
    to: '/ai-optimizer',
    label: 'AI Optimizer & Chat',
    icon: BrainCircuit,
    roles: ['ADMIN', 'SUPPLY_CHAIN_MANAGER', 'INVENTORY_MANAGER'],
  },
  {
    to: '/users',
    label: 'Users & Roles',
    icon: Users,
    roles: ['ADMIN', 'SUPPLY_CHAIN_MANAGER'],
  },
];

const ROLE_SUBTITLES = {
  ADMIN: 'Full System Control & User Admin',
  SUPPLY_CHAIN_MANAGER: 'Orders, Forecasting & PO Approval',
  INVENTORY_MANAGER: 'Catalog, Stock & Forecasting',
  WAREHOUSE_MANAGER: 'Stock Restock & Order Fulfillment',
};

/**
 * Main application shell rendering the role-filtered sidebar navigation,
 * mobile top bar, current user role badge, page content, and floating Gemini Copilot.
 */
export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Filter sidebar links so each user role only sees permitted modules
  const role = user?.role || 'SUPPLY_CHAIN_MANAGER';
  const visibleNavItems = NAV_ITEMS.filter((item) => item.roles.includes(role));

  /** Signs out the user and navigates back to the login screen. */
  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop Sticky Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-slate-200 bg-slate-900 text-slate-100 md:flex">
        <div className="flex items-center gap-3 border-b border-slate-800 px-6 py-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow">
            <Truck className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-tight text-white">SupplyChain AI</h1>
            <p className="text-[11px] text-slate-400">Spring Boot + MERN</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1.5 overflow-y-auto px-3 py-5">
          {visibleNavItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-slate-800 p-4">
          <div className="mb-3 rounded-xl bg-slate-800/80 p-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-indigo-300">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{role}</span>
            </div>
            <p className="mt-1 truncate text-sm font-medium text-white">{user?.fullName || 'User'}</p>
            <p className="truncate text-xs text-slate-400">{user?.email}</p>
            <p className="mt-1.5 text-[10px] text-slate-400">
              {ROLE_SUBTITLES[role] || 'Authenticated Access'}
            </p>
          </div>
          <button
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-300 transition hover:bg-slate-800 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Slide-Over Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col bg-slate-900 text-slate-100 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
                  <Truck className="h-4 w-4" />
                </div>
                <div>
                  <h1 className="text-sm font-bold text-white">SupplyChain AI</h1>
                  <p className="text-[11px] text-slate-400">Spring Boot + MERN</p>
                </div>
              </div>
              <button
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav className="flex-1 space-y-1.5 overflow-y-auto px-3 py-4">
              {visibleNavItems.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                      isActive
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {label}
                </NavLink>
              ))}
            </nav>

            <div className="border-t border-slate-800 p-4">
              <div className="mb-3 rounded-xl bg-slate-800/80 p-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-indigo-300">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{role}</span>
                </div>
                <p className="mt-1 truncate text-sm font-medium text-white">{user?.fullName || 'User'}</p>
                <p className="truncate text-xs text-slate-400">{user?.email}</p>
              </div>
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleLogout();
                }}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-300 transition hover:bg-slate-800 hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur-sm md:hidden">
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-100"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 font-bold text-slate-900">
              <Truck className="h-5 w-5 text-indigo-600" />
              <span className="text-sm sm:text-base">SupplyChain AI</span>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="hidden rounded-full bg-indigo-50 px-2.5 py-1 text-[10px] font-bold text-indigo-700 sm:inline-block">
              {role}
            </span>
            <button
              onClick={handleLogout}
              title="Sign Out"
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        <main className="min-w-0 flex-1 p-4 pb-24 sm:p-6 sm:pb-24 lg:p-8">{children}</main>
      </div>

      <AiChatWidget />
    </div>
  );
}
