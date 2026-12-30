'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter, usePathname } from 'next/navigation';
import { trackEvent } from '@/lib/track-event';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ArrowLeft, ArrowRight, Check, Compass, MousePointer2, MousePointerClick, Volume2, VolumeX, Loader2, ExternalLink } from 'lucide-react';
import { GUIDE_MODE } from '@/lib/guide-config';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { tourAutoplayAllowed, claimTourAutoplay } from '@/lib/tour-autoplay';
import { loadGuideSnapshot, autoplayStepFor, claimGuideAutoplay, noteGuideProgress } from '@/lib/guide-autoplay';
import { fireConfetti } from '@/lib/confetti';

/**
 * CoachTour — an interactive, element-anchored guided walkthrough.
 *
 * This is DISTINCT from the descriptive FeatureTour banner / ToolHeader
 * "How it works" side-sheet (which explain a tool abstractly). CoachTour
 * spotlights REAL on-screen UI elements with an anchored tooltip that points
 * at the actual button/card the user should use next.
 *
 * Design (from best-practice research):
 *  - 3-5 steps max (abandonment cliff after 5).
 *  - Mobile-first: on small screens the tooltip is a fixed bottom-sheet and the
 *    target is scrolled into view + spotlit; on desktop the card is anchored
 *    adjacent to the target (below if room, else above), clamped to viewport.
 *  - Spotlight: dark scrim with a precise rounded cutout ring around the target.
 *  - Always dismissible (Skip + Escape); large >=44px touch targets.
 *  - a11y: role=dialog aria-modal, focus the card on open, restore focus on
 *    close, never trap focus, high-contrast navy card.
 *  - User-triggered via startCoachTour(id); optional first-visit auto-start.
 *  - Persistence: localStorage key `coach_tour_<id>_done` (separate namespace
 *    from feature_tour_* and tool-header-seen:*).
 */

export interface CoachStep {
  /** CSS selector for the anchor element, e.g. '[data-coach="pt-optimize"]'. */
  selector: string;
  /** Short step title. */
  title: string;
  /** Body copy — keep <= ~140 chars. */
  body: string;
  /** Preferred placement of the card relative to target on desktop. */
  placement?: 'auto' | 'top' | 'bottom';
  /** Extra CSS selector(s) the card must never cover (besides KEEP_CLEAR + the target). */
  avoid?: string;
  /**
   * GUIDE MODE ONLY — how the step completes.
   *  - 'click'  : the user clicks the target (default in guide mode).
   *  - 'event'  : the app reports success via emitCoachEvent(event).
   *  - 'manual' : the user presses Next.
   */
  advanceOn?: 'click' | 'event' | 'manual';
  /** Name of the app event that completes an 'event' step. */
  event?: string;
  /** After the click, wait for this selector to appear before advancing (e.g. results loaded). */
  waitFor?: string;
  /** Skip this step when the selector already exists (the user already did it). */
  skipIf?: string;
  /** Short hint shown under the body in guide mode, e.g. "Click the button". */
  hint?: string;
  /**
   * GUIDE MODE ONLY — the page this step lives on. When it differs from the
   * current page the guide navigates there and resumes automatically.
   */
  href?: string;
}

export interface CoachTourConfig {
  /**
   * 'tour'  (default) — descriptive spotlight walkthrough with Next/Back.
   * 'guide' — hands-on "Guide me": an animated pointer shows the exact control,
   *           the control stays clickable, and steps advance when the user
   *           actually completes them (click / app success event).
   */
  mode?: 'tour' | 'guide';
  /** Human label for launchers, e.g. "Add your first referral contact". */
  label?: string;
  /** Page the guide starts on (used by the Guides index and deep links). */
  href?: string;
  /** Who the guide is for. 'member' guides are listed on /guides. */
  audience?: 'member' | 'team';
  /** Short description for the Guides index. */
  summary?: string;
  /** Hide from the Guides index (e.g. the page is parked). */
  hidden?: boolean;
  /** Suggested next guide shown on the completion card. */
  next?: { tourId: string; label: string };
  steps: CoachStep[];
}

