import { OrderRecord, OrderStatus } from '../../types/nomzy';

export type AdminTab = 'overview' | 'orders' | 'products' | 'categories' | 'customers' | 'settings';

export const ORDER_STATUSES: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Preparing',
  'Ready for Pickup',
  'Out for Delivery',
  'Completed',
  'Cancelled',
];

export const BADGE_OPTIONS = ['', 'Best Seller', 'Popular', 'Signature', 'New'];

export interface TopProductMetric {
  name: string;
  imageUrl: string;
  quantity: number;
  revenueCents: number;
}

export interface OverviewData {
  stats: {
    totalOrders: number;
    totalRevenueCents: number;
    todayOrders: number;
    todayRevenueCents: number;
    avgOrderValueCents: number;
    totalCustomers: number;
    totalUsers: number;
    totalProducts: number;
    availableProductsCount: number;
    soldOutProductsCount: number;
    featuredProductsCount: number;
    pendingOrders: number;
    completedOrders: number;
  };
  statusCounts: Record<string, number>;
  paymentCounts: Record<string, number>;
  fulfillmentCounts: Record<string, number>;
  categoryCounts: Record<string, number>;
  revenueByCategory: Record<string, number>;
  topProducts: TopProductMetric[];
  recentOrders: OrderRecord[];
}

export interface AdminCustomerRow {
  id: number;
  email: string;
  fullName: string;
  phone: string;
  role: string;
  authProvider: string;
  createdAt: string;
  orderCount: number;
  totalSpentCents: number;
}

export function getNextOrderStatus(order: OrderRecord): OrderStatus | null {
  switch (order.status) {
    case 'Pending':
      return 'Confirmed';
    case 'Confirmed':
      return 'Preparing';
    case 'Preparing':
      return order.fulfillmentType === 'pickup' ? 'Ready for Pickup' : 'Out for Delivery';
    case 'Ready for Pickup':
    case 'Out for Delivery':
      return 'Completed';
    default:
      return null;
  }
}

export function getStatusTextClass(status: string): string {
  if (status === 'Completed') return 'text-emerald-700';
  if (status === 'Cancelled') return 'text-red-700';
  if (status === 'Pending') return 'text-amber-700';
  if (status === 'Preparing' || status === 'Confirmed') return 'text-[#9E7B42]';
  return 'text-[#252525]';
}

export async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const maxDim = 900;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.84));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function escapeCsvCell(value: unknown): string {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export function exportOrdersToCsv(orders: OrderRecord[]): void {
  const headers = [
    'Order Number',
    'Date',
    'Customer Name',
    'Phone',
    'Email',
    'Fulfillment',
    'Address / Pickup',
    'Payment Method',
    'Status',
    'Items',
    'Subtotal USD',
    'Delivery Fee USD',
    'Discount USD',
    'Total USD',
  ];

  const rows = orders.map((o) => [
    o.orderNumber,
    new Date(o.createdAt).toLocaleString(),
    o.customerName,
    o.customerPhone,
    o.customerEmail,
    o.fulfillmentType,
    o.fulfillmentType === 'delivery' ? o.deliveryAddress : o.pickupTime || 'Store Pickup',
    o.paymentMethod,
    o.status,
    o.items.map((it) => `${it.quantity}x ${it.productName}`).join('; '),
    (o.subtotalCents / 100).toFixed(2),
    (o.deliveryFeeCents / 100).toFixed(2),
    (o.discountCents / 100).toFixed(2),
    (o.totalCents / 100).toFixed(2),
  ]);

  const csvContent = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `nomzy-orders-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
