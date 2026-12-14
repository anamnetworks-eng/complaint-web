import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface FirebaseClientConfig {
  projectId?: string;
  firestoreDatabaseId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
}

function loadFirebaseConfig(): FirebaseClientConfig {
  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      return JSON.parse(fs.readFileSync(configPath, 'utf-8')) as FirebaseClientConfig;
    }
  } catch (err) {
    console.error('Failed to read firebase-applet-config.json:', err);
  }
  return {};
}

const firebaseConfig = loadFirebaseConfig();
const hasValidFirebaseProject =
  Boolean(firebaseConfig.projectId) &&
  firebaseConfig.projectId !== 'remixed-project-id';

if (hasValidFirebaseProject) {
  try {
    if (!getApps().length) {
      initializeApp({ projectId: firebaseConfig.projectId });
    } else {
      getApp();
    }
  } catch (err) {
    console.warn('Firebase Admin token verifier init warning:', err);
  }
}

const app = express();
app.set('trust proxy', true);
app.use(express.json({ limit: '1mb' }));

// Simple in-memory rate limiter for public enquiry route
const enquiryRateMap = new Map<string, { count: number; resetAt: number }>();
const publicEnquiries: Array<{
  id: string;
  name: string;
  phone: string;
  pincode: string;
  serviceInterest: string;
  message: string;
  createdAtIso: string;
}> = [];

function checkRateLimit(ip: string, limit = 10, windowMs = 60_000): boolean {
  const now = Date.now();
  const entry = enquiryRateMap.get(ip);
  if (!entry || now > entry.resetAt) {
    enquiryRateMap.set(ip, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= limit) return false;
  entry.count += 1;
  return true;
}

// Verify Firebase ID Token (works without GCP IAM on any Firebase project)
async function verifyBearerToken(req: express.Request) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice(7).trim();
  if (!token || !hasValidFirebaseProject) return null;
  try {
    const decoded = await getAdminAuth().verifyIdToken(token);
    return decoded;
  } catch {
    return null;
  }
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'Anam Networks Service Portal',
    timezone: 'Asia/Kolkata',
    firebaseProjectConfigured: hasValidFirebaseProject,
  });
});

app.get('/api/integrations/status', async (req, res) => {
  const decoded = await verifyBearerToken(req);
  const fcmVapidConfigured = Boolean(process.env.VITE_FIREBASE_VAPID_KEY);
  const paymentGatewayConfigured = Boolean(
    process.env.PAYMENT_GATEWAY_PROVIDER &&
      process.env.PAYMENT_GATEWAY_KEY_ID &&
      process.env.PAYMENT_GATEWAY_KEY_SECRET
  );
  const smsConfigured = Boolean(process.env.SMS_GATEWAY_API_KEY);

  res.json({
    authenticated: Boolean(decoded),
    uid: decoded?.uid ?? null,
    emailVerified: decoded?.email_verified ?? false,
    integrations: {
      firebaseAuthAndFirestore: hasValidFirebaseProject ? 'configured' : 'Configuration required',
      manualUpiAndBankPayments: 'configured',
      fcmWebPush: fcmVapidConfigured ? 'configured' : 'Configuration required',
      onlinePaymentGateway: paymentGatewayConfigured
        ? `configured (${process.env.PAYMENT_GATEWAY_PROVIDER})`
        : 'Configuration required',
      smsNotifications: smsConfigured ? 'configured' : 'Configuration required',
    },
  });
});

app.post('/api/auth/verify', async (req, res) => {
  const decoded = await verifyBearerToken(req);
  if (!decoded) {
    res.status(401).json({ error: 'Invalid or missing Firebase ID token' });
    return;
  }
  res.json({
    uid: decoded.uid,
    email: decoded.email ?? null,
    emailVerified: Boolean(decoded.email_verified),
    isPrimaryAdminEmail: decoded.email?.toLowerCase() === 'anamnetworks@gmail.com' && Boolean(decoded.email_verified),
  });
});

// Modular Payment Gateway adapter endpoint (ready for Razorpay / Cashfree / PayU)
app.post('/api/payments/gateway/create-intent', async (req, res) => {
  const decoded = await verifyBearerToken(req);
  if (!decoded) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }

  const provider = process.env.PAYMENT_GATEWAY_PROVIDER;
  const keyId = process.env.PAYMENT_GATEWAY_KEY_ID;
  const keySecret = process.env.PAYMENT_GATEWAY_KEY_SECRET;

  if (!provider || !keyId || !keySecret) {
    res.status(503).json({
      status: 'Configuration required',
      message:
        'Online payment gateway credentials (PAYMENT_GATEWAY_PROVIDER, PAYMENT_GATEWAY_KEY_ID, PAYMENT_GATEWAY_KEY_SECRET) are not configured on the server. Please use Manual UPI / Bank Transfer with UTR reference upload.',
    });
    return;
  }

  const { invoiceId, amountInr } = req.body ?? {};
  if (typeof invoiceId !== 'string' || typeof amountInr !== 'number' || amountInr <= 0) {
    res.status(400).json({ error: 'Valid invoiceId and positive amountInr are required' });
    return;
  }

  res.json({
    provider,
    invoiceId,
    amountInr,
    currency: 'INR',
    mode: 'gateway_ready',
  });
});

// Public service-area & contact enquiry endpoint with strict validation
app.post('/api/enquiries/public', (req, res) => {
  const clientIp = req.ip || 'unknown';
  if (!checkRateLimit(clientIp, 12, 60_000)) {
    res.status(429).json({ error: 'Too many requests. Please wait a minute and try again.' });
    return;
  }

  const { name, phone, pincode, serviceInterest, message } = req.body ?? {};
  if (
    typeof name !== 'string' ||
    name.trim().length < 2 ||
    name.trim().length > 120 ||
    typeof phone !== 'string' ||
    !/^[0-9+\-\s]{7,20}$/.test(phone.trim()) ||
    typeof pincode !== 'string' ||
    !/^[0-9]{6}$/.test(pincode.trim()) ||
    typeof serviceInterest !== 'string' ||
    typeof message !== 'string' ||
    message.trim().length < 5 ||
    message.trim().length > 1200
  ) {
    res.status(400).json({ error: 'Please provide a valid name, 10-digit phone number, 6-digit PIN code, and message.' });
    return;
  }

  const record = {
    id: `ENQ-${Date.now().toString(36).toUpperCase()}`,
    name: name.trim(),
    phone: phone.trim(),
    pincode: pincode.trim(),
    serviceInterest: serviceInterest.trim().slice(0, 60),
    message: message.trim(),
    createdAtIso: new Date().toISOString(),
  };

  publicEnquiries.unshift(record);
  if (publicEnquiries.length > 200) {
    publicEnquiries.pop();
  }

  res.status(201).json({
    ok: true,
    referenceId: record.id,
    message: 'Enquiry received by Anam Networks desk.',
  });
});

app.get('/api/enquiries/public', async (req, res) => {
  const decoded = await verifyBearerToken(req);
  if (!decoded || decoded.email?.toLowerCase() !== 'anamnetworks@gmail.com' || !decoded.email_verified) {
    res.status(403).json({ error: 'Admin verification required' });
    return;
  }
  res.json({ enquiries: publicEnquiries });
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  const port = Number(process.env.PORT) || 3000;

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Anam Networks Service Portal listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Server startup failed:', err);
  process.exit(1);
});
