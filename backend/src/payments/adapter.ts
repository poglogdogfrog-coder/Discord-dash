// payments/adapter.ts
// Simple custom payment adapter (stub).

const sessions = new Map();

export async function createPaymentSession(opts: { orderId: number; amountPence: number; currency: string }) {
  const id = `ps_${Date.now()}_${Math.random().toString(36).slice(2,8)}`;
  const session = { id, orderId: opts.orderId, amountPence: opts.amountPence, currency: opts.currency, status: 'pending', createdAt: new Date().toISOString() };
  sessions.set(id, session);
  // In a real system this would redirect to a payment page; here we return a mock URL
  return { id: session.id, paymentUrl: `https://payments.local/pay/${id}`, status: session.status };
}

export async function verifyPaymentSession(id: string) {
  const s = sessions.get(id);
  if (!s) return null;
  return s;
}

// For testing: allow marking a session as paid
export function markPaid(id: string) {
  const s = sessions.get(id);
  if (!s) return null;
  s.status = 'paid';
  sessions.set(id, s);
  return s;
}
