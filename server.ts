import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.set('trust proxy', 1);

// Store raw body for webhook signature verification when needed
app.use(
  express.json({
    limit: '1mb',
    verify: (req: Request & { rawBody?: Buffer }, _res, buf) => {
      req.rawBody = buf;
    },
  })
);

// Authoritative server-side plan pricing (never trust client amounts)
const SERVER_PLANS: Record<string, { name: string; monthlyUsd: number; annualUsd: number }> = {
  talent_pro: {
    name: 'TEKA PROFIL Talent Pro',
    monthlyUsd: 12,
    annualUsd: 115,
  },
  enterprise: {
    name: 'TEKA PROFIL Entreprise & Agence',
    monthlyUsd: 39,
    annualUsd: 375,
  },
};

const VALID_METHODS = new Set(['mpesa', 'orange_money', 'airtel_money', 'afrimoney', 'card']);
const VALID_CURRENCIES = new Set(['USD', 'CDF']);
const VALID_CYCLES = new Set(['monthly', 'annual']);
const REF_PATTERN = /^[A-Za-z0-9\-]{6,64}$/;

interface ServerTransactionRecord {
  reference: string;
  planId: string;
  planName: string;
  billingCycle: 'monthly' | 'annual';
  method: string;
  currency: 'USD' | 'CDF';
  amountUsd: number;
  amountCdf: number;
  provider: 'cinetpay' | 'flutterwave' | 'stripe';
  status: 'pending' | 'confirmed' | 'failed';
  createdAt: string;
  paymentUrl?: string;
}

const serverTransactions = new Map<string, ServerTransactionRecord>();

function getExchangeRate(): number {
  const envRate = Number(process.env.USD_TO_CDF_RATE);
  return Number.isFinite(envRate) && envRate > 100 ? envRate : 2850;
}

function getGatewayFlags() {
  const cinetpay = Boolean(process.env.CINETPAY_API_KEY?.trim() && process.env.CINETPAY_SITE_ID?.trim());
  const flutterwave = Boolean(process.env.FLUTTERWAVE_SECRET_KEY?.trim());
  const stripe = Boolean(process.env.STRIPE_SECRET_KEY?.trim());
  return { cinetpay, flutterwave, stripe };
}

function getBaseUrl(req: Request): string {
  const envUrl = process.env.APP_URL?.trim();
  if (envUrl && envUrl.startsWith('https://')) return envUrl.replace(/\/+$/, '');
  const proto = req.get('x-forwarded-proto') || req.protocol || 'http';
  const host = req.get('x-forwarded-host') || req.get('host') || `localhost:${PORT}`;
  return `${proto}://${host}`;
}

function safeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function isSafeHttpsUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

// 1. Public payment configuration status (never exposes secrets)
app.get('/api/payments/config', (req: Request, res: Response) => {
  const providers = getGatewayFlags();
  const isLive = providers.cinetpay || providers.flutterwave || providers.stripe;
  const baseUrl = getBaseUrl(req);
  res.json({
    mode: isLive ? 'live' : 'unconfigured',
    providers,
    exchangeRateCdf: getExchangeRate(),
    webhookBaseUrl: `${baseUrl}/api/payments/webhook`,
  });
});

