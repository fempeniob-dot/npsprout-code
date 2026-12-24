'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { GoogleStrategyRoadmap } from '@/components/google-strategy-roadmap';
import { WebsiteBuilderRoadmap } from '@/components/website-builder-roadmap';
import { Button } from '@/components/ui/button';
import { ReleaseNotes } from '@/components/release-notes';
import {
  CheckCircle2, Clock, Lock, Sparkles, Users, Star, BarChart3,
  Mail, Search, Globe, FileText, GraduationCap, BookOpen, ThumbsUp,
  LayoutDashboard, TrendingUp, RefreshCw, Bell, Send, Eye,
  Calendar, MessageSquare, Zap, Shield, Smartphone,
  Target, Brain, Flame, Gift, UserCheck, Palette, MousePointerClick,
  ArrowLeft, ArrowLeftRight, Trophy, ChevronDown, ChevronUp, Lightbulb,
  AlertTriangle, ArrowRight, ExternalLink, BookMarked, Layers,
  Rocket, Map, Share2, Award, Link2, Download, Hash, LayoutTemplate, Activity,
  FileSignature, MailOpen, Wand2, Image as ImageIcon, SlidersHorizontal, Focus, DollarSign
} from 'lucide-react';
import {
  ENGAGEMENT_OPPORTUNITIES,
  RESEARCH_INSIGHTS,
  WAVE_DESCRIPTIONS,
  BOTTOM_LINE,
  JOURNEY_RESEARCH_INSIGHTS,
  JOURNEY_PLAN,
  JOURNEY_BOTTOM_LINE,
  type EngagementOpportunity,
} from '@/lib/engagement-roadmap-data';
import {
  FRAMEWORK_PILLARS,
  GROWTH_RESEARCH_INSIGHTS,
  GROWTH_PHASES,
  GROWTH_BOTTOM_LINE,
  BENCHMARKS,
  type FrameworkPillar,
} from '@/lib/growth-intelligence-data';
import {
  AUTOMATION_ENHANCEMENTS,
  AUTOMATION_PHASES,
  getEnhancementsByPhase,
  getAutomationStats,
  type AutomationEnhancement,
} from '@/lib/automation-spec-data';
import {
  ACADEMY_STRATEGIES,
  ACADEMY_RESEARCH_INSIGHTS,
  ACADEMY_WAVE_DESCRIPTIONS,
  ACADEMY_BOTTOM_LINE,
  CURRENT_ACADEMY_AUDIT,
  type AcademyStrategy,
} from '@/lib/academy-strategy-data';
import {
  COMPETITORS,
  AUDIT_DIMENSIONS,
  AUDIT_RESEARCH_STATS,
  OVERALL_RANKING,
  IMPLEMENTATION_PRIORITIES,
  type CompetitorProfile,
  type AuditDimension,
  type AuditImprovement,
} from '@/lib/academy-audit-data';
import {
  CERT_PROGRAM_STRATEGIES,
  CERTIFICATE_PROGRAMS,
  CERT_RESEARCH_INSIGHTS,
  CERT_PHASE_DESCRIPTIONS,
  CERT_CATEGORY_CONFIG,
  CERT_BOTTOM_LINE,
  TARGET_PERSONAS,
  type CertProgramStrategy,
  type CertificateProgram,
} from '@/lib/certificate-program-data';
import {
  ONBOARDING_STRATEGIES,
  ONBOARDING_RESEARCH_INSIGHTS,
  ONBOARDING_WAVE_DESCRIPTIONS,
  ONBOARDING_BOTTOM_LINE,
  ONBOARDING_CATEGORY_CONFIG,
  type OnboardingStrategy,
} from '@/lib/onboarding-strategy-data';
import {
  QA_STRATEGIES,
  QA_RESEARCH_INSIGHTS,
  QA_USER_JOURNEYS,
  QA_TOOLS,
  QA_COST_ESTIMATES,
  COST_REDUCTION_STRATEGIES,
  QA_PHASE_DESCRIPTIONS,
  QA_CATEGORY_CONFIG,
  QA_BOTTOM_LINE,
  QA_AUDIT_RESULTS,
  UX_FEATURE_CATEGORIES,
  UX_BUILD_PHASES,
  UX_INTELLIGENCE_BOTTOM_LINE,
  type UXFeature,
  type UXFeatureCategory,
  type UXBuildPhase,
} from '@/lib/qa-strategy-data';

// ============================================
// EXISTING FEATURE ROADMAP DATA
// ============================================

interface RoadmapItem {
  title: string;
  description: string;
  status: 'complete' | 'live' | 'in_progress' | 'upcoming' | 'planned';
  icon: any;
  phase: string;
  details?: string[];
}

const FEATURE_STATUS_CONFIG = {
  complete: { label: 'Complete', color: 'bg-emerald-100 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500' },
  live: { label: 'Live', color: 'bg-violet-100 text-violet-700 border-violet-200', dot: 'bg-violet-500' },
  in_progress: { label: 'In Progress', color: 'bg-amber-100 text-amber-700 border-amber-200', dot: 'bg-amber-500' },
  upcoming: { label: 'Upcoming', color: 'bg-purple-100 text-purple-700 border-purple-200', dot: 'bg-purple-500' },
  planned: { label: 'Planned', color: 'bg-gray-100 text-gray-600 border-gray-200', dot: 'bg-gray-400' },
};

