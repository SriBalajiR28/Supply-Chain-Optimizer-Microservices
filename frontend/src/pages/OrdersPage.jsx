import React, { useEffect, useState } from 'react';
import { Plus, ShoppingBag, XCircle } from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';

const STATUS_OPTIONS = ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED'];

/**
 * Order Fulfillment & Tracking page connecting to Node.js order-service (/api/orders)
 * with role-aware controls for creating orders, updating status, and cancelling with restock.
 */
export default function OrdersPage() {
  const { user } = useAuth();
  const role = user?.role || '';
  const canCreateOrCancel = ['ADMIN', 'SUPPLY_CHAIN_MANAGER'].includes(role);
  const canUpdateStatus = ['ADMIN', 'SUPPLY_CHAIN_MANAGER', 'WAREHOUSE_MANAGER'].includes(role);

  const [orders, setOrders] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [form, setForm] = useState({
    customerName: '',
    customerEmail: '',
    warehouseCode: 'WH-WEST',
    priority: 'STANDARD',
    shippingAddress: '',
    notes: '',
    sku: '',
    quantity: 5,
  });

  /** Loads all orders and current warehouse inventory options for the order modal. */
  const loadOrders = async () => {
    try {
      const [ordRes, invRes] = await Promise.all([
        axiosClient.get('/api/orders'),
        axiosClient.get('/api/inventory'),
      ]);
      setOrders(ordRes.data);
      setInventory(invRes.data);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load orders.');
    }
  };

  useEffect(() => {
    loadOrders();
  }, []);

  const warehouseItems = inventory.filter((i) => i.warehouseCode === form.warehouseCode);

  /** Creates a new order in order-service, triggering real-time stock deduction in inventory-service. */
  const handleCreateOrder = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    const selectedSku = form.sku || warehouseItems[0]?.sku;
    if (!selectedSku) {
      setError('Select a SKU available in the chosen warehouse.');
      return;
    }
    try {
      const res = await axiosClient.post('/api/orders', {
        customerName: form.customerName,
        customerEmail: form.customerEmail,
        warehouseCode: form.warehouseCode,
        priority: form.priority,
        shippingAddress: form.shippingAddress,
        notes: form.notes,
        items: [{ sku: selectedSku, quantity: Number(form.quantity) }],
      });
      setMessage(`Order ${res.data.orderNumber} created and stock deducted from ${form.warehouseCode}.`);
      setShowCreateModal(false);
      setForm({
        customerName: '',
        customerEmail: '',
        warehouseCode: 'WH-WEST',
        priority: 'STANDARD',
        shippingAddress: '',
        notes: '',
        sku: '',
        quantity: 5,
      });
      loadOrders();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to create order.');
    }
  };

  /** Transitions order fulfillment status (PENDING -> CONFIRMED -> PROCESSING -> SHIPPED -> DELIVERED). */
  const handleStatusChange = async (orderId, status) => {
    setError('');
    try {
      await axiosClient.patch(`/api/orders/${orderId}/status`, { status });
      setMessage(`Order status updated to ${status}.`);
      loadOrders();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to update status.');
    }
  };

  /** Cancels an order and triggers automatic inventory restocking in inventory-service. */
  const handleCancelOrder = async (orderId, orderNumber) => {
    setError('');
    try {
      await axiosClient.post(`/api/orders/${orderId}/cancel`);
      setMessage(`Order ${orderNumber} cancelled and inventory restored.`);
      loadOrders();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to cancel order.');
    }
  };

  const warehouses = [...new Set(inventory.map((i) => i.warehouseCode))];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">Order Fulfillment & Tracking</h1>
          <p className="text-xs text-slate-500 sm:text-sm">
            Node/Express Order Service with real-time Spring Boot stock deduction
          </p>
        </div>
        {canCreateOrCancel ? (
          <button
            onClick={() => {
              const defaultWh = warehouses[0] || 'WH-WEST';
              const firstSku = inventory.find((i) => i.warehouseCode === defaultWh)?.sku || '';
              setForm((prev) => ({ ...prev, warehouseCode: defaultWh, sku: firstSku }));
              setShowCreateModal(true);
            }}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 sm:w-auto"
          >
            <Plus className="h-4 w-4" />
            Create Order
          </button>
        ) : (
          <span className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-500">
            {canUpdateStatus ? 'Fulfillment Mode (Status Updates Only)' : 'Read-Only Order Tracking'}
          </span>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
          {error}
        </div>
      )}
      {message && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-700">
          {message}
        </div>
      )}

      {/* Mobile Card List */}
      <div className="space-y-3 md:hidden">
        {orders.map((order) => (
          <div key={order._id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                <ShoppingBag className="h-4 w-4 text-indigo-500" />
                {order.orderNumber}
              </div>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  order.priority === 'URGENT'
                    ? 'bg-rose-100 text-rose-700'
                    : order.priority === 'EXPRESS'
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-slate-100 text-slate-700'
                }`}
              >
                {order.priority}
              </span>
            </div>

            <div className="mt-2 text-xs">
              <p className="font-semibold text-slate-800">{order.customerName}</p>
              <p className="text-[11px] text-slate-400">{order.customerEmail}</p>
              <p className="mt-1.5 font-medium text-slate-700">
                {order.warehouseCode}: {order.items.map((it) => `${it.sku} × ${it.quantity}`).join(', ')}
              </p>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
              <span className="text-sm font-bold text-slate-900">
                ${Number(order.totalAmount).toLocaleString()}
              </span>
              <div className="flex items-center gap-2">
                {order.status === 'CANCELLED' ? (
                  <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[10px] font-bold text-rose-700">
                    CANCELLED
                  </span>
                ) : canUpdateStatus ? (
                  <select
                    value={order.status}
                    onChange={(e) => handleStatusChange(order._id, e.target.value)}
                    className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700"
                  >
                    {STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[10px] font-bold text-indigo-700">
                    {order.status}
                  </span>
                )}
                {canCreateOrCancel && order.status !== 'CANCELLED' && order.status !== 'DELIVERED' && (
                  <button
                    onClick={() => handleCancelOrder(order._id, order.orderNumber)}
                    className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Cancel
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Desktop / Tablet Table */}
      <div className="hidden overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm md:block">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-100 bg-slate-50 text-[11px] font-semibold uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Order #</th>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Warehouse & Items</th>
              <th className="px-4 py-3">Total</th>
              <th className="px-4 py-3">Priority</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {orders.map((order) => (
              <tr key={order._id} className="hover:bg-slate-50">
                <td className="px-4 py-3 font-bold text-slate-900">
                  <div className="flex items-center gap-1.5">
                    <ShoppingBag className="h-3.5 w-3.5 text-indigo-500" />
                    {order.orderNumber}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <p className="font-semibold text-slate-800">{order.customerName}</p>
                  <p className="text-[11px] text-slate-400">{order.customerEmail}</p>
                </td>
                <td className="px-4 py-3">
                  <p className="font-semibold text-slate-700">{order.warehouseCode}</p>
                  <p className="text-[11px] text-slate-500">
                    {order.items.map((it) => `${it.sku} × ${it.quantity}`).join(', ')}
                  </p>
                </td>
                <td className="px-4 py-3 font-bold text-slate-900">
                  ${Number(order.totalAmount).toLocaleString()}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      order.priority === 'URGENT'
                        ? 'bg-rose-100 text-rose-700'
                        : order.priority === 'EXPRESS'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {order.priority}
                  </span>
                </td>
                <td className="px-4 py-3">
                  {order.status === 'CANCELLED' ? (
                    <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[10px] font-bold text-rose-700">
                      CANCELLED
                    </span>
                  ) : canUpdateStatus ? (
                    <select
                      value={order.status}
                      onChange={(e) => handleStatusChange(order._id, e.target.value)}
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700"
                    >
                      {STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[10px] font-bold text-indigo-700">
                      {order.status}
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 text-right">
                  {canCreateOrCancel && order.status !== 'CANCELLED' && order.status !== 'DELIVERED' && (
                    <button
                      onClick={() => handleCancelOrder(order._id, order.orderNumber)}
                      className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Cancel
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 sm:p-4">
          <div className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-4 shadow-2xl sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Create New Fulfillment Order</h3>
              <button
                onClick={() => setShowCreateModal(false)}
                className="text-xs font-semibold text-slate-400 hover:text-slate-700"
              >
                Close
              </button>
            </div>
            <form onSubmit={handleCreateOrder} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Customer Name</label>
                  <input
                    required
                    value={form.customerName}
                    onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                    placeholder="Apex Logistics Inc."
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Customer Email</label>
                  <input
                    type="email"
                    required
                    value={form.customerEmail}
                    onChange={(e) => setForm({ ...form, customerEmail: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                    placeholder="orders@apex.com"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Warehouse</label>
                  <select
                    value={form.warehouseCode}
                    onChange={(e) => {
                      const nextWh = e.target.value;
                      const firstSku = inventory.find((i) => i.warehouseCode === nextWh)?.sku || '';
                      setForm({ ...form, warehouseCode: nextWh, sku: firstSku });
                    }}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  >
                    {(warehouses.length ? warehouses : ['WH-WEST', 'WH-EAST', 'WH-CENTRAL']).map((wh) => (
                      <option key={wh} value={wh}>
                        {wh}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Priority</label>
                  <select
                    value={form.priority}
                    onChange={(e) => setForm({ ...form, priority: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  >
                    <option value="STANDARD">STANDARD</option>
                    <option value="EXPRESS">EXPRESS</option>
                    <option value="URGENT">URGENT</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-semibold text-slate-700">Product SKU (in {form.warehouseCode})</label>
                  <select
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  >
                    {warehouseItems.map((item) => (
                      <option key={item.id} value={item.sku}>
                        {item.sku} — {item.productName} (Avail: {item.quantityAvailable})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Quantity</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={form.quantity}
                    onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-slate-700">Shipping Address</label>
                <input
                  required
                  value={form.shippingAddress}
                  onChange={(e) => setForm({ ...form, shippingAddress: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  placeholder="742 Supply Blvd, Austin, TX"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700"
                >
                  Submit & Deduct Stock
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
