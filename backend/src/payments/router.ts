import express from 'express';
import { prisma } from '../prismaClient';
import { verifyPaymentSession, markPaid } from './adapter';
import { getTierBySku } from '../subscriptions/tiers';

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
  const order = await prisma.order.findUnique({ where: { paymentSessionId: sessionId }, include: { item: true } });
  if (!order) return res.status(404).json({ error: 'order not found' });

  await prisma.order.update({ where: { id: order.id }, data: { status: 'paid' } });

  // Decrement stock if applicable
  const item = order.item;
  if (item) {
    if (item.stock !== null && item.stock !== undefined) {
      await prisma.item.update({ where: { id: item.id }, data: { stock: { decrement: order.quantity } } });
    }
  }

  // Ensure buyer wallet exists
  const buyer = await prisma.user.findUnique({ where: { id: order.buyerId } });
  if (buyer) {
    let wallet = await prisma.wallet.findFirst({ where: { userId: buyer.id } });
    if (!wallet) wallet = await prisma.wallet.create({ data: { userId: buyer.id, balance: 0 } });

    // Award points based on subscription tier or default
    // Determine active subscription
    const now = new Date();
    const activeSub = await prisma.subscription.findFirst({ where: { userId: buyer.id, status: 'active', startsAt: { lte: now }, OR: [{ endsAt: null }, { endsAt: { gte: now } }] } });
    let pointsPerPound = 10; // default base rate
    if (activeSub) {
      // Try to parse tier from subscription.tier (expecting 'level-1' or '1')
      const m = `${activeSub.tier}`.match(/\d+/);
      if (m) {
        const lvl = Number(m[0]);
        const tier = getTierBySku(`sub-${lvl}`);
        pointsPerPound = tier.pointsPerPound ?? pointsPerPound;
      }
    }

    // Points for spending real money in this order
    const pounds = (order.totalPricePence || 0) / 100.0;
    const awardedFromSpend = Math.floor(pounds * pointsPerPound);
    if (awardedFromSpend > 0) {
      await prisma.walletTransaction.create({ data: { walletId: wallet.id, amount: awardedFromSpend, kind: 'spend_reward', reference: `order:${order.id}` } });
      await prisma.wallet.update({ where: { id: wallet.id }, data: { balance: { increment: awardedFromSpend } } });
    }

    // If item SKU grants gems directly (e.g., 'gems-100'), grant them too
    if (item?.sku?.startsWith('gems-')) {
      const parts = item.sku.split('-');
      const gems = Number(parts[1]) || 0;
      if (gems > 0) {
        await prisma.walletTransaction.create({ data: { walletId: wallet.id, amount: gems, kind: 'purchase', reference: `order:${order.id}:gems` } });
        await prisma.wallet.update({ where: { id: wallet.id }, data: { balance: { increment: gems } } });
      }
    }

    // If item SKU is subscription (sub-1, sub-2...), activate subscription for 30 days
    if (item?.sku?.startsWith('sub-')) {
      const m = item.sku.match(/^sub-(\d+)$/);
      if (m) {
        const lvl = Number(m[1]);
        const now = new Date();
        const endsAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000); // 30 days
        await prisma.subscription.create({ data: { userId: buyer.id, tier: `level-${lvl}`, status: 'active', startsAt: now, endsAt } });
      }
    }
  }

  return res.json({ ok: true });
});
