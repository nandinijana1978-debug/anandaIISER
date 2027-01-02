import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';

const ROOT_DIR = process.cwd();
const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

interface FirebaseAppletConfig {
  projectId: string;
  firestoreDatabaseId?: string;
}

function loadFirebaseConfig(): FirebaseAppletConfig {
  const configPath = path.resolve(ROOT_DIR, 'firebase-applet-config.json');
  const raw = fs.readFileSync(configPath, 'utf-8');
  return JSON.parse(raw) as FirebaseAppletConfig;
}

const firebaseConfig = loadFirebaseConfig();
const adminApp = getApps().length
  ? getApp()
  : initializeApp({ projectId: firebaseConfig.projectId });
const adminAuth = getAuth(adminApp);
const ADMIN_EMAIL = 'ajana2006@gmail.com';
const PRIVATE_DIR = path.resolve(ROOT_DIR, 'private');
const SIGNATURE_FILE = path.resolve(PRIVATE_DIR, 'career-signature.png');
const REQUEST_ID_RE = /^[a-zA-Z0-9_-]{1,192}$/;

// Server-authoritative product catalog — NEVER trust client-supplied prices.
const SERVER_PRODUCTS: Record<
  string,
  { id: string; name: string; amountPaise: number; currency: 'INR' }
> = {
  nsicgp_season_2: {
    id: 'nsicgp_season_2',
    name: 'NSICGP Counselling Help Starter Package',
    amountPaise: 13900,
    currency: 'INR',
  },
};

// In-memory replay guard for verified Razorpay payment IDs within the active server process.
// For durable cross-restart idempotency & trusted Firestore payment/subscription writes,
// enable firebase-admin/firestore once project ownership/IAM is confirmed.
const processedPaymentIds = new Set<string>();

interface AuthedRequest extends Request {
  firebaseUser?: DecodedIdToken;
}

function isRazorpayConfigured(): boolean {
  return Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
}

function isWebhookConfigured(): boolean {
  return Boolean(process.env.RAZORPAY_WEBHOOK_SECRET);
}

