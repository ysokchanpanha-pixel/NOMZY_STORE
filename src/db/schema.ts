import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export interface OpeningHourDay {
  day: string;
  open: string; // HH:mm 24h in Asia/Phnom_Penh
  close: string; // HH:mm 24h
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

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull().unique(),
  fullName: text('full_name').notNull(),
  phone: text('phone').default('').notNull(),
  passwordHash: text('password_hash'),
  role: text('role').default('customer').notNull(), // 'customer' | 'admin'
  authProvider: text('auth_provider').default('password').notNull(), // 'google' | 'password'
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const categories = pgTable('categories', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  slug: text('slug').notNull().unique(),
  description: text('description').default('').notNull(),
  imageUrl: text('image_url').notNull(),
  sortOrder: integer('sort_order').default(0).notNull(),
});

export const products = pgTable('products', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  categoryId: integer('category_id')
    .references(() => categories.id, { onDelete: 'set null' }),
  categoryName: text('category_name').notNull(),
  subCategory: text('sub_category').default('').notNull(), // e.g., 'Soft Drinks' | 'Signature Iced Drinks'
  description: text('description').notNull(),
  priceCents: integer('price_cents').notNull(),
  imageUrl: text('image_url').notNull(),
  available: boolean('available').default(true).notNull(),
  featured: boolean('featured').default(false).notNull(),
  isSignatureDrink: boolean('is_signature_drink').default(false).notNull(),
  badge: text('badge'), // 'Best Seller' | 'Popular' | 'New' | 'Signature' | null
  ratingTenths: integer('rating_tenths').default(48).notNull(), // e.g., 49 = 4.9
  customizationsJson: jsonb('customizations_json')
    .$type<ProductCustomizationGroup[]>()
    .default([])
    .notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const addresses = pgTable('addresses', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  label: text('label').notNull(),
  recipientName: text('recipient_name').notNull(),
  phone: text('phone').notNull(),
  streetAddress: text('street_address').notNull(),
  instructions: text('instructions').default('').notNull(),
  isDefault: boolean('is_default').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const orders = pgTable('orders', {
  id: serial('id').primaryKey(),
  orderNumber: text('order_number').notNull().unique(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  customerName: text('customer_name').notNull(),
  customerEmail: text('customer_email').default('').notNull(),
  customerPhone: text('customer_phone').notNull(),
  fulfillmentType: text('fulfillment_type').notNull(), // 'delivery' | 'pickup'
  deliveryAddress: text('delivery_address').default('').notNull(),
  deliveryInstructions: text('delivery_instructions').default('').notNull(),
  pickupTime: text('pickup_time').default('').notNull(),
  paymentMethod: text('payment_method').notNull(), // 'Cash on Delivery' | 'Pay at Store'
  status: text('status').default('Pending').notNull(),
  subtotalCents: integer('subtotal_cents').notNull(),
  deliveryFeeCents: integer('delivery_fee_cents').notNull(),
  discountCents: integer('discount_cents').default(0).notNull(),
  totalCents: integer('total_cents').notNull(),
  promoCode: text('promo_code').default('').notNull(),
  estimatedMinutes: integer('estimated_minutes').default(25).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const orderItems = pgTable('order_items', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id')
    .references(() => orders.id, { onDelete: 'cascade' })
    .notNull(),
  productId: integer('product_id').references(() => products.id, { onDelete: 'set null' }),
  productName: text('product_name').notNull(),
  productImage: text('product_image').notNull(),
  unitPriceCents: integer('unit_price_cents').notNull(),
  quantity: integer('quantity').notNull(),
  optionsText: text('options_text').default('').notNull(),
  lineTotalCents: integer('line_total_cents').notNull(),
});

export const storeSettings = pgTable('store_settings', {
  id: serial('id').primaryKey(),
  storeName: text('store_name').default('NOMZY').notNull(),
  tagline: text('tagline').default('Good Food. Better Moments.').notNull(),
  phone: text('phone').notNull(),
  email: text('email').notNull(),
  address: text('address').notNull(),
  latitude: text('latitude').notNull(),
  longitude: text('longitude').notNull(),
  deliveryAreas: text('delivery_areas').notNull(),
  deliveryFeeCents: integer('delivery_fee_cents').default(200).notNull(),
  minOrderCents: integer('min_order_cents').default(800).notNull(),
  estimatedDeliveryText: text('estimated_delivery_text').default('25–35 mins').notNull(),
  openingHoursJson: jsonb('opening_hours_json').$type<OpeningHourDay[]>().notNull(),
  adminPasscodeHash: text('admin_passcode_hash'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  addresses: many(addresses),
  orders: many(orders),
}));

export const categoriesRelations = relations(categories, ({ many }) => ({
  products: many(products),
}));

export const productsRelations = relations(products, ({ one }) => ({
  category: one(categories, {
    fields: [products.categoryId],
    references: [categories.id],
  }),
}));

export const addressesRelations = relations(addresses, ({ one }) => ({
  user: one(users, {
    fields: [addresses.userId],
    references: [users.id],
  }),
}));

export const ordersRelations = relations(orders, ({ one, many }) => ({
  user: one(users, {
    fields: [orders.userId],
    references: [users.id],
  }),
  items: many(orderItems),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, {
    fields: [orderItems.orderId],
    references: [orders.id],
  }),
  product: one(products, {
    fields: [orderItems.productId],
    references: [products.id],
  }),
}));
