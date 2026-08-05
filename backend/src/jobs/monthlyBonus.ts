import { prisma } from '../prismaClient';
import cron from 'node-cron';

export function startMonthlyBonusJob() {
  // Run at 00:05 on the 1st of every month
  cron.schedule('5 0 1 * *', async () => {
    console.log('Running monthly bonus job');
    const now = new Date();
    const activeSubs = await prisma.subscription.findMany({ where: { status: 'active', startsAt: { lte: now }, OR: [{ endsAt: null }, { endsAt: { gte: now } }] }, include: { user: true } });
    for (const s of activeSubs) {
      // Determine tier and monthly bonus
      let monthlyBonus = 0;
      const m = (s.tier || '').match(/(\d+)/);
      if (m) {
        const lvl = Number(m[0]);
        // map levels to bonus points (same mapping as tiers module)
        const mapping: Record<number, number> = { 0:0, 1:50, 2:100, 3:150, 4:200, 5:250 };
        monthlyBonus = mapping[lvl] ?? 0;
      }
      if (monthlyBonus > 0) {
        // ensure wallet
        let wallet = await prisma.wallet.findFirst({ where: { userId: s.userId } });
        if (!wallet) wallet = await prisma.wallet.create({ data: { userId: s.userId, balance: 0 } });
        await prisma.walletTransaction.create({ data: { walletId: wallet.id, amount: monthlyBonus, kind: 'monthly_bonus', reference: `subscription:${s.id}` } });
        await prisma.wallet.update({ where: { id: wallet.id }, data: { balance: { increment: monthlyBonus } } });
      }
    }
    console.log('Monthly bonus job completed');
  }, { scheduled: true });
}
