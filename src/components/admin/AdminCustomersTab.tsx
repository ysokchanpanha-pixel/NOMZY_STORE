import { Search, Shield, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { OrderRecord } from '../../types/nomzy';
import { formatUsd } from '../../utils/storeHours';
import { AdminCustomerRow, getStatusTextClass } from './adminTypes';

interface AdminCustomersTabProps {
  customers: AdminCustomerRow[];
  currentUserId: number;
  apiFetch: (url: string, init?: RequestInit) => Promise<Response>;
  onRefresh: () => Promise<void>;
  showToast: (msg: string) => void;
}

export function AdminCustomersTab({
  customers,
  currentUserId,
  apiFetch,
  onRefresh,
  showToast,
}: AdminCustomersTabProps) {
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'customer' | 'admin'>('all');
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  const [drawerCustomer, setDrawerCustomer] = useState<AdminCustomerRow | null>(null);
  const [drawerOrders, setDrawerOrders] = useState<OrderRecord[]>([]);
  const [loadingDrawer, setLoadingDrawer] = useState(false);

  const filtered = useMemo(() => {
    return customers.filter((c) => {
      if (roleFilter !== 'all' && c.role !== roleFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          c.fullName.toLowerCase().includes(q) ||
          c.email.toLowerCase().includes(q) ||
          (c.phone || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [customers, roleFilter, search]);

  const handleToggleRole = async (row: AdminCustomerRow) => {
    const nextRole = row.role === 'admin' ? 'customer' : 'admin';
    setUpdatingId(row.id);
    try {
      const res = await apiFetch(`/api/admin/customers/${row.id}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role: nextRole }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update role.');
      await onRefresh();
      showToast(`${row.fullName} set to ${nextRole}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Role update failed');
    } finally {
      setUpdatingId(null);
    }
  };

  const openCustomerHistory = async (row: AdminCustomerRow) => {
    setDrawerCustomer(row);
    setDrawerOrders([]);
    setLoadingDrawer(true);
    try {
      const res = await apiFetch(`/api/admin/customers/${row.id}/orders`);
      if (res.ok) {
        const data = await res.json();
        setDrawerOrders(data.orders || []);
      }
    } finally {
      setLoadingDrawer(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#252525]">Customers &amp; Access</h2>
          <p className="text-xs text-[#77716A] mt-0.5">
            Inspect customer purchase totals, view order histories, and manage staff admin access.
          </p>
        </div>

        <div className="inline-flex items-center p-1 bg-[#EFEAE1]/70 rounded-lg self-start">
          {(
            [
              { id: 'all', label: `All (${customers.length})` },
              {
                id: 'customer',
                label: `Customers (${customers.filter((c) => c.role === 'customer').length})`,
              },
              {
                id: 'admin',
                label: `Admins (${customers.filter((c) => c.role === 'admin').length})`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setRoleFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                roleFilter === tab.id
                  ? 'bg-white text-[#252525] shadow-xs'
                  : 'text-[#77716A] hover:text-[#252525]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="relative max-w-sm">
        <Search className="w-4 h-4 text-[#77716A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name, email, or phone..."
          aria-label="Search customers"
          className="w-full h-9 pl-9 pr-3 text-xs bg-white border border-[#EAE4DA] rounded-lg text-[#252525] focus:outline-none focus:border-[#B8945B]"
        />
      </div>

      <div className="bg-white border border-[#EAE4DA] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#EAE4DA] text-[#77716A] bg-[#F8F5EF]/50">
              <tr>
                <th className="py-2.5 px-5 font-medium">Account</th>
                <th className="py-2.5 px-4 font-medium">Phone</th>
                <th className="py-2.5 px-4 font-medium">Role · Method</th>
                <th className="py-2.5 px-4 font-medium text-right">Orders</th>
                <th className="py-2.5 px-4 font-medium text-right">Total Spent</th>
                <th className="py-2.5 px-4 font-medium">Joined</th>
                <th className="py-2.5 px-5 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAE4DA]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#77716A]">
                    No accounts match your filter.
                  </td>
                </tr>
              ) : (
                filtered.map((c) => {
                  const isSelf = c.id === currentUserId;
                  return (
                    <tr key={c.id} className="hover:bg-[#F8F5EF]/45 transition-colors">
                      <td className="py-3 px-5">
                        <p className="font-semibold text-[#252525]">{c.fullName}</p>
                        <p className="text-[11px] text-[#77716A]">{c.email}</p>
                      </td>
                      <td className="py-3 px-4 font-mono text-[#77716A] whitespace-nowrap">
                        {c.phone || '—'}
                      </td>
                      <td className="py-3 px-4 text-[#77716A] capitalize whitespace-nowrap">
                        <span
                          className={
                            c.role === 'admin' ? 'font-semibold text-[#9E7B42]' : 'text-[#252525]'
                          }
                        >
                          {c.role}
                        </span>
                        <span aria-hidden="true"> · </span>
                        <span>{c.authProvider}</span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#252525]">
                        {c.orderCount}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-[#252525]">
                        {formatUsd(c.totalSpentCents)}
                      </td>
                      <td className="py-3 px-4 text-[#77716A] whitespace-nowrap tabular-nums">
                        {new Date(c.createdAt).toLocaleDateString()}
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openCustomerHistory(c)}
                            className="px-2.5 py-1 rounded-md border border-[#EAE4DA] hover:border-[#B8945B] text-[11px] font-medium text-[#252525] cursor-pointer"
                          >
                            Orders
                          </button>
                          {!isSelf && (
                            <button
                              type="button"
                              disabled={updatingId === c.id}
                              onClick={() => handleToggleRole(c)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#F8F5EF] border border-[#EAE4DA] hover:border-[#B8945B] text-[11px] font-semibold text-[#252525] disabled:opacity-50 cursor-pointer"
                            >
                              <Shield className="w-3 h-3 text-[#B8945B]" />
                              <span>{c.role === 'admin' ? 'Set Customer' : 'Make Admin'}</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Customer Orders Slide-Over */}
      {drawerCustomer && (
        <div
          className="fixed inset-0 z-50 bg-[#252525]/55 backdrop-blur-xs flex justify-end"
          onClick={() => setDrawerCustomer(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md h-full bg-[#F8F5EF] border-l border-[#EAE4DA] shadow-2xl flex flex-col"
          >
            <div className="px-6 py-4 bg-white border-b border-[#EAE4DA] flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-bold text-[#252525]">
                  {drawerCustomer.fullName}
                </h3>
                <p className="text-xs text-[#77716A]">{drawerCustomer.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerCustomer(null)}
                aria-label="Close drawer"
                className="w-8 h-8 rounded-lg hover:bg-[#F8F5EF] flex items-center justify-center text-[#77716A] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {loadingDrawer ? (
                <div className="h-32 bg-white border border-[#EAE4DA] rounded-xl animate-pulse" />
              ) : drawerOrders.length === 0 ? (
                <div className="bg-white border border-[#EAE4DA] rounded-xl p-8 text-center text-xs text-[#77716A]">
                  No orders linked to this account yet.
                </div>
              ) : (
                drawerOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="bg-white border border-[#EAE4DA] rounded-xl p-4 space-y-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between pb-2 border-b border-[#EAE4DA]">
                      <div>
                        <p className="font-mono font-bold text-[#252525]">{ord.orderNumber}</p>
                        <p className="text-[11px] text-[#77716A]">
                          {new Date(ord.createdAt).toLocaleString()}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className={`font-semibold ${getStatusTextClass(ord.status)}`}>
                          {ord.status}
                        </p>
                        <p className="font-mono font-bold text-[#252525] tabular-nums">
                          {formatUsd(ord.totalCents)}
                        </p>
                      </div>
                    </div>
                    <div className="space-y-1 text-[#77716A]">
                      {ord.items.map((it) => (
                        <div key={it.id} className="flex justify-between gap-2">
                          <span className="truncate">
                            <strong className="font-mono text-[#252525]">{it.quantity}x</strong>{' '}
                            {it.productName}
                          </span>
                          <span className="font-mono tabular-nums text-[#252525] shrink-0">
                            {formatUsd(it.lineTotalCents)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
