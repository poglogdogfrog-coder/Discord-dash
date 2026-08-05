import express from 'express';
import { authMiddleware } from '../auth/discord';
import { prisma } from '../prismaClient';

export const automodRouter = express.Router();

// CRUD for automod rules (per-guild)
// Rule model (simple): id, guildId, ruleType, pattern, action, enabled

automodRouter.get('/rules/:guildId', authMiddleware, async (req: any, res) => {
  const { guildId } = req.params;
  const rules = await prisma.automodRule.findMany({ where: { guildId } });
  return res.json(rules);
});

automodRouter.post('/rules/:guildId', authMiddleware, async (req: any, res) => {
  const { guildId } = req.params;
  const { ruleType, pattern, action, enabled = true } = req.body;
  const r = await prisma.automodRule.create({ data: { guildId, ruleType, pattern, action, enabled } });
  return res.json(r);
});

automodRouter.put('/rules/:id', authMiddleware, async (req: any, res) => {
  const { id } = req.params;
  const data = req.body;
  const r = await prisma.automodRule.update({ where: { id: Number(id) }, data });
  return res.json(r);
});

automodRouter.delete('/rules/:id', authMiddleware, async (req: any, res) => {
  const { id } = req.params;
  await prisma.automodRule.delete({ where: { id: Number(id) } });
  return res.json({ ok: true });
});