// 2. Initiate a real server-verified payment session
app.post('/api/payments/initiate', async (req: Request, res: Response) => {
  try {
    const {
      planId,
      billingCycle,
      method,
      currency,
      customerPhone,
      customerName,
      customerEmail,
    } = req.body ?? {};

    if (typeof planId !== 'string' || !SERVER_PLANS[planId]) {
      res.status(400).json({ ok: false, message: 'Formule invalide.' });
      return;
    }
    if (typeof billingCycle !== 'string' || !VALID_CYCLES.has(billingCycle)) {
      res.status(400).json({ ok: false, message: 'Cycle de facturation invalide.' });
      return;
    }
    if (typeof method !== 'string' || !VALID_METHODS.has(method)) {
      res.status(400).json({ ok: false, message: 'Moyen de paiement non reconnu.' });
      return;
    }
    if (typeof currency !== 'string' || !VALID_CURRENCIES.has(currency)) {
      res.status(400).json({ ok: false, message: 'Devise non supportée (USD ou CDF).' });
      return;
    }

    const cleanName = typeof customerName === 'string' ? customerName.trim().slice(0, 120) : 'Membre TEKA PROFIL';
    const cleanPhone = typeof customerPhone === 'string' ? customerPhone.replace(/[^\d+]/g, '').slice(0, 20) : '';
    const cleanEmail =
      typeof customerEmail === 'string' && customerEmail.includes('@')
        ? customerEmail.trim().slice(0, 160)
        : 'client@tekaprofil.cd';

    if (method !== 'card' && cleanPhone.replace(/\D/g, '').length < 10) {
      res.status(400).json({ ok: false, message: 'Numéro Mobile Money congolais invalide (+243...).' });
      return;
    }

    const plan = SERVER_PLANS[planId];
    const amountUsd = billingCycle === 'annual' ? plan.annualUsd : plan.monthlyUsd;
    const exchangeRate = getExchangeRate();
    const amountCdf = Math.round((amountUsd * exchangeRate) / 100) * 100;
    const amountToCharge = currency === 'CDF' ? amountCdf : amountUsd;
    const reference = `TP-RDC-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const baseUrl = getBaseUrl(req);
    const providers = getGatewayFlags();

    // Option A: CinetPay (Best for DR Congo Mobile Money + Cards)
    if (providers.cinetpay) {
      const response = await fetch('https://api-checkout.cinetpay.com/v2/payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apikey: process.env.CINETPAY_API_KEY,
          site_id: process.env.CINETPAY_SITE_ID,
          transaction_id: reference,
          amount: amountToCharge,
          currency,
          description: `${plan.name} (${billingCycle === 'annual' ? 'Annuel' : 'Mensuel'})`,
          notify_url: `${baseUrl}/api/payments/webhook/cinetpay`,
          return_url: `${baseUrl}/?payment_ref=${encodeURIComponent(reference)}`,
          channels: method === 'card' ? 'CREDIT_CARD' : 'MOBILE_MONEY',
          customer_name: cleanName,
          customer_surname: 'RDC',
          customer_email: cleanEmail,
          customer_phone_number: cleanPhone || '+243810000000',
          customer_country: 'CD',
          customer_city: 'Kinshasa',
          lang: 'fr',
        }),
      });
      const data = (await response.json()) as {
        code?: string;
        message?: string;
        data?: { payment_url?: string };
      };

      if (!response.ok || data.code !== '201' || !isSafeHttpsUrl(data.data?.payment_url)) {
        res.status(502).json({
          ok: false,
          message: data.message || 'La passerelle CinetPay a refusé l’initialisation.',
        });
        return;
      }

      serverTransactions.set(reference, {
        reference,
        planId,
        planName: plan.name,
        billingCycle: billingCycle as 'monthly' | 'annual',
        method,
        currency: currency as 'USD' | 'CDF',
        amountUsd,
        amountCdf,
        provider: 'cinetpay',
        status: 'pending',
        createdAt: new Date().toISOString(),
        paymentUrl: data.data.payment_url,
      });

      res.json({
        ok: true,
        provider: 'cinetpay',
        reference,
        amountUsd,
        amountCdf,
        paymentUrl: data.data.payment_url,
      });
      return;
    }

    // Option B: Flutterwave (Mobile Money + Visa/Mastercard)
    if (providers.flutterwave) {
      const response = await fetch('https://api.flutterwave.com/v3/payments', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${process.env.FLUTTERWAVE_SECRET_KEY}`,
        },
        body: JSON.stringify({
          tx_ref: reference,
          amount: amountToCharge,
          currency,
          redirect_url: `${baseUrl}/?payment_ref=${encodeURIComponent(reference)}`,
          payment_options: method === 'card' ? 'card' : 'mobilemoneyfranco,card',
          customer: {
            email: cleanEmail,
            phonenumber: cleanPhone,
            name: cleanName,
          },
          customizations: {
            title: 'TEKA PROFIL RDC',
            description: `${plan.name} (${billingCycle === 'annual' ? 'Annuel' : 'Mensuel'})`,
          },
        }),
      });
      const data = (await response.json()) as {
        status?: string;
        message?: string;
        data?: { link?: string };
      };

      if (!response.ok || data.status !== 'success' || !isSafeHttpsUrl(data.data?.link)) {
        res.status(502).json({
          ok: false,
          message: data.message || 'La passerelle Flutterwave a refusé l’initialisation.',
        });
        return;
      }

      serverTransactions.set(reference, {
        reference,
        planId,
        planName: plan.name,
        billingCycle: billingCycle as 'monthly' | 'annual',
        method,
        currency: currency as 'USD' | 'CDF',
        amountUsd,
        amountCdf,
        provider: 'flutterwave',
        status: 'pending',
        createdAt: new Date().toISOString(),
        paymentUrl: data.data.link,
      });

      res.json({
        ok: true,
        provider: 'flutterwave',
        reference,
        amountUsd,
        amountCdf,
        paymentUrl: data.data.link,
      });
      return;
    }

    // Option C: Stripe (International Bank Cards)
    if (providers.stripe && method === 'card') {
      const formBody = new URLSearchParams({
        mode: 'payment',
        success_url: `${baseUrl}/?payment_ref=${encodeURIComponent(reference)}&status=success`,
        cancel_url: `${baseUrl}/?payment_ref=${encodeURIComponent(reference)}&status=cancel`,
        'line_items[0][quantity]': '1',
        'line_items[0][price_data][currency]': currency.toLowerCase(),
        'line_items[0][price_data][unit_amount]': String(Math.round(amountToCharge * 100)),
        'line_items[0][price_data][product_data][name]': plan.name,
        'metadata[reference]': reference,
      });

      const response = await fetch('https://api.stripe.com/v1/checkout/sessions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: formBody.toString(),
      });
      const data = (await response.json()) as {
        url?: string;
        error?: { message?: string };
      };

      if (!response.ok || !isSafeHttpsUrl(data.url)) {
        res.status(502).json({
          ok: false,
          message: data.error?.message || 'Stripe a refusé la création de la session.',
        });
        return;
      }

      serverTransactions.set(reference, {
        reference,
        planId,
        planName: plan.name,
        billingCycle: billingCycle as 'monthly' | 'annual',
        method,
        currency: currency as 'USD' | 'CDF',
        amountUsd,
        amountCdf,
        provider: 'stripe',
        status: 'pending',
        createdAt: new Date().toISOString(),
        paymentUrl: data.url,
      });

      res.json({
        ok: true,
        provider: 'stripe',
        reference,
        amountUsd,
        amountCdf,
        paymentUrl: data.url,
      });
      return;
    }

    // No live gateway credentials configured yet — honest 503 response
    res.status(503).json({
      ok: false,
      code: 'GATEWAY_NOT_CONFIGURED',
      message:
        'Aucune passerelle de paiement réelle n’est encore connectée sur le serveur. Ajoutez vos clés marchandes (CinetPay, Flutterwave ou Stripe) dans les Secrets d’environnement pour activer les débits réels.',
      requiredEnvVars: [
        'CINETPAY_API_KEY',
        'CINETPAY_SITE_ID',
        'FLUTTERWAVE_SECRET_KEY',
        'STRIPE_SECRET_KEY',
      ],
    });
  } catch (err) {
    console.error('Payment initiation error:', err);
    res.status(500).json({ ok: false, message: 'Erreur interne lors de l’initialisation du paiement.' });
  }
});

