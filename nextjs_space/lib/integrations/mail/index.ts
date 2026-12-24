/**
 * Mail Provider Registry
 * 
 * Currently implements a "manual" provider (generates content, user prints/mails).
 * Thanks.io and Lob providers will be added in Phase 3.
 */

import { MailProvider, LetterParams, MailResult, MailStatus } from '../types';

// Manual provider — generates letter content for user to print/mail themselves
class ManualMailProvider implements MailProvider {
  name = 'manual';

  async sendLetter(params: LetterParams): Promise<MailResult> {
    // In manual mode, we just mark it as "ready to print"
    return {
      success: true,
      externalId: `manual_${Date.now()}`,
      status: 'ready_to_print',
      cost: 0,
    };
  }

  async getStatus(externalId: string): Promise<MailStatus> {
    return {
      externalId,
      status: 'submitted',
      updatedAt: new Date(),
    };
  }

  estimateCost(type: LetterParams['type']): number {
    // Manual = user pays for postage themselves
    return 0;
  }
}

// Provider registry — swap by changing the active provider
const providers: Record<string, MailProvider> = {
  manual: new ManualMailProvider(),
  // thanksio: new ThanksIoProvider(),  // Phase 3
  // lob: new LobProvider(),            // Phase 3
};

export function getMailProvider(name?: string): MailProvider {
  const providerName = name || process.env.MAIL_PROVIDER || 'manual';
  const provider = providers[providerName];
  if (!provider) {
    throw new Error(`Mail provider "${providerName}" not found. Available: ${Object.keys(providers).join(', ')}`);
  }
  return provider;
}

export { ManualMailProvider };
