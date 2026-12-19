import { ArrowRight, Download, Plus, Settings, ShoppingBag } from 'lucide-react';
import { Category, OrderRecord, OrderStatus, Product } from '../../types/nomzy';
import { formatUsd } from '../../utils/storeHours';
import { NomzyVisual } from '../NomzyVisual';
import {
  AdminTab,
  exportOrdersToCsv,
  getNextOrderStatus,
  getStatusTextClass,
  ORDER_STATUSES,
  OverviewData,
} from './adminTypes';

interface AdminOverviewTabProps {
  overview: OverviewData | null;
  orders: OrderRecord[];
  categories: Category[];
  products: Product[];
  loading: boolean;
  onNavigateTab: (tab: AdminTab) => void;
  onOpenNewProduct: () => void;
  onAdvanceOrderStatus: (orderId: number, status: OrderStatus) => void;
}

export function AdminOverviewTab({
  overview,
  orders,
  categories,
  products,
  loading,
  onNavigateTab,
  onOpenNewProduct,
  onAdvanceOrderStatus,
}: AdminOverviewTabProps) {
  const stats = overview?.stats;
  const activeOrders = orders
    .filter((o) => o.status !== 'Completed' && o.status !== 'Cancelled')
    .slice(0, 6);

  const revenueByCat = overview?.revenueByCategory ?? {};
  const maxCatRevenue = Math.max(1, ...Object.values(revenueByCat));

  const paymentCounts = overview?.paymentCounts ?? {};
  const paymentEntries = Object.entries(paymentCounts).sort((a, b) => b[1] - a[1]);
  const totalPayments = Math.max(
    1,
    paymentEntries.reduce((sum, [, count]) => sum + count, 0)
  );

  const deliveryCount = overview?.fulfillmentCounts?.delivery ?? 0;
  const pickupCount = overview?.fulfillmentCounts?.pickup ?? 0;
  const totalFulfillment = Math.max(1, deliveryCount + pickupCount);

  if (loading && !overview) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-28 bg-white border border-[#EAE4DA] rounded-xl animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <div className="xl:col-span-2 h-72 bg-white border border-[#EAE4DA] rounded-xl animate-pulse" />
          <div className="h-72 bg-white border border-[#EAE4DA] rounded-xl animate-pulse" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Quick Actions Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#252525]">Store Snapshot</h2>
          <p className="text-xs text-[#77716A] mt-0.5">
            Live revenue, kitchen queue, and menu performance from your store database.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenNewProduct}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#252525] hover:bg-[#B8945B] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Product</span>
          </button>
          <button
            type="button"
            onClick={() => exportOrdersToCsv(orders)}
            disabled={orders.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white border border-[#EAE4DA] hover:border-[#B8945B] text-[#252525] text-xs font-semibold transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Orders CSV</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('settings')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white border border-[#EAE4DA] hover:border-[#B8945B] text-[#252525] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Store Settings</span>
          </button>
        </div>
      </div>

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-[#EAE4DA] rounded-xl p-5">
          <p className="text-xs font-medium text-[#77716A]">Total Revenue</p>
          <p className="font-mono text-2xl font-bold text-[#252525] mt-2 tabular-nums">
            {formatUsd(stats?.totalRevenueCents ?? 0)}
          </p>
          <p className="text-xs text-[#77716A] mt-2 tabular-nums">
            Today: {formatUsd(stats?.todayRevenueCents ?? 0)} · {stats?.todayOrders ?? 0} orders
          </p>
        </div>

        <div className="bg-white border border-[#EAE4DA] rounded-xl p-5">
          <p className="text-xs font-medium text-[#77716A]">Active Orders</p>
          <p className="font-mono text-2xl font-bold text-[#252525] mt-2 tabular-nums">
            {stats?.pendingOrders ?? 0}
          </p>
          <p className="text-xs text-[#77716A] mt-2 tabular-nums">
            {stats?.completedOrders ?? 0} completed · {stats?.totalOrders ?? 0} total
          </p>
        </div>

        <div className="bg-white border border-[#EAE4DA] rounded-xl p-5">
          <p className="text-xs font-medium text-[#77716A]">Average Order Value</p>
          <p className="font-mono text-2xl font-bold text-[#252525] mt-2 tabular-nums">
            {formatUsd(stats?.avgOrderValueCents ?? 0)}
          </p>
          <p className="text-xs text-[#77716A] mt-2 tabular-nums">
            Delivery {deliveryCount} · Pickup {pickupCount}
          </p>
        </div>

        <div className="bg-white border border-[#EAE4DA] rounded-xl p-5">
          <p className="text-xs font-medium text-[#77716A]">Catalog &amp; Customers</p>
          <p className="font-mono text-2xl font-bold text-[#252525] mt-2 tabular-nums">
            {stats?.totalProducts ?? products.length} Items
          </p>
          <p className="text-xs text-[#77716A] mt-2 tabular-nums">
            {stats?.soldOutProductsCount ?? 0} sold out · {stats?.totalCustomers ?? 0} customers
          </p>
        </div>
      </div>

      {/* Main Split: Active Kitchen Queue + Top Selling Products */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Live Kitchen Queue */}
        <section className="xl:col-span-2 bg-white border border-[#EAE4DA] rounded-xl flex flex-col">
          <div className="px-6 py-4 border-b border-[#EAE4DA] flex items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-bold text-[#252525]">Live Order Queue</h3>
              <p className="text-xs text-[#77716A]">
                Orders currently awaiting kitchen prep or handoff
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('orders')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#B8945B] hover:text-[#252525] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>All Orders</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {activeOrders.length === 0 ? (
            <div className="p-10 text-center flex-1 flex flex-col items-center justify-center">
              <ShoppingBag className="w-6 h-6 text-[#B8945B] mb-2" />
              <p className="text-sm font-medium text-[#252525]">Kitchen queue is clear</p>
              <p className="text-xs text-[#77716A] mt-1">
                New customer orders will appear here automatically for quick status updates.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#EAE4DA] text-[#77716A] bg-[#F8F5EF]/60">
                  <tr>
                    <th className="py-2.5 px-5 font-medium">Order</th>
                    <th className="py-2.5 px-4 font-medium">Customer</th>
                    <th className="py-2.5 px-4 font-medium">Type</th>
                    <th className="py-2.5 px-4 font-medium">Status</th>
                    <th className="py-2.5 px-4 font-medium text-right">Total</th>
                    <th className="py-2.5 px-5 font-medium text-right">Next Step</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE4DA]">
                  {activeOrders.map((ord) => {
                    const nextStatus = getNextOrderStatus(ord);
                    return (
                      <tr key={ord.id} className="hover:bg-[#F8F5EF]/45 transition-colors">
                        <td className="py-3 px-5 font-mono font-semibold text-[#252525] whitespace-nowrap">
                          {ord.orderNumber}
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-medium text-[#252525] block truncate max-w-[150px]">
                            {ord.customerName}
                          </span>
                          <span className="text-[11px] text-[#77716A] font-mono tabular-nums">
                            {ord.items.reduce((s, it) => s + it.quantity, 0)} items
                          </span>
                        </td>
                        <td className="py-3 px-4 text-[#77716A] capitalize whitespace-nowrap">
                          {ord.fulfillmentType} · {ord.paymentMethod}
                        </td>
                        <td
                          className={`py-3 px-4 font-semibold whitespace-nowrap ${getStatusTextClass(ord.status)}`}
                        >
                          {ord.status}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-semibold text-[#252525] tabular-nums whitespace-nowrap">
                          {formatUsd(ord.totalCents)}
                        </td>
                        <td className="py-3 px-5 text-right whitespace-nowrap">
                          {nextStatus && (
                            <button
                              type="button"
                              onClick={() => onAdvanceOrderStatus(ord.id, nextStatus)}
                              className="px-3 py-1.5 rounded-md bg-[#252525] hover:bg-[#B8945B] text-white text-[11px] font-semibold transition-colors cursor-pointer"
                            >
                              {nextStatus === 'Out for Delivery'
                                ? 'Dispatch'
                                : nextStatus === 'Ready for Pickup'
                                  ? 'Mark Ready'
                                  : `Mark ${nextStatus}`}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Top Selling Products */}
        <section className="bg-white border border-[#EAE4DA] rounded-xl flex flex-col">
          <div className="px-6 py-4 border-b border-[#EAE4DA] flex items-center justify-between gap-2">
            <h3 className="font-display text-lg font-bold text-[#252525]">Top Sellers</h3>
            <button
              type="button"
              onClick={() => onNavigateTab('products')}
              className="text-xs font-semibold text-[#B8945B] hover:text-[#252525] cursor-pointer"
            >
              Manage Menu
            </button>
          </div>

          {!overview || overview.topProducts.length === 0 ? (
            <div className="p-8 text-center flex-1 flex items-center justify-center text-xs text-[#77716A]">
              Sales rankings will populate once customer orders are recorded.
            </div>
          ) : (
            <ul className="divide-y divide-[#EAE4DA]">
              {overview.topProducts.map((item) => (
                <li key={item.name} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-lg overflow-hidden bg-[#EFEAE1] shrink-0">
                      <NomzyVisual src={item.imageUrl} alt={item.name} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#252525] truncate">{item.name}</p>
                      <p className="text-[11px] text-[#77716A] tabular-nums">
                        {item.quantity} sold
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-xs font-semibold text-[#252525] tabular-nums shrink-0">
                    {formatUsd(item.revenueCents)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Analytics Row: Orders by Status + Revenue by Category + Payment Mix */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Orders by Status */}
        <section className="bg-white border border-[#EAE4DA] rounded-xl p-6 space-y-4">
          <h3 className="font-display text-lg font-bold text-[#252525]">Orders by Status</h3>
          <div className="space-y-3">
            {ORDER_STATUSES.map((st) => {
              const count = overview?.statusCounts?.[st] ?? 0;
              const max = Math.max(1, stats?.totalOrders ?? 1);
              const pct = Math.round((count / max) * 100);
              return (
                <div key={st} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#252525]">{st}</span>
                    <span className="font-mono text-[#77716A] tabular-nums">{count}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#F8F5EF] overflow-hidden">
                    <div
                      className="h-full bg-[#B8945B] rounded-full transition-all duration-200"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Category Mix & Revenue */}
        <section className="bg-white border border-[#EAE4DA] rounded-xl p-6 space-y-4">
          <h3 className="font-display text-lg font-bold text-[#252525]">Category Performance</h3>
          <div className="space-y-3">
            {categories.map((cat) => {
              const itemCount = overview?.categoryCounts?.[cat.name] ?? 0;
              const rev = revenueByCat[cat.name] ?? 0;
              const pct =
                maxCatRevenue > 1
                  ? Math.round((rev / maxCatRevenue) * 100)
                  : Math.round((itemCount / Math.max(1, products.length)) * 100);
              return (
                <div key={cat.id} className="space-y-1">
                  <div className="flex justify-between text-xs gap-2">
                    <span className="text-[#252525] truncate">
                      {cat.name}{' '}
                      <span className="text-[#77716A]">({itemCount})</span>
                    </span>
                    <span className="font-mono text-[#252525] tabular-nums shrink-0">
                      {formatUsd(rev)}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#F8F5EF] overflow-hidden">
                    <div
                      className="h-full bg-[#252525] rounded-full transition-all duration-200"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Payment & Fulfillment Mix */}
        <section className="bg-white border border-[#EAE4DA] rounded-xl p-6 space-y-5">
          <div>
            <h3 className="font-display text-lg font-bold text-[#252525]">Payment Methods</h3>
            <div className="mt-4 space-y-3">
              {paymentEntries.length === 0 ? (
                <p className="text-xs text-[#77716A]">No payments recorded yet.</p>
              ) : (
                paymentEntries.map(([method, count]) => (
                  <div key={method} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-[#252525]">{method}</span>
                      <span className="font-mono text-[#77716A] tabular-nums">
                        {count} ({Math.round((count / totalPayments) * 100)}%)
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#F8F5EF] overflow-hidden">
                      <div
                        className="h-full bg-[#B8945B] rounded-full"
                        style={{ width: `${Math.round((count / totalPayments) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-[#EAE4DA] space-y-2.5">
            <h4 className="text-xs font-semibold text-[#252525]">Fulfillment Split</h4>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <p className="text-[#77716A]">Delivery</p>
                <p className="font-mono text-base font-bold text-[#252525] tabular-nums mt-0.5">
                  {Math.round((deliveryCount / totalFulfillment) * 100)}%
                </p>
              </div>
              <div>
                <p className="text-[#77716A]">Store Pickup</p>
                <p className="font-mono text-base font-bold text-[#252525] tabular-nums mt-0.5">
                  {Math.round((pickupCount / totalFulfillment) * 100)}%
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
