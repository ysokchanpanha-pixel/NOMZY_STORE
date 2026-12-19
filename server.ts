import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { Request, Response } from 'express';
import { desc, eq, inArray, sql } from 'drizzle-orm';
import { db } from './src/db/index.ts';
import {
  addresses,
  categories,
  orderItems,
  orders,
  products,
  storeSettings,
  users,
} from './src/db/schema.ts';
import { ensureSeeded } from './src/db/seed.ts';
import { hashPassword, signSessionToken, verifyPassword } from './src/lib/auth-utils.ts';
import {
  AuthRequest,
  isOwnerAdminEmail,
  optionalAuth,
  requireAdmin,
  requireAuth,
} from './src/middleware/auth.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_ORDER_STATUSES = [
  'Pending',
  'Confirmed',
  'Preparing',
  'Ready for Pickup',
  'Out for Delivery',
  'Completed',
  'Cancelled',
] as const;

function sanitizeUser(u: {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  phone: string;
  role: string;
  authProvider: string;
}) {
  return {
    id: u.id,
    uid: u.uid,
    email: u.email,
    fullName: u.fullName,
    phone: u.phone,
    role: u.role,
    authProvider: u.authProvider,
  };
}

function setSessionCookie(res: Response, token: string, rememberMe: boolean) {
  const maxAge = rememberMe ? 60 * 60 * 24 * 30 : 60 * 60 * 12;
  res.cookie('nomzy_session', token, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    partitioned: true,
    maxAge: maxAge * 1000,
    path: '/',
  });
}

function isSafeImageUrl(url: string): boolean {
  const trimmed = url.trim();
  return (
    trimmed.startsWith('/src/assets/') ||
    trimmed.startsWith('/assets/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('svg://') ||
    /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)
  );
}

