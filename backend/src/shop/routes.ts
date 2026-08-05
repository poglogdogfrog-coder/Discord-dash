import express from 'express';
import { prisma } from '../prismaClient';
import { authMiddleware } from '../auth/discord';

export const shopRouter = express.Router();

// GET /shop/items
shopRouter.get('/items', async (req, res) => {
  const items = await prisma.item.findMany({ orderBy: { createdAt: 'desc' } });
  return res.json(items.map(i => ({ id: i.id, sku: i.sku, name: i.name, description: i.description, pricePence: i.pricePence, stock: i.stock })));
});

// POST /shop/purchase { itemId, quantity }
shopRouter.post('/purchase', authMiddleware, async (req: any, res) => {
  const { itemId, quantity = 1 } = req.body;
  const userId = req.user.id;
  if (!itemId) return res.status(400).json({ error: 'itemId required' });

  const item = await prisma.item.findUnique({ where: { id: Number(itemId) } });
  if (!item) return res.status(404).json({ error: 'item not found' });

  if (item.stock !== null && item.stock !== undefined && item.stock < quantity) {
    return res.status(400).json({ error: 'not enough stock' });
  }

  const total = item.pricePence * quantity; // in pence
  const order = await prisma.order.create({ data: { buyerId: userId, itemId: item.id, quantity, totalPricePence: total, status: 'pending' } });

  // Create custom payment session
  const { createPaymentSession } = require('../payments/adapter');
  const session = await createPaymentSession({ orderId: order.id, amountPence: total, currency: 'GBP' });

  await prisma.order.update({ where: { id: order.id }, data: { paymentSessionId: session.id } });

  return res.json({ ok: true, orderId: order.id, payment: session });
});
