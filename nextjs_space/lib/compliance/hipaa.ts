/**
 * HIPAA Guardrail Middleware
 * 
 * Content scanning utilities to ensure no Protected Health Information (PHI)
 * leaks into outbound communications (review requests, letters, SMS, emails).
 * 
 * This is NON-NEGOTIABLE for a healthcare marketing platform.
 */

// Patterns that could indicate PHI in outbound content
const PHI_PATTERNS = [
  // Direct clinical references
  /\b(diagnosis|diagnos(?:ed|ing)|treatment|therapy session|medication|prescription|dosage)\b/i,
  /\b(psychiatric|mental health|anxiety|depression|bipolar|PTSD|ADHD|schizophren|OCD|eating disorder)\b/i,
  /\b(suicid(?:al|e)|self[- ]harm|substance abuse|addiction|recovery|relapse|sober|detox)\b/i,
  /\b(your condition|your disorder|your symptoms|your diagnosis)\b/i,
  
  // Visit/appointment confirmations that reveal patient status
  /\b(your (?:recent |last )?(?:visit|appointment|session|consultation))\b/i,
  /\b(thank you for (?:coming|visiting|your visit|seeing us))\b/i,
  /\b(your (?:therapist|psychiatrist|counselor|provider) (?:recommends|suggests))\b/i,
  
  // Insurance/billing PHI
  /\b(insurance claim|copay|deductible|prior authorization|billing for)\b/i,
  
  // SSN, DOB, MRN patterns
  /\b\d{3}[- ]?\d{2}[- ]?\d{4}\b/, // SSN
  /\bMRN[: ]?\d+\b/i, // Medical Record Number
  /\bDOB[: ]?\d{1,2}[/\-]\d{1,2}[/\-]\d{2,4}\b/i, // Date of Birth
];

// Safe patterns — these override PHI detection in specific contexts
const SAFE_OVERRIDES = [
  /specializ(?:e|es|ing) in/i,
  /we (?:treat|help|support|work with)/i,
  /our practice (?:focuses|specializes)/i,
  /common (?:concerns|challenges|issues)/i,
  /mental health (?:care|support|services|awareness)/i,
  /therapy (?:services|options|approaches)/i,
];

export interface ComplianceResult {
  compliant: boolean;
  issues: ComplianceIssue[];
  sanitized?: string;
}

export interface ComplianceIssue {
  type: 'phi_detected' | 'visit_confirmation' | 'clinical_reference' | 'personal_identifier';
  description: string;
  match: string;
  severity: 'warning' | 'violation';
  suggestion?: string;
}

/**
 * Scan outbound content for potential PHI violations.
 * 
 * @param content - The text to scan
 * @param context - Where this content will be used (affects strictness)
 * @returns ComplianceResult with issues found
 */
export function scanForPHI(
  content: string,
  context: 'review_request' | 'letter' | 'sms' | 'email' | 'social_post' = 'email'
): ComplianceResult {
  const issues: ComplianceIssue[] = [];

  // Check if content is in a safe marketing context (general practice description)
  const isSafeContext = SAFE_OVERRIDES.some(pattern => pattern.test(content));

  for (const pattern of PHI_PATTERNS) {
    const match = content.match(pattern);
    if (match && !isSafeContext) {
      // Determine issue type and severity
      const matchText = match[0];
      let issueType: ComplianceIssue['type'] = 'phi_detected';
      let severity: ComplianceIssue['severity'] = 'warning';
      let suggestion = '';

      if (/visit|appointment|session|coming|visiting/.test(matchText)) {
        issueType = 'visit_confirmation';
        severity = 'violation';
        suggestion = 'Replace with "Thank you for trusting [Practice Name]" — does not confirm a provider-patient relationship.';
      } else if (/diagnosis|treatment|medication|prescription/.test(matchText)) {
        issueType = 'clinical_reference';
        severity = 'violation';
        suggestion = 'Remove clinical language. Keep communication about the practice, not the patient\'s care.';
      } else if (/\d{3}[- ]?\d{2}[- ]?\d{4}|MRN|DOB/.test(matchText)) {
        issueType = 'personal_identifier';
        severity = 'violation';
        suggestion = 'Remove personal identifiers immediately. Never include SSN, MRN, or DOB in marketing communications.';
      }

      issues.push({
        type: issueType,
        description: `Potential ${issueType.replace('_', ' ')} found in ${context} content`,
        match: matchText,
        severity,
        suggestion,
      });
    }
  }

  return {
    compliant: issues.filter(i => i.severity === 'violation').length === 0,
    issues,
  };
}

/**
 * Validate a review request message for HIPAA compliance.
 * Review requests have the strictest rules.
 */
export function validateReviewRequest(message: string): ComplianceResult {
  const result = scanForPHI(message, 'review_request');

  // Additional review-specific checks
  if (/your (?:recent )?(?:visit|appointment|session)/i.test(message)) {
    result.issues.push({
      type: 'visit_confirmation',
      description: 'Review request must not confirm a provider-patient relationship',
      match: message.match(/your (?:recent )?(?:visit|appointment|session)/i)?.[0] || '',
      severity: 'violation',
      suggestion: 'Use "Thank you for trusting [Practice Name]" instead of confirming a visit.',
    });
    result.compliant = false;
  }

  // Check for review gating (only asking happy patients)
  if (/only if.+(?:positive|good|great|happy|satisfied)/i.test(message)) {
    result.issues.push({
      type: 'phi_detected',
      description: 'Review gating detected — Google prohibits selectively soliciting positive reviews',
      match: message.match(/only if.+(?:positive|good|great|happy|satisfied)/i)?.[0] || '',
      severity: 'violation',
      suggestion: 'Remove conditional language. Ask all patients equally, not just satisfied ones.',
    });
    result.compliant = false;
  }

  return result;
}

/**
 * Validate a physical letter for compliance.
 * Letters between providers are less strict but still need guardrails.
 */
export function validateLetter(content: string): ComplianceResult {
  return scanForPHI(content, 'letter');
}

/**
 * Quick check — returns true if content is HIPAA-compliant
 */
export function isCompliant(content: string, context: 'review_request' | 'letter' | 'sms' | 'email' | 'social_post' = 'email'): boolean {
  if (context === 'review_request') {
    return validateReviewRequest(content).compliant;
  }
  return scanForPHI(content, context).compliant;
}
