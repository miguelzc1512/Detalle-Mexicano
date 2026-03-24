import { Stripe } from '@capacitor-community/stripe';

export function initStripe() {
  Stripe.initialize({
    publishableKey: import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY!,
    merchantIdentifier: 'merchant.com.detallemexicano.app',
  });
}

export async function payWithPaymentSheet(clientSecret: string, totalLabel: string) {
  await Stripe.createPaymentSheet({
    paymentIntentClientSecret: clientSecret,
    merchantDisplayName: 'Detalle Mexicano',
    applePay: { merchantCountryCode: 'MX' },
    style: 'automatic',
    primaryButtonLabel: totalLabel,
  });
  const r = await Stripe.presentPaymentSheet();
  if (r.paymentResult === 'completed') return true;
  throw new Error(r.error?.message || 'Pago cancelado');
}