// backend/src/subscriptions/tiers.ts
// Defines subscription tiers and helper functions

export type SubscriptionTier = {
  level: number;
  name: string;
  pricePence: number; // price in pence for subscribing (one-off or monthly)
  pointsPerPound: number; // points awarded per £ spent
  monthlyBonusPoints: number; // monthly bonus points awarded
};

export const TIERS: SubscriptionTier[] = [
  { level: 0, name: 'Free', pricePence: 0, pointsPerPound: 10, monthlyBonusPoints: 0 },
  { level: 1, name: 'Level 1', pricePence: 500, pointsPerPound: 15, monthlyBonusPoints: 50 },
  { level: 2, name: 'Level 2', pricePence: 1000, pointsPerPound: 20, monthlyBonusPoints: 100 },
  { level: 3, name: 'Level 3', pricePence: 1500, pointsPerPound: 25, monthlyBonusPoints: 150 },
  { level: 4, name: 'Level 4', pricePence: 2000, pointsPerPound: 30, monthlyBonusPoints: 200 },
  { level: 5, name: 'Level 5', pricePence: 2500, pointsPerPound: 30, monthlyBonusPoints: 250 }
];

export function getTierByLevel(level: number) {
  return TIERS.find(t => t.level === level) || TIERS[0];
}

export function getTierBySku(sku: string) {
  // Expected subscription SKUs: sub-1, sub-2, etc.
  if (!sku) return TIERS[0];
  const m = sku.match(/^sub-(\d+)$/);
  if (!m) return TIERS[0];
  const lvl = Number(m[1]);
  return getTierByLevel(lvl);
}