/** Registry of interactive coach tours, keyed by tourId. */
export const COACH_TOURS: Record<string, CoachTourConfig> = {
  'admin-content-studio-roadmap': {
    mode: 'guide', hidden: true, audience: 'team', label: 'Review the Content Studio plan',
    href: '/admin/future-roadmaps/content-studio',
    steps: [
      { selector: '[data-coach="cs-roadmap-intro"]', title: 'Plan, not a live feature', body: 'This roadmap improves the existing studio in phases. It does not enable publishing or change member tools.', advanceOn: 'manual' },
      { selector: '[data-coach="cs-roadmap-review"]', title: 'Inspect the planning review', body: 'Open the checklist to see the evidence behind each criterion. This is a plan review, not a production quality rating.', advanceOn: 'manual' },
      { selector: '[data-coach="cs-roadmap-plan"]', title: 'Explore the delivery plan', body: 'Expand a section to read its requirements and acceptance gate. Start with the baseline and persistent drafts.', advanceOn: 'manual' },
    ],
  },
  ...Object.fromEntries([
    ['inbox', 'Read and reply', 'Open a conversation to read a partner’s reply. Use Reply to continue the conversation; use New email for a new introduction.'],
    ['emails', 'Track your emails', 'Search and filter your sent or scheduled messages. Check delivery status and cancel a scheduled email before it sends. Test messages are labelled separately.'],
    ['sequences', 'Templates & sequences', 'Review the message templates and timing in a sequence before enrolling contacts. Manage active runs here, and pause or stop them when needed.'],
    ['analytics', 'Understand email results', 'Review delivery, opens, clicks and replies. Opens are estimates, so use replies and real conversations to judge relationship growth.'],
    ['settings', 'Your email settings', 'Check your sender identity, reply address, sending window and message defaults before sending. Review any missing practice information shown here.'],
  ].map(([id, title, body]) => [`referrals-email-${id}`, {
    mode: 'guide', hidden: true, audience: 'member', label: title,
    steps: [
      { selector: '[data-coach="email-tools"]', title: 'Electronic mail tools', body: 'Inbox, sent emails, templates and sequences, analytics, and settings all live here. Select a tab to switch tools.', hint: 'Press Next', advanceOn: 'manual', placement: 'bottom' },
      { selector: `[data-coach="email-${id}-panel"]`, title, body, hint: 'Press Finish, then use the controls in this panel', advanceOn: 'manual', placement: 'top' },
    ],
  } as CoachTourConfig])),
  'referrals-mail-history': {
    mode: 'guide', hidden: true, audience: 'member', label: 'Track handwritten mail',
    steps: [{ selector: '[data-coach="pc-history"]', title: 'Your handwritten mail history', body: 'Each mailed note appears here with its recipient, date, status and credits used. Refresh to check for updated delivery information. An empty history means no mail has been sent yet.', hint: 'Press Finish', advanceOn: 'manual', placement: 'top' }],
  },
  'home-practice-info': {
    mode: 'guide', label: 'Complete your practice information', href: '/practice-info', audience: 'member',
    summary: 'Save the practice basics in Practice Information to unlock My Website.',
    next: { tourId: 'website-publish', label: 'Build and publish your website' },
    steps: [
      { selector: '[data-coach="home-practice-basics"]', title: 'Gather your practice basics', body: 'This is the one place to edit your practice information. Add your practice name and specialties here. Below, choose licensed states and ZIP code, then write your bio. Other fields are optional for unlocking.', hint: 'Fill in your details, then press Next', advanceOn: 'manual' },
      { selector: '[data-coach="home-practice-save"]', title: 'Save to unlock My Website', body: 'Save after completing all five basics. A successful save with complete information unlocks the website step; skipping does not.', hint: 'Save practice information', advanceOn: 'event', event: 'practice-information-saved', placement: 'top' },
    ],
  },
  'home-first-look': {
    mode: 'guide',
    label: 'Find your way around Home',
    href: '/dashboard',
    audience: 'member',
    summary: 'A 60-second look at your Home page: your growth score, your one next step, and your daily moves.',
    next: { tourId: 'home-practice-info', label: 'Complete your practice information' },
    steps: [
      {
        selector: '[data-coach="home-hero"]',
        title: 'Welcome to your Home',
        body: 'This band is your practice pulse. It always shows where you stand and the single next step we recommend — so you never have to guess what to do.',
        hint: 'Press Next',
        placement: 'bottom',
        advanceOn: 'manual',
      },
      {
        selector: '[data-coach="home-daily-moves"]',
        title: 'Daily moves',
        body: 'Two or three short marketing tasks each day, under 15 minutes total. Tick them off here to build a streak.',
        hint: 'Press Next',
        placement: 'top',
        advanceOn: 'manual',
        skipIf: '[data-coach="home-daily-moves-locked"]',
      },
      {
        selector: '[data-coach="home-next-step"]',
        title: 'Your next step',
        body: 'This button always takes you to your next step, with a guide to walk you through it. During setup, finishing each step unlocks the next tool.',
        hint: 'Press Next to finish, then click the button whenever you are ready',
        placement: 'bottom',
        advanceOn: 'manual',
      },
    ],
  },
  'cards-send-first': {
    mode: 'guide',
    label: 'Create your first handwritten card',
    hidden: true,
    steps: [
      {
        selector: '[data-coach="cc-type-first"]',
        title: 'Pick the occasion',
        body: 'Start with a Referral Thank You — the highest-impact card you can send after a provider sends you a patient. Click it to select.',
        hint: 'Click Referral Thank You',
        placement: 'bottom',
        advanceOn: 'click',
      },
      {
        selector: '[data-coach="cc-recipient-block"]',
        title: 'Choose who it is for',
        body: 'Open the list and pick a partner from your referral pipeline, or choose “Type a custom name” and enter their name.',
        hint: 'Pick a recipient (or type a custom name)',
        placement: 'top',
        advanceOn: 'click',
        waitFor: '[data-coach="cc-next-1"]:not([disabled])',
        skipIf: '[data-coach="cc-next-1"]:not([disabled])',
      },
      {
        selector: '[data-coach="cc-next-1"]',
        title: 'Move to the message',
        body: 'Type and recipient are set — go write the card.',
        hint: 'Click Next: Write the Message',
        placement: 'top',
        advanceOn: 'click',
        waitFor: '[data-coach="cc-ai-write"]',
      },
      {
        selector: '[data-coach="cc-ai-write"]',
        title: 'Let AI draft it',
        body: 'AI Write for Me creates a warm, personal message for this recipient and occasion. You can edit every word afterwards, or type your own instead.',
        hint: 'Click AI Write for Me (or type your own message)',
        placement: 'bottom',
        advanceOn: 'click',
        waitFor: '[data-coach="cc-next-2"]:not([disabled])',
        skipIf: '[data-coach="cc-next-2"]:not([disabled])',
      },
      {
        selector: '[data-coach="cc-next-2"]',
        title: 'On to delivery',
        body: 'Happy with the message? Continue to choose how the card gets to your partner.',
        hint: 'Click Next: Choose Delivery',
        placement: 'top',
        advanceOn: 'click',
        waitFor: '[data-coach="cc-delivery"]',
      },
      {
        selector: '[data-coach="cc-delivery"]',
        title: 'Pick how it gets there',
        body: 'Premium: a real pen writes and mails it for you. Smart: printed in a handwriting font and mailed. Print at home: free PDF you sign and hand-deliver. Premium and Smart use card credits — choose one when you are ready to send.',
        hint: 'Read, then press Done — this guide uses no credits',
        placement: 'top',
        advanceOn: 'manual',
      },
    ],
  },

  /**
   * GUIDE — hands-on walkthrough: find a real provider in the NPI registry and
   * add them to the pipeline. Each step completes when the user actually does
   * it (the control stays clickable under the spotlight).
   */
  'referrals-add-contact': {
    mode: 'guide',
    label: 'Find & add your first referral contact',
    href: '/referrals?tab=discover',
    audience: 'member',
    summary: 'Search the NPI Registry for nearby providers and add one to your referral pipeline.',
    next: { tourId: 'referrals-contacts-tab', label: 'Nurture your referral contacts' },
    steps: [
      {
        selector: '[data-coach="rp-tab-discover"]',
        title: 'Open Discover',
        body: 'Discover finds real, licensed providers near your practice from the federal NPI Registry.',
        hint: 'Click the Discover tab',
        advanceOn: 'click',
        waitFor: '[data-coach="rp-discover-search"]',
        skipIf: '[data-coach="rp-discover-search"]',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="rp-discover-search"]',
        title: 'Search the registry',
        body: 'We use the ZIP code from your practice profile to pull therapists, PCPs and specialists nearby.',
        hint: 'Click Find referral partners',
        advanceOn: 'click',
        waitFor: '[data-coach="rp-discover-add"]',
        skipIf: '[data-coach="rp-discover-add"]',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="rp-discover-add"]',
        title: 'Add a provider to your pipeline',
        body: '“Just add” saves them to your To Contact stage. “Add & reach out” also drafts an intro email for you.',
        hint: 'Click Just add on any provider',
        advanceOn: 'event',
        event: 'contact-added',
        placement: 'top',
      },
      {
        selector: '[data-coach="rp-tab-pipeline"]',
        title: 'See them in your pipeline',
        body: 'Every contact you add lands in To Contact. Move them right as the relationship warms up.',
        hint: 'Click the Pipeline tab',
        advanceOn: 'click',
        waitFor: '[data-coach="rp-stages"]',
        placement: 'bottom',
      },
    ],
  },

  /**
   * GUIDE — Directory Submission Ops (admin): work one real request end to end.
   * Open the queue, open the oldest request, copy the paste-ready fields, tell
   * the practice where things stand, and save. The save is real: the update
   * shows on that practice's Directory Listings page.
   */
  'listings-work-request': {
    mode: 'guide',
    label: 'Work a request end to end',
    href: '/admin/listings',
    audience: 'team',
    summary: 'Open the oldest directory request, copy the fields, update the practice and save.',
    steps: [
      {
        selector: '[data-coach="lo-tab-queue"]',
        title: 'Open the queue',
        body: 'The queue is oldest-first so every practice gets a fair turn. Anything past SLA is marked red and pinned to the top.',
        hint: 'Click the Queue tab',
        advanceOn: 'click',
        waitFor: '[data-coach="lo-row-open"]',
        skipIf: '[data-coach="lo-row-open"]',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="lo-row-open"]',
        title: 'Open the first request',
        body: 'Each row is one directory for one practice. Open it to get everything you need to submit in one panel.',
        hint: 'Click the arrow on the first row',
        advanceOn: 'click',
        waitFor: '[data-coach="lo-drawer-fields"]',
        skipIf: '[data-coach="lo-drawer-fields"]',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="lo-drawer-fields"]',
        title: 'Copy the paste-ready fields',
        body: 'Bio, specialties, address and a tracked website link are pre-written to this directory’s limits. Use Copy on each field, then follow the submission steps below it.',
        hint: 'Read this, then press Next',
        advanceOn: 'manual',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="lo-np-update"]',
        title: 'Tell the practice where things stand',
        body: 'One plain sentence here appears on their Directory Listings page. Progress they can see is what keeps them from emailing to ask.',
        hint: 'Type a short update for the practice',
        advanceOn: 'click',
        waitFor: '[data-coach="lo-save"]:not([disabled])',
        skipIf: '[data-coach="lo-save"]:not([disabled])',
        placement: 'top',
      },
      {
        selector: '[data-coach="lo-save"]',
        title: 'Save it',
        body: 'Saving logs the change on the timeline and sends your update to the practice. When the profile is approved, paste the live URL and press Mark live.',
        hint: 'Click Save changes — this really posts the update',
        advanceOn: 'event',
        event: 'listing-saved',
        placement: 'top',
      },
    ],
  },

  /**
   * ADMIN — User Health: run a weekly at-risk review.
   * Rendered in components/admin/users-client.tsx ("Guide me" in the header).
   */
  'users-health-review': {
    mode: 'guide',
    label: 'Run an at-risk review',
    href: '/admin/users',
    audience: 'team',
    summary: 'Review a member account and act on its health signals.',
    steps: [
      {
        selector: '[data-coach="uh-stage-cards"]',
        title: 'Read the stage mix first',
        body: 'Each card is a lifecycle stage for the users on this page. A growing Cooling or At Risk count is your early warning — act before it becomes Churned.',
        hint: 'Read this, then press Next',
        advanceOn: 'manual',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="uh-stage-at-risk"]',
        title: 'Filter to At Risk',
        body: 'Clicking a stage card filters the table to just those accounts. Click it again to clear.',
        hint: 'Click the At Risk card',
        advanceOn: 'click',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="uh-sort"]',
        title: 'Sort by recently active',
        body: 'Recently-active-but-slipping users respond best to a nudge. Sorting this way puts your warmest saves on top.',
        hint: 'Pick “Sort: Recently Active”',
        advanceOn: 'event',
        event: 'users-sort-active',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="uh-export"]',
        title: 'Export the list',
        body: 'Export CSV downloads every account matching the current filters — not just this page — so you can hand the outreach list to whoever sends it.',
        hint: 'Click Export CSV (downloads a file, nothing else changes)',
        advanceOn: 'click',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="uh-open-first"]',
        title: 'Open the top account',
        body: 'The account page shows the full health breakdown, activity timeline and quick actions. Start with the first row every review so nobody sits unchecked.',
        hint: 'Click the open icon on the first row',
        advanceOn: 'click',
        placement: 'top',
      },
    ],
  },

  /**
   * ADMIN — Behavioral Triggers: create a rule end to end.
   * Rendered in components/admin/triggers-client.tsx. The last step really
   * creates the trigger (the hint says so); it can be deleted afterwards.
   */
  'triggers-create-rule': {
    mode: 'guide',
    label: 'Create a behavioral trigger',
    href: '/admin/triggers',
    audience: 'team',
    summary: 'Create an automation rule from start to finish.',
    steps: [
      {
        selector: '[data-coach="tr-new"]',
        title: 'Start a new trigger',
        body: 'A trigger watches one metric for every user and fires an action when the condition is met — automatically, with a cooldown so nobody gets spammed.',
        hint: 'Click New Trigger',
        advanceOn: 'click',
        waitFor: '[data-coach="tr-form"]',
        skipIf: '[data-coach="tr-form"]',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="tr-name"]',
        title: 'Name it for the outcome',
        body: 'Use the behavior you want, e.g. “Re-engage 14-day inactive Pro users”. Clear names make the trigger log readable later.',
        hint: 'Type a name',
        advanceOn: 'click',
        waitFor: '[data-coach="tr-create"]:not([disabled])',
        skipIf: '[data-coach="tr-create"]:not([disabled])',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="tr-metric"]',
        title: 'Set the condition',
        body: 'Pick the metric, then the operator and threshold beside it. Example: Days Inactive ≥ 14.',
        hint: 'Choose a metric, operator and threshold, then press Next',
        advanceOn: 'manual',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="tr-action"]',
        title: 'Choose what happens',
        body: 'Email reaches people who left; In-App Nudge suits users still logging in; Re-engagement runs a sequence. Set the template key and cooldown below it.',
        hint: 'Pick an action, then press Next',
        advanceOn: 'manual',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="tr-create"]',
        title: 'Create it',
        body: 'This saves the trigger as enabled. You can pause it with the toggle or delete it from the list at any time.',
        hint: 'Click Create Trigger — this really creates the rule',
        advanceOn: 'event',
        event: 'trigger-created',
        placement: 'top',
      },
    ],
  },

  /**
   * ADVANCED PREVIEW — Go Live: confirm details and launch.
   * Rendered in components/advanced/launch-center-client.tsx ("Guide me" in the hero).
   * The Go Live sheet ignores outside clicks inside [data-coach-tour-root].
   */
  'launch-go-live-guide': {
    mode: 'guide',
    label: 'Go live step by step',
    hidden: true,
    steps: [
      {
        selector: '[data-coach="lc-go-live"]',
        title: 'Start the launch',
        body: 'This opens one sheet with everything that will be published, so you can check it before anything changes.',
        hint: 'Click Go live',
        advanceOn: 'click',
        waitFor: '[data-coach="lc-nap"]',
        skipIf: '[data-coach="lc-nap"]',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="lc-visit-mode"]',
        title: 'Tell patients how they see you',
        body: 'In person, telehealth or both. This decides whether your street address is shown or only your service area.',
        hint: 'Pick one, then press Next',
        advanceOn: 'manual',
        placement: 'top',
      },
      {
        selector: '[data-coach="lc-confirm"]',
        title: 'Confirm your details',
        body: 'Your name, address and phone above come from Practice Info. The same details everywhere is what search engines and patients trust.',
        hint: 'Tick the box',
        advanceOn: 'click',
        waitFor: '[data-coach="lc-submit"]:not([disabled])',
        skipIf: '[data-coach="lc-submit"]:not([disabled])',
        placement: 'top',
      },
      {
        selector: '[data-coach="lc-submit"]',
        title: 'Go live',
        body: 'The app handles its part right away and our team gets the rest. You can watch each item move on this page.',
        hint: 'Click Go live. In this preview nothing is published',
        advanceOn: 'event',
        event: 'launch-went-live',
        placement: 'top',
      },
    ],
  },

  /**
   * ADVANCED PREVIEW — Content Studio: review and approve one draft.
   * Rendered in components/advanced/content-studio-client.tsx ("Guide me" on the queue card).
   * cs-row-open is placed on the first draft with no flags.
   */
  'content-studio-live': {
    mode: 'guide', hidden: true, audience: 'team', label: 'Use Content Studio',
    href: '/admin/future-roadmaps/content-studio/workspace',
    steps: [
      { selector: '[data-coach="cs-live-workspace"]', href: '/admin/future-roadmaps/content-studio/workspace', title: 'Real drafts, manual posting', body: 'This admin pilot saves your own drafts. It never connects a social account or publishes automatically. Use Create to write or generate a bounded batch.', advanceOn: 'manual' },
      { selector: '[data-coach="cs-live-tabs"]', title: 'Create, review and keep history', body: 'Review uses the existing checks and clinician attestation. Library retains revisions and manual-post records. Planner lets you copy legacy calendar text into review without altering the original. Back returns to your previous tab.', advanceOn: 'manual' },
    ],
  },
  'content-review-guide': {
    mode: 'guide',
    label: 'Review your first draft',
    hidden: true,
    steps: [
      {
        selector: '[data-coach="cs-tab-queue"]',
        title: 'Open your review queue',
        body: 'Every AI-written word waits here for you. Nothing is posted or published until you approve it.',
        hint: 'Click the Review queue tab',
        advanceOn: 'click',
        waitFor: '[data-coach="cs-row-open"]',
        skipIf: '[data-coach="cs-row-open"]',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="cs-row-open"]',
        title: 'Open a draft',
        body: 'Each row is one post, article or update, with the date it is planned for.',
        hint: 'Click this draft',
        advanceOn: 'click',
        waitFor: '[data-coach="cs-checks"]',
        skipIf: '[data-coach="cs-checks"]',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="cs-checks"]',
        title: 'Read the safety checks',
        body: 'Checks look for patient details, outcome promises, facts that contradict Practice Info and crisis topics without 988. Blockers must be fixed; warnings can be edited or dismissed.',
        hint: 'Read this, then press Next',
        advanceOn: 'manual',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="cs-attest"]',
        title: 'Confirm you read it',
        body: 'Your approval is recorded with your name and time, so there is always a clear record of who reviewed what.',
        hint: 'Tick the box',
        advanceOn: 'click',
        waitFor: '[data-coach="cs-approve"]:not([disabled])',
        skipIf: '[data-coach="cs-approve"]:not([disabled])',
        placement: 'top',
      },
      {
        selector: '[data-coach="cs-approve"]',
        title: 'Approve it',
        body: 'Approved posts move to Ready to post on your calendar. If you edit it later, it comes back here for another look.',
        hint: 'Click Approve. In this preview nothing is posted',
        advanceOn: 'event',
        event: 'content-approved',
        placement: 'top',
      },
    ],
  },
  'planner-schedule-guide': {
    mode: 'guide',
    label: 'Schedule your first post',
    href: '/content-calendar',
    audience: 'member',
    summary: 'Write a post for Facebook or Instagram and put it on your calendar.',
    steps: [
      {
        selector: '[data-coach="pl-create"]',
        title: 'Start a post',
        body: 'Write once for Facebook and Instagram, or change the text for each. You can also schedule approved posts from Content Studio.',
        hint: 'Click Create post',
        advanceOn: 'click',
        waitFor: '[data-coach="pl-composer"]',
        skipIf: '[data-coach="pl-composer"]',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="pl-composer"]',
        title: 'Pick where, what and when',
        body: 'Choose Facebook, Instagram or both, write the text, add a photo or video and pick a time. The previews show how it will look, and the checks list anything that would stop it from posting.',
        hint: 'Fill it in, then press Next',
        advanceOn: 'manual',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="pl-schedule"]',
        title: 'Schedule it',
        body: 'It goes on your calendar. Drag it to another day any time before it posts. In this preview nothing is sent to Facebook or Instagram.',
        hint: 'Click Schedule',
        advanceOn: 'event',
        event: 'planner-scheduled',
        placement: 'top',
      },
    ],
  },

  /** GUIDE — Website: publish the site for the first time. */
  'website-publish': {
    mode: 'guide',
    label: 'Publish your website',
    href: '/my-website',
    audience: 'member',
    summary: 'Make your practice website with Webster, then put it live when you are ready.',
    next: { tourId: 'listings-first-request', label: 'Request your first directory listing' },
    steps: [
      {
        selector: '[data-website-builder] main',
        title: 'Make it with Webster',
        body: 'Webster makes your first draft from a look you pick and a few short answers. After that, say what you want to change.',
        hint: 'Finish your draft, then press Next',
        advanceOn: 'manual',
        placement: 'bottom',
      },
      {
        selector: '[data-website-builder] > header',
        title: 'Put it live',
        body: 'When your draft is ready, choose Put it live at the top, check the list and say yes. You can take it offline later in Website settings.',
        hint: 'Choose Put it live, then press Finish',
        advanceOn: 'manual',
        placement: 'bottom',
      },
    ],
  },

  /** GUIDE — Directory Listings: request the first directory submission. */
  'listings-first-request': {
    mode: 'guide',
    label: 'Submit your first listing request',
    href: '/listings',
    audience: 'member',
    summary: 'Ask the team to list your practice on a directory — we submit within 1 business day.',
    next: { tourId: 'referrals-add-contact', label: 'Build your referral network' },
    steps: [
      {
        selector: '[data-coach="dl-first-switch"]',
        title: 'Request a directory',
        body: 'Each tile below is a directory where patients could find you. Tap the highlighted one (or any tile\'s switch) to ask the team to list you there — we submit your profile and keep you posted here.',
        hint: 'Tap the highlighted directory tile',
        advanceOn: 'event',
        event: 'listing-requested',
        placement: 'bottom',
      },
    ],
  },

  /** GUIDE — Google Business Profile: complete the first setup step. */
  'google-profile-confirm': {
    mode: 'guide',
    label: 'Confirm your Google Business Profile',
    href: '/get-found-on-google',
    audience: 'member',
    summary: 'Work through the Google Business Profile checklist and mark your first step done.',
    next: { tourId: 'referrals-add-contact', label: 'Build your referral network' },
    steps: [
      {
        selector: '[data-coach="gs-first-step"]',
        title: 'Open the next step',
        body: 'Each step has the exact instructions and a link to the Google page you need. Click the first unfinished step to expand it.',
        hint: 'Click the step',
        advanceOn: 'click',
        waitFor: '[data-coach="gs-mark-done"]',
        skipIf: '[data-coach="gs-mark-done"]',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="gs-mark-done"]',
        title: 'Mark it done',
        body: 'Follow the instructions on Google, then come back and mark the step done. Your progress is saved to your account.',
        hint: 'Click Mark as done',
        advanceOn: 'event',
        event: 'google-step-done',
        placement: 'top',
      },
    ],
  },

  /** GUIDE — Reviews. Hidden while the Reviews page is coming soon: the parts it points at are not on screen. */
  'reviews-first-request': {
    mode: 'guide',
    hidden: true,
    label: 'Get your first review',
    href: '/reviews',
    audience: 'member',
    summary: 'Write a personal review request you can text or email to a happy patient.',
    next: { tourId: 'referrals-add-contact', label: 'Find & add your first referral contact' },
    steps: [
      {
        selector: '[data-coach="tl-get-reviews"]',
        title: 'Open Get more reviews',
        body: 'This path writes a short, HIPAA-aware request message for one patient at a time.',
        hint: 'Click Get more Google reviews',
        advanceOn: 'click',
        waitFor: '[data-coach="rv-first-name"]',
        skipIf: '[data-coach="rv-first-name"]',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="rv-first-name"]',
        title: 'Add the patient’s first name',
        body: 'First name only — nothing clinical. A personal opener makes people far more likely to leave a review.',
        hint: 'Type the first name, then press Next',
        advanceOn: 'manual',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="rv-generate"]',
        title: 'Generate the request',
        body: 'We write a warm, compliant message with your Google review link already included.',
        hint: 'Click Generate Request',
        advanceOn: 'click',
        waitFor: '[data-coach="rv-copy"]',
        placement: 'top',
      },
      {
        selector: '[data-coach="rv-copy"]',
        title: 'Copy and send',
        body: 'Copy the message, then paste it into a text or email to the patient. That’s your first review request out the door.',
        hint: 'Click Copy Message',
        advanceOn: 'click',
        placement: 'top',
      },
    ],
  },

  /*
   * REFERRAL NETWORK — per-tab guides. Hidden from the Guides index so the
   * section's main guide stays referrals-add-contact. Each opens by itself the
   * first time its tab is clicked (referral-builder-client TAB_GUIDES) and can
   * be replayed with "Guide me: this tab". The page switches to the right tab
   * when one begins (COACH_BEGIN_EVENT listener in referral-builder-client).
   */
  'referrals-discover-tab': {
    mode: 'guide',
    hidden: true,
    label: 'Discover referral partners',
    href: '/referrals?tab=discover',
    audience: 'member',
    summary: 'Find real, licensed providers near you and add them to your pipeline.',
    next: { tourId: 'referrals-contacts-tab', label: 'Tour your Contacts list' },
    steps: [
      {
        selector: '[data-coach="rp-discover-modes"]',
        title: 'One search, three sources',
        body: 'Find referral partners checks the federal NPI Registry, Google Maps and partner-type advice at once. When results appear, filter them by Verified providers, Nearby practices or Partner types.',
        hint: 'Press Next when you’re ready',
        advanceOn: 'manual',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="rp-discover-search"]',
        title: 'Search near your practice',
        body: 'We look up licensed therapists, primary care and specialists near your ZIP, ranked by fit, with contacts you already have removed.',
        hint: 'Click Find referral partners',
        advanceOn: 'click',
        waitFor: '[data-coach="rp-discover-add"]',
        skipIf: '[data-coach="rp-discover-add"]',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="rp-discover-add"]',
        title: 'Add a provider',
        body: 'Just add puts them in your pipeline. Add & reach out also helps you send an introduction right away.',
        hint: 'Click Just add on a provider',
        advanceOn: 'event',
        event: 'contact-added',
        placement: 'top',
      },
    ],
  },

  'referrals-contacts-tab': {
    mode: 'guide',
    hidden: true,
    label: 'Tour your Contacts list',
    href: '/referrals?tab=pipeline',
    audience: 'member',
    summary: 'Every referral partner in one list, with stage, health and details.',
    next: { tourId: 'referrals-pipeline-tab', label: 'Move partners through your Pipeline' },
    steps: [
      {
        selector: '[data-coach="rp-list"]',
        title: 'All your partners in one list',
        body: 'Each row shows the stage, a health dot for how warm the relationship is, and when you last reached out. Find details fills in missing emails for you.',
        hint: 'Press Next',
        advanceOn: 'manual',
        placement: 'top',
      },
      {
        selector: '[data-coach="rp-list-first"]',
        title: 'Open a contact',
        body: 'Click any contact to see their details, notes, activity history and suggested follow-ups.',
        hint: 'Press Next, then click a contact any time',
        advanceOn: 'manual',
        skipIf: '[data-coach="rp-list"][data-empty="true"]',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="rp-tab-pipeline"]',
        title: 'See them by stage',
        body: 'The Pipeline tab shows the same contacts as cards you move from To Contact to Referring.',
        hint: 'Press Finish',
        advanceOn: 'manual',
        placement: 'bottom',
      },
    ],
  },

  'referrals-pipeline-tab': {
    mode: 'guide',
    hidden: true,
    label: 'Move partners through your Pipeline',
    href: '/referrals?tab=pipeline',
    audience: 'member',
    summary: 'Track every relationship from first hello to active referrer.',
    next: { tourId: 'referrals-send-tab', label: 'Tour Send Mail' },
    steps: [
      {
        selector: '[data-coach="rp-board"]',
        title: 'Four stages, left to right',
        body: 'To Contact → Contacted → Warm → Referring. The colored edge on each card shows relationship health: green is strong, red needs attention.',
        hint: 'Press Next',
        advanceOn: 'manual',
        placement: 'top',
      },
      {
        selector: '[data-coach="rp-board-card"]',
        title: 'Move a partner forward',
        body: 'Drag a card to the next column, or open its ⋯ menu and choose Move to. Click the card for notes and follow-ups.',
        hint: 'Press Next when you’ve got it',
        advanceOn: 'manual',
        skipIf: '[data-coach="rp-board"][data-empty="true"]',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="rp-tab-discover"]',
        title: 'Need more partners?',
        body: 'Discover finds real providers near you. Five to ten good relationships is a strong start.',
        hint: 'Press Finish',
        advanceOn: 'manual',
        placement: 'bottom',
      },
    ],
  },

  'referrals-send-tab': {
    mode: 'guide',
    hidden: true,
    label: 'Tour Send Mail',
    href: '/referrals?tab=cards',
    audience: 'member',
    summary: 'Two ways to reach referral partners: email outreach and handwritten cards.',
    next: { tourId: 'referrals-send-email', label: 'Send your first referral email' },
    steps: [
      {
        selector: '[data-coach="sm-sub-email"]',
        title: 'Email',
        body: 'Write an introduction email (AI can draft it), send now or on a schedule, add gentle follow-ups, and read replies in one inbox.',
        hint: 'Press Next',
        advanceOn: 'manual',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="sm-sub-handwritten"]',
        title: 'Handwritten mail',
        body: 'A note card written with a real pen and mailed in an envelope — the introduction partners actually keep on their desk.',
        hint: 'Press Next',
        advanceOn: 'manual',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="sm-guides"]',
        title: 'Want a hands-on walkthrough?',
        body: 'Choose a channel to open its tools and its own Guide me walkthrough. Nothing is sent until you confirm.',
        hint: 'Press Finish',
        advanceOn: 'manual',
        placement: 'bottom',
      },
    ],
  },

  'referrals-send-email': {
    mode: 'guide',
    hidden: true,
    label: 'Send your first referral email',
    href: '/referrals?tab=cards',
    audience: 'member',
    summary: 'Pick a partner, write the email (AI can draft it), preview, choose delivery and send.',
    next: { tourId: 'referrals-handwritten-card', label: 'Send a handwritten card' },
    steps: [
      {
        selector: '[data-coach="sm-sub-email"]',
        title: 'Open Email Outreach',
        body: 'This is where every referral email starts, gets tracked and gets its replies.',
        hint: 'Click Email',
        advanceOn: 'click',
        waitFor: '[data-coach="ot-new-email"]',
        skipIf: '[data-coach="ot-new-email"]',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="ot-new-email"]',
        title: 'Start a new email',
        body: 'The email window walks you through five short steps. Nothing is sent until you press Send at the end.',
        hint: 'Click New email',
        advanceOn: 'click',
        waitFor: '[data-coach="ec-dialog"]',
        skipIf: '[data-coach="ec-dialog"]',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="ec-recipients"]',
        title: 'Choose who gets it',
        body: 'Tick one or more partners. If someone has no email yet, type it in and press Save address.',
        hint: 'Tick a partner, then click Next in the email window',
        advanceOn: 'manual',
        skipIf: '[data-coach="ec-message"]',
        placement: 'top',
      },
      {
        selector: '[data-coach="ec-ai"], [data-coach="ec-message"]',
        title: 'Write your message',
        body: 'Click Write with AI for a ready-to-edit draft, or type your own. Merge fields like the provider’s name fill in for each person.',
        hint: 'Add a subject and message, then click Next',
        advanceOn: 'manual',
        skipIf: '[data-coach="ec-preview"]',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="ec-preview"]',
        title: 'Preview it',
        body: 'Pick Plain or Branded and check how it looks on desktop and phone. Fix anything flagged in red before moving on.',
        hint: 'Looks good? Click Next',
        advanceOn: 'manual',
        skipIf: '[data-coach="ec-delivery"]',
        placement: 'top',
      },
      {
        selector: '[data-coach="ec-delivery"]',
        title: 'Choose how it goes out',
        body: 'Send now, schedule it for business hours, or start a sequence that adds gentle follow-ups and stops when they reply.',
        hint: 'Pick one, then click Next',
        advanceOn: 'manual',
        skipIf: '[data-coach="ec-confirm"]',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="ec-confirm"]',
        title: 'Confirm it’s safe',
        body: 'Tick to confirm you reviewed the message and recipients and that it contains no patient information.',
        hint: 'Tick the confirmation box',
        advanceOn: 'click',
        skipIf: '[data-coach="ec-confirm"][data-checked="true"]',
        placement: 'top',
      },
      {
        selector: '[data-coach="ec-send"]',
        title: 'Send it',
        body: 'Press Send. You can track opens, clicks and replies in the Emails and Inbox tabs.',
        hint: 'Click Send',
        advanceOn: 'event',
        event: 'email-sent',
        placement: 'top',
      },
    ],
  },

  'referrals-handwritten-card': {
    mode: 'guide',
    hidden: true,
    label: 'Send a handwritten card',
    href: '/referrals?tab=cards',
    audience: 'member',
    summary: 'Pick a practice, choose your words and stationery, confirm addresses and send a real pen-and-ink card.',
    steps: [
      {
        selector: '[data-coach="sm-sub-handwritten"]',
        title: 'Open Handwritten mail',
        body: 'Real pen-and-ink note cards, written by a handwriting robot and mailed in an envelope for you.',
        hint: 'Click Handwritten mail',
        advanceOn: 'click',
        waitFor: '[data-coach="pc-steps"]',
        skipIf: '[data-coach="pc-steps"]',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="pc-step-practice"]',
        title: 'Pick the practice',
        body: 'Tick one practice for a personal AI-written message, or several for one shared card. Addresses come later.',
        hint: 'Tick a practice, then click Send a handwritten mail',
        advanceOn: 'manual',
        skipIf: '[data-coach="pc-step-message"]',
        placement: 'top',
      },
      {
        selector: '[data-coach="pc-message-options"]',
        title: 'Choose your words',
        body: 'Start from a warm hello or a referral introduction, write your own, or Personalize with AI. Every message is checked for patient details.',
        hint: 'Pick or write a message, then click Preview my mail',
        advanceOn: 'manual',
        skipIf: '[data-coach="pc-step-stationery"]',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="pc-stationery"]',
        title: 'Pick stationery and handwriting',
        body: 'The preview above updates as you choose the card and pen style.',
        hint: 'Choose a card, then click Confirm addresses',
        advanceOn: 'manual',
        skipIf: '[data-coach="pc-step-address"]',
        placement: 'top',
      },
      {
        selector: '[data-coach="pc-step-address"]',
        title: 'Confirm both addresses',
        body: 'Check the practice’s mailing address and your return address. Edit and save either one here.',
        hint: 'All set? Click Review my mail',
        advanceOn: 'manual',
        skipIf: '[data-coach="pc-step-review"]',
        placement: 'top',
      },
      {
        selector: '[data-coach="pc-approve"]',
        title: 'Approve the card',
        body: 'Read the final preview, then tick to approve the message, recipient and return addresses.',
        hint: 'Tick the approval box',
        advanceOn: 'click',
        skipIf: '[data-coach="pc-approve"][data-checked="true"]',
        placement: 'top',
      },
      {
        selector: '[data-coach="pc-send"]',
        title: 'Send it to be written',
        body: 'Press Send. Your card is written with a real pen and mailed; you’ll see it in Mail history.',
        hint: 'Click Send',
        advanceOn: 'event',
        event: 'card-sent',
        placement: 'top',
      },
    ],
  },

  /*
   * Oct 17, 2026 — every feature surface gets its own Guide me. Guides on
   * paths that already have a main guide are hidden so the Guides index and
   * auto-open still point at the main one.
   */
  'referrals-launcher': {
    mode: 'guide',
    hidden: true,
    label: 'Pick the right referral tool',
    href: '/referrals',
    audience: 'member',
    summary: 'Expand Discover to find partners, or expand Mail Outreach for handwritten mail and email tools.',
    steps: [
      {
        selector: '[data-coach="tl-pipeline"]',
        title: 'Build your referral network',
        body: 'Add referral sources, track where each relationship stands, and get AI help on the next move. Most members start here.',
        hint: 'Press Next',
        advanceOn: 'manual',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="tl-cards"]',
        title: 'Mail Outreach',
        body: 'Expand this card to choose Handwritten mail or Email. Each choice expands its own tools below it and uses your saved contacts.',
        hint: 'Press Next',
        advanceOn: 'manual',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="tl-pipeline"]',
        title: 'Open your referral network',
        body: 'Click the card or Discover referral partners to expand the workspace directly below. Click again to collapse it. Each tool inside has its own Guide me button.',
        hint: 'Click Discover',
        advanceOn: 'click',
        placement: 'bottom',
      },
    ],
  },

  'referrals-follow-ups': {
    mode: 'guide',
    hidden: true,
    label: 'Keep referral partners warm automatically',
    href: '/referrals?tab=follow-ups',
    audience: 'member',
    summary: 'See how automatic follow-up emails work and enroll your first contacts.',
    steps: [
      {
        selector: '[data-coach="fu-stats"]',
        title: 'Your follow-ups at a glance',
        body: 'How many sequences are running, finished and in total.',
        hint: 'Press Next',
        advanceOn: 'manual',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="fu-sequence"]',
        title: 'See the email flow',
        body: 'Open this to see each email in the sequence and the day it goes out.',
        hint: 'Press Next',
        advanceOn: 'manual',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="fu-filter"]',
        title: 'Filter by status',
        body: 'Show only active, paused, completed or cancelled sequences. You can pause or stop any of them below.',
        hint: 'Press Next',
        advanceOn: 'manual',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="fu-enroll"]',
        title: 'Enroll contacts',
        body: 'Click Enroll Contacts and pick the referral contacts who should get the sequence. Emails then go out on schedule.',
        hint: 'Press Next to finish, then click Enroll Contacts',
        advanceOn: 'manual',
        placement: 'bottom',
      },
    ],
  },

  'listings-smart-rotation': {
    mode: 'guide',
    hidden: true,
    label: 'Set up Smart Rotation',
    href: '/listings',
    audience: 'member',
    summary: 'Learn how Smart Rotation moves your listing areas toward the ZIP codes where patients search.',
    steps: [
      {
        selector: '[data-coach="dl-tab-rotation"]',
        title: 'Open Smart Rotation',
        body: 'Smart Rotation lives next to your Directories.',
        hint: 'Click Smart Rotation',
        advanceOn: 'click',
        waitFor: '[data-coach="sr-intro"]',
        skipIf: '[data-coach="sr-intro"]',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="sr-intro"]',
        title: 'What it does',
        body: 'Your Psychology Today listing areas move toward ZIP codes where patients are searching and few NPs are listed. One change per cycle, and your results decide what stays.',
        hint: 'Press Next',
        advanceOn: 'manual',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="sr-main"]',
        title: 'Set it up, then watch results',
        body: 'New here? Answer three short questions. Once it’s set up, this area shows your current listing areas, the ZIP codes being tested and the results of each cycle.',
        hint: 'Press Next to finish',
        advanceOn: 'manual',
        placement: 'top',
      },
    ],
  },

  'reviews-reply': {
    mode: 'guide',
    hidden: true,
    label: 'Reply to a review',
    href: '/reviews',
    audience: 'member',
    summary: 'Paste a review and get a HIPAA-aware reply you can post back.',
    steps: [
      {
        selector: '[data-coach="tl-reply"]',
        title: 'Open Reply to a review',
        body: 'This tool drafts a reply that never confirms someone is your patient.',
        hint: 'Click Reply to a review I received',
        advanceOn: 'click',
        waitFor: '[data-coach="rr-rating"]',
        skipIf: '[data-coach="rr-rating"]',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="rr-rating"]',
        title: 'Match the star rating',
        body: 'Pick the stars the reviewer gave so the tone fits.',
        hint: 'Pick the stars, then press Next',
        advanceOn: 'manual',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="rr-platform"]',
        title: 'Where was it posted?',
        body: 'Google, Yelp, Healthgrades or somewhere else.',
        hint: 'Pick the platform, then press Next',
        advanceOn: 'manual',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="rr-text"]',
        title: 'Paste the review',
        body: 'Copy the review from the site and paste it here.',
        hint: 'Paste the review, then press Next',
        advanceOn: 'manual',
        placement: 'top',
      },
      {
        selector: '[data-coach="rr-generate"]',
        title: 'Draft the reply',
        body: 'We write a short, compliant reply in your voice.',
        hint: 'Click Generate HIPAA-Compliant Response',
        advanceOn: 'click',
        waitFor: '[data-coach="rr-copy"]',
        placement: 'top',
      },
      {
        selector: '[data-coach="rr-copy"]',
        title: 'Check it, copy it, post it',
        body: 'Read the draft, copy it and paste it as your reply on the review site.',
        hint: 'Click Copy Response',
        advanceOn: 'click',
        placement: 'top',
      },
    ],
  },

  'reviews-feedback': {
    mode: 'guide',
    hidden: true,
    label: 'Collect private feedback',
    href: '/reviews',
    audience: 'member',
    summary: 'Share a feedback survey link that still shows every patient your Google review option.',
    steps: [
      {
        selector: '[data-coach="tl-feedback"]',
        title: 'Open Collect private feedback',
        body: 'A survey link you can text or email to patients.',
        hint: 'Click Collect private feedback first',
        advanceOn: 'click',
        waitFor: '[data-coach="rv-feedback-card"]',
        skipIf: '[data-coach="rv-feedback-card"]',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="rv-feedback-card"]',
        title: 'Your survey link',
        body: 'Everyone who answers still sees your Google review option, so it stays within Google and FTC rules.',
        hint: 'Press Next',
        advanceOn: 'manual',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="rv-feedback-action"]',
        title: 'Copy and share it',
        body: 'Copy the link and send it after a good session. No link yet? Set up your website first and it appears here.',
        hint: 'Press Next to finish',
        advanceOn: 'manual',
        placement: 'bottom',
      },
    ],
  },

  /** GUIDE — Where Patients Come From: log the first new patient's source. */
  'lead-attribution-first-patient': {
    mode: 'guide',
    label: 'Log where a new patient came from',
    href: '/lead-attribution',
    audience: 'member',
    summary: 'Record how one new patient found you so you can see which channels really work.',
    steps: [
      {
        selector: '[data-coach="la-record"]',
        title: 'Record a new patient',
        body: 'Each time someone books, log how they found you. It takes about 10 seconds.',
        hint: 'Click Record Patient',
        advanceOn: 'click',
        waitFor: '[data-coach="la-modal"]',
        skipIf: '[data-coach="la-modal"]',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="la-channels"]',
        title: 'How did they find you?',
        body: 'Pick one channel, like a referral partner, Psychology Today, Google or your website. Use initials only, never a full name.',
        hint: 'Pick a channel, then press Next',
        advanceOn: 'manual',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="la-save"]',
        title: 'Save it',
        body: 'The other fields are optional. Save to add this patient to your channel numbers.',
        hint: 'Click Record Patient',
        advanceOn: 'event',
        event: 'patient-recorded',
        placement: 'top',
      },
      {
        selector: '[data-coach="la-performance"]',
        title: 'See what’s working',
        body: 'Each channel’s patients and value add up here, so you know where to spend your time.',
        hint: 'Press Next to finish',
        advanceOn: 'manual',
        placement: 'top',
      },
    ],
  },

  /** GUIDE — Market Intelligence: run the first local market analysis. */
  'market-intel-search': {
    mode: 'guide',
    label: 'Analyze your local market',
    href: '/market-intelligence',
    audience: 'member',
    summary: 'Look up a ZIP code to see nearby providers and how competitive your area is.',
    steps: [
      {
        selector: '[data-coach="mi-zip"]',
        title: 'Enter a ZIP code',
        body: 'Use your office ZIP, or one you are thinking of serving. Adjust the radius if you like.',
        hint: 'Type a ZIP code, then press Next',
        advanceOn: 'manual',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="mi-analyze"]',
        title: 'Run the analysis',
        body: 'We look up providers and competition around that ZIP code.',
        hint: 'Click Analyze',
        advanceOn: 'click',
        waitFor: '[data-coach="mi-results"]',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="mi-results"]',
        title: 'Read your market snapshot',
        body: 'Totals at the top, then how much opportunity the area has.',
        hint: 'Press Next',
        advanceOn: 'manual',
        placement: 'top',
      },
      {
        selector: '[data-coach="mi-providers"]',
        title: 'Nearby providers',
        body: 'Practitioners in this area who could become referral partners.',
        hint: 'Press Next to finish',
        advanceOn: 'manual',
        placement: 'top',
      },
    ],
  },

  /** GUIDE — Growth Academy: find and open the first course. */
  'academy-first-course': {
    mode: 'guide',
    label: 'Start your first course',
    href: '/learning',
    audience: 'member',
    summary: 'See how the Growth Academy is organized and open a course.',
    steps: [
      {
        selector: '[data-coach="ac-tabs"]',
        title: 'Four ways to learn',
        body: 'Courses for step-by-step lessons, Quick Wins for 5-minute tasks, Journey Map for your path, and Review to keep what you learned.',
        hint: 'Press Next',
        advanceOn: 'manual',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="ac-tab-courses"]',
        title: 'Open Courses',
        body: 'All courses are listed here.',
        hint: 'Click Courses',
        advanceOn: 'click',
        waitFor: '[data-coach="ac-first-course"]',
        skipIf: '[data-coach="ac-first-course"]',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="ac-first-course"]',
        title: 'Pick a course',
        body: 'Each course is a few short lessons. Click any course to start; your progress is saved.',
        hint: 'Press Next to finish, then click a course',
        advanceOn: 'manual',
        placement: 'top',
      },
    ],
  },

  /** GUIDE — Settings: profile, guided tutorials and notifications. */
  'settings-tour': {
    mode: 'guide',
    label: 'Set up your profile and preferences',
    href: '/settings',
    audience: 'member',
    summary: 'Save your practice profile, choose guided tutorials and pick your emails.',
    steps: [
      {
        selector: '[data-coach="st-tabs"]',
        title: 'Your settings',
        body: 'Practice Profile, Account, Notifications and Subscription each have their own tab.',
        hint: 'Press Next',
        advanceOn: 'manual',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="st-tab-profile"]',
        title: 'Open Practice Profile',
        body: 'A summary of your saved practice details.',
        hint: 'Click Practice Profile',
        advanceOn: 'click',
        waitFor: '[data-coach="st-profile-save"]',
        skipIf: '[data-coach="st-profile-save"]',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="st-profile-save"]',
        title: 'Edit in one place',
        body: 'Practice details are edited in one editor. Use Edit practice information to change them; your website, referrals and listings all read from it.',
        hint: 'Press Next',
        advanceOn: 'manual',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="st-tab-account"]',
        title: 'Open Account',
        body: 'Your name, sign out and guided tutorials.',
        hint: 'Click Account',
        advanceOn: 'click',
        waitFor: '[data-coach="st-auto-guides"]',
        skipIf: '[data-coach="st-auto-guides"]',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="st-auto-guides"]',
        title: 'Guided tutorials',
        body: 'Turn automatic walkthroughs on or off. Every page keeps its Guide me button either way.',
        hint: 'Press Next',
        advanceOn: 'manual',
        placement: 'top',
      },
      {
        selector: '[data-coach="st-tab-notifications"]',
        title: 'Choose your emails',
        body: 'Open Notifications to pick which updates we email you.',
        hint: 'Press Next to finish',
        advanceOn: 'manual',
        placement: 'bottom',
      },
    ],
  },

  /** GUIDE — Card Orders: track handwritten cards and credits (button-only). */
  'card-orders-track': {
    mode: 'guide',
    hidden: true,
    label: 'Track your card orders and credits',
    href: '/card-orders',
    audience: 'member',
    summary: 'See where each handwritten card is and how many credits you have left.',
    steps: [
      {
        selector: '[data-coach="co-header"]',
        title: 'Your orders and credits',
        body: 'Your credit balance sits in the top corner. Each handwritten card uses credits.',
        hint: 'Press Next',
        advanceOn: 'manual',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="co-stats"]',
        title: 'Your card totals',
        body: 'Total orders, premium and smart cards, and how many have been delivered.',
        hint: 'Press Next',
        advanceOn: 'manual',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="co-tabs"]',
        title: 'Orders and Credits',
        body: 'Orders shows each card as it is written and mailed. Credits is where you buy more.',
        hint: 'Press Next to finish',
        advanceOn: 'manual',
        placement: 'bottom',
      },
    ],
  },

  /** GUIDE — Template Library: find, auto-fill and copy a template (button-only). */
  'templates-use': {
    mode: 'guide',
    hidden: true,
    label: 'Use an outreach template',
    href: '/templates',
    audience: 'member',
    summary: 'Find a template, fill it with your details and copy it into an email.',
    steps: [
      {
        selector: '[data-coach="tp-autofill"]',
        title: 'Auto-fill with your details',
        body: 'Add the recipient name here if you know it. Templates fill in your name, specialties, insurance and contact info from your profile.',
        hint: 'Press Next',
        advanceOn: 'manual',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="tp-search"]',
        title: 'Find a template',
        body: 'Search by keyword or pick a category: emails, letters, scripts and checklists.',
        hint: 'Press Next',
        advanceOn: 'manual',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="tp-list"]',
        title: 'Use it',
        body: 'The magic wand fills a template with your details, Expand shows the full text, and the copy icon puts it on your clipboard.',
        hint: 'Press Next to finish',
        advanceOn: 'manual',
        placement: 'top',
      },
    ],
  },

  /** GUIDE — Playbook: read a tool guide and try it (button-only). */
  'growth-guide-read': {
    mode: 'guide',
    hidden: true,
    label: 'Read your first Playbook guide',
    href: '/growth-guide',
    audience: 'member',
    summary: 'Open a tool guide, see how it works, then try the tool.',
    steps: [
      {
        selector: '[data-coach="gg-progress"]',
        title: 'Your progress',
        body: 'Shows how many tool guides you have reviewed.',
        hint: 'Press Next',
        advanceOn: 'manual',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="gg-first"]',
        title: 'Open a guide',
        body: 'Each guide explains why the tool matters and walks through the steps.',
        hint: 'Click this guide',
        advanceOn: 'click',
        waitFor: '[data-coach="gg-actions"]',
        skipIf: '[data-coach="gg-actions"]',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="gg-actions"]',
        title: 'Try it or mark it reviewed',
        body: 'Try It Now opens the tool. Mark as Reviewed adds it to your progress.',
        hint: 'Press Next to finish',
        advanceOn: 'manual',
        placement: 'top',
      },
    ],
  },

  /** GUIDE — Grow My Practice: your personal growth path (button-only). */
  'grow-journey-tour': {
    mode: 'guide',
    hidden: true,
    label: 'Follow your growth path',
    href: '/grow',
    audience: 'member',
    summary: 'See your progress, set your goal and take the next step.',
    steps: [
      {
        selector: '[data-coach="gj-header"]',
        title: 'Your growth path',
        body: 'The bar shows how many of the 5 steps you have mastered and how many lessons you have done.',
        hint: 'Press Next',
        advanceOn: 'manual',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="gj-goal"]',
        title: 'Set your goal',
        body: 'Click your goal to change it. Your path reorders to match.',
        hint: 'Press Next',
        advanceOn: 'manual',
        placement: 'bottom',
      },
      {
        selector: '[data-coach="gj-steps"]',
        title: 'Take the next step',
        body: 'Do one step at a time: learn it, then put it live. The highlighted card is your next move.',
        hint: 'Press Next to finish',
        advanceOn: 'manual',
        placement: 'top',
      },
    ],
  },
};