// 3. Check server-verified transaction status
app.get('/api/payments/status/:reference', (req: Request, res: Response) => {
  const { reference } = req.params;
  if (!REF_PATTERN.test(reference)) {
    res.status(400).json({ ok: false, message: 'Référence invalide.' });
    return;
  }
  const tx = serverTransactions.get(reference);
  if (!tx) {
    res.status(404).json({ ok: false, message: 'Transaction introuvable.' });
    return;
  }
  res.json({ ok: true, transaction: tx });
});

// 4. Verified webhooks (CinetPay, Flutterwave, Stripe)
app.post('/api/payments/webhook/cinetpay', async (req: Request, res: Response) => {
  const token = req.get('x-token') || '';
  const secret = process.env.CINETPAY_SECRET_KEY || '';
  if (!secret || !token || !safeCompare(token, secret)) {
    res.status(401).json({ ok: false });
    return;
  }
  const ref = String(req.body?.cpm_trans_id || '');
  if (REF_PATTERN.test(ref) && serverTransactions.has(ref)) {
    const checkRes = await fetch('https://api-checkout.cinetpay.com/v2/payment/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        apikey: process.env.CINETPAY_API_KEY,
        site_id: process.env.CINETPAY_SITE_ID,
        transaction_id: ref,
      }),
    });
    const checkData = (await checkRes.json()) as { code?: string; data?: { status?: string } };
    const tx = serverTransactions.get(ref)!;
    tx.status = checkData.code === '00' && checkData.data?.status === 'ACCEPTED' ? 'confirmed' : 'failed';
  }
  res.json({ ok: true });
});