const ROADMAP_ITEMS: RoadmapItem[] = [
  { title: 'Landing Page & Auth', description: 'Professional sales page, email/password authentication, user onboarding flow', status: 'complete', icon: Globe, phase: 'Foundation', details: ['Long-form sales page with stats, testimonials, pricing', 'Modal auth (login/signup)', 'Multi-step onboarding wizard'] },
  { title: 'Daily Moves Dashboard', description: '21 marketing task templates across 7 categories, points system, streak tracking', status: 'complete', icon: LayoutDashboard, phase: 'Foundation', details: ['Referral Building, Content & Visibility, Reviews, Networking', 'Daily completion tracking with points', 'Dashboard Command Center with streak, follow-ups, stale contacts'] },
  { title: 'Referral Builder CRM', description: 'Kanban pipeline, AI-powered referral discovery, smart follow-up queue', status: 'complete', icon: Users, phase: 'Foundation', details: ['Pipeline view (To Contact → Contacted → Warm → Referring)', 'AI discover providers near you', 'AI follow-up coach with draft messages'] },
  { title: 'Psychology Today Optimizer V2', description: 'Profile builder, data-driven listing area strategy, competition intel, inquiry tracking, headlines, refresh tools', status: 'complete', icon: Star, phase: 'Foundation', details: ['4-step bio wizard (640/360/360 char limits)', 'AI headline generator with 10 templates', 'V2 ZIP Rotation: 3-slot model (1 auto + 2 choosable) with demand scores from CDC PLACES, Census ACS, HRSA HPSA, and NPPES', 'Demand Score engine (6 signals: mental distress, depression, private insurance, income, working-age adults, HPSA)', 'Competition Intel: 6-screen guided capture wizard with community aggregation + 25 XP rewards', 'Inquiry Pulse: monthly self-report with trend chart and listing-change correlation annotations', 'Notification Governor: weekly cap with priority queue (critical/high/medium/low)', 'Cadence selector (30/60/90 days, default 30) with overdue review alerts', 'All data from free public APIs — no scraping'] },
  { title: 'Review Booster', description: 'HIPAA-compliant review request generator with email/text templates', status: 'complete', icon: ThumbsUp, phase: 'Foundation', details: ['Email and text message templates', 'HIPAA compliance warnings', 'Google review direct link generator'] },
  { title: 'AI Bio Generator', description: 'Multi-platform professional bios with tone and focus customization', status: 'complete', icon: Sparkles, phase: 'Foundation', details: ['LinkedIn, Psychology Today, Website, Google Business', 'Streaming AI generation with progress', 'Keywords and optimization tips'] },
  { title: 'Community Groups', description: 'AI group discovery, saved groups management, post composer', status: 'complete', icon: MessageSquare, phase: 'Foundation', details: ['AI discovers Facebook, LinkedIn, Reddit groups', 'Save and track group engagement', 'AI post composer for intros and value posts'] },
  { title: 'Market Intelligence V2', description: 'Multi-source market analysis with demand scoring, recommendation engine, and cached data pipeline', status: 'complete', icon: Search, phase: 'Foundation', details: ['Census ACS: population, income, private insurance %, working-age adults %', 'CDC PLACES: frequent mental distress %, depression prevalence %', 'HRSA HPSA: mental health shortage scores', 'NPPES: psychiatrist + psych NP provider counts by ZIP', 'MarketDataCache with 30-day TTL for all data sources', 'Opportunity Score v2 (demand 35%, competition 25%, insurance fit 20%, income 10%, shortage 10%)', 'Area recommendation engine with nearby ZIP candidate scoring'] },
  { title: 'Practice Website Builder', description: 'One-page practice website with AI content generation and custom themes', status: 'complete', icon: Globe, phase: 'Foundation', details: ['One-click AI content for entire site', 'Custom themes and branding', 'SEO-optimized, patient-focused copy'] },
  { title: 'Analytics Dashboard', description: 'Activity charts, referral pipeline visualization, lead tracking', status: 'complete', icon: BarChart3, phase: 'Foundation', details: ['30-day activity bar chart', 'Pipeline pie chart', 'Points and streak tracking'] },
  { title: 'Template Library', description: '10 system templates: emails, letters, scripts, checklists, social posts', status: 'complete', icon: FileText, phase: 'Foundation', details: ['Introduction emails, follow-ups, thank-you notes', 'Phone scripts, drop-by checklists', 'Community intro posts, review requests'] },
  { title: 'Growth Academy (LMS)', description: '10 courses, 40+ lessons with card-based learning, quizzes, certificates, and progressive feature unlocking', status: 'complete', icon: GraduationCap, phase: 'Growth Academy', details: ['10 courses: Referrals, Reviews, PT, Community, Brand, Website, Analytics, GBP, Social Content, Card Creator', 'Card-based lesson format with images, knowledge checks, interactive exercises', 'Certificate generation with shareable links', 'Feature gating: complete courses to unlock tools', 'Learning objectives in ANCC format on every course'] },
  { title: 'Growth Guide', description: 'Interactive knowledge base with step-by-step tutorials for every feature', status: 'complete', icon: BookOpen, phase: 'Growth Academy', details: ['8 feature tutorials', 'Pro tips and best practices', 'Progress tracking'] },
  { title: 'Academy Landing Page', description: 'Lead magnet funnel with professional UX, curriculum explorer, testimonials', status: 'complete', icon: GraduationCap, phase: 'Growth Academy', details: ['Modal auth flow', 'Trust strip and social proof', 'Signup source tracking (direct vs academy)'] },
  { title: 'Weekly Practice Pulse Email', description: 'Automated weekly digest with streak, moves, points, referral pipeline, and academy progress', status: 'live', icon: Mail, phase: 'Engagement', details: ['Runs every Monday at 8am CT', 'Personalized per-user stats', 'Respects notification preferences'] },
  { title: 'Stale Pipeline Nudges', description: 'Automated alerts when referral contacts haven\'t been contacted in 14+ days', status: 'live', icon: Bell, phase: 'Engagement', details: ['Runs Mon/Thu/Sun at 10am CT', 'Shows in Dashboard Command Center', 'Email with contact table and direct links'] },
  { title: 'Notification Preferences + Governor', description: 'User-controlled toggles, timezone, and weekly notification cap with priority queue', status: 'complete', icon: Bell, phase: 'Engagement', details: ['Weekly digest toggle', 'Milestone celebration toggle', 'Market intelligence alerts toggle', 'Timezone selector', 'Weekly notification cap (3/5/7/10/15/20) with auto-reset', 'Priority queue: critical always sent, high/medium/low respect cap', 'Governed notification delivery for all PT module alerts'] },
  { title: 'GBP Post Generator', description: 'AI-crafted Google Business Profile posts optimized for local SEO', status: 'live', icon: TrendingUp, phase: 'AI Automation', details: ['3 post types: educational, seasonal, engagement', '150-300 char limit with GBP best practices', 'Post history tracking'] },
  { title: 'PT Freshness Reminders', description: 'Profile freshness tracking with AI-powered seasonal bio refresh', status: 'live', icon: RefreshCw, phase: 'AI Automation', details: ['Color-coded freshness indicator', 'AI seasonal bio refresh', 'Monthly seasonal angles'] },
  { title: 'Re-engagement Email Sequences', description: 'Automated 5-email sequence at 3/7/14/30/60 days of inactivity', status: 'live', icon: Mail, phase: 'Smart Re-engagement', details: ['Streak at risk, overdue follow-ups, market changes, fresh start, check-in', 'Never sends more than 1 per 5-day window'] },
  { title: 'Market Alert System', description: 'Weekly scan for local market changes with alert notifications', status: 'live', icon: Search, phase: 'Smart Re-engagement', details: ['New provider detection, closure tracking', 'Alert feed on Market Intelligence page'] },
  { title: 'Admin Intelligence Hub', description: 'Health scores, lifecycle stages, behavioral triggers, user management', status: 'live', icon: Shield, phase: 'Admin', details: ['Weighted health score (0-100)', 'Lifecycle: activated, engaged, cooling, at_risk, churned', 'Configurable behavioral triggers'] },
  { title: 'Card Creator', description: 'Beautiful greeting cards with AI-generated messages for referral partners, patients, and community connections', status: 'complete', icon: Mail, phase: 'Foundation', details: ['5 card types: Thank You, Referral Intro, Seasonal, Welcome, Custom', 'AI message generation with relationship-aware personalization', 'Print-ready PDF with fold guide and professional layouts', 'Integrated help guide with pipeline strategy tips'] },
  { title: 'Social Content Studio', description: 'AI-powered social media post generator for LinkedIn, Facebook, Instagram, and X', status: 'live', icon: Share2, phase: 'AI Automation', details: ['4 platforms with optimized tone, length, and hashtag strategy', '7 PMHNP content categories: educational, myth busting, behind-the-scenes, seasonal, patient journey, community, professional growth', 'HIPAA-safe content generation with appropriate disclaimers', 'Inline editing, one-click copy, and platform-specific posting tips'] },
  { title: 'Knowledge Bases', description: 'User-facing Card Creator help guide and admin technical knowledge base', status: 'complete', icon: BookOpen, phase: 'Admin', details: ['In-tool collapsible help guide with 5 sections', 'Admin KB with 7 tabs: Card Creator, Platform, AI Systems, Engagement, Academy, Analytics, Personalization', 'Quick Actions for Knowledge Base and Growth Playbook'] },
  { title: 'Post-Onboarding Personalization', description: 'Goal-based personalization system — Daily Moves sorting, Academy "For You" badges, Dashboard insight cards, course reordering', status: 'live', icon: Target, phase: 'Engagement', details: ['preferredGoal saved during onboarding (referrals, visibility, patients, brand)', 'Daily Moves sorted by goal-relevant categories first', 'Academy courses reordered with "For You" badges via GOAL_COURSE_MAP', 'Dashboard Command Center shows goal-specific insight card'] },
  { title: 'Differentiated Onboarding Paths', description: 'Academy vs Direct signup flows with tailored onboarding steps and routing', status: 'live', icon: Map, phase: 'Growth Academy', details: ['signupSource tracking: academy vs direct', 'Academy: 4-step onboarding → /learning with progressive tool unlocking', 'Direct: 5-step onboarding → goal-specific tool with all features unlocked'] },
  { title: 'Learning Objectives (ANCC Format)', description: 'Structured learning objectives on every course — target audience, numbered outcomes, time estimate', status: 'live', icon: BookMarked, phase: 'Growth Academy', details: ['ANCC continuing-education format', 'Above-the-fold placement on course detail pages', '"Upon completion, you will be able to..." prefix with numbered objectives', 'Includes target audience, lesson count, certificate mention'] },
  { title: 'Card-Based Learning System', description: 'Modern card-based lesson format with images, knowledge checks, interactive exercises, and visual content breaks', status: 'live', icon: Layers, phase: 'Growth Academy', details: ['Card-based content rendering with image support', 'Knowledge check quizzes with instant feedback', 'Scenario-based interactive exercises', 'Stat callouts and reference blocks'] },
  { title: 'NudgeBanner System', description: 'In-app contextual nudge banners on the Dashboard with dismissal persistence', status: 'live', icon: Bell, phase: 'Engagement', details: ['Contextual prompts for high-value actions', 'Dismissible with localStorage persistence', 'Integrated into Daily Moves dashboard'] },
  { title: 'Weekly Digest & Learning Cards', description: 'WeeklyDigestCard and LearningRecommendations components on the Dashboard', status: 'live', icon: Sparkles, phase: 'Engagement', details: ['AI-generated weekly insights card', 'Personalized learning recommendations based on progress', 'Integrated below Daily Moves section'] },
  { title: 'Getting Started Checklist', description: 'Onboarding progress checklist with 6 milestones and visual progress tracking', status: 'live', icon: CheckCircle2, phase: 'Engagement', details: ['0/6 progress bar with milestone tracking', 'Endowed progress effect — shows how far user has already come', 'Guides new users through key activation actions'] },
  { title: 'Certificate Social Sharing', description: 'Shareable certificate links with social proof and referral tracking', status: 'live', icon: Award, phase: 'Growth Academy', details: ['Public certificate URLs for LinkedIn/social sharing', 'Education referral loop with signup source tracking', 'Professional certificate design with practice branding'] },
  { title: 'Schema.org SEO', description: 'Automated Schema.org structured data for practice websites — MedicalBusiness, PsychiatricCare, FAQPage markup', status: 'live', icon: Globe, phase: 'AI Automation', details: ['MedicalBusiness + MentalHealthCare schema types', 'FAQ schema from website sections', 'Auto-generated from practice profile data'] },
  { title: 'Website Contact Form', description: 'HIPAA-compliant contact form with email notifications, consent tracking, and spam protection', status: 'live', icon: Mail, phase: 'AI Automation', details: ['Rate limiting and honeypot spam protection', 'Email notification to provider on submission', 'Consent checkbox with timestamp logging'] },
  { title: 'NPS Patient Feedback', description: 'FTC/Google-compliant NPS micro-survey with shareable link — all respondents see Google review option', status: 'live', icon: ThumbsUp, phase: 'AI Automation', details: ['5-star rating + optional comment', 'Google review link shown to ALL respondents (no review gating)', 'Negative feedback alert to provider via email', 'Shareable survey link generator in Review Booster'] },
  { title: 'AI Review Response Drafter', description: 'Paste any patient review, get a HIPAA-compliant response draft with tone-matched empathy', status: 'live', icon: Sparkles, phase: 'AI Automation', details: ['Handles 1-5 star reviews with appropriate tone', 'HIPAA compliance: never confirms patient identity', 'Platform-specific formatting (Google, PT, Healthgrades)'] },
  { title: 'Goal Tracking & Anomaly Alerts', description: 'Weekly activity goal tracking with smart anomaly detection and progress visualization', status: 'live', icon: Target, phase: 'AI Automation', details: ['Set weekly goals for referrals, reviews, and activities', 'Visual progress charts and streak tracking', 'Anomaly detection alerts when metrics deviate'] },
  { title: 'Postcard Studio (Thanks.io)', description: 'Handwritten-style postcards mailed to referral contacts — pick contacts, choose a design, AI drafts the note', status: 'upcoming', icon: Send, phase: 'Integrations', details: ['Postcard Studio live in Referrals → Postcards (4×6 and 6×9, pay per piece with credits)', 'AI-drafted messages with HIPAA privacy check', 'Live printing & mailing turns on once the Thanks.io API key is connected — until then postcards save as drafts'] },
  { title: 'Competition Intel Community Dataset', description: 'Crowdsourced competition data from manual PT captures, anonymized and aggregated', status: 'complete', icon: Eye, phase: 'Integrations', details: ['Manual capture wizard (no scraping — respects PT ToS)', 'Community averages per ZIP', 'Filtered vs unfiltered competition ratios', 'Quarterly re-capture reminders'] },
  { title: 'NPI Registry Discovery', description: 'Real provider discovery from the federal NPI Registry — real names, real credentials, real phone numbers', status: 'live', icon: Shield, phase: 'Next Level', details: ['Queries NPPES API for therapists, PCPs, psychologists near user ZIP', 'Toggle between NPI (real) and AI (suggested) discovery modes', 'NPI is now the default — first-visit auto-discovery uses real data', 'One-click add to pipeline with NPI number stored in notes'] },
  { title: 'Send Email from AI Coach', description: 'Send AI-drafted outreach emails directly from the follow-up coach with one click', status: 'live', icon: Mail, phase: 'Next Level', details: ['Email icon on every AI Coach nudge card', 'Pre-filled dialog with draft message, subject, and contact email', 'Auto-advances contact stage to "contacted" after send', 'Uses notification email infrastructure — no SMTP setup needed'] },
  { title: 'Website Builder v2', description: 'Split-screen live preview, testimonial manager, section toggle and reorder', status: 'live', icon: Globe, phase: 'Next Level', details: ['Real-time iframe preview with desktop/mobile toggle', 'Testimonial manager: add/remove patient reviews with star ratings', 'Section toggle: enable/disable 8 sections via switches', 'Section reorder: drag Hero, About, Services, etc. into any order', 'Public site renders sections in user-defined order'] },
  { title: 'Stripe Payments', description: 'Pro plan subscription with Stripe Checkout', status: 'planned', icon: Shield, phase: 'Future', details: ['Stripe Checkout for Pro ($99/mo)', 'Usage-based billing'] },
  { title: 'Calendar Integration', description: 'Calendly/Acuity sync for appointment tracking', status: 'planned', icon: Calendar, phase: 'Future', details: ['OAuth connection', 'Referral attribution tracking'] },
  { title: 'SMS Nudges', description: 'Daily text message reminders for marketing moves', status: 'planned', icon: Smartphone, phase: 'Future', details: ['Configurable send time', 'Smart nudge content'] },
  { title: 'Automated Follow-Up Sequences', description: 'Multi-step automated follow-up for new referral contacts with configurable timing', status: 'live', icon: Send, phase: 'AI Automation', details: ['4-step sequence: Intro (Day 1), Follow-Up (Day 7), Check-In (Day 14), Value-Add (Day 30)', 'Bulk enroll contacts with email addresses', 'Pause, resume, cancel individual sequences', 'Progress tracking with step history'] },
  { title: 'Review Monitoring & Alerts', description: 'Automated monitoring of new Google reviews with sentiment analysis and response suggestions', status: 'planned', icon: Star, phase: 'Smart Re-engagement', details: ['Periodic review scanning across platforms', 'AI sentiment analysis on new reviews', 'Suggested response drafts'] },
  { title: 'Stale Contact Re-Engagement Engine', description: 'Automated outreach to referral contacts who have gone cold, with personalized re-engagement messages', status: 'planned', icon: RefreshCw, phase: 'Smart Re-engagement', details: ['Configurable inactivity thresholds', 'AI-generated re-engagement messages', 'Existing API endpoints: /api/email/stale-contacts, /api/jobs/reengagement'] },
  { title: 'AI Content Calendar', description: 'Weekly content calendar with AI-suggested topics based on seasonality, trends, and your practice focus', status: 'live', icon: Calendar, phase: 'AI Automation', details: ['Week and month calendar views with platform color-coding', 'AI Fill Week: generates posts for LinkedIn, Facebook, Instagram, Google Business', 'Copy-to-clipboard, status management (Draft → Scheduled → Posted)', 'Manual post creation with platform picker and date selection'] },
  { title: 'Competitor Intelligence Automation', description: 'Automated competitive landscape monitoring with AI analysis of positioning gaps', status: 'planned', icon: Eye, phase: 'Future', details: ['Periodic provider landscape scanning', 'Gap analysis and opportunity detection', 'Positioning recommendations'] },
  { title: 'Content Studio — Missed-Call Text-Back & Front Desk AI Concierge', description: 'Never lose a patient to a missed call: auto-text callers back instantly, and let an AI concierge answer common questions, capture details, and route urgent needs', status: 'planned', icon: Smartphone, phase: 'Content Studio', details: ['Instant SMS auto-reply the moment a call is missed, with a booking link', 'AI front-desk concierge answers FAQs (hours, insurance, location, services)', 'Captures caller name, reason for calling, and preferred callback time', 'HIPAA-safe: no care relationship confirmed and no PHI stored in the clear', 'Urgent or crisis messages escalate to a human right away'] },
  { title: 'Content Studio — Social Media Autopilot', description: 'Plan, generate, and publish practice content across Facebook, Instagram, Threads, Reddit, X, and Google Business Profile from one place', status: 'planned', icon: Share2, phase: 'Content Studio', details: ['Channels: Facebook, Instagram, Threads, Reddit, X, and Google Business Profile', 'One idea or article becomes platform-specific posts with the right tone and length', 'HIPAA-safe content checks before anything is queued', 'Scheduling calendar with best-time-to-post suggestions', 'Connect-per-platform: posting stays off until each account is linked'] },
  { title: 'Content Studio — SEO, AEO & GEO Engine', description: 'Get found in classic search, AI answer engines, and local/Maps — content and signals tuned for how patients actually search today', status: 'planned', icon: Search, phase: 'Content Studio', details: ['SEO: keyword-driven articles and on-page optimization from Search Console signals', 'AEO (Answer Engine Optimization): structured, citable answers for AI assistants and Google AI Overviews', 'GEO (Generative/Geographic): local and Maps visibility plus “near me” ranking', 'Automatic schema and FAQ markup generation', 'Ties into Local Rank Tracking so you can measure movement'] },
  { title: 'Lead Attribution Tracking', description: 'Track which marketing channels drive actual patient inquiries and appointments', status: 'live', icon: Target, phase: 'AI Automation', details: ['9 channel types: Referral Partner, Psychology Today, Google Business, Social Media, Website, Community, Word of Mouth, Insurance, Other', 'ROI dashboard with channel performance bars and monthly trend chart', 'Quick "Record Patient" flow with estimated annual value tracking', 'Period filtering: 30 days, 90 days, 6 months, 1 year'] },
  { title: 'AI Practice Growth Advisor', description: 'Conversational AI chatbot that provides personalized marketing coaching based on your practice data', status: 'live', icon: Brain, phase: 'AI Automation', details: ['Reads your actual pipeline, leads, activity streak, and content data', 'Personalized coaching: references your real numbers and gaps', 'Starter prompts: pipeline analysis, content strategy, growth opportunities, weekly game plan', 'Chat history with multiple conversations'] },
  { title: 'Lead Magnet Resources', description: '7 email-gated downloadable resources extracted from courses — referral scripts, HIPAA templates, checklists', status: 'live', icon: Download, phase: 'Growth Academy', details: ['Public /resources page with category filtering', 'Email-gate unlocks full content inline', '7 lead magnets covering all major course topics', 'Lead capture API for anonymous and authenticated users'] },
  { title: 'Badge System', description: '10 course-specific digital badges + master "NP Marketing Specialist" credential with badge wall', status: 'live', icon: Award, phase: 'Growth Academy', details: ['10 unique course badges with emoji identifiers', 'Master badge earned by completing all 10 courses', 'Badge wall on /learning page with progress bar', 'Click-to-share functionality on earned badges'] },
  { title: 'Variable Rewards Engine', description: 'Streak-based point multipliers (1.1x—3x) and surprise bonus rewards on ~15% of move completions', status: 'live', icon: Gift, phase: 'Engagement', details: ['7-tier streak multiplier system (3-day to 90-day)', 'Surprise reward pool: +15 to +100 bonus points', 'Weighted random distribution (common small, rare jackpots)', 'All reward metadata tracked in ActionLog for analytics'] },
  { title: 'Retention Layer (Phase 4)', description: 'A "Keep it going" dashboard card with weekly active-streak, anonymized peer-cohort momentum, and spaced-repetition refreshers', status: 'live', icon: Flame, phase: 'Engagement', details: ['Active-week streak keeps the loop turning weekly', 'Cohort of practitioners who joined the same period, with active-this-week count (broadens to monthly if the weekly cohort is small)', 'Spaced-repetition refresher resurfaces a passed knowledge check after ~7 days for +5 points', 'All computed from existing activity data — no new data collection'] },
  { title: 'Accreditation Banners', description: 'Configurable recognition/accreditation badges on certificates, course pages, and the Academy — with truthful active vs. in-progress labeling', status: 'live', icon: Award, phase: 'Growth Academy', details: ['One-file config to add, edit, enable/disable multiple accreditations', 'Compact chips on certificates; full cards on course + Academy pages', 'Claims-safe: pending accreditations clearly labeled "in progress"', 'Ready to switch on real CE accreditation for Phase 5'] },
  { title: 'Schema.org Course Data', description: 'JSON-LD structured data for all 10 courses — Course type with provider, audience, and instance metadata', status: 'live', icon: Globe, phase: 'Growth Academy', details: ['Course, Organization, DefinedTerm schema types', 'Per-course OG images for all 10 courses', 'Improves Google search result appearance'] },
  { title: 'Visual Learning Journey Map', description: 'Interactive practice-path journey map with "Just Starting Out" / "Growing" / "Scaling" branches and milestone tracking', status: 'live', icon: Map, phase: 'Growth Academy', details: ['3 practice-stage paths with recommended course order', '"You are here" indicator with estimated time to next badge', 'Goal-based path auto-selection from onboarding', 'Default tier view (Foundation/Growth/Mastery) when no path selected'] },
  { title: 'STEPPS Viral Framework', description: 'Systematic application of Jonah Berger\'s 6 contagion principles across all Academy touchpoints', status: 'live', icon: TrendingUp, phase: 'Growth Academy', details: ['Social Currency: certificates + badges + master credential', 'Triggers: daily moves + nudge system + streak reminders', 'Practical Value: templates, scripts, lead magnets', 'Public: badge wall + social sharing on Facebook/LinkedIn/X'] },
  { title: 'Signature Virality', description: 'Subtle NP Sprout branding on all user-generated content — bios, social posts, practice websites', status: 'live', icon: Sparkles, phase: 'Growth Academy', details: ['Bio copy includes "Created with NP Sprout" attribution', 'Social content posts include signature line', 'Practice websites show "Powered by NP Sprout" footer', 'Non-intrusive, user can easily remove'] },
  { title: 'Facebook-First Badge Sharing', description: 'One-click Facebook/LinkedIn/X share menus on earned badges with platform-optimized share text', status: 'live', icon: Share2, phase: 'Growth Academy', details: ['Share dropdown on badge click (Facebook, LinkedIn, X, Copy)', 'Facebook-first casual tone in pre-written posts', 'OG-optimized course URLs for rich previews', 'Designed for PMHNP Facebook Group dynamics'] },
  { title: 'Universal Feature Tours', description: 'Guided 3-step tours on all 13 feature pages — Psychology Today, Bio Generator, Website Builder, Daily Moves, Market Intel, Templates, Growth Guide + 6 existing', status: 'live', icon: Sparkles, phase: 'Engagement', details: ['7 new feature tours added (psych-today, bio-generator, website-builder, daily-moves, market-intel, templates, growth-guide)', 'Consistent pattern: 3-step tour with icon, title, description', 'Auto-show on first visit, dismiss to localStorage', 'TourReplayButton for replaying dismissed tours'] },
  { title: 'Interactive Coach-Mark Tour', description: 'A mobile-first guided walkthrough that spotlights the real buttons and cards on a tool page with anchored, tap-through tooltips — not just an abstract description', status: 'live', icon: MousePointerClick, phase: 'Engagement', details: ['Spotlights actual on-page elements (Easy Button, Profile Gap card, tool tabs) with a precise masked cutout + ring', 'Mobile-first: bottom-sheet tooltip that scrolls each target into view; desktop: tooltip anchored beside the element with smart top/bottom placement', 'Accessible: role=dialog, Escape to dismiss, focus moves to the card and restores on close, 44px+ touch targets, no focus trap', 'User-triggered via a "Take the tour" button in every tool header + auto-starts once on first visit; replayable any time', 'Reusable engine (COACH_TOURS config + data-coach anchors) — piloted on Psychology Today, ready to roll to more tools', 'Complements the descriptive "How it works" side-sheet rather than replacing it'] },
  { title: 'Goal-to-Destination Bridge Banners', description: 'Contextual welcome banners on goal destination pages connecting onboarding choice to feature value', status: 'live', icon: Target, phase: 'Engagement', details: ['Psychology Today: visibility goal bridge banner', 'Bio Generator: brand goal bridge banner', 'Referral Builder: referrals goal bridge banner (existing)', 'Shows only on first visit for matching goal users'] },
  { title: 'FirstTimeExperience Empty States', description: 'Rich first-run experiences for Bio Generator, Website Builder, and Market Intelligence with quick steps and social proof', status: 'live', icon: Lightbulb, phase: 'Engagement', details: ['Bio Generator: 3-step quick start with platform/tone/SEO guidance', 'Website Builder: AI content generation CTA with time estimate', 'Market Intelligence: ZIP entry prompt with opportunity score preview', 'All include social proof stats and time estimates'] },
  { title: 'Visibility Dashboard', description: 'Cross-channel visibility status card — now upgraded into the 5-channel Growth Channels Checklist with one-tap activation (see Guided Journey)', status: 'complete', icon: Eye, phase: 'Engagement', details: ['Original 4-channel status grid (Psychology Today, Google Business, Website, Bio)', 'Milestone-based activation tracking', 'Evolved into the Growth Channels Checklist (5 channels + Referrals & Reviews)', 'Now includes one-tap "Activate" buttons that jump to each easy-button card'] },
  { title: 'Mobile Tab Overflow Fixes', description: 'Fixed Roadmap 12-tab overflow and Psychology Today 7-tab wrapping for mobile devices', status: 'live', icon: Smartphone, phase: 'Foundation', details: ['Roadmap: overflow-x-auto + flex-nowrap for horizontal scrolling', 'Psychology Today: h-auto + gap + padding for clean wrapping', 'Bio Generator: md:grid-cols-2 intermediate breakpoint added', 'All tab triggers maintain min 44px touch targets'] },
  // ─── Wave 2 Features ───
  { title: 'Template Gallery', description: '5 industry-specific website templates with pre-written content, FAQs, testimonials, and theme configuration', status: 'live', icon: LayoutTemplate, phase: 'Wave 2', details: ['Anxiety & Depression, Child/Adolescent, Telehealth, General Psych, Substance Use templates', 'Each template pre-fills hero, about, services, FAQ, testimonials, theme, and color', 'One-click apply with "Templates" button in Website Builder header', 'All content fully editable after applying'] },
  { title: 'Referral Received Tracking', description: 'Track inbound referrals from referring contacts — who sent patients, when, and how many', status: 'live', icon: UserCheck, phase: 'Wave 2', details: ['"Referrals In" stat card in pipeline dashboard (green highlight)', 'Per-contact referral count visible in Network Map and contact detail', 'Referral counts tracked via existing "Referral Received" activity type', 'Stats API returns totalReferralsReceived and referralsByContact breakdown'] },
  { title: 'Booking Widget Embed', description: 'Embed Calendly, Acuity, SimplePractice, or any booking link into your practice website', status: 'live', icon: Calendar, phase: 'Wave 2', details: ['New "Booking Link" field in Content tab', 'New "Book Appointment" section toggle in Design → Page Sections', 'Public site shows prominent "Schedule Now" CTA with booking redirect', 'Nav bar shows booking button if URL is configured'] },
  { title: 'Service-Specific Pages', description: 'Multi-page websites where each service gets its own SEO-optimized page with unique URL', status: 'live', icon: BookOpen, phase: 'Wave 2', details: ['New "Pages" tab in Website Builder for creating service pages', 'Each page gets URL like /practice/your-slug/anxiety-treatment', 'SEO fields: custom title, meta description per page', 'Service page links appear in public site navigation', 'Each page has hero, content, CTA, and cross-links to other services'] },
  { title: 'Network Map Visualization', description: 'Interactive canvas-based network graph showing all referral relationships, stages, and referral flow', status: 'live', icon: Activity, phase: 'Wave 2', details: ['New "Network" tab in Referral Builder', 'Force-directed graph layout: closer = stronger relationship', 'Color-coded by pipeline stage (gray → blue → amber → green)', 'Green badges on edges show referral count between contacts', 'Zoom, pan, and hover tooltips with contact details', 'Node size scales with referral volume'] },
  // ─── Wave 3 Features ───
  { title: 'Stage-Aware Template Integration', description: 'Smart outreach templates that surface automatically based on pipeline stage — pre-filled with contact details', status: 'live', icon: FileSignature, phase: 'Wave 3', details: ['"Suggested Outreach" section in contact detail panel', 'To Contact → Introduction Email, Phone Script, Drop-By Checklist', 'Contacted → Follow-Up Email, Coffee/Lunch Invite', 'Warm → Coffee/Lunch Invite, Community Intro Post', 'Referring → Thank-You Letter, Holiday Check-In', 'Templates auto-fill contact name, specialty, city, and practice'] },
  { title: 'Weekly Referral Digest Email', description: 'Automated weekly summary: follow-ups needed, new referrals received, pipeline health score, and action links', status: 'live', icon: MailOpen, phase: 'Wave 3', details: ['Sends every Monday at 11:00 AM ET to all users with pipeline contacts', 'Stats: follow-ups needed, new referrals this week, pipeline health score', 'Pipeline stage breakdown: To Contact → Contacted → Warm → Referring', 'Top 3 priority follow-up contacts with direct action links', 'Professional HTML email with one-click "Open Your Pipeline" CTA'] },
  // ─── Guided Journey (Easy-Button Experience) ───
  { title: 'Guided First Run', description: 'A one-screen welcome that reads each NP’s stated goal and routes them straight to the single highest-impact easy button — a first win in about 5 minutes, on mobile or desktop', status: 'live', icon: Rocket, phase: 'Guided Journey', details: ['Full-screen welcome shows once for new members, then never interrupts again', 'Reads onboarding goal (visibility, referrals, brand, patients) and picks the ONE best next action', 'Explains what the system does for them, the expected result, and the time it takes', 'Fully skippable — “I’ll explore on my own” — and every tool stays available in the sidebar (nothing hidden)', 'Deep-links to the exact easy-button card with a gentle highlight so there’s zero hunting'] },
  { title: 'Growth Channels Checklist', description: 'A single momentum card on the dashboard shows all 5 growth channels, which are active, and a one-tap button to switch on the next one', status: 'live', icon: Map, phase: 'Guided Journey', details: ['Tracks Psychology Today, Google Business, Referral Network, Practice Website, and Reviews in one place', '“X of 5 active” progress bar turns the growth plan into a clear, finishable checklist', 'Each inactive channel has a one-tap “Activate” button that jumps to its easy-button card', 'Collapsible and dismissible — shows the single next best channel when collapsed', 'Replaces the older 4-channel visibility grid with a fuller, action-oriented view'] },
  { title: 'Unified Practice Growth OS', description: 'The dashboard home now runs on one adaptive system that fuses each pillar learning and action state into a single loop with an always-current next move', status: 'live', icon: Sparkles, phase: 'Guided Journey', details: ['Five pillars, each pairing a tool with its Academy course (Psychology Today, Google Business, Referrals, Website, Reviews)', 'Per-pillar Learn + Act signals: finishing a lesson lights up the tool; activating a tool suggests the lesson', 'Four adaptive states per pillar: Start here, Ready to apply, Level up, Mastered', 'A next-move spotlight always surfaces the single highest-value action', 'Shows X of 5 pillars mastered plus Academy lesson count in one place'] },
  { title: 'In-Tool Knowledge Checks', description: 'A built-in coaching panel on every tool now ends with a one-question knowledge check, so members lock in the key play right where they work and earn points for getting it right', status: 'live', icon: Brain, phase: 'Guided Journey', details: ['One high-signal, HIPAA-safe question inside all 10 tools', 'Instant right/wrong feedback with a plain-language explanation', 'Earns 10 points once per tool; passed state persists across visits', 'Got it — apply it now collapses the lesson so members act immediately', 'Turns every tool visit into a micro-learning moment (learn in the flow of work)'] },
  { title: 'Pillar Mastery Share Moment', description: 'When a member masters a pillar, a one-tap Share your win moment pre-writes a PMHNP post and routes it into the same peer communities the Community Groups tool targets, with personal referral attribution', status: 'live', icon: Share2, phase: 'Guided Journey', details: ['Share your win button appears on the Growth OS once 1+ pillar is mastered', 'Pre-written, HIPAA-safe posts for Facebook, LinkedIn, and X', 'Post in your PMHNP communities copies the message and opens PMHNP Facebook groups', 'Every share and public certificate carries the member referral link', 'Sign-ups are attributed back through the existing academy referral loop', 'All shares tracked as ShareEvents for growth analytics'] },
  { title: 'Always-On Next Best Action', description: 'A persistent “your next move” chip that always shows the single most valuable thing to do next, from anywhere in the app', status: 'live', icon: Zap, phase: 'Guided Journey', details: ['Reads progress across all channels and surfaces one clear recommendation', 'Available on every page so members never wonder “what now?”', 'Respects goals and recent activity — adapts as channels get activated', 'One tap takes them straight to the recommended easy button'] },
  { title: 'In-Context Proof & Forecasts', description: 'Plain-language “what this does for you” numbers shown right on each feature — expected reach, inquiries, or time saved — so value is obvious before acting', status: 'live', icon: TrendingUp, phase: 'Guided Journey', details: ['Every easy button explains the realistic outcome in NP-friendly terms', 'Uses conservative, HIPAA-safe framing — no guarantees or invented testimonials', 'Turns “another feature” into “here’s the payoff”', 'Reinforces momentum by showing progress after each win'] },
  { title: 'Universal Command Search', description: 'A single search/command bar to jump to any tool, task, or setting instantly — keeps every capability one keystroke away without cluttering the screen', status: 'live', icon: Search, phase: 'Guided Journey', details: ['Type to find any feature, page, or action', 'Keeps the interface simple while preserving full power for advanced users', 'Keyboard-first on desktop, tap-friendly on mobile', 'Reduces confusion without removing any capability'] },
  { title: 'Conversational Website Edits', description: 'Refine your practice website by describing changes in plain language — “make it warmer,” “add a section about anxiety” — instead of hunting through settings', status: 'live', icon: Wand2, phase: 'Guided Journey', details: ['Describe the change; the system applies it and shows a preview', 'Lowers the effort of polishing a site to near zero', 'All manual controls remain for those who want them', 'Extends the one-click website into an ongoing easy button'] },
  // --- Website Studio (Mobirise-style on-page editing) ---
  { title: 'Guided Website Launch', description: 'A step-by-step launch flow that turns a blank slate into a published practice site in minutes — pick a starting point, confirm the essentials, and go live', status: 'live', icon: Rocket, phase: 'Website Studio', details: ['One friendly wizard replaces the old empty builder for first-time users', 'Choose a curated PMHNP template or let AI draft the whole site', 'Confirm practice name, focus, and booking link, then publish', 'Skippable at any point; the full editor stays available for power users', 'Gets a real, shareable website live as the first win'] },
  { title: 'Edit on the Page', description: 'A Mobirise-style on-page editor: click any text to change it, hover a section for move/hide/regenerate controls, add curated sections, and ask a built-in assistant for changes in plain language', status: 'live', icon: MousePointerClick, phase: 'Website Studio', details: ['Inline click-to-edit for headlines, about, services, testimonials, and FAQ with autosave', 'Per-section hover toolbar: move up/down, hide, regenerate with AI, and a settings popover', 'Add-a-section picker inserts pre-styled, PMHNP-relevant blocks exactly where you want them', 'Persistent Ask the site assistant bar applies natural-language edits instantly', 'Structured blocks keep every layout on-brand and mobile-perfect automatically', 'Toggle between Edit on Page and the Advanced Editor at any time'] },
  { title: 'Section Style Variants', description: 'Swap any hero, about, or services section between several pre-built layouts — same content, a fresh look — without touching a single setting', status: 'live', icon: LayoutTemplate, phase: 'Website Studio', details: ['Hero can switch between centered, split-image, and left-aligned layouts', 'About section offers photo-left, stacked, and text-only arrangements', 'Services render as cards, a clean list, or a compact grid', 'One click on the Layout control restyles the section instantly', 'Every variant stays on-brand and mobile-perfect automatically'] },
  { title: 'Inline Image Management', description: 'Swap your hero and provider photos right on the canvas — choose from a curated, calming image library or upload your own in seconds', status: 'live', icon: ImageIcon, phase: 'Website Studio', details: ['Click any image on the page to open the picker', 'Curated library of professional, practice-appropriate photos', 'Upload your own headshot or office photo directly', 'Remove an image to fall back to a clean gradient', 'Changes preview live and publish with the rest of your edits'] },
  { title: 'Design Presets (Palette + Fonts)', description: 'Restyle the whole site in one click with coordinated color palettes and professional font pairings tuned for mental-health practices', status: 'live', icon: Palette, phase: 'Website Studio', details: ['Six calming, accessible color palettes including the signature navy', 'Five curated heading + body font pairings for a polished, trustworthy feel', 'Applied live across the canvas and the published site', 'No design skills needed — every combination is pre-vetted', 'Fonts load automatically on your public website'] },
  { title: 'Activation Start Screen', description: 'A cinematic "why a website matters" welcome that sells the outcome before the builder opens — with live proof stats and a one-click start', status: 'live', icon: Rocket, phase: 'Website Studio', details: ['Navy hero with the core promise: a patient-ready site in about 5 minutes', 'Conversion proof chips (booking rates, reviews lift, mobile-first, HIPAA-aware)', 'Template preview row with a per-template "why this converts" explainer', 'Primary Build my website CTA plus a start-blank escape hatch', 'Shown to first-time builders, then hands off to the guided wizard'] },
  { title: 'Launch Nudges', description: 'A gentle Dashboard prompt that reminds providers without a published site to finish and launch it — dismissible and non-intrusive', status: 'live', icon: Bell, phase: 'Website Studio', details: ['Appears only when the user has not published a website yet', 'One-tap link straight into the website builder', 'Dismissible with persistence so it never nags', 'Keeps the highest-value activation action top of mind'] },
  { title: 'Share Your Site', description: 'A first-publish celebration plus a clean share panel — copy link, social buttons, and a downloadable QR code for print materials', status: 'live', icon: Share2, phase: 'Website Studio', details: ['Celebration share moment fires on the very first publish', 'One-click copy link and Facebook/LinkedIn share', 'Downloadable, brand-colored QR code for business cards and flyers', 'Optional, dismissible "Made with" credit that drives word-of-mouth'] },
  { title: 'Public Marketing Page', description: 'A dedicated, shareable landing page for the website builder — problem framing, template gallery, conversion proof, and a clear path to sign up', status: 'live', icon: Globe, phase: 'Website Studio', details: ['SEO-optimized public route at /practice-websites', 'Template gallery with why-it-converts rationale for each design', 'Problem, how-it-works, niche credibility, and FAQ sections', 'Doubles as the destination for shared and word-of-mouth traffic'] },
  { title: 'Converting Website Checklist', description: 'A free, print-friendly lead magnet: the 8 things every psychiatric practice website needs to turn visitors into booked patients', status: 'live', icon: CheckCircle2, phase: 'Website Studio', details: ['Eight essentials with plain-English "do this" guidance each', 'Print or save-as-PDF friendly layout', 'Ties into the Practice Website academy course', 'Linked from the marketing page and the builder start screen'] },
  { title: 'Draft & Publish Control', description: 'Edit freely as a private draft, then publish when you are ready — with a clear indicator whenever you have unpublished changes', status: 'live', icon: Rocket, phase: 'Website Studio', details: ['Autosaved drafts never change your live site until you publish', 'A badge shows Unpublished changes vs. Live and up to date at a glance', 'A friendly confirmation makes publishing deliberate and clear', 'Publish freezes a snapshot so visitors always see a complete version', 'Take the site offline or republish updates anytime'] },
  // --- MVP Simplification (de-clutter for launch) ---
  { title: 'Simplified Starter Navigation', description: 'A cleaner sidebar organized around what a practice actually does — Home, Grow your practice, Learn, and Account — with advanced tools tucked into a "More tools" drawer so nothing is lost', status: 'live', icon: LayoutDashboard, phase: 'MVP Simplification', details: ['Grouped nav: Home, Grow your practice (Get Found on Google, Psychology Today, Website, Referrals, Reviews), Learn, Account', 'Collapsible "More tools" drawer holds power features (Ask the Coach, Write My Bio, Content, Community Groups, My Results)', 'Remembers whether the drawer is open and auto-expands when you are on one of its pages', 'Every tool remains reachable — nothing removed, just organized', 'Plain-language names: PT Optimizer → Psychology Today, Analytics → My Results, Bio Generator → Write My Bio'] },
  { title: 'Unified Tool Headers', description: 'Every tool now opens with one consistent header — a clear title, a one-line description, a "How it works" explainer, and a guided tour — replacing the old stack of banners', status: 'live', icon: Sparkles, phase: 'MVP Simplification', details: ['Single header pattern across Referrals, Reviews, Psychology Today, Write My Bio, My Results, Community Groups, and Market Intel', 'Built-in "How it works" side-sheet folds the education content in on demand instead of always-on banners', '"Take the tour" button appears wherever an interactive walkthrough exists', 'Value forecasts now show on first visit only, keeping return visits clean', 'Removes duplicate headers and stacked callouts for a calmer first impression'] },
  { title: 'Focused Home & Referrals', description: 'The dashboard home leads with the single next best move and the guided journey, while Referrals hides advanced follow-up automation behind the pipeline until it is needed', status: 'live', icon: Rocket, phase: 'MVP Simplification', details: ['"Today’s Plan" home surfaces the guided journey card at the top glance', 'Next Best Action now blends the adaptive Growth OS move with existing recommendations', 'Referrals shows Pipeline and Cards up front; Follow-Ups stays available via deep link and command search', 'Held-back power tools (Market Intel, Lead Attribution, Playbook) remain on their routes and in ⌘K search', 'De-clutter only — no features deleted'] },
  { title: 'Progressive Disclosure Polish', description: 'A second de-clutter pass that leads with the numbers and answers that matter, then tucks the deeper detail one tap away across the busiest screens', status: 'live', icon: Sparkles, phase: 'MVP Simplification', details: ['My Results opens with four big headline numbers; charts, AI insights, and goals now sit behind a "See details" toggle', 'Community Groups shows four core tabs (Discover, My Groups, Composer, Planner) with Engage and Google Business Posts moved into a "More" menu', 'Home journey card celebrates a calm "You are all set" state once every growth step is mastered instead of always nagging', 'Psychology Today shows a single first-visit proof callout instead of stacking two', 'Improved text contrast on landing and helper copy for easier reading'] },
  { title: 'Mobile-Ready Tab Navigation', description: 'The busiest tool screens now show only their core tabs up front and tuck the rest into a "More" menu, so nothing overflows or wraps awkwardly on a phone', status: 'live', icon: LayoutDashboard, phase: 'MVP Simplification', details: ['Psychology Today shows four core tabs (Guided Builder, ZIP Rotation, Profile Refresh, Headlines) with Competition Intel, Inquiry Pulse, and Video & Photo in a "More" menu', 'The Referral Pipeline shows Pipeline, Discover, List, and AI Coach up front with Cards and Network in "More"', 'Same core-plus-More pattern already applied to Community Groups', 'Every tab remains one tap away — nothing removed, deep links still work', 'Verified on desktop and mobile widths'] },
  { title: 'Just-in-Time Profile Unlocks', description: 'Instead of front-loading a long setup form, each tool asks only for the detail it needs — right when it unlocks real value — and remembers your answer everywhere so you are never asked twice', status: 'live', icon: Sparkles, phase: 'MVP Simplification', details: ['Licensed states are captured inside Market Intelligence and ZIP Rotation, framed as unlocking multi-market reach — not as a signup chore', 'Answers save to one shared practice profile, so a state or ZIP added in one tool instantly appears in every other tool', 'Market Intelligence now prefills your known office ZIP so you do not retype it', 'Location scouting automatically scopes to the states you are licensed in'] },
  { title: 'Guided Google Setup Tracker', description: 'Get Found on Google is now a step-by-step tracker that remembers your progress — one action at a time, with the hard parts done for you', status: 'live', icon: Map, phase: 'MVP Simplification', details: ['Turns your 4-question result into a personalized, checkable setup plan with a progress bar and resume-where-you-left-off', 'One step open at a time so the screen stays calm on a phone', 'Deep links drop you straight into the right Google Business Profile screens', 'Done-for-you assists: an AI-drafted business description, a 45-60 second video-verification script with a shot list, and service areas pre-filled from your profile', 'Hands off to the Content Calendar and Review Booster to keep momentum going', 'The full guide and myth-busters stay one tap away as a collapsible reference', 'Note: step completion is self-reported today — live Google verification is a planned next step'] },
  { title: 'Calm Tool Front Doors', description: 'Busy tools now open with a simple "what would you like to do?" screen instead of showing everything at once — you pick one thing and just that tool opens', status: 'live', icon: MousePointerClick, phase: 'MVP Simplification', details: ['Reviews opens with three clear choices — get more Google reviews, reply to a review you received, or collect private feedback first', 'Referrals opens with two clear choices — build & nurture your referral network, or design & send referral cards', 'Picking one opens just that tool; the rest stay tucked away until you need them', 'Once you have used a tool, you skip the menu next time and jump straight back into where you left off', 'A quick switcher lets you hop between the tools without losing your place', 'Nothing removed — every tool is still one tap away, and deep links still work', 'Reusable pattern rolled out to Reviews and Referrals; Psychology Today is next'] },
  { title: 'Adaptive Onboarding First Win', description: 'The last onboarding step now delivers a goal-specific win in motion — real nearby providers, a Google Business path, your first daily moves, or a bio draft handed off for refinement', status: 'live', icon: Wand2, phase: 'MVP Simplification', details: ['Referrals goal: a live NPI Registry scan during onboarding shows real referral-fit providers near your ZIP, plus a drafted intro email — then drops you into your pipeline', 'Visibility goal: one quick question — have a Google Business Profile? Yes gets a drafted Google post; No gets a drafted profile description plus a 5-step claim checklist', 'Patients goal: your first 3 daily moves previewed with move #1 highlighted — "Start Move 1 Now" lands you on the dashboard', 'Brand goal: your bio arrives framed as a first draft and is handed off to Write My Bio for refinement together', 'Every path ends one click from using the deliverable inside the app — nothing assumes tools you do not have yet'] },
  { title: 'Referral Hub Declutter', description: 'The Referral Pipeline now leads with the pipeline itself — education shows on first visit only and the profile prompt shrinks to a slim one-line banner', status: 'live', icon: LayoutDashboard, phase: 'MVP Simplification', details: ['Page opens with the header, stats, and pipeline board — the work surface is the star', '"Why this matters" value forecast now appears on your first visit only', 'The "what we know about you" profile card is now a slim one-tap banner that expands only when you want it', 'The banner disappears entirely once your profile is complete', 'Same full profile editor underneath — nothing removed, just calmer'] },
  { title: 'Post-Onboarding Landing Declutter', description: 'Your first minutes after onboarding are now calm and focused — no false alarms, no duplicate welcomes, and the page you land on leads with the thing you came to do', status: 'live', icon: Sparkles, phase: 'MVP Simplification', details: ['No more day-zero false alarms: the streak "at risk" banner and "Pipeline Needs Attention" nudge now wait until you have real history', 'The "Let’s get your first win" pop-up no longer repeats after onboarding already delivered your first win', 'The dashboard greets you and puts today’s moves first — the journey card and momentum details now sit just below the work', 'Dashboard education shows on your first visit only, keeping return visits clean', 'Arriving at Write My Bio from onboarding opens straight onto your draft, with tours and explainers held back for later visits'] },
  { title: 'Focused MVP Release', description: 'The app now launches with two finished tools you can win with today — your Practice Website and your Referral Network — plus the full Growth Academy. Every other tool stays visible with its full description, marked "Coming soon," and points you to the course that teaches it now', status: 'live', icon: Focus, phase: 'MVP Simplification', details: ['Home opens on two clear pillars: Get your website live, and Build your referral network — with daily moves filtered to those two goals', 'Coming-soon tools (Psychology Today, Get Found on Google, Reviews, Community Groups, Bio, Social Content, Content Calendar, Growth Advisor, Analytics, Market Intelligence, Lead Attribution) keep their full descriptions, link to the Academy course that covers them today, offer the closest thing you can do now, and let you ask to be notified', 'The Academy keeps all 10 courses live — nothing removed — with "Tool available now" labels and courses that pair with a live tool sorted first', 'Onboarding forks to two tracks (referrals or website) and lands you in the matching tool with a first win', 'Referral tools tightened: one Card Studio for designing, ordering, and tracking handwritten cards, plus pipeline and contact fixes', 'New public landing pages: /practice-websites refreshed and a new /referral-network page, with honest "Available now" / "Coming soon" chips on the home page and no fabricated statistics', 'Applies to every account — no grandfathering. Admins can switch Focused mode off under Admin → Config → Release Mode to reveal every tool again'] },
  { title: 'Website Launch Review + AI-First Draft', description: 'Finishing the website wizard now lands you on a single calm review of your own site — real name, real focus areas, real area — with a short readiness checklist and one Publish button. No stacked intro cards, no placeholder copy, no restart', status: 'live', icon: Globe, phase: 'MVP Simplification', details: ['Your draft is saved the instant you finish the wizard, written from your answers — never a blank "Your Name" template. AI then upgrades the copy in your voice; if it cannot finish in time, the starter draft stands and a one-tap "Write with AI" button waits in the review', 'AI copy follows a practice-type playbook: plain language at a 6th–8th grade reading level, benefit-first headlines that name the concern, real trust signals, no outcome guarantees, no invented testimonials, and a 988 crisis note', 'The Launch Review replaces seven intro surfaces with one header: "Your website is almost ready", an 8-item checklist (5 essentials) that scrolls to the exact section on the page, Publish once essentials are done, and a small "How this works" link', 'After your first publish, three next steps appear: pair the site with your referral network, open the practice-website course, and an honest "Coming soon" card for Get Found on Google', 'Home-page recommendations now respect the focused release — nothing nudges you toward a Coming-soon tool like Psychology Today', 'Built to extend: adding a new practice type (family practice, women\'s health) is one playbook entry — the writer, the instant draft, and the checklist all follow it'] },
  { title: 'Public Site Honesty & Polish Pass', description: 'Your live practice site now shows only what is true about you — real name or practice name, real licenses and insurers, no sample reviews, no stock photo standing in for you — with cleaner section layout on every screen size', status: 'live', icon: Globe, phase: 'MVP Simplification', details: ['Sample template reviews never appear on a live site; the editor shows an amber note that they are hidden until you add real testimonials', 'Trust badges are data-backed only: your certifications, years in practice, licensed states, and accepted insurers — no invented "Board-Certified" or "Telehealth Available" labels', 'The About heading uses your real name, then your practice name, then "About the Practice" — never a login handle like "testing"', 'No stock photo is shown as "you"; About renders text-only until you upload a provider photo', 'Hero eyebrow shows "Psychiatric Care · City, ST" and the contact card lists your city, state, ZIP, licensed states, and accepted insurers', 'Comma-separated service lists become a compact checklist grid; Insurance, FAQ, Booking, and Contact sections share the same centered title style', 'Choosing a new look keeps every word you have written — templates only fill empty fields and never add sample testimonials', 'The "How was your experience?" review prompt appears only once a Google Business listing is connected'] },
  { title: 'Release Notes & Change Log', description: 'The Roadmap now carries an in-depth Release Notes tab — every shipped change described by what changed, why it matters to your practice, and how to use it — and every future change updates both the Feature Tracker and the Release Notes', status: 'live', icon: FileText, phase: 'MVP Simplification', details: ['New Release Notes tab on the Roadmap, newest release first, with the latest release expanded by default', 'Each release lists its changes in depth (what / why / how), plus fixes, known limits, and how it was verified', 'Filter by area — Website, Referrals, Academy, Home & Navigation, Onboarding, Google, Public Pages, Platform — and expand or collapse all releases at once', 'Eleven releases seeded from the full build history; earlier releases whose exact day is not recorded are dated to the month and marked "approx." rather than given an invented date', 'Standing process: from now on, every change ships with a Feature Tracker update and a Release Notes entry'] },
  { title: 'Roadmap Navigation Cleanup + Release Notes URL', description: 'Roadmap tabs now sit directly under the title in four labeled groups instead of a side-scrolling strip below a tall card, the active tab lives in the URL, and Release Notes has its own page at /release-notes', status: 'live', icon: Map, phase: 'MVP Simplification', details: ['Tabs grouped as What\'s shipped, Product strategy, Academy & members, and Quality — pills wrap on small screens instead of scrolling off the edge', 'The selected tab is in the address bar (e.g. /roadmap?tab=release-notes) so it can be shared or bookmarked; Feature Tracker is the default tab', 'New standalone /release-notes page with a sidebar link under Account and a ⌘K search entry', 'The "One Practice Growth OS" north-star card moved into its own North Star tab — nothing removed'] },
  { title: 'Ownership Homepage Variation + Split Test', description: 'A second homepage built on the "own your growth, don\'t rent a listing" angle runs alongside the original; you choose which visitors see (new, original, or a 50/50 split) from Admin → Config, with a Starter tier, an honest listing-services comparison page, a free instant Visibility Check, Google sign-in, and an llms.txt for AI assistants', status: 'live', icon: Globe, phase: 'MVP Simplification', details: ['New homepage variation with product illustrations instead of stock photos, three pillars (website you own, referral pipeline you run, know-how you keep), and job-named pricing tiers', 'Original homepage kept intact; switch between ownership / original / split in Admin → Config → Homepage Variant, or preview either with /?v=ownership and /?v=original', 'Split mode pins each visitor to one variation for 90 days and records exposures and attributed signups, shown as a conversion readout in Admin → Config', 'Starter tier ($39/mo: 75 contacts, 10 searches/day, 25 AI drafts/month) added to pricing and to plan limits; no billing is wired yet', '/compare/listing-services — a generic, honest side-by-side of done-for-you directory plans vs. owning your growth', '/visibility-check — instant, no-email check of NPI record, NPI address consistency, practice website here, and referral sources in your ZIP area; anything unverifiable is marked "Couldn\'t check"', 'Google sign-in button on both homepages (appears once Google credentials are configured); Google accounts link to an existing email account safely', '/llms.txt describes what is live, what is coming, pricing, and audience so AI assistants answer accurately'] },
  { title: 'Simplified Homepage Variation (B) + A/B Switch', description: 'Variation B rewritten in plain language around outcomes ("More patients. Less marketing.") with a six-section layout, and a floating front-end switch to flip between Variation A (original) and B', status: 'live', icon: Globe, phase: 'MVP Simplification', details: ['"Own, don\'t rent" framing dropped — most solo PMHNPs are not weighing directories as a strategy; the page now explains where patients come from: be easy to find, get referred, know what to do next', 'Six sections instead of eleven: hero with one website illustration, How it works, Your first week, Academy course chips, Pricing, final CTA; scroll-reveal animation removed', 'Pricing jobs renamed Get set up / Build your referral list / Stay top of mind; prices and limits unchanged', 'Floating A/B switch (bottom-left) appears after opening /?v=original or /?v=ownership while signed out; pinned by a 30-day preview cookie, hidden with ×', 'Admin readout labels variations A · Original and B · Simplified'] },
  { title: 'Website Tiers (Basic vs. Full) + Variation B Design Pass', description: 'Free plan gets a Basic one-page website; Starter unlocks the Full website (service pages, Write with AI, photo uploads, no "Made with" line) — enforced on the server, surfaced as quiet locks in the builder, and reflected in a three-tier Subscription tab. Variation B redesigned as an editorial, typography-led page', status: 'live', icon: Globe, phase: 'MVP Simplification', details: ['Single source of truth for what each plan\'s website includes; all six templates stay available on Free', 'Service-page creation, Write-with-AI edits, photo uploads and hiding the footer line return an upgrade-required response for Free accounts; the public page re-checks the owner\'s plan', 'Builder shows dashed "Starter" notices linking to /settings?tab=subscription instead of hidden or failing buttons; existing pages untouched', 'Settings → Subscription shows Free / Starter $39 / Pro $99 with website level per tier (billing still coming soon)', 'Variation B: editorial hero with serif-italic accent and realistic practice-site illustration, numbered How it works on a warm band, first-week timeline, hairline pricing columns, light footer; unused mocks deleted'] },
  { title: 'Interactive "How it works" (B) + Original Homepage Design Pass', description: 'The default homepage now has a click-through "How it works" that swaps the product illustration per step and auto-advances until you interact. Separately, the original homepage keeps all its copy and sections but was restyled to a calm editorial palette — one navy accent, ink text, warm bands, hairline white cards — so it no longer reads like a colorful template', status: 'live', icon: Globe, phase: 'MVP Simplification', details: ['Default homepage (B): three-step "How it works" is interactive — click a step to expand it and swap the illustration (practice site, referral intro, daily task); auto-advances until first interaction, then pauses', 'Original homepage (A1): same words, sections and order — restyled to a single navy accent, ink text, warm neutral bands and hairline-bordered white cards', 'Decolorized across the tools grid, Day 7 / 14 / 30 timeline, first-week panel, website-builder band, handwritten-letter spotlight, objection columns and Growth Academy', 'Objection section keeps its concern-vs-reality contrast (now neutral warm vs. soft navy instead of red vs. green); testimonial rating stars keep their gold', 'Preview the original homepage signed out at /?v=original; the floating switch flips A1 / A2 / B'] },
  { title: 'Variation A2 — Original Homepage, Redesigned', description: 'Third homepage variation: the original page\'s copy, sections and order re-set in the editorial design language (typography, hairlines, single navy accent, warm bands, numbered lists). A1 untouched; switchable via the floating A1 / A2 / B switch and /?v=original-enhanced', status: 'live', icon: Globe, phase: 'MVP Simplification', details: ['New components/landing-page-a2.tsx with the same content as the original homepage, presented in the Variation B design language', 'Variant ids: original (A1), original-enhanced (A2), ownership (B); labels A1 · Original / A2 · Original, redesigned / B · Simplified', 'Floating switch shows three buttons (short A1 / A2 / B labels on phones)', 'Admin → Config → Homepage Variant accepts original-enhanced as mode; stats readout adds an A2 column; signups from A2 attributed to it', 'Split mode unchanged: still A1 vs B only'] },
  { title: 'Public Marketing Pages — Professionalism/Design Pass', description: 'The three standalone public pages — /practice-websites, /referral-network, and /compare/listing-services — were restyled to the same calm editorial palette as the homepage, keeping every word and section but removing the multi-color-gradient look that read like a generic template', status: 'live', icon: Globe, phase: 'MVP Simplification', details: ['Hero backgrounds on /practice-websites and /referral-network changed from a three-stop navy gradient with a dot-grid texture and a cyan glow to a single solid navy', 'Warm section bands (templates, how-it-works) changed from a tinted gradient with floating blur blobs to a solid warm neutral', 'Referral pipeline sample changed from slate/blue/amber/emerald stages to a single-navy shade progression; course and icon tiles, the bell icon, and the Card Studio chip all decolorized to navy', '/compare/listing-services (already clean) aligned to the warm-neutral tint on its header pill, table header, and button hover', 'Copy and structure unchanged; browser-window mock dots kept as a legitimate convention'] },
  { title: 'Practice-Websites Hero + Handwritten Proof on Referrals', description: 'The /practice-websites page now opens with a two-column hero that shows a realistic practice-site mock beside the copy instead of empty navy space, and the /referral-network handwritten-card spotlight (photo kept) gained proof stats over the image plus a "Why handwritten cards win" benchmark block', status: 'live', icon: Globe, phase: 'MVP Simplification', details: ['/practice-websites above-the-fold rebuilt as two columns: same copy on the left, a fictional practice-site mock on the right in an offset frame; stat strip below unchanged; mock hidden on true mobile so copy leads', 'Referral handwritten spotlight keeps the nurse-practitioner writing-a-card photo and adds two stat cards over it (99% open rate vs 21% email; 37x response vs email)', 'New "Why handwritten cards win" block on the referral page lists 4.09% healthcare direct-mail response rate, 135% personalization lift, 509% more revenue from direct-mail leads', 'All five figures reuse the homepage numbers and are labeled as industry direct-mail benchmarks, not guarantees; copy on both pages otherwise unchanged'] },
  { title: 'Warmth Pass — Provider Imagery Across Homepages & Public Pages', description: 'Every homepage variation and the public marketing pages gained a consistent "warmth" treatment — real-feeling photos of nurse practitioners running their practices in an offset "Made for you" collage, with gentle fade-in-on-scroll motion — so the front door feels human instead of just clean navy chrome. Approved first on the default homepage, then rolled out identically everywhere', status: 'live', icon: Globe, phase: 'MVP Simplification', details: ['Warm provider photography added to all three homepage variations (A1, A2, and the default) and to /practice-websites and /referral-network', 'New "Made for you" human band with an offset photo collage (laptop home office, tablet in clinic, telehealth call, coffee-and-phone, plant-filled office), matching the version approved on the default homepage', 'Gentle fade-in-on-scroll motion so sections arrive calmly instead of snapping in', 'Existing hero layouts and all copy left unchanged; the two non-default homepage heroes get warmth from the mid-page band rather than a hero photo swap', 'Honest by design — generic provider photos never labeled as named customers, no invented testimonials/quotes/faces/metrics, no directory logos'] },
  { title: 'Directory Listings Engine — audit, copy pack, self-serve + assisted lanes', description: 'A Directory Listings tool that gets a PMHNP listed where patients search: a free Google visibility audit, copy generated from one master profile and sized for each directory, tracked booking links, a self-serve lane for the easy directories and a done-for-you lane on Pro for Google Business Profile (telehealth video verification), Apple, Bing and Zocdoc. Public /directory-listings page with the embedded audit; Admin → Listings Ops with the assist queue and a must-complete setup checklist.', status: 'live', icon: Globe, phase: 'MVP Simplification', details: ['/listings dashboard: audit from your profile (3/day), copy pack you edit and approve, directories grouped into Quick wins / Worth the afternoon / We handle these, task panel with paste-ready fields, steps, claim link and Mark live', 'Plan mapping: TherapyDen + Mental Health Match on Free; Psychology Today, Healthgrades, WebMD/Vitals, Facebook, Therapist.com, GoodTherapy self-serve on Starter; Google, Apple, Bing, Zocdoc assisted on Pro (PT/Healthgrades/WebMD also assisted on request)', 'Every account is created in the NP\'s name — cancel and the listings stay', 'Tracked links /l/{practice}/{directory} record clicks and forward with UTMs; Directory Listings added as the sixth Channels Activated channel', '/directory-listings public page: hero with free audit form, how it works, directory set, Free $0 / Starter $39 / Pro $99 cards, honest comparison vs done-for-you services, ownership promise, FAQ', 'Admin → Listings Ops: assist queue with rep paste-ready view, setup checklist (Serper auto-detected, GBP org + video kit, Apple partner, Bing agency, ToS review, ownership clause, rep training), publisher registry with pause switch, audit log', 'Audit uses a Google SERP API (Serper); ~5–6 searches per audit; public audits limited to 2 per email per day and create a lead'] },
  { title: 'Directory Listings — one form, done for you', description: 'The Directory Listings tool was re-centered on a single five-minute intake form. A member tells us about their practice once; the system writes the copy pack, enrolls every directory included in their plan into the team queue, and shows a "We\'re handling it" tracker with what is live, what is being set up and what needs them. The per-directory workbench (copy pack, step-by-step guides, audit, attribution) is still one click away for members who prefer to do it themselves. Public /directory-listings re-pitched to the one-form promise.', status: 'live', icon: Globe, phase: 'MVP Simplification', details: ['One intake form (practice name, NPI, phone, website, booking link, states, city, specialties, insurance, fees, years, bio, tagline, notes) saves the master profile and stamps the intake date', 'Every directory included in the member\'s plan is enrolled as a team request in one step — Free: TherapyDen + Mental Health Match; Starter: + Psychology Today, Healthgrades, WebMD/Vitals, Facebook, Therapist.com, GoodTherapy; Pro: + Google Business Profile, Apple, Bing, Zocdoc', '"We\'re handling it" tracker: live-of-included progress, Being set up / Needs you / Your copy counters, amber cards for anything a directory needs from the member, locked directories shown with a plan upsell', 'Update my details re-opens the form; saving regenerates copy and enrolls any newly included directories without touching live ones', 'Workbench toggle keeps the full self-serve experience (audit, copy pack editor, task sheets, Mark live) for members who want it', 'Admin → Listings Ops queue receives intake enrollments automatically (lane: assisted, status: requested); plan summaries rewritten around done-for-you'] },
  { title: 'Listings automation ladder — publisher API adapters', description: 'Replace the team\'s manual steps with system-side publishing where a directory offers an API: Google Business Profile API (create/update, video-verification scheduling), Apple Business Connect API, Bing Places bulk/agency upload, Meta Graph (Facebook Page), and an optional aggregator (Synup-class) for the long tail of general local directories. Each adapter reports back to the tracker so the team only touches exceptions', status: 'planned', icon: Zap, phase: 'Integrations', details: ['Adapter interface: create → verify → update → read-back status, one per publisher', 'Google Business Profile organization account + API access required first (Setup checklist item)', 'Apple Business Connect and Bing Places agency accounts (Setup checklist items)', 'Meta Graph for Facebook Page fields', 'Aggregator evaluation (Synup/Yext-class) for long-tail general directories, only if attribution shows they send patients', 'Psychology Today, TherapyDen, GoodTherapy, Healthgrades, WebMD and Zocdoc have no public write API — these stay team-completed with paste-ready fields and browser-assist tooling'] },
  { title: 'Listings drift monitor + NPPES sync', description: 'Weekly re-audit of every live listing (name, phone, states, booking link) against the master profile, with an NPPES lookup to flag mismatched NPI records; drift creates a queue task automatically and notifies the member only when they need to act', status: 'planned', icon: RefreshCw, phase: 'Integrations', details: ['Scheduled Google re-audit per member (rate-limited, paid search credits guarded)', 'NPPES public registry check for name/address/taxonomy consistency', 'Drift → team task with the exact field to fix; member sees it as "Needs you" only if a login or document is required'] },
  { title: 'Directory reviews + HIPAA-safe reply drafts', description: 'Pull new reviews from Google, Healthgrades and Zocdoc into one inbox; draft replies that never confirm a care relationship; alert on new reviews', status: 'planned', icon: MessageSquare, phase: 'Future', details: ['Google Business Profile reviews via API; Healthgrades/Zocdoc via team check-in until an API is available', 'Reply drafts follow HIPAA-safe templates (no confirmation the reviewer is a patient)', 'Feeds the Reputation area on the dashboard'] },
  { title: 'Directory Listings Landing Page + Listings in Every Top Nav', description: 'The public /directory-listings page rebuilt as a full product landing page — hero with the free audit, fact strip, illustrated tracker, how it works, the one form, all twelve directories as cards, telehealth, plans, honest comparison, ownership promise, FAQ, final CTA. Listings now linked from the top nav and footer of all three homepage variations and both sibling public pages, with a feature card on the homepages', status: 'live', icon: Globe, phase: 'MVP Simplification', details: ['Fourteen sections built around the one-form promise; tracker mock is a labeled fictional practice', 'Fact strip: one form, twelve directories, hands-on hours saved (our estimate, footnoted), $0 markup on directory fees', 'Twelve directory cards show fee, our time estimate and whether we verify or set up', 'Listings link in desktop + mobile nav and footer on A1, A2, B, /practice-websites, /referral-network', 'Directory Listings feature card on A1 and A2; fourth what-you-get item on the default homepage; "two tools" copy now three'] },
  { title: 'Product Owner Briefing Page (internal)', description: 'A single confidential page for the incoming product owner that pulls the last 48 hours into one place — the releases, the three homepage variations, the streamlined landing pages, the directory-listings engine, competitor research on Blume Health, an honest channel read, and pricing left open as their decision. Reachable only by direct URL: not in the nav, not in the sitemap, and no-indexed', status: 'live', icon: Globe, phase: 'MVP Simplification', details: ['Standalone /product-owner page with a sticky table of contents and preview links to each homepage variation', 'Blume Health research section: positioning, the reality behind "40+ directories", their tiers next to ours; the ~450-client figure flagged as an unverified claim', 'Channel-weighting read: directories are part of the puzzle (need rotation to matter), referral outreach has more upside but more work, the website is the owned asset', 'Pricing framed as the open decision for the new owner to make', 'Hidden from search and unlinked anywhere — shared by URL only'] },
  { title: 'One Pricing Source of Truth + Member Pricing', description: 'Pricing lived in two places that had drifted apart; now one canonical definition feeds every page, plus a dedicated /pricing page. Final prices — Free $0, Starter $99/mo, Pro $199/mo — with a standing NP Collaborator member rate ($49 / $99) shown as a strikethrough beside the public price, member view on by default. Every plan’s feature list reconciled to what the product and team actually deliver; the real twelve directories unchanged', status: 'live', icon: DollarSign, phase: 'MVP Simplification', details: ['New /pricing page rendering one canonical pricing definition shared by all three homepages and /directory-listings', 'Final prices: Free $0, Starter $99/mo, Pro $199/mo', 'NP Collaborator member rate ($49 / $99) shown as a strikethrough next to the public price; member view on by default, public price stays visible', 'Every plan’s feature list reconciled to what the software plus our team actually deliver — no overclaims; caps stated plainly', 'The real twelve directories unchanged; tiers not restructured'] },
  { title: 'Purple Glass Interior, Home Brand Kit + One Ava Chat', description: 'The app interior now matches the landing page’s purple glass style; Home holds the Practice Brand Kit, a welcome prompt and Practice Information with a growth score and Today’s Plan; Ava is the single chat on every page; the landing page was refreshed', status: 'live', icon: Palette, phase: 'MVP Simplification', details: ['Interior restyled to the landing purple palette with glass surfaces', 'Home Practice Brand Kit: upload or AI-generate a logo, colors and contact details; Practice Information hub', 'Growth score with Today’s Plan and a first-referral path', 'Branded outreach email option with your logo; coach tours on Website Builder, Referrals and Card Orders', 'Ava is the one chat widget everywhere (old help widget removed) with a “Book my free demo call” button', 'Landing refresh with testimonials and success stories, cookie banner and Privacy & Cookie Policy page'] },
  { title: 'Directory Listings Redesign', description: 'Every listing card now runs a simple Requested → Submitted → Live pipeline after you switch on “list me here”, with updates from our team on the card; free and social directories first, X.com added, real brand logos', status: 'live', icon: LayoutTemplate, phase: 'MVP Simplification', details: ['Three-column grid with free and social sections first, full listing names, real logos, compact mobile cards', '“From our team” updates shown on each card', 'Directory details collected once in Home → Practice Information; Get Found on Google moved under Directories', 'Referral pipeline cards can be dragged between stages (three-dot menu kept)', 'Fixes: opaque dialogs and opaque mobile navigation'] },
  { title: 'Website Builder: Premium Templates + Easier Builder', description: 'Seven premium templates on paid plans alongside the six free ones, and a builder organized into Edit / Style / Results / Preview with autosave, undo and named versions; AI suggestions open a review before applying', status: 'live', icon: Wand2, phase: 'MVP Simplification', details: ['Premium templates: Atelier, Evergreen, Meridian, Aurora, Harbor, Solstice, Opaline', 'Autosave status, undo, named versions with restore, style presets, visual section library, pre-publish checks', 'Website Results shows 7/30-day views and clicks (not unique visitors or bookings)', 'Paid plans can embed a booking calendar; free sites keep a booking button', 'Google “Nearby Practices” added as a Discover source'] },
  { title: 'Guided Tours, One Handwritten Introduction, Admin Hub + Home Redesign', description: 'Tours show once and replay on demand, “Guide me” walkthroughs point at each step, mail simplified to the handwritten introduction only, the Admin Hub cut from thirteen sections to four, and Home rebuilt around your next step', status: 'live', icon: MousePointerClick, phase: 'MVP Simplification', details: ['“Take the tour” replays; “Guide me” for adding a contact, the handwritten card and listing requests', 'Only one mail piece: the handwritten introduction', 'Admin Hub: Listings Ops / People / Money / Settings, action inbox, ⌘K search, CSV export, SLA strip and weekday overdue digest', 'Practice emails when a listing gets a team update or goes live', 'Home: greeting, “Your next step”, Today’s Plan, activation checklist; weekly digest and re-engagement emails', 'Content Studio parked; Go Live is a preview with sample data'] },
  { title: 'Four Pillars v2: Premium Sites, Verified Listings, Real Partners, Tracked Mail', description: 'A premium site studio writes a full multi-page draft, listings show verified-live evidence, Discover finds real local partners with a fit score and tracked introduction links, and handwritten mail checks addresses and supports quarterly batches', status: 'live', icon: Layers, phase: 'MVP Simplification', details: ['“Premium site (beta)” studio with quality check, publish and revert', '“Verified live · date” vs “Marked live by our team”; weekly check flags listings that disappear; listing history on each card', 'Real partners from the NPI Registry and Google with a fit score; Partner Types advice never invents names', 'AI introduction drafts with a click-tracked link that marks the contact warm; “They replied” button; daily limits', 'Address check, ten-minute duplicate guard, test sends, Pro includes 25 per quarter, quarterly batches approved by our team then the member', 'Limits: clicks tracked, not opens; mail runs on a test key'] },
  { title: 'Handwritten Mail Redesign + Email Outreach Phase 1', description: 'Handwritten mail follows practice → message → preview → addresses → review and Send (saving an address never sends), with City/ZIP dropdowns; a new Email Outreach tab sends introduction emails under the member’s name with test mode on by default; plus a cross-pillar improvement batch', status: 'live', icon: Send, phase: 'MVP Simplification', details: ['AI card drafts read the contact’s public website or fall back to saved details', 'Searchable City and ZIP dropdowns; manual entry still allowed', 'Email Outreach: Emails / Sequences / Analytics / Settings; introduction only; plain by default, branded on Pro; replies go to the member; one-click opt-out', 'Website health panel, service/breadcrumb structured data, listing consistency and drift alerts, review QR/SMS card, partner scoring, received-referral logging, weekly digest tiles', 'Partner matches confirmed across NPI and Google by address or phone', 'Limits: mail on a test key, replies marked by hand, page speed check not enabled, preview is an approximation'] },
  { title: 'Own Domain, PMHNP Referral Pool, Smoother Plan Changes + Actor Preview', description: 'My Website shows your website address with a Pro own-domain request; Discover shows the therapists and prescribers around your ZIP; plan changes apply without signing out; fewer things open on their own; admins can preview the app as a new Free member', status: 'live', icon: Globe, phase: 'MVP Simplification', details: ['“Your website address” panel on every plan; Pro own-domain request (Requested → Connected), connected by our team', 'Referral pool card: therapists, prescribers, ratio and band around your ZIP, with a CDC need sentence when available', '“Local demand stat” button in the email composer on Starter and Pro', 'Plan changes show without signing out; sidebar button reads “See Pro plans”', 'Ava’s greeting bubble and the wins share window no longer open by themselves', 'Admin “Preview app as → New Free User” with a banner to switch or exit; exit restores the real plan'] },
  { title: 'Website-First Setup Path + Done-for-You Website in Onboarding', description: 'New Free members start with their website: Referral Network, Directory Listings, Get Found on Google and Reviews appear grayed out with a hover hint until unlocked, and onboarding asks whether our team builds the site or the member does it themselves', status: 'live', icon: Rocket, phase: 'MVP Simplification', details: ['Grayed-out tools with a hover bubble; locked tools show the step-by-step path instead of an empty screen', '“Your setup path” card in the sidebar; a short message when a step unlocks', 'Onboarding order: website → built by us or DIY → practice information → specialties → build', 'Done-for-you website card highlighted, booked on a calendar embedded in onboarding', 'Pro members, admins and existing members with a website or listings are never locked'] },
  { title: 'AI Site Editing Assistant', description: 'A floating AI assistant in the website builder that lets you select text or circle a section, type what you want changed, and see a scoped preview before applying — with undo/redo, quick actions, and an Add menu for sections, videos and AI image generation', status: 'live', icon: Wand2, phase: 'MVP Simplification', details: ['Three selection modes: click individual fields, draw a circle around a group, or type a freeform instruction', 'Scoped copy edits previewed in a calm bubble with Keep / Retry / Discard', 'Quick actions adapt to what you selected — headings, body text, sections each get relevant options', 'Add menu: toggle sections, embed a YouTube/Vimeo/Loom video, or generate an AI photo', 'Undo and redo track every change; replaces the old toolbar strip — nothing removed', 'AI photo generation: Starter 20/mo, Pro unlimited; provider headshot stays upload-only', 'Section backgrounds: solid colour, gradient, or AI-generated photo with automatic light/dark text'] },
  { title: 'Local Demand Insights Across the App', description: 'The PMHNP referral pool — therapists, prescribers, ratio and local mental-health need around your ZIP — now surfaces on the dashboard, in email outreach, on postcard drafts, in the AI coach, and as a new website section', status: 'live', icon: Target, phase: 'MVP Simplification', details: ['Dashboard: Referral Pool tile with therapist-per-prescriber ratio and distress percentage', 'Email composer: "Local demand stat" insert button (Starter+) places a ready-written sentence at the cursor', 'Postcard studio: "Include local stat" toggle adjusts the note budget', 'AI follow-up coach: verified local-demand fact injected into coaching prompts', 'Public website: new "Local Need" section with stat strip, area label and source line (Starter+)', 'CDC PLACES bug fixed: the app-wide prevalence data now returns real ZIP-level numbers instead of null'] },
  { title: 'Booking Preview + Builder Navigation', description: 'The website builder shows a live booking-calendar preview on the editing canvas, a Draft/Live badge in the top bar, a dedicated Settings button, and workspace views persisted in the URL', status: 'live', icon: Globe, phase: 'MVP Simplification', details: ['Live booking-calendar iframe preview with desktop/mobile width toggle, sandboxed and lazy-loaded', 'Draft/Live badge: green "Live" when published, grey "Draft · not published" otherwise', 'Dedicated Settings button in the top bar; redundant More-menu item removed', '?view= deep links: edit, style, preview, results, domain — bookmarkable and shareable', 'Contact section fields are now inline-editable with autosave'] },
  { title: '10 Free Postcard Credits + Simplified Journey', description: 'New accounts start with 10 free handwritten-postcard credits; the setup path is simplified from three stages to two — build the website, then everything unlocks', status: 'live', icon: Gift, phase: 'MVP Simplification', details: ['Welcome bonus: 10 postcard credits on signup, logged as a credit transaction', 'Journey simplified: website built → all four tools unlock at once (no middle step)', 'Dead link fixed: website health panel /review-booster → /reviews', '/how-its-built eyebrow label contrast restored (was 40% opacity, now solid)'] },
  { title: 'Outreach Inbox', description: 'Replies to introduction emails arrive inside Referrals, matched to the contact, labelled by intent, with one-tap reply, warm/archive actions and a "Reply received" item on the contact timeline', status: 'live', icon: Mail, phase: 'MVP Simplification', details: ['Per-member reply address on npcollaborator.io', 'Two-pane inbox on desktop, full-screen reader on phones', 'Shareable link /referrals?inbox=1', 'Forward copy to your own email (optional)'] },
  { title: 'Find Contact Details + Lead Grades', description: 'Web and registry lookup of a contact\'s email, phone, website, address and NPI with Accept / Reject, a lead grade on every contact, "Who works here", bulk lookup for up to 100 contacts and auto-enrich for new contacts', status: 'live', icon: Search, phase: 'MVP Simplification', details: ['Only a high-confidence, deliverable email is auto-filled; everything else waits for review', 'Daily allowance per plan', 'Admin spend cap and results card in Settings → Configuration'] },
  { title: 'Rep Logins, Shared Queue and Auto-Assign', description: 'Team reps sign in to a Fulfillment workspace limited to directory-listing tasks; requests are delegated by an admin or auto-assigned after two hours, with an email to the rep', status: 'live', icon: UserCheck, phase: 'MVP Simplification', details: ['Admins can open a rep view from the account menu and switch back', 'Disabled reps and placeholder emails are never assigned work'] },
  { title: 'Designated Listing Emails', description: 'Every directory listing is registered with a designated address (login name @npcollaborator.io) and a sealed password; codes and verification links appear in the request drawer', status: 'live', icon: Users, phase: 'MVP Simplification', details: ['Unknown-sender warning on catch-all mail', 'Password views logged on the request timeline', 'Inbound route still needs the owner\'s Cloudflare connection'] },
];

