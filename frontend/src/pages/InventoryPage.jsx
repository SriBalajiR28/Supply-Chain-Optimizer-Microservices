import React, { useEffect, useState } from 'react';
import {
  Plus,
  Search,
  AlertTriangle,
  PackagePlus,
  Trash2,
  ArrowUpCircle,
} from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';

/**
 * Inventory & Product Catalog management page with search, warehouse filtering,
 * low-stock alerts, role-based action buttons, and restock/creation modals.
 */
export default function InventoryPage() {
  const { user } = useAuth();
  const role = user?.role || '';
  const canManageProducts = ['ADMIN', 'INVENTORY_MANAGER', 'SUPPLY_CHAIN_MANAGER'].includes(role);
  const canDelete = ['ADMIN', 'INVENTORY_MANAGER'].includes(role);

  const [activeTab, setActiveTab] = useState('inventory');
  const [inventory, setInventory] = useState([]);
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState('');
  const [warehouseFilter, setWarehouseFilter] = useState('ALL');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [showProductModal, setShowProductModal] = useState(false);
  const [showInventoryModal, setShowInventoryModal] = useState(false);
  const [restockTarget, setRestockTarget] = useState(null);
  const [restockQty, setRestockQty] = useState(50);

  const [productForm, setProductForm] = useState({
    sku: '',
    name: '',
    category: 'Automation',
    description: '',
    unitPrice: 100,
    supplierName: '',
    leadTimeDays: 5,
  });

  const [inventoryForm, setInventoryForm] = useState({
    sku: '',
    warehouseCode: 'WH-WEST',
    warehouseLocation: 'Los Angeles, CA',
    quantityAvailable: 50,
    reorderPoint: 25,
    safetyStock: 15,
    maxCapacity: 500,
  });

  /** Loads warehouse stock records and master product catalog in parallel. */
  const loadData = async () => {
    try {
      const [invRes, prodRes] = await Promise.all([
        axiosClient.get('/api/inventory'),
        axiosClient.get('/api/products'),
      ]);
      setInventory(invRes.data);
      setProducts(prodRes.data);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load inventory data');
    }
  };

  useEffect(() => {
    loadData();
    const handleRefresh = () => {
      loadData();
    };
    window.addEventListener('supplychain:updated', handleRefresh);
    return () => window.removeEventListener('supplychain:updated', handleRefresh);
  }, []);

  /** Submits a new product to Spring Boot POST /api/products. */
  const handleCreateProduct = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await axiosClient.post('/api/products', {
        ...productForm,
        unitPrice: Number(productForm.unitPrice),
        leadTimeDays: Number(productForm.leadTimeDays),
      });
      setShowProductModal(false);
      setProductForm({
        sku: '',
        name: '',
        category: 'Automation',
        description: '',
        unitPrice: 100,
        supplierName: '',
        leadTimeDays: 5,
      });
      setMessage('Product created successfully.');
      loadData();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to create product.');
    }
  };

  /** Assigns or updates stock quantity and reorder thresholds in a warehouse via POST /api/inventory. */
  const handleUpsertInventory = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await axiosClient.post('/api/inventory', {
        ...inventoryForm,
        quantityAvailable: Number(inventoryForm.quantityAvailable),
        reorderPoint: Number(inventoryForm.reorderPoint),
        safetyStock: Number(inventoryForm.safetyStock),
        maxCapacity: Number(inventoryForm.maxCapacity),
      });
      setShowInventoryModal(false);
      setMessage('Warehouse inventory saved.');
      loadData();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to save inventory record.');
    }
  };

  /** Adds replenishment units to an existing warehouse SKU via POST /api/inventory/restock. */
  const handleRestock = async (e) => {
    e.preventDefault();
    if (!restockTarget) return;
    setError('');
    try {
      await axiosClient.post('/api/inventory/restock', {
        sku: restockTarget.sku,
        warehouseCode: restockTarget.warehouseCode,
        quantity: Number(restockQty),
        reason: 'Manual dashboard restock',
      });
      setMessage(`Restocked +${restockQty} units of ${restockTarget.sku} in ${restockTarget.warehouseCode}.`);
      setRestockTarget(null);
      loadData();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to restock.');
    }
  };

  /** Deletes a warehouse stock entry (allowed for ADMIN and INVENTORY_MANAGER). */
  const handleDeleteInventory = async (id) => {
    try {
      await axiosClient.delete(`/api/inventory/${id}`);
      loadData();
    } catch (err) {
      setError(err.response?.data?.error || 'Delete failed (requires Admin/Inventory Manager role).');
    }
  };

  /** Deletes a product from the master catalog (allowed for ADMIN and INVENTORY_MANAGER). */
  const handleDeleteProduct = async (id) => {
    try {
      await axiosClient.delete(`/api/products/${id}`);
      loadData();
    } catch (err) {
      setError(err.response?.data?.error || 'Delete failed.');
    }
  };

  const lowStockCount = inventory.filter((i) => i.status !== 'IN_STOCK').length;
  const warehouses = ['ALL', ...new Set(inventory.map((i) => i.warehouseCode))];

  const filteredInventory = inventory.filter((item) => {
    const matchesWarehouse = warehouseFilter === 'ALL' || item.warehouseCode === warehouseFilter;
    const matchesSearch =
      !search ||
      item.sku.toLowerCase().includes(search.toLowerCase()) ||
      item.productName.toLowerCase().includes(search.toLowerCase());
    return matchesWarehouse && matchesSearch;
  });

  const filteredProducts = products.filter(
    (p) =>
      !search ||
      p.sku.toLowerCase().includes(search.toLowerCase()) ||
      p.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">Inventory & Warehouse Control</h1>
          <p className="text-xs text-slate-500 sm:text-sm">
            Powered by Spring Boot Inventory Service & MongoDB
          </p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          {canManageProducts && (
            <button
              onClick={() => setShowProductModal(true)}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 sm:flex-none"
            >
              <PackagePlus className="h-4 w-4 text-indigo-600" />
              New Product
            </button>
          )}
          <button
            onClick={() => {
              setInventoryForm((prev) => ({
                ...prev,
                sku: products[0]?.sku || '',
              }));
              setShowInventoryModal(true);
            }}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 sm:flex-none"
          >
            <Plus className="h-4 w-4" />
            Add / Update Stock
          </button>
        </div>
      </div>

      {lowStockCount > 0 && (
        <div className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-800">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
          <span>
            <strong>{lowStockCount} inventory record(s)</strong> are currently at or below reorder thresholds. Use Restock or the AI Optimizer to replenish.
          </span>
        </div>
      )}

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

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="flex w-full rounded-xl border border-slate-200 bg-white p-1 sm:w-auto">
          <button
            onClick={() => setActiveTab('inventory')}
            className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition sm:flex-none sm:px-4 ${
              activeTab === 'inventory' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            Warehouse Stock ({inventory.length})
          </button>
          <button
            onClick={() => setActiveTab('products')}
            className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition sm:flex-none sm:px-4 ${
              activeTab === 'products' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            Product Catalog ({products.length})
          </button>
        </div>

        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
          {activeTab === 'inventory' && (
            <select
              value={warehouseFilter}
              onChange={(e) => setWarehouseFilter(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 sm:w-auto"
            >
              {warehouses.map((w) => (
                <option key={w} value={w}>
                  {w === 'ALL' ? 'All Warehouses' : w}
                </option>
              ))}
            </select>
          )}
          <div className="relative w-full sm:w-56">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search SKU or name..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-8 pr-3 text-xs focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {activeTab === 'inventory' ? (
        <>
          <div className="space-y-3 md:hidden">
            {filteredInventory.map((item) => (
              <div key={item.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-slate-900">{item.sku}</p>
                    <p className="text-sm font-semibold text-slate-800">{item.productName}</p>
                    <p className="text-[11px] text-slate-500">
                      {item.warehouseCode} • {item.warehouseLocation}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      item.status === 'IN_STOCK'
                        ? 'bg-emerald-100 text-emerald-700'
                        : item.status === 'LOW_STOCK'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-rose-100 text-rose-700'
                    }`}
                  >
                    {item.status}
                  </span>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                  <div>
                    <span className="font-bold text-slate-900">{item.quantityAvailable}</span>{' '}
                    <span className="text-slate-500">
                      avail (Reorder {item.reorderPoint} / Safety {item.safetyStock})
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        setRestockTarget(item);
                        setRestockQty(50);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
                    >
                      <ArrowUpCircle className="h-3.5 w-3.5" />
                      Restock
                    </button>
                    {canDelete && (
                      <button
                        onClick={() => handleDeleteInventory(item.id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        title="Delete record"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="hidden overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm md:block">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50 text-[11px] font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">SKU / Product</th>
                <th className="px-4 py-3">Warehouse</th>
                <th className="px-4 py-3">Available</th>
                <th className="px-4 py-3">Reorder / Safety</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredInventory.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <p className="font-bold text-slate-900">{item.sku}</p>
                    <p className="text-slate-600">{item.productName}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-800">{item.warehouseCode}</p>
                    <p className="text-[11px] text-slate-400">{item.warehouseLocation}</p>
                  </td>
                  <td className="px-4 py-3 font-bold text-slate-900">{item.quantityAvailable}</td>
                  <td className="px-4 py-3 text-slate-600">
                    {item.reorderPoint} / {item.safetyStock}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        item.status === 'IN_STOCK'
                          ? 'bg-emerald-100 text-emerald-700'
                          : item.status === 'LOW_STOCK'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-700'
                      }`}
                    >
                      {item.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-2">
                      <button
                        onClick={() => {
                          setRestockTarget(item);
                          setRestockQty(50);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
                      >
                        <ArrowUpCircle className="h-3.5 w-3.5" />
                        Restock
                      </button>
                      {canDelete && (
                        <button
                          onClick={() => handleDeleteInventory(item.id)}
                          className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          title="Delete record"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </>
      ) : (
        <>
          <div className="space-y-3 md:hidden">
            {filteredProducts.map((p) => (
              <div key={p.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-slate-900">{p.sku}</p>
                    <p className="text-sm font-semibold text-slate-800">{p.name}</p>
                    <p className="text-[11px] text-slate-400">
                      {p.category} • {p.supplierName}
                    </p>
                  </div>
                  <span className="text-sm font-bold text-slate-900">${p.unitPrice.toFixed(2)}</span>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs text-slate-600">
                  <span>Lead time: {p.leadTimeDays} days</span>
                  {canDelete ? (
                    <button
                      onClick={() => handleDeleteProduct(p.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  ) : (
                    <span className="text-[11px] text-slate-400">Read-only</span>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="hidden overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm md:block">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50 text-[11px] font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">SKU</th>
                <th className="px-4 py-3">Name & Category</th>
                <th className="px-4 py-3">Supplier</th>
                <th className="px-4 py-3">Unit Price</th>
                <th className="px-4 py-3">Lead Time</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredProducts.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-bold text-slate-900">{p.sku}</td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-800">{p.name}</p>
                    <p className="text-[11px] text-slate-400">{p.category}</p>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{p.supplierName}</td>
                  <td className="px-4 py-3 font-semibold text-slate-800">${p.unitPrice.toFixed(2)}</td>
                  <td className="px-4 py-3 text-slate-600">{p.leadTimeDays} days</td>
                  <td className="px-4 py-3 text-right">
                    {canDelete ? (
                      <button
                        onClick={() => handleDeleteProduct(p.id)}
                        className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    ) : (
                      <span className="text-[11px] text-slate-400">Read-only</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </>
      )}

      {showProductModal && (
        <Modal title="Create Catalog Product" onClose={() => setShowProductModal(false)}>
          <form onSubmit={handleCreateProduct} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input label="SKU" required value={productForm.sku} onChange={(v) => setProductForm({ ...productForm, sku: v })} placeholder="SKU-1007" />
              <Input label="Category" required value={productForm.category} onChange={(v) => setProductForm({ ...productForm, category: v })} />
            </div>
            <Input label="Product Name" required value={productForm.name} onChange={(v) => setProductForm({ ...productForm, name: v })} />
            <Input label="Supplier Name" required value={productForm.supplierName} onChange={(v) => setProductForm({ ...productForm, supplierName: v })} />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input label="Unit Price ($)" type="number" step="0.01" required value={productForm.unitPrice} onChange={(v) => setProductForm({ ...productForm, unitPrice: v })} />
              <Input label="Lead Time (Days)" type="number" required value={productForm.leadTimeDays} onChange={(v) => setProductForm({ ...productForm, leadTimeDays: v })} />
            </div>
            <Input label="Description" value={productForm.description} onChange={(v) => setProductForm({ ...productForm, description: v })} />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowProductModal(false)} className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-600">
                Cancel
              </button>
              <button type="submit" className="rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white">
                Save Product
              </button>
            </div>
          </form>
        </Modal>
      )}

      {showInventoryModal && (
        <Modal title="Assign / Update Warehouse Stock" onClose={() => setShowInventoryModal(false)}>
          <form onSubmit={handleUpsertInventory} className="space-y-3 text-xs">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Product SKU</label>
              <select
                required
                value={inventoryForm.sku}
                onChange={(e) => setInventoryForm({ ...inventoryForm, sku: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.sku}>
                    {p.sku} — {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input label="Warehouse Code" required value={inventoryForm.warehouseCode} onChange={(v) => setInventoryForm({ ...inventoryForm, warehouseCode: v })} />
              <Input label="Location" required value={inventoryForm.warehouseLocation} onChange={(v) => setInventoryForm({ ...inventoryForm, warehouseLocation: v })} />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Input label="Quantity" type="number" required value={inventoryForm.quantityAvailable} onChange={(v) => setInventoryForm({ ...inventoryForm, quantityAvailable: v })} />
              <Input label="Reorder Point" type="number" required value={inventoryForm.reorderPoint} onChange={(v) => setInventoryForm({ ...inventoryForm, reorderPoint: v })} />
              <Input label="Safety Stock" type="number" required value={inventoryForm.safetyStock} onChange={(v) => setInventoryForm({ ...inventoryForm, safetyStock: v })} />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowInventoryModal(false)} className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-600">
                Cancel
              </button>
              <button type="submit" className="rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white">
                Save Stock
              </button>
            </div>
          </form>
        </Modal>
      )}

      {restockTarget && (
        <Modal title={`Restock ${restockTarget.sku} (${restockTarget.warehouseCode})`} onClose={() => setRestockTarget(null)}>
          <form onSubmit={handleRestock} className="space-y-4 text-xs">
            <p className="text-slate-600">
              Current quantity: <strong>{restockTarget.quantityAvailable}</strong> units.
            </p>
            <Input label="Units to Add" type="number" min="1" required value={restockQty} onChange={setRestockQty} />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRestockTarget(null)} className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-600">
                Cancel
              </button>
              <button type="submit" className="rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white">
                Confirm Restock
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

function Modal({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 sm:p-4">
      <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-4 shadow-2xl sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">{title}</h3>
          <button onClick={onClose} className="text-xs font-semibold text-slate-400 hover:text-slate-700">
            Close
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Input({ label, value, onChange, type = 'text', ...rest }) {
  return (
    <div>
      <label className="mb-1 block font-semibold text-slate-700">{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border border-slate-200 px-3 py-2 focus:border-indigo-500 focus:outline-none"
        {...rest}
      />
    </div>
  );
}