export function hasCoachTour(tourId: string): boolean {
  const cfg = COACH_TOURS[tourId];
  return !!cfg && cfg.steps.length > 0;
}

const doneKey = (id: string) => `coach_tour_${id}_done`;
const START_EVENT = 'coach-tour:start';
/** Fired on window (detail: { tourId }) whenever a tour/guide actually begins — by button, deep link or auto-open. */
export const COACH_BEGIN_EVENT = 'coach-tour:begin';

const GUIDE_CONFETTI_COLORS = ['#23864f', '#1c6d41', '#f59e0b', '#10b981', '#ffffff'];

/** Explosion burst shown every time a Guide me walkthrough opens. */
function guideConfetti() {
  if (typeof window === 'undefined') return;
  void fireConfetti({ particleCount: 160, spread: 360, startVelocity: 45, ticks: 90, gravity: 0.9, scalar: 1, origin: { x: 0.5, y: 0.45 }, colors: GUIDE_CONFETTI_COLORS });
  window.setTimeout(() => {
    void fireConfetti({ particleCount: 90, spread: 120, startVelocity: 55, ticks: 90, origin: { x: 0.5, y: 0.6 }, colors: GUIDE_CONFETTI_COLORS });
  }, 180);
}

/** Imperatively (re)start a coach tour from anywhere (e.g. a launcher button). */
export function startCoachTour(tourId: string) {
  try {
    localStorage.removeItem(doneKey(tourId));
  } catch {
    /* ignore */
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(START_EVENT, { detail: { tourId } }));
  }
}