function timingSafeHexEquals(a: string, b: string): boolean {
  if (a.length !== b.length || !/^[a-f0-9]+$/i.test(a) || !/^[a-f0-9]+$/i.test(b)) {
    return false;
  }
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

async function requireVerifiedFirebaseUser(
  req: AuthedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Missing authentication token.' });
    return;
  }
  try {
    // verifyIdToken() needs no IAM role and works on all Firebase projects.
    const decoded = await adminAuth.verifyIdToken(token);
    if (!decoded.email_verified) {
      res.status(403).json({
        error: 'Email verification is required before starting a subscription payment.',
        code: 'EMAIL_NOT_VERIFIED',
      });
      return;
    }
    req.firebaseUser = decoded;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired sign-in session. Please sign in again.' });
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);

  // Never serve private assets directly, even if mounted behind static middleware.
  app.use('/private', (_req: Request, res: Response) => {
    res.status(404).end();
  });

  // Razorpay Webhook MUST receive the raw body for HMAC-SHA256 verification.
  app.post(
    '/api/payments/webhook',
    express.raw({ type: 'application/json' }),
    (req: Request, res: Response) => {
      const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
      if (!secret) {
        res.status(503).json({
          error: 'Webhook secret not configured on server.',
          mode: 'demo',
        });
        return;
      }

      const signature = req.headers['x-razorpay-signature'];
      if (typeof signature !== 'string' || !signature) {
        res.status(400).json({ error: 'Missing Razorpay signature header.' });
        return;
      }

      const rawBody = req.body instanceof Buffer ? req.body : Buffer.from('');
      const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');

      if (!timingSafeHexEquals(signature, expected)) {
        res.status(400).json({ error: 'Invalid webhook signature.' });
        return;
      }

      let event: { event?: string; payload?: { payment?: { entity?: { id?: string; order_id?: string; status?: string } } } };
      try {
        event = JSON.parse(rawBody.toString('utf-8')) as typeof event;
      } catch {
        res.status(400).json({ error: 'Malformed webhook payload.' });
        return;
      }

      const paymentEntity = event.payload?.payment?.entity;
      const paymentId = typeof paymentEntity?.id === 'string' ? paymentEntity.id : '';

      if (event.event === 'payment.captured' || event.event === 'order.paid') {
        if (paymentId && processedPaymentIds.has(paymentId)) {
          res.status(200).json({ status: 'duplicate_ignored' });
          return;
        }
        if (paymentId) {
          processedPaymentIds.add(paymentId);
        }
      }

      res.status(200).json({
        status: 'acknowledged',
        event: typeof event.event === 'string' ? event.event : 'unknown',
        serverLedgerActive: false,
      });
    }
  );

  app.use(express.json({ limit: '64kb' }));

  // Public non-secret configuration status endpoint
  app.get('/api/payments/config-status', (_req: Request, res: Response) => {
    res.json({
      mode: isRazorpayConfigured() ? 'live' : 'demo',
      razorpayConfigured: isRazorpayConfigured(),
      webhookConfigured: isWebhookConfigured(),
      serverLedgerActive: false,
      supportedProducts: Object.values(SERVER_PRODUCTS).map((p) => ({
        id: p.id,
        name: p.name,
        amountPaise: p.amountPaise,
        currency: p.currency,
      })),
    });
  });

  // Server-side Razorpay order creation (strictly uses server catalog pricing)
  app.post(
    '/api/payments/create-order',
    requireVerifiedFirebaseUser,
    async (req: AuthedRequest, res: Response) => {
      const productId = typeof req.body?.productId === 'string' ? req.body.productId : '';
      const product = SERVER_PRODUCTS[productId];
      if (!product) {
        res.status(400).json({ error: 'Unknown product ID.' });
        return;
      }

      if (!isRazorpayConfigured()) {
        res.status(200).json({
          mode: 'demo',
          orderId: null,
          productId: product.id,
          amountPaise: product.amountPaise,
          currency: product.currency,
          message:
            'Razorpay server credentials are not configured yet. Checkout is operating in DEMO MODE and will not charge or activate a live subscription.',
        });
        return;
      }

      const keyId = process.env.RAZORPAY_KEY_ID as string;
      const keySecret = process.env.RAZORPAY_KEY_SECRET as string;
      const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
      const receipt = `iatx_${req.firebaseUser?.uid.slice(0, 12)}_${Date.now()}`;

      try {
        const response = await fetch('https://api.razorpay.com/v1/orders', {
          method: 'POST',
          headers: {
            Authorization: `Basic ${authHeader}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            amount: product.amountPaise,
            currency: product.currency,
            receipt,
            notes: {
              productId: product.id,
              userId: req.firebaseUser?.uid ?? '',
            },
          }),
        });

        if (!response.ok) {
          res.status(502).json({ error: 'Payment provider rejected order creation.' });
          return;
        }

        const order = (await response.json()) as {
          id?: string;
          amount?: number;
          currency?: string;
        };

        res.json({
          mode: 'live',
          orderId: order.id,
          keyId,
          productId: product.id,
          amountPaise: order.amount ?? product.amountPaise,
          currency: order.currency ?? product.currency,
        });
      } catch {
        res.status(502).json({ error: 'Unable to reach Razorpay API right now.' });
      }
    }
  );

  // Server-side Razorpay signature verification
  app.post(
    '/api/payments/verify',
    requireVerifiedFirebaseUser,
    (req: AuthedRequest, res: Response) => {
      const orderId =
        typeof req.body?.razorpay_order_id === 'string' ? req.body.razorpay_order_id.trim() : '';
      const paymentId =
        typeof req.body?.razorpay_payment_id === 'string'
          ? req.body.razorpay_payment_id.trim()
          : '';
      const signature =
        typeof req.body?.razorpay_signature === 'string' ? req.body.razorpay_signature.trim() : '';
      const productId = typeof req.body?.productId === 'string' ? req.body.productId.trim() : '';

      if (!SERVER_PRODUCTS[productId]) {
        res.status(400).json({ error: 'Invalid product ID.' });
        return;
      }

      if (!isRazorpayConfigured()) {
        res.status(503).json({
          verified: false,
          mode: 'demo',
          error:
            'DEMO MODE: Server payment secret is not configured. No payment can be verified or activated.',
        });
        return;
      }

      if (!orderId || !paymentId || !signature) {
        res.status(400).json({
          verified: false,
          error: 'Missing Razorpay order ID, payment ID, or signature.',
        });
        return;
      }

      if (processedPaymentIds.has(paymentId)) {
        res.status(409).json({
          verified: false,
          duplicate: true,
          error: 'This payment ID has already been processed.',
        });
        return;
      }

      const keySecret = process.env.RAZORPAY_KEY_SECRET as string;
      const expectedSignature = crypto
        .createHmac('sha256', keySecret)
        .update(`${orderId}|${paymentId}`)
        .digest('hex');

      if (!timingSafeHexEquals(signature, expectedSignature)) {
        res.status(400).json({
          verified: false,
          error: 'Payment signature verification failed. Subscription was NOT activated.',
        });
        return;
      }

      processedPaymentIds.add(paymentId);

      // NOTE: Durable Firestore writes to `payments` and `subscriptions` via firebase-admin/firestore
      // are intentionally gated until project ownership/IAM access is confirmed.
      res.json({
        verified: true,
        status: 'verified',
        orderId,
        paymentId,
        productId,
        userId: req.firebaseUser?.uid,
        serverLedgerActive: false,
        message:
          'Razorpay signature verified on the server. Enable Admin SDK Firestore persistence (see project ownership setup) to write the payment and subscription records directly to Firestore.',
      });
    }
  );

  // Protected E-signature endpoint: strictly serves /private/career-signature.png
  // only to the verified admin or the owner of a granted career certificate.
  app.get('/api/career/signature', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'private, no-store, no-cache, must-revalidate, max-age=0');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Vary', 'Authorization');

    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      res.status(401).json({ error: 'Missing authentication token.' });
      return;
    }

    let decoded: DecodedIdToken;
    try {
      // verifyIdToken() needs no IAM role and works on all Firebase projects.
      decoded = await adminAuth.verifyIdToken(token);
    } catch {
      res.status(401).json({ error: 'Invalid or expired sign-in session.' });
      return;
    }

    const rawRequestId = typeof req.query.requestId === 'string' ? req.query.requestId.trim() : '';
    if (!REQUEST_ID_RE.test(rawRequestId)) {
      res.status(400).json({ error: 'Valid certificate requestId is required.' });
      return;
    }

    const isVerifiedAdmin =
      decoded.email_verified === true &&
      typeof decoded.email === 'string' &&
      decoded.email.toLowerCase() === ADMIN_EMAIL;

    if (!isVerifiedAdmin) {
      const databaseId = firebaseConfig.firestoreDatabaseId || '(default)';
      const docUrl =
        `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(firebaseConfig.projectId)}` +
        `/databases/${encodeURIComponent(databaseId)}` +
        `/documents/careerCertRequests/${encodeURIComponent(rawRequestId)}`;

      try {
        // Forward caller's own ID token so Firestore Security Rules enforce access with zero IAM needed.
        const docRes = await fetch(docUrl, {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
        if (!docRes.ok) {
          res.status(403).json({ error: 'Certificate access is not granted.' });
          return;
        }
        const docJson = (await docRes.json()) as {
          fields?: {
            userId?: { stringValue?: string };
            status?: { stringValue?: string };
            websiteAccessGranted?: { booleanValue?: boolean };
          };
        };
        const fields = docJson.fields;
        const isOwner = fields?.userId?.stringValue === decoded.uid;
        const isGranted =
          fields?.status?.stringValue === 'granted' &&
          fields?.websiteAccessGranted?.booleanValue === true;

        if (!isOwner || !isGranted) {
          res.status(403).json({ error: 'Signature is only available on issued certificates.' });
          return;
        }
      } catch {
        res.status(502).json({ error: 'Unable to verify certificate status right now.' });
        return;
      }
    }

    // Strict path confinement check before reading from disk.
    const resolvedSignature = path.resolve(SIGNATURE_FILE);
    if (!resolvedSignature.startsWith(PRIVATE_DIR + path.sep) || !fs.existsSync(resolvedSignature)) {
      res.status(404).json({ error: 'Signature asset is unavailable.' });
      return;
    }

    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Content-Disposition', 'inline');
    res.sendFile(resolvedSignature);
  });

  // Vite middleware in development; static dist serving in production
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get(/^(?!\/api\/).*/, (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`IATX Edge server listening on http://0.0.0.0:${PORT} (${IS_PROD ? 'prod' : 'dev'})`);
  });
}

void startServer();
