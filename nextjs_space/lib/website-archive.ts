// Helpers for archiving and restoring a user's whole website. Used by the
// member "Delete this website" flow and the admin restore console. A delete
// never destroys data: the full settings row + service pages are snapshotted
// into ArchivedWebsite first, then the live settings are reset to a fresh state.

import type { Prisma } from '@prisma/client';

// Columns we never copy into / out of a snapshot (identity + timestamps).
const NON_RESTORABLE = new Set(['id', 'userId', 'createdAt', 'updatedAt']);

// A fresh, empty website draft — what the row looks like right after a delete.
// published=false + heroTitle=null makes the builder show the guided wizard.
export function blankWebsiteReset(): Record<string, any> {
  return {
    published: false,
    publishedContent: null,
    publishedAt: null,
    publishedSiteDocument: null,
    siteDocument: null,
    siteArchitecture: null,
    siteVersion: 1,
    siteQuality: null,
    enabledSections: [],
    heroTitle: null,
    heroSubtitle: null,
    aboutContent: null,
    servicesContent: null,
    servicesList: null,
    whatToExpect: null,
    heroImageUrl: null,
    providerPhotoUrl: null,
    ctaLabel: null,
    processSteps: null,
    faqItems: null,
    testimonials: null,
    sectionVariants: null,
    videoBlocks: null,
    sectionStyles: null,
    imageMeta: null,
    fontPairing: null,
    designStyle: null,
    brandStyle: null,
    seoTitle: null,
    seoDescription: null,
    copySource: null,
    stickyBooking: false,
    bookingType: null,
    bookingEmbedUrl: null,
    bookingUrl: null,
    assistantMemory: null,
    editHistory: null,
    healthCheck: null,
    customDomain: null,
    customDomainStatus: null,
    customDomainRequestedAt: null,
    customDomainToken: null,
    customDomainCheckedAt: null,
    customDomainVerifiedAt: null,
    customDomainCheck: null,
  };
}

// Build the JSON snapshot stored on ArchivedWebsite.settings from a full
// WebsiteSettings row (scalar + JSON columns only; no relations).
export function snapshotSettings(row: Record<string, any>): Record<string, any> {
  const out: Record<string, any> = {};
  for (const [key, value] of Object.entries(row)) {
    if (NON_RESTORABLE.has(key)) continue;
    if (value && typeof value === 'object' && !Array.isArray(value) && 'constructor' in value && value.constructor?.name === 'Date') {
      out[key] = (value as Date).toISOString();
      continue;
    }
    out[key] = value;
  }
  return out;
}

// Turn a stored snapshot back into a WebsiteSettings update payload. `slug` is
// kept out so the existing unique slug on the live row is preserved on restore.
export function restorePayload(snapshot: Record<string, any>): Record<string, any> {
  const out: Record<string, any> = {};
  for (const [key, value] of Object.entries(snapshot || {})) {
    if (NON_RESTORABLE.has(key) || key === 'slug') continue;
    out[key] = value === null ? null : value;
  }
  return out;
}

export const asJson = (value: unknown) => JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
