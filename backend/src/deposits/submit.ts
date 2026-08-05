import express from 'express';
import { prisma } from '../prismaClient';
import { depositQueue } from '../queues';
import { authMiddleware } from '../auth/discord';

export const depositSubmitRouter = express.Router();

// POST /deposits/submit
// body: { robloxUserId, robloxUsername, items: [{ type, key, amount }], proofUrl }
depositSubmitRouter.post('/submit', authMiddleware, async (req: any, res) => {
  try {
    const { robloxUserId, robloxUsername, items, proofUrl } = req.body;
    if (!robloxUserId || !items) return res.status(400).json({ error: 'robloxUserId and items required' });

    // Create or link roblox account for user
    let rb = await prisma.userRobloxAccount.findFirst({ where: { userId: req.user.id, robloxUserId } });
    if (!rb) {
      rb = await prisma.userRobloxAccount.create({ data: { userId: req.user.id, robloxUserId, robloxUsername, verifiedAt: null } });
    }

    const externalId = `claim_${Date.now()}_${Math.random().toString(36).slice(2,8)}`;
    const ev = await prisma.depositEvent.create({ data: { externalId, source: 'user_claim', payload: { proofUrl, items, robloxUserId, robloxUsername }, status: 'pending', receivedAt: new Date(), userId: req.user.id } });

    // create deposit items
    for (const it of items) {
      await prisma.depositItem.create({ data: { depositEventId: ev.id, itemType: it.type, itemKey: it.key || null, amount: it.amount ?? null, meta: it } });
    }

    await depositQueue.add('process-deposit', { depositEventId: ev.id }, { attempts: 5 });

    return res.json({ ok: true, id: ev.id });
  } catch (err) {
    console.error('deposit submit error', err);
    return res.status(500).json({ error: 'internal' });
  }
});
