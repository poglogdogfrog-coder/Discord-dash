import express from 'express';
import dotenv from 'dotenv';
import bodyParser from 'body-parser';
import { depositRouter } from './webhooks/deposit';
import { shopRouter } from './shop/routes';
import { paymentsRouter } from './payments/router';
import { authRouter } from './auth/discord';

dotenv.config();

const app = express();
app.use(bodyParser.json({ limit: '2mb' }));

app.get('/health', (_req, res) => res.json({ ok: true }));
app.use('/webhooks', depositRouter);
app.use('/shop', shopRouter);
app.use('/payments', paymentsRouter);
app.use('/auth', authRouter);

const port = process.env.PORT || 4000;
app.listen(port, () => {
  console.log(`Backend listening on ${port}`);
});
