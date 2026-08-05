import express from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../prismaClient';

export const authRouter = express.Router();

// Dev-purpose simple login: POST /auth/login { discordId, email }
// Returns JWT to use in Authorization: Bearer <token>

authRouter.post('/login', async (req, res) => {
  const { discordId, email } = req.body;
  if (!discordId) return res.status(400).json({ error: 'discordId required' });

  let user = await prisma.user.findUnique({ where: { discordId } });
  if (!user) {
    user = await prisma.user.create({ data: { discordId, email } });
  }

  const token = jwt.sign({ sub: user.id, discordId: user.discordId }, process.env.JWT_SECRET || 'change_me', { expiresIn: '30d' });
  return res.json({ token });
});

// Simple middleware to fetch user
export function authMiddleware(req: any, res: any, next: any) {
  const auth = req.get('authorization') || '';
  const m = auth.match(/Bearer (.+)/);
  if (!m) return res.status(401).json({ error: 'missing auth' });
  try {
    const payload: any = jwt.verify(m[1], process.env.JWT_SECRET || 'change_me');
    req.user = { id: payload.sub, discordId: payload.discordId };
    return next();
  } catch (err) {
    return res.status(401).json({ error: 'invalid token' });
  }
}
