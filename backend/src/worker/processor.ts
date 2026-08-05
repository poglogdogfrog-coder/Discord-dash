import { Worker, Job } from 'bullmq';
import IORedis from 'ioredis';
import { prisma } from '../prismaClient';
import { getCosmicValue } from '../cosmic/fetcher';

const connection = new IORedis(process.env.REDIS_URL ?? 'redis://localhost:6379');

const worker = new Worker('deposits', async (job: Job) => {
  if (job.name !== 'process-deposit') return;
  const { depositEventId } = job.data as { depositEventId: number };
  console.log('Worker processing deposit', depositEventId);

  const ev = await prisma.depositEvent.findUnique({ where: { id: depositEventId }, include: { items: true, user: true } });
  if (!ev) throw new Error('deposit event not found');
  if (ev.status !== 'pending') {
    console.log('event not pending, skipping', ev.id);
    return;
  }

  // If there is no linked user, move to DLQ
  if (!ev.userId) {
    await prisma.dlqEntry.create({ data: { source: 'deposit', payload: ev.payload, reason: 'no_linked_user', status: 'failed' } });
    await prisma.depositEvent.update({ where: { id: ev.id }, data: { status: 'requires_review' } });
    return;
  }

  // ensure wallet exists
  let wallet = await prisma.wallet.findFirst({ where: { userId: ev.userId } });
  if (!wallet) {
    wallet = await prisma.wallet.create({ data: { userId: ev.userId, balance: 0 } });
  }

  const TAX_RATE = 0.10; // 10% casino tax

  for (const it of ev.items) {
    try {
      if (it.itemType === 'gems') {
        const incoming = Number(it.amount || 0);
        const taxed = Math.floor(incoming * (1 - TAX_RATE));
        await prisma.walletTransaction.create({ data: { walletId: wallet.id, amount: taxed, kind: 'deposit', reference: `ext:${ev.externalId}` } });
        await prisma.wallet.update({ where: { id: wallet.id }, data: { balance: { increment: taxed } } });
        await prisma.depositItem.update({ where: { id: it.id }, data: { creditAmount: taxed, processedAt: new Date() } });
      } else if (it.itemType === 'pet') {
        const petKey = it.itemKey || it.meta?.name;
        const cv = await getCosmicValue(petKey);
        if (!cv || cv.value === null) {
          await prisma.depositItem.update({ where: { id: it.id }, data: { reasonNotCredited: 'not_in_cv_or_exclusive', processedAt: new Date() } });
          continue;
        }
        // If rarity indicates exclusive, do not credit
        if (cv.rarity && cv.rarity.toLowerCase().includes('exclusive')) {
          await prisma.depositItem.update({ where: { id: it.id }, data: { reasonNotCredited: 'exclusive_rarity', processedAt: new Date() } });
          continue;
        }
        const taxed = Math.floor((cv.value || 0) * (1 - TAX_RATE));
        await prisma.walletTransaction.create({ data: { walletId: wallet.id, amount: taxed, kind: 'deposit', reference: `ext:${ev.externalId}:pet:${it.id}` } });
        await prisma.wallet.update({ where: { id: wallet.id }, data: { balance: { increment: taxed } } });
        await prisma.depositItem.update({ where: { id: it.id }, data: { creditAmount: taxed, processedAt: new Date() } });
      } else {
        await prisma.depositItem.update({ where: { id: it.id }, data: { reasonNotCredited: 'unknown_item_type', processedAt: new Date() } });
      }
    } catch (err) {
      console.error('error processing item', it.id, err);
      // create DLQ entry for problematic item
      await prisma.dlqEntry.create({ data: { source: 'deposit_item', payload: it.meta || it, reason: String(err?.message || 'processing_error'), status: 'failed' } });
      await prisma.depositItem.update({ where: { id: it.id }, data: { reasonNotCredited: 'processing_error', processedAt: new Date() } });
    }
  }

  await prisma.depositEvent.update({ where: { id: ev.id }, data: { status: 'processed', processedAt: new Date() } });

}, { connection });

worker.on('failed', (job, err) => {
  console.error('job failed', job?.id, err?.message);
});

console.log('Deposit worker started');
