import 'dotenv/config';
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
  ProductCustomizationGroup,
  orderItems,
  orders,
  passwordResetCodes,
  products,
  storeSettings,
  users,
} from './src/db/schema.ts';
import { ensureSeeded } from './src/db/seed.ts';
import {
  hashOneTimeCode,
  hashPassword,
  signSessionToken,
  verifyOneTimeCode,
  verifyPassword,
} from './src/lib/auth-utils.ts';
import { sendPasswordResetCode } from './src/lib/password-reset-delivery.ts';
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

function parseProductCustomizations(value: unknown): ProductCustomizationGroup[] {
  const parsed: unknown = typeof value === 'string' ? JSON.parse(value) : value;
  if (
    !Array.isArray(parsed) ||
    !parsed.every(
      (group) =>
        group &&
        typeof group === 'object' &&
        typeof group.id === 'string' &&
        Array.isArray(group.options)
    )
  ) {
    throw new Error('Invalid product customization data in the database.');
  }
  return parsed as ProductCustomizationGroup[];
}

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
  const secure = process.env.NODE_ENV === 'production' ||
    (process.env.APP_URL?.toLowerCase().startsWith('https://') ?? false);
  res.cookie('nomzy_session', token, {
    httpOnly: true,
    secure,
    sameSite: secure ? 'none' : 'lax',
    maxAge: maxAge * 1000,
    path: '/',
  });
}