const FEATURE_PHASES = [
  { name: 'Foundation', description: 'Core marketing tools' },
  { name: 'Growth Academy', description: 'Education & feature gating' },
  { name: 'Engagement', description: 'Automated email outreach' },
  { name: 'AI Automation', description: 'AI-powered content generation' },
  { name: 'Smart Re-engagement', description: 'Retention & market monitoring' },
  { name: 'Admin', description: 'Admin tools & analytics' },
  { name: 'Integrations', description: 'Third-party API connections' },
  { name: 'Next Level', description: 'Wave 1 power upgrades' },
  { name: 'Wave 2', description: 'Website + referral power-ups' },
  { name: 'Wave 3', description: 'Smart automation + pipeline intelligence' },
  { name: 'Guided Journey', description: 'Easy-button first-run + guidance' },
  { name: 'Website Studio', description: 'On-page website editing (Mobirise-style)' },
  { name: 'MVP Simplification', description: 'De-clutter & focus for launch' },
  { name: 'Content Studio', description: 'Missed-call capture, social autopilot, and SEO/AEO/GEO' },
  { name: 'Future', description: 'Planned features' },
];

// ============================================
// ENGAGEMENT STRATEGY ICONS & CONFIG
// ============================================

const OPPORTUNITY_ICONS: Record<string, any> = {
  'aha-moment': Target,
  'tool-sandbox': MousePointerClick,
  'loss-aversion-streaks': Flame,
  'variable-rewards': Gift,
  'social-proof': Users,
  'personalized-dashboard': Palette,
  'empty-states': Layers,
  'contextual-nudges': Bell,
  'welcome-back': ArrowLeftRight,
  'endowed-progress': Trophy,
};

