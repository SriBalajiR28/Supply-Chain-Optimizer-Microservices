import React, { useEffect, useState } from 'react';
import {
  Sparkles,
  TrendingUp,
  CheckCircle2,
  XCircle,
  Bot,
  Send,
  RefreshCw,
} from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';

/**
 * Gemini AI Optimizer workspace combining Demand Forecasting, Reorder & Safety Stock
 * Recommendations (with Admin/SCM approval buttons), and an embedded Copilot chat panel.
 */
export default function AiOptimizerPage() {
  const { user } = useAuth();
  const canApprovePlan = ['ADMIN', 'SUPPLY_CHAIN_MANAGER'].includes(user?.role || '');

  const [inventory, setInventory] = useState([]);
  const [forecasts, setForecasts] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [topSellers, setTopSellers] = useState([]);
  const [loadingForecast, setLoadingForecast] = useState(false);
  const [loadingRec, setLoadingRec] = useState(false);
  const [error, setError] = useState('');

  const [forecastForm, setForecastForm] = useState({
    sku: 'SKU-1002',
    productName: 'Samsung Galaxy S25 Ultra',
    warehouseCode: 'WH-WEST',
    currentStock: 22,
    recentSalesVolume: 75,
    horizonDays: 30,
    seasonalityFactor: 'Peak Q4 Demand',
  });

  const [recForm, setRecForm] = useState({
    sku: 'SKU-1002',
    productName: 'Samsung Galaxy S25 Ultra',
    warehouseCode: 'WH-WEST',
    currentStock: 22,
    reorderPoint: 35,
    safetyStock: 20,
    leadTimeDays: 4,
    averageDailyDemand: 3,
  });

  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatMessages, setChatMessages] = useState([
    {
      role: 'assistant',
      content:
        'Welcome to the Gemini Supply Chain Optimizer. Ask me to analyze stockout risk, suggest safety stock buffers, or summarize pending orders.',
    },
  ]);

  /** Loads live inventory SKUs, saved AI forecasts, and saved AI reorder recommendations. */
  const loadAiWorkspace = async () => {
    try {
      const [invRes, fcRes, recRes, topRes] = await Promise.all([
        axiosClient.get('/api/inventory'),
        axiosClient.get('/api/ai/forecasts'),
        axiosClient.get('/api/ai/recommendations'),
        axiosClient.get('/api/ai/top-sellers'),
      ]);
      setInventory(invRes.data);
      setForecasts(fcRes.data);
      setRecommendations(recRes.data);
      setTopSellers(topRes.data);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load AI Optimizer data.');
    }
  };

  useEffect(() => {
    loadAiWorkspace();
    const handleRefresh = () => {
      loadAiWorkspace();
    };
    window.addEventListener('supplychain:updated', handleRefresh);
    return () => window.removeEventListener('supplychain:updated', handleRefresh);
  }, []);

  /** Auto-fills both Forecast and Reorder forms when the user selects a SKU from the dropdown. */
  const handleSelectSkuForForecast = (sku) => {
    const match = inventory.find((i) => i.sku === sku);
    if (match) {
      setForecastForm((prev) => ({
        ...prev,
        sku: match.sku,
        productName: match.productName,
        warehouseCode: match.warehouseCode,
        currentStock: match.quantityAvailable,
      }));
      setRecForm((prev) => ({
        ...prev,
        sku: match.sku,
        productName: match.productName,
        warehouseCode: match.warehouseCode,
        currentStock: match.quantityAvailable,
        reorderPoint: match.reorderPoint,
        safetyStock: match.safetyStock,
      }));
    }
  };

  /** Submits demand forecast parameters to POST /api/ai/forecast and refreshes saved forecasts. */
  const submitForecast = async (e) => {
    e.preventDefault();
    setLoadingForecast(true);
    setError('');
    try {
      await axiosClient.post('/api/ai/forecast', {
        ...forecastForm,
        currentStock: Number(forecastForm.currentStock),
        recentSalesVolume: Number(forecastForm.recentSalesVolume),
        horizonDays: Number(forecastForm.horizonDays),
      });
      await loadAiWorkspace();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to run demand forecast.');
    } finally {
      setLoadingForecast(false);
    }
  };

  /** Submits stock & lead-time metrics to POST /api/ai/recommendation to generate a PO plan. */
  const submitRecommendation = async (e) => {
    e.preventDefault();
    setLoadingRec(true);
    setError('');
    try {
      await axiosClient.post('/api/ai/recommendation', {
        ...recForm,
        currentStock: Number(recForm.currentStock),
        reorderPoint: Number(recForm.reorderPoint),
        safetyStock: Number(recForm.safetyStock),
        leadTimeDays: Number(recForm.leadTimeDays),
        averageDailyDemand: Number(recForm.averageDailyDemand),
      });
      await loadAiWorkspace();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to generate recommendation.');
    } finally {
      setLoadingRec(false);
    }
  };

  /** Marks an AI reorder recommendation as APPROVED or DISMISSED (ADMIN & SCM only). */
  const updateRecommendationStatus = async (id, status) => {
    try {
      await axiosClient.patch(`/api/ai/recommendations/${id}/status`, { status });
      loadAiWorkspace();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to update recommendation status.');
    }
  };

  /** Sends a question and recent history to the embedded Gemini Supply Chain Copilot. */
  const sendChat = async (e) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text || chatLoading) return;
    const nextHistory = [...chatMessages, { role: 'user', content: text }];
    setChatMessages(nextHistory);
    setChatInput('');
    setChatLoading(true);
    try {
      const res = await axiosClient.post('/api/ai/chat', {
        message: text,
        history: nextHistory.slice(-6),
      });
      setChatMessages((prev) => [
        ...prev,
        { role: 'assistant', content: res.data.reply, modelUsed: res.data.modelUsed },
      ]);
      if (Array.isArray(res.data.recommendations)) {
        setRecommendations(res.data.recommendations);
      }
      if (Array.isArray(res.data.topSellingProducts)) {
        setTopSellers(res.data.topSellingProducts);
      }
      if (res.data.actionsTaken?.length > 0) {
        await loadAiWorkspace();
        window.dispatchEvent(new CustomEvent('supplychain:updated', { detail: res.data }));
      }
    } catch (err) {
      setChatMessages((prev) => [
        ...prev,
        { role: 'assistant', content: err.response?.data?.error || 'AI chat failed.' },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">Gemini AI Supply Chain Optimizer</h1>
          <p className="text-xs text-slate-500 sm:text-sm">
            Demand forecasting, automated reorder intelligence, and live supply chain copilot
          </p>
        </div>
        {inventory.length > 0 && (
          <div className="flex w-full flex-col gap-1.5 sm:w-auto sm:flex-row sm:items-center sm:gap-2">
            <span className="text-xs font-semibold text-slate-500">Load Inventory SKU:</span>
            <select
              onChange={(e) => handleSelectSkuForForecast(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 sm:w-auto"
            >
              {inventory.map((i) => (
                <option key={i.id} value={i.sku}>
                  {i.sku} — {i.productName} ({i.warehouseCode})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-4 flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-indigo-600" />
            <h2 className="text-sm font-bold text-slate-800">AI Demand Forecasting</h2>
          </div>
          <form onSubmit={submitForecast} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="SKU" value={forecastForm.sku} onChange={(v) => setForecastForm({ ...forecastForm, sku: v })} />
              <Field label="Warehouse" value={forecastForm.warehouseCode} onChange={(v) => setForecastForm({ ...forecastForm, warehouseCode: v })} />
            </div>
            <Field label="Product Name" value={forecastForm.productName} onChange={(v) => setForecastForm({ ...forecastForm, productName: v })} />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Field label="Current Stock" type="number" value={forecastForm.currentStock} onChange={(v) => setForecastForm({ ...forecastForm, currentStock: v })} />
              <Field label="30d Sales Vol" type="number" value={forecastForm.recentSalesVolume} onChange={(v) => setForecastForm({ ...forecastForm, recentSalesVolume: v })} />
              <Field label="Horizon (Days)" type="number" value={forecastForm.horizonDays} onChange={(v) => setForecastForm({ ...forecastForm, horizonDays: v })} />
            </div>
            <Field label="Seasonality / Market Signal" value={forecastForm.seasonalityFactor} onChange={(v) => setForecastForm({ ...forecastForm, seasonalityFactor: v })} />
            <button
              type="submit"
              disabled={loadingForecast}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-2.5 font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
            >
              {loadingForecast ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {loadingForecast ? 'Running Gemini Forecast...' : 'Generate Demand Forecast'}
            </button>
          </form>
        </div>

        <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-4 flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-emerald-600" />
            <h2 className="text-sm font-bold text-slate-800">Reorder & Safety Stock Optimizer</h2>
          </div>
          <form onSubmit={submitRecommendation} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="SKU" value={recForm.sku} onChange={(v) => setRecForm({ ...recForm, sku: v })} />
              <Field label="Warehouse" value={recForm.warehouseCode} onChange={(v) => setRecForm({ ...recForm, warehouseCode: v })} />
            </div>
            <Field label="Product Name" value={recForm.productName} onChange={(v) => setRecForm({ ...recForm, productName: v })} />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Field label="Current Stock" type="number" value={recForm.currentStock} onChange={(v) => setRecForm({ ...recForm, currentStock: v })} />
              <Field label="Reorder Point" type="number" value={recForm.reorderPoint} onChange={(v) => setRecForm({ ...recForm, reorderPoint: v })} />
              <Field label="Safety Stock" type="number" value={recForm.safetyStock} onChange={(v) => setRecForm({ ...recForm, safetyStock: v })} />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Supplier Lead Time (d)" type="number" value={recForm.leadTimeDays} onChange={(v) => setRecForm({ ...recForm, leadTimeDays: v })} />
              <Field label="Avg Daily Demand" type="number" value={recForm.averageDailyDemand} onChange={(v) => setRecForm({ ...recForm, averageDailyDemand: v })} />
            </div>
            <button
              type="submit"
              disabled={loadingRec}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
            >
              {loadingRec ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {loadingRec ? 'Computing Optimal Reorder...' : 'Generate Reorder Recommendation'}
            </button>
          </form>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="min-w-0 space-y-4 lg:col-span-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-800">AI Reorder Recommendations</h2>
              <span className="text-[11px] font-medium text-slate-500">
                Ranked by sales demand • Updates live when restocked via AI Chat
              </span>
            </div>

            {topSellers.length > 0 && (
              <div className="mb-4 rounded-xl border border-indigo-100 bg-indigo-50/70 p-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-bold text-indigo-900">
                    Top Selling Products (Sales &amp; Stock Watch)
                  </span>
                  <span className="text-[11px] text-indigo-700">Click to prefill restock chat</span>
                </div>
                <div className="grid gap-2 sm:grid-cols-3">
                  {topSellers.slice(0, 3).map((item, idx) => (
                    <button
                      key={item.sku}
                      type="button"
                      onClick={() =>
                        setChatInput(
                          `Restock ${item.sku} by ${Math.max(
                            (item.reorderPoint || 25) * 2 - (item.quantityAvailable || 0),
                            25
                          )}`
                        )
                      }
                      className="rounded-lg border border-indigo-100 bg-white p-2.5 text-left transition hover:border-indigo-300"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-bold text-slate-900">
                          #{idx + 1} {item.sku}
                        </span>
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                          {item.unitsSold} sold
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs font-medium text-slate-700">
                        {item.productName}
                      </p>
                      <p className="mt-1 text-[10px] text-slate-500">
                        Stock: {item.quantityAvailable} ({item.status})
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-3">
              {recommendations.map((rec) => (
                <div key={rec._id} className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-slate-900">{rec.sku}</span>
                      <span className="text-xs font-medium text-slate-600">{rec.productName}</span>
                      <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                        {rec.warehouseCode}
                      </span>
                      {(rec.isTopSeller || rec.totalUnitsSold > 0) && (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                          {rec.isTopSeller ? 'Top Seller' : 'Demand'} ({rec.totalUnitsSold || 0} sold)
                        </span>
                      )}
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          rec.urgency === 'CRITICAL'
                            ? 'bg-rose-100 text-rose-700'
                            : rec.urgency === 'HIGH'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-indigo-100 text-indigo-700'
                        }`}
                      >
                        {rec.urgency}
                      </span>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        rec.status === 'RESTOCKED'
                          ? 'bg-emerald-100 text-emerald-700'
                          : rec.status === 'APPROVED'
                            ? 'bg-indigo-100 text-indigo-700'
                            : rec.status === 'DISMISSED'
                              ? 'bg-slate-200 text-slate-600'
                              : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      Status: {rec.status}
                    </span>
                  </div>

                  <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
                    <div className="rounded-lg bg-white p-2">
                      <span className="text-[10px] text-slate-400">Order Qty</span>
                      <p className="font-bold text-indigo-600">{rec.recommendedOrderQty} units</p>
                    </div>
                    <div className="rounded-lg bg-white p-2">
                      <span className="text-[10px] text-slate-400">Target Safety Stock</span>
                      <p className="font-bold text-slate-800">{rec.recommendedSafetyStock} units</p>
                    </div>
                    <div className="rounded-lg bg-white p-2">
                      <span className="text-[10px] text-slate-400">Stockout Runway</span>
                      <p className="font-bold text-amber-700">{rec.estimatedStockoutDays} days</p>
                    </div>
                  </div>

                  <p className="mt-2 text-xs text-slate-600">{rec.rationale}</p>

                  {rec.status === 'PENDING' && (
                    canApprovePlan ? (
                      <div className="mt-3 flex gap-2">
                        <button
                          onClick={() => updateRecommendationStatus(rec._id, 'APPROVED')}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-700"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Approve PO Plan
                        </button>
                        <button
                          onClick={() => updateRecommendationStatus(rec._id, 'DISMISSED')}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Dismiss
                        </button>
                      </div>
                    ) : (
                      <p className="mt-2.5 text-[11px] font-medium text-amber-700">
                        Pending approval from Admin or Supply Chain Manager
                      </p>
                    )
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-3 text-sm font-bold text-slate-800">Saved Demand Forecasts</h2>
            <div className="space-y-3">
              {forecasts.map((fc) => (
                <div key={fc._id} className="rounded-xl border border-slate-100 bg-slate-50 p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-bold text-slate-900">{fc.sku}</span> —{' '}
                      <span className="font-medium text-slate-700">{fc.productName}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[10px] font-bold text-indigo-700">
                        Predicted: {fc.predictedDemand} units ({fc.horizonDays}d)
                      </span>
                      <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                        {fc.confidenceScore}% conf
                      </span>
                    </div>
                  </div>
                  <p className="mt-2 text-slate-600">{fc.aiSummary}</p>
                  <p className="mt-1 text-[10px] text-slate-400">
                    Trend: {fc.trend} • Risk: {fc.riskLevel} • Model: {fc.modelUsed}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex h-[440px] min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm sm:h-[580px]">
          <div className="flex items-center gap-2 border-b border-slate-100 bg-slate-900 px-4 py-3 text-white">
            <Bot className="h-5 w-5 text-indigo-400" />
            <div>
              <h2 className="text-sm font-bold">Embedded Supply Chain Copilot</h2>
              <p className="text-[11px] text-slate-400">Live inventory & order-aware Gemini chat</p>
            </div>
          </div>
          <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-4">
            {chatMessages.map((msg, i) => (
              <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-indigo-600 text-white'
                      : 'border border-slate-200 bg-white text-slate-800 shadow-sm'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{msg.content}</p>
                  {msg.modelUsed && (
                    <p className="mt-1 text-[10px] text-slate-400">Model: {msg.modelUsed}</p>
                  )}
                </div>
              </div>
            ))}
            {chatLoading && (
              <div className="text-xs text-slate-400">Copilot is querying live warehouse telemetry...</div>
            )}
          </div>
          <form onSubmit={sendChat} className="flex gap-2 border-t border-slate-100 p-3">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Ask Gemini about stockouts or reorders..."
              className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={chatLoading || !chatInput.trim()}
              className="rounded-xl bg-indigo-600 p-2 text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

function Field({ label, value, onChange, type = 'text' }) {
  return (
    <div>
      <label className="mb-1 block font-semibold text-slate-700">{label}</label>
      <input
        type={type}
        required
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border border-slate-200 px-3 py-2 focus:border-indigo-500 focus:outline-none"
      />
    </div>
  );
}