app.post('/api/payments/webhook/flutterwave', (req: Request, res: Response) => {
  const signature = req.get('verif-hash') || '';
  const secretHash = process.env.FLUTTERWAVE_WEBHOOK_HASH || '';
  if (!secretHash || !signature || !safeCompare(signature, secretHash)) {
    res.status(401).json({ ok: false });
    return;
  }
  const ref = String(req.body?.data?.tx_ref || '');
  if (REF_PATTERN.test(ref) && serverTransactions.has(ref)) {
    const tx = serverTransactions.get(ref)!;
    tx.status = req.body?.data?.status === 'successful' ? 'confirmed' : 'failed';
  }
  res.json({ ok: true });
});

app.post('/api/payments/webhook/stripe', (req: Request & { rawBody?: Buffer }, res: Response) => {
  const sigHeader = req.get('stripe-signature') || '';
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET || '';
  if (!webhookSecret || !sigHeader || !req.rawBody) {
    res.status(401).json({ ok: false });
    return;
  }
  const parts = Object.fromEntries(sigHeader.split(',').map((p) => p.split('=')));
  const signedPayload = `${parts.t}.${req.rawBody.toString('utf8')}`;
  const expected = crypto.createHmac('sha256', webhookSecret).update(signedPayload).digest('hex');
  if (!parts.v1 || !safeCompare(parts.v1, expected)) {
    res.status(401).json({ ok: false });
    return;
  }
  const ref = String(req.body?.data?.object?.metadata?.reference || '');
  if (REF_PATTERN.test(ref) && serverTransactions.has(ref)) {
    const tx = serverTransactions.get(ref)!;
    tx.status = req.body?.type === 'checkout.session.completed' ? 'confirmed' : 'failed';
  }
  res.json({ ok: true });
});

app.get('/api/health', (_req: Request, res: Response) => {
  res.status(200).json({ ok: true });
});

async function startServer() {
  const isProduction =
    process.env.NODE_ENV === 'production' ||
    Boolean(process.env.K_SERVICE) ||
    Boolean(process.env.K_REVISION);

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const indexPath = path.join(distDir, 'index.html');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found. Run npm run build.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TEKA PROFIL server listening on http://0.0.0.0:${PORT} (${isProduction ? 'production' : 'development'})`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
