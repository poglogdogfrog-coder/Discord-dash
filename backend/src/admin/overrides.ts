import express from 'express';
import { prisma } from '../prismaClient';
import { authMiddleware } from '../auth/discord';

export const adminOverridesRouter = express.Router();

// POST /admin/cosmic/override { itemKey, value, rarity }
adminOverridesRouter.post('/cosmic/override', authMiddleware, async (req: any, res) => {
  const { itemKey, value, rarity } = req.body;
  if (!itemKey) return res.status(400).json({ error: 'itemKey required' });
  const now = new Date();
  const up = await prisma.cosmicValuesCache.upsert({ where: { itemKey }, update: { value: value ?? null, rarity: rarity ?? null, lastCheckedAt: now }, create: { itemKey, value: value ?? null, rarity: rarity ?? null, lastCheckedAt: now } });
  return res.json(up);
});

// POST /admin/deposits/:depositId/approve_item { itemId }
adminOverridesRouter.post('/deposits/:depositId/approve_item', authMiddleware, async (req: any, res) => {
  const { depositId } = req.params;
  const { itemId, creditAmount } = req.body;
  if (!itemId) return res.status(400).json({ error: 'itemId required' });

  const item = await prisma.depositItem.findUnique({ where: { id: Number(itemId) } });
  if (!item) return res.status(404).json({ error: 'item not found' });

  const ev = await prisma.depositEvent.findUnique({ where: { id: Number(depositId) } });
  if (!ev) return res.status(404).json({ error: 'deposit event not found' });
  if (!ev.userId) return res.status(400).json({ error: 'no linked user' });

  // Ensure wallet
  let wallet = await prisma.wallet.findFirst({ where: { userId: ev.userId } });
  if (!wallet) wallet = await prisma.wallet.create({ data: { userId: ev.userId, balance: 0 } });

  const credit = Number(creditAmount || 0);
  if (credit <= 0) return res.status(400).json({ error: 'creditAmount must be > 0' });

  await prisma.walletTransaction.create({ data: { walletId: wallet.id, amount: credit, kind: 'manual_credit', reference: `admin:${req.user.id}:deposit:${ev.id}:item:${item.id}` } });
  await prisma.wallet.update({ where: { id: wallet.id }, data: { balance: { increment: credit } } });
  await prisma.depositItem.update({ where: { id: item.id }, data: { creditAmount: credit, processedAt: new Date(), reasonNotCredited: null } });

  return res.json({ ok: true });
});
