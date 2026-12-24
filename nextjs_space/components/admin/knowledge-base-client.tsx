'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  BookOpen, Code, FileText, Sparkles, Palette, Server,
  ChevronDown, ChevronUp, Printer, AlertTriangle, CheckCircle2,
  Database, Zap, Clock, Users, BarChart3, Globe, Shield, Mail,
  Share2, MessageSquare, TrendingUp, Brain, Activity, Target, Eye,
  Award, Download, Trophy, Gift, Map, Bot, Calendar, Settings2, Star, Heart, Compass, Rocket, UserCheck,
  FileSignature, MailOpen
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface DocSection {
  id: string;
  title: string;
  icon: any;
  badge?: string;
  content: React.ReactNode;
}

function DocSectionCard({ section }: { section: DocSection }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <Card className="overflow-hidden">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between p-4 hover:bg-muted/30 transition-colors text-left"
      >
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
            <section.icon className="w-4 h-4 text-primary" />
          </div>
          <div>
            <span className="font-medium text-sm">{section.title}</span>
            {section.badge && <Badge variant="outline" className="ml-2 text-[10px]">{section.badge}</Badge>}
          </div>
        </div>
        {expanded ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
      </button>
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.15 }}
          >
            <CardContent className="pt-0 pb-4 px-4 border-t">
              <div className="pt-4">{section.content}</div>
            </CardContent>
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  );
}

function CodeBlock({ children }: { children: string }) {
  return (
    <pre className="bg-gray-950 text-gray-200 p-3 rounded-lg text-xs overflow-x-auto my-2 font-mono leading-relaxed">
      <code>{children}</code>
    </pre>
  );
}

