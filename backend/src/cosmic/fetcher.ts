import { prisma } from '../prismaClient';

// Cosmic Values fetcher with DB cache and scraper fallback (scraper stub)

export async function getCosmicValue(itemKey: string) {
  if (!itemKey) return null;
  // check cache
  const cached = await prisma.cosmicValuesCache.findUnique({ where: { itemKey } });
  const oneDay = 1000 * 60 * 60 * 24;
  if (cached && (Date.now() - cached.lastCheckedAt.getTime() < oneDay) && cached.value !== null) {
    return { value: cached.value, rarity: cached.rarity };
  }

  // attempt to fetch from external source (stubbed)
  try {
    // TODO: replace with actual CV API call or scraper implementation
    // For now, scraper returns null meaning not found
    const scraped = await scraperLookup(itemKey);
    const now = new Date();
    if (scraped && scraped.value != null) {
      await prisma.cosmicValuesCache.upsert({ where: { itemKey }, update: { value: scraped.value, rarity: scraped.rarity, lastCheckedAt: now }, create: { itemKey, value: scraped.value, rarity: scraped.rarity, lastCheckedAt: now } });
      return { value: scraped.value, rarity: scraped.rarity };
    } else {
      // update lastCheckedAt to avoid hammering
      await prisma.cosmicValuesCache.upsert({ where: { itemKey }, update: { lastCheckedAt: now }, create: { itemKey, value: null, rarity: null, lastCheckedAt: now } });
      return null;
    }
  } catch (err) {
    console.warn('CV fetch error', err);
    return null;
  }
}

async function scraperLookup(itemKey: string): Promise<{ value: number | null; rarity: string | null } | null> {
  // SCRAPER STUB: implement HTML scraping or API lookup here.
  // This stub returns null to indicate not found. Replace with a real implementation later.
  return null;
}
