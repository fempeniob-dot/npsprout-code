import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { BrandLogo } from '@/components/brand-logo';

export const metadata = {
  title: 'Privacy Policy | NP Sprout',
  description:
    'How NP Collaborator LLC collects, uses, manages, and safeguards your personal information across our websites, platforms, and services.',
};

const UPDATED = 'September 25, 2026';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="font-display text-lg font-semibold text-[#14362a]">{title}</h2>
      <div className="mt-2 space-y-3 text-sm leading-relaxed text-[#14362a]/75">{children}</div>
    </section>
  );
}

function NumberedList({ items }: { items: React.ReactNode[] }) {
  return (
    <ol className="ml-5 list-decimal space-y-2 marker:font-semibold marker:text-[#14362a]/60">
      {items.map((item, i) => (
        <li key={i} className="pl-1">
          {item}
        </li>
      ))}
    </ol>
  );
}

export default function PrivacyPolicyPage() {
  return (
    <div className="glass-page-bg relative min-h-screen text-[#14362a]">
      <div aria-hidden="true" className="ambient-orbs">
        <div className="ambient-orb ambient-orb-a" />
        <div className="ambient-orb ambient-orb-b" />
      </div>

      <div className="relative mx-auto max-w-3xl px-5 py-14 sm:px-6">
        <Link href="/" aria-label="NP Sprout home" className="brand-hover inline-flex items-center">
          <BrandLogo animated className="h-8 w-auto" />
        </Link>

        <h1 className="mt-8 font-display text-3xl font-bold tracking-tight text-[#14362a]">
          Privacy Policy
        </h1>
        <p className="mt-2 text-sm text-[#14362a]/55">Last updated: {UPDATED}</p>

        <p className="mt-6 text-sm leading-relaxed text-[#14362a]/75">
          This Privacy Policy (the “Policy”) outlines how NP Collaborator LLC, including its
          subsidiaries, affiliates, and brands (“NP Collaborator,” “we,” “us,” or “our”) strictly
          collects, utilizes, manages, and safeguards your personal information. Your use of our
          websites, platforms, and services (collectively, the “Sites”) is expressly subject to our
          Terms of Service (“Terms”). If any direct conflict arises between this Policy and the Terms,
          the Terms will definitively take precedence.
        </p>

        <Section title="1. Scope and Eligibility">
          <p>
            This Policy strictly and globally applies to any individual or entity interacting with our
            Sites or providing personal information to NP Collaborator. By accessing our Sites, you
            explicitly affirm that you are at least eighteen (18) years old and possess the full legal
            capacity to agree to these terms. If you do not agree in full, you are expressly
            prohibited from using our Sites.
          </p>
        </Section>

        <Section title="2. Information We May Collect">
          <p>
            We may collect information through voluntary user submission, authorized third-party
            integrations with your explicit consent, direct communication recordings/transcripts, and
            passively via strictly monitored cookies and behavioral tracking technologies:
          </p>
          <NumberedList
            items={[
              <>
                <strong>Personal &amp; Account Data:</strong> Names, physical and email addresses,
                phone numbers, social media handles, account credentials, dates of birth, and
                professional identifiers.
              </>,
              <>
                <strong>Program &amp; Referral Data:</strong> Referral tracking metrics, milestone
                achievements, and public profile identifiers generated through active program
                participation.
              </>,
              <>
                <strong>Financial &amp; Billing Data:</strong> Banking details, credit/debit card
                information, billing addresses, among others.
              </>,
              <>
                <strong>Technical Data:</strong> IP addresses, precise location data (GPS), internet
                service provider logs, browser headers, operating systems, and comprehensive site
                interaction history.
              </>,
              <>
                <strong>Communication &amp; Media Data:</strong> Audio recordings and automatically
                generated textual transcripts derived from customer service calls, AI voice agents,
                and virtual video conferences.
              </>,
            ]}
          />
        </Section>

        <Section title="3. How We May Use and Display Your Information">
          <p>
            NP Collaborator strictly limits the processing of your data to explicit, legitimate
            business purposes, including:
          </p>
          <NumberedList
            items={[
              <>Providing, optimizing, and securely customizing our platform services.</>,
              <>Processing transactions and securely managing billing, among others.</>,
              <>Executing permitted marketing campaigns and delivering targeted advertisements.</>,
              <>
                Administering promotional and referral programs, including displaying strictly
                limited, non-sensitive public updates (such as first name, last initial, regional
                milestones, and program leaderboards) to facilitate program features.
              </>,
              <>
                Conducting quality assurance, internal training, and maintaining internal
                record-keeping to improve service delivery.
              </>,
              <>
                <strong>Data Security and Retention:</strong> Maintaining commercially reasonable
                security safeguards and retaining personal data, including communications and
                transcripts, only for as long as necessary to fulfill the operational, training,
                compliance, and legal purposes outlined in this Policy.
              </>,
              <>
                Vigorously preventing fraud, continuously auditing system security, and maintaining
                strict statutory legal compliance.
              </>,
            ]}
          />
        </Section>

        <Section title="4. Controlled Third-Party Sharing">
          <p>
            We explicitly do not sell your personal data. We share information with trusted
            third-party service providers solely to perform necessary processing functions on our
            behalf. All such third parties are bound by contract and/or privacy laws, and are
            prohibited from utilizing, sharing, or retaining your data for any unauthorized and
            unlawful purpose.
          </p>
        </Section>

        <Section title="5. US State Privacy Rights">
          <p>
            Residents of states with enhanced or comprehensive consumer privacy frameworks (including
            California, Nevada, Virginia, Colorado, Texas, Indiana, Kentucky, and Arkansas) maintain
            absolute, specific statutory rights regarding access, deletion, correction, portability,
            and opt-out controls. To exercise your statutory privacy rights, modify your internal
            platform settings or submit a formal request directly to our privacy compliance team at{' '}
            <a
              href="mailto:support@npcollaborator.com"
              className="font-semibold text-[#23864f] underline underline-offset-2 hover:text-[#1c6d41]"
            >
              support@npcollaborator.com
            </a>
            .
          </p>
        </Section>

        <Section title="6. Marketing Opt-Out and Inquiries">
          <p>
            Participation in promotional and referral programs is entirely voluntary. To opt out of
            email marketing communications, inter alia, email us immediately with the subject line
            “OPT-OUT”. For instructions on opting out of SMS/MMS marketing or permanently revoking
            communication or transcription consent (which does not require the “OPT-OUT” subject
            line), please refer to Sections 7 and 8 below.
          </p>
        </Section>

        <Section title="7. Consent to Calls and Text Messages">
          <p>
            By providing your telephone number and agreeing to receive communications, you expressly
            consent to receive calls and text (SMS/MMS) messages from NP Collaborator and its service
            providers at that number, including calls and messages placed using an automatic telephone
            dialing system, an artificial or prerecorded voice, or AI-generated voice technology
            (including automated AI voice agents). These communications may include account,
            compliance, and service notifications and, if you have opted in, marketing messages.
            Consent to marketing calls or texts is not a condition of purchasing any goods or
            services. Message frequency varies. Message and data rates may apply; wireless carriers
            are not liable for delayed or undelivered messages. You may opt out of text messages at
            any time by replying STOP, and may revoke consent to calls by any reasonable means,
            including by telling the caller or AI agent you no longer wish to be called, or by
            contacting us at{' '}
            <a
              href="mailto:support@npcollaborator.com"
              className="font-semibold text-[#23864f] underline underline-offset-2 hover:text-[#1c6d41]"
            >
              support@npcollaborator.com
            </a>
            . Reply HELP for assistance. You agree to notify us promptly if you change or discontinue
            your number. Calls may be recorded, monitored, or transcribed for quality, training, and
            compliance purposes.
          </p>
        </Section>

        <Section title="7.1 SMS Reminders and Appointment Confirmations">
          <p>
            Users that opt-in may also receive occasional SMS reminders and appointment confirmations.
            You can cancel the SMS service at any time. Just text “STOP” to the short code. After you
            send the SMS message “STOP” to us, we will send you an SMS message to confirm that you
            have been unsubscribed. After this, you will no longer receive SMS messages from us. If
            you want to join again, just sign up as you did the first time and we will start sending
            SMS messages to you again.
          </p>
        </Section>

        <Section title="8. Consent to Video Call Transcripts">
          <p>
            By electing to participate in video conferences or virtual meetings via Zoom or similar
            platforms hosted by NP Collaborator, you expressly consent to the automated generation and
            secure retention of textual transcripts of these sessions. We strictly utilize these
            transcripts for quality assurance, training, compliance, and internal record-keeping
            purposes. If you do not consent to being transcribed on a specific call, you must
            explicitly notify the meeting host prior to the session, or alternatively, mute your
            microphone or abstain from participation. To permanently revoke consent for future
            transcription, you may submit a formal request to{' '}
            <a
              href="mailto:support@npcollaborator.com"
              className="font-semibold text-[#23864f] underline underline-offset-2 hover:text-[#1c6d41]"
            >
              support@npcollaborator.com
            </a>
            . All transcripts are managed, retained, and safeguarded in strict accordance with the
            data protection standards outlined in this Policy.
          </p>
        </Section>

        <Section title="Contact">
          <p>
            <strong>Email Contact:</strong>
            <br />
            <a
              href="mailto:support@npcollaborator.com"
              className="font-semibold text-[#23864f] underline underline-offset-2 hover:text-[#1c6d41]"
            >
              support@npcollaborator.com
            </a>
          </p>
          <p>
            <strong>Legal Mailing Address:</strong>
            <br />
            NP Collaborator
            <br />
            Attn: Legal Dept.
            <br />
            7901 4th St N, Suite 300
            <br />
            St. Petersburg, FL 33702
          </p>
        </Section>

        <div className="mt-12 border-t border-[#14362a]/10 pt-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#23864f] transition hover:text-[#1c6d41]"
          >
            <ArrowLeft className="h-4 w-4" /> Back to home
          </Link>
        </div>
      </div>
    </div>
  );
}