const COACH_EVENT = 'coach-tour:event';
const VOICE_KEY = 'coach_tour_voice';

/**
 * Report a real success from anywhere in the app (e.g. after an API call
 * resolves). Guide-mode steps with `advanceOn: 'event'` listen for this.
 */
export function emitCoachEvent(name: string) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(COACH_EVENT, { detail: { name } }));
}

/** Deep link that auto-starts a guide on its page (optionally at a step). */
export function guideHref(tourId: string, stepIndex?: number): string {
  const cfg = COACH_TOURS[tourId];
  const [base, hash] = (cfg?.href ?? '/dashboard').split('#');
  const sep = base.includes('?') ? '&' : '?';
  return `${base}${sep}guide=${encodeURIComponent(tourId)}${typeof stepIndex === 'number' && stepIndex > 0 ? `&step=${stepIndex}` : ''}${hash ? `#${hash}` : ''}`;
}

/** Guides for the Guides index: member-facing, not hidden, registered order. */
export function listGuides(audience: 'member' | 'team' = 'member') {
  return Object.entries(COACH_TOURS)
    .filter(([, c]) => c.mode === 'guide' && !c.hidden && (c.audience ?? 'member') === audience && !!c.href)
    .map(([tourId, c]) => ({
      tourId,
      label: c.label ?? tourId,
      href: c.href as string,
      summary: c.summary ?? '',
      steps: c.steps.length,
    }));
}

