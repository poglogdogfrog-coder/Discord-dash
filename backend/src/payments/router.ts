import express from 'express';
import { prisma } from '../prismaClient';
import { verifyPaymentSession, markPaid } from './adapter';

export const paymentsRouter = express.Router();

// Webhook stub to simulate payment provider notifying us. POST { sessionId }
paymentsRouter.post('/webhook', async (req, res) => {
  const { sessionId } = req.body;
  if (!sessionId) return res.status(400).json({ error: 'sessionId required' });

  const s = await verifyPaymentSession(sessionId);
  if (!s) return res.status(404).json({ error: 'session not found' });

  // For testing we allow markPaid to be called here
  markPaid(sessionId);

  // Find order and mark paid
  const order = await prisma.order.findUnique({ where: { paymentSessionId: sessionId } });
  if (!order) return res.status(404).json({ error: 'order not found' });

  await prisma.order.update({ where: { id: order.id }, data: { status: 'paid' } });

  // Deliver item: for now, create wallet transaction refund/give or mark stock
  const item = await prisma.item.findUnique({ where: { id: order.itemId } });
  if (item) {
    // Decrement stock if applicable
    if (item.stock !== null && item.stock !== undefined) {
      await prisma.item.update({ where: { id: item.id }, data: { stock: { decrement: order.quantity } } });
    }
  }

  // Create a wallet transaction or fulfill logic — for example, add gems if item grants gems
  // This is left as an integration hook; we'll add sample handling for an item with sku 'gems-100'
  if (item?.sku?.startsWith('gems-')) {
    // parse amount after 'gems-'
    const parts = item.sku.split('-');
    const gems = Number(parts[1]) || 0;
    // credit buyer's wallet
    // ensure wallet exists
    const buyer = await prisma.user.findUnique({ where: { id: order.buyerId } });
    if (buyer) {
      let wallet = await prisma.wallet.findFirst({ where: { userId: buyer.id } });
      if (!wallet) wallet = await prisma.wallet.create({ data: { userId: buyer.id, balance: 0 } });
      const credit = gems; // no tax for shop-buy default (or apply if desired)
      await prisma.walletTransaction.create({ data: { walletId: wallet.id, amount: credit, kind: 'purchase', reference: `order:${order.id}` } });
      await prisma.wallet.update({ where: { id: wallet.id }, data: { balance: { increment: credit } } });
    }
  }

  return res.json({ ok: true });
});