async function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '5mb' }));

  // Lazy seed guard on API requests (no startup probes)
  app.use('/api', async (_req, res, next) => {
    try {
      await ensureSeeded();
      next();
    } catch (error) {
      console.error('Database initialization error:', error);
      res.status(503).json({ error: 'Store catalog is temporarily unavailable. Please try again.' });
    }
  });

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  // Public: Auth providers & setup status
  app.get('/api/auth/providers', async (_req, res) => {
    try {
      const [settings] = await db
        .select({ adminPasscodeHash: storeSettings.adminPasscodeHash })
        .from(storeSettings)
        .limit(1);
      res.json({
        google: true,
        facebook: Boolean(process.env.FACEBOOK_APP_ID),
        stripeConfigured: Boolean(process.env.STRIPE_SECRET_KEY),
        adminSetupRequired: !process.env.ADMIN_PASSCODE && !settings?.adminPasscodeHash,
        envPasscodeActive: Boolean(process.env.ADMIN_PASSCODE),
      });
    } catch (error) {
      console.error('Providers check failed:', error);
      res.status(500).json({ error: 'Unable to check provider status.' });
    }
  });

  // Public: Menu, Categories, and Store Settings
  app.get('/api/menu', async (_req, res) => {
    try {
      const [allCategories, allProducts, settingsList] = await Promise.all([
        db.select().from(categories).orderBy(categories.sortOrder, categories.id),
        db.select().from(products).orderBy(products.id),
        db
          .select({
            id: storeSettings.id,
            storeName: storeSettings.storeName,
            tagline: storeSettings.tagline,
            phone: storeSettings.phone,
            email: storeSettings.email,
            address: storeSettings.address,
            latitude: storeSettings.latitude,
            longitude: storeSettings.longitude,
            deliveryAreas: storeSettings.deliveryAreas,
            deliveryFeeCents: storeSettings.deliveryFeeCents,
            minOrderCents: storeSettings.minOrderCents,
            estimatedDeliveryText: storeSettings.estimatedDeliveryText,
            openingHoursJson: storeSettings.openingHoursJson,
          })
          .from(storeSettings)
          .limit(1),
      ]);

      res.json({
        categories: allCategories,
        products: allProducts,
        storeSettings: settingsList[0] ?? null,
      });
    } catch (error) {
      console.error('Failed to load menu:', error);
      res.status(500).json({ error: 'Failed to load menu catalog.' });
    }
  });

  // Public: Store Settings
  app.get('/api/store', async (_req, res) => {
    try {
      const [settings] = await db
        .select({
          id: storeSettings.id,
          storeName: storeSettings.storeName,
          tagline: storeSettings.tagline,
          phone: storeSettings.phone,
          email: storeSettings.email,
          address: storeSettings.address,
          latitude: storeSettings.latitude,
          longitude: storeSettings.longitude,
          deliveryAreas: storeSettings.deliveryAreas,
          deliveryFeeCents: storeSettings.deliveryFeeCents,
          minOrderCents: storeSettings.minOrderCents,
          estimatedDeliveryText: storeSettings.estimatedDeliveryText,
          openingHoursJson: storeSettings.openingHoursJson,
        })
        .from(storeSettings)
        .limit(1);
      res.json({ storeSettings: settings ?? null });
    } catch (error) {
      console.error('Failed to load store info:', error);
      res.status(500).json({ error: 'Failed to load store settings.' });
    }
  });

  // Auth: Register with Email & Password
  app.post('/api/auth/register', async (req: Request, res: Response) => {
    try {
      const { fullName, email, password, confirmPassword, phone } = req.body ?? {};
      if (typeof fullName !== 'string' || fullName.trim().length < 2) {
        return res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
      }
      if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        return res.status(400).json({ error: 'Please enter a valid email address.' });
      }
      if (typeof password !== 'string' || password.length < 8) {
        return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      }
      if (password !== confirmPassword) {
        return res.status(400).json({ error: 'Passwords do not match.' });
      }

      const normalizedEmail = email.toLowerCase().trim();
      const existing = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, normalizedEmail))
        .limit(1);

      if (existing.length > 0) {
        return res.status(409).json({ error: 'An account with this email already exists.' });
      }

      const passwordHash = await hashPassword(password);
      const role = isOwnerAdminEmail(normalizedEmail) ? 'admin' : 'customer';
      const uid = `local:${crypto.randomUUID()}`;

      const [created] = await db
        .insert(users)
        .values({
          uid,
          email: normalizedEmail,
          fullName: fullName.trim().slice(0, 100),
          phone: typeof phone === 'string' ? phone.trim().slice(0, 30) : '',
          passwordHash,
          role,
          authProvider: 'password',
        })
        .returning();

      const token = signSessionToken({
        userId: created.id,
        uid: created.uid,
        email: created.email,
        role: created.role,
      });

      setSessionCookie(res, token, true);
      res.status(201).json({ user: sanitizeUser(created), token });
    } catch (error) {
      console.error('Registration error:', error);
      res.status(500).json({ error: 'Registration failed. Please try again.' });
    }
  });

  // Auth: Login with Email & Password
  app.post('/api/auth/login', async (req: Request, res: Response) => {
    try {
      const { email, password, rememberMe } = req.body ?? {};
      if (typeof email !== 'string' || typeof password !== 'string') {
        return res.status(400).json({ error: 'Email and password are required.' });
      }

      const normalizedEmail = email.toLowerCase().trim();
      const [found] = await db
        .select()
        .from(users)
        .where(eq(users.email, normalizedEmail))
        .limit(1);

      if (!found || !found.passwordHash) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      const valid = await verifyPassword(password, found.passwordHash);
      if (!valid) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      const ttl = rememberMe ? 60 * 60 * 24 * 30 : 60 * 60 * 12;
      const token = signSessionToken(
        {
          userId: found.id,
          uid: found.uid,
          email: found.email,
          role: found.role,
        },
        ttl
      );

      if (rememberMe) {
        setSessionCookie(res, token, true);
      }

      res.json({ user: sanitizeUser(found), token });
    } catch (error) {
      console.error('Login error:', error);
      res.status(500).json({ error: 'Sign in failed. Please try again.' });
    }
  });

  // Auth: Sync Google Sign-In user via Firebase Bearer token
  app.post('/api/auth/google', requireAuth, (req: AuthRequest, res: Response) => {
    if (!req.dbUser) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    res.json({ user: sanitizeUser(req.dbUser) });
  });

  // Auth: Logout
  app.post('/api/auth/logout', (_req, res) => {
    res.clearCookie('nomzy_session', {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      partitioned: true,
      path: '/',
    });
    res.json({ ok: true });
  });

  // Auth: Forgot Password request
  app.post('/api/auth/forgot-password', (req: Request, res: Response) => {
    const { email } = req.body ?? {};
    if (typeof email !== 'string' || !email.includes('@')) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    res.json({
      message:
        'If an account matches this email, password reset instructions require an active SMTP provider configured in environment variables, or you may sign in with Google.',
    });
  });

  // Auth: Current session profile & addresses
  app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userAddresses = await db
        .select()
        .from(addresses)
        .where(eq(addresses.userId, req.dbUser!.id))
        .orderBy(desc(addresses.isDefault), desc(addresses.createdAt));

      res.json({
        user: sanitizeUser(req.dbUser!),
        addresses: userAddresses,
      });
    } catch (error) {
      console.error('Profile load failed:', error);
      res.status(500).json({ error: 'Failed to load profile.' });
    }
  });

  app.patch('/api/auth/me', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const { fullName, phone } = req.body ?? {};
      const updates: { fullName?: string; phone?: string } = {};
      if (typeof fullName === 'string' && fullName.trim().length >= 2) {
        updates.fullName = fullName.trim().slice(0, 100);
      }
      if (typeof phone === 'string') {
        updates.phone = phone.trim().slice(0, 30);
      }

      if (Object.keys(updates).length === 0) {
        return res.status(400).json({ error: 'No valid profile fields provided.' });
      }

      const [updated] = await db
        .update(users)
        .set(updates)
        .where(eq(users.id, req.dbUser!.id))
        .returning();

      res.json({ user: sanitizeUser(updated) });
    } catch (error) {
      console.error('Profile update failed:', error);
      res.status(500).json({ error: 'Failed to update profile.' });
    }
  });

  // First-run / Passcode Admin Verification & Claim
  app.post('/api/auth/claim-admin', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const { passcode } = req.body ?? {};
      if (typeof passcode !== 'string' || passcode.trim().length < 6) {
        return res.status(400).json({ error: 'Admin passcode must be at least 6 characters.' });
      }

      const envPasscode = process.env.ADMIN_PASSCODE;
      const [settings] = await db.select().from(storeSettings).limit(1);

      if (envPasscode && envPasscode.length > 0) {
        if (passcode !== envPasscode) {
          return res.status(403).json({ error: 'Incorrect admin passcode.' });
        }
      } else if (settings?.adminPasscodeHash) {
        const valid = await verifyPassword(passcode, settings.adminPasscodeHash);
        if (!valid) {
          return res.status(403).json({ error: 'Incorrect admin passcode.' });
        }
      } else {
        // First-run atomic setup: save the first chosen admin passcode hash & lock setup
        const newHash = await hashPassword(passcode);
        if (settings) {
          await db
            .update(storeSettings)
            .set({ adminPasscodeHash: newHash })
            .where(eq(storeSettings.id, settings.id));
        }
      }

      const [promoted] = await db
        .update(users)
        .set({ role: 'admin' })
        .where(eq(users.id, req.dbUser!.id))
        .returning();

      const token = signSessionToken({
        userId: promoted.id,
        uid: promoted.uid,
        email: promoted.email,
        role: promoted.role,
      });

      res.json({ user: sanitizeUser(promoted), token });
    } catch (error) {
      console.error('Admin claim failed:', error);
      res.status(500).json({ error: 'Failed to verify admin access.' });
    }
  });

  // Customer Addresses
  app.get('/api/addresses', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const rows = await db
        .select()
        .from(addresses)
        .where(eq(addresses.userId, req.dbUser!.id))
        .orderBy(desc(addresses.isDefault), desc(addresses.createdAt));
      res.json({ addresses: rows });
    } catch (error) {
      console.error('Failed to load addresses:', error);
      res.status(500).json({ error: 'Failed to load addresses.' });
    }
  });

  app.post('/api/addresses', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const { label, recipientName, phone, streetAddress, instructions, isDefault } = req.body ?? {};
      if (!label || !recipientName || !phone || !streetAddress) {
        return res.status(400).json({ error: 'Label, recipient, phone, and address are required.' });
      }

      if (isDefault) {
        await db
          .update(addresses)
          .set({ isDefault: false })
          .where(eq(addresses.userId, req.dbUser!.id));
      }

      const [created] = await db
        .insert(addresses)
        .values({
          userId: req.dbUser!.id,
          label: String(label).trim().slice(0, 40),
          recipientName: String(recipientName).trim().slice(0, 100),
          phone: String(phone).trim().slice(0, 30),
          streetAddress: String(streetAddress).trim().slice(0, 240),
          instructions: typeof instructions === 'string' ? instructions.trim().slice(0, 200) : '',
          isDefault: Boolean(isDefault),
        })
        .returning();

      res.status(201).json({ address: created });
    } catch (error) {
      console.error('Failed to add address:', error);
      res.status(500).json({ error: 'Failed to save address.' });
    }
  });

  app.delete('/api/addresses/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const addrId = Number(req.params.id);
      if (!Number.isInteger(addrId) || addrId <= 0) {
        return res.status(400).json({ error: 'Invalid address ID.' });
      }
      const [existing] = await db
        .select()
        .from(addresses)
        .where(eq(addresses.id, addrId))
        .limit(1);

      if (!existing || existing.userId !== req.dbUser!.id) {
        return res.status(404).json({ error: 'Address not found.' });
      }

      await db.delete(addresses).where(eq(addresses.id, addrId));
      res.json({ ok: true });
    } catch (error) {
      console.error('Failed to delete address:', error);
      res.status(500).json({ error: 'Failed to delete address.' });
    }
  });

  // Orders: Place Order (Server-calculated totals!)
  app.post('/api/orders', optionalAuth, async (req: AuthRequest, res: Response) => {
    try {
      const {
        items,
        fulfillmentType,
        customerName,
        customerEmail,
        customerPhone,
        deliveryAddress,
        deliveryInstructions,
        pickupTime,
        paymentMethod,
        promoCode,
      } = req.body ?? {};

      if (!Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: 'Your cart is empty.' });
      }
      if (fulfillmentType !== 'delivery' && fulfillmentType !== 'pickup') {
        return res.status(400).json({ error: 'Invalid fulfillment type.' });
      }
      if (typeof customerName !== 'string' || customerName.trim().length < 2) {
        return res.status(400).json({ error: 'Customer name is required.' });
      }
      if (typeof customerPhone !== 'string' || customerPhone.replace(/\D/g, '').length < 6) {
        return res.status(400).json({ error: 'Valid phone number is required.' });
      }
      if (fulfillmentType === 'delivery' && (typeof deliveryAddress !== 'string' || deliveryAddress.trim().length < 5)) {
        return res.status(400).json({ error: 'Please enter a full delivery address.' });
      }
      if (paymentMethod === 'Online Payment' && !process.env.STRIPE_SECRET_KEY) {
        return res.status(400).json({
          error:
            'Online Payment gateway is not yet configured. Please select KHQR, Cash on Delivery, or Pay at Store.',
        });
      }
      if (
        paymentMethod !== 'KHQR' &&
        paymentMethod !== 'Cash on Delivery' &&
        paymentMethod !== 'Pay at Store'
      ) {
        return res.status(400).json({ error: 'Unsupported payment method.' });
      }

      const productIds = Array.from(
        new Set(
          items
            .map((i: { productId?: unknown }) => Number(i?.productId))
            .filter((id: number) => Number.isInteger(id) && id > 0)
        )
      );

      if (productIds.length === 0) {
        return res.status(400).json({ error: 'Invalid order items.' });
      }

      const [dbProducts, settingsList] = await Promise.all([
        db.select().from(products).where(inArray(products.id, productIds)),
        db.select().from(storeSettings).limit(1),
      ]);

      const settings = settingsList[0];
      const productById: Record<number, (typeof dbProducts)[number]> = {};
      for (const p of dbProducts) {
        productById[p.id] = p;
      }

      let subtotalCents = 0;
      const computedItems: {
        productId: number;
        productName: string;
        productImage: string;
        unitPriceCents: number;
        quantity: number;
        optionsText: string;
        lineTotalCents: number;
      }[] = [];

      for (const rawItem of items) {
        const pid = Number(rawItem?.productId);
        const qty = Number(rawItem?.quantity);
        const product = productById[pid];
        if (!product) {
          return res.status(400).json({ error: 'One or more products are no longer available.' });
        }
        if (!product.available) {
          return res.status(400).json({ error: `${product.name} is currently sold out.` });
        }
        if (!Number.isInteger(qty) || qty < 1 || qty > 50) {
          return res.status(400).json({ error: 'Invalid item quantity.' });
        }

        // Compute customization option deltas strictly from DB schema
        const selectedOptionIds: string[] = Array.isArray(rawItem?.selectedOptionIds)
          ? rawItem.selectedOptionIds.map((s: unknown) => String(s))
          : [];

        let deltaCents = 0;
        const chosenLabels: string[] = [];
        for (const group of product.customizationsJson || []) {
          for (const opt of group.options) {
            if (selectedOptionIds.includes(`${group.id}:${opt.id}`)) {
              deltaCents += opt.priceDeltaCents;
              chosenLabels.push(opt.label);
            }
          }
        }

        const unitPriceCents = Math.max(50, product.priceCents + deltaCents);
        const lineTotalCents = unitPriceCents * qty;
        subtotalCents += lineTotalCents;

        computedItems.push({
          productId: product.id,
          productName: product.name,
          productImage: product.imageUrl,
          unitPriceCents,
          quantity: qty,
          optionsText: chosenLabels.join(' · '),
          lineTotalCents,
        });
      }

      const minOrderCents = settings?.minOrderCents ?? 800;
      if (fulfillmentType === 'delivery' && subtotalCents < minOrderCents) {
        return res.status(400).json({
          error: `Minimum delivery order is $${(minOrderCents / 100).toFixed(2)}.`,
        });
      }

      const normalizedPromo =
        typeof promoCode === 'string' ? promoCode.trim().toUpperCase() : '';
      const discountCents =
        normalizedPromo === 'NOMZY10' ? Math.round(subtotalCents * 0.1) : 0;

      const deliveryFeeCents =
        fulfillmentType === 'delivery' ? (settings?.deliveryFeeCents ?? 200) : 0;

      const totalCents = Math.max(0, subtotalCents - discountCents + deliveryFeeCents);
      const orderNumber = `NMZ-${crypto.randomInt(10000, 99999)}`;

      const createdOrder = await db.transaction(async (tx) => {
        const [insertedOrder] = await tx
          .insert(orders)
          .values({
            orderNumber,
            userId: req.dbUser?.id ?? null,
            customerName: customerName.trim().slice(0, 100),
            customerEmail:
              typeof customerEmail === 'string'
                ? customerEmail.trim().slice(0, 120)
                : req.dbUser?.email ?? '',
            customerPhone: customerPhone.trim().slice(0, 30),
            fulfillmentType,
            deliveryAddress:
              fulfillmentType === 'delivery'
                ? String(deliveryAddress).trim().slice(0, 240)
                : settings?.address ?? 'NOMZY Flagship Counter',
            deliveryInstructions:
              typeof deliveryInstructions === 'string'
                ? deliveryInstructions.trim().slice(0, 200)
                : '',
            pickupTime:
              fulfillmentType === 'pickup' && typeof pickupTime === 'string'
                ? pickupTime.trim().slice(0, 60)
                : 'ASAP (20–30 mins)',
            paymentMethod,
            status: 'Pending',
            subtotalCents,
            deliveryFeeCents,
            discountCents,
            totalCents,
            promoCode: discountCents > 0 ? normalizedPromo : '',
            estimatedMinutes: fulfillmentType === 'pickup' ? 20 : 30,
          })
          .returning();

        const insertedItems = await tx
          .insert(orderItems)
          .values(
            computedItems.map((ci) => ({
              orderId: insertedOrder.id,
              productId: ci.productId,
              productName: ci.productName,
              productImage: ci.productImage,
              unitPriceCents: ci.unitPriceCents,
              quantity: ci.quantity,
              optionsText: ci.optionsText,
              lineTotalCents: ci.lineTotalCents,
            }))
          )
          .returning();

        return { ...insertedOrder, items: insertedItems };
      });

      res.status(201).json({ order: createdOrder });
    } catch (error) {
      console.error('Order submission failed:', error);
      res.status(500).json({ error: 'Unable to place order right now. Please try again.' });
    }
  });

  // Orders: Customer's Own Order History
  app.get('/api/orders/my', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userOrders = await db
        .select()
        .from(orders)
        .where(eq(orders.userId, req.dbUser!.id))
        .orderBy(desc(orders.createdAt));

      if (userOrders.length === 0) {
        return res.json({ orders: [] });
      }

      const orderIds = userOrders.map((o) => o.id);
      const items = await db
        .select()
        .from(orderItems)
        .where(inArray(orderItems.orderId, orderIds));

      const itemsByOrder: Record<number, typeof items> = {};
      for (const item of items) {
        if (!itemsByOrder[item.orderId]) itemsByOrder[item.orderId] = [];
        itemsByOrder[item.orderId].push(item);
      }

      res.json({
        orders: userOrders.map((o) => ({
          ...o,
          items: itemsByOrder[o.id] ?? [],
        })),
      });
    } catch (error) {
      console.error('Failed to fetch customer orders:', error);
      res.status(500).json({ error: 'Failed to load your orders.' });
    }
  });

  // Orders: Public / Authenticated Tracking by Order Number
  app.get('/api/orders/track/:orderNumber', optionalAuth, async (req: AuthRequest, res: Response) => {
    try {
      const rawNumber = String(req.params.orderNumber || '').trim().toUpperCase();
      if (!rawNumber) {
        return res.status(400).json({ error: 'Order number is required.' });
      }

      const [found] = await db
        .select()
        .from(orders)
        .where(eq(orders.orderNumber, rawNumber))
        .limit(1);

      if (!found) {
        return res.status(404).json({ error: 'Order not found.' });
      }

      // Verify ownership or phone match for privacy
      const phoneQuery = String(req.query.phone || '').replace(/\D/g, '');
      const orderPhoneDigits = found.customerPhone.replace(/\D/g, '');
      const isOwner = req.dbUser && (req.dbUser.id === found.userId || req.dbUser.role === 'admin');
      const phoneMatches =
        phoneQuery.length >= 4 && orderPhoneDigits.endsWith(phoneQuery.slice(-4));

      if (!isOwner && !phoneMatches) {
        // Still allow masked status view or ask for last 4 digits of phone
        return res.status(403).json({
          error: 'Enter the phone number used for this order to view full receipt details.',
          requiresPhoneVerification: true,
        });
      }

      const items = await db
        .select()
        .from(orderItems)
        .where(eq(orderItems.orderId, found.id));

      res.json({ order: { ...found, items } });
    } catch (error) {
      console.error('Track order failed:', error);
      res.status(500).json({ error: 'Failed to track order.' });
    }
  });

  // =========================================================================
  // ADMIN ROUTES (Protected by requireAdmin)
  // =========================================================================

  app.get('/api/admin/overview', requireAdmin, async (_req: AuthRequest, res: Response) => {
    try {
      const [allOrders, allItems, allProducts, allCustomers] = await Promise.all([
        db.select().from(orders).orderBy(desc(orders.createdAt)),
        db.select().from(orderItems),
        db.select().from(products),
        db
          .select({
            id: users.id,
            fullName: users.fullName,
            email: users.email,
            phone: users.phone,
            role: users.role,
            authProvider: users.authProvider,
            createdAt: users.createdAt,
          })
          .from(users)
          .orderBy(desc(users.createdAt)),
      ]);

      const nonCancelled = allOrders.filter((o) => o.status !== 'Cancelled');
      const nonCancelledIds = new Set(nonCancelled.map((o) => o.id));
      const totalRevenueCents = nonCancelled.reduce((sum, o) => sum + o.totalCents, 0);
      const avgOrderValueCents =
        nonCancelled.length > 0 ? Math.round(totalRevenueCents / nonCancelled.length) : 0;

      // Today's stats in Asia/Phnom_Penh
      const dayFmt = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Phnom_Penh',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      });
      const todayKey = dayFmt.format(new Date());
      const todayOrdersList = nonCancelled.filter(
        (o) => dayFmt.format(new Date(o.createdAt)) === todayKey
      );
      const todayRevenueCents = todayOrdersList.reduce((sum, o) => sum + o.totalCents, 0);

      const pendingOrders = allOrders.filter(
        (o) => !['Completed', 'Cancelled'].includes(o.status)
      ).length;
      const completedOrders = allOrders.filter((o) => o.status === 'Completed').length;

      // Build status breakdown
      const statusCounts: Record<string, number> = {};
      for (const s of ALLOWED_ORDER_STATUSES) {
        statusCounts[s] = 0;
      }
      for (const o of allOrders) {
        statusCounts[o.status] = (statusCounts[o.status] ?? 0) + 1;
      }

      // Payment & fulfillment breakdowns
      const paymentCounts: Record<string, number> = {};
      const fulfillmentCounts: Record<string, number> = { delivery: 0, pickup: 0 };
      for (const o of nonCancelled) {
        paymentCounts[o.paymentMethod] = (paymentCounts[o.paymentMethod] ?? 0) + 1;
        if (o.fulfillmentType === 'delivery' || o.fulfillmentType === 'pickup') {
          fulfillmentCounts[o.fulfillmentType] = (fulfillmentCounts[o.fulfillmentType] ?? 0) + 1;
        }
      }

      // Category product count & product lookup
      const categoryCounts: Record<string, number> = {};
      const categoryByProductId: Record<number, string> = {};
      let availableProductsCount = 0;
      let soldOutProductsCount = 0;
      let featuredProductsCount = 0;
      for (const p of allProducts) {
        categoryCounts[p.categoryName] = (categoryCounts[p.categoryName] ?? 0) + 1;
        categoryByProductId[p.id] = p.categoryName;
        if (p.available) availableProductsCount += 1;
        else soldOutProductsCount += 1;
        if (p.featured) featuredProductsCount += 1;
      }

      // Top products & revenue by category from non-cancelled order items
      const productPerf: Record<
        string,
        { name: string; imageUrl: string; quantity: number; revenueCents: number }
      > = {};
      const revenueByCategory: Record<string, number> = {};
      const itemsByOrderId: Record<number, typeof allItems> = {};

      for (const it of allItems) {
        if (!itemsByOrderId[it.orderId]) itemsByOrderId[it.orderId] = [];
        itemsByOrderId[it.orderId].push(it);

        if (!nonCancelledIds.has(it.orderId)) continue;
        const pKey = String(it.productId ?? it.productName);
        if (!productPerf[pKey]) {
          productPerf[pKey] = {
            name: it.productName,
            imageUrl: it.productImage,
            quantity: 0,
            revenueCents: 0,
          };
        }
        productPerf[pKey].quantity += it.quantity;
        productPerf[pKey].revenueCents += it.lineTotalCents;

        const catName =
          (it.productId && categoryByProductId[it.productId]) || 'Other';
        revenueByCategory[catName] = (revenueByCategory[catName] ?? 0) + it.lineTotalCents;
      }

      const topProducts = Object.values(productPerf)
        .sort((a, b) => b.revenueCents - a.revenueCents)
        .slice(0, 6);

      const recentOrders = allOrders.slice(0, 6).map((o) => ({
        ...o,
        items: itemsByOrderId[o.id] ?? [],
      }));

      res.json({
        stats: {
          totalOrders: allOrders.length,
          totalRevenueCents,
          todayOrders: todayOrdersList.length,
          todayRevenueCents,
          avgOrderValueCents,
          totalCustomers: allCustomers.filter((c) => c.role === 'customer').length,
          totalUsers: allCustomers.length,
          totalProducts: allProducts.length,
          availableProductsCount,
          soldOutProductsCount,
          featuredProductsCount,
          pendingOrders,
          completedOrders,
        },
        statusCounts,
        paymentCounts,
        fulfillmentCounts,
        categoryCounts,
        revenueByCategory,
        topProducts,
        recentOrders,
      });
    } catch (error) {
      console.error('Admin overview failed:', error);
      res.status(500).json({ error: 'Failed to load admin dashboard metrics.' });
    }
  });

  app.post('/api/admin/products', requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const {
        name,
        categoryId,
        subCategory,
        description,
        priceUsd,
        imageUrl,
        available,
        featured,
        isSignatureDrink,
        badge,
      } = req.body ?? {};

      if (typeof name !== 'string' || name.trim().length < 2) {
        return res.status(400).json({ error: 'Product name is required.' });
      }
      const parsedPrice = Number(priceUsd);
      if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
        return res.status(400).json({ error: 'Valid positive price in USD is required.' });
      }
      if (typeof imageUrl !== 'string' || !isSafeImageUrl(imageUrl)) {
        return res.status(400).json({ error: 'Please provide a valid image URL or uploaded image.' });
      }

      const [cat] = await db
        .select()
        .from(categories)
        .where(eq(categories.id, Number(categoryId)))
        .limit(1);

      if (!cat) {
        return res.status(400).json({ error: 'Selected category does not exist.' });
      }

      const [created] = await db
        .insert(products)
        .values({
          name: name.trim().slice(0, 100),
          categoryId: cat.id,
          categoryName: cat.name,
          subCategory: typeof subCategory === 'string' ? subCategory.trim().slice(0, 60) : '',
          description:
            typeof description === 'string' && description.trim()
              ? description.trim().slice(0, 350)
              : 'Crafted fresh to order by NOMZY kitchen.',
          priceCents: Math.round(parsedPrice * 100),
          imageUrl: imageUrl.trim(),
          available: available !== false,
          featured: Boolean(featured),
          isSignatureDrink: Boolean(isSignatureDrink),
          badge: typeof badge === 'string' && badge.trim() ? badge.trim().slice(0, 30) : null,
          ratingTenths: 49,
          customizationsJson: [],
        })
        .returning();

      res.status(201).json({ product: created });
    } catch (error) {
      console.error('Create product failed:', error);
      res.status(500).json({ error: 'Failed to create product.' });
    }
  });

  app.patch('/api/admin/products/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid product ID.' });
      }

      const {
        name,
        categoryId,
        subCategory,
        description,
        priceUsd,
        imageUrl,
        available,
        featured,
        isSignatureDrink,
        badge,
      } = req.body ?? {};

      const updates: Record<string, unknown> = {};
      if (typeof name === 'string' && name.trim().length >= 2) {
        updates.name = name.trim().slice(0, 100);
      }
      if (typeof description === 'string') {
        updates.description = description.trim().slice(0, 350);
      }
      if (typeof subCategory === 'string') {
        updates.subCategory = subCategory.trim().slice(0, 60);
      }
      if (priceUsd !== undefined) {
        const parsed = Number(priceUsd);
        if (!Number.isFinite(parsed) || parsed <= 0) {
          return res.status(400).json({ error: 'Price must be greater than $0.' });
        }
        updates.priceCents = Math.round(parsed * 100);
      }
      if (typeof imageUrl === 'string' && imageUrl.trim()) {
        if (!isSafeImageUrl(imageUrl)) {
          return res.status(400).json({ error: 'Invalid image URL.' });
        }
        updates.imageUrl = imageUrl.trim();
      }
      if (typeof available === 'boolean') updates.available = available;
      if (typeof featured === 'boolean') updates.featured = featured;
      if (typeof isSignatureDrink === 'boolean') updates.isSignatureDrink = isSignatureDrink;
      if (badge !== undefined) {
        updates.badge = typeof badge === 'string' && badge.trim() ? badge.trim().slice(0, 30) : null;
      }
      if (categoryId !== undefined) {
        const [cat] = await db
          .select()
          .from(categories)
          .where(eq(categories.id, Number(categoryId)))
          .limit(1);
        if (!cat) {
          return res.status(400).json({ error: 'Invalid category.' });
        }
        updates.categoryId = cat.id;
        updates.categoryName = cat.name;
      }

      const [updated] = await db
        .update(products)
        .set(updates)
        .where(eq(products.id, id))
        .returning();

      if (!updated) {
        return res.status(404).json({ error: 'Product not found.' });
      }

      res.json({ product: updated });
    } catch (error) {
      console.error('Update product failed:', error);
      res.status(500).json({ error: 'Failed to update product.' });
    }
  });

  app.post('/api/admin/products/:id/duplicate', requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid product ID.' });
      }
      const [original] = await db.select().from(products).where(eq(products.id, id)).limit(1);
      if (!original) {
        return res.status(404).json({ error: 'Product not found.' });
      }
      const [copy] = await db
        .insert(products)
        .values({
          name: `${original.name} (Copy)`.slice(0, 100),
          categoryId: original.categoryId,
          categoryName: original.categoryName,
          subCategory: original.subCategory,
          description: original.description,
          priceCents: original.priceCents,
          imageUrl: original.imageUrl,
          available: false,
          featured: false,
          isSignatureDrink: original.isSignatureDrink,
          badge: original.badge,
          ratingTenths: original.ratingTenths,
          customizationsJson: original.customizationsJson,
        })
        .returning();
      res.status(201).json({ product: copy });
    } catch (error) {
      console.error('Duplicate product failed:', error);
      res.status(500).json({ error: 'Failed to duplicate product.' });
    }
  });

  app.delete('/api/admin/products/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid product ID.' });
      }
      const [deleted] = await db.delete(products).where(eq(products.id, id)).returning();
      if (!deleted) {
        return res.status(404).json({ error: 'Product not found.' });
      }
      res.json({ ok: true });
    } catch (error) {
      console.error('Delete product failed:', error);
      res.status(500).json({ error: 'Failed to delete product.' });
    }
  });

  // Admin: Category CRUD
  app.post('/api/admin/categories', requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const { name, description, imageUrl, sortOrder } = req.body ?? {};
      if (typeof name !== 'string' || name.trim().length < 2) {
        return res.status(400).json({ error: 'Category name is required.' });
      }
      const trimmedName = name.trim().slice(0, 60);
      const slug = trimmedName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
      const safeImage =
        typeof imageUrl === 'string' && isSafeImageUrl(imageUrl)
          ? imageUrl.trim()
          : '/src/assets/images/nomzy_hero_feast_1796033406337.jpg';

      const [created] = await db
        .insert(categories)
        .values({
          name: trimmedName,
          slug: slug || `cat-${Date.now()}`,
          description: typeof description === 'string' ? description.trim().slice(0, 240) : '',
          imageUrl: safeImage,
          sortOrder: Number.isInteger(Number(sortOrder)) ? Number(sortOrder) : 99,
        })
        .returning();

      res.status(201).json({ category: created });
    } catch (error) {
      console.error('Create category failed:', error);
      res.status(500).json({ error: 'Failed to create category (name may already exist).' });
    }
  });

  app.patch('/api/admin/categories/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid category ID.' });
      }
      const { name, description, imageUrl, sortOrder } = req.body ?? {};
      const updates: Record<string, unknown> = {};
      if (typeof name === 'string' && name.trim().length >= 2) {
        updates.name = name.trim().slice(0, 60);
      }
      if (typeof description === 'string') {
        updates.description = description.trim().slice(0, 240);
      }
      if (typeof imageUrl === 'string' && isSafeImageUrl(imageUrl)) {
        updates.imageUrl = imageUrl.trim();
      }
      if (sortOrder !== undefined && Number.isInteger(Number(sortOrder))) {
        updates.sortOrder = Number(sortOrder);
      }

      const [updated] = await db
        .update(categories)
        .set(updates)
        .where(eq(categories.id, id))
        .returning();

      if (!updated) {
        return res.status(404).json({ error: 'Category not found.' });
      }

      if (typeof updates.name === 'string') {
        await db
          .update(products)
          .set({ categoryName: updates.name })
          .where(eq(products.categoryId, id));
      }

      res.json({ category: updated });
    } catch (error) {
      console.error('Update category failed:', error);
      res.status(500).json({ error: 'Failed to update category.' });
    }
  });

  app.delete('/api/admin/categories/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid category ID.' });
      }
      const [deleted] = await db.delete(categories).where(eq(categories.id, id)).returning();
      if (!deleted) {
        return res.status(404).json({ error: 'Category not found.' });
      }
      res.json({ ok: true });
    } catch (error) {
      console.error('Delete category failed:', error);
      res.status(500).json({ error: 'Failed to delete category.' });
    }
  });

  // Admin: Order Management
  app.get('/api/admin/orders', requireAdmin, async (_req: AuthRequest, res: Response) => {
    try {
      const allOrders = await db.select().from(orders).orderBy(desc(orders.createdAt));
      if (allOrders.length === 0) {
        return res.json({ orders: [] });
      }
      const orderIds = allOrders.map((o) => o.id);
      const allItems = await db
        .select()
        .from(orderItems)
        .where(inArray(orderItems.orderId, orderIds));

      const grouped: Record<number, typeof allItems> = {};
      for (const item of allItems) {
        if (!grouped[item.orderId]) grouped[item.orderId] = [];
        grouped[item.orderId].push(item);
      }

      res.json({
        orders: allOrders.map((o) => ({
          ...o,
          items: grouped[o.id] ?? [],
        })),
      });
    } catch (error) {
      console.error('Admin orders failed:', error);
      res.status(500).json({ error: 'Failed to load orders.' });
    }
  });

  app.patch('/api/admin/orders/:id/status', requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = Number(req.params.id);
      const { status } = req.body ?? {};
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid order ID.' });
      }
      if (!ALLOWED_ORDER_STATUSES.includes(status)) {
        return res.status(400).json({ error: 'Invalid order status.' });
      }

      const [updated] = await db
        .update(orders)
        .set({ status, updatedAt: new Date() })
        .where(eq(orders.id, id))
        .returning();

      if (!updated) {
        return res.status(404).json({ error: 'Order not found.' });
      }

      res.json({ order: updated });
    } catch (error) {
      console.error('Order status update failed:', error);
      res.status(500).json({ error: 'Failed to update order status.' });
    }
  });

  app.delete('/api/admin/orders/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid order ID.' });
      }
      const [deleted] = await db.delete(orders).where(eq(orders.id, id)).returning();
      if (!deleted) {
        return res.status(404).json({ error: 'Order not found.' });
      }
      res.json({ ok: true });
    } catch (error) {
      console.error('Delete order failed:', error);
      res.status(500).json({ error: 'Failed to delete order.' });
    }
  });

  // Admin: Customers list with order summary
  app.get('/api/admin/customers', requireAdmin, async (_req: AuthRequest, res: Response) => {
    try {
      const [allUsers, orderStats] = await Promise.all([
        db
          .select({
            id: users.id,
            email: users.email,
            fullName: users.fullName,
            phone: users.phone,
            role: users.role,
            authProvider: users.authProvider,
            createdAt: users.createdAt,
          })
          .from(users)
          .orderBy(desc(users.createdAt)),
        db
          .select({
            userId: orders.userId,
            orderCount: sql<number>`count(*)::int`,
            totalSpentCents: sql<number>`coalesce(sum(${orders.totalCents}), 0)::int`,
          })
          .from(orders)
          .groupBy(orders.userId),
      ]);

      const statsByUserId: Record<number, { orderCount: number; totalSpentCents: number }> = {};
      for (const s of orderStats) {
        if (s.userId) {
          statsByUserId[s.userId] = {
            orderCount: s.orderCount,
            totalSpentCents: s.totalSpentCents,
          };
        }
      }

      res.json({
        customers: allUsers.map((u) => ({
          ...u,
          orderCount: statsByUserId[u.id]?.orderCount ?? 0,
          totalSpentCents: statsByUserId[u.id]?.totalSpentCents ?? 0,
        })),
      });
    } catch (error) {
      console.error('Admin customers failed:', error);
      res.status(500).json({ error: 'Failed to load customers.' });
    }
  });

  app.get('/api/admin/customers/:id/orders', requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid customer ID.' });
      }
      const userOrders = await db
        .select()
        .from(orders)
        .where(eq(orders.userId, id))
        .orderBy(desc(orders.createdAt));

      if (userOrders.length === 0) {
        return res.json({ orders: [] });
      }
      const orderIds = userOrders.map((o) => o.id);
      const items = await db
        .select()
        .from(orderItems)
        .where(inArray(orderItems.orderId, orderIds));

      const grouped: Record<number, typeof items> = {};
      for (const it of items) {
        if (!grouped[it.orderId]) grouped[it.orderId] = [];
        grouped[it.orderId].push(it);
      }

      res.json({
        orders: userOrders.map((o) => ({
          ...o,
          items: grouped[o.id] ?? [],
        })),
      });
    } catch (error) {
      console.error('Customer orders fetch failed:', error);
      res.status(500).json({ error: 'Failed to load customer orders.' });
    }
  });

  app.patch('/api/admin/customers/:id/role', requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = Number(req.params.id);
      const { role } = req.body ?? {};
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid user ID.' });
      }
      if (role !== 'customer' && role !== 'admin') {
        return res.status(400).json({ error: 'Role must be customer or admin.' });
      }
      const [target] = await db.select().from(users).where(eq(users.id, id)).limit(1);
      if (!target) {
        return res.status(404).json({ error: 'User not found.' });
      }
      if (target.id === req.dbUser!.id && role !== 'admin') {
        return res.status(400).json({ error: 'You cannot remove your own admin role.' });
      }
      if (isOwnerAdminEmail(target.email) && role !== 'admin') {
        return res.status(400).json({ error: 'The store owner account must remain an admin.' });
      }

      const [updated] = await db
        .update(users)
        .set({ role })
        .where(eq(users.id, id))
        .returning({
          id: users.id,
          email: users.email,
          fullName: users.fullName,
          phone: users.phone,
          role: users.role,
          authProvider: users.authProvider,
          createdAt: users.createdAt,
        });

      res.json({ customer: updated });
    } catch (error) {
      console.error('Update customer role failed:', error);
      res.status(500).json({ error: 'Failed to update user role.' });
    }
  });

  app.patch('/api/admin/security/passcode', requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const { newPasscode } = req.body ?? {};
      if (typeof newPasscode !== 'string' || newPasscode.trim().length < 6) {
        return res.status(400).json({ error: 'New admin passcode must be at least 6 characters.' });
      }
      const [current] = await db.select().from(storeSettings).limit(1);
      if (!current) {
        return res.status(404).json({ error: 'Store settings not found.' });
      }
      const newHash = await hashPassword(newPasscode.trim());
      await db
        .update(storeSettings)
        .set({ adminPasscodeHash: newHash, updatedAt: new Date() })
        .where(eq(storeSettings.id, current.id));

      res.json({
        ok: true,
        envOverrideActive: Boolean(process.env.ADMIN_PASSCODE),
      });
    } catch (error) {
      console.error('Passcode update failed:', error);
      res.status(500).json({ error: 'Failed to update admin passcode.' });
    }
  });

  // Admin: Store Settings update
  app.patch('/api/admin/settings', requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const {
        storeName,
        tagline,
        phone,
        email,
        address,
        latitude,
        longitude,
        deliveryAreas,
        deliveryFeeUsd,
        minOrderUsd,
        estimatedDeliveryText,
        openingHoursJson,
      } = req.body ?? {};

      const [current] = await db.select().from(storeSettings).limit(1);
      if (!current) {
        return res.status(404).json({ error: 'Store settings not found.' });
      }

      const updates: Record<string, unknown> = { updatedAt: new Date() };
      if (typeof storeName === 'string' && storeName.trim()) updates.storeName = storeName.trim();
      if (typeof tagline === 'string' && tagline.trim()) updates.tagline = tagline.trim();
      if (typeof phone === 'string' && phone.trim()) updates.phone = phone.trim();
      if (typeof email === 'string' && email.trim()) updates.email = email.trim();
      if (typeof address === 'string' && address.trim()) updates.address = address.trim();
      if (typeof latitude === 'string' && latitude.trim()) updates.latitude = latitude.trim();
      if (typeof longitude === 'string' && longitude.trim()) updates.longitude = longitude.trim();
      if (typeof deliveryAreas === 'string' && deliveryAreas.trim()) {
        updates.deliveryAreas = deliveryAreas.trim();
      }
      if (typeof estimatedDeliveryText === 'string' && estimatedDeliveryText.trim()) {
        updates.estimatedDeliveryText = estimatedDeliveryText.trim();
      }
      if (deliveryFeeUsd !== undefined && Number.isFinite(Number(deliveryFeeUsd))) {
        updates.deliveryFeeCents = Math.max(0, Math.round(Number(deliveryFeeUsd) * 100));
      }
      if (minOrderUsd !== undefined && Number.isFinite(Number(minOrderUsd))) {
        updates.minOrderCents = Math.max(0, Math.round(Number(minOrderUsd) * 100));
      }
      if (Array.isArray(openingHoursJson) && openingHoursJson.length === 7) {
        const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;
        const sanitizedHours = openingHoursJson
          .map((row) => {
            if (!row || typeof row !== 'object') return null;
            const r = row as Record<string, unknown>;
            const day = typeof r.day === 'string' ? r.day.trim().slice(0, 20) : '';
            const open = typeof r.open === 'string' && timeRegex.test(r.open) ? r.open : '08:00';
            const close =
              typeof r.close === 'string' && timeRegex.test(r.close) ? r.close : '22:00';
            const closed = Boolean(r.closed);
            return day ? { day, open, close, closed } : null;
          })
          .filter(Boolean);
        if (sanitizedHours.length === 7) {
          updates.openingHoursJson = sanitizedHours;
        }
      }

      const [updated] = await db
        .update(storeSettings)
        .set(updates)
        .where(eq(storeSettings.id, current.id))
        .returning({
          id: storeSettings.id,
          storeName: storeSettings.storeName,
          tagline: storeSettings.tagline,
          phone: storeSettings.phone,
          email: storeSettings.email,
          address: storeSettings.address,
          latitude: storeSettings.latitude,
          longitude: storeSettings.longitude,
          deliveryAreas: storeSettings.deliveryAreas,
          deliveryFeeCents: storeSettings.deliveryFeeCents,
          minOrderCents: storeSettings.minOrderCents,
          estimatedDeliveryText: storeSettings.estimatedDeliveryText,
          openingHoursJson: storeSettings.openingHoursJson,
        });

      res.json({ storeSettings: updated });
    } catch (error) {
      console.error('Update settings failed:', error);
      res.status(500).json({ error: 'Failed to update store settings.' });
    }
  });

  // Vite dev middleware or production static serving
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`NOMZY server listening on port ${port}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
