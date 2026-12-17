import React, { useEffect, useState } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';
import { Bar, Line, Doughnut } from 'react-chartjs-2';
import {
  Boxes,
  AlertTriangle,
  ShoppingCart,
  DollarSign,
  TrendingUp,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';

const ROLE_WORKSPACE_NOTES = {
  ADMIN: 'Full administrative access: User RBAC management, catalog & stock deletion, order creation, and AI PO approvals.',
  SUPPLY_CHAIN_MANAGER: 'Strategic planning workspace: Create/cancel orders, run Gemini forecasts, and approve AI purchase order plans.',
  INVENTORY_MANAGER: 'Stock control workspace: Full Product Catalog & Warehouse Stock CRUD, restocking, and AI demand forecasting.',
  WAREHOUSE_MANAGER: 'Fulfillment floor workspace: Restock warehouse inventory and update order shipping statuses.',
};

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

/**
 * Executive Dashboard page displaying live KPI cards, Chart.js inventory/warehouse/demand
 * visualizations, and the low-stock + AI reorder watchlist.
 */
export default function DashboardPage() {
  const { user } = useAuth();
  const [summary, setSummary] = useState(null);
  const [inventory, setInventory] = useState([]);
  const [orderStats, setOrderStats] = useState(null);
  const [forecasts, setForecasts] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  /**
   * Fetches summary metrics, inventory levels, order stats, AI forecasts,
   * and AI recommendations concurrently through the API Gateway.
   */
  const loadDashboard = async () => {
    setLoading(true);
    setError('');
    try {
      const [sumRes, invRes, ordRes, fcRes, recRes] = await Promise.all([
        axiosClient.get('/api/inventory/summary'),
        axiosClient.get('/api/inventory'),
        axiosClient.get('/api/orders/stats'),
        axiosClient.get('/api/ai/forecasts'),
        axiosClient.get('/api/ai/recommendations'),
      ]);
      setSummary(sumRes.data);
      setInventory(invRes.data);
      setOrderStats(ordRes.data);
      setForecasts(fcRes.data);
      setRecommendations(recRes.data);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load dashboard telemetry.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
    const handleRefresh = () => {
      loadDashboard();
    };
    window.addEventListener('supplychain:updated', handleRefresh);
    return () => window.removeEventListener('supplychain:updated', handleRefresh);
  }, []);

  const stockChartData = {
    labels: inventory.map((i) => i.sku),
    datasets: [
      {
        label: 'Available Units',
        data: inventory.map((i) => i.quantityAvailable),
        backgroundColor: 'rgba(79, 70, 229, 0.85)',
        borderRadius: 6,
      },
      {
        label: 'Reorder Point',
        data: inventory.map((i) => i.reorderPoint),
        backgroundColor: 'rgba(245, 158, 11, 0.8)',
        borderRadius: 6,
      },
    ],
  };

  const primaryForecast = forecasts[0];
  const demandLineData = {
    labels: primaryForecast?.dailyProjection?.length
      ? primaryForecast.dailyProjection.map((d) => d.label)
      : ['Week 1', 'Week 2', 'Week 3', 'Week 4'],
    datasets: [
      {
        label: primaryForecast
          ? `AI Predicted Demand (${primaryForecast.sku})`
          : 'Predicted Weekly Demand',
        data: primaryForecast?.dailyProjection?.length
          ? primaryForecast.dailyProjection.map((d) => d.expectedDemand)
          : [18, 22, 25, 28],
        borderColor: '#4f46e5',
        backgroundColor: 'rgba(79, 70, 229, 0.14)',
        fill: true,
        tension: 0.35,
      },
      {
        label: 'Current Weekly Baseline',
        data: primaryForecast
          ? [1, 2, 3, 4].map(() => Math.max(1, Math.round(primaryForecast.recentSalesVolume / 4)))
          : [15, 16, 17, 18],
        borderColor: '#10b981',
        borderDash: [5, 5],
        tension: 0.3,
      },
    ],
  };

  const warehouseBreakdown = summary?.warehouseUnitBreakdown || {};
  const warehouseDoughnutData = {
    labels: Object.keys(warehouseBreakdown).length
      ? Object.keys(warehouseBreakdown)
      : ['WH-WEST', 'WH-EAST', 'WH-CENTRAL'],
    datasets: [
      {
        data: Object.keys(warehouseBreakdown).length
          ? Object.values(warehouseBreakdown)
          : [162, 73, 113],
        backgroundColor: ['#4f46e5', '#06b6d4', '#10b981', '#f59e0b'],
        borderWidth: 0,
      },
    ],
  };

  const lowStockItems = inventory.filter((i) => i.status !== 'IN_STOCK');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">Executive Supply Chain Dashboard</h1>
          <p className="text-xs text-slate-500 sm:text-sm">
            Real-time telemetry across Spring Boot Inventory, Node.js Orders, and Gemini AI Forecasts
          </p>
        </div>
        <button
          onClick={loadDashboard}
          disabled={loading}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 sm:w-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Telemetry
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/70 px-4 py-3 text-xs text-indigo-950">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="h-4 w-4 shrink-0 text-indigo-600" />
          <span>
            <strong>{user?.fullName}</strong> ({user?.role}):{' '}
            {ROLE_WORKSPACE_NOTES[user?.role] || 'Authenticated workspace'}
          </span>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Total Units in Stock"
          value={summary ? summary.totalUnitsInStock.toLocaleString() : '—'}
          subtitle={`${summary?.totalProducts ?? 0} active SKUs tracked`}
          icon={Boxes}
          accent="bg-indigo-50 text-indigo-600"
        />
        <KpiCard
          title="Low / Out-of-Stock Alerts"
          value={(summary?.lowStockCount ?? 0) + (summary?.outOfStockCount ?? 0)}
          subtitle={`${summary?.outOfStockCount ?? 0} out-of-stock critical`}
          icon={AlertTriangle}
          accent="bg-amber-50 text-amber-600"
        />
        <KpiCard
          title="Active Orders"
          value={orderStats?.activeOrders ?? 0}
          subtitle={`${orderStats?.totalOrders ?? 0} total orders processed`}
          icon={ShoppingCart}
          accent="bg-cyan-50 text-cyan-600"
        />
        <KpiCard
          title="Inventory Asset Value"
          value={`$${(summary?.totalInventoryValue ?? 0).toLocaleString()}`}
          subtitle={`Order Revenue: $${(orderStats?.totalRevenue ?? 0).toLocaleString()}`}
          icon={DollarSign}
          accent="bg-emerald-50 text-emerald-600"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-800">Inventory Levels vs Reorder Thresholds</h2>
              <p className="text-xs text-slate-500">Live stock positions across warehouses</p>
            </div>
          </div>
          <div className="h-56 sm:h-72">
            <Bar
              data={stockChartData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { position: 'top' } },
              }}
            />
          </div>
        </div>

        <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <h2 className="text-sm font-bold text-slate-800">Warehouse Unit Distribution</h2>
          <p className="mb-4 text-xs text-slate-500">Units stored per fulfillment center</p>
          <div className="flex h-56 items-center justify-center sm:h-64">
            <Doughnut
              data={warehouseDoughnutData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { position: 'bottom' } },
              }}
            />
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-4 flex items-center gap-2">
            <TrendingUp className="h-4 w-4 shrink-0 text-indigo-600" />
            <div>
              <h2 className="text-sm font-bold text-slate-800">AI Demand Forecast Trend</h2>
              <p className="text-xs text-slate-500">
                {primaryForecast
                  ? `${primaryForecast.productName} (${primaryForecast.riskLevel} risk)`
                  : '4-week projected demand trajectory'}
              </p>
            </div>
          </div>
          <div className="h-56 sm:h-64">
            <Line
              data={demandLineData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { position: 'top' } },
              }}
            />
          </div>
        </div>

        <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <h2 className="text-sm font-bold text-slate-800">Priority Low-Stock & AI Reorder Watchlist</h2>
          <p className="mb-4 text-xs text-slate-500">Items requiring immediate replenishment review</p>
          <div className="space-y-3">
            {lowStockItems.length === 0 ? (
              <p className="rounded-xl bg-emerald-50 p-4 text-xs font-medium text-emerald-700">
                All warehouse SKUs are currently above reorder thresholds.
              </p>
            ) : (
              lowStockItems.map((item) => {
                const rec = recommendations.find((r) => r.sku === item.sku);
                return (
                  <div
                    key={item.id}
                    className="flex flex-col gap-2 rounded-xl border border-slate-100 bg-slate-50 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-slate-900">{item.sku}</span>
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                          {item.status}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-slate-700">{item.productName}</p>
                      <p className="text-[11px] text-slate-500">
                        {item.warehouseCode} • Qty: {item.quantityAvailable} / Reorder: {item.reorderPoint}
                      </p>
                    </div>
                    <div className="sm:text-right">
                      <p className="text-xs font-semibold text-indigo-600">
                        {rec ? `AI Order: +${rec.recommendedOrderQty}` : 'Needs Forecast'}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {rec ? `${rec.estimatedStockoutDays}d runway` : item.warehouseLocation}
                      </p>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Reusable KPI stat card displaying metric value, subtitle, and themed icon. */
function KpiCard({ title, value, subtitle, icon: Icon, accent }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-semibold text-slate-500">{title}</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">{value}</p>
          <p className="mt-1 text-xs text-slate-400">{subtitle}</p>
        </div>
        <div className={`rounded-xl p-2.5 ${accent}`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  );
}
