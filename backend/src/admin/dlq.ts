import express from 'express';
import { prisma } from '../prismaClient';
import { authMiddleware } from '../auth/discord';

export const adminRouter = express.Router();

// Simple DLQ listing and manual requeue
adminRouter.get('/dlq', authMiddleware, async (req: any, res) => {
  const entries = await prisma.dlqEntry.findMany({ orderBy: { createdAt: 'desc' }, take: 100 });
  return res.json(entries);
});

adminRouter.post('/dlq/:id/reprocess', authMiddleware, async (req: any, res) => {
  const { id } = req.params;
  const entry = await prisma.dlqEntry.findUnique({ where: { id: Number(id) } });
  if (!entry) return res.status(404).json({ error: 'not found' });
  // For now, mark as requeued. Worker process should implement requeue handling.
  await prisma.dlqEntry.update({ where: { id: Number(id) }, data: { status: 'requeued' } });
  return res.json({ ok: true });
});
