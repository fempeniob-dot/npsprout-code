/**
 * Content Generation Pipeline
 * 
 * Platform-specific content generators that know their platform's constraints
 * (character limits, formatting rules, prohibited content).
 * 
 * Pipeline: user context → platform constraints → LLM prompt → validation → output
 */

export interface PlatformConstraints {
  name: string;
  maxChars?: number;
  fields?: { name: string; maxChars: number; description: string }[];
  formatting?: string[];
  prohibited?: string[];
  tips?: string[];
}

export interface ContentRequest {
  platform: string;
  contentType: string;
  userContext: {
    practiceName?: string;
    providerName?: string;
    credentials?: string;
    specialties?: string[];
    populations?: string[];
    approach?: string;
    zipCode?: string;
    bookingLink?: string;
  };
  additionalInstructions?: string;
  tone?: string;
  competitorContext?: string;
}

export interface ContentResult {
  content: string;
  fields?: Record<string, string>;
  charCount: number;
  withinLimits: boolean;
  suggestions?: string[];
}

// Platform constraint definitions
export const PLATFORM_CONSTRAINTS: Record<string, PlatformConstraints> = {
  psychology_today: {
    name: 'Psychology Today',
    fields: [
      { name: 'personal_statement', maxChars: 640, description: 'Your main narrative — who you help and how' },
      { name: 'qualifications', maxChars: 360, description: 'Training, credentials, and experience' },
      { name: 'specialties_detail', maxChars: 360, description: 'Detailed specialty descriptions' },
    ],
    tips: [
      'Lead with empathy — speak to the reader\'s pain, not your resume',
      'Use "you" language: "If you\'re struggling with..." not "I treat patients who..."',
      'Mention your specific modalities (EMDR, CBT, DBT) — it helps searchability',
      'Refresh your profile monthly for algorithm boost',
    ],
    prohibited: [
      'Guarantees of outcomes ("I will cure your anxiety")',
      'Specific patient stories without consent',
      'Insurance-specific pricing promises',
    ],
  },
  linkedin: {
    name: 'LinkedIn',
    fields: [
      { name: 'headline', maxChars: 220, description: 'Your professional headline' },
      { name: 'about', maxChars: 2600, description: 'Your About section' },
    ],
    tips: [
      'Headlines that mention specific outcomes perform best',
      'Use line breaks and emojis strategically for readability',
      'Include a call-to-action in your About section',
    ],
  },
  google_business: {
    name: 'Google Business Profile',
    fields: [
      { name: 'description', maxChars: 750, description: 'Business description' },
      { name: 'post', maxChars: 1500, description: 'GBP post content' },
    ],
    tips: [
      'Include your location and specialties for local SEO',
      'Post weekly for best visibility in local search',
      'Use a professional but warm tone',
    ],
  },
  facebook: {
    name: 'Facebook',
    fields: [
      { name: 'page_about', maxChars: 155, description: 'Page About section' },
      { name: 'post', maxChars: 63206, description: 'Post content (keep under 500 for engagement)' },
    ],
    tips: [
      'Questions drive engagement in groups',
      'Keep posts conversational — not clinical',
      'Never directly promote in groups — offer value first',
    ],
  },
  website: {
    name: 'Practice Website',
    fields: [
      { name: 'bio', maxChars: 5000, description: 'Full website bio (300–500 words recommended)' },
      { name: 'tagline', maxChars: 150, description: 'Practice tagline' },
    ],
    tips: [
      'Write in first person for warmth',
      'Include your "why" — what drew you to this work',
      'End with a clear next step (book a consultation)',
    ],
  },
};

/**
 * Build a platform-aware LLM prompt for content generation
 */
export function buildContentPrompt(request: ContentRequest): string {
  const constraints = PLATFORM_CONSTRAINTS[request.platform];
  if (!constraints) {
    return `Generate ${request.contentType} content for ${request.platform}.`;
  }

  const parts: string[] = [
    `You are an expert healthcare marketing copywriter specializing in mental health practice growth.`,
    `Generate ${request.contentType} content for ${constraints.name}.`,
    '',
  ];

  // Add field constraints
  if (constraints.fields) {
    parts.push('FIELD REQUIREMENTS:');
    for (const field of constraints.fields) {
      parts.push(`- ${field.name}: ${field.description} (MAX ${field.maxChars} characters)`);
    }
    parts.push('');
  }

  // Add user context
  const ctx = request.userContext;
  parts.push('PRACTICE CONTEXT:');
  if (ctx.providerName) parts.push(`- Provider: ${ctx.providerName}`);
  if (ctx.credentials) parts.push(`- Credentials: ${ctx.credentials}`);
  if (ctx.practiceName) parts.push(`- Practice: ${ctx.practiceName}`);
  if (ctx.specialties?.length) parts.push(`- Specialties: ${ctx.specialties.join(', ')}`);
  if (ctx.populations?.length) parts.push(`- Populations served: ${ctx.populations.join(', ')}`);
  if (ctx.approach) parts.push(`- Approach: ${ctx.approach}`);
  parts.push('');

  // Add competitive context
  if (request.competitorContext) {
    parts.push('COMPETITIVE LANDSCAPE:');
    parts.push(request.competitorContext);
    parts.push('Write content that DIFFERENTIATES from competitors.');
    parts.push('');
  }

  // Add tone
  if (request.tone) {
    parts.push(`TONE: ${request.tone}`);
    parts.push('');
  }

  // Add platform tips
  if (constraints.tips) {
    parts.push('BEST PRACTICES:');
    for (const tip of constraints.tips) {
      parts.push(`- ${tip}`);
    }
    parts.push('');
  }

  // Add prohibited content
  if (constraints.prohibited) {
    parts.push('NEVER INCLUDE:');
    for (const rule of constraints.prohibited) {
      parts.push(`- ${rule}`);
    }
    parts.push('');
  }

  if (request.additionalInstructions) {
    parts.push(`ADDITIONAL INSTRUCTIONS: ${request.additionalInstructions}`);
  }

  return parts.join('\n');
}

/**
 * Validate generated content against platform constraints
 */
export function validateContent(
  content: string | Record<string, string>,
  platform: string
): { valid: boolean; issues: string[] } {
  const constraints = PLATFORM_CONSTRAINTS[platform];
  if (!constraints) return { valid: true, issues: [] };

  const issues: string[] = [];

  if (typeof content === 'string') {
    if (constraints.maxChars && content.length > constraints.maxChars) {
      issues.push(`Content exceeds ${constraints.maxChars} character limit (${content.length} chars)`);
    }
  } else if (constraints.fields) {
    for (const field of constraints.fields) {
      const fieldContent = content[field.name];
      if (fieldContent && fieldContent.length > field.maxChars) {
        issues.push(`${field.name} exceeds ${field.maxChars} chars (${fieldContent.length} chars)`);
      }
    }
  }

  return { valid: issues.length === 0, issues };
}