function isSafeImageUrl(url: string): boolean {
  const trimmed = url.trim();
  return (
    trimmed.startsWith('/src/assets/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('svg://') ||
    trimmed.startsWith('data:image/')
  );
}

export async function createApp({ serverless = false }: { serverless?: boolean } = {}) {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '5mb' }));

  // Lazy seed guard on API requests (no startup probes)
  app.use('/api', async (req, res, next) => {
    if (req.path === '/health') {
      next();
      return;
    }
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

      const [insertedUser] = await db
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
        .$returningId();
      const [created] = await db
        .select()
        .from(users)
        .where(eq(users.id, insertedUser.id))
        .limit(1);
      if (!created) throw new Error('Could not load the newly created user.');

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

  // Auth: Request a short-lived password reset code
  app.post('/api/auth/forgot-password', async (req: Request, res: Response) => {
    const { email } = req.body ?? {};
    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }

    const genericMessage =
      'If an account matches this email, a reset code has been sent to its registered email and phone (when SMS is configured).';

    try {
      const normalizedEmail = email.toLowerCase().trim();
      const [user] = await db
        .select({
          id: users.id,
          email: users.email,
          phone: users.phone,
          passwordHash: users.passwordHash,
        })
        .from(users)
        .where(eq(users.email, normalizedEmail))
        .limit(1);

      if (!user?.passwordHash) {
        return res.json({ message: genericMessage });
      }

      const [previousCode] = await db
        .select({ createdAt: passwordResetCodes.createdAt })
        .from(passwordResetCodes)
        .where(eq(passwordResetCodes.userId, user.id))
        .limit(1);
      if (previousCode && Date.now() - previousCode.createdAt.getTime() < 60_000) {
        return res.json({ message: genericMessage });
      }

      const code = crypto.randomInt(100_000, 1_000_000).toString();
      const now = new Date();
      await db
        .insert(passwordResetCodes)
        .values({
          userId: user.id,
          codeHash: hashOneTimeCode(code),
          expiresAt: new Date(now.getTime() + 10 * 60_000),
          attempts: 0,
          createdAt: now,
        })
        .onDuplicateKeyUpdate({
          set: {
            codeHash: hashOneTimeCode(code),
            expiresAt: new Date(now.getTime() + 10 * 60_000),
            attempts: 0,
            createdAt: now,
          },
        });

      try {
        const delivery = await sendPasswordResetCode(user.email, user.phone, code);
        const message = delivery.smsSent
          ? 'A 6-digit reset code was sent to your registered email and phone.'
          : genericMessage;
        return res.json({ message });
      } catch (error) {
        await db.delete(passwordResetCodes).where(eq(passwordResetCodes.userId, user.id));
        throw error;
      }
    } catch (error) {
      console.error('Password reset code request failed:', error);
      return res.status(503).json({
        error: 'Password reset is not configured or the email could not be sent. Please contact the store administrator.',
      });
    }
  });

  // Auth: Verify the code and set a new password
  app.post('/api/auth/reset-password', async (req: Request, res: Response) => {
    const { email, code, password, confirmPassword } = req.body ?? {};
    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (typeof code !== 'string' || !/^\d{6}$/.test(code)) {
      return res.status(400).json({ error: 'Enter the 6-digit code from your email or phone.' });
    }
    if (typeof password !== 'string' || password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    }
    if (password !== confirmPassword) {
      return res.status(400).json({ error: 'Passwords do not match.' });
    }

    try {
      const normalizedEmail = email.toLowerCase().trim();
      const [user] = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, normalizedEmail))
        .limit(1);
      if (!user) {
        return res.status(400).json({ error: 'The code is invalid or expired. Request a new code.' });
      }

      const passwordHash = await hashPassword(password);
      const result = await db.transaction(async (tx) => {
        const [reset] = await tx
          .select()
          .from(passwordResetCodes)
          .where(eq(passwordResetCodes.userId, user.id))
          .for('update');

        if (!reset || reset.expiresAt.getTime() <= Date.now() || reset.attempts >= 5) {
          return 'invalid';
        }

        if (!verifyOneTimeCode(code, reset.codeHash)) {
          await tx
            .update(passwordResetCodes)
            .set({ attempts: reset.attempts + 1 })
            .where(eq(passwordResetCodes.id, reset.id));
          return 'invalid';
        }

        await tx
          .update(users)
          .set({ passwordHash, authProvider: 'password' })
          .where(eq(users.id, user.id));
        await tx.delete(passwordResetCodes).where(eq(passwordResetCodes.id, reset.id));
        return 'success';
      });

      if (result !== 'success') {
        return res.status(400).json({ error: 'The code is invalid or expired. Request a new code.' });
      }
      return res.json({ message: 'Your password has been reset. You can now sign in.' });
    } catch (error) {
      console.error('Password reset failed:', error);
      return res.status(500).json({ error: 'Could not reset password. Please try again.' });
    }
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

      await db
        .update(users)
        .set(updates)
        .where(eq(users.id, req.dbUser!.id));
      const [updated] = await db
        .select()
        .from(users)
        .where(eq(users.id, req.dbUser!.id))
        .limit(1);
      if (!updated) throw new Error('Could not load the updated user.');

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

      await db
        .update(users)
        .set({ role: 'admin' })
        .where(eq(users.id, req.dbUser!.id));
      const [promoted] = await db
        .select()
        .from(users)
        .where(eq(users.id, req.dbUser!.id))
        .limit(1);
      if (!promoted) throw new Error('Could not load the promoted administrator.');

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

      const [insertedAddress] = await db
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
        .$returningId();
      const [created] = await db
        .select()
        .from(addresses)
        .where(eq(addresses.id, insertedAddress.id))
        .limit(1);
      if (!created) throw new Error('Could not load the newly saved address.');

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
        const customizationGroups = parseProductCustomizations(product.customizationsJson);
        for (const group of customizationGroups) {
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
        const [insertedOrderId] = await tx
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
          .$returningId();
        const [insertedOrder] = await tx
          .select()
          .from(orders)
          .where(eq(orders.id, insertedOrderId.id))
          .limit(1);
        if (!insertedOrder) throw new Error('Could not load the newly created order.');

        await tx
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
          );
        const insertedItems = await tx
          .select()
          .from(orderItems)
          .where(eq(orderItems.orderId, insertedOrder.id));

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
      const [allOrders, allProducts, allCustomers] = await Promise.all([
        db.select().from(orders).orderBy(desc(orders.createdAt)),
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
      const totalRevenueCents = nonCancelled.reduce((sum, o) => sum + o.totalCents, 0);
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

      // Category product count
      const categoryCounts: Record<string, number> = {};
      for (const p of allProducts) {
        categoryCounts[p.categoryName] = (categoryCounts[p.categoryName] ?? 0) + 1;
      }

      res.json({
        stats: {
          totalOrders: allOrders.length,
          totalRevenueCents,
          totalCustomers: allCustomers.filter((c) => c.role === 'customer').length,
          totalUsers: allCustomers.length,
          totalProducts: allProducts.length,
          pendingOrders,
          completedOrders,
        },
        statusCounts,
        categoryCounts,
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

      const [insertedProduct] = await db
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
        .$returningId();
      const [created] = await db
        .select()
        .from(products)
        .where(eq(products.id, insertedProduct.id))
        .limit(1);
      if (!created) throw new Error('Could not load the newly created product.');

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

      const [existingProduct] = await db
        .select({ id: products.id })
        .from(products)
        .where(eq(products.id, id))
        .limit(1);
      if (!existingProduct) {
        return res.status(404).json({ error: 'Product not found.' });
      }

      await db
        .update(products)
        .set(updates)
        .where(eq(products.id, id));
      const [updated] = await db
        .select()
        .from(products)
        .where(eq(products.id, id))
        .limit(1);
      if (!updated) {
        return res.status(404).json({ error: 'Product not found.' });
      }

      res.json({ product: updated });
    } catch (error) {
      console.error('Update product failed:', error);
      res.status(500).json({ error: 'Failed to update product.' });
    }
  });

  app.delete('/api/admin/products/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid product ID.' });
      }
      const [existingProduct] = await db
        .select({ id: products.id })
        .from(products)
        .where(eq(products.id, id))
        .limit(1);
      if (!existingProduct) {
        return res.status(404).json({ error: 'Product not found.' });
      }
      await db.delete(products).where(eq(products.id, id));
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

      const [insertedCategory] = await db
        .insert(categories)
        .values({
          name: trimmedName,
          slug: slug || `cat-${Date.now()}`,
          description: typeof description === 'string' ? description.trim().slice(0, 240) : '',
          imageUrl: safeImage,
          sortOrder: Number.isInteger(Number(sortOrder)) ? Number(sortOrder) : 99,
        })
        .$returningId();
      const [created] = await db
        .select()
        .from(categories)
        .where(eq(categories.id, insertedCategory.id))
        .limit(1);
      if (!created) throw new Error('Could not load the newly created category.');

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

      const [existingCategory] = await db
        .select({ id: categories.id })
        .from(categories)
        .where(eq(categories.id, id))
        .limit(1);
      if (!existingCategory) {
        return res.status(404).json({ error: 'Category not found.' });
      }

      await db
        .update(categories)
        .set(updates)
        .where(eq(categories.id, id));
      const [updated] = await db
        .select()
        .from(categories)
        .where(eq(categories.id, id))
        .limit(1);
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
      const [existingCategory] = await db
        .select({ id: categories.id })
        .from(categories)
        .where(eq(categories.id, id))
        .limit(1);
      if (!existingCategory) {
        return res.status(404).json({ error: 'Category not found.' });
      }
      await db.delete(categories).where(eq(categories.id, id));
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

      const [existingOrder] = await db
        .select({ id: orders.id })
        .from(orders)
        .where(eq(orders.id, id))
        .limit(1);
      if (!existingOrder) {
        return res.status(404).json({ error: 'Order not found.' });
      }

      await db
        .update(orders)
        .set({ status, updatedAt: new Date() })
        .where(eq(orders.id, id));
      const [updated] = await db
        .select()
        .from(orders)
        .where(eq(orders.id, id))
        .limit(1);
      if (!updated) {
        return res.status(404).json({ error: 'Order not found.' });
      }

      res.json({ order: updated });
    } catch (error) {
      console.error('Order status update failed:', error);
      res.status(500).json({ error: 'Failed to update order status.' });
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
        updates.openingHoursJson = openingHoursJson;
      }

      await db
        .update(storeSettings)
        .set(updates)
        .where(eq(storeSettings.id, current.id));
      const [updated] = await db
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
        .where(eq(storeSettings.id, current.id))
        .limit(1);
      if (!updated) throw new Error('Could not load the updated store settings.');

      res.json({ storeSettings: updated });
    } catch (error) {
      console.error('Update settings failed:', error);
      res.status(500).json({ error: 'Failed to update store settings.' });
    }
  });

  if (!serverless) {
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
  }

  return app;
}

if (!process.env.VERCEL) {
  createApp()
    .then((app) => {
      const port = Number(process.env.PORT || 3000);
      app.listen(port, '0.0.0.0', () => {
        console.log(`NOMZY server listening on port ${port}`);
      });
    })
    .catch((err) => {
      console.error('Failed to start server:', err);
      process.exit(1);
    });
}
