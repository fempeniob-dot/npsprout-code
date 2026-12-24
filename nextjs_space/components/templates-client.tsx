'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  FileText, Copy, CheckCircle2, Mail, Phone, Printer,
  HandHeart, Search, Users, Star, MessageSquare, Wand2, Loader2, Sparkles
} from 'lucide-react';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { FeatureTour } from '@/components/feature-tour';
import { FirstTimeExperience } from '@/components/first-time-experience';
import { CoachTour, GuideMeButton } from '@/components/coach-tour';

interface TemplateItem {
  id: string;
  name: string;
  category: string;
  type: string;
  subject: string | null;
  content: string;
  variables: string[];
  isSystem: boolean;
}

const BUILT_IN_TEMPLATES: TemplateItem[] = [
  {
    id: 'bi_intro_letter',
    name: 'Referral Introduction Letter',
    category: 'letter',
    type: 'outreach',
    subject: null,
    content: `Dear [Provider Name],\n\nI am writing to introduce myself as a new resource in our shared community. My name is [Your Name], and I am a board-certified Psychiatric Mental Health Nurse Practitioner (PMHNP-BC) serving [City/State].\n\nI specialize in:\n\u2022 [Specialty 1]\n\u2022 [Specialty 2]\n\u2022 [Specialty 3]\n\nMany of your patients may benefit from psychiatric evaluation, medication management, or ongoing psychiatric follow-up. I would be honored to serve as a trusted referral partner for your practice.\n\nI accept [insurance plans] and can typically see new patients within [timeframe].\n\nI\u2019ve enclosed my business card for your reference. Please don\u2019t hesitate to reach out if you\u2019d like to discuss how we might collaborate on patient care.\n\nWarm regards,\n[Your Name], PMHNP-BC\n[Practice Name]\n[Phone] | [Email]\n[Website]`,
    variables: ['Provider Name', 'Your Name', 'City/State', 'Specialty 1-3', 'insurance plans', 'timeframe', 'Practice Name', 'Phone', 'Email', 'Website'],
    isSystem: true,
  },
  {
    id: 'bi_pcp_intro',
    name: 'PCP Introduction Email',
    category: 'email',
    type: 'outreach',
    subject: 'Connecting to Collaborate on Patient Mental Health Care',
    content: `Dear Dr. [Name],\n\nI hope this message finds you well. My name is [Your Name], and I am a Psychiatric Mental Health Nurse Practitioner practicing in [City].\n\nI\u2019m reaching out because I know that primary care providers often encounter patients with mental health needs\u2014anxiety, depression, ADHD, insomnia\u2014that could benefit from psychiatric specialist support.\n\nI\u2019d love to be a resource for your practice. I offer:\n\u2022 Comprehensive psychiatric evaluations\n\u2022 Medication management (including complex polypharmacy)\n\u2022 Timely communication\u2014I send reports back after every visit\n\u2022 [Telehealth/In-person] availability\n\nI accept [insurances] and can typically see referred patients within [timeframe].\n\nWould you be open to a brief call or coffee to discuss how we might work together?\n\nBest regards,\n[Your Name], PMHNP-BC\n[Phone] | [Email]`,
    variables: ['Name', 'Your Name', 'City', 'insurances', 'timeframe', 'Phone', 'Email'],
    isSystem: true,
  },
  {
    id: 'bi_therapist_intro',
    name: 'Therapist Partnership Email',
    category: 'email',
    type: 'outreach',
    subject: 'Referral Partnership Opportunity \u2014 PMHNP',
    content: `Hi [Name],\n\nI\u2019m [Your Name], a PMHNP-BC in [City]. I came across your practice and I think we could be a great fit for referral collaboration.\n\nMany of your therapy clients may also benefit from medication management for conditions like anxiety, depression, ADHD, or bipolar disorder. I love working alongside therapists\u2014I believe the combination of therapy and medication management leads to the best outcomes.\n\nWhat I bring to the partnership:\n\u2022 Fast communication\u2014I\u2019ll send you updates after each appointment\n\u2022 Flexible scheduling including evenings\n\u2022 [Telehealth/in-person] options\n\u2022 I accept [insurances]\n\nI\u2019d love to grab coffee or hop on a quick call to see how we can help each other\u2019s clients. Would you be open to that?\n\nWarmly,\n[Your Name]\n[Practice Name]\n[Phone] | [Email]`,
    variables: ['Name', 'Your Name', 'City', 'insurances', 'Practice Name', 'Phone', 'Email'],
    isSystem: true,
  },
  {
    id: 'bi_follow_up_1',
    name: 'Follow-Up Email (1st)',
    category: 'email',
    type: 'follow-up',
    subject: 'Following Up \u2014 Referral Partnership',
    content: `Hi [Name],\n\nI wanted to follow up on my previous message about establishing a referral partnership between our practices.\n\nAs a reminder, I\u2019m a PMHNP-BC specializing in [specialties]. I\u2019m currently accepting new patients and have [availability details].\n\nI understand you\u2019re busy\u2014even a quick 10-minute call would be great. Or if you prefer, I\u2019m happy to just be on your referral list for when the right patient comes along.\n\nBest,\n[Your Name]\n[Practice Name]`,
    variables: ['Name', 'Your Name', 'specialties', 'availability details', 'Practice Name'],
    isSystem: true,
  },
  {
    id: 'bi_follow_up_2',
    name: 'Follow-Up Email (2nd)',
    category: 'email',
    type: 'follow-up',
    subject: 'Quick Check-In \u2014 [Your Name], PMHNP',
    content: `Hi [Name],\n\nJust a quick check-in. I\u2019m still very much interested in collaborating and wanted to share some availability updates:\n\n\u2022 I currently have openings for [availability]\n\u2022 Average wait time for new patients: [timeframe]\n\nIf any of your clients are looking for psychiatric medication management, I\u2019d be happy to help. No pressure at all\u2014just wanted to make sure you know I\u2019m here as a resource.\n\nHope you\u2019re having a great week!\n\n[Your Name]`,
    variables: ['Name', 'Your Name', 'availability', 'timeframe'],
    isSystem: true,
  },
  {
    id: 'bi_thank_you',
    name: 'Thank You for Referral',
    category: 'email',
    type: 'thank-you',
    subject: 'Thank You for the Referral!',
    content: `Hi [Name],\n\nI wanted to personally thank you for referring [Patient First Name] to my practice. I saw them on [date] and we\u2019ve begun [general treatment approach\u2014no PHI].\n\nI\u2019ll be sending you periodic updates (with patient consent) so we can coordinate care effectively.\n\nI truly appreciate your trust, and I\u2019m always here if any other patients need psychiatric support.\n\nWarm regards,\n[Your Name]\n[Practice Name]`,
    variables: ['Name', 'Patient First Name', 'date', 'treatment approach', 'Your Name', 'Practice Name'],
    isSystem: true,
  },
  {
    id: 'bi_coffee_invite',
    name: 'Coffee Meeting Invitation',
    category: 'email',
    type: 'outreach',
    subject: 'Coffee on Me? \u2014 Connecting Local Providers',
    content: `Hi [Name],\n\nI\u2019m [Your Name], a PMHNP in [area]. I\u2019m building relationships with local providers and would love to buy you coffee and chat about how we might collaborate.\n\nI promise it\u2019s low-key\u2014just a conversation about our respective practices and where we might help each other\u2019s clients.\n\nWould you be free for 20 minutes sometime in the next couple weeks? I\u2019m flexible on timing and happy to come to your area.\n\n[Your Name]\n[Phone]`,
    variables: ['Name', 'Your Name', 'area', 'Phone'],
    isSystem: true,
  },
  {
    id: 'bi_drop_by_checklist',
    name: 'In-Person Drop-By Checklist',
    category: 'checklist',
    type: 'outreach',
    subject: null,
    content: `IN-PERSON DROP-BY CHECKLIST\n\n\u2610 Dress professionally but approachably\n\u2610 Bring business cards (5-10 per stop)\n\u2610 Bring a small treat (donuts, cookies\u2014office staff remember this!)\n\u2610 Have a brief intro prepared (30 seconds max)\n\u2610 Ask to speak with the provider or leave cards with receptionist\n\u2610 Leave a brief introduction letter\n\u2610 Note the receptionist\u2019s name (they\u2019re the gatekeeper!)\n\nSCRIPT FOR RECEPTIONIST:\n"Hi, my name is [Your Name] and I\u2019m a psychiatric nurse practitioner in the area. I brought some [treats] for your office and wanted to leave my information in case Dr. [Name] ever has patients who need psychiatric services. Could I leave a few cards?"\n\nAFTER THE VISIT:\n\u2610 Log the visit in your pipeline\n\u2610 Send a follow-up email within 24 hours\n\u2610 Schedule next follow-up in 2-4 weeks`,
    variables: ['Your Name', 'Name'],
    isSystem: true,
  },
  {
    id: 'bi_review_request',
    name: 'Google Review Request',
    category: 'email',
    type: 'engagement',
    subject: 'Quick Favor \u2014 Would You Share Your Experience?',
    content: `Hi [Patient Name],\n\nThank you for choosing [Practice Name] for your care. It\u2019s been a pleasure working with you.\n\nIf you\u2019ve had a positive experience, I\u2019d be so grateful if you could leave a brief review on Google. It helps other people in our community find the mental health care they need.\n\nHere\u2019s the direct link: [Google Review Link]\n\nNo pressure at all\u2014and thank you for trusting me with your care.\n\nWarmly,\n[Your Name]\n\nP.S. Please remember not to include any personal health details in your review.`,
    variables: ['Patient Name', 'Practice Name', 'Google Review Link', 'Your Name'],
    isSystem: true,
  },
];

