import {
  Download,
  Eye,
  Printer,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { OrderRecord, OrderStatus } from '../../types/nomzy';
import { formatUsd } from '../../utils/storeHours';
import {
  exportOrdersToCsv,
  getNextOrderStatus,
  getStatusTextClass,
  ORDER_STATUSES,
} from './adminTypes';

interface AdminOrdersTabProps {
  orders: OrderRecord[];
  loading: boolean;
  autoRefresh: boolean;
  onToggleAutoRefresh: () => void;
  onUpdateStatus: (orderId: number, status: OrderStatus) => Promise<void>;
  onDeleteOrder: (orderId: number) => Promise<void>;
  onManualRefresh: () => void;
}

export function AdminOrdersTab({
  orders,
  loading,
  autoRefresh,
  onToggleAutoRefresh,
  onUpdateStatus,
  onDeleteOrder,
  onManualRefresh,
}: AdminOrdersTabProps) {
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [fulfillmentFilter, setFulfillmentFilter] = useState<string>('All');
  const [paymentFilter, setPaymentFilter] = useState<string>('All');
  const [search, setSearch] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<OrderRecord | null>(null);

  const paymentOptions = useMemo(() => {
    const set = new Set<string>(['KHQR', 'Cash on Delivery', 'Pay at Store']);
    for (const o of orders) set.add(o.paymentMethod);
    return Array.from(set);
  }, [orders]);

  const filtered = useMemo(() => {
    return orders.filter((o) => {
      if (statusFilter !== 'All' && o.status !== statusFilter) return false;
      if (fulfillmentFilter !== 'All' && o.fulfillmentType !== fulfillmentFilter) return false;
      if (paymentFilter !== 'All' && o.paymentMethod !== paymentFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          o.orderNumber.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          o.customerPhone.toLowerCase().includes(q) ||
          o.deliveryAddress.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [orders, statusFilter, fulfillmentFilter, paymentFilter, search]);

  const statusCounts = useMemo(() => {
    const map: Record<string, number> = { All: orders.length };
    for (const st of ORDER_STATUSES) map[st] = 0;
    for (const o of orders) map[o.status] = (map[o.status] ?? 0) + 1;
    return map;
  }, [orders]);

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    const id = confirmDelete.id;
    setConfirmDelete(null);
    if (selectedOrder?.id === id) setSelectedOrder(null);
    await onDeleteOrder(id);
  };

  return (
    <div className="space-y-5">
      {/* Header Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#252525]">Order Management</h2>
          <p className="text-xs text-[#77716A] mt-0.5">
            Track live kitchen orders, update fulfillment status, print receipts, or export reports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleAutoRefresh}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              autoRefresh
                ? 'bg-[#252525] text-white border-[#252525]'
                : 'bg-white text-[#77716A] border-[#EAE4DA] hover:text-[#252525]'
            }`}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{autoRefresh ? 'Auto-Refresh: On' : 'Auto-Refresh: Off'}</span>
          </button>

          <button
            type="button"
            onClick={onManualRefresh}
            className="px-3 py-2 rounded-lg bg-white border border-[#EAE4DA] hover:border-[#B8945B] text-xs font-semibold text-[#252525] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Refresh
          </button>

          <button
            type="button"
            onClick={() => exportOrdersToCsv(filtered)}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#252525] hover:bg-[#B8945B] text-white text-xs font-semibold transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Status Segmented Tabs */}
      <div className="flex items-center gap-1 overflow-x-auto pb-1">
        {(['All', ...ORDER_STATUSES] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
              statusFilter === st
                ? 'bg-[#252525] text-white'
                : 'bg-white border border-[#EAE4DA] text-[#77716A] hover:text-[#252525]'
            }`}
          >
            {st} ({statusCounts[st] ?? 0})
          </button>
        ))}
      </div>

      {/* Search + Fulfillment + Payment Filters */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-4 h-4 text-[#77716A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order #, name, phone, address..."
            aria-label="Search orders"
            className="w-full h-9 pl-9 pr-3 text-xs bg-white border border-[#EAE4DA] rounded-lg text-[#252525] focus:outline-none focus:border-[#B8945B]"
          />
        </div>

        <select
          value={fulfillmentFilter}
          onChange={(e) => setFulfillmentFilter(e.target.value)}
          aria-label="Filter by fulfillment type"
          className="h-9 px-3 text-xs bg-white border border-[#EAE4DA] rounded-lg text-[#252525] cursor-pointer"
        >
          <option value="All">All Fulfillment</option>
          <option value="delivery">Delivery</option>
          <option value="pickup">Store Pickup</option>
        </select>

        <select
          value={paymentFilter}
          onChange={(e) => setPaymentFilter(e.target.value)}
          aria-label="Filter by payment method"
          className="h-9 px-3 text-xs bg-white border border-[#EAE4DA] rounded-lg text-[#252525] cursor-pointer"
        >
          <option value="All">All Payments</option>
          {paymentOptions.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </div>

      {/* Orders Table */}
      <div className="bg-white border border-[#EAE4DA] rounded-xl overflow-hidden">
        {loading && orders.length === 0 ? (
          <div className="h-56 animate-pulse bg-[#F8F5EF]/40" />
        ) : filtered.length === 0 ? (
          <div className="py-14 px-6 text-center text-sm text-[#77716A]">
            No orders match the current filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#EAE4DA] text-[#77716A] bg-[#F8F5EF]/50">
                <tr>
                  <th className="py-2.5 px-5 font-medium">Order</th>
                  <th className="py-2.5 px-4 font-medium">Customer</th>
                  <th className="py-2.5 px-4 font-medium">Items</th>
                  <th className="py-2.5 px-4 font-medium">Payment</th>
                  <th className="py-2.5 px-4 font-medium text-right">Total</th>
                  <th className="py-2.5 px-4 font-medium">Status</th>
                  <th className="py-2.5 px-5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAE4DA]">
                {filtered.map((ord) => {
                  const nextStatus = getNextOrderStatus(ord);
                  const totalItems = ord.items.reduce((sum, i) => sum + i.quantity, 0);
                  return (
                    <tr key={ord.id} className="hover:bg-[#F8F5EF]/45 transition-colors">
                      <td className="py-3 px-5 whitespace-nowrap">
                        <p className="font-mono font-semibold text-[#252525]">{ord.orderNumber}</p>
                        <p className="text-[11px] text-[#77716A] tabular-nums">
                          {new Date(ord.createdAt).toLocaleString()}
                        </p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-[#252525]">{ord.customerName}</p>
                        <p className="text-[11px] text-[#77716A] font-mono">{ord.customerPhone}</p>
                      </td>
                      <td className="py-3 px-4 text-[#77716A] max-w-[200px]">
                        <p className="truncate text-[#252525]">
                          {ord.items.map((it) => `${it.quantity}x ${it.productName}`).join(', ')}
                        </p>
                        <p className="text-[11px] tabular-nums">
                          {totalItems} item{totalItems === 1 ? '' : 's'} ·{' '}
                          <span className="capitalize">{ord.fulfillmentType}</span>
                        </p>
                      </td>
                      <td className="py-3 px-4 text-[#77716A] whitespace-nowrap">
                        {ord.paymentMethod}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold text-[#252525] tabular-nums whitespace-nowrap">
                        {formatUsd(ord.totalCents)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <select
                          value={ord.status}
                          onChange={(e) => onUpdateStatus(ord.id, e.target.value as OrderStatus)}
                          aria-label={`Status for order ${ord.orderNumber}`}
                          className={`h-8 px-2.5 text-xs font-semibold bg-[#F8F5EF] border border-[#EAE4DA] rounded-md cursor-pointer focus:outline-none focus:border-[#B8945B] ${getStatusTextClass(ord.status)}`}
                        >
                          {ORDER_STATUSES.map((st) => (
                            <option key={st} value={st} className="text-[#252525]">
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {nextStatus && (
                            <button
                              type="button"
                              onClick={() => onUpdateStatus(ord.id, nextStatus)}
                              className="px-2.5 py-1 rounded-md bg-[#252525] hover:bg-[#B8945B] text-white text-[11px] font-semibold transition-colors cursor-pointer"
                            >
                              Next
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setSelectedOrder(ord)}
                            title="View receipt"
                            aria-label={`View receipt for ${ord.orderNumber}`}
                            className="p-1.5 text-[#77716A] hover:text-[#252525] cursor-pointer"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(ord)}
                            title="Delete order"
                            aria-label={`Delete order ${ord.orderNumber}`}
                            className="p-1.5 text-[#77716A] hover:text-red-700 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Order Detail / Printable Receipt Modal */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 bg-[#252525]/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedOrder(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-[#EAE4DA] rounded-xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 shadow-2xl"
          >
            <div className="flex items-start justify-between pb-3 border-b border-[#EAE4DA]">
              <div>
                <p className="text-xs text-[#77716A]">Order Receipt</p>
                <h3 className="font-mono text-xl font-bold text-[#252525] mt-0.5">
                  {selectedOrder.orderNumber}
                </h3>
                <p className="text-xs text-[#77716A] mt-0.5">
                  {new Date(selectedOrder.createdAt).toLocaleString()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                aria-label="Close receipt"
                className="w-8 h-8 rounded-lg hover:bg-[#F8F5EF] flex items-center justify-center text-[#77716A] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <p className="text-[#77716A]">Customer</p>
                <p className="font-semibold text-[#252525] mt-0.5">{selectedOrder.customerName}</p>
                <p className="font-mono text-[#77716A]">{selectedOrder.customerPhone}</p>
                {selectedOrder.customerEmail && (
                  <p className="text-[#77716A] truncate">{selectedOrder.customerEmail}</p>
                )}
              </div>
              <div>
                <p className="text-[#77716A]">Fulfillment &amp; Payment</p>
                <p className="font-semibold text-[#252525] capitalize mt-0.5">
                  {selectedOrder.fulfillmentType} · {selectedOrder.paymentMethod}
                </p>
                <p className="text-[#77716A] mt-0.5">
                  {selectedOrder.fulfillmentType === 'delivery'
                    ? selectedOrder.deliveryAddress
                    : selectedOrder.pickupTime || 'Store Pickup'}
                </p>
              </div>
            </div>

            {selectedOrder.deliveryInstructions && (
              <div className="p-3 rounded-lg bg-[#F8F5EF] border border-[#EAE4DA] text-xs text-[#252525]">
                <span className="font-semibold">Customer note:</span>{' '}
                {selectedOrder.deliveryInstructions}
              </div>
            )}

            <div className="border-t border-b border-[#EAE4DA] py-3 space-y-2 text-xs">
              {selectedOrder.items.map((it) => (
                <div key={it.id} className="flex justify-between gap-3">
                  <div>
                    <span className="font-mono font-semibold text-[#252525] mr-1.5">
                      {it.quantity}x
                    </span>
                    <span className="text-[#252525] font-medium">{it.productName}</span>
                    {it.optionsText && (
                      <p className="text-[11px] text-[#77716A] pl-5">{it.optionsText}</p>
                    )}
                  </div>
                  <span className="font-mono font-semibold text-[#252525] tabular-nums shrink-0">
                    {formatUsd(it.lineTotalCents)}
                  </span>
                </div>
              ))}
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-[#77716A]">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums text-[#252525]">
                  {formatUsd(selectedOrder.subtotalCents)}
                </span>
              </div>
              {selectedOrder.discountCents > 0 && (
                <div className="flex justify-between text-[#9E7B42]">
                  <span>Discount ({selectedOrder.promoCode})</span>
                  <span className="font-mono tabular-nums">
                    -{formatUsd(selectedOrder.discountCents)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-[#77716A]">
                <span>Delivery Fee</span>
                <span className="font-mono tabular-nums text-[#252525]">
                  {selectedOrder.deliveryFeeCents === 0
                    ? 'Free'
                    : formatUsd(selectedOrder.deliveryFeeCents)}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#EAE4DA] text-sm font-bold text-[#252525]">
                <span>Total</span>
                <span className="font-mono tabular-nums">{formatUsd(selectedOrder.totalCents)}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#EAE4DA]">
              <select
                value={selectedOrder.status}
                onChange={async (e) => {
                  const next = e.target.value as OrderStatus;
                  await onUpdateStatus(selectedOrder.id, next);
                  setSelectedOrder((prev) => (prev ? { ...prev, status: next } : null));
                }}
                aria-label="Update receipt order status"
                className="h-9 px-3 text-xs font-semibold bg-[#F8F5EF] border border-[#EAE4DA] rounded-lg text-[#252525]"
              >
                {ORDER_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#252525] hover:bg-[#B8945B] text-white text-xs font-semibold cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Receipt</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 bg-[#252525]/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setConfirmDelete(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-[#EAE4DA] rounded-xl max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <h3 className="font-display text-xl font-bold text-[#252525]">Delete Order?</h3>
            <p className="text-sm text-[#77716A]">
              Permanently remove order{' '}
              <strong className="font-mono text-[#252525]">{confirmDelete.orderNumber}</strong> from
              the database? This action cannot be undone.
            </p>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 rounded-lg bg-[#F8F5EF] border border-[#EAE4DA] text-xs font-semibold text-[#252525] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-semibold cursor-pointer"
              >
                Delete Order
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
