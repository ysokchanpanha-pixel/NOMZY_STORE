export interface OpeningHourDay {
  day: string;
  open: string;
  close: string;
  closed: boolean;
}

export interface ProductCustomizationGroup {
  id: string;
  title: string;
  type: 'single' | 'multiple';
  options: {
    id: string;
    label: string;
    priceDeltaCents: number;
  }[];
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  sortOrder: number;
}

export interface Product {
  id: number;
  name: string;
  categoryId: number | null;
  categoryName: string;
  subCategory: string;
  description: string;
  priceCents: number;
  imageUrl: string;
  available: boolean;
  featured: boolean;
  isSignatureDrink: boolean;
  badge: string | null;
  ratingTenths: number;
  customizationsJson: ProductCustomizationGroup[];
}

export interface StoreSettings {
  id: number;
  storeName: string;
  tagline: string;
  phone: string;
  email: string;
  address: string;
  latitude: string;
  longitude: string;
  deliveryAreas: string;
  deliveryFeeCents: number;
  minOrderCents: number;
  estimatedDeliveryText: string;
  openingHoursJson: OpeningHourDay[];
}

export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  phone: string;
  role: 'customer' | 'admin' | string;
  authProvider: string;
}

export interface CustomerAddress {
  id: number;
  userId: number;
  label: string;
  recipientName: string;
  phone: string;
  streetAddress: string;
  instructions: string;
  isDefault: boolean;
}

export interface CartItem {
  cartItemId: string;
  productId: number;
  name: string;
  categoryName: string;
  imageUrl: string;
  basePriceCents: number;
  unitPriceCents: number;
  quantity: number;
  selectedOptionIds: string[];
  optionsLabel: string;
}

export type OrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Preparing'
  | 'Ready for Pickup'
  | 'Out for Delivery'
  | 'Completed'
  | 'Cancelled';

export interface OrderItemRecord {
  id: number;
  orderId: number;
  productId: number | null;
  productName: string;
  productImage: string;
  unitPriceCents: number;
  quantity: number;
  optionsText: string;
  lineTotalCents: number;
}

export interface OrderRecord {
  id: number;
  orderNumber: string;
  userId: number | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  fulfillmentType: 'delivery' | 'pickup' | string;
  deliveryAddress: string;
  deliveryInstructions: string;
  pickupTime: string;
  paymentMethod: string;
  status: OrderStatus | string;
  subtotalCents: number;
  deliveryFeeCents: number;
  discountCents: number;
  totalCents: number;
  promoCode: string;
  estimatedMinutes: number;
  createdAt: string;
  updatedAt: string;
  items: OrderItemRecord[];
}
