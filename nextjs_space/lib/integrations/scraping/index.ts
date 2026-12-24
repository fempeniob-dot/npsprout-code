/**
 * Scraping Provider Registry
 * 
 * Apify is our primary scraping provider for legal liability reasons.
 * We never run our own scrapers — Apify operates as a data broker.
 */

import { ScrapingProvider, ScrapeParams, ScrapeResult, CompetitorData } from '../types';

// Placeholder provider — returns empty results until Apify is configured
class PlaceholderScrapingProvider implements ScrapingProvider {
  name = 'placeholder';

  async startScrape(params: ScrapeParams): Promise<{ runId: string }> {
    console.log('[Scraping] Placeholder provider — Apify not yet configured');
    return { runId: `placeholder_${Date.now()}` };
  }

  async getStatus(runId: string): Promise<ScrapeResult> {
    return {
      success: true,
      runId,
      status: 'completed',
      data: [],
      itemCount: 0,
    };
  }

  async getResults(runId: string): Promise<CompetitorData[]> {
    return [];
  }
}

const providers: Record<string, ScrapingProvider> = {
  placeholder: new PlaceholderScrapingProvider(),
  // apify: new ApifyProvider(),  // Phase 3
};

export function getScrapingProvider(name?: string): ScrapingProvider {
  const providerName = name || process.env.SCRAPING_PROVIDER || 'placeholder';
  return providers[providerName] || providers.placeholder;
}