/** The member guide that lives on a given path (e.g. '/reviews' → reviews-first-request), if any. */
export function guideForPath(href: string | null | undefined) {
  if (!href) return null;
  const guides = listGuides('member');
  const path = href.split(/[?#]/)[0];
  const hash = href.split('#')[1];
  if (hash) {
    const exact = guides.find(g => g.href.split(/[?#]/)[0] === path && g.href.split('#')[1] === hash);
    if (exact) return exact;
  }
  return guides.find(g => g.href.split('?')[0] === path) ?? null;
}

/**
 * "Go to <section>" target that opens that section's Guide me walkthrough as
 * soon as the page loads. Sections without a member guide keep the plain href.
 */
export function guidedHref(href: string): string {
  const g = guideForPath(href);
  if (!g) return href;
  if (!href.includes('?') && !href.includes('#')) return guideHref(g.tourId);
  const [beforeHash, hash] = href.split('#');
  const [path, query] = beforeHash.split('?');
  const params = new URLSearchParams(query ?? '');
  params.set('guide', g.tourId);
  return `${path}?${params.toString()}${hash ? `#${hash}` : ''}`;
}

/**
 * Companion for "Go to" clicks: when the member is already on that section a
 * navigation would not remount the page, so start its guide in place instead.
 * Returns true when it did (the caller should then skip navigating).
 */
export function startGuideHere(href: string): boolean {
  if (typeof window === 'undefined') return false;
  const g = guideForPath(href);
  if (!g || window.location.pathname !== href.split(/[?#]/)[0]) return false;
  startCoachTour(g.tourId);
  return true;
}

type GuideStatus = 'started' | 'completed' | 'stopped';

/** Persist guide progress server-side (fire-and-forget) + analytics event. */
function recordGuide(tourId: string, action: string, stepIndex: number, status?: GuideStatus) {
  trackEvent('guide', action, { tourId, step: stepIndex });
  if (!status) return;
  noteGuideProgress(tourId, stepIndex, status);
  try {
    fetch('/api/guides/progress', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tourId, stepIndex, status }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    /* ignore */
  }
}

/** Open the member support chat with context about where the user is stuck. */
function askForHelp(label: string | undefined, stepTitle: string) {
  if (typeof window === 'undefined') return;
  const message = `I'm stuck on the guide “${label ?? 'walkthrough'}” at the step “${stepTitle}” (${window.location.pathname}). Can you help?`;
  window.dispatchEvent(new CustomEvent('np:open-support', { detail: { message } }));
}

function voiceEnabled(): boolean {
  try {
    return localStorage.getItem(VOICE_KEY) === '1';
  } catch {
    return false;
  }
}

// Tracks the active Piper audio element (if any) and a token so a newer speak()
// call supersedes an in-flight fetch from an older one.
let piperAudio: HTMLAudioElement | null = null;
let speakToken = 0;
// Remembers whether the Piper proxy is available so we don't keep retrying it
// once it's clearly not configured (503) in this session.
let piperAvailable: boolean | null = null;

function browserSpeak(text: string) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 1;
    u.pitch = 1;
    window.speechSynthesis.speak(u);
  } catch {
    /* ignore */
  }
}

function speak(text: string) {
  if (typeof window === 'undefined') return;
  stopSpeaking();
  const token = ++speakToken;

  // If we already know Piper isn't configured, go straight to the browser voice.
  if (piperAvailable === false) {
    browserSpeak(text);
    return;
  }

  (async () => {
    try {
      const res = await fetch('/api/guide-voice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });
      if (token !== speakToken) return; // superseded by a newer speak()
      if (res.status === 503) {
        piperAvailable = false;
        browserSpeak(text);
        return;
      }
      if (!res.ok) {
        browserSpeak(text);
        return;
      }
      const data = await res.json();
      if (token !== speakToken) return;
      if (!data?.url) {
        browserSpeak(text);
        return;
      }
      piperAvailable = true;
      const audio = new Audio(data.url);
      piperAudio = audio;
      audio.onerror = () => {
        if (token !== speakToken) return;
        browserSpeak(text);
      };
      audio.play().catch(() => {
        if (token !== speakToken) return;
        browserSpeak(text);
      });
    } catch {
      if (token !== speakToken) return;
      browserSpeak(text);
    }
  })();
}

function stopSpeaking() {
  speakToken++;
  if (piperAudio) {
    try {
      piperAudio.pause();
      piperAudio.currentTime = 0;
    } catch {
      /* ignore */
    }
    piperAudio = null;
  }
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    /* ignore */
  }
}

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

function isMobile() {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(max-width: 640px)').matches;
}

// ---- Collision-aware card placement ------------------------------------------
// The step card must never sit on top of the highlighted control or the buttons
// the user needs next (wizard Back / Next / Send footers, other controls).
/** Hard keep-clear zones: wizard footers and primary step buttons. */
const KEEP_CLEAR =
  '[data-coach-keepclear], [data-coach="ec-next"], [data-coach="ec-send"], [data-coach="pc-next"], [data-coach="pc-send"]';
/** Any visible interactive control — avoided whenever possible. */
const CONTROLS =
  'button, a[href], input:not([type="hidden"]), select, textarea, summary, label, [role="button"], [role="checkbox"], [role="radio"], [role="tab"], [role="switch"], [role="combobox"]';
const W_KEEP = 1000;
const W_CONTROL = 200;
const W_TARGET = 20;
const EDGE = 8;

interface Obstacle {
  r: Rect;
  w: number;
}

function overlapArea(a: Rect, b: Rect): number {
  const x = Math.min(a.left + a.width, b.left + b.width) - Math.max(a.left, b.left);
  const y = Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top);
  return x > 0 && y > 0 ? x * y : 0;
}

function rectGap(a: Rect, b: Rect): number {
  const dx = Math.max(0, b.left - (a.left + a.width), a.left - (b.left + b.width));
  const dy = Math.max(0, b.top - (a.top + a.height), a.top - (b.top + b.height));
  return Math.hypot(dx, dy);
}

/** Visible things the card should not cover, weighted by importance. */
function collectObstacles(target: Rect | null, targetPad: number, extra?: string): Obstacle[] {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const out: Obstacle[] = [];
  const add = (sel: string, w: number, limit: number) => {
    let nodes: HTMLElement[] = [];
    try {
      nodes = Array.from(document.querySelectorAll<HTMLElement>(sel));
    } catch {
      return;
    }
    let n = 0;
    for (const el of nodes) {
      if (n >= limit) break;
      // Our own overlay, and anything inert behind an open modal, doesn't count.
      if (el.closest('[data-coach-tour-root], [aria-hidden="true"], [inert]')) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      if (r.bottom <= 0 || r.top >= vh || r.right <= 0 || r.left >= vw) continue;
      n++;
      out.push({ r: { top: r.top - 4, left: r.left - 4, width: r.width + 8, height: r.height + 8 }, w });
    }
  };
  add(extra ? `${KEEP_CLEAR}, ${extra}` : KEEP_CLEAR, W_KEEP, 60);
  add(CONTROLS, W_CONTROL, 400);
  if (target) {
    out.push({
      r: {
        top: target.top - targetPad,
        left: target.left - targetPad,
        width: target.width + targetPad * 2,
        height: target.height + targetPad * 2,
      },
      w: W_TARGET,
    });
  }
  return out;
}

function obstacleScore(c: Rect, obstacles: Obstacle[]): number {
  let s = 0;
  for (const o of obstacles) s += overlapArea(c, o.r) * o.w;
  return s;
}

/**
 * First candidate (in preference order) that is fully on screen and covers
 * nothing; otherwise the spot with the least weighted overlap (keep-clear
 * buttons > other controls > target), nudged toward the target.
 */
function pickSpot(candidates: Rect[], obstacles: Obstacle[], target: Rect | null): Rect {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const onScreen = (c: Rect) =>
    c.top >= EDGE && c.left >= EDGE && c.top + c.height <= vh - EDGE && c.left + c.width <= vw - EDGE;
  let best: Rect | null = null;
  let bestScore = Infinity;
  for (const c of candidates) {
    if (!onScreen(c)) continue;
    const s = obstacleScore(c, obstacles);
    if (s === 0) return c;
    const total = s + (target ? rectGap(c, target) * 150 : 0);
    if (total < bestScore) {
      bestScore = total;
      best = c;
    }
  }
  return best ?? candidates[candidates.length - 1];
}

/** Evenly spaced on-screen spots, used when nothing near the target is clear. */
function gridSpots(cardW: number, cardH: number): Rect[] {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const maxL = Math.max(EDGE, vw - cardW - EDGE);
  const maxT = Math.max(EDGE, vh - cardH - EDGE);
  const out: Rect[] = [];
  // Right side first (away from the sidebar), bottom then top rows.
  const cols = [maxL, EDGE, EDGE + (maxL - EDGE) * 0.75, EDGE + (maxL - EDGE) * 0.25, EDGE + (maxL - EDGE) * 0.5];
  const rows = [maxT, EDGE, EDGE + (maxT - EDGE) * 0.5, EDGE + (maxT - EDGE) * 0.25, EDGE + (maxT - EDGE) * 0.75];
  for (const t of rows) for (const l of cols) out.push({ top: t, left: l, width: cardW, height: cardH });
  return out;
}

/** Mobile / full-width sheet: dock at the bottom unless the top covers less. */
function pickSheetEdge(cardH: number, obstacles: Obstacle[], width?: number): 'top' | 'bottom' {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const w = width ?? vw - 24;
  const left = (vw - w) / 2;
  const bottom: Rect = { top: vh - 12 - cardH, left, width: w, height: cardH };
  const top: Rect = { top: 12, left, width: w, height: cardH };
  return obstacleScore(top, obstacles) < obstacleScore(bottom, obstacles) ? 'top' : 'bottom';
}

/**
 * Public entry point. When GUIDE_MODE is not 'tour' the original element-anchored
 * floating coach tour (and its read-aloud) is fully disabled — the stationary
 * GuideDrawer takes over. GUIDE_MODE is a build-time constant, so this wrapper
 * never calls hooks conditionally.
 */
export function CoachTour(props: {
  tourId: string;
  autoStart?: boolean;
  allowAutoGuide?: boolean;
}) {
  if (GUIDE_MODE !== 'tour') return null;
  return <CoachTourImpl {...props} />;
}

function CoachTourImpl({
  tourId,
  autoStart = false,
  allowAutoGuide = true,
}: {
  tourId: string;
  autoStart?: boolean;
  allowAutoGuide?: boolean;
}) {
  const config = COACH_TOURS[tourId];
  const isGuide = config?.mode === 'guide';
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [active, setActive] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const [cardPlacement, setCardPlacement] = useState<'top' | 'bottom' | 'sheet'>('bottom');
  const [cardStyle, setCardStyle] = useState<React.CSSProperties>({});
  // Sheet / completion card dock edge — flips to the top when the bottom has buttons.
  const [sheetEdge, setSheetEdge] = useState<'top' | 'bottom'>('bottom');
  // Guide-mode state
  const [phase, setPhase] = useState<'point' | 'waiting' | 'done' | 'complete'>('point');
  const [waitingLong, setWaitingLong] = useState(false);
  const [voiceOn, setVoiceOn] = useState(false);

  const cardRef = useRef<HTMLDivElement | null>(null);
  const prevFocus = useRef<HTMLElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const stepRef = useRef(0);
  const phaseRef = useRef<'point' | 'waiting' | 'done' | 'complete'>('point');
  stepRef.current = stepIndex;
  phaseRef.current = phase;

  const steps = config?.steps ?? [];
  const total = steps.length;
  const step = steps[stepIndex];

  useEffect(() => {
    setMounted(true);
    setVoiceOn(voiceEnabled());
  }, []);

  const PAD = 8;

  const findTarget = useCallback(
    (idx: number): HTMLElement | null => {
      const s = steps[idx];
      if (!s) return null;
      return document.querySelector<HTMLElement>(s.selector);
    },
    [steps]
  );

  // In guide mode a step is "already done" when its skipIf selector exists.
  const isSkippable = useCallback(
    (idx: number): boolean => {
      const s = steps[idx];
      if (!isGuide || !s?.skipIf) return false;
      return !!document.querySelector(s.skipIf);
    },
    [steps, isGuide]
  );

  // Find the next step index (>= from) that should be shown.
  //  - tour mode : the target must exist in the DOM.
  //  - guide mode: skip already-completed steps; a missing target is allowed
  //                (we wait for it to appear) as long as the step isn't done.
  const nextExisting = useCallback(
    (from: number): number => {
      for (let i = from; i < total; i++) {
        if (isGuide) {
          if (!isSkippable(i)) return i;
        } else if (findTarget(i)) {
          return i;
        }
      }
      return -1;
    },
    [findTarget, isSkippable, total, isGuide]
  );

  const measure = useCallback(() => {
    const el = findTarget(stepIndex);
    if (!el) {
      setRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    setRect((prev) =>
      prev &&
      prev.top === r.top &&
      prev.left === r.left &&
      prev.width === r.width &&
      prev.height === r.height
        ? prev
        : { top: r.top, left: r.left, width: r.width, height: r.height }
    );
  }, [findTarget, stepIndex]);

  // Position the tooltip card so it never covers the target or the buttons the
  // user needs (wizard footers, other controls). Re-run on every guide tick.
  const lastPos = useRef('');
  const positionCard = useCallback(() => {
    if (typeof window === 'undefined') return;
    const cardEl = cardRef.current;
    const vh = window.innerHeight;
    const vw = window.innerWidth;

    // Completion card / mobile sheet: pick the dock edge only.
    if (phase === 'complete' || isMobile()) {
      const obstacles = collectObstacles(phase === 'complete' ? null : rect, PAD + 4, step?.avoid);
      const h = phase === 'complete' ? 230 : cardEl?.offsetHeight || 180;
      const edge = pickSheetEdge(h, obstacles, isMobile() ? undefined : Math.min(380, vw - 24));
      const key = `sheet:${edge}`;
      if (key !== lastPos.current) {
        lastPos.current = key;
        setSheetEdge(edge);
        if (phase !== 'complete') {
          setCardPlacement('sheet');
          setCardStyle({});
        }
      }
      return;
    }

    const cardW = Math.min(340, vw - EDGE * 2);
    const cardH = cardEl?.offsetHeight || 180;
    const obstacles = collectObstacles(rect, PAD + 4, step?.avoid);
    const candidates: Rect[] = [];
    let pref: 'top' | 'bottom' = 'bottom';

    if (rect) {
      const gap = isGuide ? 44 : 14; // leave room for the pointer in guide mode
      const spaceBelow = vh - (rect.top + rect.height);
      const spaceAbove = rect.top;
      const p = step?.placement ?? 'auto';
      if (p === 'top') pref = spaceAbove > cardH + gap ? 'top' : 'bottom';
      else if (p === 'bottom') pref = spaceBelow > cardH + gap ? 'bottom' : 'top';
      else pref = spaceBelow >= spaceAbove ? 'bottom' : 'top';

      const clampL = (l: number) => Math.max(EDGE, Math.min(l, vw - cardW - EDGE));
      const lefts = Array.from(
        new Set(
          [
            rect.left + rect.width / 2 - cardW / 2,
            rect.left,
            rect.left + rect.width - cardW,
            EDGE,
            vw - cardW - EDGE,
            (vw - cardW) / 2,
          ].map((l) => Math.round(clampL(l)))
        )
      );
      const side = (s: 'top' | 'bottom') => {
        for (const extra of [0, 70, 140]) {
          const top = s === 'bottom' ? rect.top + rect.height + gap + extra : rect.top - cardH - gap - extra;
          for (const left of lefts) candidates.push({ top, left, width: cardW, height: cardH });
        }
      };
      side(pref);
      side(pref === 'bottom' ? 'top' : 'bottom');
      // Beside the target (wide screens / tall targets).
      const tops = [rect.top, rect.top + rect.height / 2 - cardH / 2, rect.top + rect.height - cardH].map((t) =>
        Math.round(Math.max(EDGE, Math.min(t, vh - cardH - EDGE)))
      );
      for (const top of tops) {
        candidates.push({ top, left: rect.left + rect.width + gap, width: cardW, height: cardH });
        candidates.push({ top, left: rect.left - cardW - gap, width: cardW, height: cardH });
      }
    }
    candidates.push(...gridSpots(cardW, cardH));

    const spot = pickSpot(candidates, obstacles, rect);
    const top = Math.round(spot.top);
    const left = Math.round(spot.left);
    const place: 'top' | 'bottom' = rect && top + cardH <= rect.top ? 'top' : 'bottom';
    const key = `${place}:${top}:${left}:${cardW}`;
    if (key === lastPos.current) return;
    lastPos.current = key;
    setCardPlacement(place);
    setCardStyle({ top, left, width: cardW });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rect, step, isGuide, phase]);
  const positionRef = useRef(positionCard);
  positionRef.current = positionCard;
  const lastPosAt = useRef(0);

  // Re-measure on scroll / resize (rAF-throttled) while active. Throttle, never
  // cancel-and-reschedule: a constant stream of events would otherwise starve
  // the measurement and leave the card positioned from a stale rect.
  const measureRef = useRef(measure);
  measureRef.current = measure;
  const scheduleMeasure = useCallback(() => {
    if (rafRef.current) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      measureRef.current();
      // Buttons/dialogs can appear without the target moving: re-check the
      // card's spot too (at most ~4x a second).
      const now = Date.now();
      if (now - lastPosAt.current > 250) {
        lastPosAt.current = now;
        positionRef.current();
      }
    });
  }, []);
  useEffect(() => {
    if (!active) return;
    window.addEventListener('scroll', scheduleMeasure, true);
    window.addEventListener('resize', scheduleMeasure);
    return () => {
      window.removeEventListener('scroll', scheduleMeasure, true);
      window.removeEventListener('resize', scheduleMeasure);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    };
  }, [active, scheduleMeasure]);

  // Guide mode: the page re-renders under us (tabs switch, results load), so
  // keep re-measuring the target on a light interval and via DOM mutations.
  useEffect(() => {
    if (!active || !isGuide || phase === 'complete') return;
    const iv = setInterval(scheduleMeasure, 400);
    // Ignore our own overlay (the animated pointer mutates every frame).
    const mo = new MutationObserver((records) => {
      for (const r of records) {
        const n = r.target instanceof Element ? r.target : r.target.parentElement;
        if (!n?.closest('[data-coach-tour-root]')) {
          scheduleMeasure();
          return;
        }
      }
    });
    mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'data-state', 'disabled'] });
    return () => {
      clearInterval(iv);
      mo.disconnect();
    };
  }, [active, isGuide, phase, scheduleMeasure]);

  // When the step changes: scroll target into view, then measure.
  useEffect(() => {
    if (!active) return;
    setPhase('point');
    setWaitingLong(false);
    const cur = steps[stepIndex];
    // Cross-page step: hop to its page and resume there via the deep link.
    if (isGuide && cur?.href && window.location.pathname !== cur.href) {
      recordGuide(tourId, 'guide_step', stepIndex, 'started');
      setActive(false);
      setRect(null);
      router.push(guideHref(tourId, stepIndex));
      return;
    }
    if (isGuide) recordGuide(tourId, 'guide_step', stepIndex, 'started');
    const el = findTarget(stepIndex);
    if (!el) {
      if (isGuide) {
        // Wait for the control to appear; measure loop above handles it.
        setRect(null);
        return;
      }
      // Try to advance to a step that exists; if none, end.
      const nxt = nextExisting(stepIndex + 1);
      if (nxt === -1) finish();
      else setStepIndex(nxt);
      return;
    }
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const t = setTimeout(() => {
      measure();
      positionRef.current();
    }, 320);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, stepIndex]);

  // Guide mode: if the target shows up later, scroll it into view once.
  const scrolledFor = useRef<number>(-1);
  useEffect(() => {
    if (!active || !isGuide || !rect) return;
    if (scrolledFor.current === stepIndex) return;
    scrolledFor.current = stepIndex;
    findTarget(stepIndex)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [active, isGuide, rect, stepIndex, findTarget]);

  // Read the step aloud (opt-in).
  useEffect(() => {
    if (!active || !voiceOn) return;
    if (phase === 'complete') {
      speak('Nice work. You finished the guide.');
      return;
    }
    if (!step || phase !== 'point') return;
    speak(`${step.title}. ${step.body}${isGuide && step.hint ? ` ${step.hint}.` : ''}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, voiceOn, stepIndex, phase]);

  // Recompute card position after rect updates / layout.
  useLayoutEffect(() => {
    positionCard();
  }, [positionCard]);

  // Focus management + Escape handling.
  useEffect(() => {
    if (!active) return;
    prevFocus.current = document.activeElement as HTMLElement | null;
    // In guide mode the user must keep working in the page, so don't steal focus.
    const t = isGuide ? null : setTimeout(() => cardRef.current?.focus(), 340);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      // Mid-guide, Escape is easy to hit by accident — confirm before stopping.
      if (isGuide && phaseRef.current !== 'complete' && stepRef.current > 0) {
        if (!window.confirm('Stop this guide? You can continue it later from Guides.')) return;
      }
      finish();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      if (t) clearTimeout(t);
      window.removeEventListener('keydown', onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  // ---- Guide mode: success-based advancement -------------------------------
  const advanceFrom = useCallback(
    (idx: number) => {
      const nxt = nextExisting(idx + 1);
      if (nxt === -1) {
        if (isGuide) {
          setPhase('complete');
          setRect(null);
        } else {
          finish();
        }
      } else {
        setStepIndex(nxt);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [nextExisting, isGuide]
  );

  // Mark the current step done, celebrate briefly, then move on.
  const completeStep = useCallback(
    (idx: number) => {
      if (stepRef.current !== idx || phaseRef.current === 'done') return;
      setPhase('done');
      recordGuide(tourId, 'guide_step_done', idx);
      setTimeout(() => advanceFrom(idx), 650);
    },
    [advanceFrom]
  );

  // Poll for `waitFor` after the user clicked; show a fallback if it takes long.
  const waitThenComplete = useCallback(
    (idx: number, selector: string) => {
      setPhase('waiting');
      const started = Date.now();
      const iv = setInterval(() => {
        if (stepRef.current !== idx || !active) {
          clearInterval(iv);
          return;
        }
        if (document.querySelector(selector)) {
          clearInterval(iv);
          completeStep(idx);
        } else if (Date.now() - started > 12000) {
          setWaitingLong(true);
        }
      }, 250);
    },
    [active, completeStep]
  );

  // Click detection on the real target (capture phase, so we see it even if
  // the handler re-renders the tree).
  useEffect(() => {
    if (!active || !isGuide || !step || phase === 'complete') return;
    const mode = step.advanceOn ?? 'click';
    if (mode !== 'click') return;
    const idx = stepIndex;
    let fired = false;
    const handle = (target: EventTarget | null) => {
      const t = target as Element | null;
      if (!t || !t.closest) return;
      if (!t.closest(step.selector)) return;
      if (fired) return;
      fired = true;
      if (step.waitFor) waitThenComplete(idx, step.waitFor);
      else setTimeout(() => completeStep(idx), 250);
    };
    // Listen on pointerdown too: tab switches / layout shifts between
    // mousedown and mouseup can swallow the `click` event entirely.
    const onPointer = (e: PointerEvent) => handle(e.target);
    const onClick = (e: MouseEvent) => handle(e.target);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') handle(e.target);
    };
    document.addEventListener('pointerdown', onPointer, true);
    document.addEventListener('click', onClick, true);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('pointerdown', onPointer, true);
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [active, isGuide, step, stepIndex, phase, waitThenComplete, completeStep]);

  // App-reported success events.
  useEffect(() => {
    if (!active || !isGuide || !step || phase === 'complete') return;
    if ((step.advanceOn ?? 'click') !== 'event' || !step.event) return;
    const idx = stepIndex;
    const onEvt = (e: Event) => {
      const name = (e as CustomEvent).detail?.name as string | undefined;
      if (name === step.event) completeStep(idx);
    };
    // Also show "working…" while the user's click is in flight.
    const onClick = (e: Event) => {
      const t = e.target as Element | null;
      if (t?.closest?.(step.selector)) setPhase('waiting');
    };
    window.addEventListener(COACH_EVENT, onEvt as EventListener);
    document.addEventListener('pointerdown', onClick, true);
    return () => {
      window.removeEventListener(COACH_EVENT, onEvt as EventListener);
      document.removeEventListener('pointerdown', onClick, true);
    };
  }, [active, isGuide, step, stepIndex, phase, completeStep]);

  // A step whose skipIf becomes true while we're pointing at it (user did it
  // another way) counts as completed.
  useEffect(() => {
    if (!active || !isGuide || phase !== 'point') return;
    const check = () => {
      if (isSkippable(stepIndex)) completeStep(stepIndex);
    };
    check();
    // Poll: the user may satisfy the step another way (e.g. typing) without
    // triggering any click or layout change we observe.
    const id = window.setInterval(check, 400);
    return () => window.clearInterval(id);
  }, [active, isGuide, phase, rect, stepIndex, isSkippable, completeStep]);

  const begin = useCallback((startAt = 0) => {
    const first = nextExisting(Math.max(0, Math.min(startAt, total - 1)));
    if (isGuide) {
      recordGuide(tourId, 'guide_started', first === -1 ? 0 : first);
      guideConfetti();
    }
    try {
      window.dispatchEvent(new CustomEvent(COACH_BEGIN_EVENT, { detail: { tourId } }));
    } catch {
      /* ignore */
    }
    if (first === -1) {
      // Guide: everything is already done — show the completion card.
      if (isGuide) {
        setStepIndex(0);
        setPhase('complete');
        setActive(true);
      }
      return; // nothing anchorable on this page
    }
    scrolledFor.current = -1;
    setStepIndex(first);
    setPhase('point');
    setActive(true);
  }, [nextExisting, isGuide, total, tourId]);

  // Deep link: /page?guide=<tourId>[&step=n] starts (or resumes) this guide.
  useEffect(() => {
    if (!mounted || !config) return;
    let params: URLSearchParams;
    try {
      params = new URLSearchParams(window.location.search);
    } catch {
      return;
    }
    if (params.get('guide') !== tourId) return;
    const stepParam = parseInt(params.get('step') ?? '0', 10);
    params.delete('guide');
    params.delete('step');
    const qs = params.toString();
    try {
      window.history.replaceState(null, '', `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`);
    } catch {
      /* ignore */
    }
    const t = setTimeout(() => begin(Number.isFinite(stepParam) ? stepParam : 0), 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted, tourId]);

  // Listen for imperative start events.
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail as { tourId?: string } | undefined;
      if (detail?.tourId === tourId) begin();
    };
    window.addEventListener(START_EVENT, handler as EventListener);
    return () => window.removeEventListener(START_EVENT, handler as EventListener);
  }, [tourId, begin]);

  // Auto-start at most ONCE across the whole app: the first tour to auto-show
  // claims the shared gate; every other tour stays quiet unless replayed manually.
  // Guide-mode walkthroughs never auto-start — they are always user-triggered.
  useEffect(() => {
    if (!mounted || !autoStart || !config || isGuide) return;
    if (!tourAutoplayAllowed()) return;
    const t = setTimeout(() => {
      if (!tourAutoplayAllowed()) return;
      if (nextExisting(0) !== -1) {
        claimTourAutoplay();
        begin();
      }
    }, 900);
    return () => clearTimeout(t);
  }, [mounted, autoStart, config, tourId, begin, nextExisting, isGuide]);

  // Guide-mode auto-open: member guides (listed on /guides) open by themselves
  // ~1 s after the page settles when the member's "Show guided tutorials
  // automatically" preference is on and the guide was never completed or
  // stopped. Deep links (?guide=) and first-run overlays take precedence.
  const autoGuideEligible = allowAutoGuide && isGuide && !!config && !config.hidden && (config.audience ?? 'member') === 'member' && !!config.href;
  useEffect(() => {
    if (!mounted || !autoGuideEligible) return;
    try {
      if (new URLSearchParams(window.location.search).get('guide')) return;
    } catch {
      return;
    }
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    loadGuideSnapshot().then((snap) => {
      if (cancelled) return;
      const startAt = autoplayStepFor(tourId, snap);
      if (startAt < 0) return;
      const tryStart = (attempt: number) => {
        if (cancelled) return;
        // Another overlay (e.g. the first-run welcome) is up: wait for it to close.
        if (document.querySelector('[data-coach-blocker]') || document.querySelector('[role="dialog"][data-state="open"]')) {
          if (attempt < 90) timer = setTimeout(() => tryStart(attempt + 1), 1000);
          return;
        }
        if (nextExisting(0) === -1) return; // nothing left to show on this page
        claimGuideAutoplay(tourId);
        begin(startAt);
      };
      timer = setTimeout(() => tryStart(0), 1000);
    });
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted, autoGuideEligible, tourId]);

  function finish() {
    if (isGuide && active) {
      const completed = phaseRef.current === 'complete';
      recordGuide(tourId, completed ? 'guide_completed' : 'guide_stopped', stepRef.current, completed ? 'completed' : 'stopped');
    }
    setActive(false);
    setRect(null);
    setPhase('point');
    stopSpeaking();
    try {
      localStorage.setItem(doneKey(tourId), '1');
    } catch {
      /* ignore */
    }
    const el = prevFocus.current;
    if (el && typeof el.focus === 'function') {
      setTimeout(() => el.focus(), 0);
    }
  }

  // The setup-ladder unlock celebration already congratulates the member and
  // offers the next tool (with its guide), so step aside instead of stacking
  // this guide's overlay on top of it and blocking its buttons.
  useEffect(() => {
    if (!active || !isGuide) return;
    const check = () => {
      if (document.querySelector('[data-testid="unlock-celebration"]')) {
        prevFocus.current = null; // keep focus inside the celebration dialog
        finish();
      }
    };
    check();
    const iv = setInterval(check, 300);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, isGuide]);

  const toggleVoice = () => {
    const next = !voiceOn;
    setVoiceOn(next);
    try {
      localStorage.setItem(VOICE_KEY, next ? '1' : '0');
    } catch {
      /* ignore */
    }
    if (!next) stopSpeaking();
    else if (step) speak(`${step.title}. ${step.body}`);
  };

  const goNext = () => {
    if (isGuide) {
      if ((step?.advanceOn ?? 'click') !== 'manual') recordGuide(tourId, 'guide_skipped', stepIndex);
      advanceFrom(stepIndex);
      return;
    }
    const nxt = nextExisting(stepIndex + 1);
    if (nxt === -1) finish();
    else setStepIndex(nxt);
  };

  const goBack = () => {
    for (let i = stepIndex - 1; i >= 0; i--) {
      if (findTarget(i)) {
        setStepIndex(i);
        return;
      }
    }
  };

  if (!mounted || !active || !config) return null;
  if (!step && phase !== 'complete') return null;

  const isFirst = stepIndex === 0 || nextExistingBefore(stepIndex, findTarget) === -1;
  const isLast = nextExisting(stepIndex + 1) === -1;
  // Count only steps the user actually sees: already-done (skipIf) steps are
  // dropped so the counter never jumps ("Step 2 of 4" stays stable).
  const visibleSteps = steps.map((_, i) => i).filter((i) => i <= stepIndex || !isSkippable(i));
  const visibleTotal = visibleSteps.length;
  const humanIndex = Math.max(1, visibleSteps.indexOf(stepIndex) + 1);
  const nextGuide = isGuide && config.next ? COACH_TOURS[config.next.tourId] : undefined;
  const supportsVoice = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const stepMode = step?.advanceOn ?? 'click';

  const voiceButton = supportsVoice ? (
    <button
      type="button"
      onClick={toggleVoice}
      aria-pressed={voiceOn}
      aria-label={voiceOn ? 'Turn off read aloud' : 'Read steps aloud'}
      title={voiceOn ? 'Read aloud: on' : 'Read aloud: off'}
      className="flex-shrink-0 -mt-1 w-9 h-9 rounded-lg flex items-center justify-center text-white/70 hover:text-white hover:bg-white/10 transition"
    >
      {voiceOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
    </button>
  ) : null;

  // ---- Guide completion card ----------------------------------------------
  const completeCard = (
    <div
      ref={cardRef}
      role="dialog"
      aria-modal="false"
      aria-labelledby="coach-title"
      tabIndex={-1}
      onClick={(e) => e.stopPropagation()}
      className="pointer-events-auto rounded-2xl shadow-2xl outline-none bg-[#23864f] text-white ring-1 ring-white/10"
    >
      <div className="p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex-shrink-0 w-7 h-7 rounded-lg bg-emerald-400/25 flex items-center justify-center">
              <Check className="w-4 h-4 text-emerald-200" />
            </span>
            <h3 id="coach-title" className="font-display text-base font-bold leading-tight">
              Nice work — you did it
            </h3>
          </div>
          <div className="flex items-center">
            {voiceButton}
            <button
              type="button"
              onClick={finish}
              aria-label="Close guide"
              className="flex-shrink-0 -mr-1 -mt-1 w-9 h-9 rounded-lg flex items-center justify-center text-white/70 hover:text-white hover:bg-white/10 transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-white/90">
          {config.label ? `You completed “${config.label}”.` : 'You completed this guide.'} You can replay any guide from the page header or from Guides whenever you need a refresher.
        </p>
        {nextGuide && config.next && (
          <div className="mt-3 rounded-lg bg-white/10 px-3 py-2 text-xs text-white/90">
            <span className="font-semibold text-white">Next up:</span> {config.next.label}
          </div>
        )}
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          {nextGuide && config.next && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="min-h-[44px] gap-1 text-white hover:bg-white/10 hover:text-white"
              onClick={() => {
                const nextId = config.next!.tourId;
                const nextPath = (COACH_TOURS[nextId]?.href ?? '').split(/[?#]/)[0];
                finish();
                // Same page: a navigation would not remount it, so start in place.
                if (nextPath && nextPath === window.location.pathname) {
                  window.setTimeout(() => startCoachTour(nextId), 60);
                } else {
                  router.push(guideHref(nextId));
                }
              }}
            >
              Start next guide <ArrowRight className="w-4 h-4" />
            </Button>
          )}
          <Button type="button" onClick={finish} size="sm" className="min-h-[44px] gap-1 bg-white text-[#23864f] hover:bg-white/90">
            Done <Check className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
  );

  // ---- Step card -----------------------------------------------------------
  const cardInner = step ? (
    <div
      ref={cardRef}
      role="dialog"
      aria-modal={isGuide ? 'false' : 'true'}
      aria-labelledby="coach-title"
      aria-describedby="coach-body"
      tabIndex={-1}
      onClick={(e) => e.stopPropagation()}
      className={cn(
        'pointer-events-auto rounded-2xl shadow-2xl outline-none',
        'bg-[#23864f] text-white ring-1 ring-white/10'
      )}
      style={
        cardPlacement === 'sheet'
          ? undefined
          : {
              position: 'fixed',
              width: 340,
              ...cardStyle,
              zIndex: 10001,
              transition: 'top 180ms ease, left 180ms ease',
            }
      }
    >
      <div className="p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex-shrink-0 w-7 h-7 rounded-lg bg-white/15 flex items-center justify-center">
              {isGuide ? <MousePointerClick className="w-4 h-4" /> : <Compass className="w-4 h-4" />}
            </span>
            <h3 id="coach-title" className="font-display text-base font-bold leading-tight">
              {step.title}
            </h3>
          </div>
          <div className="flex items-center">
            {isGuide && voiceButton}
            <button
              type="button"
              onClick={finish}
              aria-label={isGuide ? 'Stop guide' : 'Skip tour'}
              className="flex-shrink-0 -mr-1 -mt-1 w-9 h-9 rounded-lg flex items-center justify-center text-white/70 hover:text-white hover:bg-white/10 transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <p id="coach-body" className="mt-2 text-sm leading-relaxed text-white/90">
          {step.body}
        </p>

        {/* Guide-mode live status */}
        {isGuide && (
          <div
            className={cn(
              'mt-3 flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium',
              phase === 'done'
                ? 'bg-emerald-400/20 text-emerald-100'
                : phase === 'waiting'
                  ? 'bg-white/10 text-white/90'
                  : 'bg-white/10 text-white'
            )}
            aria-live="polite"
          >
            {phase === 'done' ? (
              <>
                <Check className="w-3.5 h-3.5" /> Done — moving on…
              </>
            ) : phase === 'waiting' ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                {waitingLong ? (
                  <span>
                    Still working… if nothing happens, use Skip step or{' '}
                    <button
                      type="button"
                      onClick={() => askForHelp(config.label, step.title)}
                      className="underline underline-offset-2 font-semibold text-white hover:text-emerald-100"
                    >
                      ask the team for help
                    </button>
                    .
                  </span>
                ) : (
                  'Working on it…'
                )}
              </>
            ) : rect ? (
              <>
                <MousePointer2 className="w-3.5 h-3.5" />
                {step.hint ?? (stepMode === 'manual' ? 'Read, then press Next' : 'Click the highlighted control')}
              </>
            ) : (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Waiting for this control to appear…
              </>
            )}
          </div>
        )}

        {/* Progress dots */}
        <div className="mt-4 flex items-center gap-1.5" aria-hidden="true">
          {visibleSteps.map((i) => (
            <span
              key={i}
              className={cn(
                'h-1.5 rounded-full transition-all',
                i === stepIndex ? 'w-5 bg-white' : i < stepIndex ? 'w-1.5 bg-emerald-300/80' : 'w-1.5 bg-white/35'
              )}
            />
          ))}
        </div>

        <div className="mt-4 flex items-center justify-between gap-2">
          <span className="text-xs text-white/60 whitespace-nowrap">
            Step {humanIndex} of {visibleTotal}
          </span>
          <div className="flex items-center gap-1.5 sm:gap-2">
            {!isFirst && !isGuide && (
              <Button
                type="button"
                onClick={goBack}
                variant="ghost"
                size="sm"
                className="min-h-[44px] gap-1 text-white hover:bg-white/10 hover:text-white"
              >
                <ArrowLeft className="w-4 h-4" />
                Back
              </Button>
            )}
            {isGuide && stepMode !== 'manual' ? (
              <Button
                type="button"
                onClick={goNext}
                variant="ghost"
                size="sm"
                className="min-h-[44px] gap-1 px-2.5 text-white/80 hover:bg-white/10 hover:text-white"
              >
                Skip step
                <ArrowRight className="w-4 h-4" />
              </Button>
            ) : (
              <Button
                type="button"
                onClick={goNext}
                size="sm"
                className="min-h-[44px] gap-1 bg-white text-[#23864f] hover:bg-white/90"
              >
                {isLast ? (
                  <>
                    Done
                    <Check className="w-4 h-4" />
                  </>
                ) : (
                  <>
                    Next
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  ) : null;

  // Guide-mode: the scrim never dismisses the guide (users are mid-task); the
  // target stays fully clickable through the cutout.
  const onScrimClick = isGuide ? undefined : finish;
  const scrim = isGuide ? 'bg-black/40' : 'bg-black/60';

  // Animated pointer: sits at the target's bottom-right and "taps".
  const pointer =
    isGuide && rect && phase !== 'complete' ? (
      <motion.div
        key={`ptr-${stepIndex}`}
        className="fixed z-[10002] pointer-events-none"
        initial={{ opacity: 0, x: 40, y: 40 }}
        animate={{
          opacity: 1,
          x: [0, -6, 0],
          y: [0, -6, 0],
        }}
        transition={{
          opacity: { duration: 0.25 },
          x: { repeat: Infinity, duration: 1.1, ease: 'easeInOut' },
          y: { repeat: Infinity, duration: 1.1, ease: 'easeInOut' },
        }}
        style={{
          top: Math.min(rect.top + rect.height - 6, window.innerHeight - 48),
          left: Math.min(rect.left + rect.width - 10, window.innerWidth - 48),
        }}
        aria-hidden="true"
      >
        <span className="relative block">
          <span className="absolute -inset-2 rounded-full bg-[#23864f]/25 animate-ping" />
          <MousePointer2
            className="relative w-8 h-8 text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.6)]"
            fill="#23864f"
            strokeWidth={1.75}
          />
        </span>
      </motion.div>
    ) : null;

  const overlayContent = (
    <div
      className={cn('fixed inset-0 z-[10000]', isGuide && 'pointer-events-none')}
      data-coach-tour-root=""
      aria-live="polite"
      onClick={onScrimClick}
    >
      {/* Spotlight scrim: 4 panels around the target + a ring. */}
      {rect && phase !== 'complete' ? (
        <>
          {/* top */}
          <div
            className={cn('fixed left-0 right-0 top-0 transition-all', scrim, !isGuide && 'pointer-events-auto')}
            style={{ height: Math.max(0, rect.top - PAD) }}
            onClick={onScrimClick}
          />
          {/* bottom */}
          <div
            className={cn('fixed left-0 right-0 bottom-0 transition-all', scrim, !isGuide && 'pointer-events-auto')}
            style={{ top: rect.top + rect.height + PAD }}
            onClick={onScrimClick}
          />
          {/* left */}
          <div
            className={cn('fixed left-0 transition-all', scrim, !isGuide && 'pointer-events-auto')}
            style={{
              top: Math.max(0, rect.top - PAD),
              height: rect.height + PAD * 2,
              width: Math.max(0, rect.left - PAD),
            }}
            onClick={onScrimClick}
          />
          {/* right */}
          <div
            className={cn('fixed transition-all', scrim, !isGuide && 'pointer-events-auto')}
            style={{
              top: Math.max(0, rect.top - PAD),
              height: rect.height + PAD * 2,
              left: rect.left + rect.width + PAD,
              right: 0,
            }}
            onClick={onScrimClick}
          />
          {/* ring around target */}
          <div
            className={cn(
              'fixed rounded-xl ring-2 ring-white pointer-events-none transition-all',
              isGuide && phase === 'point' && 'animate-pulse',
              isGuide && phase === 'done' && 'ring-emerald-300'
            )}
            style={{
              top: rect.top - PAD,
              left: rect.left - PAD,
              width: rect.width + PAD * 2,
              height: rect.height + PAD * 2,
              boxShadow: '0 0 0 4px rgba(7,68,105,0.35)',
            }}
          />
          {pointer}
        </>
      ) : phase === 'complete' ? (
        <div className={cn('fixed inset-0 bg-black/40', isGuide && 'pointer-events-auto')} onClick={onScrimClick} />
      ) : isGuide ? (
        // Guide mode, target not on screen yet: keep the page usable, no scrim.
        null
      ) : (
        <div className="fixed inset-0 bg-black/60" onClick={finish} />
      )}

      {/* Tooltip card */}
      <AnimatePresence mode="wait">
        {phase === 'complete' ? (
          <motion.div
            key="complete"
            initial={{ y: sheetEdge === 'top' ? -24 : 24, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: sheetEdge === 'top' ? -24 : 24, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 30 }}
            className={cn(
              'fixed left-3 right-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:w-[380px] z-[10001] pointer-events-none',
              // Dock away from the page's buttons (e.g. a wizard footer at the bottom).
              sheetEdge === 'top' ? 'top-3 sm:top-8' : 'bottom-3 sm:bottom-8'
            )}
          >
            {completeCard}
          </motion.div>
        ) : cardPlacement === 'sheet' ? (
          <motion.div
            key={`sheet-${stepIndex}`}
            initial={{ y: sheetEdge === 'top' ? -40 : 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: sheetEdge === 'top' ? -40 : 40, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 30 }}
            className={cn(
              'fixed left-3 right-3 z-[10001] pointer-events-none',
              // Mobile sheet: dock at the edge that covers no buttons.
              sheetEdge === 'top' ? 'top-3' : 'bottom-3'
            )}
          >
            {cardInner}
          </motion.div>
        ) : (
          <motion.div
            key={`anchored-${stepIndex}`}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.16 }}
            className="pointer-events-none"
          >
            {cardInner}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
  return createPortal(overlayContent as any, document.body) as unknown as JSX.Element;
}

// Helper: is there any existing target strictly before `idx`?
function nextExistingBefore(
  idx: number,
  findTarget: (i: number) => HTMLElement | null
): number {
  for (let i = idx - 1; i >= 0; i--) {
    if (findTarget(i)) return i;
  }
  return -1;
}

/**
 * GuideMeButton — the ONE consistent launcher for hands-on "Guide me"
 * walkthroughs. Always visible (never hidden behind conditions), 44px touch
 * target, brand-purple outline, tooltip with the guide's label.
 */
export function GuideMeButton({
  tourId,
  className,
  label = 'Guide me',
}: {
  tourId: string;
  className?: string;
  label?: string;
}) {
  if (!hasCoachTour(tourId)) return null;
  const cfg = COACH_TOURS[tourId];
  const tip = cfg?.label ? `Guide me: ${cfg.label}` : 'Guide me through this page';
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      title={tip}
      aria-label={tip}
      data-guide-launcher={tourId}
      className={cn(
        'min-h-[44px] gap-1.5 rounded-xl border-[#23864f]/40 bg-white text-[#23864f] hover:bg-[#23864f]/10 hover:text-[#1c6d41] font-semibold',
        className
      )}
      onClick={() => startCoachTour(tourId)}
    >
      <MousePointerClick className="w-4 h-4" />
      {label}
    </Button>
  );
}

/* ===========================================================================
 * GuideDrawer — the calm, stationary replacement for the floating coach tour.
 *
 * Mounted ONCE per shell. It listens for the same start signals the old tour
 * used (the imperative start event from "Guide me" buttons / startGuideHere,
 * and ?guide=<tourId>[&step=n] deep links), then presents the steps in a clean
 * right-side panel the member reads and follows at their own pace — no voice,
 * no animated pointer, no element spotlight. Active only when GUIDE_MODE is
 * 'drawer'; flip GUIDE_MODE to 'tour' to bring back the original experience.
 * =========================================================================== */
function GuideDrawerImpl() {
  const router = useRouter();
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [tourId, setTourId] = useState<string | null>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [done, setDone] = useState(false);

  const config = tourId ? COACH_TOURS[tourId] : null;
  const steps = config?.steps ?? [];
  const total = steps.length;
  const open = !!config && total > 0;

  useEffect(() => {
    setMounted(true);
  }, []);

  const start = useCallback((id: string, step = 0) => {
    const cfg = COACH_TOURS[id];
    if (!cfg || cfg.steps.length === 0) return;
    const at = Math.max(0, Math.min(step, cfg.steps.length - 1));
    setTourId(id);
    setStepIndex(at);
    setDone(false);
    recordGuide(id, 'guide_started', at, 'started');
    try {
      window.dispatchEvent(new CustomEvent(COACH_BEGIN_EVENT, { detail: { tourId: id } }));
    } catch {
      /* ignore */
    }
  }, []);

  const close = useCallback(() => {
    setTourId((cur) => {
      if (cur && !done) recordGuide(cur, 'guide_stopped', stepIndex, 'stopped');
      return null;
    });
    setStepIndex(0);
    setDone(false);
  }, [done, stepIndex]);

  // Imperative starts: "Guide me" buttons and startGuideHere() both dispatch this.
  useEffect(() => {
    const handler = (e: Event) => {
      const id = (e as CustomEvent).detail?.tourId as string | undefined;
      if (id) start(id);
    };
    window.addEventListener(START_EVENT, handler as EventListener);
    return () => window.removeEventListener(START_EVENT, handler as EventListener);
  }, [start]);

  // Deep links: /page?guide=<tourId>[&step=n] (from guideHref / guidedHref).
  useEffect(() => {
    if (!mounted) return;
    let params: URLSearchParams;
    try {
      params = new URLSearchParams(window.location.search);
    } catch {
      return;
    }
    const id = params.get('guide');
    if (!id || !COACH_TOURS[id]) return;
    const stepParam = parseInt(params.get('step') ?? '0', 10);
    params.delete('guide');
    params.delete('step');
    const qs = params.toString();
    try {
      window.history.replaceState(null, '', `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`);
    } catch {
      /* ignore */
    }
    start(id, Number.isFinite(stepParam) ? stepParam : 0);
  }, [mounted, pathname, start]);

  // Reserve room for the panel (see globals.css) so it never covers the controls a step points at.
  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    root.setAttribute('data-guide-drawer', 'open');
    return () => root.removeAttribute('data-guide-drawer');
  }, [open]);

  // Spotlight the current step's target element so the thing the hint refers to
  // ("the card", "the button") is unmistakable: scroll it into view and ring it.
  // The element may mount after the step opens (lazy lists), so poll briefly.
  useEffect(() => {
    if (!open || done) return;
    const sel = steps[stepIndex]?.selector;
    if (!sel) return;
    let current: HTMLElement | null = null;
    let tries = 0;
    const clear = () => { current?.classList.remove('np-guide-spotlight'); current = null; };
    const apply = () => {
      const el = document.querySelector(sel) as HTMLElement | null;
      if (!el) return false;
      if (el !== current) { clear(); current = el; el.classList.add('np-guide-spotlight'); }
      try { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch { /* ignore */ }
      return true;
    };
    if (apply()) return () => clear();
    const t = setInterval(() => { tries += 1; if (apply() || tries > 24) clearInterval(t); }, 150);
    return () => { clearInterval(t); clear(); };
  }, [open, done, stepIndex, steps, pathname]);

  // Escape closes the panel.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, close]);

  if (!mounted || !open || !config) return null;

  const isLast = stepIndex >= total - 1;
  const isFirst = stepIndex <= 0;
  const nextGuide = config.next ? COACH_TOURS[config.next.tourId] : undefined;
  const pct = done ? 100 : Math.round(((stepIndex + 1) / total) * 100);
  const curPath = pathname?.split(/[?#]/)[0] ?? '';

  const complete = () => {
    setDone(true);
    recordGuide(tourId!, 'guide_completed', stepIndex, 'completed');
  };
  const goNext = () => {
    if (isLast) complete();
    else setStepIndex((i) => i + 1);
  };
  const goBack = () => setStepIndex((i) => Math.max(0, i - 1));

  const panel = (
    <aside
      role="complementary"
      aria-label={config.label ? `Guide: ${config.label}` : 'Guide'}
      data-guide-drawer=""
      className="fixed inset-x-0 bottom-0 z-[60] flex max-h-[50dvh] w-full flex-col rounded-t-2xl border-t border-[#0b102e]/10 bg-white shadow-2xl md:inset-x-auto md:bottom-auto md:right-0 md:top-0 md:h-[100dvh] md:max-h-none md:max-w-[340px] md:rounded-none md:border-l md:border-t-0 xl:max-w-[380px]"
    >
      {/* Header */}
      <div className="flex items-start gap-3 border-b border-[#0b102e]/10 px-5 py-4">
        <span className="mt-0.5 flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-[#23864f]/10 text-[#23864f]">
          <Compass className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#23864f]">Step-by-step guide</p>
          <h2 className="font-display text-base font-bold leading-snug text-[#0b102e]">
            {config.label ?? 'Guide'}
          </h2>
        </div>
        <button
          type="button"
          onClick={close}
          aria-label="Close guide"
          className="-mr-1 -mt-1 flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg text-[#0b102e]/50 transition hover:bg-[#0b102e]/5 hover:text-[#0b102e]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Progress */}
      <div className="px-5 pt-4">
        <div className="flex items-center justify-between text-xs font-medium text-[#0b102e]/60">
          <span>{done ? 'Complete' : `Step ${stepIndex + 1} of ${total}`}</span>
          <span>{pct}%</span>
        </div>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#0b102e]/10">
          <div className="h-full rounded-full bg-[#23864f] transition-all duration-300" style={{ width: `${pct}%` }} />
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto px-5 py-4">
        {done ? (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center">
            <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
              <Check className="h-6 w-6" />
            </span>
            <h3 className="font-display text-base font-bold text-[#0b102e]">Nice work — you did it</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[#0b102e]/70">
              {config.label ? `You completed "${config.label}".` : 'You completed this guide.'} You can reopen any
              guide from the page header whenever you need a refresher.
            </p>
            {nextGuide && config.next && (
              <div className="mt-4 rounded-xl bg-white p-3 text-left ring-1 ring-[#0b102e]/10">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#0b102e]/50">Next up</p>
                <p className="mt-0.5 text-sm font-semibold text-[#0b102e]">{config.next.label}</p>
                <Button
                  type="button"
                  size="sm"
                  className="mt-3 w-full gap-1.5 bg-[#23864f] text-white hover:bg-[#1c6d41]"
                  onClick={() => {
                    const nextId = config.next!.tourId;
                    const nextPath = (COACH_TOURS[nextId]?.href ?? '').split(/[?#]/)[0];
                    if (nextPath && nextPath !== curPath) router.push(COACH_TOURS[nextId]?.href ?? nextPath);
                    start(nextId);
                  }}
                >
                  Start this guide <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            )}
          </div>
        ) : (
          <ol className="space-y-2.5">
            {steps.map((s, i) => {
              const current = i === stepIndex;
              const completed = i < stepIndex;
              const stepPath = s.href ? s.href.split(/[?#]/)[0] : '';
              const offPage = !!stepPath && stepPath !== curPath;
              return (
                <li key={i}>
                  <button
                    type="button"
                    onClick={() => setStepIndex(i)}
                    className={cn(
                      'flex w-full items-start gap-3 rounded-xl border p-3 text-left transition',
                      current
                        ? 'border-[#23864f]/40 bg-[#23864f]/[0.06] shadow-sm'
                        : 'border-transparent hover:bg-[#0b102e]/[0.03]'
                    )}
                  >
                    <span
                      className={cn(
                        'mt-0.5 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full text-xs font-bold',
                        completed
                          ? 'bg-emerald-100 text-emerald-600'
                          : current
                            ? 'bg-[#23864f] text-white'
                            : 'bg-[#0b102e]/10 text-[#0b102e]/60'
                      )}
                    >
                      {completed ? <Check className="h-3.5 w-3.5" /> : i + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p
                        className={cn(
                          'text-sm font-semibold leading-snug',
                          current ? 'text-[#0b102e]' : 'text-[#0b102e]/70'
                        )}
                      >
                        {s.title}
                      </p>
                      {current && (
                        <>
                          <p className="mt-1 text-sm leading-relaxed text-[#0b102e]/70">{s.body}</p>
                          {s.hint && (
                            <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-[#23864f]/10 px-2 py-1 text-xs font-semibold text-[#23864f]">
                              <MousePointerClick className="h-3.5 w-3.5 flex-shrink-0" aria-hidden="true" />
                              {s.hint}
                            </p>
                          )}
                          {offPage && (
                            <span
                              role="button"
                              tabIndex={0}
                              onClick={(e) => {
                                e.stopPropagation();
                                router.push(s.href!);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  router.push(s.href!);
                                }
                              }}
                              className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-[#23864f]/30 px-2.5 py-1.5 text-xs font-semibold text-[#23864f] transition hover:bg-[#23864f]/10"
                            >
                              Open this page <ExternalLink className="h-3.5 w-3.5" />
                            </span>
                          )}
                        </>
                      )}
                    </div>
                  </button>
                </li>
              );
            })}
          </ol>
        )}
      </div>

      {/* Footer */}
      {!done && (
        <div className="flex items-center justify-between gap-2 border-t border-[#0b102e]/10 px-5 pb-4 pr-20 pt-3.5 md:pb-24 md:pr-5">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={goBack}
            disabled={isFirst}
            className="gap-1 text-[#0b102e]/70 hover:bg-[#0b102e]/5 hover:text-[#0b102e] disabled:opacity-40"
          >
            <ArrowLeft className="h-4 w-4" /> Back
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={goNext}
            className="gap-1 bg-[#23864f] text-white hover:bg-[#1c6d41]"
          >
            {isLast ? (
              <>
                Finish <Check className="h-4 w-4" />
              </>
            ) : (
              <>
                Next <ArrowRight className="h-4 w-4" />
              </>
            )}
          </Button>
        </div>
      )}
    </aside>
  );

  return createPortal(panel as any, document.body) as unknown as JSX.Element;
}

export function GuideDrawer() {
  if (GUIDE_MODE !== 'drawer') return null;
  return <GuideDrawerImpl />;
}
