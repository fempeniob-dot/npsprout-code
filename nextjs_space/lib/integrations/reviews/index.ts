/**
 * Review Platform Utilities
 * 
 * Generates Google review links and HIPAA-compliant review request messages.
 */

import { ReviewProvider, ReviewLink } from '../types';

class GoogleReviewProvider implements ReviewProvider {
  name = 'google';

  generateReviewLink(placeId: string): ReviewLink {
    return {
      url: `https://search.google.com/local/writereview?placeid=${encodeURIComponent(placeId)}`,
      platform: 'google',
    };
  }

  generateRequestMessage(params: {
    recipientFirstName: string;
    practiceName: string;
    reviewLink: string;
    channel: 'sms' | 'email';
  }): string {
    if (params.channel === 'sms') {
      return `Hi ${params.recipientFirstName}, thank you for trusting ${params.practiceName}. ` +
        `If you had a positive experience, a Google review helps others find quality care: ${params.reviewLink}`;
    }

    return [
      `Hi ${params.recipientFirstName},`,
      '',
      `Thank you for trusting ${params.practiceName}. Your feedback helps others find quality care in our community.`,
      '',
      `If you had a positive experience, we'd appreciate a brief Google review:`,
      params.reviewLink,
      '',
      `Thank you for taking the time — it truly makes a difference.`,
      '',
      `Warm regards,`,
      params.practiceName,
    ].join('\n');
  }
}

export function getReviewProvider(platform: string = 'google'): ReviewProvider {
  // Currently only Google is supported
  return new GoogleReviewProvider();
}

export { GoogleReviewProvider };