const CATEGORY_CONFIG: Record<string, { label: string; icon: any; color: string }> = {
  email: { label: 'Email Templates', icon: Mail, color: 'text-blue-600' },
  letter: { label: 'Letters & Print', icon: Printer, color: 'text-purple-600' },
  checklist: { label: 'Checklists & Scripts', icon: FileText, color: 'text-green-600' },
};

const TYPE_CONFIG: Record<string, { label: string; color: string }> = {
  outreach: { label: 'Outreach', color: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-400' },
  'follow-up': { label: 'Follow-Up', color: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400' },
  'thank-you': { label: 'Thank You', color: 'bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-400' },
  engagement: { label: 'Engagement', color: 'bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-400' },
  patient: { label: 'Patient', color: 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-400' },
  content: { label: 'Content', color: 'bg-teal-100 text-teal-700 dark:bg-teal-950 dark:text-teal-400' },
  letter: { label: 'Letter', color: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-400' },
  script: { label: 'Script', color: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-950 dark:text-cyan-400' },
  checklist: { label: 'Checklist', color: 'bg-lime-100 text-lime-700 dark:bg-lime-950 dark:text-lime-400' },
  social: { label: 'Social', color: 'bg-pink-100 text-pink-700 dark:bg-pink-950 dark:text-pink-400' },
};

export function TemplatesClient() {
  const [dbTemplates, setDbTemplates] = useState<TemplateItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [fillingId, setFillingId] = useState<string | null>(null);
  const [filledContent, setFilledContent] = useState<Record<string, string>>({});
  const [recipientName, setRecipientName] = useState('');

  const fetchTemplates = useCallback(async () => {
    try {
      const res = await fetch('/api/templates');
      if (res.ok) {
        const data = await res.json();
        setDbTemplates(data?.templates ?? []);
      }
    } catch {
      // silent
    }
  }, []);

  useEffect(() => { fetchTemplates(); }, [fetchTemplates]);

  const allTemplates = [...BUILT_IN_TEMPLATES, ...dbTemplates.filter(t => !BUILT_IN_TEMPLATES.some(b => b.id === t.id))];

  const filteredTemplates = allTemplates.filter(t => {
    const matchesSearch = !searchQuery || t.name.toLowerCase().includes(searchQuery.toLowerCase()) || t.content.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = activeCategory === 'all' || t.category === activeCategory;
    return matchesSearch && matchesCategory;
  });

  const autoFillTemplate = async (template: TemplateItem) => {
    setFillingId(template.id);
    try {
      const res = await fetch('/api/ai-automate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'autofill_template',
          content: template.content,
          recipientName: recipientName || '',
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setFilledContent({ ...filledContent, [template.id]: data?.filled || template.content });
        setExpandedId(template.id);
        toast.success('Template auto-filled with your profile data!');
      } else {
        toast.error('Auto-fill failed. Please try again.');
      }
    } catch {
      toast.error('Auto-fill failed.');
    } finally {
      setFillingId(null);
    }
  };

  const copyContent = (template: TemplateItem) => {
    const content = filledContent[template.id] || template.content;
    let text = '';
    if (template.subject) text += `Subject: ${template.subject}\n\n`;
    text += content;
    navigator.clipboard.writeText(text);
    setCopiedId(template.id);
    toast.success('Copied to clipboard!');
    setTimeout(() => setCopiedId(null), 2000);
    // Track milestone
    fetch('/api/milestones', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ milestone: 'first_template_used' }),
    }).catch(() => {});
  };

  return (
    <div className="space-y-6">
      <FeatureTour tourId="templates" />

      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight flex items-center gap-2">
            <FileText className="w-6 h-6 text-primary" />
            Template Library
          </h1>
          <p className="text-muted-foreground mt-1">
            Pre-written outreach emails, referral letters, scripts, and checklists. Auto-fill with your profile data or customize manually.
          </p>
        </div>
        <GuideMeButton tourId="templates-use" className="self-start shrink-0" />
        <CoachTour tourId="templates-use" />
      </div>

      {/* AI Auto-fill Banner */}
      <Card data-coach="tp-autofill" className="bg-gradient-to-r from-purple-50 to-blue-50 dark:from-purple-950/20 dark:to-blue-950/20 border-purple-200 dark:border-purple-900">
        <CardContent className="pt-4 pb-4">
          <div className="flex flex-col md:flex-row items-start md:items-center gap-3">
            <div className="flex items-center gap-2 flex-1">
              <Sparkles className="w-5 h-5 text-purple-600 flex-shrink-0" />
              <div>
                <p className="text-sm font-medium text-purple-800 dark:text-purple-300">AI Auto-Fill</p>
                <p className="text-xs text-purple-600 dark:text-purple-400">Click the magic wand on any template to auto-fill your name, specialties, insurance, and contact info from your profile.</p>
              </div>
            </div>
            <div className="flex items-center gap-2 w-full md:w-auto">
              <Input
                placeholder="Recipient name (optional)"
                value={recipientName}
                onChange={(e: any) => setRecipientName(e?.target?.value ?? '')}
                className="text-sm h-9 w-full md:w-48"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Search + Filters */}
      <div data-coach="tp-search" className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search templates..."
            value={searchQuery}
            onChange={(e: any) => setSearchQuery(e?.target?.value ?? '')}
            className="pl-9"
          />
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button variant={activeCategory === 'all' ? 'default' : 'outline'} size="sm" onClick={() => setActiveCategory('all')}>
            All ({allTemplates.length})
          </Button>
          {Object.entries(CATEGORY_CONFIG).map(([key, cfg]) => {
            const count = allTemplates.filter(t => t.category === key).length;
            return (
              <Button key={key} variant={activeCategory === key ? 'default' : 'outline'} size="sm" onClick={() => setActiveCategory(key)}>
                <cfg.icon className="w-3.5 h-3.5 mr-1" /> {cfg.label} ({count})
              </Button>
            );
          })}
        </div>
      </div>

      {/* Template List */}
      <div data-coach="tp-list" className="space-y-3">
        {filteredTemplates.length === 0 ? (
          <Card>
            <CardContent className="pt-8 pb-8 text-center">
              <FileText className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">No templates match your search.</p>
            </CardContent>
          </Card>
        ) : (
          filteredTemplates.map((t, i) => {
            const isExpanded = expandedId === t.id;
            const isFilled = !!filledContent[t.id];
            const typeConf = TYPE_CONFIG[t.type] || { label: t.type, color: 'bg-gray-100 text-gray-700' };
            return (
              <motion.div key={t.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}>
                <Card className={`hover:shadow-sm transition-shadow ${isFilled ? 'ring-1 ring-purple-300 dark:ring-purple-700' : ''}`}>
                  <CardContent className="pt-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap mb-1">
                          <h3 className="font-medium text-sm">{t.name}</h3>
                          <Badge className={`text-[10px] h-5 ${typeConf.color}`}>{typeConf.label}</Badge>
                          {t.isSystem && <Badge variant="secondary" className="text-[10px] h-5">System</Badge>}
                          {isFilled && <Badge className="text-[10px] h-5 bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-400">\u2728 Auto-Filled</Badge>}
                        </div>
                        {t.subject && (
                          <p className="text-xs text-muted-foreground mb-1" style={{ color: 'var(--muted-foreground, #6b7280)' }}>
                            <span className="font-medium" style={{ color: 'var(--foreground, #181e25)' }}>Subject:</span> {t.subject}
                          </p>
                        )}
                        <p className="text-xs text-muted-foreground line-clamp-2" style={{ color: 'var(--muted-foreground, #6b7280)' }}>
                          {(filledContent[t.id] || t.content).slice(0, 150)}...
                        </p>

                        {isExpanded && (
                          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="mt-3">
                            <pre className={`text-xs whitespace-pre-wrap p-4 rounded-lg border font-sans leading-relaxed text-foreground ${isFilled ? 'bg-purple-50/50 dark:bg-purple-950/10 border-purple-200 dark:border-purple-800' : 'bg-muted/50'}`}>
                              {filledContent[t.id] || t.content}
                            </pre>
                            {!isFilled && t.variables.length > 0 && (
                              <div className="mt-2 flex flex-wrap gap-1">
                                <span className="text-xs text-muted-foreground mr-1">Variables:</span>
                                {t.variables.map(v => (
                                  <Badge key={v} variant="outline" className="text-[10px] h-5">[{v}]</Badge>
                                ))}
                              </div>
                            )}
                          </motion.div>
                        )}
                      </div>
                      <div className="flex gap-1 flex-shrink-0">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => autoFillTemplate(t)}
                          disabled={fillingId === t.id}
                          title="Auto-fill with your profile data"
                        >
                          {fillingId === t.id ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Wand2 className="w-4 h-4 text-purple-600" />
                          )}
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => setExpandedId(isExpanded ? null : t.id)}>
                          {isExpanded ? 'Collapse' : 'Expand'}
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => copyContent(t)}>
                          {copiedId === t.id ? (
                            <CheckCircle2 className="w-4 h-4 text-green-600" />
                          ) : (
                            <Copy className="w-4 h-4" />
                          )}
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            );
          })
        )}
      </div>
    </div>
  );
}