const IMPACT_CONFIG = {
  critical: { label: 'Critical Impact', color: 'bg-red-50 text-red-700 border-red-200', dot: 'bg-red-500' },
  high: { label: 'High Impact', color: 'bg-orange-50 text-orange-700 border-orange-200', dot: 'bg-orange-500' },
  medium: { label: 'Medium Impact', color: 'bg-yellow-50 text-yellow-700 border-yellow-200', dot: 'bg-yellow-600' },
};

const EFFORT_CONFIG = {
  low: { label: 'Low Effort', color: 'text-emerald-700' },
  medium: { label: 'Medium Effort', color: 'text-amber-700' },
  high: { label: 'High Effort', color: 'text-red-700' },
};

const CATEGORY_CONFIG = {
  activation: { label: 'Activation', color: 'bg-violet-50 text-violet-700 border-violet-200' },
  retention: { label: 'Retention', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  engagement: { label: 'Engagement', color: 'bg-purple-50 text-purple-700 border-purple-200' },
  reengagement: { label: 'Re-engagement', color: 'bg-orange-50 text-orange-700 border-orange-200' },
};

const STATUS_CONFIG_ENG = {
  not_started: { label: 'Not Started', color: 'bg-gray-100 text-gray-600 border-gray-200', dot: 'bg-gray-400' },
  in_progress: { label: 'In Progress', color: 'bg-amber-100 text-amber-700 border-amber-200', dot: 'bg-amber-500' },
  complete: { label: 'Complete', color: 'bg-emerald-100 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500' },
};

// ============================================
// OPPORTUNITY CARD COMPONENT
// ============================================

function OpportunityCard({ opp }: { opp: EngagementOpportunity }) {
  const [expanded, setExpanded] = useState(false);
  const Icon = OPPORTUNITY_ICONS[opp.id] || Target;
  const impactCfg = IMPACT_CONFIG[opp.impact];
  const effortCfg = EFFORT_CONFIG[opp.effort];
  const catCfg = CATEGORY_CONFIG[opp.category];
  const statusCfg = STATUS_CONFIG_ENG[opp.status];

  return (
    <Card className="border border-gray-200 hover:border-[#23864f]/30 transition-all duration-200 hover:shadow-md">
      <CardContent className="p-0">
        {/* Header - always visible */}
        <button
          onClick={() => setExpanded(!expanded)}
          className="w-full text-left p-5 focus:outline-none"
        >
          <div className="flex items-start gap-4">
            <div className="rounded-xl bg-[#23864f]/5 p-3 shrink-0">
              <Icon className="h-5 w-5 text-[#23864f]" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <h4 className="font-semibold text-gray-900 text-base">{opp.title}</h4>
                <Badge variant="outline" className={`${impactCfg.color} text-[10px] px-1.5 py-0`}>
                  <div className={`w-1.5 h-1.5 rounded-full ${impactCfg.dot} mr-1`} />
                  {impactCfg.label}
                </Badge>
                <Badge variant="outline" className={`${catCfg.color} text-[10px] px-1.5 py-0`}>
                  {catCfg.label}
                </Badge>
              </div>
              <p className="text-sm text-gray-500">{opp.subtitle}</p>
              <div className="flex items-center gap-3 mt-2 text-xs">
                <span className="text-gray-400">Wave {opp.wave}</span>
                <span className="text-gray-300">·</span>
                <span className={effortCfg.color}>{effortCfg.label}</span>
                <span className="text-gray-300">·</span>
                <Badge variant="outline" className={`${statusCfg.color} text-[10px] px-1.5 py-0`}>
                  {statusCfg.label}
                </Badge>
              </div>
            </div>
            <div className="shrink-0 mt-1">
              {expanded ? (
                <ChevronUp className="h-5 w-5 text-gray-400" />
              ) : (
                <ChevronDown className="h-5 w-5 text-gray-400" />
              )}
            </div>
          </div>
        </button>

        {/* Expanded content */}
        {expanded && (
          <div className="px-5 pb-5 border-t border-gray-100 pt-4 space-y-5">
            {/* The Problem */}
            <div>
              <h5 className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2 flex items-center gap-1.5">
                <AlertTriangle className="h-3.5 w-3.5" />
                The Problem
              </h5>
              <p className="text-sm text-gray-700 leading-relaxed">{opp.problem}</p>
            </div>

            {/* Case Studies */}
            <div>
              <h5 className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-3 flex items-center gap-1.5">
                <BookMarked className="h-3.5 w-3.5" />
                Real-World Precedents
              </h5>
              <div className="space-y-3">
                {opp.caseStudies.map((cs, idx) => (
                  <div key={idx} className="bg-gray-50 rounded-lg p-3.5 border border-gray-100">
                    <div className="flex items-center gap-2 mb-1.5">
                      <span className="font-semibold text-sm text-[#23864f]">{cs.company}</span>
                      {cs.metric && (
                        <Badge variant="outline" className="bg-[#23864f]/5 text-[#23864f] border-[#23864f]/20 text-[10px] px-1.5 py-0">
                          {cs.metric}
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm text-gray-600 leading-relaxed">{cs.insight}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Application */}
            <div>
              <h5 className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2 flex items-center gap-1.5">
                <ArrowRight className="h-3.5 w-3.5" />
                How We Apply This
              </h5>
              <p className="text-sm text-gray-700 leading-relaxed bg-[#23864f]/[0.03] rounded-lg p-3.5 border border-[#23864f]/10">
                {opp.applicationToApp}
              </p>
            </div>

            {/* Implementation Steps */}
            <div>
              <h5 className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-3 flex items-center gap-1.5">
                <Rocket className="h-3.5 w-3.5" />
                Implementation Steps
              </h5>
              <div className="space-y-2">
                {opp.implementationSteps.map((step, idx) => (
                  <div key={idx} className="flex gap-3 items-start">
                    <div className="rounded-full bg-[#23864f] text-white w-5 h-5 flex items-center justify-center text-[11px] font-bold shrink-0 mt-0.5">
                      {idx + 1}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900">{step.step}</p>
                      <p className="text-xs text-gray-500 mt-0.5">{step.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ============================================
// ACADEMY STRATEGY ICONS & CONFIG
// ============================================

const ACADEMY_ICONS: Record<string, any> = {
  'certificate-sharing': Share2,
  'per-course-landing': Globe,
  'referral-loop': Link2,
  'lead-magnets': Download,
  'micro-credentials': Award,
  'signature-virality': Hash,
  'stepps-framework': Lightbulb,
};

const ACADEMY_CATEGORY_CONFIG = {
  sharing: { label: 'Sharing', color: 'bg-violet-50 text-violet-700 border-violet-200' },
  acquisition: { label: 'Acquisition', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  credentials: { label: 'Credentials', color: 'bg-amber-50 text-amber-700 border-amber-200' },
  content: { label: 'Content', color: 'bg-purple-50 text-purple-700 border-purple-200' },
  referral: { label: 'Referral', color: 'bg-pink-50 text-pink-700 border-pink-200' },
};

const PLATFORM_ICON_MAP: Record<string, { icon: any; label: string; color: string }> = {
  facebook: { icon: Globe, label: 'Facebook', color: 'text-violet-600 bg-violet-50 border-violet-200' },
  linkedin: { icon: Users, label: 'LinkedIn', color: 'text-violet-700 bg-violet-50 border-violet-200' },
  twitter: { icon: MessageSquare, label: 'Twitter/X', color: 'text-gray-700 bg-gray-50 border-gray-200' },
  general: { icon: Globe, label: 'General', color: 'text-gray-600 bg-gray-50 border-gray-200' },
};

// ============================================
// ACADEMY STRATEGY CARD COMPONENT
// ============================================

function AcademyStrategyCard({ strategy }: { strategy: AcademyStrategy }) {
  const [expanded, setExpanded] = useState(false);
  const Icon = ACADEMY_ICONS[strategy.id] || Target;
  const impactCfg = IMPACT_CONFIG[strategy.impact];
  const effortCfg = EFFORT_CONFIG[strategy.effort];
  const catCfg = ACADEMY_CATEGORY_CONFIG[strategy.category];
  const statusCfg = STATUS_CONFIG_ENG[strategy.status];

  return (
    <Card className="border border-gray-200 hover:border-[#23864f]/30 transition-all duration-200 hover:shadow-md">
      <CardContent className="p-0">
        <button onClick={() => setExpanded(!expanded)} className="w-full text-left p-5 focus:outline-none">
          <div className="flex items-start gap-4">
            <div className="rounded-xl bg-[#23864f]/5 p-3 shrink-0">
              <Icon className="h-5 w-5 text-[#23864f]" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <h4 className="font-semibold text-gray-900 text-base">{strategy.title}</h4>
                <Badge variant="outline" className={`${impactCfg.color} text-[10px] px-1.5 py-0`}>
                  <div className={`w-1.5 h-1.5 rounded-full ${impactCfg.dot} mr-1`} />
                  {impactCfg.label}
                </Badge>
                <Badge variant="outline" className={`${catCfg.color} text-[10px] px-1.5 py-0`}>
                  {catCfg.label}
                </Badge>
              </div>
              <p className="text-sm text-gray-500">{strategy.subtitle}</p>
              <div className="flex items-center gap-3 mt-2 text-xs">
                <span className="text-gray-400">Wave {strategy.wave}</span>
                <span className="text-gray-300">·</span>
                <span className={effortCfg.color}>{effortCfg.label}</span>
                <span className="text-gray-300">·</span>
                <Badge variant="outline" className={`${statusCfg.color} text-[10px] px-1.5 py-0`}>
                  {statusCfg.label}
                </Badge>
              </div>
            </div>
            <div className="shrink-0 mt-1">
              {expanded ? <ChevronUp className="h-5 w-5 text-gray-400" /> : <ChevronDown className="h-5 w-5 text-gray-400" />}
            </div>
          </div>
        </button>

        {expanded && (
          <div className="px-5 pb-5 border-t border-gray-100 pt-4 space-y-5">
            {/* Problem */}
            <div>
              <h5 className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2 flex items-center gap-1.5">
                <AlertTriangle className="h-3.5 w-3.5" /> The Problem
              </h5>
              <p className="text-sm text-gray-700 leading-relaxed">{strategy.problem}</p>
            </div>

            {/* Case Studies */}
            <div>
              <h5 className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-3 flex items-center gap-1.5">
                <BookMarked className="h-3.5 w-3.5" /> Real-World Precedents
              </h5>
              <div className="space-y-3">
                {strategy.caseStudies.map((cs, idx) => (
                  <div key={idx} className="bg-gray-50 rounded-lg p-3.5 border border-gray-100">
                    <div className="flex items-center gap-2 mb-1.5">
                      <span className="font-semibold text-sm text-[#23864f]">{cs.company}</span>
                      {cs.metric && (
                        <Badge variant="outline" className="bg-[#23864f]/5 text-[#23864f] border-[#23864f]/20 text-[10px] px-1.5 py-0">
                          {cs.metric}
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm text-gray-600 leading-relaxed">{cs.insight}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Application */}
            <div>
              <h5 className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2 flex items-center gap-1.5">
                <ArrowRight className="h-3.5 w-3.5" /> How We Apply This
              </h5>
              <p className="text-sm text-gray-700 leading-relaxed bg-[#23864f]/[0.03] rounded-lg p-3.5 border border-[#23864f]/10">
                {strategy.applicationToApp}
              </p>
            </div>

            {/* Implementation Steps */}
            <div>
              <h5 className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-3 flex items-center gap-1.5">
                <Rocket className="h-3.5 w-3.5" /> Implementation Steps
              </h5>
              <div className="space-y-2">
                {strategy.implementationSteps.map((step, idx) => (
                  <div key={idx} className="flex gap-3 items-start">
                    <div className="rounded-full bg-[#23864f] text-white w-5 h-5 flex items-center justify-center text-[11px] font-bold shrink-0 mt-0.5">
                      {idx + 1}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900">{step.step}</p>
                      <p className="text-xs text-gray-500 mt-0.5">{step.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Platform-Specific Notes */}
            <div>
              <h5 className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-3 flex items-center gap-1.5">
                <Share2 className="h-3.5 w-3.5" /> Platform-Specific Notes
              </h5>
              <div className="space-y-2">
                {strategy.platformNotes.map((pn, idx) => {
                  const pCfg = PLATFORM_ICON_MAP[pn.platform];
                  return (
                    <div key={idx} className={`rounded-lg p-3.5 border ${pCfg.color}`}>
                      <div className="flex items-center gap-1.5 mb-1.5">
                        <pCfg.icon className="h-3.5 w-3.5" />
                        <span className="text-xs font-semibold uppercase tracking-wider">{pCfg.label}</span>
                      </div>
                      <p className="text-sm text-gray-700 leading-relaxed">{pn.note}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ============================================
// ONBOARDING STRATEGY CARD COMPONENT
// ============================================

const ONBOARDING_ICONS: Record<string, any> = {
  'smart-empty-states': Layers,
  'goal-guided-first-session': Target,
  'contextual-first-use-tooltips': Lightbulb,
  'activation-checklist-upgrade': CheckCircle2,
  'first-week-spotlight-sequence': Sparkles,
  'starter-content-seeding': FileText,
  'interactive-quick-wins': Zap,
  'onboarding-progress-persistence': RefreshCw,
};

function OnboardingStrategyCard({ strategy }: { strategy: OnboardingStrategy }) {
  const [expanded, setExpanded] = useState(false);
  const Icon = ONBOARDING_ICONS[strategy.id] || Target;
  const impactCfg = IMPACT_CONFIG[strategy.impact];
  const effortCfg = EFFORT_CONFIG[strategy.effort];
  const catCfg = ONBOARDING_CATEGORY_CONFIG[strategy.category];
  const statusCfg = STATUS_CONFIG_ENG[strategy.status];

  return (
    <Card className="border border-gray-200 hover:border-[#23864f]/30 transition-all duration-200 hover:shadow-md">
      <CardContent className="p-0">
        <button onClick={() => setExpanded(!expanded)} className="w-full text-left p-5 focus:outline-none">
          <div className="flex items-start gap-4">
            <div className="rounded-xl bg-green-50 p-3 shrink-0">
              <Icon className="h-5 w-5 text-green-700" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <h4 className="font-semibold text-gray-900 text-base">{strategy.title}</h4>
                <Badge variant="outline" className={`${impactCfg.color} text-[10px] px-1.5 py-0`}>
                  <div className={`w-1.5 h-1.5 rounded-full ${impactCfg.dot} mr-1`} />
                  {impactCfg.label}
                </Badge>
                <Badge variant="outline" className={`${catCfg.color} text-[10px] px-1.5 py-0`}>
                  {catCfg.label}
                </Badge>
              </div>
              <p className="text-sm text-gray-500">{strategy.subtitle}</p>
              <div className="flex items-center gap-3 mt-2 text-xs">
                <span className="text-gray-400">Wave {strategy.wave}</span>
                <span className="text-gray-300">·</span>
                <span className={effortCfg.color}>{effortCfg.label}</span>
                <span className="text-gray-300">·</span>
                <Badge variant="outline" className={`${statusCfg.color} text-[10px] px-1.5 py-0`}>
                  {statusCfg.label}
                </Badge>
              </div>
            </div>
            <div className="shrink-0 mt-1">
              {expanded ? <ChevronUp className="h-5 w-5 text-gray-400" /> : <ChevronDown className="h-5 w-5 text-gray-400" />}
            </div>
          </div>
        </button>

        {expanded && (
          <div className="px-5 pb-5 border-t border-gray-100 pt-4 space-y-5">
            {/* Problem */}
            <div>
              <h5 className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2 flex items-center gap-1.5">
                <AlertTriangle className="h-3.5 w-3.5" /> The Problem
              </h5>
              <p className="text-sm text-gray-700 leading-relaxed">{strategy.problem}</p>
            </div>

            {/* Case Studies */}
            <div>
              <h5 className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-3 flex items-center gap-1.5">
                <BookMarked className="h-3.5 w-3.5" /> Real-World Precedents
              </h5>
              <div className="space-y-3">
                {strategy.caseStudies.map((cs, idx) => (
                  <div key={idx} className="bg-gray-50 rounded-lg p-3.5 border border-gray-100">
                    <div className="flex items-center gap-2 mb-1.5">
                      <span className="font-semibold text-sm text-[#23864f]">{cs.company}</span>
                      {cs.metric && (
                        <Badge variant="outline" className="bg-[#23864f]/5 text-[#23864f] border-[#23864f]/20 text-[10px] px-1.5 py-0">
                          {cs.metric}
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm text-gray-600 leading-relaxed">{cs.insight}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Application */}
            <div>
              <h5 className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2 flex items-center gap-1.5">
                <ArrowRight className="h-3.5 w-3.5" /> How We Apply This
              </h5>
              <p className="text-sm text-gray-700 leading-relaxed bg-green-50/50 rounded-lg p-3.5 border border-green-100">
                {strategy.applicationToApp}
              </p>
            </div>

            {/* Affected Pages */}
            {strategy.affectedPages.length > 0 && (
              <div>
                <h5 className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2 flex items-center gap-1.5">
                  <Layers className="h-3.5 w-3.5" /> Affected Pages
                </h5>
                <div className="flex flex-wrap gap-1.5">
                  {strategy.affectedPages.map((page, idx) => (
                    <Badge key={idx} variant="outline" className="bg-gray-50 text-gray-600 border-gray-200 text-[10px] px-2 py-0.5 font-mono">
                      {page}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {/* Implementation Steps */}
            <div>
              <h5 className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-3 flex items-center gap-1.5">
                <Rocket className="h-3.5 w-3.5" /> Implementation Steps
              </h5>
              <div className="space-y-2">
                {strategy.implementationSteps.map((step, idx) => (
                  <div key={idx} className="flex gap-3 items-start">
                    <div className="rounded-full bg-[#23864f] text-white w-5 h-5 flex items-center justify-center text-[11px] font-bold shrink-0 mt-0.5">
                      {idx + 1}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900">{step.step}</p>
                      <p className="text-xs text-gray-500 mt-0.5">{step.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ============================================
// MAIN COMPONENT
// ============================================

const ROADMAP_TAB_GROUPS: { label: string; link?: { href: string; label: string }; tabs: { value: string; label: string; icon: React.ComponentType<{ className?: string }> }[] }[] = [
  {
    label: 'What\'s shipped',
    link: { href: '/release-notes', label: 'Open full page' },
    tabs: [
      { value: 'features', label: 'Feature Tracker', icon: Layers },
      { value: 'release-notes', label: 'Release Notes', icon: FileText },
    ],
  },
  {
    label: 'Product strategy',
    tabs: [
      { value: 'activity-plan', label: 'Activity Plan', icon: Rocket },
      { value: 'north-star', label: 'North Star', icon: Sparkles },
      { value: 'website-builder', label: 'Website Builder', icon: Wand2 },
      { value: 'get-found-google', label: 'Get Found on Google', icon: Map },
      { value: 'strategy', label: 'Engagement Strategy', icon: Brain },
      { value: 'research', label: 'Research Library', icon: Lightbulb },
      { value: 'automation', label: 'AI Automation', icon: Zap },
      { value: 'growth-intel', label: 'Growth Intelligence', icon: BarChart3 },
    ],
  },
  {
    label: 'Academy & members',
    tabs: [
      { value: 'academy', label: 'Academy Growth', icon: GraduationCap },
      { value: 'audit', label: 'Academy Audit', icon: Target },
      { value: 'certificates', label: 'Certificates', icon: Award },
      { value: 'onboarding', label: 'Onboarding', icon: UserCheck },
    ],
  },
  {
    label: 'Quality',
    tabs: [
      { value: 'ux-intelligence', label: 'UX Intelligence', icon: Eye },
      { value: 'qa-testing', label: 'QA & Testing', icon: Shield },
    ],
  },
];
const ROADMAP_TAB_VALUES = new Set(ROADMAP_TAB_GROUPS.flatMap((g) => g.tabs.map((t) => t.value)));
const DEFAULT_ROADMAP_TAB = 'features';

// ============================================
// ACTIVITY PLAN (mirrors the Project Activity Plan deck prepared Nov 12, 2026)
// ============================================

const ACTIVITY_STATUS = {
  done: { label: '✅ Done', cls: 'bg-emerald-100 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500' },
  on_track: { label: '🟢 On track', cls: 'bg-emerald-100 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500' },
  in_qa: { label: '🧪 In QA', cls: 'bg-sky-100 text-sky-700 border-sky-200', dot: 'bg-sky-500' },
  refining: { label: '🟡 Refining', cls: 'bg-amber-100 text-amber-700 border-amber-200', dot: 'bg-amber-500' },
  planned: { label: '🔵 Planned', cls: 'bg-indigo-100 text-indigo-700 border-indigo-200', dot: 'bg-indigo-500' },
  proposed: { label: '⚪ Proposed', cls: 'bg-gray-100 text-gray-600 border-gray-200', dot: 'bg-gray-400' },
} as const;

type ActivityStatusKey = keyof typeof ACTIVITY_STATUS;

const ACTIVITY_WORKSTREAMS: { title: string; status: ActivityStatusKey; icon: any; what: string; details: string[] }[] = [
  { title: 'Lead-Generation / Referral Engine', status: 'in_qa', icon: Search, what: 'Unified cross-referenced engine that finds NP leads & referral partners from the NPI database and Google Business / Maps / Search, merged by email, name & phone into a shared lead cache.', details: ['Built and running; being handed to a teammate to operate', 'Next: complete knowledge handover; confirm owner for day-to-day runs'] },
  { title: 'Website Builder', status: 'refining', icon: Wand2, what: 'Priority refinement this cycle — making the practice-website builder more intuitive for NPs. Full product spec written; improving the guided flow (not replacing it).', details: ['Blocker: ‘HIPAA-safe’ contact-form claim conflict', 'Next: apply spec P0 items, fix the contact-form claim, usability pass', 'Add WordPress integration during the refinement — let NPs publish/export to a WordPress site'] },
  { title: 'Branding / Green Rebrand', status: 'refining', icon: Palette, what: 'The green NPSprout rebrand applied across the app and verified in preview.', details: ['Not yet deployed to the live site — needs your go-ahead', 'Launch deck still shows old blue — refresh after deploy decision'] },
  { title: 'Directory Listings + Fulfillment', status: 'on_track', icon: Globe, what: 'Get NPs listed accurately across directories, with a staff fulfillment workspace.', details: ['Live with admin fulfillment panel & audit trail', 'Stable — no blockers'] },
  { title: 'Handwritten Mail Studio', status: 'done', icon: Send, what: 'Real-pen referral mail to specific contacts, with a 5-step approve-before-send workflow.', details: ['Live; live-mode authorized for your own testing', 'Marketing positioning updated'] },
  { title: 'Admin Hub', status: 'done', icon: Shield, what: 'Internal control center for users, billing, listings, outreach and config.', details: ['Live; admin access controls in place'] },
  { title: 'Content Studio', status: 'planned', icon: FileText, what: 'Author long-form content, then spin per-channel drafts. Admin pilot exists.', details: ['Promote from admin pilot to a member-facing feature'] },
  { title: 'Content Network', status: 'planned', icon: Share2, what: 'Distribute one article as drafts across a network of channels.', details: ['Depends on the Content Studio rollout'] },
  { title: 'NP Stream', status: 'proposed', icon: Users, what: 'A collaboration module within the NP toolkit.', details: ['Needs your one-line purpose before it can be scoped'] },
  { title: 'NP Echo', status: 'proposed', icon: Smartphone, what: 'Concierge AI voice assistant for clinics — answers calls, patient inquiries & front-desk tasks by voice. Scope defined.', details: ['To be integrated within NPSprout'] },
];

const ACTIVITY_NOW_NEXT_LATER = [
  { phase: 'Now', when: 'This cycle', icon: Rocket, items: ['Lead-Gen handover', 'Website Builder refinement', 'Rebrand deploy decision'], goal: 'Ship what’s ready, make the builder effortless for NPs' },
  { phase: 'Next', when: 'Up next', icon: ArrowRight, items: ['Member-facing Content Studio', 'Content Network'], goal: 'Give NPs content creation + multi-channel distribution' },
  { phase: 'Later', when: 'Collaboration toolkit', icon: Clock, items: ['NP Stream', 'NP Echo (AI voice concierge for clinics, integrated into NPSprout)'], goal: 'Extend the collaboration toolkit' },
];

const ACTIVITY_RISKS = [
  { risk: 'Custom-domain automation unproven', impact: 'Could affect NP site launches', owner: 'Eng', resolution: 'Validate end-to-end first' },
  { risk: 'Rebrand not deployed', impact: 'Live site shows old branding', owner: 'You (go/no-go)', resolution: 'Approve a deploy' },
  { risk: 'Launch deck still blue', impact: 'Off-brand if shared externally', owner: 'Me', resolution: 'Update deck branding' },
  { risk: 'NP Stream scope undefined', impact: 'Can’t plan or estimate it', owner: 'You', resolution: 'One line on its purpose' },
];

const ACTIVITY_DECISIONS = [
  { n: 1, title: 'Build capacity', desc: 'Assign dev/build help so I stay in the PM seat without hand-coding & deploying each feature' },
  { n: 2, title: 'NP Stream', desc: 'One sentence on what it does for NPs / collaboration' },
  { n: 3, title: 'Green rebrand', desc: 'Approve deploying to the live site, or keep in preview for now' },
  { n: 4, title: 'Lead-Gen handover', desc: 'Confirm who owns ongoing operation' },
];

const ACTIVITY_NEXT_2_WEEKS = [
  { title: 'Resolve the contact-form HIPAA claim', why: 'Unblocks the Website Builder release' },
  { title: 'Website Builder intuitiveness pass (spec P0)', why: 'Easier NP onboarding' },
  { title: 'Complete the Lead-Gen handover', why: 'Clean ownership transfer' },
  { title: 'Decide on rebrand deploy + refresh the deck', why: 'Consistent green brand everywhere' },
  { title: 'Lock the NP Stream / NP Echo one-liners', why: 'Enables proper scoping for the roadmap' },
];

function ActivityPlan() {
  return (
    <div className="space-y-6">
      {/* Hero / overall status */}
      <Card className="border-2 border-[#23864f]/20 overflow-hidden">
        <div className="bg-gradient-to-br from-[#23864f] to-[#1c6d41] p-6 sm:p-8 text-white">
          <div className="flex items-center gap-2 mb-3">
            <Rocket className="h-5 w-5" />
            <span className="text-xs font-semibold uppercase tracking-wide text-white/80">Project Activity Plan</span>
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-bold">Where NPSprout stands — and what’s next</h2>
          <p className="mt-2 text-sm sm:text-base text-white/90 max-w-3xl leading-relaxed">
            Growth platform for US-based nurse practitioners. This is the roadmap from the Activity Plan deck,
            published here so it stays in sync. Prepared by John (Fane) Empenio for Joeff · November 12, 2026.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-2 text-sm">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 font-medium">
              <CheckCircle2 className="h-4 w-4" /> Overall status: 🟢 On track
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 font-medium">
              QA → preparing for alpha, then beta
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 font-medium">
              10 workstreams · zero blocked
            </span>
          </div>
        </div>
      </Card>

      {/* Now / Next / Later */}
      <div>
        <h3 className="text-base font-semibold text-gray-900 mb-3">Roadmap at a glance</h3>
        <div className="grid gap-3 md:grid-cols-3">
          {ACTIVITY_NOW_NEXT_LATER.map((col) => (
            <Card key={col.phase} className="border border-gray-200">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-2">
                  <div className="rounded-lg bg-[#23864f]/5 p-1.5">
                    <col.icon className="h-4 w-4 text-[#23864f]" />
                  </div>
                  <div>
                    <p className="font-semibold text-sm text-gray-900 leading-none">{col.phase}</p>
                    <p className="text-[11px] text-gray-400 mt-0.5">{col.when}</p>
                  </div>
                </div>
                <ul className="space-y-1 mt-3">
                  {col.items.map((it) => (
                    <li key={it} className="text-xs text-gray-600 flex items-start gap-1.5">
                      <CheckCircle2 className="h-3 w-3 mt-0.5 shrink-0 text-[#23864f]" />
                      {it}
                    </li>
                  ))}
                </ul>
                <p className="text-[11px] text-[#23864f] font-medium mt-3 leading-relaxed">Goal: {col.goal}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* 10 workstreams */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <h3 className="text-base font-semibold text-gray-900">10 workstreams</h3>
          <span className="text-sm text-gray-500">— current status of every stream</span>
        </div>
        <div className="grid gap-2">
          {ACTIVITY_WORKSTREAMS.map((w) => {
            const sc = ACTIVITY_STATUS[w.status];
            const Icon = w.icon;
            return (
              <Card key={w.title} className="border border-gray-200 hover:border-[#23864f]/20 transition-colors">
                <CardContent className="p-3.5">
                  <div className="flex items-start gap-3">
                    <div className="rounded-lg bg-gray-100 p-2 mt-0.5">
                      <Icon className="h-4 w-4 text-[#23864f]" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="font-medium text-sm text-gray-900">{w.title}</h4>
                        <Badge variant="outline" className={`${sc.cls} text-[10px] px-1.5 py-0`}>
                          <div className={`w-1.5 h-1.5 rounded-full ${sc.dot} mr-1`} />
                          {sc.label}
                        </Badge>
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5">{w.what}</p>
                      <ul className="mt-1.5 space-y-0.5">
                        {w.details.map((d, idx) => (
                          <li key={idx} className="text-[11px] text-gray-400 flex items-start gap-1.5">
                            <ArrowRight className="h-3 w-3 mt-0.5 shrink-0 text-[#23864f]/60" />
                            {d}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
        <p className="text-[11px] text-gray-400 mt-2">
          Ecosystem context: NP EHR is 🟢 Live as a separate product (npc-ehr-app.abacusai.app) — not an NPSprout workstream to build; align where it touches NPSprout.
        </p>
      </div>

      {/* Blockers & risks */}
      <div>
        <h3 className="text-base font-semibold text-gray-900 mb-3">Blockers & risks</h3>
        <div className="space-y-3">
          <Card className="border-2 border-red-200 bg-red-50/40">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="h-5 w-5 text-red-500 mt-0.5 shrink-0" />
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="font-semibold text-sm text-gray-900">Top blocker: ‘HIPAA-safe’ contact-form claim</h4>
                    <Badge variant="outline" className="bg-red-100 text-red-700 border-red-200 text-[10px] px-1.5 py-0">Owner: Product</Badge>
                  </div>
                  <p className="text-xs text-gray-600 mt-1 leading-relaxed">
                    The site says forms never collect PHI — but the contact endpoint accepts free-text messages.
                    Impact: release prerequisite for the Website Builder. Resolution: enforce no-PHI inputs, or adjust the public claim.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="border-2 border-amber-200 bg-amber-50/40">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="h-5 w-5 text-amber-500 mt-0.5 shrink-0" />
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="font-semibold text-sm text-gray-900">New: resourcing / role split</h4>
                    <Badge variant="outline" className="bg-amber-100 text-amber-700 border-amber-200 text-[10px] px-1.5 py-0">Owner: You / leadership</Badge>
                  </div>
                  <p className="text-xs text-gray-600 mt-1 leading-relaxed">
                    As I move into marketing + fulfillment, I can hold PM (scope, prioritize, direct) but not also hands-on build/deploy.
                    Impact: features may not ship and delivery slows if PM + build sit on one person. Resolution: add a build owner — I steer, someone builds.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="border border-gray-200">
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-gray-200 text-left text-gray-500">
                    <th className="p-3 font-medium">Risk</th>
                    <th className="p-3 font-medium">Impact</th>
                    <th className="p-3 font-medium">Owner</th>
                    <th className="p-3 font-medium">Resolution</th>
                  </tr>
                </thead>
                <tbody>
                  {ACTIVITY_RISKS.map((r) => (
                    <tr key={r.risk} className="border-b border-gray-100 last:border-0">
                      <td className="p-3 font-medium text-gray-800">{r.risk}</td>
                      <td className="p-3 text-gray-500">{r.impact}</td>
                      <td className="p-3 text-gray-500">{r.owner}</td>
                      <td className="p-3 text-gray-500">{r.resolution}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Decisions needed */}
      <div>
        <h3 className="text-base font-semibold text-gray-900 mb-3">4 decisions to keep this achievable</h3>
        <div className="grid gap-2 sm:grid-cols-2">
          {ACTIVITY_DECISIONS.map((d) => (
            <Card key={d.n} className="border border-gray-200">
              <CardContent className="p-4 flex items-start gap-3">
                <div className="rounded-full bg-[#23864f] text-white w-6 h-6 flex items-center justify-center text-xs font-bold shrink-0">{d.n}</div>
                <div>
                  <h4 className="font-semibold text-sm text-gray-900">{d.title}</h4>
                  <p className="text-xs text-gray-500 mt-0.5 leading-relaxed">{d.desc}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Next 2 weeks */}
      <div>
        <h3 className="text-base font-semibold text-gray-900 mb-3">The next 2 weeks</h3>
        <div className="space-y-2">
          {ACTIVITY_NEXT_2_WEEKS.map((s, idx) => (
            <Card key={s.title} className="border border-gray-200">
              <CardContent className="p-3.5 flex items-start gap-3">
                <div className="rounded-lg bg-[#23864f]/5 px-2.5 py-1 shrink-0">
                  <span className="text-[11px] font-bold text-[#23864f]">{idx + 1}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="font-medium text-sm text-gray-900">{s.title}</h4>
                  <p className="text-[11px] text-[#23864f] font-medium mt-0.5">{s.why}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function RoadmapClient() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const requestedTab = searchParams?.get('tab') ?? '';
  const activeTab = ROADMAP_TAB_VALUES.has(requestedTab) ? requestedTab : DEFAULT_ROADMAP_TAB;
  const setTab = (value: string) => {
    if (!ROADMAP_TAB_VALUES.has(value)) return;
    router.replace(`${pathname}?tab=${value}`, { scroll: false });
  };
  const [activeWave, setActiveWave] = useState<number | null>(null);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [activeAcademyWave, setActiveAcademyWave] = useState<string | null>(null);
  const [activeAcademyCat, setActiveAcademyCat] = useState<string | null>(null);
  const [activeOnbWave, setActiveOnbWave] = useState<number | null>(null);
  const [activeOnbCat, setActiveOnbCat] = useState<string | null>(null);
  const [activeCertPhase, setActiveCertPhase] = useState<number | null>(null);
  const [activeCertCat, setActiveCertCat] = useState<string | null>(null);

  // Feature roadmap stats
  const completedFeatures = ROADMAP_ITEMS.filter(i => i.status === 'complete' || i.status === 'live').length;
  const totalFeatures = ROADMAP_ITEMS.length;
  const featureProgress = Math.round((completedFeatures / totalFeatures) * 100);

  // Engagement stats
  const engCompleted = ENGAGEMENT_OPPORTUNITIES.filter(o => o.status === 'complete').length;
  const engInProgress = ENGAGEMENT_OPPORTUNITIES.filter(o => o.status === 'in_progress').length;
  const engTotal = ENGAGEMENT_OPPORTUNITIES.length;

  // Filter opportunities
  const filteredOpps = ENGAGEMENT_OPPORTUNITIES.filter(opp => {
    if (activeWave && opp.wave !== activeWave) return false;
    if (activeCategory && opp.category !== activeCategory) return false;
    return true;
  });

  // Academy stats & filters
  const acCompleted = ACADEMY_STRATEGIES.filter(s => s.status === 'complete').length;
  const acInProgress = ACADEMY_STRATEGIES.filter(s => s.status === 'in_progress').length;
  const acTotal = ACADEMY_STRATEGIES.length;
  const filteredAcademy = ACADEMY_STRATEGIES.filter(s => {
    if (activeAcademyWave && s.wave !== activeAcademyWave) return false;
    if (activeAcademyCat && s.category !== activeAcademyCat) return false;
    return true;
  });

  // Onboarding stats & filters
  const onbCompleted = ONBOARDING_STRATEGIES.filter(s => s.status === 'complete').length;
  const onbInProgress = ONBOARDING_STRATEGIES.filter(s => s.status === 'in_progress').length;
  const onbTotal = ONBOARDING_STRATEGIES.length;
  const filteredOnboarding = ONBOARDING_STRATEGIES.filter(s => {
    if (activeOnbWave && s.wave !== activeOnbWave) return false;
    if (activeOnbCat && s.category !== activeOnbCat) return false;
    return true;
  });

  // Certificate program stats & filters
  const certCompleted = CERT_PROGRAM_STRATEGIES.filter(s => s.status === 'complete').length;
  const certInProgress = CERT_PROGRAM_STRATEGIES.filter(s => s.status === 'in_progress').length;
  const certTotal = CERT_PROGRAM_STRATEGIES.length;
  const filteredCertStrategies = CERT_PROGRAM_STRATEGIES.filter(s => {
    if (activeCertPhase && s.phase !== activeCertPhase) return false;
    if (activeCertCat && s.category !== activeCertCat) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <Link href="/admin/listings" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors mb-3">
          <ArrowLeft className="h-4 w-4" />
          Admin Hub
        </Link>
        <h1 className="font-display text-2xl font-bold tracking-tight flex items-center gap-2">
          <Map className="w-6 h-6 text-[#23864f]" />
          Product Roadmap
        </h1>
        <p className="text-muted-foreground mt-1">
          Engagement strategy, research library, feature tracker, and release notes
        </p>
      </div>
      <Tabs value={activeTab} onValueChange={setTab} className="space-y-6">
        {/* Grouped tab navigation — sits directly under the header so nothing has to be scrolled or slid to */}
        <Card className="border-0 shadow-md">
          <CardContent className="p-4 sm:p-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {ROADMAP_TAB_GROUPS.map((group) => (
              <div key={group.label} className="min-w-0">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{group.label}</p>
                  {group.link && (
                    <Link href={group.link.href} className="inline-flex items-center gap-1 text-[11px] font-medium text-[#23864f] hover:underline whitespace-nowrap">
                      {group.link.label} <ExternalLink className="h-3 w-3" />
                    </Link>
                  )}
                </div>
                <TabsList glide={false} className="bg-transparent p-0 h-auto flex flex-wrap justify-start gap-1.5">
                  {group.tabs.map((t) => {
                    const Icon = t.icon;
                    return (
                      <TabsTrigger
                        key={t.value}
                        value={t.value}
                        className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm hover:bg-slate-50 data-[state=active]:border-[#23864f] data-[state=active]:bg-[#23864f] data-[state=active]:text-white data-[state=active]:shadow-sm"
                      >
                        <Icon className="h-3.5 w-3.5 mr-1.5" />
                        {t.label}
                      </TabsTrigger>
                    );
                  })}
                </TabsList>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* ==========================================
            TAB: NORTH STAR (Practice Growth OS unification strategy)
           ========================================== */}
        <TabsContent value="north-star" className="space-y-6">
          <Card className="border-2 border-[#23864f]/20 overflow-hidden">
            <div className="bg-gradient-to-br from-[#23864f] to-[#1c6d41] p-6 sm:p-8 text-white">
              <div className="flex items-center gap-2 mb-3">
                <Sparkles className="h-5 w-5" />
                <span className="text-xs font-semibold uppercase tracking-wide text-white/80">The North Star</span>
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-bold">One Practice Growth OS</h2>
              <p className="mt-2 text-sm sm:text-base text-white/90 max-w-3xl leading-relaxed">
                Every tool and every lesson now works as a single adaptive system. Instead of a pile of
                features, each member gets one home surface that always shows the single most valuable next
                move, makes finishing a lesson visibly light up the tool it unlocks, and turns each activated
                channel into a prompt to go deeper. Learn it, put it live, watch it compound.
              </p>
              {/* Learn to Act loop */}
              <div className="mt-5 flex flex-wrap items-center gap-2 text-sm">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 font-medium">
                  <GraduationCap className="h-4 w-4" /> Learn it
                </span>
                <ArrowRight className="h-4 w-4 text-white/60" />
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 font-medium">
                  <Rocket className="h-4 w-4" /> Put it live
                </span>
                <ArrowRight className="h-4 w-4 text-white/60" />
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 font-medium">
                  <Trophy className="h-4 w-4" /> Master it
                </span>
                <ArrowLeftRight className="h-4 w-4 text-white/60" />
                <span className="text-white/70 text-xs">the loop repeats across all 5 pillars</span>
              </div>
            </div>
            <CardContent className="p-6 sm:p-8 space-y-6">
              {/* The 5 pillars */}
              <div>
                <h3 className="font-semibold text-gray-900 text-sm mb-3">The five growth pillars</h3>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {[
                    { label: 'Psychology Today', icon: Star },
                    { label: 'Google Business', icon: Search },
                    { label: 'Referral Network', icon: Users },
                    { label: 'Practice Website', icon: Globe },
                    { label: 'Reviews', icon: ThumbsUp },
                  ].map((p) => (
                    <div key={p.label} className="rounded-xl border border-[#23864f]/15 bg-[#23864f]/[0.03] p-3 flex flex-col items-center text-center gap-1.5">
                      <p.icon className="h-5 w-5 text-[#23864f]" />
                      <span className="text-[11px] sm:text-xs font-medium text-gray-800 leading-tight">{p.label}</span>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-gray-500 mt-2">
                  Each pillar pairs a tool with its Academy course. Mastering a pillar means you have both learned
                  the play and made it live in your practice.
                </p>
              </div>
    
              {/* Phased plan */}
              <div>
                <h3 className="font-semibold text-gray-900 text-sm mb-3">The robust plan to unify the journey</h3>
                <div className="space-y-3">
                  {[
                    {
                      phase: 'Phase 1', status: 'live',
                      title: 'Unified Growth OS home surface',
                      desc: 'A single adaptive dashboard card fuses the 5-pillar checklist, your Academy progress, and an always-current next move. Finishing a lesson lights up the matching tool; activating a tool suggests the lesson that deepens it.',
                      goal: 'Clarity + activation',
                    },
                    {
                      phase: 'Phase 2', status: 'live',
                      title: 'Learn in the flow of work',
                      desc: 'Every tool now carries a built-in coaching panel with a one-question knowledge check right where the work happens. Answer it correctly and you earn points and a checkmark that persists, so members lock in the exact play at the moment they use it instead of leaving to take a course. Covers all ten tools — Referral Builder, Review Booster, Psychology Today, Community Groups, Bio Generator, Website Builder, Analytics, Daily Moves, Card Creator, and Social Content Studio.',
                      goal: 'Deeper skill, higher completion',
                    },
                    {
                      phase: 'Phase 3', status: 'live',
                      title: 'Certificate to social-share growth engine',
                      desc: 'The moment a member masters a pillar, a one-tap Share your win moment appears. It pre-writes a PMHNP-appropriate post and drops them straight into the same peer Facebook and LinkedIn communities the Community Groups tool already targets. Every share and public certificate now carries the member\u2019s personal referral link, so colleagues who join are attributed back — turning proud milestones into tracked, word-of-mouth sign-ups.',
                      goal: 'New member growth (network effect)',
                    },
                    {
                      phase: 'Phase 4', status: 'live',
                      title: 'Retention layer: weekly streaks, peer cohorts, spaced review',
                      desc: 'A new Keep it going card on your dashboard turns the learn to act to master loop into a weekly habit. It tracks your active-week streak (show up once a week to keep it alive), shows anonymized momentum from the cohort of practitioners who started around the same time you did, and resurfaces a knowledge check you passed about a week ago as a quick spaced-repetition refresher worth bonus points. Together these keep momentum compounding instead of fading after the first burst of enthusiasm.',
                      goal: 'Long-term retention',
                    },
                    {
                      phase: 'Phase 5', status: 'planned',
                      title: 'Continuing-education (CE) credit pathway',
                      desc: 'The durable moat: turn completed Academy learning into accredited continuing-education (CE) credit that psychiatric nurse practitioners already need to renew their license every cycle. Planned build: partner with or become an approved CE provider (for example an ANCC-accredited organization or a state nurses association provider unit), attach CE hours and formal learning objectives to each qualifying course, add a post-course assessment and evaluation that meet accreditation requirements, and issue a dated, verifiable CE certificate members can submit for license renewal. The configurable accreditation banners shipped in this release are the first visible piece — they let us display recognitions truthfully today and switch on real CE accreditation the moment it is approved. No competitor offers grow your practice and earn the CE credit you already need in one place, which is what makes this a requirement members return for every year rather than a nice-to-have.',
                      goal: 'Durable moat + annual return',
                    },
                  ].map((ph) => {
                    const sc = ph.status === 'live'
                      ? { label: 'Live', cls: 'bg-emerald-100 text-emerald-700 border-emerald-200', Icon: CheckCircle2 }
                      : ph.status === 'in_progress'
                        ? { label: 'In progress', cls: 'bg-amber-100 text-amber-700 border-amber-200', Icon: Clock }
                        : { label: 'Planned', cls: 'bg-gray-100 text-gray-600 border-gray-200', Icon: Target };
                    return (
                      <div key={ph.phase} className="rounded-xl border border-gray-200 p-4 hover:border-[#23864f]/30 transition-colors">
                        <div className="flex items-start gap-3">
                          <div className="rounded-lg bg-[#23864f]/5 px-2.5 py-1 shrink-0">
                            <span className="text-[11px] font-bold text-[#23864f]">{ph.phase}</span>
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h4 className="font-semibold text-gray-900 text-sm">{ph.title}</h4>
                              <Badge variant="outline" className={`${sc.cls} text-[10px] px-1.5 py-0`}>
                                <sc.Icon className="w-3 h-3 mr-1" />{sc.label}
                              </Badge>
                            </div>
                            <p className="text-xs sm:text-sm text-gray-500 mt-1 leading-relaxed">{ph.desc}</p>
                            <p className="text-[11px] text-[#23864f] font-medium mt-1.5">Why it matters: {ph.goal}</p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ==========================================
            TAB: ACTIVITY PLAN (mirrors the Project Activity Plan deck)
           ========================================== */}
        <TabsContent value="activity-plan" className="space-y-6">
          <ActivityPlan />
        </TabsContent>

        {/* ==========================================
            TAB: WEBSITE BUILDER (research + roadmap)
           ========================================== */}
        <TabsContent value="website-builder" className="space-y-6">
          <WebsiteBuilderRoadmap />
        </TabsContent>

        <TabsContent value="get-found-google" className="space-y-6">
          <GoogleStrategyRoadmap />
        </TabsContent>
        {/* ==========================================
            TAB: RELEASE NOTES (in-depth change log)
           ========================================== */}
        <TabsContent value="release-notes" className="space-y-6">
          <ReleaseNotes />
        </TabsContent>

        {/* ==========================================
            TAB 1: ENGAGEMENT STRATEGY
           ========================================== */}
        <TabsContent value="strategy" className="space-y-6">
          {/* Key Insight Banner */}
          <Card className="border-[#23864f]/20 bg-gradient-to-br from-[#23864f]/[0.04] to-transparent">
            <CardContent className="p-5">
              <div className="flex gap-3 items-start">
                <div className="rounded-full bg-[#23864f]/10 p-2 shrink-0">
                  <Brain className="h-5 w-5 text-[#23864f]" />
                </div>
                <div>
                  <h3 className="font-semibold text-gray-900 mb-1">Strategic Thesis</h3>
                  <p className="text-sm text-gray-600 leading-relaxed">{BOTTOM_LINE.summary}</p>
                  <p className="text-sm text-[#23864f] font-medium mt-2">{BOTTOM_LINE.keyInsight}</p>
                  <p className="text-xs text-gray-500 mt-2 italic">
                    Highest leverage change: {BOTTOM_LINE.highestLeverage}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Progress & Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Card className="border-gray-200">
              <CardContent className="p-4 text-center">
                <p className="text-2xl font-bold text-[#23864f]">{engTotal}</p>
                <p className="text-xs text-gray-500 mt-0.5">Opportunities</p>
              </CardContent>
            </Card>
            <Card className="border-gray-200">
              <CardContent className="p-4 text-center">
                <p className="text-2xl font-bold text-amber-600">{engInProgress}</p>
                <p className="text-xs text-gray-500 mt-0.5">In Progress</p>
              </CardContent>
            </Card>
            <Card className="border-gray-200">
              <CardContent className="p-4 text-center">
                <p className="text-2xl font-bold text-emerald-600">{engCompleted}</p>
                <p className="text-xs text-gray-500 mt-0.5">Completed</p>
              </CardContent>
            </Card>
            <Card className="border-gray-200">
              <CardContent className="p-4 text-center">
                <p className="text-2xl font-bold text-gray-900">3</p>
                <p className="text-xs text-gray-500 mt-0.5">Waves</p>
              </CardContent>
            </Card>
          </div>

          {/* Wave Overview Cards */}
          <div className="grid gap-3 sm:grid-cols-3">
            {([1, 2, 3] as const).map((wave) => {
              const w = WAVE_DESCRIPTIONS[wave];
              const items = ENGAGEMENT_OPPORTUNITIES.filter(o => o.wave === wave);
              const isActive = activeWave === wave;
              return (
                <button
                  key={wave}
                  onClick={() => setActiveWave(isActive ? null : wave)}
                  className={`text-left rounded-xl border p-4 transition-all duration-200 ${
                    isActive
                      ? 'border-[#23864f] bg-[#23864f]/[0.04] shadow-sm'
                      : 'border-gray-200 hover:border-[#23864f]/30 bg-white'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <Badge variant="outline" className={`text-[10px] px-1.5 py-0 ${
                      wave === 1 ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                      wave === 2 ? 'bg-violet-50 text-violet-700 border-violet-200' :
                      'bg-purple-50 text-purple-700 border-purple-200'
                    }`}>
                      Wave {wave}
                    </Badge>
                    <span className="text-xs text-gray-400">{w.timeframe}</span>
                  </div>
                  <h4 className="font-semibold text-sm text-gray-900 mt-1">{w.name}</h4>
                  <p className="text-xs text-gray-500 mt-1 leading-relaxed">{w.description}</p>
                  <p className="text-xs text-gray-400 mt-2">{items.length} items</p>
                </button>
              );
            })}
          </div>

          {/* Category Filters */}
          <div className="flex flex-wrap gap-2">
            <span className="text-xs text-gray-400 self-center mr-1">Filter:</span>
            {(Object.entries(CATEGORY_CONFIG) as [string, { label: string; color: string }][]).map(([key, cfg]) => {
              const isActive = activeCategory === key;
              return (
                <button
                  key={key}
                  onClick={() => setActiveCategory(isActive ? null : key)}
                  className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${
                    isActive
                      ? cfg.color + ' font-medium'
                      : 'border-gray-200 text-gray-500 hover:border-gray-300'
                  }`}
                >
                  {cfg.label}
                </button>
              );
            })}
            {(activeWave || activeCategory) && (
              <button
                onClick={() => { setActiveWave(null); setActiveCategory(null); }}
                className="text-xs px-3 py-1.5 rounded-full border border-gray-200 text-gray-400 hover:text-gray-600"
              >
                Clear all
              </button>
            )}
          </div>

          {/* Priority Matrix */}
          <Card className="border-gray-200">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Target className="h-4 w-4 text-[#23864f]" />
                Priority Matrix
              </CardTitle>
            </CardHeader>
            <CardContent className="pb-5">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-100">
                      <th className="text-left py-2 px-2 text-xs font-medium text-gray-400 uppercase tracking-wider">Opportunity</th>
                      <th className="text-center py-2 px-2 text-xs font-medium text-gray-400 uppercase tracking-wider">Impact</th>
                      <th className="text-center py-2 px-2 text-xs font-medium text-gray-400 uppercase tracking-wider">Effort</th>
                      <th className="text-center py-2 px-2 text-xs font-medium text-gray-400 uppercase tracking-wider">Wave</th>
                      <th className="text-center py-2 px-2 text-xs font-medium text-gray-400 uppercase tracking-wider hidden sm:table-cell">Category</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...ENGAGEMENT_OPPORTUNITIES].sort((a, b) => {
                      const impactOrder = { critical: 0, high: 1, medium: 2 };
                      return impactOrder[a.impact] - impactOrder[b.impact] || a.wave - b.wave;
                    }).map((opp) => (
                      <tr key={opp.id} className="border-b border-gray-50 hover:bg-gray-50/50">
                        <td className="py-2.5 px-2 font-medium text-gray-900 text-xs sm:text-sm">{opp.title}</td>
                        <td className="py-2.5 px-2 text-center">
                          <Badge variant="outline" className={`${IMPACT_CONFIG[opp.impact].color} text-[10px] px-1.5 py-0`}>
                            {opp.impact === 'critical' ? '🔴' : opp.impact === 'high' ? '🟠' : '🟡'} {opp.impact}
                          </Badge>
                        </td>
                        <td className="py-2.5 px-2 text-center">
                          <span className={`text-xs ${EFFORT_CONFIG[opp.effort].color}`}>{opp.effort}</span>
                        </td>
                        <td className="py-2.5 px-2 text-center text-xs text-gray-500">{opp.wave}</td>
                        <td className="py-2.5 px-2 text-center hidden sm:table-cell">
                          <Badge variant="outline" className={`${CATEGORY_CONFIG[opp.category].color} text-[10px] px-1.5 py-0`}>
                            {CATEGORY_CONFIG[opp.category].label}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          {/* Opportunity Cards */}
          <div>
            <h3 className="text-base font-semibold text-gray-900 mb-3">
              {activeWave ? `Wave ${activeWave}: ${WAVE_DESCRIPTIONS[activeWave as 1|2|3].name}` : 'All Opportunities'}
              <span className="text-sm font-normal text-gray-400 ml-2">({filteredOpps.length})</span>
            </h3>
            <div className="space-y-3">
              {filteredOpps.map((opp) => (
                <OpportunityCard key={opp.id} opp={opp} />
              ))}
              {filteredOpps.length === 0 && (
                <p className="text-sm text-gray-400 py-8 text-center">No opportunities match the current filters.</p>
              )}
            </div>
          </div>
        </TabsContent>

        {/* ==========================================
            TAB 2: RESEARCH LIBRARY
           ========================================== */}
        <TabsContent value="research" className="space-y-6">
          <Card className="border-[#23864f]/20 bg-gradient-to-br from-[#23864f]/[0.04] to-transparent">
            <CardContent className="p-5">
              <div className="flex gap-3 items-start">
                <div className="rounded-full bg-[#23864f]/10 p-2 shrink-0">
                  <Lightbulb className="h-5 w-5 text-[#23864f]" />
                </div>
                <div>
                  <h3 className="font-semibold text-gray-900 mb-1">Research Library</h3>
                  <p className="text-sm text-gray-600">
                    Key findings from analyzing Duolingo, Canva, HubSpot, Slack, Noom, Peloton, and Notion.
                    Each insight includes how it applies to our specific product.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="space-y-3">
            {RESEARCH_INSIGHTS.map((insight, idx) => (
              <Card key={idx} className="border-gray-200 hover:border-[#23864f]/20 transition-colors">
                <CardContent className="p-5">
                  <div className="flex items-center gap-2 mb-3">
                    <Badge variant="outline" className="bg-[#23864f]/5 text-[#23864f] border-[#23864f]/20 text-xs">
                      {insight.source}
                    </Badge>
                  </div>
                  <p className="text-sm text-gray-700 leading-relaxed mb-3">{insight.finding}</p>
                  <div className="bg-[#23864f]/[0.03] rounded-lg p-3 border border-[#23864f]/10">
                    <p className="text-xs text-gray-500 uppercase tracking-wider font-semibold mb-1">Our Application</p>
                    <p className="text-sm text-gray-700 leading-relaxed">{insight.relevance}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Bottom Line Card */}
          <Card className="border-[#23864f]/30 bg-[#23864f] text-white">
            <CardContent className="p-6">
              <h3 className="font-semibold text-lg mb-2 flex items-center gap-2">
                <Zap className="h-5 w-5" />
                The Bottom Line
              </h3>
              <p className="text-white/80 text-sm leading-relaxed mb-3">{BOTTOM_LINE.gap}</p>
              <p className="text-white/90 text-sm leading-relaxed font-medium">
                {BOTTOM_LINE.highestLeverage}
              </p>
            </CardContent>
          </Card>

          {/* ==========================================
              GUIDED JOURNEY RESEARCH (2026)
             ========================================== */}
          <div className="pt-4">
            <div className="flex items-center gap-2 mb-1">
              <Rocket className="h-5 w-5 text-[#23864f]" />
              <h3 className="font-display text-lg font-bold text-gray-900">Guided Journey Research (2026)</h3>
            </div>
            <p className="text-sm text-gray-600 mb-4">
              A focused study of best-in-class apps for user journey &amp; ease of use — the next frontier after capability.
              Each finding is mapped to a planned Guided Journey feature.
            </p>
          </div>

          <Card className="border-[#23864f]/20 bg-gradient-to-br from-[#23864f]/[0.04] to-transparent">
            <CardContent className="p-5">
              <div className="flex gap-3 items-start">
                <div className="rounded-full bg-[#23864f]/10 p-2 shrink-0">
                  <Search className="h-5 w-5 text-[#23864f]" />
                </div>
                <div>
                  <h4 className="font-semibold text-gray-900 mb-1">What we analyzed</h4>
                  <p className="text-sm text-gray-600">
                    Duolingo (habit loops &amp; loss aversion), best-in-class SaaS activation (next best action &amp; the Aha moment),
                    command palettes (Linear, Superhuman, Raycast), conversational website builders (Wix AI, Framer AI),
                    in-context proof (LinkedIn SSI, Grammarly), and healthcare practitioner platforms (SimplePractice, Alma, Headway).
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="space-y-3">
            {JOURNEY_RESEARCH_INSIGHTS.map((insight, idx) => (
              <Card key={idx} className="border-gray-200 hover:border-[#23864f]/20 transition-colors">
                <CardContent className="p-5">
                  <div className="flex items-center gap-2 mb-3">
                    <Badge variant="outline" className="bg-[#23864f]/5 text-[#23864f] border-[#23864f]/20 text-xs">
                      {insight.source}
                    </Badge>
                  </div>
                  <p className="text-sm text-gray-700 leading-relaxed mb-3">{insight.finding}</p>
                  <div className="bg-[#23864f]/[0.03] rounded-lg p-3 border border-[#23864f]/10">
                    <p className="text-xs text-gray-500 uppercase tracking-wider font-semibold mb-1">How We Apply It</p>
                    <p className="text-sm text-gray-700 leading-relaxed">{insight.relevance}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Strategy & Plan */}
          <div className="pt-4">
            <div className="flex items-center gap-2 mb-1">
              <Target className="h-5 w-5 text-[#23864f]" />
              <h3 className="font-display text-lg font-bold text-gray-900">Strategy &amp; Build Plan</h3>
            </div>
            <p className="text-sm text-gray-600 mb-4">
              How each finding becomes a concrete change in our app, mapped to the Guided Journey phase and sequenced by leverage.
            </p>
          </div>

          <div className="space-y-3">
            {JOURNEY_PLAN.map((item, idx) => {
              const prio = {
                now: { label: 'Priority: Now', color: 'bg-emerald-100 text-emerald-700 border-emerald-200' },
                next: { label: 'Priority: Next', color: 'bg-amber-100 text-amber-700 border-amber-200' },
                later: { label: 'Priority: Later', color: 'bg-gray-100 text-gray-600 border-gray-200' },
              }[item.priority];
              return (
                <Card key={idx} className="border-gray-200">
                  <CardContent className="p-5">
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <h4 className="font-semibold text-gray-900">{item.feature}</h4>
                      <Badge variant="outline" className={`text-xs ${prio.color}`}>{prio.label}</Badge>
                      <Badge variant="outline" className="text-xs bg-gray-100 text-gray-600 border-gray-200">Planned</Badge>
                    </div>
                    <p className="text-xs text-[#23864f] font-medium mb-2">Grounded in: {item.principle}</p>
                    <p className="text-sm text-gray-700 leading-relaxed mb-3">{item.plan}</p>
                    <div className="bg-gray-50 rounded-lg p-3 border border-gray-100">
                      <p className="text-xs text-gray-500 uppercase tracking-wider font-semibold mb-2">Build Steps</p>
                      <ul className="space-y-1.5">
                        {item.steps.map((s, i) => (
                          <li key={i} className="flex items-start gap-2 text-sm text-gray-700">
                            <CheckCircle2 className="h-4 w-4 text-[#23864f]/50 mt-0.5 shrink-0" />
                            <span>{s}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Journey Bottom Line */}
          <Card className="border-[#23864f]/30 bg-[#23864f] text-white">
            <CardContent className="p-6">
              <h3 className="font-semibold text-lg mb-2 flex items-center gap-2">
                <Rocket className="h-5 w-5" />
                Guided Journey — The Bottom Line
              </h3>
              <p className="text-white/80 text-sm leading-relaxed mb-3">{JOURNEY_BOTTOM_LINE.summary}</p>
              <p className="text-white/80 text-sm leading-relaxed mb-3 italic">{JOURNEY_BOTTOM_LINE.keyInsight}</p>
              <p className="text-white/95 text-sm leading-relaxed font-medium">
                Highest leverage: {JOURNEY_BOTTOM_LINE.highestLeverage}
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ==========================================
            TAB 3: ACADEMY GROWTH STRATEGY
           ========================================== */}
        <TabsContent value="academy" className="space-y-6">
          {/* Facebook-First Banner */}
          <Card className="border-violet-200 bg-gradient-to-br from-violet-50/80 to-transparent">
            <CardContent className="p-5">
              <div className="flex gap-3 items-start">
                <div className="rounded-full bg-violet-100 p-2 shrink-0">
                  <Globe className="h-5 w-5 text-violet-600" />
                </div>
                <div>
                  <h3 className="font-semibold text-gray-900 mb-1">Facebook-First Viral Strategy</h3>
                  <p className="text-sm text-gray-600 leading-relaxed">{ACADEMY_BOTTOM_LINE.facebookInsight}</p>
                  <p className="text-sm text-[#23864f] font-medium mt-2">{ACADEMY_BOTTOM_LINE.highestLeverage}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Current State Audit */}
          <Card className="border-gray-200">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Search className="h-4 w-4 text-[#23864f]" />
                Current Academy Audit
              </CardTitle>
            </CardHeader>
            <CardContent className="pb-5">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <h5 className="text-xs font-semibold uppercase tracking-wider text-emerald-600 mb-2">Strengths</h5>
                  <ul className="space-y-1.5">
                    {CURRENT_ACADEMY_AUDIT.strengths.map((s, i) => (
                      <li key={i} className="text-xs text-gray-600 flex items-start gap-1.5">
                        <CheckCircle2 className="h-3 w-3 text-emerald-400 mt-0.5 shrink-0" />{s}
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h5 className="text-xs font-semibold uppercase tracking-wider text-red-500 mb-2">Gaps to Fill</h5>
                  <ul className="space-y-1.5">
                    {CURRENT_ACADEMY_AUDIT.gaps.map((g, i) => (
                      <li key={i} className="text-xs text-gray-600 flex items-start gap-1.5">
                        <AlertTriangle className="h-3 w-3 text-red-400 mt-0.5 shrink-0" />{g}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Card className="border-gray-200"><CardContent className="p-4 text-center">
              <p className="text-2xl font-bold text-[#23864f]">{acTotal}</p>
              <p className="text-xs text-gray-500 mt-0.5">Strategies</p>
            </CardContent></Card>
            <Card className="border-gray-200"><CardContent className="p-4 text-center">
              <p className="text-2xl font-bold text-amber-600">{acInProgress}</p>
              <p className="text-xs text-gray-500 mt-0.5">In Progress</p>
            </CardContent></Card>
            <Card className="border-gray-200"><CardContent className="p-4 text-center">
              <p className="text-2xl font-bold text-emerald-600">{acCompleted}</p>
              <p className="text-xs text-gray-500 mt-0.5">Completed</p>
            </CardContent></Card>
            <Card className="border-gray-200"><CardContent className="p-4 text-center">
              <p className="text-2xl font-bold text-gray-900">3</p>
              <p className="text-xs text-gray-500 mt-0.5">Waves</p>
            </CardContent></Card>
          </div>

          {/* Wave Cards */}
          <div className="grid gap-3 sm:grid-cols-3">
            {(['A', 'B', 'C'] as const).map((wave) => {
              const w = ACADEMY_WAVE_DESCRIPTIONS[wave];
              const items = ACADEMY_STRATEGIES.filter(s => s.wave === wave);
              const isActive = activeAcademyWave === wave;
              return (
                <button key={wave} onClick={() => setActiveAcademyWave(isActive ? null : wave)}
                  className={`text-left rounded-xl border p-4 transition-all duration-200 ${
                    isActive ? 'border-[#23864f] bg-[#23864f]/[0.04] shadow-sm' : 'border-gray-200 hover:border-[#23864f]/30 bg-white'
                  }`}>
                  <div className="flex items-center gap-2 mb-1">
                    <Badge variant="outline" className={`text-[10px] px-1.5 py-0 ${
                      wave === 'A' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                      wave === 'B' ? 'bg-violet-50 text-violet-700 border-violet-200' : 'bg-purple-50 text-purple-700 border-purple-200'
                    }`}>Wave {wave}</Badge>
                    <span className="text-xs text-gray-400">{w.timeframe}</span>
                  </div>
                  <h4 className="font-semibold text-sm text-gray-900 mt-1">{w.name}</h4>
                  <p className="text-xs text-gray-500 mt-1 leading-relaxed">{w.description}</p>
                  <p className="text-xs text-gray-400 mt-2">{items.length} items</p>
                </button>
              );
            })}
          </div>

          {/* Category Filters */}
          <div className="flex flex-wrap gap-2">
            <span className="text-xs text-gray-400 self-center mr-1">Filter:</span>
            {(Object.entries(ACADEMY_CATEGORY_CONFIG) as [string, { label: string; color: string }][]).map(([key, cfg]) => {
              const isActive = activeAcademyCat === key;
              return (
                <button key={key} onClick={() => setActiveAcademyCat(isActive ? null : key)}
                  className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${
                    isActive ? cfg.color + ' font-medium' : 'border-gray-200 text-gray-500 hover:border-gray-300'
                  }`}>
                  {cfg.label}
                </button>
              );
            })}
            {(activeAcademyWave || activeAcademyCat) && (
              <button onClick={() => { setActiveAcademyWave(null); setActiveAcademyCat(null); }}
                className="text-xs px-3 py-1.5 rounded-full border border-gray-200 text-gray-400 hover:text-gray-600">Clear all</button>
            )}
          </div>

          {/* Priority Matrix */}
          <Card className="border-gray-200">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Target className="h-4 w-4 text-[#23864f]" /> Priority Matrix
              </CardTitle>
            </CardHeader>
            <CardContent className="pb-5">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-100">
                      <th className="text-left py-2 px-2 text-xs font-medium text-gray-400 uppercase tracking-wider">Strategy</th>
                      <th className="text-center py-2 px-2 text-xs font-medium text-gray-400 uppercase tracking-wider">Impact</th>
                      <th className="text-center py-2 px-2 text-xs font-medium text-gray-400 uppercase tracking-wider">Effort</th>
                      <th className="text-center py-2 px-2 text-xs font-medium text-gray-400 uppercase tracking-wider">Wave</th>
                      <th className="text-center py-2 px-2 text-xs font-medium text-gray-400 uppercase tracking-wider hidden sm:table-cell">Category</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...ACADEMY_STRATEGIES].sort((a, b) => {
                      const io = { critical: 0, high: 1, medium: 2 };
                      const wo = { A: 0, B: 1, C: 2 };
                      return io[a.impact] - io[b.impact] || wo[a.wave] - wo[b.wave];
                    }).map((s) => (
                      <tr key={s.id} className="border-b border-gray-50 hover:bg-gray-50/50">
                        <td className="py-2.5 px-2 font-medium text-gray-900 text-xs sm:text-sm">{s.title}</td>
                        <td className="py-2.5 px-2 text-center">
                          <Badge variant="outline" className={`${IMPACT_CONFIG[s.impact].color} text-[10px] px-1.5 py-0`}>
                            {s.impact === 'critical' ? '🔴' : s.impact === 'high' ? '🟠' : '🟡'} {s.impact}
                          </Badge>
                        </td>
                        <td className="py-2.5 px-2 text-center"><span className={`text-xs ${EFFORT_CONFIG[s.effort].color}`}>{s.effort}</span></td>
                        <td className="py-2.5 px-2 text-center text-xs text-gray-500">{s.wave}</td>
                        <td className="py-2.5 px-2 text-center hidden sm:table-cell">
                          <Badge variant="outline" className={`${ACADEMY_CATEGORY_CONFIG[s.category].color} text-[10px] px-1.5 py-0`}>
                            {ACADEMY_CATEGORY_CONFIG[s.category].label}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          {/* Strategy Cards */}
          <div>
            <h3 className="text-base font-semibold text-gray-900 mb-3">
              {activeAcademyWave ? `Wave ${activeAcademyWave}: ${ACADEMY_WAVE_DESCRIPTIONS[activeAcademyWave as 'A'|'B'|'C'].name}` : 'All Strategies'}
              <span className="text-sm font-normal text-gray-400 ml-2">({filteredAcademy.length})</span>
            </h3>
            <div className="space-y-3">
              {filteredAcademy.map((s) => <AcademyStrategyCard key={s.id} strategy={s} />)}
              {filteredAcademy.length === 0 && <p className="text-sm text-gray-400 py-8 text-center">No strategies match the current filters.</p>}
            </div>
          </div>

          {/* Academy Research */}
          <div>
            <h3 className="text-base font-semibold text-gray-900 mb-3 flex items-center gap-2">
              <Lightbulb className="h-4 w-4 text-[#23864f]" />
              Academy Research Insights
            </h3>
            <div className="space-y-3">
              {ACADEMY_RESEARCH_INSIGHTS.map((insight, idx) => (
                <Card key={idx} className="border-gray-200 hover:border-[#23864f]/20 transition-colors">
                  <CardContent className="p-5">
                    <Badge variant="outline" className="bg-[#23864f]/5 text-[#23864f] border-[#23864f]/20 text-xs mb-3">
                      {insight.source}
                    </Badge>
                    <p className="text-sm text-gray-700 leading-relaxed mb-3">{insight.finding}</p>
                    <div className="bg-[#23864f]/[0.03] rounded-lg p-3 border border-[#23864f]/10 mb-2">
                      <p className="text-xs text-gray-500 uppercase tracking-wider font-semibold mb-1">Our Application</p>
                      <p className="text-sm text-gray-700 leading-relaxed">{insight.relevance}</p>
                    </div>
                    {insight.facebookAngle && (
                      <div className="bg-violet-50 rounded-lg p-3 border border-violet-200">
                        <p className="text-xs text-violet-600 uppercase tracking-wider font-semibold mb-1 flex items-center gap-1"><Globe className="h-3 w-3" /> Facebook Angle</p>
                        <p className="text-sm text-gray-700 leading-relaxed">{insight.facebookAngle}</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>

          {/* Bottom Line */}
          <Card className="border-[#23864f]/30 bg-[#23864f] text-white">
            <CardContent className="p-6">
              <h3 className="font-semibold text-lg mb-2 flex items-center gap-2"><Zap className="h-5 w-5" /> The Bottom Line</h3>
              <p className="text-white/80 text-sm leading-relaxed mb-3">{ACADEMY_BOTTOM_LINE.keyInsight}</p>
              <p className="text-white/90 text-sm leading-relaxed font-medium">{ACADEMY_BOTTOM_LINE.highestLeverage}</p>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ==========================================
            TAB 4: FEATURE TRACKER
           ========================================== */}
        <TabsContent value="features" className="space-y-6">
          {/* Progress Bar */}
          <Card className="border-[#23864f]/20 bg-gradient-to-r from-[#23864f]/5 to-transparent">
            <CardContent className="p-5">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">{completedFeatures} of {totalFeatures} features shipped</h3>
                  <p className="text-sm text-gray-500 mt-0.5">{featureProgress}% of the platform roadmap is complete or live</p>
                </div>
                <div className="flex gap-3 flex-wrap">
                  {Object.entries(FEATURE_STATUS_CONFIG).map(([key, config]) => {
                    const count = ROADMAP_ITEMS.filter(i => i.status === key).length;
                    if (count === 0) return null;
                    return (
                      <div key={key} className="flex items-center gap-1.5">
                        <div className={`w-2.5 h-2.5 rounded-full ${config.dot}`} />
                        <span className="text-xs text-gray-600">{config.label} ({count})</span>
                      </div>
                    );
                  })}
                </div>
              </div>
              <div className="mt-3 w-full bg-gray-200 rounded-full h-2.5">
                <div className="bg-[#23864f] h-2.5 rounded-full transition-all duration-500" style={{ width: `${featureProgress}%` }} />
              </div>
            </CardContent>
          </Card>

          {/* Feature Phases */}
          {FEATURE_PHASES.map((phase) => {
            const items = ROADMAP_ITEMS.filter(i => i.phase === phase.name);
            if (items.length === 0) return null;
            return (
              <div key={phase.name}>
                <div className="flex items-center gap-2 mb-3">
                  <h3 className="text-base font-semibold text-gray-900">{phase.name}</h3>
                  <span className="text-sm text-gray-500">— {phase.description}</span>
                </div>
                <div className="grid gap-2">
                  {items.map((item) => {
                    const config = FEATURE_STATUS_CONFIG[item.status];
                    const Icon = item.icon;
                    return (
                      <Card key={item.title} className="border border-gray-200 hover:border-[#23864f]/20 transition-colors">
                        <CardContent className="p-3.5">
                          <div className="flex items-start gap-3">
                            <div className="rounded-lg bg-gray-100 p-2 mt-0.5">
                              <Icon className="h-4 w-4 text-[#23864f]" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <h4 className="font-medium text-sm text-gray-900">{item.title}</h4>
                                <Badge variant="outline" className={`${config.color} text-[10px] px-1.5 py-0`}>
                                  <div className={`w-1.5 h-1.5 rounded-full ${config.dot} mr-1`} />
                                  {config.label}
                                </Badge>
                              </div>
                              <p className="text-xs text-gray-500 mt-0.5">{item.description}</p>
                              {item.details && (
                                <ul className="mt-1.5 space-y-0.5">
                                  {item.details.map((detail, idx) => (
                                    <li key={idx} className="text-[11px] text-gray-400 flex items-start gap-1.5">
                                      <CheckCircle2 className={`h-3 w-3 mt-0.5 shrink-0 ${
                                        item.status === 'complete' || item.status === 'live' ? 'text-emerald-400' :
                                        item.status === 'upcoming' || item.status === 'in_progress' ? 'text-amber-400' : 'text-gray-300'
                                      }`} />
                                      {detail}
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </TabsContent>

        {/* ==========================================
            TAB 5: AI AUTOMATION SPEC
           ========================================== */}
        <TabsContent value="automation" className="space-y-6">
          {/* Summary Banner */}
          {(() => {
            const stats = getAutomationStats();
            const completePercent = Math.round((stats.complete / stats.total) * 100);
            return (
              <Card className="border-violet-200 bg-gradient-to-br from-violet-50/60 to-transparent">
                <CardContent className="p-5">
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-semibold text-gray-900">
                        {stats.complete} of {stats.total} automation enhancements shipped
                      </h3>
                      <p className="text-sm text-gray-500 mt-0.5">
                        Systematic roadmap to reduce manual effort across every feature
                      </p>
                    </div>
                    <div className="flex gap-3 flex-wrap">
                      <div className="flex items-center gap-1.5">
                        <div className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                        <span className="text-xs text-gray-600">Complete ({stats.complete})</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <div className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                        <span className="text-xs text-gray-600">In Progress ({stats.inProgress})</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <div className="w-2.5 h-2.5 rounded-full bg-gray-400" />
                        <span className="text-xs text-gray-600">Not Started ({stats.notStarted})</span>
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 w-full bg-gray-200 rounded-full h-2.5">
                    <div className="bg-violet-500 h-2.5 rounded-full transition-all duration-500" style={{ width: `${completePercent}%` }} />
                  </div>
                </CardContent>
              </Card>
            );
          })()}

          {/* Phase Cards */}
          {AUTOMATION_PHASES.map((phase) => {
            const items = getEnhancementsByPhase(phase.phase);
            const phaseComplete = items.filter(i => i.status === 'complete').length;
            const phaseColors: Record<number, { border: string; bg: string; text: string; dot: string }> = {
              1: { border: 'border-violet-200', bg: 'bg-violet-50', text: 'text-violet-700', dot: 'bg-violet-500' },
              2: { border: 'border-amber-200', bg: 'bg-amber-50', text: 'text-amber-700', dot: 'bg-amber-500' },
              3: { border: 'border-purple-200', bg: 'bg-purple-50', text: 'text-purple-700', dot: 'bg-purple-500' },
              4: { border: 'border-rose-200', bg: 'bg-rose-50', text: 'text-rose-700', dot: 'bg-rose-500' },
              5: { border: 'border-violet-200', bg: 'bg-violet-50', text: 'text-violet-700', dot: 'bg-violet-500' },
              6: { border: 'border-indigo-200', bg: 'bg-indigo-50', text: 'text-indigo-700', dot: 'bg-indigo-500' },
            };
            const colors = phaseColors[phase.phase];
            return (
              <div key={phase.phase}>
                <div className="flex items-center gap-3 mb-3">
                  <Badge variant="outline" className={`${colors.bg} ${colors.text} ${colors.border} text-xs px-2 py-0.5`}>
                    Phase {phase.phase}
                  </Badge>
                  <h3 className="text-base font-semibold text-gray-900">{phase.name}</h3>
                  <span className="text-xs text-gray-400 ml-auto">
                    {phaseComplete}/{items.length} complete · ~{phase.estimatedSessions} session{phase.estimatedSessions > 1 ? 's' : ''}
                  </span>
                </div>
                <p className="text-sm text-gray-500 mb-3">{phase.description}</p>
                <div className="grid gap-2">
                  {items.map((item) => {
                    const statusCfg = {
                      not_started: { label: 'Not Started', color: 'bg-gray-100 text-gray-600 border-gray-200', dot: 'bg-gray-400' },
                      in_progress: { label: 'In Progress', color: 'bg-amber-100 text-amber-700 border-amber-200', dot: 'bg-amber-500' },
                      complete: { label: 'Complete', color: 'bg-emerald-100 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500' },
                    }[item.status];
                    const impactCfg = {
                      critical: { label: 'Critical', color: 'text-red-600' },
                      high: { label: 'High', color: 'text-orange-600' },
                      medium: { label: 'Medium', color: 'text-yellow-600' },
                    }[item.impact];
                    const effortCfg = {
                      low: { label: 'Low Effort', color: 'text-emerald-600' },
                      medium: { label: 'Medium Effort', color: 'text-amber-600' },
                      high: { label: 'High Effort', color: 'text-red-600' },
                    }[item.effort];
                    return (
                      <Card key={item.id} className="border border-gray-200 hover:border-violet-200 transition-colors">
                        <CardContent className="p-4">
                          <div className="flex items-start gap-3">
                            <div className={`rounded-lg ${colors.bg} p-2 mt-0.5`}>
                              <Zap className={`h-4 w-4 ${colors.text}`} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <h4 className="font-medium text-sm text-gray-900">{item.title}</h4>
                                <Badge variant="outline" className={`${statusCfg.color} text-[10px] px-1.5 py-0`}>
                                  <div className={`w-1.5 h-1.5 rounded-full ${statusCfg.dot} mr-1`} />
                                  {statusCfg.label}
                                </Badge>
                                <span className={`text-[10px] font-medium ${impactCfg.color}`}>{impactCfg.label} Impact</span>
                                <span className={`text-[10px] ${effortCfg.color}`}>· {effortCfg.label}</span>
                              </div>
                              <p className="text-xs text-gray-400 mt-0.5">Enhances: {item.feature}</p>
                              <div className="mt-2 space-y-1.5">
                                <div>
                                  <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wider">Current State</p>
                                  <p className="text-xs text-gray-500">{item.currentState}</p>
                                </div>
                                <div>
                                  <p className="text-[11px] font-medium text-violet-600 uppercase tracking-wider">Automated Vision</p>
                                  <p className="text-xs text-gray-700">{item.automatedVision}</p>
                                </div>
                              </div>
                              <ul className="mt-2 space-y-0.5">
                                {item.enhancements.map((e, idx) => (
                                  <li key={idx} className="text-[11px] text-gray-400 flex items-start gap-1.5">
                                    <Zap className={`h-3 w-3 mt-0.5 shrink-0 ${item.status === 'complete' ? 'text-emerald-400' : 'text-violet-300'}`} />
                                    {e}
                                  </li>
                                ))}
                              </ul>
                              <p className="text-[10px] text-gray-400 mt-2 italic">
                                Research: {item.researchBasis}
                              </p>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </TabsContent>

        {/* ==========================================
            TAB 6: ACADEMY AUDIT
           ========================================== */}
        <TabsContent value="audit" className="space-y-6">
          {/* Overall Ranking Banner */}
          <Card className="border-[#23864f]/20 bg-gradient-to-br from-[#23864f]/[0.06] to-transparent">
            <CardContent className="p-5">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <Trophy className="h-5 w-5 text-amber-500" />
                    <h3 className="text-lg font-bold text-gray-900">{OVERALL_RANKING.title}</h3>
                  </div>
                  <p className="text-sm text-gray-600">{OVERALL_RANKING.tierDescription}</p>
                </div>
                <div className="text-center px-5 py-3 bg-white rounded-xl border border-[#23864f]/10 shadow-sm">
                  <span className="text-3xl font-extrabold text-[#23864f]">{OVERALL_RANKING.overallScore}</span>
                  <span className="text-lg text-gray-400">/{OVERALL_RANKING.maxScore}</span>
                  <p className="text-xs font-medium text-amber-600 mt-0.5">{OVERALL_RANKING.tier}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Competitive Ranking Table */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-[#23864f]" />
                Competitive Ranking
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4">
              <div className="space-y-1.5">
                {OVERALL_RANKING.ranking.map((entry) => {
                  const isUs = entry.name === 'NP Marketing Academy';
                  return (
                    <div key={entry.name} className={`flex items-center gap-3 p-2.5 rounded-lg transition-colors ${
                      isUs ? 'bg-[#23864f]/[0.06] border border-[#23864f]/20' : 'hover:bg-gray-50'
                    }`}>
                      <span className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                        entry.position <= 3 ? 'bg-amber-100 text-amber-700' :
                        isUs ? 'bg-[#23864f] text-white' : 'bg-gray-100 text-gray-500'
                      }`}>#{entry.position}</span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className={`text-sm font-medium ${isUs ? 'text-[#23864f] font-bold' : 'text-gray-900'}`}>{entry.name}</span>
                          {isUs && <Badge className="bg-[#23864f] text-white text-[9px] px-1.5 py-0">YOU</Badge>}
                        </div>
                        <p className="text-[11px] text-gray-400 mt-0.5 line-clamp-1">{entry.note}</p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <div className="w-20 bg-gray-200 rounded-full h-1.5 hidden sm:block">
                          <div className={`h-1.5 rounded-full ${isUs ? 'bg-[#23864f]' : 'bg-gray-400'}`} style={{ width: `${entry.score}%` }} />
                        </div>
                        <span className={`text-xs font-mono font-bold ${isUs ? 'text-[#23864f]' : 'text-gray-500'}`}>{entry.score}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Key Advantages */}
          <Card className="border-emerald-200/50 bg-emerald-50/30">
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2 text-emerald-800">
                <CheckCircle2 className="h-4 w-4" />
                Our Key Advantages
              </CardTitle>
            </CardHeader>
            <CardContent className="pb-4">
              <div className="grid sm:grid-cols-2 gap-2">
                {OVERALL_RANKING.keyAdvantages.map((adv, i) => (
                  <div key={i} className="flex items-start gap-2 text-sm text-emerald-700">
                    <Sparkles className="h-3.5 w-3.5 mt-0.5 shrink-0 text-emerald-500" />
                    <span className="text-xs">{adv}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Critical Gaps */}
          <Card className="border-amber-200/50 bg-amber-50/30">
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2 text-amber-800">
                <AlertTriangle className="h-4 w-4" />
                Critical Gaps to Close
              </CardTitle>
            </CardHeader>
            <CardContent className="pb-4">
              <div className="space-y-2">
                {OVERALL_RANKING.criticalGapsToClose.map((gap, i) => (
                  <div key={i} className="flex items-start gap-2 text-sm text-amber-700">
                    <ArrowRight className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                    <span className="text-xs">{gap}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Dimension Scorecard */}
          <div>
            <h3 className="text-base font-semibold text-gray-900 mb-3 flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-[#23864f]" />
              Dimension Scorecard
            </h3>
            <div className="space-y-3">
              {AUDIT_DIMENSIONS.map((dim) => {
                const statusColors = {
                  ahead: 'bg-emerald-100 text-emerald-700 border-emerald-200',
                  'on-par': 'bg-violet-100 text-violet-700 border-violet-200',
                  behind: 'bg-amber-100 text-amber-700 border-amber-200',
                  'far-behind': 'bg-red-100 text-red-700 border-red-200',
                };
                return (
                  <AuditDimensionCard key={dim.dimension} dim={dim} statusColors={statusColors} />
                );
              })}
            </div>
          </div>

          {/* Competitor Profiles */}
          <div>
            <h3 className="text-base font-semibold text-gray-900 mb-3 flex items-center gap-2">
              <Users className="h-4 w-4 text-[#23864f]" />
              Competitor Deep-Dive
            </h3>
            <div className="grid sm:grid-cols-2 gap-3">
              {COMPETITORS.map((comp) => (
                <CompetitorCard key={comp.name} comp={comp} />
              ))}
            </div>
          </div>

          {/* Research Stats */}
          <div>
            <h3 className="text-base font-semibold text-gray-900 mb-3 flex items-center gap-2">
              <Lightbulb className="h-4 w-4 text-[#23864f]" />
              Research-Backed Insights
            </h3>
            <div className="grid sm:grid-cols-2 gap-3">
              {AUDIT_RESEARCH_STATS.map((stat, i) => (
                <Card key={i} className="border-gray-200">
                  <CardContent className="p-4">
                    <div className="flex items-start gap-3">
                      <span className="text-2xl font-extrabold text-[#23864f] shrink-0">{stat.stat}</span>
                      <div>
                        <p className="text-xs font-medium text-gray-800">{stat.context}</p>
                        <p className="text-[10px] text-gray-400 mt-1">Source: {stat.source}</p>
                        <p className="text-[11px] text-[#23864f]/70 mt-1.5 leading-relaxed">→ {stat.applicability}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>

          {/* Implementation Roadmap */}
          <div>
            <h3 className="text-base font-semibold text-gray-900 mb-3 flex items-center gap-2">
              <Rocket className="h-4 w-4 text-[#23864f]" />
              Implementation Priorities
            </h3>
            <div className="space-y-3">
              {IMPLEMENTATION_PRIORITIES.map((phase, pi) => (
                <Card key={phase.phase}>
                  <CardContent className="p-4">
                    <h4 className="text-sm font-semibold text-gray-900 mb-2 flex items-center gap-2">
                      <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold text-white ${
                        pi === 0 ? 'bg-emerald-500' : pi === 1 ? 'bg-violet-500' : pi === 2 ? 'bg-amber-500' : 'bg-purple-500'
                      }`}>{pi + 1}</span>
                      {phase.phase}
                    </h4>
                    <div className="space-y-1 ml-8">
                      {phase.items.map((item, ii) => (
                        <div key={ii} className="flex items-center gap-2 text-xs text-gray-600">
                          <div className="w-1.5 h-1.5 rounded-full bg-gray-300" />
                          {item}
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </TabsContent>

        {/* ==========================================
            TAB 7: GROWTH INTELLIGENCE
           ========================================== */}
        <TabsContent value="growth-intel" className="space-y-6">
          {/* Framework Overview Banner */}
          <Card className="border-violet-200 bg-gradient-to-br from-violet-50 to-violet-50">
            <CardContent className="p-5">
              <div className="flex gap-3 items-start">
                <div className="rounded-full bg-violet-100 p-2 shrink-0">
                  <BarChart3 className="h-5 w-5 text-violet-700" />
                </div>
                <div>
                  <h3 className="font-semibold text-gray-900 mb-1">Growth Intelligence Framework</h3>
                  <p className="text-sm text-gray-600">{GROWTH_BOTTOM_LINE.summary}</p>
                  <p className="text-xs text-violet-700 mt-2 font-medium">{GROWTH_BOTTOM_LINE.keyInsight}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Industry Benchmarks */}
          <div>
            <h3 className="text-sm font-bold text-gray-900 mb-3 flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-violet-600" /> Industry Benchmarks
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {BENCHMARKS.map((b) => (
                <Card key={b.label} className="border-gray-200">
                  <CardContent className="p-3">
                    <p className="text-[10px] text-gray-500 uppercase tracking-wider">{b.label}</p>
                    <p className="text-lg font-bold text-[#23864f] mt-0.5">{b.value}</p>
                    <p className="text-[10px] text-gray-400 mt-0.5">{b.context.substring(0, 80)}...</p>
                    <p className="text-[9px] text-gray-300 mt-1">{b.source}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>

          {/* Phase Roadmap */}
          <div>
            <h3 className="text-sm font-bold text-gray-900 mb-3 flex items-center gap-2">
              <Map className="h-4 w-4 text-violet-600" /> Implementation Phases
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {([1, 2, 3] as const).map((phase) => {
                const desc = GROWTH_PHASES[phase];
                const pillars = FRAMEWORK_PILLARS.filter(p => p.phase === phase);
                const phaseColors = { 1: 'border-green-200 bg-green-50', 2: 'border-violet-200 bg-violet-50', 3: 'border-purple-200 bg-purple-50' };
                return (
                  <Card key={phase} className={phaseColors[phase]}>
                    <CardContent className="p-3">
                      <div className="flex items-center gap-2 mb-1">
                        <Badge variant="outline" className="text-[10px]">
                          Phase {phase}
                        </Badge>
                        <span className="text-[10px] text-gray-400">{desc.timeframe}</span>
                      </div>
                      <p className="text-xs font-semibold text-gray-900">{desc.name}</p>
                      <p className="text-[10px] text-gray-600 mt-1">{desc.description}</p>
                      <div className="mt-2 space-y-0.5">
                        {pillars.map(p => (
                          <div key={p.id} className="text-[10px] text-gray-500 flex items-center gap-1">
                            <div className="w-1.5 h-1.5 rounded-full bg-gray-300" />
                            {p.title}
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>

          {/* Framework Pillars */}
          <div>
            <h3 className="text-sm font-bold text-gray-900 mb-3 flex items-center gap-2">
              <Layers className="h-4 w-4 text-violet-600" /> Framework Pillars
            </h3>
            <div className="space-y-3">
              {FRAMEWORK_PILLARS.map((pillar) => (
                <GrowthPillarCard key={pillar.id} pillar={pillar} />
              ))}
            </div>
          </div>

          {/* Research Insights */}
          <div>
            <h3 className="text-sm font-bold text-gray-900 mb-3 flex items-center gap-2">
              <Lightbulb className="h-4 w-4 text-violet-600" /> Research Insights
            </h3>
            <div className="space-y-2">
              {GROWTH_RESEARCH_INSIGHTS.map((insight, i) => (
                <Card key={i} className="border-gray-200">
                  <CardContent className="p-3">
                    <div className="flex items-start gap-2">
                      <Badge variant="outline" className="text-[9px] shrink-0 mt-0.5">{insight.source.split('(')[0].trim()}</Badge>
                      <div>
                        <p className="text-xs text-gray-700 leading-relaxed">{insight.finding}</p>
                        <p className="text-[10px] text-violet-700 mt-1 font-medium">→ {insight.relevance}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>

          {/* Design Philosophy */}
          <Card className="border-[#23864f]/20 bg-gradient-to-br from-[#23864f]/[0.04] to-transparent">
            <CardContent className="p-5">
              <h3 className="font-semibold text-gray-900 mb-2">Design Philosophy</h3>
              <p className="text-sm text-gray-600">{GROWTH_BOTTOM_LINE.designPhilosophy}</p>
              <div className="mt-3 p-3 rounded-lg bg-violet-50 border border-violet-200">
                <p className="text-xs font-semibold text-violet-900">Highest Leverage</p>
                <p className="text-xs text-violet-700 mt-1">{GROWTH_BOTTOM_LINE.highestLeverage}</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ==========================================
            TAB 9: CERTIFICATE PROGRAMS
           ========================================== */}
        <TabsContent value="certificates" className="space-y-6">
          {/* Key Insight Banner */}
          <Card className="border-amber-200 bg-gradient-to-br from-amber-50/80 to-yellow-50/50">
            <CardContent className="p-5">
              <div className="flex gap-3 items-start">
                <div className="rounded-full bg-amber-100 p-2 shrink-0">
                  <Award className="h-5 w-5 text-amber-600" />
                </div>
                <div>
                  <h3 className="font-semibold text-gray-900 mb-1">Stackable Certificate Programs Strategy</h3>
                  <p className="text-sm text-gray-600 leading-relaxed">{CERT_BOTTOM_LINE.summary}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Key Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {CERT_BOTTOM_LINE.keyMetrics.map((m, i) => (
              <Card key={i} className="border-gray-200">
                <CardContent className="p-3 text-center">
                  <p className="text-lg font-bold text-[#23864f]">{m.value}</p>
                  <p className="text-[10px] text-gray-500 mt-0.5 leading-tight">{m.label}</p>
                  <p className="text-[9px] text-gray-400 mt-1 italic">{m.source}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Certificate Programs Grid */}
          <div>
            <h3 className="text-base font-semibold text-gray-900 mb-3 flex items-center gap-2">
              <Layers className="h-4 w-4 text-[#23864f]" />
              Proposed Certificate Programs
              <span className="text-sm font-normal text-gray-400">({CERTIFICATE_PROGRAMS.length})</span>
            </h3>
            <div className="space-y-3">
              {(['foundation', 'specialist', 'mastery'] as const).map((tier) => {
                const programs = CERTIFICATE_PROGRAMS.filter(p => p.badgeTier === tier);
                if (programs.length === 0) return null;
                const tierConfig = {
                  foundation: { label: 'Foundation Tier', color: 'bg-emerald-100 text-emerald-700 border-emerald-200', desc: '2\u20133 courses, ~45\u201375 min \u2014 \"I have the basics\"' },
                  specialist: { label: 'Specialist Tier', color: 'bg-violet-100 text-violet-700 border-violet-200', desc: '3\u20134 courses, ~90\u2013105 min \u2014 \"I have depth in an area\"' },
                  mastery: { label: 'Mastery Tier', color: 'bg-purple-100 text-purple-700 border-purple-200', desc: 'All 10 courses, 250 min \u2014 \"I\u2019ve mastered NP marketing\"' },
                };
                const cfg = tierConfig[tier];
                return (
                  <div key={tier}>
                    <div className="flex items-center gap-2 mb-2">
                      <Badge variant="outline" className={`text-[10px] ${cfg.color}`}>{cfg.label}</Badge>
                      <span className="text-xs text-gray-400">{cfg.desc}</span>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {programs.map((prog) => (
                        <CertProgramCard key={prog.id} program={prog} />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Target Personas */}
          <div>
            <h3 className="text-base font-semibold text-gray-900 mb-3 flex items-center gap-2">
              <Users className="h-4 w-4 text-[#23864f]" />
              Target Personas & Program Mapping
              <span className="text-sm font-normal text-gray-400">({TARGET_PERSONAS.length})</span>
            </h3>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {TARGET_PERSONAS.map((persona) => {
                const recommended = CERTIFICATE_PROGRAMS.find(p => p.id === persona.recommendedProgram);
                return (
                  <Card key={persona.id} className="border-gray-200 hover:border-[#23864f]/20 transition-colors">
                    <CardContent className="p-4">
                      <h4 className="font-semibold text-sm text-gray-900 mb-1">{persona.name}</h4>
                      <p className="text-xs text-gray-500 mb-2 leading-relaxed">{persona.description}</p>
                      <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1">Pain Points</p>
                      <ul className="space-y-0.5 mb-3">
                        {persona.painPoints.map((pp, i) => (
                          <li key={i} className="text-[11px] text-gray-600 flex items-start gap-1.5">
                            <AlertTriangle className="h-3 w-3 mt-0.5 shrink-0 text-amber-400" />{pp}
                          </li>
                        ))}
                      </ul>
                      <div className="bg-[#23864f]/[0.04] rounded-lg p-2.5 border border-[#23864f]/10">
                        <p className="text-[10px] font-semibold text-[#23864f] uppercase tracking-wider mb-0.5">Recommended</p>
                        <p className="text-xs font-medium text-gray-900">{recommended?.name || persona.recommendedProgram}</p>
                      </div>
                      <p className="text-[10px] text-gray-400 mt-2 italic">Onboarding selection: \"{persona.onboardingQuestion}\"</p>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>

          {/* Phase Overview */}
          <div className="grid gap-3 sm:grid-cols-3">
            {([1, 2, 3] as const).map((phase) => {
              const p = CERT_PHASE_DESCRIPTIONS[phase];
              const items = CERT_PROGRAM_STRATEGIES.filter(s => s.phase === phase);
              const isActive = activeCertPhase === phase;
              return (
                <button
                  key={phase}
                  onClick={() => setActiveCertPhase(isActive ? null : phase)}
                  className={`text-left rounded-xl border p-4 transition-all duration-200 ${
                    isActive
                      ? 'border-[#23864f] bg-[#23864f]/[0.04] shadow-sm'
                      : 'border-gray-200 hover:border-[#23864f]/30 bg-white'
                  }`}
                >
                  <Badge variant="outline" className={`text-[10px] px-1.5 py-0 ${
                    phase === 1 ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                    phase === 2 ? 'bg-violet-50 text-violet-700 border-violet-200' :
                    'bg-purple-50 text-purple-700 border-purple-200'
                  }`}>Phase {phase}</Badge>
                  <h4 className="font-semibold text-sm text-gray-900 mt-1">{p.title}</h4>
                  <p className="text-xs text-gray-500 mt-1 leading-relaxed">{p.description}</p>
                  <p className="text-xs text-gray-400 mt-2">{items.length} strategies</p>
                </button>
              );
            })}
          </div>

          {/* Category Filters */}
          <div className="flex flex-wrap gap-2">
            <span className="text-xs text-gray-400 self-center mr-1">Filter:</span>
            {(Object.entries(CERT_CATEGORY_CONFIG) as [string, { label: string; color: string }][]).map(([key, cfg]) => {
              const isActive = activeCertCat === key;
              return (
                <button
                  key={key}
                  onClick={() => setActiveCertCat(isActive ? null : key)}
                  className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${
                    isActive
                      ? cfg.color + ' font-medium'
                      : 'border-gray-200 text-gray-500 hover:border-gray-300'
                  }`}
                >
                  {cfg.label}
                </button>
              );
            })}
            {(activeCertPhase || activeCertCat) && (
              <button
                onClick={() => { setActiveCertPhase(null); setActiveCertCat(null); }}
                className="text-xs px-3 py-1.5 rounded-full border border-gray-200 text-gray-400 hover:text-gray-600"
              >
                Clear all
              </button>
            )}
          </div>

          {/* Strategy Cards */}
          <div>
            <h3 className="text-base font-semibold text-gray-900 mb-3">
              {activeCertPhase ? CERT_PHASE_DESCRIPTIONS[activeCertPhase].title : 'All Implementation Strategies'}
              <span className="text-sm font-normal text-gray-400 ml-2">({filteredCertStrategies.length})</span>
            </h3>
            <div className="space-y-3">
              {filteredCertStrategies.map((strat) => (
                <CertStrategyCard key={strat.id} strategy={strat} />
              ))}
              {filteredCertStrategies.length === 0 && (
                <p className="text-sm text-gray-400 py-8 text-center">No strategies match the current filters.</p>
              )}
            </div>
          </div>

          {/* Research Insights */}
          <div>
            <h3 className="text-base font-semibold text-gray-900 mb-3 flex items-center gap-2">
              <Lightbulb className="h-4 w-4 text-amber-500" />
              Certificate Research Library
              <span className="text-sm font-normal text-gray-400">({CERT_RESEARCH_INSIGHTS.length})</span>
            </h3>
            <div className="space-y-3">
              {CERT_RESEARCH_INSIGHTS.map((insight, idx) => (
                <Card key={idx} className="border-gray-200 hover:border-[#23864f]/20 transition-colors">
                  <CardContent className="p-5">
                    <Badge variant="outline" className="bg-[#23864f]/5 text-[#23864f] border-[#23864f]/20 text-xs mb-3">
                      {insight.source}
                    </Badge>
                    <p className="text-sm text-gray-700 leading-relaxed mb-3">{insight.finding}</p>
                    <div className="bg-[#23864f]/[0.03] rounded-lg p-3 border border-[#23864f]/10">
                      <p className="text-xs text-gray-500 uppercase tracking-wider font-semibold mb-1">Our Application</p>
                      <p className="text-sm text-gray-700 leading-relaxed">{insight.relevance}</p>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>

          {/* Bottom Line Card */}
          <Card className="border-[#23864f]/30 bg-[#23864f] text-white">
            <CardContent className="p-6">
              <h3 className="font-semibold text-lg mb-2 flex items-center gap-2">
                <Zap className="h-5 w-5" />
                The Bottom Line
              </h3>
              <p className="text-white/80 text-sm leading-relaxed">{CERT_BOTTOM_LINE.headline}</p>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ==========================================
            TAB 10: ONBOARDING STRATEGY
           ========================================== */}
        <TabsContent value="onboarding" className="space-y-6">
          {/* Key Insight Banner */}
          <Card className="border-green-200 bg-gradient-to-br from-green-50/80 to-emerald-50/50">
            <CardContent className="p-5">
              <div className="flex gap-3 items-start">
                <div className="rounded-full bg-green-100 p-2 shrink-0">
                  <UserCheck className="h-5 w-5 text-green-600" />
                </div>
                <div>
                  <h3 className="font-semibold text-gray-900 mb-1">First-Time User Onboarding Strategy</h3>
                  <p className="text-sm text-gray-600 leading-relaxed">{ONBOARDING_BOTTOM_LINE.summary}</p>
                  <p className="text-sm text-[#23864f] font-medium mt-2">{ONBOARDING_BOTTOM_LINE.keyInsight}</p>
                  <p className="text-xs text-gray-500 mt-2 italic">
                    Highest leverage: {ONBOARDING_BOTTOM_LINE.highestLeverage}
                  </p>
                  <p className="text-xs text-emerald-600 mt-1 font-medium">
                    🎯 Activation target: {ONBOARDING_BOTTOM_LINE.activationMetric}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Progress & Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Card className="border-gray-200">
              <CardContent className="p-4 text-center">
                <p className="text-2xl font-bold text-[#23864f]">{onbTotal}</p>
                <p className="text-xs text-gray-500 mt-0.5">Strategies</p>
              </CardContent>
            </Card>
            <Card className="border-gray-200">
              <CardContent className="p-4 text-center">
                <p className="text-2xl font-bold text-amber-600">{onbInProgress}</p>
                <p className="text-xs text-gray-500 mt-0.5">In Progress</p>
              </CardContent>
            </Card>
            <Card className="border-gray-200">
              <CardContent className="p-4 text-center">
                <p className="text-2xl font-bold text-emerald-600">{onbCompleted}</p>
                <p className="text-xs text-gray-500 mt-0.5">Completed</p>
              </CardContent>
            </Card>
            <Card className="border-gray-200">
              <CardContent className="p-4 text-center">
                <p className="text-2xl font-bold text-gray-900">3</p>
                <p className="text-xs text-gray-500 mt-0.5">Waves</p>
              </CardContent>
            </Card>
          </div>

          {/* Wave Overview Cards */}
          <div className="grid gap-3 sm:grid-cols-3">
            {([1, 2, 3] as const).map((wave) => {
              const w = ONBOARDING_WAVE_DESCRIPTIONS[wave];
              const items = ONBOARDING_STRATEGIES.filter(o => o.wave === wave);
              const isActive = activeOnbWave === wave;
              return (
                <button
                  key={wave}
                  onClick={() => setActiveOnbWave(isActive ? null : wave)}
                  className={`text-left rounded-xl border p-4 transition-all duration-200 ${
                    isActive
                      ? 'border-[#23864f] bg-[#23864f]/[0.04] shadow-sm'
                      : 'border-gray-200 hover:border-[#23864f]/30 bg-white'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <Badge variant="outline" className={`text-[10px] px-1.5 py-0 ${
                      wave === 1 ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                      wave === 2 ? 'bg-violet-50 text-violet-700 border-violet-200' :
                      'bg-purple-50 text-purple-700 border-purple-200'
                    }`}>
                      Wave {wave}
                    </Badge>
                    <span className="text-xs text-gray-400">{w.timeframe}</span>
                  </div>
                  <h4 className="font-semibold text-sm text-gray-900 mt-1">{w.name}</h4>
                  <p className="text-xs text-gray-500 mt-1 leading-relaxed">{w.description}</p>
                  <p className="text-xs text-gray-400 mt-2">{items.length} items</p>
                </button>
              );
            })}
          </div>

          {/* Category Filters */}
          <div className="flex flex-wrap gap-2">
            <span className="text-xs text-gray-400 self-center mr-1">Filter:</span>
            {(Object.entries(ONBOARDING_CATEGORY_CONFIG) as [string, { label: string; color: string }][]).map(([key, cfg]) => {
              const isActive = activeOnbCat === key;
              return (
                <button
                  key={key}
                  onClick={() => setActiveOnbCat(isActive ? null : key)}
                  className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${
                    isActive
                      ? cfg.color + ' font-medium'
                      : 'border-gray-200 text-gray-500 hover:border-gray-300'
                  }`}
                >
                  {cfg.label}
                </button>
              );
            })}
            {(activeOnbWave || activeOnbCat) && (
              <button
                onClick={() => { setActiveOnbWave(null); setActiveOnbCat(null); }}
                className="text-xs px-3 py-1.5 rounded-full border border-gray-200 text-gray-400 hover:text-gray-600"
              >
                Clear all
              </button>
            )}
          </div>

          {/* Strategy Cards */}
          <div>
            <h3 className="text-base font-semibold text-gray-900 mb-3">
              {activeOnbWave ? `Wave ${activeOnbWave}: ${ONBOARDING_WAVE_DESCRIPTIONS[activeOnbWave as 1|2|3].name}` : 'All Onboarding Strategies'}
              <span className="text-sm font-normal text-gray-400 ml-2">({filteredOnboarding.length})</span>
            </h3>
            <div className="space-y-3">
              {filteredOnboarding.map((strat) => (
                <OnboardingStrategyCard key={strat.id} strategy={strat} />
              ))}
              {filteredOnboarding.length === 0 && (
                <p className="text-sm text-gray-400 py-8 text-center">No strategies match the current filters.</p>
              )}
            </div>
          </div>

          {/* Research Insights */}
          <div>
            <h3 className="text-base font-semibold text-gray-900 mb-3 flex items-center gap-2">
              <Lightbulb className="h-4 w-4 text-amber-500" />
              Onboarding Research Library
              <span className="text-sm font-normal text-gray-400">({ONBOARDING_RESEARCH_INSIGHTS.length})</span>
            </h3>
            <div className="space-y-3">
              {ONBOARDING_RESEARCH_INSIGHTS.map((insight, idx) => (
                <Card key={idx} className="border-gray-200 hover:border-[#23864f]/20 transition-colors">
                  <CardContent className="p-5">
                    <Badge variant="outline" className="bg-[#23864f]/5 text-[#23864f] border-[#23864f]/20 text-xs mb-3">
                      {insight.source}
                    </Badge>
                    <p className="text-sm text-gray-700 leading-relaxed mb-3">{insight.finding}</p>
                    <div className="bg-[#23864f]/[0.03] rounded-lg p-3 border border-[#23864f]/10">
                      <p className="text-xs text-gray-500 uppercase tracking-wider font-semibold mb-1">Our Application</p>
                      <p className="text-sm text-gray-700 leading-relaxed">{insight.relevance}</p>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>

          {/* Bottom Line Card */}
          <Card className="border-[#23864f]/30 bg-[#23864f] text-white">
            <CardContent className="p-6">
              <h3 className="font-semibold text-lg mb-2 flex items-center gap-2">
                <Zap className="h-5 w-5" />
                The Bottom Line
              </h3>
              <p className="text-white/80 text-sm leading-relaxed mb-3">{ONBOARDING_BOTTOM_LINE.gap}</p>
              <p className="text-white/90 text-sm leading-relaxed font-medium">
                {ONBOARDING_BOTTOM_LINE.highestLeverage}
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ==========================================
            TAB 10: UX INTELLIGENCE PLATFORM
           ========================================== */}
        <TabsContent value="ux-intelligence" className="space-y-6">
          {/* Header Banner */}
          <Card className="border-purple-200 bg-gradient-to-br from-purple-50/80 to-indigo-50/50">
            <CardContent className="p-5">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center flex-shrink-0">
                  <Brain className="h-5 w-5 text-white" />
                </div>
                <div>
                  <h3 className="font-semibold text-purple-900 mb-1">UX Intelligence Platform — Features We Could Build</h3>
                  <p className="text-sm text-purple-700 leading-relaxed">
                    {UX_FEATURE_CATEGORIES.reduce((sum, c) => sum + c.features.length, 0)} buildable features across {UX_FEATURE_CATEGORIES.length} categories — inspired by Clarity, Hotjar, FullStory, Applitools, axe-core, and more. Each feature leverages infrastructure we already have (event tracking, LLM API, admin dashboard) to create a self-improving product.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Feature Categories */}
          {UX_FEATURE_CATEGORIES.map(category => {
            const categoryIcons: Record<string, React.ReactNode> = {
              'behavior-intelligence': <MousePointerClick className="h-4 w-4 text-green-600" />,
              'ai-ux-evaluation': <Brain className="h-4 w-4 text-purple-600" />,
              'automated-quality-gates': <Shield className="h-4 w-4 text-orange-600" />,
              'continuous-learning': <TrendingUp className="h-4 w-4 text-violet-600" />,
            };
            return (
              <div key={category.id}>
                <h3 className="font-semibold text-sm mb-1 flex items-center gap-2">
                  {categoryIcons[category.id] || <Sparkles className="h-4 w-4 text-gray-600" />}
                  {category.name} ({category.features.length} features)
                </h3>
                <p className="text-[11px] text-gray-500 mb-3 leading-relaxed">{category.thesis}</p>
                <div className="grid gap-3">
                  {category.features.map(feature => (
                    <UXFeatureCard key={feature.id} feature={feature} />
                  ))}
                </div>
              </div>
            );
          })}

          {/* Build Phases */}
          <div>
            <h3 className="font-semibold text-sm mb-3 flex items-center gap-2">
              <Layers className="h-4 w-4 text-purple-600" />
              Build Phases
            </h3>
            <div className="grid gap-3">
              {UX_BUILD_PHASES.map(phase => (
                <Card key={phase.phase}>
                  <CardContent className="p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-xs font-bold bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full">Phase {phase.phase}</span>
                      <h4 className="text-sm font-semibold text-gray-900">{phase.title}</h4>
                      <span className="text-[10px] text-gray-400 ml-auto">{phase.timeline}</span>
                    </div>
                    <p className="text-[11px] text-gray-500 mb-3">{phase.description}</p>
                    <div className="space-y-2">
                      {phase.features.map((f, i) => {
                        const complexityColors: Record<string, string> = {
                          Low: 'bg-green-50 text-green-700 border-green-200',
                          Medium: 'bg-amber-50 text-amber-700 border-amber-200',
                          High: 'bg-red-50 text-red-700 border-red-200',
                        };
                        return (
                          <div key={i} className="flex items-start gap-3 p-2.5 rounded-lg bg-gray-50 border border-gray-100">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs font-semibold text-gray-800">{f.name}</span>
                                <Badge variant="outline" className={`text-[9px] ${complexityColors[f.complexity] || 'bg-gray-50 text-gray-600 border-gray-200'}`}>
                                  {f.complexity}
                                </Badge>
                                <span className="text-[9px] text-gray-400">{f.category}</span>
                              </div>
                              <p className="text-[10px] text-violet-600 mt-0.5">→ {f.impact}</p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <div className="mt-3 pt-3 border-t border-gray-100">
                      <p className="text-[10px] font-semibold text-gray-600 mb-1">Admin Dashboard Tabs After This Phase:</p>
                      <div className="flex flex-wrap gap-1">
                        {phase.adminDashboardTabs.map((tab, i) => (
                          <span key={i} className="text-[9px] px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-100">{tab}</span>
                        ))}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>

          {/* Bottom Line */}
          <Card className="border-[#23864f]/30 bg-[#23864f] text-white">
            <CardContent className="p-6">
              <h3 className="font-semibold text-lg mb-2 flex items-center gap-2">
                <Zap className="h-5 w-5" />
                {UX_INTELLIGENCE_BOTTOM_LINE.headline}
              </h3>
              <p className="text-white/80 text-sm leading-relaxed mb-4">{UX_INTELLIGENCE_BOTTOM_LINE.summary}</p>
              <div className="grid sm:grid-cols-2 gap-2 mb-4">
                {UX_INTELLIGENCE_BOTTOM_LINE.capabilities.map((c, i) => (
                  <div key={i} className="bg-white/10 rounded-lg p-3">
                    <p className="text-xs font-bold text-white">{c.capability}</p>
                    <p className="text-[10px] text-white/70 mt-0.5">{c.description}</p>
                  </div>
                ))}
              </div>
              <div className="bg-white/10 rounded-lg p-4 mb-4">
                <p className="text-[10px] text-white/60 uppercase tracking-wider mb-1">Key Insight</p>
                <p className="text-sm text-white/90 leading-relaxed">{UX_INTELLIGENCE_BOTTOM_LINE.keyInsight}</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-white/10 rounded-lg p-3 text-center">
                  <p className="text-[10px] text-white/60">Total Features</p>
                  <p className="text-lg font-bold text-green-300">{UX_INTELLIGENCE_BOTTOM_LINE.totalFeatures}</p>
                </div>
                <div className="bg-white/10 rounded-lg p-3 text-center">
                  <p className="text-[10px] text-white/60">Estimated Build Time</p>
                  <p className="text-sm font-bold text-amber-300">{UX_INTELLIGENCE_BOTTOM_LINE.estimatedBuildTime}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ==========================================
            TAB 11: QA & TESTING
           ========================================== */}
        <TabsContent value="qa-testing" className="space-y-6">
          {/* Key Insight Banner */}
          <Card className="border-violet-200 bg-gradient-to-br from-violet-50/80 to-indigo-50/50">
            <CardContent className="p-5">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-violet-100 flex items-center justify-center flex-shrink-0">
                  <Shield className="h-5 w-5 text-violet-600" />
                </div>
                <div>
                  <h3 className="font-semibold text-violet-900 mb-1">QA is a Retention Tool, Not Just a Quality Tool</h3>
                  <p className="text-sm text-violet-700 leading-relaxed">
                    80% of SaaS churn traces back to broken user journeys — not missing features. Every undetected bug is a PMHNP who hit a dead end and left.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Latest Audit Results */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Target className="h-4 w-4 text-violet-600" />
                Latest QA Audit — {QA_AUDIT_RESULTS.date}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid gap-2">
                {QA_AUDIT_RESULTS.findings.map((f, i) => (
                  <div key={i} className={`flex items-start gap-3 p-3 rounded-lg border ${
                    f.severity === 'critical' ? 'border-red-200 bg-red-50/50' : 'border-amber-200 bg-amber-50/50'
                  }`}>
                    <AlertTriangle className={`w-4 h-4 flex-shrink-0 mt-0.5 ${
                      f.severity === 'critical' ? 'text-red-500' : 'text-amber-500'
                    }`} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-xs font-semibold text-gray-900">{f.title}</p>
                        <Badge variant="outline" className="text-[10px] bg-green-50 text-green-700 border-green-200">Fixed ✓</Badge>
                      </div>
                      <p className="text-[11px] text-gray-600 mt-0.5">{f.description}</p>
                      <p className="text-[10px] text-gray-500 mt-1"><span className="font-medium">Root cause:</span> {f.rootCause}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="pt-2 border-t">
                <p className="text-xs font-medium text-green-700 mb-2">✅ What&apos;s Working Well</p>
                <div className="grid sm:grid-cols-2 gap-1.5">
                  {QA_AUDIT_RESULTS.positiveFindings.map((f, i) => (
                    <p key={i} className="text-[11px] text-gray-600 flex items-start gap-1.5">
                      <CheckCircle2 className="w-3 h-3 text-green-500 flex-shrink-0 mt-0.5" />
                      {f}
                    </p>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* User Journeys Grid */}
          <div>
            <h3 className="font-semibold text-sm mb-3 flex items-center gap-2">
              <Users className="h-4 w-4 text-violet-600" />
              User Journeys to Test ({QA_USER_JOURNEYS.length} defined)
            </h3>
            <div className="grid sm:grid-cols-2 gap-3">
              {QA_USER_JOURNEYS.map(j => (
                <Card key={j.id} className="hover:shadow-md transition-shadow">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between mb-2">
                      <h4 className="text-xs font-semibold text-gray-900 leading-tight pr-2">{j.name}</h4>
                      <Badge variant="outline" className={`text-[10px] flex-shrink-0 ${
                        j.priority === 'critical' ? 'border-red-200 text-red-700 bg-red-50' :
                        j.priority === 'high' ? 'border-amber-200 text-amber-700 bg-amber-50' :
                        'border-gray-200 text-gray-600'
                      }`}>{j.priority}</Badge>
                    </div>
                    <p className="text-[11px] text-gray-500 mb-2">{j.description}</p>
                    <div className="flex items-center gap-3 text-[10px] text-gray-400">
                      <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {j.estimatedDuration}</span>
                      <span>{j.steps.length} steps</span>
                      <span>{j.pages.length} pages</span>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>

          {/* Implementation Phases */}
          <div>
            <h3 className="font-semibold text-sm mb-3 flex items-center gap-2">
              <Layers className="h-4 w-4 text-indigo-600" />
              Implementation Phases
            </h3>
            <div className="grid gap-3">
              {Object.entries(QA_PHASE_DESCRIPTIONS).map(([phase, desc]) => {
                const strategies = QA_STRATEGIES.filter(s => s.phase === Number(phase));
                return (
                  <Card key={phase}>
                    <CardContent className="p-4">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-xs font-bold bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full">Phase {phase}</span>
                        <h4 className="text-sm font-semibold text-gray-900">{desc.title}</h4>
                        <span className="text-[10px] text-gray-400 ml-auto">{desc.timeline}</span>
                      </div>
                      <p className="text-[11px] text-gray-500 mb-3">{desc.description}</p>
                      <div className="space-y-2">
                        {strategies.map(s => (
                          <div key={s.id} className="flex items-center gap-2 p-2 rounded-lg bg-gray-50 border border-gray-100">
                            <div className={`w-2 h-2 rounded-full flex-shrink-0 ${
                              s.status === 'complete' ? 'bg-green-500' : s.status === 'in_progress' ? 'bg-violet-500' : 'bg-gray-300'
                            }`} />
                            <span className="text-xs font-medium text-gray-800 flex-1">{s.title}</span>
                            <Badge variant="outline" className={`text-[10px] ${(QA_CATEGORY_CONFIG[s.category] || { color: '' }).color}`}>
                              {(QA_CATEGORY_CONFIG[s.category] || { label: s.category }).label}
                            </Badge>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>

          {/* Tool Comparison */}
          <div>
            <h3 className="font-semibold text-sm mb-3 flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-purple-600" />
              QA Tool Comparison
            </h3>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {QA_TOOLS.map(tool => (
                <Card key={tool.name} className="hover:shadow-md transition-shadow">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between mb-2">
                      <h4 className="text-xs font-bold text-gray-900">{tool.name}</h4>
                      <div className="flex gap-0.5">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star key={i} className={`w-3 h-3 ${i < tool.fitScore ? 'text-amber-400 fill-amber-400' : 'text-gray-200'}`} />
                        ))}
                      </div>
                    </div>
                    <p className="text-[10px] text-gray-400 mb-1">{tool.type}</p>
                    <p className="text-[11px] text-gray-600 mb-2">{tool.bestFor}</p>
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-medium text-gray-500">{tool.cost}</span>
                    </div>
                    <div className="mt-2 pt-2 border-t space-y-1">
                      {tool.pros.slice(0, 3).map((p, i) => (
                        <p key={i} className="text-[10px] text-green-700 flex items-start gap-1">
                          <CheckCircle2 className="w-2.5 h-2.5 flex-shrink-0 mt-0.5" /> {p}
                        </p>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>

          {/* Cost Estimates */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-green-600" />
                Cost Estimates & Optimization
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="overflow-x-auto">
                <table className="w-full text-[11px]">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left py-2 pr-3 font-semibold text-gray-700">Scope</th>
                      <th className="text-left py-2 pr-3 font-semibold text-gray-700">Frequency</th>
                      <th className="text-left py-2 pr-3 font-semibold text-gray-700">Per Run</th>
                      <th className="text-left py-2 pr-3 font-semibold text-gray-700">Monthly Est.</th>
                      <th className="text-left py-2 font-semibold text-gray-700">Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {QA_COST_ESTIMATES.map((est, i) => (
                      <tr key={i} className="border-b border-gray-100">
                        <td className="py-2 pr-3 font-medium text-gray-800">{est.scope}</td>
                        <td className="py-2 pr-3 text-gray-500">{est.frequency}</td>
                        <td className="py-2 pr-3 text-gray-600">{est.estimatedCostPerRun}</td>
                        <td className="py-2 pr-3 font-medium text-gray-700">{est.monthlyEstimate}</td>
                        <td className="py-2 text-gray-500">{est.notes}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="pt-3 border-t">
                <h4 className="text-xs font-semibold text-gray-800 mb-2 flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5 text-green-600" />
                  Cost Reduction Strategies
                </h4>
                <div className="grid sm:grid-cols-2 gap-2">
                  {COST_REDUCTION_STRATEGIES.map((s, i) => (
                    <div key={i} className="p-3 rounded-lg bg-green-50/50 border border-green-100">
                      <p className="text-[11px] font-semibold text-green-800">{s.strategy}</p>
                      <p className="text-[10px] text-green-700 mt-0.5">{s.description}</p>
                      <p className="text-[10px] text-green-600 font-medium mt-1">💡 Savings: {s.savings}</p>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Research Library */}
          <div>
            <h3 className="font-semibold text-sm mb-3 flex items-center gap-2">
              <BookMarked className="h-4 w-4 text-amber-600" />
              Research Library ({QA_RESEARCH_INSIGHTS.length} studies)
            </h3>
            <div className="grid sm:grid-cols-2 gap-2">
              {QA_RESEARCH_INSIGHTS.map((r, i) => (
                <div key={i} className="p-3 rounded-lg bg-white border border-gray-200 hover:border-violet-200 transition-colors">
                  <p className="text-[10px] font-medium text-violet-700 mb-1">{r.source} ({r.year})</p>
                  <p className="text-[11px] text-gray-700 leading-relaxed">{r.finding}</p>
                  <p className="text-[10px] text-gray-500 mt-1 italic">→ {r.implication}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Bottom Line */}
          <Card className="border-[#23864f]/30 bg-[#23864f] text-white">
            <CardContent className="p-6">
              <h3 className="font-semibold text-lg mb-2 flex items-center gap-2">
                <Zap className="h-5 w-5" />
                {QA_BOTTOM_LINE.headline}
              </h3>
              <p className="text-white/80 text-sm leading-relaxed mb-4">{QA_BOTTOM_LINE.summary}</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {QA_BOTTOM_LINE.metrics.map((m, i) => (
                  <div key={i} className="bg-white/10 rounded-lg p-3">
                    <p className="text-[10px] text-white/60 uppercase tracking-wider">{m.label}</p>
                    <p className="text-sm font-bold text-white mt-0.5">{m.target}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

      </Tabs>
    </div>
  );
}

/* ── UX Feature Card (collapsible) ── */
function UXFeatureCard({ feature }: { feature: UXFeature }) {
  const [expanded, setExpanded] = useState(false);
  const complexityBadge: Record<string, string> = {
    low: 'bg-green-100 text-green-800 border-green-200',
    medium: 'bg-amber-100 text-amber-800 border-amber-200',
    high: 'bg-red-100 text-red-800 border-red-200',
  };
  return (
    <Card className="hover:shadow-md transition-shadow">
      <CardContent className="p-4">
        <button onClick={() => setExpanded(!expanded)} className="w-full text-left">
          <div className="flex items-start justify-between gap-2">
            <div className="flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h4 className="text-xs font-bold text-gray-900">{feature.name}</h4>
                <Badge variant="outline" className={`text-[9px] px-1.5 py-0 ${complexityBadge[feature.complexity]}`}>{feature.complexity} complexity</Badge>
                <span className="text-[9px] text-gray-400">{feature.buildTime}</span>
              </div>
              <p className="text-[11px] text-gray-600 mt-0.5">{feature.tagline}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {expanded ? <ChevronUp className="h-4 w-4 text-gray-400" /> : <ChevronDown className="h-4 w-4 text-gray-400" />}
            </div>
          </div>
        </button>
        {expanded && (
          <div className="mt-3 space-y-3 border-t border-gray-100 pt-3">
            <div>
              <p className="text-[10px] font-semibold text-gray-700 mb-1">What It Does</p>
              <p className="text-[11px] text-gray-600 leading-relaxed">{feature.whatItDoes}</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold text-purple-700 mb-1">Inspired By</p>
              <div className="flex flex-wrap gap-1">
                {feature.inspiredBy.map((tool, i) => (
                  <span key={i} className="text-[9px] px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-100">{tool}</span>
                ))}
              </div>
            </div>
            <div>
              <p className="text-[10px] font-semibold text-violet-700 mb-1">How We Build It</p>
              <div className="space-y-1">
                {feature.howWeBuildIt.map((step, i) => (
                  <p key={i} className="text-[10px] text-gray-600 flex items-start gap-1.5">
                    <ArrowRight className="w-2.5 h-2.5 flex-shrink-0 mt-0.5 text-violet-500" /> {step}
                  </p>
                ))}
              </div>
            </div>
            {feature.whatWeAlreadyHave.length > 0 && (
              <div className="p-2.5 rounded-lg bg-green-50 border border-green-100">
                <p className="text-[10px] font-semibold text-green-800 mb-1">What We Already Have</p>
                <div className="space-y-0.5">
                  {feature.whatWeAlreadyHave.map((item, i) => (
                    <p key={i} className="text-[10px] text-green-700 flex items-start gap-1.5">
                      <CheckCircle2 className="w-2.5 h-2.5 flex-shrink-0 mt-0.5" /> {item}
                    </p>
                  ))}
                </div>
              </div>
            )}
            <div>
              <p className="text-[10px] font-semibold text-gray-700 mb-1">Impact</p>
              <div className="grid sm:grid-cols-2 gap-2">
                {feature.impact.map((imp, i) => (
                  <div key={i} className="p-2 rounded-lg bg-violet-50 border border-violet-100">
                    <p className="text-[9px] text-violet-600 uppercase tracking-wider">{imp.metric}</p>
                    <p className="text-[11px] font-semibold text-violet-800">{imp.projection}</p>
                  </div>
                ))}
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-indigo-50 border border-indigo-100">
              <p className="text-[10px] font-semibold text-indigo-800 mb-0.5">Admin Dashboard View</p>
              <p className="text-[11px] text-indigo-700">{feature.adminDashboardView}</p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/* ── Growth Pillar Card (collapsible) ── */
function GrowthPillarCard({ pillar }: { pillar: FrameworkPillar }) {
  const [expanded, setExpanded] = useState(false);
  const categoryColors = {
    qa: 'bg-red-100 text-red-700',
    analytics: 'bg-violet-100 text-violet-700',
    automation: 'bg-amber-100 text-amber-700',
    learning: 'bg-purple-100 text-purple-700',
  };
  const impactColors = { critical: 'bg-red-100 text-red-700', high: 'bg-amber-100 text-amber-700', medium: 'bg-violet-100 text-violet-700' };
  const effortLabels = { low: '⚡ Low', medium: '🔧 Medium', high: '🏗️ High' };
  return (
    <Card className="border-gray-200 hover:border-violet-200 transition-colors">
      <CardContent className="p-4">
        <button onClick={() => setExpanded(!expanded)} className="w-full text-left">
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h4 className="text-sm font-semibold text-gray-900">{pillar.title}</h4>
                <Badge variant="outline" className={`${categoryColors[pillar.category]} text-[10px] px-1.5 py-0 capitalize`}>{pillar.category}</Badge>
                <Badge variant="outline" className={`${impactColors[pillar.impact]} text-[10px] px-1.5 py-0`}>{pillar.impact} impact</Badge>
                <span className="text-[10px] text-gray-400">{effortLabels[pillar.effort]}</span>
              </div>
              <p className="text-xs text-gray-500 mt-1">{pillar.subtitle}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Badge variant="outline" className="text-[9px]">Phase {pillar.phase}</Badge>
              {expanded ? <ChevronUp className="h-4 w-4 text-gray-400" /> : <ChevronDown className="h-4 w-4 text-gray-400" />}
            </div>
          </div>
        </button>
        {expanded && (
          <div className="mt-4 space-y-4 border-t border-gray-100 pt-4">
            <div>
              <p className="text-xs font-semibold text-gray-700 mb-1">The Problem</p>
              <p className="text-xs text-gray-600 leading-relaxed">{pillar.problem}</p>
            </div>
            {pillar.industryLeaders.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-gray-700 mb-1.5">Industry Leaders</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {pillar.industryLeaders.map((leader, i) => (
                    <div key={i} className="bg-gray-50 rounded-lg p-2.5">
                      <div className="flex items-center gap-1.5 mb-0.5">
                        <span className="text-xs font-semibold text-gray-900">{leader.name}</span>
                        <span className="text-[9px] text-gray-400">({leader.category})</span>
                      </div>
                      <p className="text-[11px] text-gray-500 leading-relaxed">{leader.keyInsight}</p>
                      {leader.metric && <p className="text-[10px] text-violet-600 font-medium mt-1">{leader.metric}</p>}
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div>
              <p className="text-xs font-semibold text-gray-700 mb-1">Our Approach</p>
              <p className="text-xs text-gray-600 leading-relaxed">{pillar.ourApproach}</p>
            </div>
            <div>
              <p className="text-xs font-semibold text-gray-700 mb-1.5">Implementation Steps</p>
              <div className="space-y-1.5">
                {pillar.implementationSteps.map((step, i) => (
                  <div key={i} className="flex items-start gap-2">
                    <span className="text-[10px] bg-violet-100 text-violet-700 rounded-full w-4 h-4 flex items-center justify-center shrink-0 mt-0.5 font-bold">{i + 1}</span>
                    <div>
                      <p className="text-xs font-medium text-gray-800">{step.step}</p>
                      <p className="text-[11px] text-gray-500">{step.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs font-semibold text-gray-700 mb-1">KPIs</p>
              <div className="flex flex-wrap gap-1.5">
                {pillar.kpis.map((kpi, i) => (
                  <Badge key={i} variant="outline" className="text-[10px] bg-gray-50">{kpi}</Badge>
                ))}
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/* ── Audit Dimension Card (collapsible) ── */
function AuditDimensionCard({ dim, statusColors }: { dim: AuditDimension; statusColors: Record<string, string> }) {
  const [expanded, setExpanded] = useState(false);
  const impactColors = { critical: 'bg-red-100 text-red-700', high: 'bg-amber-100 text-amber-700', medium: 'bg-violet-100 text-violet-700', low: 'bg-gray-100 text-gray-600' };
  const effortLabels = { trivial: '⚡', small: '🔧', medium: '🛠️', large: '🏗️' };
  return (
    <Card className="border-gray-200 hover:border-[#23864f]/20 transition-colors">
      <CardContent className="p-4">
        <button onClick={() => setExpanded(!expanded)} className="w-full text-left">
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h4 className="text-sm font-semibold text-gray-900">{dim.dimension}</h4>
                <Badge variant="outline" className={`${statusColors[dim.status]} text-[10px] px-1.5 py-0 capitalize`}>{dim.status.replace('-', ' ')}</Badge>
              </div>
              <p className="text-[11px] text-gray-500 mt-1 line-clamp-2">{dim.findings.substring(0, 150)}...</p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <div className="text-center">
                <span className="text-lg font-bold text-[#23864f]">{dim.ourScore}</span>
                <span className="text-xs text-gray-400">/10</span>
                <p className="text-[9px] text-gray-400">Ours</p>
              </div>
              <div className="text-center">
                <span className="text-lg font-bold text-gray-400">{dim.industryAvg}</span>
                <span className="text-xs text-gray-400">/10</span>
                <p className="text-[9px] text-gray-400">Avg</p>
              </div>
              <div className="text-center">
                <span className="text-lg font-bold text-amber-500">{dim.topTierBenchmark}</span>
                <span className="text-xs text-gray-400">/10</span>
                <p className="text-[9px] text-gray-400">Best</p>
              </div>
              {expanded ? <ChevronUp className="h-4 w-4 text-gray-400" /> : <ChevronDown className="h-4 w-4 text-gray-400" />}
            </div>
          </div>
        </button>
        {expanded && (
          <div className="mt-4 space-y-4 border-t border-gray-100 pt-4">
            <p className="text-xs text-gray-600 leading-relaxed">{dim.findings}</p>
            {dim.specificGaps.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-gray-700 mb-1.5">Specific Gaps:</p>
                <div className="space-y-1">
                  {dim.specificGaps.map((gap, i) => (
                    <div key={i} className="flex items-start gap-2 text-[11px] text-gray-500">
                      <AlertTriangle className="h-3 w-3 mt-0.5 shrink-0 text-amber-400" />
                      {gap}
                    </div>
                  ))}
                </div>
              </div>
            )}
            {dim.improvements.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-gray-700 mb-1.5">Buildable Improvements:</p>
                <div className="space-y-2">
                  {dim.improvements.map((imp, i) => (
                    <div key={i} className="bg-gray-50 rounded-lg p-3">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <span className="text-xs font-semibold text-gray-900">{imp.title}</span>
                        <Badge variant="outline" className={`${impactColors[imp.impact]} text-[9px] px-1 py-0`}>{imp.impact}</Badge>
                        <span className="text-[9px] text-gray-400">{effortLabels[imp.effort]} {imp.effort} effort</span>
                        {imp.npmPackages && imp.npmPackages.map(pkg => (
                          <span key={pkg} className="text-[9px] bg-violet-100 text-violet-600 px-1.5 py-0 rounded font-mono">{pkg}</span>
                        ))}
                      </div>
                      <p className="text-[11px] text-gray-500 leading-relaxed">{imp.description}</p>
                      <p className="text-[10px] text-[#23864f]/60 mt-1">🛠️ {imp.implementation}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/* ── Competitor Card ── */
function CompetitorCard({ comp }: { comp: CompetitorProfile }) {
  const [expanded, setExpanded] = useState(false);
  const catColors = { 'practice-growth': 'bg-violet-100 text-violet-700', 'solo-entrepreneur': 'bg-purple-100 text-purple-700', 'free-certification': 'bg-emerald-100 text-emerald-700' };
  const relColors = { direct: 'bg-red-100 text-red-700', indirect: 'bg-amber-100 text-amber-700', aspirational: 'bg-violet-100 text-violet-700' };
  return (
    <Card className="border-gray-200">
      <CardContent className="p-3.5">
        <button onClick={() => setExpanded(!expanded)} className="w-full text-left">
          <div className="flex items-start justify-between">
            <div>
              <h4 className="text-sm font-semibold text-gray-900">{comp.name}</h4>
              <p className="text-[10px] text-gray-400">{comp.url} • {comp.pricing}</p>
              <div className="flex gap-1.5 mt-1.5">
                <Badge variant="outline" className={`${catColors[comp.category]} text-[9px] px-1 py-0 capitalize`}>{comp.category.replace('-', ' ')}</Badge>
                <Badge variant="outline" className={`${relColors[comp.relevance]} text-[9px] px-1 py-0 capitalize`}>{comp.relevance}</Badge>
              </div>
            </div>
            {expanded ? <ChevronUp className="h-4 w-4 text-gray-400 shrink-0" /> : <ChevronDown className="h-4 w-4 text-gray-400 shrink-0" />}
          </div>
        </button>
        {expanded && (
          <div className="mt-3 space-y-3 border-t border-gray-100 pt-3">
            <div>
              <p className="text-[10px] font-semibold text-emerald-600 mb-1">Strengths:</p>
              {comp.strengths.map((s, i) => (
                <div key={i} className="flex items-start gap-1.5 text-[11px] text-gray-600 mb-0.5">
                  <CheckCircle2 className="h-3 w-3 mt-0.5 shrink-0 text-emerald-400" />{s}
                </div>
              ))}
            </div>
            <div>
              <p className="text-[10px] font-semibold text-red-600 mb-1">Weaknesses:</p>
              {comp.weaknesses.map((w, i) => (
                <div key={i} className="flex items-start gap-1.5 text-[11px] text-gray-600 mb-0.5">
                  <AlertTriangle className="h-3 w-3 mt-0.5 shrink-0 text-red-400" />{w}
                </div>
              ))}
            </div>
            <div className="flex items-center gap-2 text-[10px] text-gray-400">
              <span>Completion: {comp.completionRate}</span>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/* ── Certificate Program Card (collapsible) ── */
function CertProgramCard({ program }: { program: CertificateProgram }) {
  const [expanded, setExpanded] = useState(false);
  const tierColors = {
    foundation: { bg: 'bg-emerald-50', border: 'border-emerald-200', text: 'text-emerald-700', badge: 'bg-emerald-100 text-emerald-700 border-emerald-200', icon: 'text-emerald-600' },
    specialist: { bg: 'bg-violet-50', border: 'border-violet-200', text: 'text-violet-700', badge: 'bg-violet-100 text-violet-700 border-violet-200', icon: 'text-violet-600' },
    mastery: { bg: 'bg-amber-50', border: 'border-amber-200', text: 'text-amber-700', badge: 'bg-amber-100 text-amber-700 border-amber-200', icon: 'text-amber-600' },
  };
  const statusLabels: Record<string, { label: string; color: string }> = {
    proposed: { label: 'Proposed', color: 'bg-gray-100 text-gray-600 border-gray-200' },
    ready_to_build: { label: 'Ready to Build', color: 'bg-violet-100 text-violet-700 border-violet-200' },
    in_progress: { label: 'In Progress', color: 'bg-amber-100 text-amber-700 border-amber-200' },
    complete: { label: 'Complete', color: 'bg-emerald-100 text-emerald-700 border-emerald-200' },
  };
  const tier = tierColors[program.badgeTier];
  const status = statusLabels[program.status] || statusLabels.proposed;

  return (
    <Card className={`border ${tier.border} hover:shadow-md transition-all duration-200`}>
      <CardContent className="p-0">
        <button onClick={() => setExpanded(!expanded)} className="w-full text-left p-5 focus:outline-none">
          <div className="flex items-start gap-4">
            <div className={`rounded-xl ${tier.bg} p-3 shrink-0`}>
              <Award className={`h-5 w-5 ${tier.icon}`} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <h4 className="font-semibold text-gray-900 text-base">{program.name}</h4>
                <Badge variant="outline" className={`${tier.badge} text-[10px] px-1.5 py-0 capitalize`}>
                  {program.badgeTier}
                </Badge>
                <Badge variant="outline" className={`${status.color} text-[10px] px-1.5 py-0`}>
                  {status.label}
                </Badge>
              </div>
              <p className="text-sm text-gray-500">{program.subtitle}</p>
              <div className="flex items-center gap-3 mt-2 text-xs text-gray-400">
                <span className="flex items-center gap-1"><Users className="h-3 w-3" />{program.targetPersona}</span>
                <span className="text-gray-300">·</span>
                <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{program.totalMinutes} min</span>
                <span className="text-gray-300">·</span>
                <span>{program.courses.length} courses</span>
              </div>
            </div>
            <div className="shrink-0 mt-1">
              {expanded ? <ChevronUp className="h-5 w-5 text-gray-400" /> : <ChevronDown className="h-5 w-5 text-gray-400" />}
            </div>
          </div>
        </button>

        {expanded && (
          <div className="px-5 pb-5 border-t border-gray-100 pt-4 space-y-5">
            <div>
              <h5 className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2 flex items-center gap-1.5">
                <BookOpen className="h-3.5 w-3.5" /> Description
              </h5>
              <p className="text-sm text-gray-700 leading-relaxed">{program.description}</p>
            </div>
            <div>
              <h5 className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2 flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5" /> Value Proposition
              </h5>
              <p className="text-sm text-gray-700 leading-relaxed bg-emerald-50/50 rounded-lg p-3.5 border border-emerald-100">
                {program.valueProposition}
              </p>
            </div>
            <div className={`${tier.bg} rounded-lg p-4 border ${tier.border}`}>
              <div className="flex items-center gap-2 mb-1">
                <Trophy className={`h-4 w-4 ${tier.icon}`} />
                <span className="text-xs font-semibold text-gray-700">Certificate Earned</span>
              </div>
              <p className={`text-sm font-bold ${tier.text}`}>{program.certificateTitle}</p>
            </div>
            <div>
              <h5 className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2 flex items-center gap-1.5">
                <Layers className="h-3.5 w-3.5" /> Courses Included
              </h5>
              <div className="flex flex-wrap gap-1.5">
                {program.courses.map((slug, idx) => (
                  <Badge key={idx} variant="outline" className="bg-gray-50 text-gray-600 border-gray-200 text-[10px] px-2 py-0.5 font-mono">
                    {slug}
                  </Badge>
                ))}
              </div>
            </div>
            <div>
              <h5 className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2 flex items-center gap-1.5">
                <Share2 className="h-3.5 w-3.5" /> Social Share Statement
              </h5>
              <p className="text-sm text-gray-600 italic bg-gray-50 rounded-lg p-3.5 border border-gray-100">
                &ldquo;{program.shareableStatement}&rdquo;
              </p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/* ── Certificate Strategy Card (collapsible) ── */
function CertStrategyCard({ strategy }: { strategy: CertProgramStrategy }) {
  const [expanded, setExpanded] = useState(false);
  const impactCfg: Record<string, { label: string; color: string; dot: string }> = {
    critical: { label: 'Critical Impact', color: 'bg-red-50 text-red-700 border-red-200', dot: 'bg-red-500' },
    high: { label: 'High Impact', color: 'bg-amber-50 text-amber-700 border-amber-200', dot: 'bg-amber-500' },
    medium: { label: 'Medium Impact', color: 'bg-violet-50 text-violet-700 border-violet-200', dot: 'bg-violet-500' },
  };
  const effortCfg: Record<string, { label: string; color: string }> = {
    low: { label: '⚡ Low Effort', color: 'text-emerald-600' },
    medium: { label: '🔧 Medium Effort', color: 'text-amber-600' },
    high: { label: '🏗️ High Effort', color: 'text-red-600' },
  };
  const statusCfg: Record<string, { label: string; color: string }> = {
    not_started: { label: 'Not Started', color: 'bg-gray-100 text-gray-600 border-gray-200' },
    in_progress: { label: 'In Progress', color: 'bg-amber-100 text-amber-700 border-amber-200' },
    complete: { label: 'Complete', color: 'bg-emerald-100 text-emerald-700 border-emerald-200' },
  };
  const catCfg = CERT_CATEGORY_CONFIG[strategy.category] || { label: strategy.category, color: 'bg-gray-100 text-gray-700 border-gray-200' };
  const impact = impactCfg[strategy.impact] || impactCfg.medium;
  const effort = effortCfg[strategy.effort] || effortCfg.medium;
  const status = statusCfg[strategy.status] || statusCfg.not_started;

  return (
    <Card className="border border-gray-200 hover:border-[#23864f]/30 transition-all duration-200 hover:shadow-md">
      <CardContent className="p-0">
        <button onClick={() => setExpanded(!expanded)} className="w-full text-left p-5 focus:outline-none">
          <div className="flex items-start gap-4">
            <div className="rounded-xl bg-indigo-50 p-3 shrink-0">
              <Award className="h-5 w-5 text-indigo-700" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <h4 className="font-semibold text-gray-900 text-base">{strategy.title}</h4>
                <Badge variant="outline" className={`${impact.color} text-[10px] px-1.5 py-0`}>
                  <div className={`w-1.5 h-1.5 rounded-full ${impact.dot} mr-1`} />
                  {impact.label}
                </Badge>
                <Badge variant="outline" className={`${catCfg.color} text-[10px] px-1.5 py-0`}>
                  {catCfg.label}
                </Badge>
              </div>
              <p className="text-sm text-gray-500">{strategy.subtitle}</p>
              <div className="flex items-center gap-3 mt-2 text-xs">
                <span className="text-gray-400">Phase {strategy.phase}</span>
                <span className="text-gray-300">·</span>
                <span className={effort.color}>{effort.label}</span>
                <span className="text-gray-300">·</span>
                <Badge variant="outline" className={`${status.color} text-[10px] px-1.5 py-0`}>
                  {status.label}
                </Badge>
              </div>
            </div>
            <div className="shrink-0 mt-1">
              {expanded ? <ChevronUp className="h-5 w-5 text-gray-400" /> : <ChevronDown className="h-5 w-5 text-gray-400" />}
            </div>
          </div>
        </button>

        {expanded && (
          <div className="px-5 pb-5 border-t border-gray-100 pt-4 space-y-5">
            <div>
              <h5 className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2 flex items-center gap-1.5">
                <AlertTriangle className="h-3.5 w-3.5" /> The Problem
              </h5>
              <p className="text-sm text-gray-700 leading-relaxed">{strategy.problem}</p>
            </div>
            <div>
              <h5 className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-3 flex items-center gap-1.5">
                <BookMarked className="h-3.5 w-3.5" /> Real-World Precedents
              </h5>
              <div className="space-y-3">
                {strategy.caseStudies.map((cs, idx) => (
                  <div key={idx} className="bg-gray-50 rounded-lg p-3.5 border border-gray-100">
                    <div className="flex items-center gap-2 mb-1.5">
                      <span className="font-semibold text-sm text-[#23864f]">{cs.company}</span>
                      {cs.metric && (
                        <Badge variant="outline" className="bg-[#23864f]/5 text-[#23864f] border-[#23864f]/20 text-[10px] px-1.5 py-0">
                          {cs.metric}
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm text-gray-600 leading-relaxed">{cs.insight}</p>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <h5 className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2 flex items-center gap-1.5">
                <ArrowRight className="h-3.5 w-3.5" /> How We Apply This
              </h5>
              <p className="text-sm text-gray-700 leading-relaxed bg-indigo-50/50 rounded-lg p-3.5 border border-indigo-100">
                {strategy.applicationToApp}
              </p>
            </div>
            <div>
              <h5 className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2 flex items-center gap-1.5">
                <Layers className="h-3.5 w-3.5" /> Implementation Steps
              </h5>
              <div className="space-y-2">
                {strategy.implementationSteps.map((step, idx) => (
                  <div key={idx} className="flex items-start gap-2">
                    <span className="text-[10px] bg-indigo-100 text-indigo-700 rounded-full w-5 h-5 flex items-center justify-center shrink-0 mt-0.5 font-bold">{idx + 1}</span>
                    <div>
                      <p className="text-xs font-medium text-gray-800">{step.step}</p>
                      <p className="text-[11px] text-gray-500">{step.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}