/**
 * ============================================================================
 * IATX-PAYMENT-CONFIG
 * Central Payment & Checkout Configuration for IATX Edge™
 * ============================================================================
 *
 * Edit ALL payment settings in this single file — do NOT scatter payment links,
 * prices, or checkout settings across UI components.
 *
 * CURRENT FLOW (MANUAL GOOGLE FORM VERIFICATION):
 * - Direct Razorpay Checkout, Payment Link, UPI QR code, and in-app payment
 *   method / reference claim selectors are disabled right now.
 * - Students click one single halftone button to open the Google Form URL below,
 *   complete advance booking registration/payment, and return to IATX Edge.
 * - The administrator manually verifies each submission and upgrades the student
 *   account from `/admin` → Users tab, unlocking the Aurora Subscriber Pass in `/my-account`.
 * - To re-enable the in-app payment method / reference claim form later, simply
 *   flip `enableReferenceClaimForm` below to `true`.
 *
 * SECURITY WARNING:
 * - NEVER put Razorpay Secret Keys, Webhook Secrets, or Firebase Service
 *   Account credentials in this file or any frontend code.
 */

export type PaymentMode = 'demo' | 'live';
export type PaymentAvailability = 'demo' | 'closed' | 'open';

export interface PaymentProductConfig {
  id: string;
  name: string;
  shortName: string;
  description: string;
  offerings: string[];
  timingNotice: string;
  amountInr: number;
  amountPaise: number;
  currency: 'INR';
  seasonLabel: string;
  openingDateLabel: string;
}

export interface IatxPaymentConfig {
  codeword: 'IATX-PAYMENT-CONFIG';
  /** 'live' when googleFormUrl points to the active registration Google Form. */
  mode: PaymentMode;
  /** Current public availability displayed on the Subscription & Student Dashboard pages. */
  availability: PaymentAvailability;
  /** Active manual checkout / advance booking Google Form redirect URL. */
  googleFormUrl: string;
  /** Set true in code later to re-activate the in-app payment-method & reference claim form. */
  enableReferenceClaimForm: boolean;
  /** Reserved for future automated Razorpay integration (currently disabled). */
  razorpayPublicKey: string;
  /** Reserved for future Razorpay Payment Link (currently disabled). */
  razorpayPaymentLink: string;
  /** Redirect hash/path labels after checkout finishes or is cancelled. */
  redirects: {
    successPath: string;
    cancelPath: string;
  };
  /** Flag whether demo mode warnings must be shown clearly to students. */
  isDummyConfig: boolean;
  /** Primary paid counselling product details. */
  product: PaymentProductConfig;
  /** Active payment methods (only Google Form redirect is enabled right now). */
  methods: {
    googleForm: boolean;
    razorpayCheckout: boolean;
    razorpayPaymentLink: boolean;
    upiQr: boolean;
  };
}

export const PAYMENT_CONFIG: IatxPaymentConfig = {
  codeword: 'IATX-PAYMENT-CONFIG',
  mode: 'live',
  availability: 'open',
  googleFormUrl: 'https://forms.gle/p7WcaEhVMTjRsXMm8',
  enableReferenceClaimForm: false,
  razorpayPublicKey: 'rzp_test_DISABLED_FOR_NOW',
  razorpayPaymentLink: '',
  redirects: {
    successPath: '#subscription',
    cancelPath: '#subscription',
  },
  isDummyConfig: false,
  product: {
    id: 'nsicgp_season_2',
    name: 'NSICGP Counselling Support 2027 (Advance Booking)',
    shortName: 'NSICGP Paid Guide',
    description:
      'Seasonal IAT/NEST/IISER counselling support with separate Telegram & Discord groups, choice filling PDF, IISER guidance materials, and post-IISER career & free ML group access.',
    offerings: [
      'Telegram & Discord separate group access',
      'Counselling resources & admission checklists',
      'Structured choice filling PDF for BS-MS & BS tracks',
      'IISER guidance materials',
      'Post-IISER career guidance resources + Free ML Group Access',
    ],
    timingNotice: 'The counselling program begins only after the examination ends (Season 2 · 7 June 2027).',
    amountInr: 139,
    amountPaise: 13900,
    currency: 'INR',
    seasonLabel: 'Season 2 (2027) · Advance Booking Available',
    openingDateLabel: '7 June 2027',
  },
  methods: {
    googleForm: true,
    razorpayCheckout: false,
    razorpayPaymentLink: false,
    upiQr: false,
  },
};

export function isPaymentConfigPlaceholder(): boolean {
  return (
    PAYMENT_CONFIG.mode === 'demo' ||
    PAYMENT_CONFIG.isDummyConfig ||
    PAYMENT_CONFIG.googleFormUrl.includes('REPLACE_ME')
  );
}