export function KnowledgeBaseClient() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">Knowledge Base</h1>
        <p className="text-muted-foreground mt-1">Technical documentation, architecture guides, and troubleshooting for all platform features</p>
      </div>

      <Tabs defaultValue="card-creator">
        <TabsList className="w-full md:w-auto flex-wrap h-auto gap-1 p-1">
          <TabsTrigger value="card-creator" className="text-xs"><Mail className="w-3.5 h-3.5 mr-1" /> Card Creator</TabsTrigger>
          <TabsTrigger value="platform" className="text-xs"><Server className="w-3.5 h-3.5 mr-1" /> Platform</TabsTrigger>
          <TabsTrigger value="ai-systems" className="text-xs"><Sparkles className="w-3.5 h-3.5 mr-1" /> AI Systems</TabsTrigger>
          <TabsTrigger value="engagement" className="text-xs"><Users className="w-3.5 h-3.5 mr-1" /> Engagement</TabsTrigger>
          <TabsTrigger value="proactive" className="text-xs"><Zap className="w-3.5 h-3.5 mr-1" /> Proactive Features</TabsTrigger>
          <TabsTrigger value="growth-intel" className="text-xs"><TrendingUp className="w-3.5 h-3.5 mr-1" /> Growth Intelligence</TabsTrigger>
          <TabsTrigger value="personalization" className="text-xs"><Target className="w-3.5 h-3.5 mr-1" /> Personalization</TabsTrigger>
          <TabsTrigger value="wave-bc" className="text-xs"><Award className="w-3.5 h-3.5 mr-1" /> Wave B/C Features</TabsTrigger>
          <TabsTrigger value="automations" className="text-xs"><Bot className="w-3.5 h-3.5 mr-1" /> Automations</TabsTrigger>
          <TabsTrigger value="referral-builder" className="text-xs"><Compass className="w-3.5 h-3.5 mr-1" /> Referral Builder</TabsTrigger>
          <TabsTrigger value="wave1-upgrades" className="text-xs"><Zap className="w-3.5 h-3.5 mr-1" /> Wave 1 Upgrades</TabsTrigger>
          <TabsTrigger value="wave2-features" className="text-xs"><Rocket className="w-3.5 h-3.5 mr-1" /> Wave 2 Features</TabsTrigger>
          <TabsTrigger value="wave3-features" className="text-xs"><FileSignature className="w-3.5 h-3.5 mr-1" /> Wave 3 Features</TabsTrigger>
          <TabsTrigger value="ux-enhancements" className="text-xs"><Eye className="w-3.5 h-3.5 mr-1" /> UX Enhancements</TabsTrigger>
        </TabsList>

        {/* ============ CARD CREATOR TAB ============ */}
        <TabsContent value="card-creator" className="mt-4 space-y-3">
          <DocSectionCard section={{
            id: 'cc-architecture',
            title: 'Architecture Overview',
            icon: Code,
            badge: 'Technical',
            content: (
              <div className="space-y-3 text-sm">
                <p>The Card Creator consists of three layers: a React wizard component, a generation API route, and the HTML2PDF rendering service.</p>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">Component Architecture</p>
                  <div className="text-xs text-muted-foreground space-y-1 font-mono">
                    <p>components/card-creator.tsx → 3-step wizard UI</p>
                    <p>components/card-creator-help.tsx → User-facing help guide</p>
                    <p>app/api/cards/generate/route.ts → API (POST=PDF, PUT=preview)</p>
                    <p>External: HTML2PDF API (apps.abacus.ai)</p>
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">Request Flow</p>
                  <div className="text-xs text-muted-foreground space-y-1">
                    <p>1. User fills wizard → POST /api/cards/generate</p>
                    <p>2. API generates AI message via LLM chat/completions</p>
                    <p>3. API builds HTML card template (5×7", Crimson Text + Inter fonts)</p>
                    <p>4. HTML submitted to createConvertHtmlToPdfRequest</p>
                    <p>5. API polls getConvertHtmlToPdfStatus every 1.5s (max 20 attempts)</p>
                    <p>6. Base64 PDF returned to client → blob download</p>
                  </div>
                </div>
              </div>
            ),
          }} />

          <DocSectionCard section={{
            id: 'cc-card-types',
            title: 'Card Types & Styles',
            icon: Palette,
            content: (
              <div className="space-y-3 text-sm">
                <p className="font-medium text-xs text-muted-foreground uppercase tracking-wider">5 Card Types</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {[
                    { type: 'referral_thank_you', title: 'Referral Thank You', cover: 'With Gratitude', trigger: 'After receiving a referral' },
                    { type: 'introduction', title: 'Introduction', cover: 'A Warm Introduction', trigger: 'After first meeting/drop-by' },
                    { type: 'holiday_greeting', title: 'Seasonal Greeting', cover: 'Warm Wishes', trigger: 'Quarterly/holiday touchpoint' },
                    { type: 'congratulations', title: 'Congratulations', cover: 'Congratulations!', trigger: 'Partner milestone/achievement' },
                    { type: 'thinking_of_you', title: 'Thinking of You', cover: 'Thinking of You', trigger: 'Re-engagement after 30+ days' },
                  ].map(ct => (
                    <div key={ct.type} className="p-2.5 rounded-lg border text-xs">
                      <p className="font-medium">{ct.title}</p>
                      <p className="text-muted-foreground">Cover: "{ct.cover}"</p>
                      <p className="text-muted-foreground">Trigger: {ct.trigger}</p>
                      <code className="text-[10px] text-primary">{ct.type}</code>
                    </div>
                  ))}
                </div>
                <p className="font-medium text-xs text-muted-foreground uppercase tracking-wider mt-4">4 Color Styles</p>
                <div className="flex gap-3">
                  {[
                    { value: 'warm-blue', label: 'Classic Blue', color: '#6f5fb5' },
                    { value: 'soft-sage', label: 'Sage Green', color: '#2d6a4f' },
                    { value: 'warm-cream', label: 'Warm Gold', color: '#8b6914' },
                    { value: 'modern-slate', label: 'Modern Slate', color: '#334155' },
                  ].map(s => (
                    <div key={s.value} className="flex items-center gap-1.5">
                      <div className="w-4 h-4 rounded-full border" style={{ backgroundColor: s.color }} />
                      <span className="text-xs">{s.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            ),
          }} />

          <DocSectionCard section={{
            id: 'cc-ai-prompts',
            title: 'AI Prompt Engineering',
            icon: Sparkles,
            badge: 'LLM',
            content: (
              <div className="space-y-3 text-sm">
                <p>The AI message generation uses a carefully crafted system prompt designed for healthcare referral contexts.</p>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">Prompt Structure</p>
                  <div className="text-xs text-muted-foreground space-y-1">
                    <p>• <strong>Role:</strong> Professional healthcare networking specialist</p>
                    <p>• <strong>Context:</strong> PMHNP sending card to referral partner</p>
                    <p>• <strong>Inputs:</strong> Card type, recipient name, specialty, pipeline stage</p>
                    <p>• <strong>Constraints:</strong> 3-5 sentences, warm but professional, no PHI, HIPAA-aware</p>
                    <p>• <strong>Output:</strong> Plain text message ready for card interior</p>
                  </div>
                </div>
                <div className="p-3 rounded-lg border border-amber-200 bg-amber-50">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5" />
                    <div className="text-xs">
                      <p className="font-medium text-amber-800">HIPAA Guardrail</p>
                      <p className="text-amber-700">The prompt explicitly instructs the AI to never reference specific patients, diagnoses, or treatment details. Thank-you cards reference "your patient" generically, never by name.</p>
                    </div>
                  </div>
                </div>
              </div>
            ),
          }} />

          <DocSectionCard section={{
            id: 'cc-html-template',
            title: 'HTML Card Template',
            icon: FileText,
            badge: 'Rendering',
            content: (
              <div className="space-y-3 text-sm">
                <p>Cards render as a single-page HTML document that gets converted to PDF. The layout creates a foldable 5×7" card.</p>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">Card Dimensions</p>
                  <div className="text-xs text-muted-foreground space-y-1">
                    <p>• <strong>Page size:</strong> 5×7 inches (360×504 CSS px at 72dpi)</p>
                    <p>• <strong>Top half:</strong> Card front cover (decorative title + SVG corner flourishes)</p>
                    <p>• <strong>Fold line:</strong> Horizontal midpoint (dashed line, hidden in print)</p>
                    <p>• <strong>Bottom half:</strong> Inside message (recipient greeting + body text)</p>
                    <p>• <strong>Fonts:</strong> Crimson Text (headings, serif), Inter (body, sans-serif)</p>
                    <p>• <strong>Loaded from:</strong> Google Fonts CDN (embedded in HTML &lt;link&gt; tags)</p>
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">Adding a New Card Style</p>
                  <div className="text-xs text-muted-foreground space-y-1">
                    <p>1. Add a new entry to STYLE_COLORS in <code>app/api/cards/generate/route.ts</code></p>
                    <p>2. Add matching entry to STYLES array in <code>components/card-creator.tsx</code></p>
                    <p>3. Provide: primary, secondary, accent (hex), and textColor</p>
                  </div>
                </div>
              </div>
            ),
          }} />

          <DocSectionCard section={{
            id: 'cc-pdf-pipeline',
            title: 'PDF Generation Pipeline',
            icon: Printer,
            badge: 'HTML2PDF',
            content: (
              <div className="space-y-3 text-sm">
                <p>PDF generation uses the Abacus HTML2PDF API which runs a headless browser to render the HTML card.</p>
                <CodeBlock>{`// 1. Create the PDF request
POST https://apps.abacus.ai/api/createConvertHtmlToPdfRequest
Body: { apiKey, htmlContent, width: 360, height: 504 }
Returns: { requestId }

// 2. Poll for completion (every 1.5s, max 20 attempts)
POST https://apps.abacus.ai/api/getConvertHtmlToPdfStatus
Body: { apiKey, requestId }
Returns: { status: 'PENDING'|'COMPLETE', base64Pdf }

// 3. Return base64 PDF to client for blob download`}</CodeBlock>
                <div className="p-3 rounded-lg border border-amber-200 bg-amber-50">
                  <div className="flex items-start gap-2">
                    <Clock className="w-4 h-4 text-amber-600 mt-0.5" />
                    <div className="text-xs">
                      <p className="font-medium text-amber-800">Timeout Handling</p>
                      <p className="text-amber-700">The API polls up to 20 times at 1.5s intervals (30s total). If the PDF isn&apos;t ready, it returns an error. The most common cause of slow rendering is Google Fonts loading — the template preloads fonts via &lt;link rel=&quot;preconnect&quot;&gt; to mitigate this.</p>
                    </div>
                  </div>
                </div>
              </div>
            ),
          }} />

          <DocSectionCard section={{
            id: 'cc-milestones',
            title: 'Milestone Tracking',
            icon: CheckCircle2,
            content: (
              <div className="space-y-3 text-sm">
                <p>The Card Creator tracks a <code className="text-primary text-xs">first_card_created</code> milestone via the UserMilestone model. This triggers on the first successful PDF generation.</p>
                <CodeBlock>{`// Upsert pattern (won't duplicate)
prisma.userMilestone.upsert({
  where: { userId_milestone: { userId, milestone: 'first_card_created' } },
  update: {},
  create: { userId, milestone: 'first_card_created', metadata: { label: '...' } }
})`}</CodeBlock>
                <p className="text-xs text-muted-foreground">This milestone can be referenced in the engagement engine, behavioral triggers, and admin analytics for tracking card adoption rates.</p>
              </div>
            ),
          }} />

          <DocSectionCard section={{
            id: 'cc-troubleshooting',
            title: 'Troubleshooting Guide',
            icon: AlertTriangle,
            badge: 'Support',
            content: (
              <div className="space-y-3 text-sm">
                <div className="space-y-2">
                  {[
                    { issue: 'PDF download fails silently', cause: 'Base64 decode error or empty response from HTML2PDF', fix: 'Check server logs for the requestId and poll response. Verify ABACUSAI_API_KEY is valid.' },
                    { issue: 'AI message is generic', cause: 'Missing specialty or pipeline stage data', fix: 'Ensure the contact has specialty populated in the pipeline. The prompt uses this for personalization.' },
                    { issue: 'Card fonts look wrong in PDF', cause: 'Google Fonts CDN not loading during render', fix: 'The HTML includes preconnect hints. If persistent, switch to base64-embedded fonts in the template.' },
                    { issue: 'PDF takes >30 seconds', cause: 'HTML2PDF service queue congestion', fix: 'This is transient. The max polling is 30s (20 × 1.5s). User sees a loading indicator. Retry if needed.' },
                    { issue: 'Card dimensions are off', cause: 'Browser/printer using "Fit to Page" scaling', fix: 'PDF is exactly 5×7". User must print at "Actual Size" or "100%" scale. The help guide mentions this.' },
                  ].map(item => (
                    <div key={item.issue} className="p-2.5 rounded-lg border text-xs">
                      <p className="font-medium text-red-700">{item.issue}</p>
                      <p className="text-muted-foreground mt-0.5"><strong>Cause:</strong> {item.cause}</p>
                      <p className="text-muted-foreground"><strong>Fix:</strong> {item.fix}</p>
                    </div>
                  ))}
                </div>
              </div>
            ),
          }} />

          <DocSectionCard section={{
            id: 'cc-metrics',
            title: 'Metrics & Analytics',
            icon: BarChart3,
            content: (
              <div className="space-y-3 text-sm">
                <p>Key metrics to track for Card Creator adoption and effectiveness:</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {[
                    { metric: 'Cards Generated', query: 'Count UserMilestone where milestone = first_card_created', target: '40%+ of referral-active users' },
                    { metric: 'Type Distribution', query: 'Aggregate API logs by cardType parameter', target: 'Thank-you > 50% of total (highest ROI)' },
                    { metric: 'AI vs Manual Messages', query: 'Track PUT (preview) calls vs direct POST', target: '70%+ using AI assist' },
                    { metric: 'Repeat Usage', query: 'Count unique users with 3+ PDF downloads', target: '25%+ are repeat creators' },
                  ].map(m => (
                    <div key={m.metric} className="p-2.5 rounded-lg border text-xs">
                      <p className="font-medium">{m.metric}</p>
                      <p className="text-muted-foreground">{m.query}</p>
                      <p className="text-emerald-700 text-[10px] mt-1">Target: {m.target}</p>
                    </div>
                  ))}
                </div>
              </div>
            ),
          }} />
        </TabsContent>

        {/* ============ PLATFORM TAB ============ */}
        <TabsContent value="platform" className="mt-4 space-y-3">
          <DocSectionCard section={{
            id: 'platform-arch',
            title: 'Platform Architecture',
            icon: Server,
            content: (
              <div className="space-y-3 text-sm">
                <p>NP Sprout is a full-stack application with progressive feature unlocking tied to educational completion.</p>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">Tech Stack</p>
                  <div className="text-xs text-muted-foreground space-y-1">
                    <p>• <strong>Framework:</strong> App Router with server components + client components</p>
                    <p>• <strong>Database:</strong> PostgreSQL via Prisma ORM</p>
                    <p>• <strong>Auth:</strong> NextAuth with email/password credentials</p>
                    <p>• <strong>AI:</strong> Abacus LLM API (chat/completions) for content generation</p>
                    <p>• <strong>PDF:</strong> HTML2PDF API for certificate and card generation</p>
                    <p>• <strong>Email:</strong> Notification email API for automated sequences</p>
                    <p>• <strong>Styling:</strong> Tailwind CSS + shadcn/ui + Framer Motion</p>
                  </div>
                </div>
              </div>
            ),
          }} />

          <DocSectionCard section={{
            id: 'platform-db',
            title: 'Database Models',
            icon: Database,
            content: (
              <div className="space-y-3 text-sm">
                <p>Key models organized by feature area:</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {[
                    { area: 'Users', models: 'User, PracticeProfile, NotificationPreference' },
                    { area: 'Referrals', models: 'ReferralContact, ContactActivity, OutreachSequence' },
                    { area: 'Content', models: 'Template, GeneratedContent, WebsiteSettings' },
                    { area: 'Academy', models: 'Course, Lesson, QuizQuestion, UserCourseProgress, UserLessonProgress, Certificate' },
                    { area: 'Engagement', models: 'ActionLog, MoveTemplate, UserMilestone, DailyDiscoveryLog' },
                    { area: 'Intelligence', models: 'CompetitorProfile, MarketAlert, MarketSnapshot, CompetitorInsight' },
                    { area: 'Community', models: 'CommunityGroup, GroupPost, Lead' },
                    { area: 'Email', models: 'MailCampaign, ReengagementEmail, EngagementSnapshot' },
                    { area: 'Admin', models: 'AdminConfig, BehavioralTrigger, ScheduledJob' },
                  ].map(a => (
                    <div key={a.area} className="p-2 rounded-lg border text-xs">
                      <p className="font-medium">{a.area}</p>
                      <p className="text-muted-foreground font-mono text-[10px]">{a.models}</p>
                    </div>
                  ))}
                </div>
              </div>
            ),
          }} />

          <DocSectionCard section={{
            id: 'platform-feature-gating',
            title: 'Feature Gating System',
            icon: Shield,
            content: (
              <div className="space-y-3 text-sm">
                <p>Features are locked behind course completion. The GatedPage component checks UserCourseProgress before rendering tool UIs.</p>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">Unlock Requirements</p>
                  <div className="text-xs text-muted-foreground space-y-1">
                    <p>• <strong>Referral Builder + Card Creator:</strong> Complete "Referral Relationships" course</p>
                    <p>• <strong>Review Booster:</strong> Complete "Getting Reviews" course</p>
                    <p>• <strong>PT Optimizer:</strong> Complete "Psychology Today" course</p>
                    <p>• <strong>Community Groups:</strong> Complete "Community Groups" course</p>
                    <p>• <strong>AI Bio Generator:</strong> Complete "Building Your Brand" course</p>
                    <p>• <strong>Website Builder:</strong> Complete "Practice Website" course</p>
                    <p>• <strong>Analytics:</strong> Complete "Analytics for Clinicians" course</p>
                    <p>• <strong>Daily Moves:</strong> Complete any 2 courses</p>
                  </div>
                </div>
              </div>
            ),
          }} />
        </TabsContent>

        {/* ============ AI SYSTEMS TAB ============ */}
        <TabsContent value="ai-systems" className="mt-4 space-y-3">
          <DocSectionCard section={{
            id: 'ai-overview',
            title: 'AI Integration Points',
            icon: Sparkles,
            content: (
              <div className="space-y-3 text-sm">
                <p>The platform uses the Abacus LLM API (OpenAI-compatible) at these integration points:</p>
                <div className="space-y-2">
                  {[
                    { feature: 'Card Creator', endpoint: '/api/cards/generate', purpose: 'Personalized card messages based on recipient & card type' },
                    { feature: 'AI Bio Generator', endpoint: '/api/bio-generate', purpose: 'Multi-platform professional bios with streaming response' },
                    { feature: 'Follow-Up Coach', endpoint: '/api/ai-automate', purpose: 'Pipeline analysis with prioritized nudges and draft messages' },
                    { feature: 'Referral Discovery', endpoint: '/api/referral-contacts/discover', purpose: 'AI-suggested provider types based on ZIP & specialty' },
                    { feature: 'GBP Post Generator', endpoint: '/api/gbp-posts/generate', purpose: 'Google Business Profile posts for local SEO' },
                    { feature: 'Website Content', endpoint: '/api/ai-automate', purpose: 'One-click AI content for practice website' },
                    { feature: 'Community Post Composer', endpoint: '/api/ai-automate', purpose: 'Group introduction and value posts' },
                    { feature: 'Content Generator', endpoint: '/api/content/generate', purpose: 'General marketing content generation' },
                  ].map(ai => (
                    <div key={ai.feature} className="p-2.5 rounded-lg border text-xs">
                      <div className="flex items-center justify-between">
                        <p className="font-medium">{ai.feature}</p>
                        <code className="text-[10px] text-primary">{ai.endpoint}</code>
                      </div>
                      <p className="text-muted-foreground mt-0.5">{ai.purpose}</p>
                    </div>
                  ))}
                </div>
              </div>
            ),
          }} />

          <DocSectionCard section={{
            id: 'ai-hipaa',
            title: 'HIPAA Considerations in AI',
            icon: Shield,
            badge: 'Critical',
            content: (
              <div className="space-y-3 text-sm">
                <div className="p-3 rounded-lg border border-red-200 bg-red-50">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-red-600 mt-0.5" />
                    <div className="text-xs">
                      <p className="font-medium text-red-800">Zero PHI in AI Prompts</p>
                      <p className="text-red-700 mt-1">No patient names, diagnoses, medications, or treatment details are ever sent to the LLM. All AI features operate exclusively on provider/practice data (names, specialties, locations) which is not PHI.</p>
                    </div>
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">Safeguards in Place</p>
                  <div className="text-xs text-muted-foreground space-y-1">
                    <p>• Card messages: Prompt explicitly instructs "never reference specific patients by name"</p>
                    <p>• Follow-up coach: Only sends contact names, stages, and last activity dates</p>
                    <p>• Bio generator: Uses practice profile data only (specialties, modalities, insurance)</p>
                    <p>• Review requests: Template-based, no patient info transmitted to AI</p>
                  </div>
                </div>
              </div>
            ),
          }} />
        </TabsContent>

        {/* ============ ENGAGEMENT TAB ============ */}
        <TabsContent value="engagement" className="mt-4 space-y-3">
          <DocSectionCard section={{
            id: 'eng-email',
            title: 'Automated Email Sequences',
            icon: Mail,
            content: (
              <div className="space-y-3 text-sm">
                <p>The platform runs three automated email systems:</p>
                <div className="space-y-2">
                  <div className="p-2.5 rounded-lg border text-xs">
                    <p className="font-medium">Weekly Practice Pulse</p>
                    <p className="text-muted-foreground">Every Sunday — growth score, pipeline changes, academy progress (members only)</p>
                    <code className="text-[10px] text-primary">/api/jobs/weekly-digest</code>
                  </div>
                  <div className="p-2.5 rounded-lg border text-xs">
                    <p className="font-medium">Stale Contact Nudges</p>
                    <p className="text-muted-foreground">Mon/Thu/Sun 10am CT — Contacts with no activity in 14+ days</p>
                    <code className="text-[10px] text-primary">/api/email/stale-contacts</code>
                  </div>
                  <div className="p-2.5 rounded-lg border text-xs">
                    <p className="font-medium">Re-engagement Sequence</p>
                    <p className="text-muted-foreground">Daily check for inactive members; win-back email with a cooldown (members only)</p>
                    <code className="text-[10px] text-primary">/api/jobs/reengagement</code>
                  </div>
                </div>
              </div>
            ),
          }} />

          <DocSectionCard section={{
            id: 'eng-milestones',
            title: 'Milestone System',
            icon: CheckCircle2,
            content: (
              <div className="space-y-3 text-sm">
                <p>Milestones track user achievements and power the engagement engine:</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {[
                    'onboarding_complete', 'first_referral_added', 'referrals_5',
                    'first_review_request', 'first_bio_generated', 'first_card_created',
                    'streak_3', 'streak_7', 'streak_14', 'streak_21', 'streak_30',
                    'streak_60', 'streak_90',
                  ].map(m => (
                    <div key={m} className="p-1.5 rounded border text-[10px] font-mono text-muted-foreground">{m}</div>
                  ))}
                </div>
              </div>
            ),
          }} />

          <DocSectionCard section={{
            id: 'eng-health-score',
            title: 'User Health Score',
            icon: BarChart3,
            content: (
              <div className="space-y-3 text-sm">
                <p>Each user has a weighted health score (0-100) that drives lifecycle classification:</p>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">Score Components</p>
                  <div className="text-xs text-muted-foreground space-y-1">
                    <p>• <strong>Recency (40%):</strong> Days since last action (decays over 14 days)</p>
                    <p>• <strong>Frequency (25%):</strong> Actions in last 30 days</p>
                    <p>• <strong>Breadth (20%):</strong> Unique features used in last 30 days</p>
                    <p>• <strong>Academy (15%):</strong> Course completion progress</p>
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">Lifecycle Stages</p>
                  <div className="text-xs text-muted-foreground space-y-1">
                    <p>• <strong>New</strong> (first 3 days) → <strong>Activated</strong> (score 60+) → <strong>Engaged</strong> (score 40-59)</p>
                    <p>• → <strong>Cooling</strong> (score 20-39) → <strong>At Risk</strong> (score 1-19) → <strong>Churned</strong> (score 0)</p>
                  </div>
                </div>
              </div>
            ),
          }} />
          <DocSectionCard section={{
            id: 'eng-onboarding-strategy',
            title: 'Onboarding & Retention Strategy',
            icon: Sparkles,
            badge: 'Live',
            content: (
              <div className="space-y-3 text-sm">
                <p>Research-backed onboarding and retention strategies inspired by Canva, Noom, HubSpot, and Duolingo behavioral patterns.</p>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">1. Smart Empty States (What-Why-Next)</p>
                  <div className="text-xs text-muted-foreground space-y-1">
                    <p>• Every empty page shows <strong>What</strong> the tool does, <strong>Why</strong> it matters (social proof stat), and <strong>Next</strong> step CTA</p>
                    <p>• Covers: Card Orders, Referral CRM, Analytics, Community Groups, GBP Posts, Social Content</p>
                    <p>• Uses <code>FirstTimeExperience</code> reusable component with animated gradient icon + tri-panel layout</p>
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">2. Endowed Progress (Checklist)</p>
                  <div className="text-xs text-muted-foreground space-y-1">
                    <p>• Getting Started checklist pre-completes "Account Created" step → user starts at 1/5 (20%)</p>
                    <p>• Time estimates on each step reduce ambiguity ("~2 min", "~5 min")</p>
                    <p>• Based on Noom's endowed progress principle: partial completion drives completion</p>
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">3. Instant Win (Onboarding AI Generation)</p>
                  <div className="text-xs text-muted-foreground space-y-1">
                    <p>• Step 4 of onboarding auto-generates a real deliverable based on selected challenge</p>
                    <p>• Referrals → intro email, Visibility → GBP post, Patients → headlines, Brand → bio</p>
                    <p>• Copy/regenerate buttons; graceful fallback to static plan preview if generation fails</p>
                    <p>• Goal: user leaves onboarding with something tangible they can use immediately</p>
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">4. Academy "Try It Now" Mode</p>
                  <div className="text-xs text-muted-foreground space-y-1">
                    <p>• Every lesson's Tool Spotlight upgraded from passive link to prominent "Try It Now" CTA</p>
                    <p>• Gradient background, action-framed copy, Rocket icon + arrow</p>
                    <p>• Bridges learning ↔ doing gap (Duolingo's "practice mode" principle)</p>
                    <p>• Tracked via <code>trackEvent('lesson_try_tool')</code> for conversion analytics</p>
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">5. Zeigarnik Tomorrow Hook</p>
                  <div className="text-xs text-muted-foreground space-y-1">
                    <p>• After all daily moves completed: "Tomorrow's Challenge" preview card with streak milestone countdown</p>
                    <p>• During incomplete moves: streak progress framing ("Day X of Y — Z more days to unlock badge")</p>
                    <p>• Creates psychological pull-back by previewing unfinished future rewards</p>
                    <p>• Milestone tiers: 3-day, 7-day, 14-day, 30-day streaks</p>
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">6. Goal-Guided First Session</p>
                  <div className="text-xs text-muted-foreground space-y-1">
                    <p>• Post-onboarding guided flow routes users to a personalized first action based on their preferredGoal</p>
                    <p>• Maps: referrals → Add Contact, visibility → GBP Post, patients → PT Optimizer, brand → Bio Generator</p>
                    <p>• 3-step wizard: Welcome → Action CTA → Celebration + next suggestion</p>
                    <p>• Records <code>first_session_guide_complete</code> milestone; dismissible via localStorage</p>
                    <p>• Inspired by Canva's "What will you design?" → instant template routing (23s to first creation)</p>
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">7. First-Week Feature Spotlight Sequence</p>
                  <div className="text-xs text-muted-foreground space-y-1">
                    <p>• Progressive daily feature introduction during Days 1–7 after signup</p>
                    <p>• Day 1: Daily Moves, Day 2: Bio Generator, Day 3: Referrals, Day 4: Templates, Day 5: Community Groups, Day 6: GBP Posts, Day 7: Reviews</p>
                    <p>• Visual 7-segment progress bar (past=green, current=highlighted, future=muted)</p>
                    <p>• Each spotlight: title, insight stat, icon, CTA link; dismissible per-day via localStorage</p>
                    <p>• Auto-graduates (disappears) after Day 7; inspired by Duolingo's progressive skill unlocking</p>
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">8. Contextual First-Use Tooltips</p>
                  <div className="text-xs text-muted-foreground space-y-1">
                    <p>• <code>FeatureTour</code> component: 3-step guided walkthrough on first visit to each feature page</p>
                    <p>• Covers 6 pages: Referrals, Card Orders, Reviews, Analytics, Community Groups, Social Content</p>
                    <p>• Each step: icon + title + description with social proof stat; step indicator dots</p>
                    <p>• Final step ends with primary action CTA ("Add Your First Contact", "Generate Review Request", etc.)</p>
                    <p>• localStorage tracking — shows once per page, <code>TourReplayButton</code> (?) to replay</p>
                    <p>• Inspired by Slack's contextual messages and Appcues' 3x completion finding for interactive walkthroughs</p>
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">9. Interactive Quick-Win Challenges</p>
                  <div className="text-xs text-muted-foreground space-y-1">
                    <p>• <code>QuickWinPanel</code>: 3 micro-tasks designed for under-60-second completion</p>
                    <p>• Win 1: Generate Bio Headline (30s) → /bio-generator</p>
                    <p>• Win 2: Discover Nearby Partners (45s) → /referrals</p>
                    <p>• Win 3: Complete a Daily Move (60s) → dashboard scroll</p>
                    <p>• Progress bar + per-task completion tracking via milestones + localStorage</p>
                    <p>• Completing all 3 → +50 bonus points, <code>quick_wins_complete</code> milestone, celebration</p>
                    <p>• Shows during first 7 days only; Zeigarnik effect drives return to complete remaining wins</p>
                  </div>
                </div>
              </div>
            ),
          }} />
        </TabsContent>

        {/* ============ PROACTIVE FEATURES TAB ============ */}
        <TabsContent value="proactive" className="mt-4 space-y-3">
          <DocSectionCard section={{
            id: 'pf-schema-seo',
            title: 'Schema.org SEO (Phase 3)',
            icon: Globe,
            badge: 'Live',
            content: (
              <div className="space-y-3 text-sm">
                <p>Practice websites automatically generate Schema.org structured data for AI search visibility and rich results.</p>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">Schema Types Generated</p>
                  <div className="text-xs text-muted-foreground space-y-1">
                    <p>• <strong>MedicalBusiness + MentalHealthCare:</strong> Practice name, address, phone, hours, insurance accepted</p>
                    <p>• <strong>FAQPage:</strong> Auto-generated from website section content (services, about, etc.)</p>
                    <p>• <strong>LocalBusiness:</strong> Geo-coordinates, service area, payment methods</p>
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">Technical Notes</p>
                  <div className="text-xs text-muted-foreground space-y-1">
                    <p>• Schema injected as JSON-LD in &lt;head&gt; via public-site-view.tsx</p>
                    <p>• Auto-populates from practice profile + website settings</p>
                    <p>• Critical for Google AI Overviews and Answer Engine Optimization (AEO)</p>
                  </div>
                </div>
              </div>
            ),
          }} />
          <DocSectionCard section={{
            id: 'pf-contact-form',
            title: 'Website Contact Form (Phase 3)',
            icon: Mail,
            badge: 'Live',
            content: (
              <div className="space-y-3 text-sm">
                <p>HIPAA-compliant contact form on practice websites with spam protection and email notifications.</p>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">Security Features</p>
                  <div className="text-xs text-muted-foreground space-y-1">
                    <p>• <strong>Rate limiting:</strong> Max 3 submissions per IP per hour</p>
                    <p>• <strong>Honeypot field:</strong> Hidden field catches automated bots</p>
                    <p>• <strong>Consent checkbox:</strong> Required, timestamp logged for compliance</p>
                    <p>• <strong>Email notification:</strong> Provider receives submission via email (NOTIF_ID: 29d8cdb8)</p>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">API: POST /api/website-contact — stored in WebsiteContactSubmission model</p>
              </div>
            ),
          }} />
          <DocSectionCard section={{
            id: 'pf-nps-survey',
            title: 'NPS Patient Feedback (Phase 3)',
            icon: BarChart3,
            badge: 'Live — FTC Compliant',
            content: (
              <div className="space-y-3 text-sm">
                <p>NPS micro-survey embedded on practice websites. <strong>Fully FTC and Google compliant</strong> — no review gating.</p>
                <div className="p-3 rounded-lg bg-green-50 border border-green-200">
                  <p className="font-medium text-xs mb-2 text-green-800">⚖️ Compliance Design</p>
                  <div className="text-xs text-green-700 space-y-1">
                    <p>• <strong>ALL respondents</strong> (any score 1-5) see the Google review link</p>
                    <p>• Low scores get ADDITIONAL private feedback form — not INSTEAD OF public review</p>
                    <p>• No selective routing based on satisfaction score</p>
                    <p>• Provider chooses who to send survey link to (not auto-shown to all visitors)</p>
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">Survey Flow</p>
                  <div className="text-xs text-muted-foreground space-y-1">
                    <p>1. Provider generates shareable link in Review Booster</p>
                    <p>2. Patient clicks link → sees 5-star rating + optional comment</p>
                    <p>3. After submit → thank you + Google review link (always)</p>
                    <p>4. Score &lt;4 triggers negative feedback alert email (NOTIF_ID: 7320734f)</p>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">API: POST /api/nps-feedback — stored in NpsFeedback model</p>
              </div>
            ),
          }} />
          <DocSectionCard section={{
            id: 'pf-review-response',
            title: 'AI Review Response Drafter (Phase 3)',
            icon: Sparkles,
            badge: 'Live',
            content: (
              <div className="space-y-3 text-sm">
                <p>AI drafts HIPAA-compliant responses to patient reviews. Located in Review Booster page.</p>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">HIPAA Compliance Rules</p>
                  <div className="text-xs text-muted-foreground space-y-1">
                    <p>• Never confirms or denies a provider-patient relationship</p>
                    <p>• Uses empathetic language without referencing specific treatment details</p>
                    <p>• Invites offline conversation for negative reviews</p>
                    <p>• Adapts tone: grateful for positive, empathetic for negative, professional for mixed</p>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">API: POST /api/review-response — LLM-powered via ABACUSAI_API_KEY</p>
              </div>
            ),
          }} />
          <DocSectionCard section={{
            id: 'pf-goal-tracking',
            title: 'Goal Tracking & Anomaly Alerts (Phase 3)',
            icon: BarChart3,
            badge: 'Live',
            content: (
              <div className="space-y-3 text-sm">
                <p>Weekly goal tracking for marketing activities with progress visualization and anomaly detection.</p>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">Features</p>
                  <div className="text-xs text-muted-foreground space-y-1">
                    <p>• Weekly goals for referrals contacted, reviews requested, and daily moves completed</p>
                    <p>• Visual progress bars and trend charts on dashboard</p>
                    <p>• Anomaly detection: alerts when activity drops below baseline by 50%+</p>
                    <p>• Integrates with weekly digest email for accountability</p>
                  </div>
                </div>
              </div>
            ),
          }} />
          <DocSectionCard section={{
            id: 'pf-roadmap-next',
            title: 'Planned: Phase 5 & 6 Enhancements',
            icon: Zap,
            badge: '12 Items Planned',
            content: (
              <div className="space-y-3 text-sm">
                <p>Comprehensive product spec with 12 research-backed enhancements across two new phases.</p>
                <div className="p-3 rounded-lg bg-violet-50 border border-violet-200">
                  <p className="font-medium text-xs mb-2 text-violet-800">Phase 5: Expand the Toolkit (6 items)</p>
                  <div className="text-xs text-violet-700 space-y-1">
                    <p>• GBP Post Generator — weekly posts with Google-specific formatting rules</p>
                    <p>• Directory NAP Audit — quarterly consistency checks across 10+ directories</p>
                    <p>• Psychology Today Profile Optimizer — Pain-Agitate-Solution framework AI</p>
                    <p>• Patient Resource Library — SEO-optimized educational content</p>
                    <p>• Intake Workflow Optimizer — multi-step mobile-first intake wizard</p>
                    <p>• Insurance Credentialing Checklist — CAQH ProView tracker with timelines</p>
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-indigo-50 border border-indigo-200">
                  <p className="font-medium text-xs mb-2 text-indigo-800">Phase 6: Level Up the Academy (6 items)</p>
                  <div className="text-xs text-indigo-700 space-y-1">
                    <p>• Quick Win Micro-Lessons — 2-3 minute actionable lessons</p>
                    <p>• Real-World Case Studies — anonymized PMHNP success stories per course</p>
                    <p>• Visual Learning Journey Map — interactive node-based progress visualization</p>
                    <p>• Spaced Repetition Prompts — 1/3/7/30 day reinforcement schedule</p>
                    <p>• New Courses — Telehealth Marketing, Insurance Credentialing, Patient Experience</p>
                    <p>• Downloadable Action Worksheets — practice-branded PDF templates</p>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">Full specs with research citations available in Roadmap → AI Automation tab.</p>
              </div>
            ),
          }} />
        </TabsContent>

        {/* ============ GROWTH INTELLIGENCE TAB ============ */}
        <TabsContent value="growth-intel" className="mt-4 space-y-3">
          <div className="p-4 rounded-lg bg-gradient-to-r from-violet-50 to-violet-50 border border-violet-200 mb-4">
            <p className="font-semibold text-sm text-violet-900">Growth Intelligence Framework</p>
            <p className="text-xs text-violet-700 mt-1">A self-improving system: Event Tracking → Health Scoring → Smart Nudges → Learning Loops → Better Scoring → Better Nudges. Each layer amplifies the others.</p>
          </div>

          <DocSectionCard section={{
            id: 'gi-event-tracking',
            title: 'First-Party Event Tracking System',
            icon: Activity,
            badge: 'Phase 1 — Foundation',
            content: (
              <div className="space-y-3 text-sm">
                <p>Lightweight, custom behavioral analytics built directly into the app. No third-party SDKs, no data leaving our servers, HIPAA-friendly by design.</p>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">Architecture</p>
                  <div className="text-xs text-muted-foreground space-y-1 font-mono">
                    <p>UserEvent (Prisma) → userId, eventType, metadata, page, sessionId, createdAt</p>
                    <p>POST /api/events → Lightweight batch endpoint (no UI blocking)</p>
                    <p>useTracker() → React hook, auto-captures, batches every 10s</p>
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">Events Tracked</p>
                  <div className="text-xs text-muted-foreground space-y-1">
                    <p>• <strong>page_view:</strong> Every page with duration tracking</p>
                    <p>• <strong>feature_first_use:</strong> First interaction with each tool</p>
                    <p>• <strong>feature_repeat_use:</strong> Subsequent uses (stickiness signal)</p>
                    <p>• <strong>onboarding_step:</strong> Each step completion/abandonment</p>
                    <p>• <strong>upgrade_prompt:</strong> Impression + click tracking</p>
                    <p>• <strong>core_action:</strong> Card creation, bio generation, referral adds</p>
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-violet-50 border border-violet-200">
                  <p className="font-medium text-xs mb-2 text-violet-800">Why Custom vs. Mixpanel/PostHog/Amplitude</p>
                  <div className="text-xs text-violet-700 space-y-1">
                    <p>• Full data ownership — no vendor lock-in</p>
                    <p>• Zero SDK bloat — no impact on page load</p>
                    <p>• HIPAA-compliant by default — data never leaves our servers</p>
                    <p>• Can always add a third-party tool later if needed</p>
                  </div>
                </div>
              </div>
            ),
          }} />

          <DocSectionCard section={{
            id: 'gi-health-checks',
            title: 'Automated QA Health Check System',
            icon: Shield,
            badge: 'Phase 1 — Safety Net',
            content: (
              <div className="space-y-3 text-sm">
                <p>Daily automated testing of every critical flow. Failures trigger instant email alerts. Results stored for trend analysis.</p>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">Check Layers (AWS Best Practice)</p>
                  <div className="text-xs text-muted-foreground space-y-1">
                    <p>• <strong>Liveness:</strong> App process running, ports responding</p>
                    <p>• <strong>Readiness:</strong> All services initialized, ready for traffic</p>
                    <p>• <strong>Dependency:</strong> DB connected, LLM API responding, external APIs reachable</p>
                    <p>• <strong>Synthetic:</strong> Simulate login → dashboard → tool use → logout</p>
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">Daemon Schedule</p>
                  <div className="text-xs text-muted-foreground space-y-1">
                    <p>• Runs daily via scheduled task</p>
                    <p>• Tests: homepage, auth flow, dashboard, each tool page, all API endpoints</p>
                    <p>• Results → HealthCheck table (trend analysis over time)</p>
                    <p>• Failures → instant email alert with error details</p>
                  </div>
                </div>
              </div>
            ),
          }} />

          <DocSectionCard section={{
            id: 'gi-health-score',
            title: 'User Engagement Health Score',
            icon: Target,
            badge: 'Phase 1 — Core Intelligence',
            content: (
              <div className="space-y-3 text-sm">
                <p>Real-time 0-100 health score for every user. Predicts who stays and who churns. Feeds directly into the nudge engine.</p>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">Scoring Dimensions (Weighted)</p>
                  <div className="text-xs text-muted-foreground space-y-1">
                    <p>• <strong>Recency (30%):</strong> Days since last login (exponential decay)</p>
                    <p>• <strong>Frequency (25%):</strong> Sessions per week (rolling 14-day avg)</p>
                    <p>• <strong>Feature Breadth (20%):</strong> Number of distinct tools used</p>
                    <p>• <strong>Feature Depth (15%):</strong> Actions completed per tool</p>
                    <p>• <strong>Streak Consistency (10%):</strong> Daily Moves completion rate</p>
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">Segmentation</p>
                  <div className="text-xs space-y-1">
                    <p><span className="inline-block w-3 h-3 rounded-full bg-green-500 mr-1"></span> <strong>Green (75-100):</strong> Advocates + upsell candidates</p>
                    <p><span className="inline-block w-3 h-3 rounded-full bg-yellow-500 mr-1"></span> <strong>Yellow (40-74):</strong> At-risk, needs re-engagement</p>
                    <p><span className="inline-block w-3 h-3 rounded-full bg-red-500 mr-1"></span> <strong>Red (0-39):</strong> Churning, needs immediate intervention</p>
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-green-50 border border-green-200">
                  <p className="font-medium text-xs mb-2 text-green-800">Industry Context</p>
                  <p className="text-xs text-green-700">Based on ChurnZero/Gainsight methodology. Only 24% of SaaS companies use PQLs — our health score IS our PQL engine. Companies with PQLs convert at 3× the rate.</p>
                </div>
              </div>
            ),
          }} />

          <DocSectionCard section={{
            id: 'gi-nudge-engine',
            title: 'Smart Nudge Engine',
            icon: Brain,
            badge: 'Phase 2 — Conversion',
            content: (
              <div className="space-y-3 text-sm">
                <p>Behavioral nudges across three channels: in-app, email, and dashboard. The right message, to the right user, at the right moment.</p>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">Nudge Categories</p>
                  <div className="text-xs text-muted-foreground space-y-1">
                    <p><strong>Anti-Churn:</strong> No login 3 days → "Your pipeline has contacts waiting." Incomplete onboarding → specific next step.</p>
                    <p><strong>Conversion:</strong> Free user hits limit → upgrade prompt. Pro feature sampled → "Included in Pro" messaging.</p>
                    <p><strong>Cross-Sell:</strong> Bio generated → "Put this on your website." Referral added → "Send a handwritten card."</p>
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200">
                  <p className="font-medium text-xs mb-2 text-amber-800">Key Research</p>
                  <div className="text-xs text-amber-700 space-y-1">
                    <p>• In-app nudges outperform email 5:1 for feature adoption (Userflow)</p>
                    <p>• Duolingo's streak notification is the most effective nudge in consumer SaaS</p>
                    <p>• Over-nudging causes more harm than under-nudging — discipline is key</p>
                  </div>
                </div>
              </div>
            ),
          }} />

          <DocSectionCard section={{
            id: 'gi-ai-digest',
            title: 'AI Weekly Insights Digest',
            icon: Sparkles,
            badge: 'Phase 2 — Intelligence',
            content: (
              <div className="space-y-3 text-sm">
                <p>LLM-powered weekly analysis of behavioral data. Plain-English insights emailed every Monday morning.</p>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">Report Contents</p>
                  <div className="text-xs text-muted-foreground space-y-1">
                    <p>• Feature adoption trends (which tools are gaining/losing traction)</p>
                    <p>• Churn risk alerts (users whose scores dropped significantly)</p>
                    <p>• Top converting flows (which paths lead to Pro upgrades)</p>
                    <p>• Engagement anomalies (unusual spikes or drops)</p>
                    <p>• 3 specific action recommendations with rationale</p>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">Infrastructure: Scheduled daemon → data aggregation → LLM analysis → email report. Results also stored in DB for historical comparison.</p>
              </div>
            ),
          }} />

          <DocSectionCard section={{
            id: 'gi-learning-loops',
            title: 'Self-Improving Learning Loops',
            icon: Eye,
            badge: 'Phase 3 — Evolution',
            content: (
              <div className="space-y-3 text-sm">
                <p>The system gets smarter every week without manual intervention. Three automated feedback loops.</p>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">Loop Architecture</p>
                  <div className="text-xs text-muted-foreground space-y-1">
                    <p><strong>1. Nudge Effectiveness:</strong> Track impression → action → conversion. Auto-promote winners, retire losers.</p>
                    <p><strong>2. Content Relevance:</strong> Score Daily Moves and courses by completion rate. Surface high-scoring content more prominently.</p>
                    <p><strong>3. Timing Optimization:</strong> Learn each user's active hours. Schedule nudges/emails for peak engagement windows.</p>
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-purple-50 border border-purple-200">
                  <p className="font-medium text-xs mb-2 text-purple-800">Inspired By</p>
                  <div className="text-xs text-purple-700 space-y-1">
                    <p>• <strong>Spotify:</strong> Every skip teaches the algorithm. The product improves with every interaction.</p>
                    <p>• <strong>Netflix:</strong> 200+ simultaneous A/B tests. Learning loops at every layer.</p>
                    <p>• <strong>Duolingo:</strong> CURR framework — retaining existing users is 5× more impactful than acquiring new ones.</p>
                  </div>
                </div>
              </div>
            ),
          }} />

          <DocSectionCard section={{
            id: 'gi-benchmarks',
            title: 'Industry Benchmarks & Targets',
            icon: BarChart3,
            badge: 'Research',
            content: (
              <div className="space-y-3 text-sm">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {[
                    { label: 'Free → Paid (Opt-in)', value: '8-15%', note: 'Top quartile: 25%' },
                    { label: 'Week 1 Drop-off', value: '80%', note: 'Without activation' },
                    { label: 'PQL Conversion Lift', value: '3× higher', note: 'vs. MQL-only' },
                    { label: 'Time-to-Value Target', value: '< 5 min', note: 'Canva: 23 seconds' },
                    { label: 'In-app vs. Email Nudges', value: '5:1', note: 'Feature adoption rate' },
                    { label: 'Retention (CURR)', value: '5× impact', note: 'vs. acquisition focus' },
                  ].map(b => (
                    <div key={b.label} className="p-2 rounded bg-muted/50 border">
                      <p className="text-xs text-muted-foreground">{b.label}</p>
                      <p className="font-bold text-sm">{b.value}</p>
                      <p className="text-[10px] text-muted-foreground">{b.note}</p>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">Sources: ChartMogul 2026, ProductLed Benchmarks, Userpilot, Duolingo CURR, Userflow PLG Study</p>
              </div>
            ),
          }} />
        </TabsContent>

        {/* ============ PERSONALIZATION TAB ============ */}
        <TabsContent value="personalization" className="mt-4 space-y-3">

          <DocSectionCard section={{
            id: 'pers-overview',
            title: 'Personalization System Overview',
            icon: Target,
            badge: 'Architecture',
            content: (
              <div className="space-y-2 text-sm text-muted-foreground">
                <p>The personalization system tailors the user experience based on answers collected during onboarding. It affects three areas: <strong>Daily Moves</strong> ordering, <strong>Dashboard insight cards</strong>, and <strong>Academy course recommendations</strong>.</p>
                <div className="bg-muted/30 p-3 rounded-lg mt-2">
                  <p className="font-semibold text-xs text-foreground mb-1">Data Flow</p>
                  <p className="text-xs">Onboarding (Step 3) &rarr; <code>preferredGoal</code> saved to User model via <code>/api/profile</code> &rarr; read at runtime by Dashboard, Daily Moves, and Academy pages.</p>
                </div>
              </div>
            ),
          }} />

          <DocSectionCard section={{
            id: 'pers-goal-values',
            title: 'preferredGoal Values',
            icon: Database,
            badge: 'Data',
            content: (
              <div className="space-y-2 text-sm text-muted-foreground">
                <p>The <code>preferredGoal</code> field on the User model stores the user's selected challenge from onboarding. Valid values:</p>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border border-border rounded-lg overflow-hidden mt-2">
                    <thead className="bg-muted/50"><tr><th className="p-2 text-left font-semibold">Value</th><th className="p-2 text-left font-semibold">Label</th><th className="p-2 text-left font-semibold">Feature Highlight</th></tr></thead>
                    <tbody>
                      <tr className="border-t border-border"><td className="p-2"><code>referrals</code></td><td className="p-2">Find referral sources in my area</td><td className="p-2">Referral Builder</td></tr>
                      <tr className="border-t border-border"><td className="p-2"><code>visibility</code></td><td className="p-2">Increase my online visibility</td><td className="p-2">PT Optimizer</td></tr>
                      <tr className="border-t border-border"><td className="p-2"><code>patients</code></td><td className="p-2">Get more patients faster</td><td className="p-2">Daily Moves</td></tr>
                      <tr className="border-t border-border"><td className="p-2"><code>brand</code></td><td className="p-2">Establish my professional brand</td><td className="p-2">AI Bio Generator</td></tr>
                    </tbody>
                  </table>
                </div>
                <p className="text-xs mt-2"><strong>Academy users:</strong> May have <code>null</code> preferredGoal since their onboarding skips the challenge step. The system gracefully defaults to the standard course ordering when no goal is set.</p>
              </div>
            ),
          }} />

          <DocSectionCard section={{
            id: 'pers-goal-category',
            title: 'Goal-to-Category Mapping (Daily Moves)',
            icon: BarChart3,
            badge: 'Sorting',
            content: (
              <div className="space-y-2 text-sm text-muted-foreground">
                <p>Daily Moves are sorted so that goal-aligned categories appear first. The mapping in <code>lib/recommendation-engine.ts</code>:</p>
                <div className="bg-muted/30 p-3 rounded-lg text-xs font-mono space-y-1 mt-2">
                  <p>referrals &rarr; [Referral Outreach, Networking]</p>
                  <p>visibility &rarr; [Online Presence, Directory Optimization]</p>
                  <p>patients &rarr; [Patient Acquisition, Reviews]</p>
                  <p>brand &rarr; [Brand Building, Content]</p>
                </div>
                <p className="text-xs">Moves matching the user's goal get a <code>goalAlignment</code> boost in the recommendation engine scoring, pushing them toward the top of the daily queue.</p>
              </div>
            ),
          }} />

          <DocSectionCard section={{
            id: 'pers-goal-course',
            title: 'Goal-to-Course Mapping (Academy)',
            icon: BookOpen,
            badge: 'Academy',
            content: (
              <div className="space-y-2 text-sm text-muted-foreground">
                <p>The Academy learning page reorders courses based on the user's goal. Mapping defined in <code>app/(dashboard)/learning/page.tsx</code> as <code>GOAL_COURSE_MAP</code>:</p>
                <div className="bg-muted/30 p-3 rounded-lg text-xs font-mono space-y-1 mt-2">
                  <p>referrals &rarr; [referral-relationships, community-groups, getting-reviews]</p>
                  <p>visibility &rarr; [psychology-today, building-your-brand, practice-website]</p>
                  <p>patients &rarr; [getting-reviews, psychology-today, community-groups]</p>
                  <p>brand &rarr; [building-your-brand, practice-website, analytics-for-clinicians]</p>
                </div>
                <p className="text-xs">Matched courses that are not yet completed appear first and get a &quot;For You&quot; badge.</p>
              </div>
            ),
          }} />

          <DocSectionCard section={{
            id: 'pers-dashboard-card',
            title: 'Dashboard Insight Card',
            icon: Eye,
            badge: 'Command Center',
            content: (
              <div className="space-y-2 text-sm text-muted-foreground">
                <p>The Dashboard command center shows a goal-specific insight card. Each goal maps to a unique message, icon, and suggested next action. Located in the dashboard page's insight card rendering logic.</p>
                <p className="text-xs">If no goal is set, the card defaults to a generic &quot;Welcome&quot; message.</p>
              </div>
            ),
          }} />

          <DocSectionCard section={{
            id: 'pers-user-flows',
            title: 'Academy vs Direct User Flows',
            icon: Users,
            badge: 'Onboarding',
            content: (
              <div className="space-y-2 text-sm text-muted-foreground">
                <p>The <code>signupSource</code> field on the User model distinguishes user types:</p>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border border-border rounded-lg overflow-hidden mt-2">
                    <thead className="bg-muted/50"><tr><th className="p-2 text-left font-semibold">Source</th><th className="p-2 text-left font-semibold">Onboarding</th><th className="p-2 text-left font-semibold">Feature Access</th><th className="p-2 text-left font-semibold">Destination</th></tr></thead>
                    <tbody>
                      <tr className="border-t border-border"><td className="p-2"><code>direct</code></td><td className="p-2">5 steps (incl. challenge selection)</td><td className="p-2">All tools unlocked immediately</td><td className="p-2">Goal-specific tool page</td></tr>
                      <tr className="border-t border-border"><td className="p-2"><code>academy</code></td><td className="p-2">4 steps (skips challenge, ends with learning path)</td><td className="p-2">Progressive unlock via courses</td><td className="p-2">Academy (/learning)</td></tr>
                    </tbody>
                  </table>
                </div>
              </div>
            ),
          }} />

          <DocSectionCard section={{
            id: 'pers-add-goal',
            title: 'How to Add a New Goal',
            icon: Zap,
            badge: 'Expansion Guide',
            content: (
              <div className="space-y-2 text-sm text-muted-foreground">
                <p>To add a new <code>preferredGoal</code> option:</p>
                <ol className="list-decimal list-inside space-y-1 text-xs mt-2">
                  <li>Add the goal to the <code>CHALLENGES</code> array in <code>components/onboarding-client.tsx</code> (id, label, icon, desc, feature)</li>
                  <li>Add a <code>goalAlignment</code> mapping in <code>lib/recommendation-engine.ts</code> so Daily Moves can score it</li>
                  <li>Add the goal slug to <code>GOAL_COURSE_MAP</code> in <code>app/(dashboard)/learning/page.tsx</code> with 3 recommended course slugs</li>
                  <li>Add goal-specific insight card content in the Dashboard command center rendering</li>
                  <li>Add a post-onboarding route in <code>handleFinish</code> in <code>onboarding-client.tsx</code></li>
                </ol>
              </div>
            ),
          }} />

          <DocSectionCard section={{
            id: 'pers-add-course',
            title: 'How to Map a New Course to Goals',
            icon: FileText,
            badge: 'Expansion Guide',
            content: (
              <div className="space-y-2 text-sm text-muted-foreground">
                <p>When adding a new course to the Academy:</p>
                <ol className="list-decimal list-inside space-y-1 text-xs mt-2">
                  <li>Add course data to <code>lib/learning-content.ts</code> including <code>learningObjectives</code> (targetAudience + objectives array)</li>
                  <li>Add to <code>COURSE_THEMES</code> (gradient, iconBg, emoji) and <code>COURSE_RECOMMENDATIONS</code> (what to learn next)</li>
                  <li>Update <code>GOAL_COURSE_MAP</code> if the course is relevant to any existing goal</li>
                  <li>Run the seed script to populate the database with the new course and lesson records</li>
                  <li>The learning objectives will automatically appear on the course detail page above the fold</li>
                </ol>
              </div>
            ),
          }} />

          <DocSectionCard section={{
            id: 'pers-learning-objectives',
            title: 'Learning Objectives (ANCC Format)',
            icon: Shield,
            badge: 'CE Credits',
            content: (
              <div className="space-y-2 text-sm text-muted-foreground">
                <p>Every course has a <code>learningObjectives</code> field with:</p>
                <ul className="list-disc list-inside space-y-1 text-xs mt-2">
                  <li><strong>targetAudience:</strong> Who the course is designed for</li>
                  <li><strong>objectives:</strong> Array of measurable learning outcomes (&quot;Upon completion, you will be able to...&quot;)</li>
                </ul>
                <p className="text-xs mt-2">These render as a single above-the-fold section on each course detail page, between the header and the lesson list. Format follows ANCC continuing education requirements: target audience, numbered objectives, estimated time, lesson count, and certificate availability.</p>
              </div>
            ),
          }} />

        </TabsContent>

        {/* ============ WAVE B/C FEATURES TAB ============ */}
        <TabsContent value="wave-bc" className="mt-4 space-y-3">
          <DocSectionCard section={{
            id: 'wbc-lead-magnets',
            title: 'Lead Magnets System (Wave B)',
            icon: Download,
            badge: 'Acquisition',
            content: (
              <div className="space-y-3 text-sm">
                <p>Email-gated downloadable resources extracted from course content. Each lead magnet serves as a top-of-funnel acquisition tool.</p>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">Architecture</p>
                  <div className="text-xs text-muted-foreground space-y-1 font-mono">
                    <p>/app/resources/page.tsx → Public landing page</p>
                    <p>/app/resources/resources-client.tsx → Client component with email gate</p>
                    <p>/lib/lead-magnet-data.ts → 7 lead magnets with full content</p>
                    <p>/app/api/leads/resource/route.ts → Lead capture API</p>
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-violet-50 border border-violet-100">
                  <p className="font-medium text-xs mb-1 text-violet-800">7 Lead Magnets</p>
                  <ul className="list-disc list-inside text-xs text-violet-700 space-y-0.5">
                    <li>Seven Touches Referral Script (referral-relationships)</li>
                    <li>5 HIPAA-Safe Review Templates (getting-reviews)</li>
                    <li>PT Profile Optimization Checklist (psychology-today)</li>
                    <li>12 Groups Every PMHNP Should Join (community-groups)</li>
                    <li>Professional Bio Template (building-your-brand)</li>
                    <li>5-Page Website Blueprint (practice-website)</li>
                    <li>Weekly 15-Min Marketing Tracker (analytics)</li>
                  </ul>
                </div>
                <p className="text-xs text-muted-foreground">Lead capture: Anonymous users tracked via UserEvent, authenticated users via Lead model. Email gate unlocks full content on the page — no download required.</p>
              </div>
            ),
          }} />

          <DocSectionCard section={{
            id: 'wbc-badges',
            title: 'Badge System (Wave C)',
            icon: Award,
            badge: 'Credentials',
            content: (
              <div className="space-y-3 text-sm">
                <p>Digital credential system with 10 course-specific badges and a master &quot;NP Marketing Specialist&quot; designation.</p>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">Architecture</p>
                  <div className="text-xs text-muted-foreground space-y-1 font-mono">
                    <p>/lib/badge-data.ts → Badge definitions + master badge</p>
                    <p>/components/learning/badge-wall.tsx → Visual badge grid</p>
                    <p>/app/api/badges/route.ts → Badge progress API</p>
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-100">
                  <p className="font-medium text-xs mb-1 text-amber-800">Badge Progression</p>
                  <ul className="list-disc list-inside text-xs text-amber-700 space-y-0.5">
                    <li>10 course badges (one per course) — earned on course completion</li>
                    <li>1 master badge (&quot;NP Marketing Specialist&quot;) — earned when all 10 completed</li>
                    <li>Badge wall shows earned (colored) vs locked (grayed) badges</li>
                    <li>Progress bar toward master badge</li>
                    <li>Click-to-share on earned badges (copies course link)</li>
                  </ul>
                </div>
                <p className="text-xs text-muted-foreground">Master badge achievement triggers a UserMilestone (&apos;np_marketing_specialist&apos;). Badge wall is embedded on the /learning page between stats and tab navigation.</p>
              </div>
            ),
          }} />

          <DocSectionCard section={{
            id: 'wbc-variable-rewards',
            title: 'Variable Rewards (Wave C)',
            icon: Gift,
            badge: 'Engagement',
            content: (
              <div className="space-y-3 text-sm">
                <p>Behavioral psychology-based reward system that keeps users engaged through unpredictability and escalating value.</p>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">Implementation</p>
                  <div className="text-xs text-muted-foreground space-y-1 font-mono">
                    <p>/app/api/daily-moves/complete/route.ts → Multiplier + surprise logic</p>
                    <p>/components/daily-moves-client.tsx → Reward feedback toasts</p>
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-purple-50 border border-purple-100">
                  <p className="font-medium text-xs mb-1 text-purple-800">Streak Multipliers</p>
                  <div className="text-xs text-purple-700 space-y-0.5">
                    <p>3-day streak: 1.1× | 7-day: 1.25× | 14-day: 1.5×</p>
                    <p>21-day: 1.75× | 30-day: 2× | 60-day: 2.5× | 90-day: 3×</p>
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-green-50 border border-green-100 mt-2">
                  <p className="font-medium text-xs mb-1 text-green-800">Surprise Rewards (~15% chance)</p>
                  <div className="text-xs text-green-700 space-y-0.5">
                    <p>+15 to +100 bonus points on random move completions</p>
                    <p>Weighted: common small bonuses, rare jackpots</p>
                    <p>Displayed as celebratory toast with emoji</p>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground mt-2">All reward metadata (basePoints, multiplier, surpriseBonus) is stored in the ActionLog.metadata field for analytics tracking.</p>
              </div>
            ),
          }} />

          <DocSectionCard section={{
            id: 'wbc-behavioral-triggers',
            title: 'Behavioral Triggers (Wave C)',
            icon: Zap,
            badge: 'Automation',
            content: (
              <div className="space-y-3 text-sm">
                <p>Configurable rule engine that evaluates user behavior patterns and fires automated nudges.</p>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">Architecture</p>
                  <div className="text-xs text-muted-foreground space-y-1 font-mono">
                    <p>/lib/nudge-rules.ts → Rule definitions (activation, engagement, retention, learning, feature_discovery)</p>
                    <p>/app/api/nudges/evaluate/route.ts → Nudge evaluation engine</p>
                    <p>/app/api/admin/triggers/evaluate/route.ts → Admin trigger evaluation (284 lines)</p>
                    <p>/components/nudge-banner.tsx → In-app nudge display</p>
                    <p>DB: BehavioralTrigger, SmartNudge models</p>
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-red-50 border border-red-100">
                  <p className="font-medium text-xs mb-1 text-red-800">Nudge Categories</p>
                  <ul className="list-disc list-inside text-xs text-red-700 space-y-0.5">
                    <li><strong>Activation:</strong> No bio created (3d), no referral (5d), no daily move (7d)</li>
                    <li><strong>Engagement:</strong> Streak at risk, low weekly activity</li>
                    <li><strong>Retention:</strong> 7-day inactivity, 14-day inactivity</li>
                    <li><strong>Learning:</strong> No course started, course stalled</li>
                    <li><strong>Feature Discovery:</strong> Unused cards, social content, reviews tools</li>
                  </ul>
                </div>
                <p className="text-xs text-muted-foreground">Each nudge has cooldown hours, TTL, max-per-user limits, and priority levels. Admin can configure custom triggers via /admin/triggers with condition/action JSON. The evaluation engine runs on scheduled intervals and evaluates all active triggers against all users.</p>
              </div>
            ),
          }} />

          <DocSectionCard section={{
            id: 'wbc-seo-enhancements',
            title: 'SEO & Growth Enhancements (Wave B)',
            icon: Globe,
            badge: 'Acquisition',
            content: (
              <div className="space-y-3 text-sm">
                <p>Per-course landing pages with full SEO metadata, OG images, and Schema.org structured data.</p>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">What&apos;s Shipped</p>
                  <ul className="list-disc list-inside text-xs text-muted-foreground space-y-0.5">
                    <li>10 per-course marketing landing pages (/academy/[courseSlug])</li>
                    <li>Dynamic OG images for all 10 courses via /api/og/course/[slug]</li>
                    <li>Schema.org Course structured data (JSON-LD) per course</li>
                    <li>Smart Defaults: preferredGoal drives sorting across Daily Moves, Academy, Dashboard</li>
                    <li>Course-specific SEO metadata (title, description, keywords)</li>
                    <li>Public certificate pages with share buttons and course-specific CTAs</li>
                  </ul>
                </div>
                <p className="text-xs text-muted-foreground">Facebook ads can link directly to individual course landing pages or lead magnet pages for highest conversion rates.</p>
              </div>
            ),
          }} />

          <DocSectionCard section={{
            id: 'wbc-journey-map',
            title: 'Visual Learning Journey Map',
            icon: Map,
            badge: 'Engagement',
            content: (
              <div className="space-y-3 text-sm">
                <p>Interactive journey map with practice-stage branching and milestone tracking on the Academy /learning page.</p>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">Key Features</p>
                  <ul className="list-disc list-inside text-xs text-muted-foreground space-y-0.5">
                    <li>3 practice paths: &quot;Just Starting Out&quot;, &quot;Growing My Practice&quot;, &quot;Scaling &amp; Delegating&quot;</li>
                    <li>&quot;You are here&quot; indicator with MapPin icon and estimated time to next badge</li>
                    <li>Goal-based auto-selection from onboarding preferredGoal</li>
                    <li>Sequential numbered view with progress bars and connector lines</li>
                    <li>Default tier-based view (Foundation → Growth → Mastery) when no path selected</li>
                    <li>Master badge proximity callout when 8+ courses completed</li>
                  </ul>
                </div>
                <p className="text-xs text-muted-foreground">Research: Visual learning paths increase course completion by 27% (ATD/eLearning Industry, 2026).</p>
              </div>
            ),
          }} />

          <DocSectionCard section={{
            id: 'wbc-signature-virality',
            title: 'Signature Virality System',
            icon: Sparkles,
            badge: 'Growth',
            content: (
              <div className="space-y-3 text-sm">
                <p>Subtle NP Sprout branding on user-generated content — turns every output into organic marketing.</p>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">Touchpoints</p>
                  <ul className="list-disc list-inside text-xs text-muted-foreground space-y-0.5">
                    <li><strong>Bio Generator:</strong> Copied bio includes &quot;Created with NP Sprout&quot; attribution line</li>
                    <li><strong>Social Content:</strong> Copied posts include &quot;Created with NP Sprout&quot; signature</li>
                    <li><strong>Practice Websites:</strong> Footer shows &quot;Powered by NP Sprout&quot;</li>
                    <li><strong>Certificates:</strong> Public pages link back to Academy with course-specific CTAs</li>
                  </ul>
                </div>
                <p className="text-xs text-muted-foreground">Non-intrusive — users can easily remove signature lines. Designed to feel helpful, not salesy.</p>
              </div>
            ),
          }} />

          <DocSectionCard section={{
            id: 'wbc-facebook-sharing',
            title: 'Facebook-First Badge Sharing',
            icon: Share2,
            badge: 'Viral',
            content: (
              <div className="space-y-3 text-sm">
                <p>One-click social sharing on earned badges — optimized for Facebook Group dynamics where PMHNPs are most active.</p>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">Share Flow</p>
                  <ul className="list-disc list-inside text-xs text-muted-foreground space-y-0.5">
                    <li>Click earned badge → Share menu appears (Facebook, LinkedIn, X, Copy Link)</li>
                    <li>Facebook share text uses casual, peer-to-peer tone for Group posting</li>
                    <li>Share links to /academy/[courseSlug] with OG-optimized previews</li>
                    <li>Certificate sharing also has Facebook/LinkedIn/X buttons with pre-written post text</li>
                  </ul>
                </div>
                <p className="text-xs text-muted-foreground">PMHNPs are concentrated in ~5-10 Facebook Groups containing 60-80% of active practitioners. Every badge share reaches the exact right audience.</p>
              </div>
            ),
          }} />

          <DocSectionCard section={{
            id: 'wbc-stepps',
            title: 'STEPPS Viral Framework Application',
            icon: TrendingUp,
            badge: 'Strategy',
            content: (
              <div className="space-y-3 text-sm">
                <p>Systematic application of Jonah Berger&apos;s 6 contagion principles across every Academy touchpoint.</p>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">STEPPS Mapping</p>
                  <ul className="list-disc list-inside text-xs text-muted-foreground space-y-0.5">
                    <li><strong>Social Currency:</strong> Certificates, badges, &quot;NP Marketing Specialist&quot; master credential</li>
                    <li><strong>Triggers:</strong> Daily Moves, nudge system, streak reminders, behavioral triggers</li>
                    <li><strong>Emotion:</strong> Course hooks with pain-point statistics, confetti celebrations, surprise rewards</li>
                    <li><strong>Public:</strong> Badge wall, shareable certificates, progress visible to self</li>
                    <li><strong>Practical Value:</strong> Templates, scripts, checklists, 7 lead magnet resources</li>
                    <li><strong>Stories:</strong> Scenario-based lessons (&quot;Sarah, a PMHNP in Austin...&quot;), real practice situations</li>
                  </ul>
                </div>
                <p className="text-xs text-muted-foreground">93% of word-of-mouth happens offline — conference conversations, peer consultation groups, text messages. Design every asset as a conversation starter.</p>
              </div>
            ),
          }} />

        </TabsContent>

        {/* ═══════════════════════════════════════════════ */}
        {/* AUTOMATIONS TAB                                */}
        {/* ═══════════════════════════════════════════════ */}
        <TabsContent value="automations" className="space-y-3">

          <DocSectionCard section={{
            id: 'automation-overview',
            title: 'Automation Strategy Overview',
            icon: Bot,
            badge: '6 phases · 28 items + PT automation',
            content: (
              <div className="space-y-4 text-xs text-muted-foreground">
                <div className="p-3 rounded-lg bg-violet-50/80 border border-violet-100">
                  <p className="font-semibold text-violet-800 text-sm mb-2">Strategic Vision</p>
                  <p>Transform the NPC Marketing Hub from a <strong>manual tool suite</strong> into a <strong>self-operating marketing engine</strong> that proactively generates content, manages relationships, monitors market position, and surfaces insights — all running in the background while PMHNPs focus on patients.</p>
                </div>
                <p><strong>Architecture Principle:</strong> All automations use Abacus AI scheduled tasks (daemons) that read/write to the existing database. No external cron services, no third-party automation platforms. Each daemon runs on a schedule (hourly/daily/weekly) and operates on user data with full context.</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="p-2 rounded bg-green-50 border border-green-100">
                    <p className="font-semibold text-green-800">✅ Complete: 7</p>
                    <p className="text-green-700">Phase 1 (3) + Phase 3 (5) — shipped</p>
                  </div>
                  <div className="p-2 rounded bg-amber-50 border border-amber-100">
                    <p className="font-semibold text-amber-800">🔧 Ready to Build: 7</p>
                    <p className="text-amber-700">Phase 1 (2) + Phase 2 (4) + Phase 5 (1)</p>
                  </div>
                  <div className="p-2 rounded bg-slate-50 border border-slate-100">
                    <p className="font-semibold text-slate-700">⬜ Future: 14</p>
                    <p className="text-slate-600">Phase 4 (5) + Phase 5 (5) + Phase 6 (6)</p>
                  </div>
                </div>
              </div>
            ),
          }} />

          <DocSectionCard section={{
            id: 'automation-phase-1',
            title: 'Phase 1: Foundation Automations',
            icon: Calendar,
            badge: '5 items · 3 complete',
            content: (
              <div className="space-y-4 text-xs text-muted-foreground">
                <div className="space-y-2">
                  <div className="p-2 rounded bg-green-50/80 border border-green-100 flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-green-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-green-800">Weekly Practice Pulse Digest ✅</p>
                      <p>Sends every Monday at 8am ET. Summarizes: moves completed, streak status, health score delta, top referral activity. Uses LLM to generate personalized subject lines.</p>
                    </div>
                  </div>
                  <div className="p-2 rounded bg-green-50/80 border border-green-100 flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-green-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-green-800">Stale Pipeline Nudges ✅</p>
                      <p>Runs daily. Detects referral contacts with no activity in 14+ days, sends reminder email with suggested next action ("Send a thank-you card to Dr. Smith").</p>
                    </div>
                  </div>
                  <div className="p-2 rounded bg-green-50/80 border border-green-100 flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-green-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-green-800">Re-engagement Sequences ✅</p>
                      <p>Triggers at 3d, 7d, 14d of inactivity. Escalating urgency. Uses streak data + last actions for personalization. Day-14 email includes "your streak froze" if applicable.</p>
                    </div>
                  </div>
                  <div className="p-2 rounded bg-amber-50/80 border border-amber-100 flex items-start gap-2">
                    <Clock className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-amber-800">Market Intelligence Scans — READY TO BUILD</p>
                      <p><strong>What:</strong> Scheduled daemon scans local market data for each user&apos;s ZIP code — new providers opening, competitor GBP changes, demographic shifts.</p>
                      <p><strong>Implementation:</strong> Daily cron → web search API for each active user&apos;s area → LLM analysis → store MarketIntelligence records → surface on /market-intelligence page.</p>
                      <p><strong>Effort:</strong> Low. Schema exists. API exists. Just needs the daemon.</p>
                      <p><strong>Impact:</strong> High. Users currently visit /market-intelligence once and never return because data is static.</p>
                    </div>
                  </div>
                  <div className="p-2 rounded bg-amber-50/80 border border-amber-100 flex items-start gap-2">
                    <Clock className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-amber-800">Behavioral Trigger Evaluation — READY TO BUILD</p>
                      <p><strong>What:</strong> Periodically evaluate admin-configured behavioral triggers (from /admin/triggers) for all users. Currently these only fire during user sessions.</p>
                      <p><strong>Implementation:</strong> Hourly daemon → iterate active users → evaluate trigger conditions → fire email/nudge actions for matches.</p>
                      <p><strong>Effort:</strong> Low. Trigger engine and evaluation logic exist. Just needs scheduled invocation.</p>
                      <p><strong>Impact:</strong> Critical. Turns behavioral triggers from session-bound to truly event-driven.</p>
                    </div>
                  </div>
                </div>
              </div>
            ),
          }} />

          <DocSectionCard section={{
            id: 'automation-phase-2',
            title: 'Phase 2: Intelligent Workflows',
            icon: Brain,
            badge: '4 items · all ready',
            content: (
              <div className="space-y-4 text-xs text-muted-foreground">
                <p className="font-medium text-foreground">AI-powered workflows that transform raw data into actionable marketing output.</p>
                <div className="space-y-2">
                  <div className="p-2 rounded bg-amber-50/80 border border-amber-100">
                    <p className="font-semibold text-amber-800">Personalized Daily 3</p>
                    <p><strong>What:</strong> Each morning, LLM selects the 3 highest-impact Daily Moves for each user based on: their challenge priorities (from onboarding), current streak tier, unvisited features, and referral pipeline state.</p>
                    <p><strong>Current:</strong> Daily Moves are randomly selected from a pool. No personalization.</p>
                    <p><strong>Build:</strong> Dawn daemon (5am ET) → fetch user context → LLM prompt with scoring rubric → write personalized DailyMove records → surface &quot;Recommended for you&quot; tag in UI.</p>
                    <p><strong>Effort:</strong> Medium. Needs LLM prompt engineering + new &quot;personalized&quot; flag on DailyMove model.</p>
                  </div>
                  <div className="p-2 rounded bg-amber-50/80 border border-amber-100">
                    <p className="font-semibold text-amber-800">AI Weekly Insights</p>
                    <p><strong>What:</strong> Weekly LLM-generated analysis of each user&apos;s marketing performance — what&apos;s working, what&apos;s declining, what to try next week.</p>
                    <p><strong>Build:</strong> Sunday-night daemon → aggregate week&apos;s events, health score delta, content stats → LLM analysis → store as WeeklyInsight record → display on /analytics.</p>
                    <p><strong>Effort:</strong> Medium. New model needed, plus LLM prompt.</p>
                  </div>
                  <div className="p-2 rounded bg-amber-50/80 border border-amber-100">
                    <p className="font-semibold text-amber-800">AI Content Calendar</p>
                    <p><strong>What:</strong> Auto-generate a 2-week social content calendar tailored to each user&apos;s niche, specialty, and posting history.</p>
                    <p><strong>Build:</strong> Bi-weekly daemon → analyze past GeneratedContent topics + performance → LLM generates calendar with topic, platform, optimal time → store in new ContentCalendar model.</p>
                    <p><strong>Effort:</strong> Medium. New model + UI component on /social-content.</p>
                  </div>
                  <div className="p-2 rounded bg-amber-50/80 border border-amber-100">
                    <p className="font-semibold text-amber-800">Pipeline Stage Drip Sequences</p>
                    <p><strong>What:</strong> When a referral contact moves to a new pipeline stage, auto-suggest the next action (card, email template, follow-up timing) based on relationship stage best practices.</p>
                    <p><strong>Build:</strong> Daily daemon → detect stage transitions → generate personalized suggestion → create in-app notification + optional email.</p>
                    <p><strong>Effort:</strong> Medium. Leverages existing ReferralContact + SmartNudge systems.</p>
                  </div>
                </div>
              </div>
            ),
          }} />

          <DocSectionCard section={{
            id: 'automation-phase-5-pt',
            title: 'Phase 5: Psychology Today Automation',
            icon: Globe,
            badge: 'PT · high impact',
            content: (
              <div className="space-y-4 text-xs text-muted-foreground">
                <div className="p-3 rounded-lg bg-purple-50/80 border border-purple-100">
                  <p className="font-semibold text-purple-800 text-sm mb-2">🎯 Psychology Today Profile Optimizer AI (p5-pt-profile-optimizer)</p>
                  <p className="text-purple-700 mb-2">This is the PT automation you asked about — it IS in the roadmap as Phase 5, currently not_started.</p>
                </div>

                <div className="p-3 rounded-lg bg-white border">
                  <p className="font-semibold text-foreground mb-2">What It Does</p>
                  <ul className="list-disc list-inside space-y-1">
                    <li>Periodically analyzes users&apos; Psychology Today profile sections against best practices</li>
                    <li>Generates optimized copy suggestions for: bio, specialties, treatment approaches, personal statement</li>
                    <li>A/B tests different phrasings by tracking inquiry volume changes</li>
                    <li>Suggests optimal ZIP code rotation strategy based on competition density</li>
                    <li>Monitors profile completeness score and nudges users to fill gaps</li>
                  </ul>
                </div>

                <div className="p-3 rounded-lg bg-white border">
                  <p className="font-semibold text-foreground mb-2">Implementation Plan</p>
                  <ul className="list-disc list-inside space-y-1">
                    <li><strong>Data source:</strong> Already have PT profile fields in user settings + existing /psych-today page with optimizer tool</li>
                    <li><strong>Daemon:</strong> Weekly cron → for each user with PT profile → LLM analyzes current copy → generates 2-3 improved variants per section → stores as PtOptimizationSuggestion records</li>
                    <li><strong>UI integration:</strong> Surface suggestions on /psych-today page with before/after comparison + &quot;Apply&quot; button</li>
                    <li><strong>Tracking:</strong> Record when suggestions are applied → correlate with inquiry data (if user tracks) → feed back into LLM prompt for next cycle</li>
                  </ul>
                </div>

                <div className="p-3 rounded-lg bg-white border">
                  <p className="font-semibold text-foreground mb-2">Why Phase 5 (Not Sooner)</p>
                  <ul className="list-disc list-inside space-y-1">
                    <li>Depends on established user profile data from earlier phases</li>
                    <li>PT has no public API — optimization is copy-based, not integration-based</li>
                    <li>The existing /psych-today manual tool serves immediate needs while automation matures</li>
                    <li><strong>Can be accelerated</strong> to Phase 2/3 if PT profile optimization is a top user priority</li>
                  </ul>
                </div>

                <div className="p-3 rounded-lg bg-white border">
                  <p className="font-semibold text-foreground mb-2">Other Phase 5 Items</p>
                  <div className="space-y-1">
                    <p>• <strong>GBP Post Generator:</strong> Auto-generate and schedule Google Business posts weekly</p>
                    <p>• <strong>Directory NAP Audit:</strong> Scan major directories for name/address/phone inconsistencies</p>
                    <p>• <strong>Patient Resource Library:</strong> AI-curated handouts and education materials</p>
                    <p>• <strong>Intake Workflow Optimizer:</strong> Analyze intake process and suggest improvements</p>
                    <p>• <strong>Insurance Credentialing Tracker:</strong> Checklist + deadline tracking for credentialing</p>
                  </div>
                </div>
              </div>
            ),
          }} />

          <DocSectionCard section={{
            id: 'automation-priority-matrix',
            title: 'Build Priority Matrix & Recommendations',
            icon: Target,
            badge: 'strategic',
            content: (
              <div className="space-y-4 text-xs text-muted-foreground">
                <p className="font-medium text-foreground">Recommended build order based on impact × effort × dependencies:</p>

                <div className="p-3 rounded-lg bg-green-50 border border-green-100">
                  <p className="font-semibold text-green-800 mb-2">🥇 Tier 1 — Build Now (Weeks 1-2)</p>
                  <div className="space-y-1">
                    <p>1. <strong>p1-triggers-cron</strong> — Behavioral Trigger Scheduler (Low effort, Critical impact)</p>
                    <p className="ml-4 text-green-700">→ Unlocks the entire trigger engine for background operation. Currently triggers only fire during user sessions.</p>
                    <p>2. <strong>p1-market-scan-cron</strong> — Market Intelligence Scanner (Low effort, High impact)</p>
                    <p className="ml-4 text-green-700">→ Turns static /market-intelligence into a live, updating competitive intelligence feed.</p>
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-violet-50 border border-violet-100">
                  <p className="font-semibold text-violet-800 mb-2">🥈 Tier 2 — Build Next (Weeks 3-5)</p>
                  <div className="space-y-1">
                    <p>3. <strong>p2-personalized-daily-3</strong> — AI Personalized Moves (Medium effort, High impact)</p>
                    <p className="ml-4 text-violet-700">→ Biggest engagement lever. Personalized moves ↔ higher completion ↔ better retention.</p>
                    <p>4. <strong>p2-pipeline-drip-sequences</strong> — Referral Drip Automation (Medium effort, High impact)</p>
                    <p className="ml-4 text-violet-700">→ Automates the referral nurture process that most users skip manually.</p>
                    <p>5. <strong>p5-pt-profile-optimizer</strong> — PT Profile AI (Medium effort, High impact for PT users)</p>
                    <p className="ml-4 text-violet-700">→ Can be accelerated. Existing /psych-today page provides the foundation.</p>
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-amber-50 border border-amber-100">
                  <p className="font-semibold text-amber-800 mb-2">🥉 Tier 3 — Build After (Weeks 6-8)</p>
                  <div className="space-y-1">
                    <p>6. <strong>p2-ai-weekly-insights</strong> — AI Analysis Reports (Medium effort)</p>
                    <p>7. <strong>p2-content-calendar</strong> — Content Planning Automation (Medium effort)</p>
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                  <p className="font-semibold text-slate-700 mb-2">📋 Tier 4 — Future Roadmap</p>
                  <div className="space-y-1">
                    <p>• Phase 4: AI Advisor Chatbot, Cross-Feature Orchestration, Physical Mail, Predictive Insights, SEO Monitor</p>
                    <p>• Phase 5: GBP Auto-Post, Directory NAP Audit, Patient Resources, Intake Optimizer, Credentialing</p>
                    <p>• Phase 6: Micro-Lessons, Case Studies, Journey Map, Spaced Repetition, New Courses, Worksheets</p>
                  </div>
                </div>
              </div>
            ),
          }} />

          <DocSectionCard section={{
            id: 'automation-build-options',
            title: 'Build Options & Technical Approach',
            icon: Settings2,
            badge: 'implementation',
            content: (
              <div className="space-y-4 text-xs text-muted-foreground">
                <div className="p-3 rounded-lg bg-white border">
                  <p className="font-semibold text-foreground mb-2">Option A: Scheduled Tasks (Recommended)</p>
                  <ul className="list-disc list-inside space-y-1">
                    <li>Use Abacus AI daemon/scheduled task infrastructure</li>
                    <li>Each automation = 1 daemon with access to the database</li>
                    <li>Can use LLM APIs, email notifications, web search</li>
                    <li>Runs independently of the web app</li>
                    <li><strong>Pros:</strong> No infrastructure to manage, scales automatically, isolated from app crashes</li>
                    <li><strong>Cons:</strong> Minimum 1-hour interval between runs, 5-min minimum delay for first run</li>
                  </ul>
                </div>

                <div className="p-3 rounded-lg bg-white border">
                  <p className="font-semibold text-foreground mb-2">Option B: API-Triggered Workflows</p>
                  <ul className="list-disc list-inside space-y-1">
                    <li>Expose internal API endpoints that can be called by daemons or webhooks</li>
                    <li>Already used by: /api/admin/triggers/evaluate, /api/nudges/evaluate</li>
                    <li><strong>Hybrid approach:</strong> Daemon triggers → API does the work → results stored in DB</li>
                    <li><strong>Best for:</strong> Complex workflows that need access to app-side logic</li>
                  </ul>
                </div>

                <div className="p-3 rounded-lg bg-white border">
                  <p className="font-semibold text-foreground mb-2">Data Flow Pattern</p>
                  <pre className="bg-muted/50 p-2 rounded text-[10px] font-mono overflow-x-auto">{'Daemon Schedule → Fetch User Context → LLM Analysis → Write Results → Notify (optional)'}</pre>
                  <p className="mt-2">All daemons follow the same pattern. The only variables are: which data to fetch, what LLM prompt to use, where to store results, and whether to send a notification.</p>
                </div>

                <div className="p-3 rounded-lg bg-amber-50 border border-amber-100">
                  <p className="font-semibold text-amber-800 mb-2">⚠️ Important Constraints</p>
                  <ul className="list-disc list-inside space-y-1">
                    <li>Daemons run on separate infrastructure — they cannot import app code directly</li>
                    <li>Database access is via direct connection (not through app APIs)</li>
                    <li>LLM calls use the Abacus AI API with the project&apos;s API key</li>
                    <li>Email notifications use the project&apos;s notification system</li>
                    <li>No browser automation available — daemons are script-only</li>
                  </ul>
                </div>
              </div>
            ),
          }} />

          <DocSectionCard section={{
            id: 'pt-automation-system',
            title: 'Psychology Today Automation System',
            icon: Star,
            badge: 'LIVE · 5 nudge rules + dashboard card',
            content: (
              <div className="space-y-4 text-xs text-muted-foreground">
                <div className="p-3 rounded-lg bg-violet-50/80 border border-violet-100">
                  <p className="font-semibold text-violet-800 text-sm mb-2">PT Automation Overview</p>
                  <p>Transforms Psychology Today optimization from a reactive tool into a <strong>proactive system</strong>. Users no longer need to remember to check their PT profile — the system surfaces actions at the right time via nudges, dashboard cards, and daily moves integration.</p>
                </div>

                <div className="space-y-3">
                  <p className="font-semibold text-foreground">Phase 1: Smart Nudge Rules (5 rules)</p>
                  <div className="space-y-2">
                    <div className="p-2 rounded bg-green-50/80 border border-green-100">
                      <p className="font-semibold text-green-800">1. Freshness Aging Alert (pt_freshness_aging)</p>
                      <p><strong>Trigger:</strong> lastPtRefreshAt &gt; 25 days and &lt; 55 days</p>
                      <p><strong>Channel:</strong> In-app nudge banner | <strong>Cooldown:</strong> 7 days</p>
                      <p><strong>CTA:</strong> Links to /psych-today?tab=profile-refresh</p>
                    </div>
                    <div className="p-2 rounded bg-red-50/80 border border-red-100">
                      <p className="font-semibold text-red-800">2. Freshness Stale Emergency (pt_freshness_stale)</p>
                      <p><strong>Trigger:</strong> lastPtRefreshAt &gt; 55 days</p>
                      <p><strong>Channel:</strong> In-app + email (both) | <strong>Priority:</strong> 1 (highest)</p>
                      <p><strong>CTA:</strong> &quot;Fix It Now&quot; → /psych-today?tab=profile-refresh</p>
                    </div>
                    <div className="p-2 rounded bg-violet-50/80 border border-violet-100">
                      <p className="font-semibold text-violet-800">3. Seasonal Refresh Available (pt_seasonal_refresh)</p>
                      <p><strong>Trigger:</strong> New month starts + no seasonal_refresh GeneratedContent this month + user has completed PT course or used tool</p>
                      <p><strong>Channel:</strong> In-app | <strong>Cooldown:</strong> 28 days</p>
                    </div>
                    <div className="p-2 rounded bg-amber-50/80 border border-amber-100">
                      <p className="font-semibold text-amber-800">4. ZIP Rotation Due (pt_zip_rotation_due)</p>
                      <p><strong>Trigger:</strong> lastListingAreaChangedAt &gt; 14 days + user has ZIP codes configured</p>
                      <p><strong>Channel:</strong> In-app | <strong>Cooldown:</strong> 14 days</p>
                    </div>
                    <div className="p-2 rounded bg-purple-50/80 border border-purple-100">
                      <p className="font-semibold text-purple-800">5. Post-Course Activation (pt_course_done_no_tool)</p>
                      <p><strong>Trigger:</strong> Completed psychology-today course but never visited /psych-today</p>
                      <p><strong>Channel:</strong> In-app | <strong>Max fires:</strong> 3 per user</p>
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <p className="font-semibold text-foreground">Phase 2: Dashboard Integration</p>
                  <div className="space-y-2">
                    <div className="p-2 rounded bg-green-50/80 border border-green-100">
                      <p className="font-semibold text-green-800">PT Health Card (Dashboard)</p>
                      <p><strong>Location:</strong> Main dashboard, right column alongside Program Progress</p>
                      <p><strong>Features:</strong></p>
                      <ul className="list-disc list-inside ml-2 space-y-0.5">
                        <li>Health score ring (0-100) weighted: freshness 40pts, ZIPs 20pts, course 20pts, profile URL 10pts, activity 10pts</li>
                        <li>Freshness status badge (Fresh/Aging/Stale/Not Set) with color coding</li>
                        <li>Expandable action items panel with urgency levels (high/medium/low)</li>
                        <li>Direct deep-links to specific PT Optimizer tabs via ?tab= params</li>
                        <li>Course CTA for users who haven&apos;t started the PT course yet</li>
                      </ul>
                    </div>
                    <div className="p-2 rounded bg-green-50/80 border border-green-100">
                      <p className="font-semibold text-green-800">API: /api/pt-automation (GET)</p>
                      <p><strong>Returns:</strong> ptHealthScore, freshnessStatus, daysSinceRefresh, seasonal theme, hasSeasonalRefresh, zipRotationDue, actionItems[]</p>
                      <p><strong>Action items:</strong> Each has id, label, description, urgency, ctaUrl, ctaLabel, completed status</p>
                    </div>
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-slate-50/80 border border-slate-100">
                  <p className="font-semibold text-slate-800 text-sm mb-2">Data Sources</p>
                  <ul className="list-disc list-inside space-y-1">
                    <li><strong>PracticeProfile.lastPtRefreshAt</strong> — freshness tracking timestamp</li>
                    <li><strong>PracticeProfile.lastListingAreaChangedAt</strong> — ZIP rotation tracking</li>
                    <li><strong>PracticeProfile.listingArea1Zip / listingArea2Zip</strong> — current ZIP slots</li>
                    <li><strong>GeneratedContent</strong> (platform: psychology_today, contentType: seasonal_refresh) — seasonal drafts</li>
                    <li><strong>UserCourseProgress</strong> (courseId: psychology-today) — course completion</li>
                    <li><strong>SmartNudge</strong> — nudge delivery and cooldown tracking</li>
                  </ul>
                </div>

                <div className="p-3 rounded-lg bg-violet-50/80 border border-violet-100">
                  <p className="font-semibold text-violet-800 text-sm mb-2">Future Phases (Roadmap)</p>
                  <ul className="list-disc list-inside space-y-1">
                    <li><strong>Phase 3 — PT Intelligence Dashboard:</strong> Freshness timeline, ZIP performance tracker, audit score history, competitive pulse</li>
                    <li><strong>Phase 4 — PT Copilot:</strong> Auto-drafts monthly updates, detects profile changes, sends monthly PT Health Reports, correlates actions with inquiry volume</li>
                  </ul>
                </div>
              </div>
            ),
          }} />

        </TabsContent>

        {/* ============ REFERRAL BUILDER TAB ============ */}
        <TabsContent value="referral-builder" className="mt-4 space-y-3">
          <DocSectionCard section={{
            id: 'rb-architecture',
            title: 'Architecture Overview',
            icon: Code,
            badge: 'Technical',
            content: (
              <div className="space-y-3 text-sm">
                <p>The Referral Builder is a full-featured lightweight CRM designed for PMHNP referral relationship management. It consists of a client-side pipeline UI, multiple API endpoints, and an AI-powered coaching layer.</p>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">Component Architecture</p>
                  <div className="text-xs text-muted-foreground space-y-1">
                    <p>• <strong>referral-builder-client.tsx:</strong> Main pipeline UI with 5 tabs (Pipeline, Discover, List, AI Coach, Cards)</p>
                    <p>• <strong>referral-contact-detail.tsx:</strong> Slide-out Sheet with contact profile, activity timeline, touchpoint logging, health scores</p>
                    <p>• <strong>card-creator.tsx:</strong> Handwritten card integration (Handwrite.io + Thanks.io)</p>
                    <p>• <strong>first-time-experience.tsx:</strong> Empty state onboarding for new users</p>
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">API Routes</p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {[
                      { endpoint: '/api/referral-contacts', method: 'GET/POST', purpose: 'List & create contacts' },
                      { endpoint: '/api/referral-contacts/[id]', method: 'PUT/DELETE', purpose: 'Update & delete contacts' },
                      { endpoint: '/api/referral-contacts/[id]/activity', method: 'GET/POST', purpose: 'Activity timeline & touchpoint logging' },
                      { endpoint: '/api/referral-contacts/stats', method: 'GET', purpose: 'Pipeline analytics & health scores' },
                      { endpoint: '/api/referral-contacts/discover', method: 'POST', purpose: 'AI-powered partner discovery' },
                      { endpoint: '/api/referral-contacts/discover-npi', method: 'POST', purpose: 'NPI Registry real provider discovery' },
                      { endpoint: '/api/referral-contacts/send-outreach', method: 'POST', purpose: 'Send outreach email to contact' },
                      { endpoint: '/api/followup-queue', method: 'GET/POST', purpose: 'Follow-up queue & AI message generation' },
                      { endpoint: '/api/ai-automate (followup_coach)', method: 'POST', purpose: 'AI Follow-Up Coach with draft messages' },
                      { endpoint: '/api/email/stale-contacts', method: 'POST', purpose: 'Stale contact email notifications' },
                    ].map(r => (
                      <div key={r.endpoint} className="p-2 rounded bg-background border text-xs">
                        <code className="text-[10px] text-primary font-mono">{r.method} {r.endpoint}</code>
                        <p className="text-muted-foreground mt-0.5">{r.purpose}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ),
          }} />

          <DocSectionCard section={{
            id: 'rb-pipeline',
            title: 'Pipeline & Stage Management',
            icon: TrendingUp,
            badge: 'Core Feature',
            content: (
              <div className="space-y-3 text-sm">
                <p>The referral pipeline uses a 4-stage Kanban model that mirrors the natural progression of a provider referral relationship.</p>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                  {[
                    { stage: 'To Contact', color: 'bg-slate-100 border-slate-300', desc: 'Identified but no outreach yet' },
                    { stage: 'Contacted', color: 'bg-violet-100 border-violet-300', desc: 'Initial outreach sent (email, call, drop-by)' },
                    { stage: 'Warm', color: 'bg-amber-100 border-amber-300', desc: 'Responding positively, relationship building' },
                    { stage: 'Referring', color: 'bg-green-100 border-green-300', desc: 'Actively sending patient referrals' },
                  ].map(s => (
                    <div key={s.stage} className={`p-2.5 rounded-lg border ${s.color}`}>
                      <p className="font-medium text-xs">{s.stage}</p>
                      <p className="text-[10px] text-muted-foreground mt-0.5">{s.desc}</p>
                    </div>
                  ))}
                </div>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">Stage Advancement</p>
                  <div className="text-xs text-muted-foreground space-y-1">
                    <p>• <strong>Manual:</strong> Users can move contacts between stages via dropdown menu or the contact detail sheet</p>
                    <p>• <strong>Auto-Advance:</strong> When logging a touchpoint with auto-advance enabled, the contact automatically moves to the next stage</p>
                    <p>• <strong>Stage changes</strong> are recorded as ContactActivity entries for timeline tracking</p>
                  </div>
                </div>
              </div>
            ),
          }} />

          <DocSectionCard section={{
            id: 'rb-health-scores',
            title: 'Relationship Health Scores',
            icon: Heart,
            badge: 'Analytics',
            content: (
              <div className="space-y-3 text-sm">
                <p>Every contact receives a dynamic health score (0–100) calculated from multiple signals. Scores are computed server-side in the stats API and displayed as colored indicators throughout the UI.</p>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">Scoring Formula</p>
                  <div className="text-xs text-muted-foreground space-y-1">
                    <p>• <strong>Recency (0–30 pts):</strong> ≤7d=30, ≤14d=20, ≤30d=10, &gt;30d=0</p>
                    <p>• <strong>Touchpoint Count (0–25 pts):</strong> 5 pts per activity, capped at 25</p>
                    <p>• <strong>Stage Progression (0–25 pts):</strong> to_contact=5, contacted=10, warm=20, referring=25</p>
                    <p>• <strong>Contact Info (0–10 pts):</strong> +5 for email, +5 for phone</p>
                    <p>• <strong>Profile Completeness (0–10 pts):</strong> +5 for notes, +5 for practice name</p>
                  </div>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { range: '75\u2013100', label: 'Thriving', color: 'bg-emerald-500', desc: 'Active relationship' },
                    { range: '50\u201374', label: 'Healthy', color: 'bg-violet-500', desc: 'Good engagement' },
                    { range: '25\u201349', label: 'Cooling', color: 'bg-amber-500', desc: 'Needs attention' },
                    { range: '0\u201324', label: 'Cold', color: 'bg-red-500', desc: 'At risk of losing' },
                  ].map(h => (
                    <div key={h.label} className="text-center p-2 rounded-lg bg-background border">
                      <div className={`w-3 h-3 rounded-full ${h.color} mx-auto mb-1`} />
                      <p className="text-xs font-medium">{h.label}</p>
                      <p className="text-[10px] text-muted-foreground">{h.range}</p>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">Health scores are displayed as: colored left border on pipeline cards, dot indicator on list view avatars, and numeric score with label in the contact detail sheet.</p>
              </div>
            ),
          }} />

          <DocSectionCard section={{
            id: 'rb-contact-detail',
            title: 'Contact Detail Sheet',
            icon: FileText,
            badge: 'UX',
            content: (
              <div className="space-y-3 text-sm">
                <p>Clicking any contact card opens a slide-out Sheet panel with full relationship context and quick actions.</p>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">Sheet Sections</p>
                  <div className="text-xs text-muted-foreground space-y-1">
                    <p>• <strong>Header:</strong> Navy gradient with name, practice, specialty, health score badge, stage badge, rating</p>
                    <p>• <strong>Quick Actions:</strong> Copy email, copy phone, log touchpoint</p>
                    <p>• <strong>Log Touchpoint Form:</strong> 8 activity types (email, call, meeting, drop-by, card, text, referral received, note) with optional notes, auto-advance toggle, and follow-up scheduler</p>
                    <p>• <strong>Contact Info:</strong> Email, phone, address display</p>
                    <p>• <strong>Pipeline Stage:</strong> Interactive stage selector — click to change stage instantly</p>
                    <p>• <strong>Follow-Up Status:</strong> Days since last contact + next follow-up countdown (with overdue alerts)</p>
                    <p>• <strong>Notes:</strong> Editable notes section for personal relationship context</p>
                    <p>• <strong>Activity Timeline:</strong> Chronological list of all touchpoints with icons, descriptions, and relative dates</p>
                  </div>
                </div>
              </div>
            ),
          }} />

          <DocSectionCard section={{
            id: 'rb-touchpoint-logging',
            title: 'Touchpoint Logging & Auto-Advance',
            icon: Activity,
            badge: 'Automation',
            content: (
              <div className="space-y-3 text-sm">
                <p>The touchpoint logging system tracks every interaction with a referral contact and optionally auto-advances them through the pipeline.</p>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">Activity Types</p>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-1.5">
                    {[
                      'Email Sent', 'Phone Call', 'Coffee / Meeting', 'Office Drop-By',
                      'Card Sent', 'Text / DM', 'Referral Received', 'General Note',
                    ].map(t => (
                      <div key={t} className="p-1.5 rounded bg-background border text-xs text-center">{t}</div>
                    ))}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">When a Touchpoint is Logged</p>
                  <div className="text-xs text-muted-foreground space-y-1">
                    <p>1. ContactActivity record created with type, description, metadata</p>
                    <p>2. Contact&apos;s lastContactedAt updated to now</p>
                    <p>3. If auto-advance enabled: stage advances one step (to_contact\u2192contacted\u2192warm\u2192referring)</p>
                    <p>4. If follow-up days selected: nextFollowUpAt set to now + N days</p>
                    <p>5. ActionLog created for points (15 pts per touchpoint, category: Referral Building)</p>
                  </div>
                </div>
              </div>
            ),
          }} />

          <DocSectionCard section={{
            id: 'rb-pipeline-stats',
            title: 'Pipeline Analytics & Time Savings',
            icon: BarChart3,
            badge: 'Dashboard',
            content: (
              <div className="space-y-3 text-sm">
                <p>The stats bar at the top of the Referral Builder shows real-time pipeline health metrics.</p>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                  {[
                    { metric: 'Total Contacts', source: 'Count of ReferralContact records' },
                    { metric: 'Needs Follow-Up', source: 'Overdue + never-contacted + stale (14d+)' },
                    { metric: 'Conversion Rate', source: 'Referring / Total \u00d7 100' },
                    { metric: 'Avg Health Score', source: 'Mean of all contact health scores' },
                    { metric: 'Touchpoints/Month', source: 'ContactActivity count this month' },
                    { metric: 'Time Saved', source: 'Activities \u00d7 10 min estimated savings' },
                  ].map(m => (
                    <div key={m.metric} className="p-2 rounded bg-background border text-xs">
                      <p className="font-medium">{m.metric}</p>
                      <p className="text-[10px] text-muted-foreground mt-0.5">{m.source}</p>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">The Time Saved metric estimates 10 minutes saved per AI-assisted touchpoint (message drafting, follow-up scheduling, activity auto-logging).</p>
              </div>
            ),
          }} />

          <DocSectionCard section={{
            id: 'rb-ai-systems',
            title: 'AI Systems (Discovery + Coach + Messages)',
            icon: Sparkles,
            badge: 'LLM',
            content: (
              <div className="space-y-3 text-sm">
                <p>Three AI-powered features assist users throughout the referral journey.</p>
                <div className="space-y-3">
                  {[
                    {
                      title: 'AI Partner Discovery',
                      endpoint: '/api/referral-contacts/discover',
                      desc: 'Uses user\'s ZIP code, specialty, and existing contacts to generate 6 AI-suggested provider types. Returns name, specialty, reason, and outreach tip. One-click add to pipeline.',
                      model: 'claude-sonnet-4-20250514',
                    },
                    {
                      title: 'AI Follow-Up Coach',
                      endpoint: '/api/ai-automate (followup_coach)',
                      desc: 'Analyzes entire pipeline \u2014 contact stages, days since last activity, provider types. Returns prioritized nudges with urgency levels (high/medium/low), specific actions, reasons, and copy-ready draft messages.',
                      model: 'claude-3-5-sonnet (via ai-automate)',
                    },
                    {
                      title: 'Follow-Up Message Generator',
                      endpoint: '/api/followup-queue (generate_message)',
                      desc: 'Generates 2 channel-specific messages per contact: a professional email (with subject line) and a brief text/SMS. Uses contact context, stage, and days since contact.',
                      model: 'claude-3-5-sonnet',
                    },
                  ].map(ai => (
                    <div key={ai.title} className="p-3 rounded-lg bg-muted/50 border">
                      <div className="flex items-center gap-2 mb-1">
                        <p className="font-medium text-xs">{ai.title}</p>
                        <Badge variant="outline" className="text-[9px]">{ai.model}</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">{ai.desc}</p>
                      <code className="text-[10px] text-primary mt-1 block">{ai.endpoint}</code>
                    </div>
                  ))}
                </div>
              </div>
            ),
          }} />

          <DocSectionCard section={{
            id: 'rb-data-model',
            title: 'Data Model & Schema',
            icon: Database,
            badge: 'Database',
            content: (
              <div className="space-y-3 text-sm">
                <p>The referral system uses four interconnected models.</p>
                <div className="space-y-2">
                  {[
                    {
                      model: 'ReferralContact',
                      fields: 'name, email, phone, practiceName, practiceType, specialty, address, city, state, zipCode, placeId, rating, reviewCount, stage, priorityScore, notes, isSample, source, lastContactedAt, nextFollowUpAt, enrolledSequenceId, currentStepIndex',
                      relations: 'belongsTo User, hasMany ContactActivity, hasMany MailCampaign',
                    },
                    {
                      model: 'ContactActivity',
                      fields: 'type (email, phone_call, coffee_meeting, drop_by, card_sent, text_message, referral_received, note, stage_change), description, metadata (JSON)',
                      relations: 'belongsTo ReferralContact',
                    },
                    {
                      model: 'OutreachSequence',
                      fields: 'name, description, steps (JSON), isSystem, isActive',
                      relations: 'belongsTo User (optional for system sequences)',
                    },
                    {
                      model: 'MailCampaign',
                      fields: 'provider, type, status, content, recipientName, recipientAddress, trackingNumber, externalId, cost, submittedAt, mailedAt, deliveredAt',
                      relations: 'belongsTo User, optionallyBelongsTo ReferralContact',
                    },
                  ].map(m => (
                    <div key={m.model} className="p-3 rounded-lg bg-muted/50 border">
                      <p className="font-medium text-xs text-primary">{m.model}</p>
                      <p className="text-[10px] text-muted-foreground mt-1"><strong>Fields:</strong> {m.fields}</p>
                      <p className="text-[10px] text-muted-foreground mt-0.5"><strong>Relations:</strong> {m.relations}</p>
                    </div>
                  ))}
                </div>
              </div>
            ),
          }} />

          <DocSectionCard section={{
            id: 'rb-follow-up-system',
            title: 'Follow-Up Queue & Stale Contact Alerts',
            icon: Clock,
            badge: 'Automation',
            content: (
              <div className="space-y-3 text-sm">
                <p>Two systems work together to prevent referral relationships from going cold.</p>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">Follow-Up Queue (/api/followup-queue)</p>
                  <div className="text-xs text-muted-foreground space-y-1">
                    <p>• <strong>GET:</strong> Returns up to 5 contacts where nextFollowUpAt ≤ now OR lastContactedAt is null</p>
                    <p>• <strong>POST (generate_message):</strong> AI-generates email + text messages for a specific contact</p>
                    <p>• <strong>POST (mark_contacted):</strong> Updates lastContactedAt, sets next follow-up, auto-advances stage, logs ActionLog for points</p>
                    <p>• Excludes contacts already in &apos;referring&apos; stage</p>
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">Stale Contact Emails (/api/email/stale-contacts)</p>
                  <div className="text-xs text-muted-foreground space-y-1">
                    <p>• Endpoint designed to be called by a scheduled task 3x/week</p>
                    <p>• Finds contacts with no activity in 14+ days (not in &apos;referring&apos; stage)</p>
                    <p>• Sends branded HTML email with stale contact table and deep-link to Referral Builder</p>
                    <p>• Respects notification preferences (marketAlerts opt-out)</p>
                    <p>• Uses NOTIF_ID_STALE_CONTACT_REMINDER notification type</p>
                  </div>
                </div>
              </div>
            ),
          }} />

          <DocSectionCard section={{
            id: 'rb-templates',
            title: 'Outreach Templates Library',
            icon: Mail,
            badge: 'Content',
            content: (
              <div className="space-y-3 text-sm">
                <p>7 system-provided outreach templates cover the full referral lifecycle:</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {[
                    { name: 'Referral Introduction Letter', type: 'Letter', stage: 'to_contact' },
                    { name: 'PCP Introduction Email', type: 'Email', stage: 'to_contact' },
                    { name: 'Therapist Partnership Email', type: 'Email', stage: 'to_contact' },
                    { name: 'Follow-Up Email', type: 'Email', stage: 'contacted' },
                    { name: 'Thank You for Referral', type: 'Email', stage: 'referring' },
                    { name: 'Coffee Meeting Invitation', type: 'Email', stage: 'contacted/warm' },
                    { name: 'In-Person Drop-By Checklist', type: 'Checklist', stage: 'any' },
                  ].map(t => (
                    <div key={t.name} className="p-2 rounded bg-background border text-xs flex items-center justify-between">
                      <div>
                        <p className="font-medium">{t.name}</p>
                        <p className="text-[10px] text-muted-foreground">{t.type} • Best for: {t.stage}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">Templates use bracket-style variables like [Provider Name], [Your Name], [City] that users fill in before sending.</p>
              </div>
            ),
          }} />

          <DocSectionCard section={{
            id: 'rb-mobile-ux',
            title: 'Mobile UX & Responsive Design',
            icon: Eye,
            badge: 'Design',
            content: (
              <div className="space-y-3 text-sm">
                <p>The Referral Builder is designed mobile-first with specific responsive breakpoints.</p>
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="font-medium text-xs mb-2">Responsive Behaviors</p>
                  <div className="text-xs text-muted-foreground space-y-1">
                    <p>• <strong>Pipeline board:</strong> 4-column grid on desktop (md:grid-cols-4), stacks to single column on mobile</p>
                    <p>• <strong>Stats bar:</strong> 2-col on mobile, 4-col on tablet, 6-col on desktop. Time saved only visible on lg+</p>
                    <p>• <strong>Contact detail:</strong> Full-width Sheet on mobile (w-full), max-w-lg on desktop (sm:max-w-lg)</p>
                    <p>• <strong>Tabs:</strong> Horizontal scroll with flex-wrap on mobile (w-full sm:w-auto)</p>
                    <p>• <strong>Add dialog:</strong> max-h-[85vh] with overflow-y-auto for small screens</p>
                    <p>• <strong>Touchpoint type grid:</strong> 4-column grid adapts naturally to mobile</p>
                    <p>• <strong>Discovery cards:</strong> Single column on mobile, 2-col on desktop</p>
                  </div>
                </div>
              </div>
            ),
          }} />

          <DocSectionCard section={{
            id: 'rb-roadmap',
            title: 'Enhancement Roadmap',
            icon: Map,
            badge: 'Roadmap',
            content: (
              <div className="space-y-3 text-sm">
                <p>Planned enhancements organized by phase:</p>
                <div className="space-y-2">
                  {[
                    {
                      phase: 'R2 \u2014 Intelligent Outreach Engine',
                      items: [
                        'One-click outreach (AI Coach \u2192 pre-filled email)',
                        'Drip sequence activation (OutreachSequence model)',
                        'Activity auto-logging (card sends, template usage)',
                        'Stale contact email scheduler (wire existing endpoint)',
                      ],
                    },
                    {
                      phase: 'R3 \u2014 Real Provider Discovery',
                      items: [
                        'Google Places integration for real provider data',
                        'NPI Registry cross-reference',
                        'Duplicate detection across pipeline',
                        'Batch CSV import for existing networks',
                      ],
                    },
                    {
                      phase: 'R4 \u2014 Relationship Intelligence',
                      items: [
                        'Closed-loop referral tracking (patients received per provider)',
                        'Predictive conversion scoring',
                        'Signal monitoring (practice changes, new staff)',
                        'Personal touch reminders (birthdays, anniversaries)',
                        'Time savings dashboard with cumulative tracking',
                      ],
                    },
                  ].map(p => (
                    <div key={p.phase} className="p-3 rounded-lg bg-muted/50 border">
                      <p className="font-medium text-xs mb-1.5">{p.phase}</p>
                      <ul className="text-xs text-muted-foreground space-y-0.5">
                        {p.items.map(item => <li key={item}>• {item}</li>)}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            ),
          }} />

          <DocSectionCard section={{
            id: 'rb-metrics',
            title: 'Success Metrics & KPIs',
            icon: BarChart3,
            badge: 'Analytics',
            content: (
              <div className="space-y-3 text-sm">
                <p>Key metrics to track for Referral Builder adoption and effectiveness:</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {[
                    { metric: 'Pipeline Growth', query: 'Count ReferralContact per user over time', target: '5+ contacts in first month' },
                    { metric: 'Stage Conversion', query: 'Ratio of to_contact \u2192 referring progression', target: '20%+ make it to Referring' },
                    { metric: 'Touchpoint Frequency', query: 'Avg ContactActivity per contact per month', target: '2+ touchpoints/contact/month' },
                    { metric: 'AI Coach Usage', query: 'Track followup_coach API calls', target: '3+ sessions/week for active users' },
                    { metric: 'Health Score Avg', query: 'Mean health score across all contacts', target: '50+ average (Healthy)' },
                    { metric: 'Stale Contact Rate', query: '% of contacts with no activity in 14+ days', target: 'Below 30%' },
                    { metric: 'Discovery \u2192 Add Rate', query: 'Discover suggestions clicked Add / total shown', target: '40%+ add rate' },
                    { metric: 'Time Saved', query: 'Sum of estimated time savings', target: '2+ hours/week per active user' },
                  ].map(m => (
                    <div key={m.metric} className="p-2 rounded bg-background border text-xs">
                      <p className="font-medium">{m.metric}</p>
                      <p className="text-[10px] text-muted-foreground">{m.query}</p>
                      <p className="text-[10px] text-emerald-600 mt-0.5">Target: {m.target}</p>
                    </div>
                  ))}
                </div>
              </div>
            ),
          }} />
        </TabsContent>

        {/* ============ WAVE 1 UPGRADES (referral + website) ============ */}
        <TabsContent value="wave1-upgrades" className="mt-4 space-y-3">
          <DocSectionCard section={{ id: 'w1-npi', title: 'NPI Registry Provider Discovery', icon: Shield, badge: 'Wave 1', content: (
            <div className="space-y-3 text-sm">
              <p>Replaces AI-generated fictional provider names with real licensed providers from the <strong>federal NPI Registry</strong> (NPPES).</p>
              <div className="p-3 rounded-lg bg-muted/50 border">
                <p className="font-medium text-xs mb-2">How It Works</p>
                <div className="text-xs text-muted-foreground space-y-1">
                  <p>• Queries <code>https://npiregistry.cms.hhs.gov/api/?version=2.1</code> — free, no API key required</p>
                  <p>• Searches 4 random taxonomy categories in parallel: Clinical Psychologist, LCSW, MFT, Family Medicine, Internal Medicine, Pediatrics, Counselor, OB/GYN</p>
                  <p>• Filters by user&apos;s ZIP code (wildcard match) or state fallback</p>
                  <p>• Deduplicates against existing pipeline contacts by name</p>
                  <p>• Returns up to 12 real providers with NPI number, specialty, phone, city, state</p>
                </div>
              </div>
              <div className="p-3 rounded-lg bg-muted/50 border">
                <p className="font-medium text-xs mb-2">UI Integration</p>
                <div className="text-xs text-muted-foreground space-y-1">
                  <p>• Discover tab now has toggle: <strong>Real Providers (NPI)</strong> | <strong>AI Suggestions</strong></p>
                  <p>• NPI is the default mode — first-visit auto-discovery uses NPI</p>
                  <p>• Each provider card shows name, specialty, city/state, phone, NPI number</p>
                  <p>• One-click &ldquo;Add&rdquo; saves to pipeline with <code>source: &apos;npi_registry&apos;</code> and NPI in notes</p>
                </div>
              </div>
            </div>
          )}} />
          <DocSectionCard section={{ id: 'w1-email', title: 'Send Email from AI Coach', icon: Mail, badge: 'Wave 1', content: (
            <div className="space-y-3 text-sm">
              <p>Adds a &ldquo;Send Email&rdquo; button alongside the existing &ldquo;Copy&rdquo; button on every AI Coach nudge card.</p>
              <div className="p-3 rounded-lg bg-muted/50 border">
                <p className="font-medium text-xs mb-2">Flow</p>
                <div className="text-xs text-muted-foreground space-y-1">
                  <p>1. AI Coach generates follow-up nudges with draft messages</p>
                  <p>2. User clicks envelope icon → email dialog opens pre-filled with draft message</p>
                  <p>3. User can edit subject, message, and enter recipient email (pre-filled if contact has email on file)</p>
                  <p>4. Sends via <code>/api/referral-contacts/send-outreach</code> using notification email infrastructure</p>
                  <p>5. Contact stage auto-advances to &ldquo;contacted&rdquo; if currently &ldquo;to_contact&rdquo;</p>
                  <p>6. Activity note appended with send date</p>
                </div>
              </div>
              <div className="p-3 rounded-lg bg-muted/50 border">
                <p className="font-medium text-xs mb-2">Notification ID</p>
                <p className="text-xs text-muted-foreground"><code>NOTIF_ID_REFERRAL_OUTREACH_EMAIL</code> — registered as USER type notification</p>
              </div>
            </div>
          )}} />
          <DocSectionCard section={{ id: 'w1-preview', title: 'Website Builder: Live Split-Screen Preview', icon: Eye, badge: 'Wave 1', content: (
            <div className="space-y-3 text-sm">
              <p>Complete rewrite of the website builder editor with real-time iframe preview and section management.</p>
              <div className="p-3 rounded-lg bg-muted/50 border">
                <p className="font-medium text-xs mb-2">New Editor Layout</p>
                <div className="text-xs text-muted-foreground space-y-1">
                  <p>• <strong>Split-screen:</strong> Editor panel (left, ~45%) + Live iframe preview (right, ~55%)</p>
                  <p>• <strong>Desktop/Mobile toggle:</strong> Preview switches between full-width and 390px centered frame</p>
                  <p>• <strong>4-tab editor:</strong> Content, Reviews, Design, Settings</p>
                  <p>• Preview refreshes on every save via cache-busting query parameter</p>
                </div>
              </div>
              <div className="p-3 rounded-lg bg-muted/50 border">
                <p className="font-medium text-xs mb-2">Testimonial Manager (Reviews Tab)</p>
                <div className="text-xs text-muted-foreground space-y-1">
                  <p>• Add/remove testimonials with patient name, quote, and optional condition tag</p>
                  <p>• Stored in <code>WebsiteSettings.testimonials</code> (Json field)</p>
                  <p>• Rendered as star-rated cards with avatar initials in public site</p>
                </div>
              </div>
              <div className="p-3 rounded-lg bg-muted/50 border">
                <p className="font-medium text-xs mb-2">Section Toggle & Reorder (Settings Tab)</p>
                <div className="text-xs text-muted-foreground space-y-1">
                  <p>• 8 sections: Hero, Credentials, About, Services, Testimonials, Insurance, FAQ, Contact</p>
                  <p>• Toggle sections on/off with switches (Hero and Contact are required/locked)</p>
                  <p>• Reorder with up/down arrows</p>
                  <p>• Stored in <code>WebsiteSettings.enabledSections</code> (String[] field)</p>
                  <p>• Public site renders sections in the order specified by enabledSections array</p>
                </div>
              </div>
            </div>
          )}} />
        </TabsContent>

        {/* ============ WAVE 2 FEATURES TAB ============ */}
        <TabsContent value="wave2-features" className="mt-4 space-y-3">
          <DocSectionCard section={{ id: 'w2-templates', title: 'Template Gallery for Website Builder', icon: Palette, badge: 'Wave 2', content: (
            <div className="space-y-3 text-sm">
              <p>5 industry-specific website templates that pre-configure content, FAQs, testimonials, theme, and color scheme with one click.</p>
              <div className="bg-muted/50 rounded-lg p-3">
                <p className="font-medium text-xs mb-2">Available Templates:</p>
                <div className="space-y-1 text-xs text-muted-foreground">
                  <p>• <strong>Anxiety & Depression Specialist</strong> — Warm theme, green color, includes MAT FAQ</p>
                  <p>• <strong>Child & Adolescent Specialist</strong> — Modern theme, blue color, family-centered content</p>
                  <p>• <strong>Telehealth-First Practice</strong> — Minimal theme, navy color, virtual-care focused</p>
                  <p>• <strong>General Psychiatry Practice</strong> — Professional theme, dark blue, broad-spectrum</p>
                  <p>• <strong>Substance Use & Recovery</strong> — Warm theme, purple, MAT and dual-diagnosis</p>
                </div>
              </div>
              <div className="bg-muted/50 rounded-lg p-3">
                <p className="font-medium text-xs mb-2">How It Works:</p>
                <div className="space-y-1 text-xs text-muted-foreground">
                  <p>• Click "Templates" button in Website Builder header</p>
                  <p>• Browse cards with category badges and theme indicators</p>
                  <p>• One-click apply fills all content fields, FAQs, testimonials, theme, and color</p>
                  <p>• All content fully editable after applying — template is a starting point</p>
                </div>
              </div>
              <div className="bg-muted/50 rounded-lg p-3">
                <p className="font-medium text-xs mb-2">Technical:</p>
                <div className="space-y-1 text-xs text-muted-foreground">
                  <p>• Template data in <code>lib/website-templates.ts</code></p>
                  <p>• Applied via <code>applyTemplate()</code> in WebsiteBuilderClient</p>
                  <p>• No schema changes — uses existing WebsiteSettings fields</p>
                </div>
              </div>
            </div>
          )}} />

          <DocSectionCard section={{ id: 'w2-referral-tracking', title: 'Referral Received Tracking', icon: UserCheck, badge: 'Wave 2', content: (
            <div className="space-y-3 text-sm">
              <p>Tracks inbound referrals on "referring" stage contacts — who sent patients, when, and how many total.</p>
              <div className="bg-muted/50 rounded-lg p-3">
                <p className="font-medium text-xs mb-2">Features:</p>
                <div className="space-y-1 text-xs text-muted-foreground">
                  <p>• <strong>"Referrals In" stat card</strong> — Green-highlighted card in pipeline dashboard showing total referrals received</p>
                  <p>• <strong>Per-contact tracking</strong> — Each referral logged via existing "Referral Received" activity type in contact detail</p>
                  <p>• <strong>Network Map integration</strong> — Green badges on edges show referral count per contact</p>
                  <p>• <strong>Stats API</strong> — Returns <code>totalReferralsReceived</code> and <code>referralsByContact</code> breakdown</p>
                </div>
              </div>
              <div className="bg-muted/50 rounded-lg p-3">
                <p className="font-medium text-xs mb-2">Technical:</p>
                <div className="space-y-1 text-xs text-muted-foreground">
                  <p>• Uses existing <code>ContactActivity</code> model with <code>type: 'referral_received'</code></p>
                  <p>• Stats aggregation in <code>/api/referral-contacts/stats</code></p>
                  <p>• No schema changes — leverages existing activity system</p>
                </div>
              </div>
            </div>
          )}} />

          <DocSectionCard section={{ id: 'w2-booking', title: 'Booking Widget Embed', icon: Calendar, badge: 'Wave 2', content: (
            <div className="space-y-3 text-sm">
              <p>Embed any third-party booking link (Calendly, Acuity, SimplePractice) into the practice website with a dedicated section and nav button.</p>
              <div className="bg-muted/50 rounded-lg p-3">
                <p className="font-medium text-xs mb-2">Setup:</p>
                <div className="space-y-1 text-xs text-muted-foreground">
                  <p>• Paste booking URL in Content tab → Booking Link field</p>
                  <p>• Enable "Book Appointment" section in Design → Page Sections</p>
                  <p>• Booking button automatically appears in public site navigation</p>
                </div>
              </div>
              <div className="bg-muted/50 rounded-lg p-3">
                <p className="font-medium text-xs mb-2">Technical:</p>
                <div className="space-y-1 text-xs text-muted-foreground">
                  <p>• New <code>bookingUrl</code> field on WebsiteSettings model</p>
                  <p>• Falls back to <code>PracticeProfile.bookingLink</code> if no custom URL set</p>
                  <p>• Public site renders "Schedule Now" CTA with redirect to booking platform</p>
                </div>
              </div>
            </div>
          )}} />

          <DocSectionCard section={{ id: 'w2-service-pages', title: 'Service-Specific Pages', icon: Globe, badge: 'Wave 2', content: (
            <div className="space-y-3 text-sm">
              <p>Multi-page websites where each service gets its own SEO-optimized page with a unique URL, hero, content, and cross-links.</p>
              <div className="bg-muted/50 rounded-lg p-3">
                <p className="font-medium text-xs mb-2">Features:</p>
                <div className="space-y-1 text-xs text-muted-foreground">
                  <p>• <strong>New "Pages" tab</strong> in Website Builder for managing service pages</p>
                  <p>• <strong>Per-page URL</strong> — e.g., <code>/practice/your-slug/anxiety-treatment</code></p>
                  <p>• <strong>SEO fields</strong> — Custom title and meta description per page</p>
                  <p>• <strong>Navigation links</strong> — Service pages appear in public site nav bar</p>
                  <p>• <strong>Cross-linking</strong> — Each service page shows links to other services</p>
                  <p>• <strong>Publish/draft control</strong> — Toggle individual pages on/off</p>
                </div>
              </div>
              <div className="bg-muted/50 rounded-lg p-3">
                <p className="font-medium text-xs mb-2">Technical:</p>
                <div className="space-y-1 text-xs text-muted-foreground">
                  <p>• New <code>ServicePage</code> model linked to WebsiteSettings</p>
                  <p>• API: <code>/api/service-pages</code> — full CRUD (GET, POST, PUT, DELETE)</p>
                  <p>• Route: <code>/practice/[slug]/[serviceSlug]</code> with SSR metadata</p>
                  <p>• Component: <code>service-page-view.tsx</code> with nav, breadcrumb, hero, content, CTA</p>
                </div>
              </div>
            </div>
          )}} />

          <DocSectionCard section={{ id: 'w2-network-map', title: 'Network Map Visualization', icon: Activity, badge: 'Wave 2', content: (
            <div className="space-y-3 text-sm">
              <p>Interactive force-directed network graph showing all referral relationships, pipeline stages, and referral flow volume.</p>
              <div className="bg-muted/50 rounded-lg p-3">
                <p className="font-medium text-xs mb-2">Features:</p>
                <div className="space-y-1 text-xs text-muted-foreground">
                  <p>• <strong>New "Network" tab</strong> in Referral Builder</p>
                  <p>• <strong>Force-directed layout</strong> — Closer nodes = stronger relationships</p>
                  <p>• <strong>Stage coloring</strong> — Gray (to contact) → Blue (contacted) → Amber (warm) → Green (referring)</p>
                  <p>• <strong>Referral badges</strong> — Green circles on edges showing referral count</p>
                  <p>• <strong>Interactive</strong> — Zoom, pan, and hover tooltips with contact details</p>
                  <p>• <strong>Scaled nodes</strong> — Node size grows with referral volume</p>
                </div>
              </div>
              <div className="bg-muted/50 rounded-lg p-3">
                <p className="font-medium text-xs mb-2">Technical:</p>
                <div className="space-y-1 text-xs text-muted-foreground">
                  <p>• Pure canvas rendering — no external graph library dependency</p>
                  <p>• API: <code>/api/referral-contacts/network</code> — returns nodes + edges</p>
                  <p>• 150-tick force simulation with repulsion, attraction, and damping</p>
                  <p>• Ideal distance varies by stage: referring (100px) → to_contact (240px)</p>
                </div>
              </div>
            </div>
          )}} />
        </TabsContent>

        {/* ============ UX ENHANCEMENTS TAB ============ */}
        {/* ============ WAVE 3 FEATURES TAB ============ */}
        <TabsContent value="wave3-features" className="mt-4 space-y-3">
          <DocSectionCard section={{ id: 'w3-stage-templates', title: 'Stage-Aware Template Integration', icon: FileSignature, badge: 'Wave 3', content: (
            <div className="space-y-3 text-sm">
              <p>Outreach templates automatically surface in the contact detail panel based on the contact's current pipeline stage, pre-filled with their name, specialty, and practice details.</p>
              <div className="bg-muted/50 rounded-lg p-3">
                <p className="font-medium text-xs mb-2">Stage → Template Mapping:</p>
                <ul className="text-xs space-y-1 text-muted-foreground">
                  <li>• <strong>To Contact:</strong> Introduction Email, Phone Script, Drop-By Checklist</li>
                  <li>• <strong>Contacted:</strong> Follow-Up Email, Coffee/Lunch Invite</li>
                  <li>• <strong>Warm:</strong> Coffee/Lunch Invite, Community Intro Post</li>
                  <li>• <strong>Referring:</strong> Thank-You Letter, Holiday Check-In</li>
                </ul>
              </div>
              <div className="bg-muted/50 rounded-lg p-3">
                <p className="font-medium text-xs mb-2">Technical Architecture:</p>
                <ul className="text-xs space-y-1 text-muted-foreground">
                  <li>• Templates fetched from DB via <code>/api/templates?ids=...</code></li>
                  <li>• Variable replacement: contactName, specialty, city, practiceName auto-filled</li>
                  <li>• Send via existing <code>/api/referral-contacts/send-outreach</code> endpoint</li>
                  <li>• Auto-advances stage to "contacted" when sending from "to_contact"</li>
                  <li>• UI in <code>referral-contact-detail.tsx</code> — "Suggested Outreach" section</li>
                </ul>
              </div>
            </div>
          )}} />
          <DocSectionCard section={{ id: 'w3-weekly-digest', title: 'Weekly Referral Digest Email', icon: MailOpen, badge: 'Wave 3', content: (
            <div className="space-y-3 text-sm">
              <p>Every Monday at 11:00 AM ET, all users with pipeline contacts receive a professional digest email summarizing their referral activity for the week.</p>
              <div className="bg-muted/50 rounded-lg p-3">
                <p className="font-medium text-xs mb-2">Email Contents:</p>
                <ul className="text-xs space-y-1 text-muted-foreground">
                  <li>• Contacts needing follow-up (count + top 3 with action links)</li>
                  <li>• New referrals received this week</li>
                  <li>• Pipeline health score (0-100) with color-coded status</li>
                  <li>• Stage breakdown: To Contact → Contacted → Warm → Referring</li>
                  <li>• Weekly touchpoint summary</li>
                  <li>• One-click "Open Your Pipeline" CTA button</li>
                </ul>
              </div>
              <div className="bg-muted/50 rounded-lg p-3">
                <p className="font-medium text-xs mb-2">Technical Architecture:</p>
                <ul className="text-xs space-y-1 text-muted-foreground">
                  <li>• Referral activity is included in the weekly growth digest (<code>/api/jobs/weekly-digest</code>)</li>
                  <li>• The separate referral-digest route was retired to avoid double emails</li>
                </ul>
              </div>
            </div>
          )}} />
        </TabsContent>

        <TabsContent value="ux-enhancements" className="mt-4 space-y-3">
          <DocSectionCard section={{ id: 'nav-reorg', title: 'Navigation Reorg: Journey Groups + Tabbed Hubs', icon: Compass, badge: 'New', content: (
            <div className="space-y-3 text-sm">
              <p className="text-muted-foreground">The sidebar was reorganized from three generic groups (Core / Grow / Track) into six growth-journey groups so tools are grouped by the job they do. Two overlapping tool clusters were also consolidated into tabbed hubs to cut menu clutter. Defined in <code>components/dashboard-shell.tsx</code> (<code>navGroups</code> + <code>getNavForUser</code>).</p>
              <div className="bg-muted/50 rounded-lg p-3">
                <p className="font-medium text-xs mb-2">New sidebar groups:</p>
                <div className="space-y-1 text-xs text-muted-foreground">
                  <p>• <strong>Home</strong> → Daily Moves, Ask the Coach</p>
                  <p>• <strong>Get Found</strong> → PT Optimizer, Website, Community Groups, Market Intel</p>
                  <p>• <strong>Get Referred</strong> → Referral Builder (hub)</p>
                  <p>• <strong>Get Chosen</strong> → Review Booster, AI Bio, Content (hub)</p>
                  <p>• <strong>Grow &amp; Learn</strong> → Analytics, Attribution, Growth Academy, Playbook</p>
                  <p>• <strong>Account</strong> → Roadmap, Settings</p>
                </div>
              </div>
              <div className="bg-muted/50 rounded-lg p-3">
                <p className="font-medium text-xs mb-2">Tabbed hubs (consolidated clusters):</p>
                <div className="space-y-1 text-xs text-muted-foreground">
                  <p>• <strong>Content hub</strong> at <code>/content</code> (<code>components/content-hub-client.tsx</code>): tabs <em>Create Posts</em> (SocialContentClient) / <em>Calendar</em> (ContentCalendarClient) / <em>Templates</em> (TemplatesClient).</p>
                  <p>• <strong>Referral hub</strong> at <code>/referrals</code> (<code>components/referral-hub-client.tsx</code>): tabs <em>Referral Pipeline</em> (ReferralBuilderClient, default) / <em>Follow-Ups</em> (FollowUpSequencesClient) / <em>Referral Cards</em> (CardOrdersClient).</p>
                </div>
              </div>
              <p className="text-xs text-muted-foreground"><strong>Deep links preserved:</strong> the standalone routes (<code>/social-content</code>, <code>/content-calendar</code>, <code>/templates</code>, <code>/card-orders</code>, <code>/follow-up-sequences</code>) still work — dozens of recommendations, nudges and checklist CTAs point at them. Hubs are the canonical entry points; each hub reads <code>?tab=</code> for direct linking (e.g. <code>/content?tab=templates</code>, <code>/referrals?tab=cards</code>) and lazily mounts only the active tab's client. Feature gating is preserved by wrapping each tab in <code>&lt;GatedPage&gt;</code>. Command palette (⌘K) lists both the hubs and their individual tabs so nothing is hidden.</p>
              <p className="text-xs text-muted-foreground"><strong>Also in this round:</strong> Growth Advisor renamed to <strong>Ask the Coach</strong> and Growth Guide renamed to <strong>Playbook</strong> (display labels only; routes <code>/growth-advisor</code> and <code>/growth-guide</code> unchanged). The dashboard progress meter is now a single channel-aware <strong>Practice Growth Score</strong> (Foundation 20 + 5 Growth Channels 30 + Momentum 25 + Academy 25). Ten tool pages gained a dismissible <strong>ToolEducationPanel</strong> (<code>components/tool-education-panel.tsx</code>) explaining what each tool does and why it matters.</p>
            </div>
          )}} />

          <DocSectionCard section={{ id: 'universal-tours', title: 'Universal Feature Tours (13 Total)', icon: Sparkles, badge: 'Live', content: (
            <div className="space-y-3 text-sm">
              <p className="text-muted-foreground">Every feature page now has a 3-step guided tour that auto-shows on first visit. Tours are stored in <code>components/feature-tour.tsx</code> under the <code>TOURS</code> config object.</p>
              <div className="bg-muted/50 rounded-lg p-3">
                <p className="font-medium text-xs mb-2">Tour IDs (13 total):</p>
                <div className="grid grid-cols-2 gap-1 text-xs text-muted-foreground">
                  <span>• referrals</span><span>• card-orders</span>
                  <span>• reviews</span><span>• analytics</span>
                  <span>• community-groups</span><span>• social-content</span>
                  <span>• psych-today (NEW)</span><span>• bio-generator (NEW)</span>
                  <span>• website-builder (NEW)</span><span>• daily-moves (NEW)</span>
                  <span>• market-intel (NEW)</span><span>• templates (NEW)</span>
                  <span>• growth-guide (NEW)</span>
                </div>
              </div>
              <p className="text-xs text-muted-foreground"><strong>Pattern:</strong> Each tour has 3 steps with icon, title, description, and a CTA button. Completion state is saved to localStorage via <code>feature_tour_[tourId]_completed</code>. Users can replay via <code>TourReplayButton</code>.</p>
            </div>
          )}} />

          <DocSectionCard section={{ id: 'goal-bridges', title: 'Goal-to-Destination Bridge Banners', icon: Target, badge: 'Live', content: (
            <div className="space-y-3 text-sm">
              <p className="text-muted-foreground">When users complete onboarding, they choose a primary goal (referrals, visibility, patients, brand). Bridge banners appear on first visit to the goal's destination page.</p>
              <div className="bg-muted/50 rounded-lg p-3">
                <p className="font-medium text-xs mb-2">Goal → Destination → Banner:</p>
                <div className="space-y-1 text-xs text-muted-foreground">
                  <p>• <strong>referrals</strong> → /referrals → Emerald banner ("Welcome to your Referral Builder!")</p>
                  <p>• <strong>visibility</strong> → /psych-today → Amber banner ("You chose visibility as your goal")</p>
                  <p>• <strong>brand</strong> → /bio-generator → Purple banner ("Building your brand starts here!")</p>
                  <p>• <strong>patients</strong> → /dashboard → FirstSessionGuide handles this</p>
                </div>
              </div>
              <p className="text-xs text-muted-foreground"><strong>Logic:</strong> Checks <code>session.user.preferredGoal</code> and <code>localStorage.[feature]_visited</code>. Shows only once per user per feature.</p>
            </div>
          )}} />

          <DocSectionCard section={{ id: 'first-time-exp', title: 'FirstTimeExperience Empty States', icon: Star, badge: 'Live', content: (
            <div className="space-y-3 text-sm">
              <p className="text-muted-foreground">Rich first-run experience cards that replace blank screens with guided CTAs, social proof, and quick-step overviews.</p>
              <div className="bg-muted/50 rounded-lg p-3">
                <p className="font-medium text-xs mb-2">Features with FirstTimeExperience:</p>
                <div className="space-y-1 text-xs text-muted-foreground">
                  <p>• <strong>Bio Generator:</strong> Platform/tone/SEO quick steps, 30-second time estimate</p>
                  <p>• <strong>Website Builder:</strong> AI content CTA, theme/publish steps, 5-minute estimate</p>
                  <p>• <strong>Market Intelligence:</strong> ZIP entry prompt, demographics/opportunity/competitor steps</p>
                  <p>• <strong>Referral Builder:</strong> Pipeline management quick steps (existing)</p>
                </div>
              </div>
              <p className="text-xs text-muted-foreground"><strong>Component:</strong> <code>components/first-time-experience.tsx</code> — accepts icon, title, description, social proof stat, CTA, quick steps array, tips, and time estimate.</p>
            </div>
          )}} />

          <DocSectionCard section={{ id: 'visibility-dash', title: 'Visibility Dashboard (Channel Strategy)', icon: Eye, badge: 'Live', content: (
            <div className="space-y-3 text-sm">
              <p className="text-muted-foreground">A cross-channel status card on the Dashboard that shows the user's "visibility stack" — Psychology Today, Google Business, Website, and Bio — with activation status for each.</p>
              <div className="bg-muted/50 rounded-lg p-3">
                <p className="font-medium text-xs mb-2">Channels tracked:</p>
                <div className="space-y-1 text-xs text-muted-foreground">
                  <p>• Psychology Today → <code>pt_profile_optimized</code> milestone</p>
                  <p>• Google Business → <code>first_gbp_post</code> milestone</p>
                  <p>• Practice Website → <code>website_published</code> milestone</p>
                  <p>• Professional Bio → <code>first_bio_generated</code> milestone</p>
                </div>
              </div>
              <p className="text-xs text-muted-foreground"><strong>Research basis:</strong> "Visibility stack" approach recommended by practice marketing consultants. Practices with 3+ active channels see 5× more patient inquiries. Auto-dismisses when all channels are active.</p>
            </div>
          )}} />

          <DocSectionCard section={{ id: 'mobile-fixes', title: 'Mobile Responsiveness Fixes', icon: Globe, badge: 'Live', content: (
            <div className="space-y-3 text-sm">
              <p className="text-muted-foreground">Critical mobile UX fixes identified during comprehensive audit.</p>
              <div className="bg-muted/50 rounded-lg p-3">
                <p className="font-medium text-xs mb-2">Fixes applied:</p>
                <div className="space-y-1 text-xs text-muted-foreground">
                  <p>• <strong>Roadmap (12 tabs):</strong> Added <code>overflow-x-auto flex-nowrap</code> for horizontal scrolling on mobile</p>
                  <p>• <strong>Psychology Today (7 tabs):</strong> Added <code>h-auto gap-0.5 p-1</code> for clean wrapping</p>
                  <p>• <strong>Bio Generator:</strong> Added <code>md:grid-cols-2</code> intermediate breakpoint (was jumping 1→3 columns)</p>
                  <p>• <strong>Touch targets:</strong> All tab triggers use <code>text-xs sm:text-sm</code> with adequate padding</p>
                </div>
              </div>
              <p className="text-xs text-muted-foreground"><strong>Standards:</strong> Apple 44×44px / Google 48×48dp minimum touch targets. Progressive disclosure on mobile — high-level KPIs first, drill-down on tap.</p>
            </div>
          )}} />

          <DocSectionCard section={{ id: 'ux-audit-findings', title: 'Comprehensive UX Audit Findings', icon: Activity, badge: 'Reference', content: (
            <div className="space-y-3 text-sm">
              <p className="text-muted-foreground">Full audit results from competitor research and mobile-first SaaS best practices analysis.</p>
              <div className="bg-muted/50 rounded-lg p-3">
                <p className="font-medium text-xs mb-2">Feature Maturity Tiers:</p>
                <div className="space-y-1 text-xs text-muted-foreground">
                  <p className="text-green-600">• <strong>Tier 1 (Full Experience):</strong> Referrals, Card Orders, Reviews, Social Content, Community Groups, GBP Posts, Analytics, Daily Moves, Bio Generator, Website Builder, Market Intel</p>
                  <p className="text-violet-600">• <strong>Tier 2 (Tour only):</strong> Templates, Growth Guide</p>
                </div>
              </div>
              <div className="bg-muted/50 rounded-lg p-3">
                <p className="font-medium text-xs mb-2">Competitor Research Highlights:</p>
                <div className="space-y-1 text-xs text-muted-foreground">
                  <p>• <strong>SimplePractice:</strong> Market leader for solo practitioners, mobile-first, AI note-taking</p>
                  <p>• <strong>Salesflare:</strong> 100% mobile feature parity, bottom navigation for top 4-5 features</p>
                  <p>• <strong>Industry standard:</strong> Time-to-First-Value (TTFV) within 60 seconds of reaching any feature</p>
                  <p>• <strong>"Visibility stack":</strong> PT + GBP + Website + Bio = multi-channel patient discovery strategy</p>
                  <p>• <strong>Progressive disclosure:</strong> Show KPIs first, drill-down on demand, 3-layer dashboard design</p>
                </div>
              </div>
            </div>
          )}} />
        </TabsContent>
      </Tabs>
    </div>
  );
}