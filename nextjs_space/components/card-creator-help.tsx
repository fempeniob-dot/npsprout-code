'use client';

import { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  HelpCircle, ChevronDown, ChevronUp, Printer, Palette, Sparkles,
  Heart, Gift, HandHeart, PartyPopper, Send, FileText, Clock, CheckCircle2
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface HelpSection {
  id: string;
  title: string;
  icon: any;
  content: React.ReactNode;
}

export function CardCreatorHelp() {
  const [isOpen, setIsOpen] = useState(false);
  const [expandedSection, setExpandedSection] = useState<string | null>(null);

  const helpSections: HelpSection[] = [
    {
      id: 'getting-started',
      title: 'Getting Started',
      icon: FileText,
      content: (
        <div className="space-y-3 text-sm">
          <p>The Card Creator helps you build professional, print-ready cards for your referral partners in three simple steps:</p>
          <ol className="list-decimal pl-5 space-y-2">
            <li><strong>Choose Your Card</strong> — Select from five card types designed for different relationship moments. Pick a recipient from your pipeline or enter a name manually.</li>
            <li><strong>Write Your Message</strong> — Write your own message or click <span className="inline-flex items-center gap-1 bg-primary/10 px-1.5 py-0.5 rounded text-xs font-medium"><Sparkles className="w-3 h-3" />Write for Me</span> to let AI draft one based on the recipient&apos;s details. Edit freely — it should sound like you.</li>
            <li><strong>Style &amp; Print</strong> — Choose a color palette, preview your card, and download a 5×7&quot; foldable PDF.</li>
          </ol>
        </div>
      ),
    },
    {
      id: 'card-types',
      title: 'When to Use Each Card Type',
      icon: Heart,
      content: (
        <div className="space-y-3 text-sm">
          <div className="space-y-2">
            <div className="flex items-start gap-2">
              <HandHeart className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
              <div><strong>Referral Thank You</strong> — Send within 48 hours of receiving a patient referral. This is your highest-ROI card. Always reference the referral without sharing any patient details.</div>
            </div>
            <div className="flex items-start gap-2">
              <Send className="w-4 h-4 text-emerald-600 mt-0.5 flex-shrink-0" />
              <div><strong>Introduction</strong> — After your first interaction with a new provider (meeting, call, email). Perfect as a leave-behind during drop-by visits. Reference something specific from your conversation.</div>
            </div>
            <div className="flex items-start gap-2">
              <Gift className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
              <div><strong>Seasonal Greeting</strong> — Year-end or season-appropriate. Keeps your name visible during natural lulls and reminds partners of your relationship as they plan for the new year.</div>
            </div>
            <div className="flex items-start gap-2">
              <PartyPopper className="w-4 h-4 text-purple-600 mt-0.5 flex-shrink-0" />
              <div><strong>Congratulations</strong> — When a partner opens a new office, gets published, earns an award, or hits a milestone. Tip: Set a Google Alert for their name to catch these moments.</div>
            </div>
            <div className="flex items-start gap-2">
              <Heart className="w-4 h-4 text-rose-600 mt-0.5 flex-shrink-0" />
              <div><strong>Thinking of You</strong> — The most powerful re-engagement tool. Use when a contact goes quiet or hasn&apos;t referred in a while. No sales pressure, just genuine warmth.</div>
            </div>
          </div>
        </div>
      ),
    },
    {
      id: 'ai-messages',
      title: 'Getting the Best AI Messages',
      icon: Sparkles,
      content: (
        <div className="space-y-3 text-sm">
          <p>The AI writes personalized messages using the recipient&apos;s name, specialty, and pipeline stage. Here&apos;s how to get the best results:</p>
          <ul className="space-y-1.5 pl-4">
            <li className="flex items-start gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 mt-0.5 flex-shrink-0" /><span><strong>Fill in the specialty field</strong> — &quot;anxiety and CBT specialist&quot; generates better messages than just a name.</span></li>
            <li className="flex items-start gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 mt-0.5 flex-shrink-0" /><span><strong>Always edit</strong> — The AI gives you a strong draft, but add a personal detail only you would know. That&apos;s what makes it memorable.</span></li>
            <li className="flex items-start gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 mt-0.5 flex-shrink-0" /><span><strong>Keep it brief</strong> — 3–5 sentences is the sweet spot. The AI is calibrated for this length.</span></li>
            <li className="flex items-start gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 mt-0.5 flex-shrink-0" /><span><strong>Regenerate freely</strong> — Not feeling it? Click &quot;Write for Me&quot; again for a fresh take.</span></li>
          </ul>
        </div>
      ),
    },
    {
      id: 'printing',
      title: 'Printing & Paper Guide',
      icon: Printer,
      content: (
        <div className="space-y-3 text-sm">
          <p>Your card downloads as a foldable 5×7&quot; PDF. Here&apos;s how to get a professional result:</p>
          <div className="space-y-2">
            <div className="p-2.5 rounded-lg bg-muted/50">
              <p className="font-medium text-xs mb-1">Paper Weight</p>
              <p className="text-xs text-muted-foreground">Use 80–110 lb. cardstock for a professional feel. Standard printer paper (20 lb.) feels flimsy. Most home printers handle up to 110 lb.</p>
            </div>
            <div className="p-2.5 rounded-lg bg-muted/50">
              <p className="font-medium text-xs mb-1">Paper Finish</p>
              <p className="text-xs text-muted-foreground">Matte or linen-texture stock looks most professional. Glossy can work but shows fingerprints.</p>
            </div>
            <div className="p-2.5 rounded-lg bg-muted/50">
              <p className="font-medium text-xs mb-1">Printer Settings</p>
              <p className="text-xs text-muted-foreground">Print at &quot;Best&quot; or &quot;High Quality.&quot; Set to &quot;Actual Size&quot; (not &quot;Fit to Page&quot;). The PDF is already sized correctly — scaling will throw off the fold line.</p>
            </div>
            <div className="p-2.5 rounded-lg bg-muted/50">
              <p className="font-medium text-xs mb-1">Folding</p>
              <p className="text-xs text-muted-foreground">Fold in half horizontally along the center line. The top half becomes the front cover, the bottom half opens to reveal your message inside. Use a ruler edge for a crisp fold.</p>
            </div>
            <div className="p-2.5 rounded-lg bg-muted/50">
              <p className="font-medium text-xs mb-1">The Final Touch</p>
              <p className="text-xs text-muted-foreground">After printing, hand-sign the card. A pen signature transforms a printed card into a personal gesture. Consider using a matching envelope.</p>
            </div>
          </div>
        </div>
      ),
    },
    {
      id: 'strategy',
      title: 'Card Strategy by Pipeline Stage',
      icon: Clock,
      content: (
        <div className="space-y-3 text-sm">
          <p>Match your card type to the contact&apos;s pipeline stage for maximum impact:</p>
          <div className="space-y-2">
            <div className="flex items-center gap-3 p-2.5 rounded-lg border">
              <div className="w-2 h-2 rounded-full bg-gray-400 flex-shrink-0" />
              <div><strong className="text-xs">To Contact → Contacted</strong><p className="text-xs text-muted-foreground">Send an <em>Introduction</em> card after first outreach</p></div>
            </div>
            <div className="flex items-center gap-3 p-2.5 rounded-lg border">
              <div className="w-2 h-2 rounded-full bg-blue-500 flex-shrink-0" />
              <div><strong className="text-xs">Contacted → Warm</strong><p className="text-xs text-muted-foreground">Send a <em>Congratulations</em> or <em>Thinking of You</em> card to deepen the connection</p></div>
            </div>
            <div className="flex items-center gap-3 p-2.5 rounded-lg border">
              <div className="w-2 h-2 rounded-full bg-yellow-500 flex-shrink-0" />
              <div><strong className="text-xs">Warm → Referring</strong><p className="text-xs text-muted-foreground">Send a <em>Thank You</em> card immediately after first referral</p></div>
            </div>
            <div className="flex items-center gap-3 p-2.5 rounded-lg border">
              <div className="w-2 h-2 rounded-full bg-emerald-500 flex-shrink-0" />
              <div><strong className="text-xs">Referring (retention)</strong><p className="text-xs text-muted-foreground"><em>Seasonal Greetings</em> + periodic <em>Thank You</em> cards to maintain momentum</p></div>
            </div>
          </div>
          <p className="text-xs text-muted-foreground italic">Tip: Hand-deliver cards when possible. Dropping off at the front desk gives you another in-person touch and the receptionist becomes an ally.</p>
        </div>
      ),
    },
  ];

  return (
    <div className="mt-4">
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setIsOpen(!isOpen)}
        className="text-xs text-muted-foreground hover:text-primary gap-1.5 h-8"
      >
        <HelpCircle className="w-3.5 h-3.5" />
        {isOpen ? 'Hide Help Guide' : 'Card Creator Help Guide'}
        {isOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
      </Button>
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
          >
            <Card className="mt-2 border-dashed">
              <CardContent className="p-4 space-y-2">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">Card Creator Help Guide</p>
                {helpSections.map((section) => (
                  <div key={section.id} className="border rounded-lg overflow-hidden">
                    <button
                      onClick={() => setExpandedSection(expandedSection === section.id ? null : section.id)}
                      className="w-full flex items-center justify-between p-3 hover:bg-muted/50 transition-colors text-left"
                    >
                      <div className="flex items-center gap-2">
                        <section.icon className="w-4 h-4 text-primary" />
                        <span className="text-sm font-medium">{section.title}</span>
                      </div>
                      {expandedSection === section.id ? (
                        <ChevronUp className="w-4 h-4 text-muted-foreground" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-muted-foreground" />
                      )}
                    </button>
                    <AnimatePresence>
                      {expandedSection === section.id && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.15 }}
                          className="border-t"
                        >
                          <div className="p-3">{section.content}</div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                ))}
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
