/**
 * Integration Provider Interfaces
 * 
 * Each external service is abstracted behind a provider interface.
 * This allows us to swap providers (e.g., Thanks.io → Lob) without
 * changing feature code. Start with Path B (manual) implementations,
 * then plug in Path A (automated) providers progressively.
 */

// ===== MAIL PROVIDER =====

export interface LetterParams {
  recipientName: string;
  recipientAddress: string;
  senderName: string;
  senderAddress?: string;
  content: string;
  type: 'letter' | 'postcard' | 'notecard';
  handwrittenStyle?: boolean;
  templateId?: string;
}

export interface MailResult {
  success: boolean;
  externalId: string;
  status: string;
  estimatedDelivery?: Date;
  cost: number;
  trackingUrl?: string;
}

export interface MailStatus {
  externalId: string;
  status: 'submitted' | 'processing' | 'mailed' | 'in_transit' | 'delivered' | 'returned';
  updatedAt: Date;
  trackingNumber?: string;
}

export interface MailProvider {
  name: string;
  sendLetter(params: LetterParams): Promise<MailResult>;
  getStatus(externalId: string): Promise<MailStatus>;
  estimateCost(type: LetterParams['type']): number;
  validateAddress?(address: string): Promise<{ valid: boolean; corrected?: string }>;
}

// ===== SCRAPING PROVIDER =====

export interface ScrapeParams {
  zipCode: string;
  radius: number;
  providerType?: string;
  source: 'psychology_today' | 'google_places' | 'healthgrades';
}

export interface CompetitorData {
  name: string;
  credentials?: string;
  practiceName?: string;
  specialties: string[];
  insurances: string[];
  bio?: string;
  sessionFee?: string;
  zipCode?: string;
  city?: string;
  state?: string;
  rating?: number;
  reviewCount?: number;
  profileUrl?: string;
  externalId?: string;
}

export interface ScrapeResult {
  success: boolean;
  runId: string;
  status: 'running' | 'completed' | 'failed';
  data?: CompetitorData[];
  itemCount?: number;
}

export interface ScrapingProvider {
  name: string;
  startScrape(params: ScrapeParams): Promise<{ runId: string }>;
  getStatus(runId: string): Promise<ScrapeResult>;
  getResults(runId: string): Promise<CompetitorData[]>;
}

// ===== CALENDAR PROVIDER =====

export interface CalendarConnection {
  accessToken: string;
  refreshToken?: string;
  externalUserId: string;
  platform: string;
}

export interface Booking {
  externalId: string;
  patientName?: string;
  appointmentType?: string;
  startTime: Date;
  endTime: Date;
  status: 'scheduled' | 'completed' | 'cancelled' | 'no_show';
  utmSource?: string;
  utmCampaign?: string;
}

export interface CalendarProvider {
  name: string;
  getAuthUrl(redirectUri: string): string;
  connect(authCode: string, redirectUri: string): Promise<CalendarConnection>;
  getBookings(accessToken: string, since: Date): Promise<Booking[]>;
  registerWebhook(accessToken: string, webhookUrl: string): Promise<string>;
  refreshAccessToken?(refreshToken: string): Promise<{ accessToken: string; refreshToken?: string }>;
}

// ===== SMS PROVIDER =====

export interface SmsParams {
  to: string;
  message: string;
  mediaUrl?: string;
}

export interface SmsResult {
  success: boolean;
  externalId: string;
  status: string;
}

export interface SmsProvider {
  name: string;
  sendSms(params: SmsParams): Promise<SmsResult>;
  getStatus(externalId: string): Promise<{ status: string }>;
}

// ===== REVIEW PLATFORM =====

export interface ReviewLink {
  url: string;
  platform: 'google' | 'healthgrades' | 'zocdoc';
}

export interface ReviewProvider {
  name: string;
  generateReviewLink(placeId: string): ReviewLink;
  generateRequestMessage(params: {
    recipientFirstName: string;
    practiceName: string;
    reviewLink: string;
    channel: 'sms' | 'email';
  }): string;
}
