import express from 'express';
import dotenv from 'dotenv';
import bodyParser from 'body-parser';
import { depositRouter } from './webhooks/deposit';
import { shopRouter } from './shop/routes';
import { paymentsRouter } from './payments/router';
import { authRouter } from './auth/discord';
import { automodRouter } from './automod/routes';
import { depositSubmitRouter } from './deposits/submit';
import { adminRouter } from './admin/dlq';
import { adminOverridesRouter } from './admin/overrides';
import { startMonthlyBonusJob } from './jobs/monthlyBonus';

dotenv.config();

const app = express();
app.use(bodyParser.json({ limit: '5mb' }));

app.get('/health', (_req, res) => res.json({ ok: true }));
app.use('/webhooks', depositRouter);
app.use('/shop', shopRouter);
app.use('/payments', paymentsRouter);
app.use('/auth', authRouter);
app.use('/automod', automodRouter);
app.use('/deposits', depositSubmitRouter);
app.use('/admin', adminRouter);
app.use('/admin', adminOverridesRouter);

// Start scheduled jobs (monthly bonuses, etc.)
startMonthlyBonusJob();

const port = process.env.PORT || 4000;
app.listen(port, () => {
  console.log(`Backend listening on ${port}`);
});
