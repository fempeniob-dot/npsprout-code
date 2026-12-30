'use client';

import { useState, useEffect, useCallback } from 'react';
import { trackEvent } from '@/lib/track-event';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from '@/components/ui/select';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import {
  Sparkles, Download, RefreshCw, Heart, Gift, HandHeart,
  PartyPopper, Send, Palette, Loader2, FileText, Printer,
  PenTool, Mail, CreditCard, MapPin, Eye, ChevronRight,
  Zap, Crown, Package, CheckCircle2, AlertCircle, Plus, History
} from 'lucide-react';
import { CardCreatorHelp } from '@/components/card-creator-help';
import { CoachTour, GuideMeButton } from '@/components/coach-tour';
import { MailLocationFields } from '@/components/mail-location-fields';

interface Contact {
  id: string;
  name: string;
  specialty?: string;
  stage?: string;
}

interface CardCreatorProps {
  contacts: Contact[];
  /** Prefill the recipient from a pipeline contact (must be present in `contacts`). */
  initialContactId?: string;
  /** Prefill the card type (e.g. 'introduction', 'referral_thank_you'). */
  initialCardType?: string;
  /** Hide the big studio header + credits badge (used when embedded in a dialog). */
  compact?: boolean;
  /** Fires after a handwritten order is placed or a PDF is downloaded. */
  onCardCompleted?: (info: { method: 'pdf' | 'premium' | 'smart'; cardType: string; recipientName: string; contactId?: string }) => void;
}

const CARD_TYPES = [
  { value: 'referral_thank_you', label: 'Referral Thank You', icon: HandHeart, description: 'After a provider sends you a patient', color: 'bg-violet-50 text-violet-700 border-violet-200' },
  { value: 'introduction', label: 'Introduction', icon: Send, description: 'Leave-behind for drop-by visits', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  { value: 'holiday_greeting', label: 'Seasonal Greeting', icon: Gift, description: 'Quarterly touchpoint to stay top-of-mind', color: 'bg-amber-50 text-amber-700 border-amber-200' },
  { value: 'congratulations', label: 'Congratulations', icon: PartyPopper, description: 'Celebrate a colleague\'s milestone', color: 'bg-purple-50 text-purple-700 border-purple-200' },
  { value: 'thinking_of_you', label: 'Thinking of You', icon: Heart, description: 'Re-engage a stalled pipeline contact', color: 'bg-rose-50 text-rose-700 border-rose-200' },
];

const PDF_STYLES = [
  { value: 'warm-blue', label: 'Classic Blue', swatch: '#6f5fb5' },
  { value: 'soft-sage', label: 'Sage Green', swatch: '#2d6a4f' },
  { value: 'warm-cream', label: 'Warm Gold', swatch: '#8b6914' },
  { value: 'modern-slate', label: 'Modern Slate', swatch: '#334155' },
];

interface HandwritingStyle {
  id: string;
  name: string;
  preview: string;
}

interface StationeryOption {
  id: string;
  name: string;
  description: string;
}

type DeliveryMethod = 'pdf' | 'premium' | 'smart' | null;

export function CardCreator({ contacts, initialContactId, initialCardType, compact = false, onCardCompleted }: CardCreatorProps) {
  const initialContact = initialContactId ? contacts.find(c => c.id === initialContactId) : undefined;
  const [step, setStep] = useState(1);
  const [cardType, setCardType] = useState(initialCardType || '');
  const [selectedContact, setSelectedContact] = useState(initialContact ? initialContact.id : '');
  const [recipientName, setRecipientName] = useState(initialContact?.name || '');
  const [recipientSpecialty, setRecipientSpecialty] = useState(initialContact?.specialty || '');
  const [message, setMessage] = useState('');
  const [isGeneratingMessage, setIsGeneratingMessage] = useState(false);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [pdfStyle, setPdfStyle] = useState('warm-blue');

  // Handwritten card state
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>(null);
  const [credits, setCredits] = useState(0);
  const [handwritingStyles, setHandwritingStyles] = useState<HandwritingStyle[]>([]);
  const [stationeryOptions, setStationeryOptions] = useState<StationeryOption[]>([]);
  const [selectedStyle, setSelectedStyle] = useState('');
  const [selectedStationery, setSelectedStationery] = useState('');
  const [recipientAddress, setRecipientAddress] = useState({ street: '', city: '', state: '', zip: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showCreditPurchase, setShowCreditPurchase] = useState(false);
  const [creditPackages, setCreditPackages] = useState<Array<{ id: string; name: string; credits: number; price: number; tier: string; perCard: number }>>([]);
  const [purchasingPackage, setPurchasingPackage] = useState('');

  // Fetch credits on mount
  const fetchCredits = useCallback(async () => {
    try {
      const res = await fetch('/api/cards/credits');
      const data = await res.json();
      if (data.credits !== undefined) {
        setCredits(data.credits);
        setCreditPackages(data.packages || []);
      }
    } catch { /* ignore */ }
  }, []);

  useEffect(() => { fetchCredits(); }, [fetchCredits]);

  // Fetch handwriting options when delivery method changes
  useEffect(() => {
    if (deliveryMethod === 'premium' || deliveryMethod === 'smart') {
      const service = deliveryMethod === 'premium' ? 'handwrite_io' : 'thanks_io';
      fetch(`/api/cards/handwritten?service=${service}`)
        .then(r => r.json())
        .then(data => {
          setHandwritingStyles(data.styles || []);
          setStationeryOptions(data.stationery || []);
          if (data.styles?.length) setSelectedStyle(data.styles[0].id);
          if (data.stationery?.length) setSelectedStationery(data.stationery[0].id);
        })
        .catch(() => {});
    }
  }, [deliveryMethod]);

  const handleContactSelect = (contactId: string) => {
    setSelectedContact(contactId);
    if (contactId === 'custom') {
      setRecipientName('');
      setRecipientSpecialty('');
    } else {
      const contact = contacts.find(c => c.id === contactId);
      if (contact) {
        setRecipientName(contact.name);
        setRecipientSpecialty(contact.specialty || '');
      }
    }
  };

  const generateMessage = async () => {
    if (!cardType || !recipientName) {
      toast.error('Please select a card type and recipient first');
      return;
    }
    setIsGeneratingMessage(true);
    try {
      const res = await fetch('/api/cards/generate', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cardType, recipientName, recipientSpecialty }),
      });
      const data = await res.json();
      if (data.success && data.message) {
        setMessage(data.message);
        trackEvent('core_action', 'card_message_generated', { cardType });
        toast.success('Message generated!');
      } else {
        toast.error(data.error || 'Failed to generate message');
      }
    } catch {
      toast.error('Failed to generate message');
    } finally {
      setIsGeneratingMessage(false);
    }
  };

  const generateAndDownloadPdf = async () => {
    if (!message || !recipientName || !cardType) {
      toast.error('Please complete all fields first');
      return;
    }
    setIsGeneratingPdf(true);
    toast.info('Creating your card... this takes about 15-30 seconds');
    try {
      const res = await fetch('/api/cards/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cardType, recipientName, recipientSpecialty, style: pdfStyle, customMessage: message }),
      });
      const data = await res.json();
      if (data.success && data.pdf) {
        const byteCharacters = atob(data.pdf);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
          byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        const byteArray = new Uint8Array(byteNumbers);
        const blob = new Blob([byteArray], { type: 'application/pdf' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${cardType.replace(/_/g, '-')}-${recipientName.replace(/\s+/g, '-').toLowerCase()}.pdf`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        trackEvent('core_action', 'card_downloaded');
        toast.success('Card downloaded! Print it, sign it, and deliver it.');
        onCardCompleted?.({ method: 'pdf', cardType, recipientName, contactId: selectedContact && selectedContact !== 'custom' ? selectedContact : undefined });
      } else {
        toast.error(data.error || 'Failed to generate card');
      }
    } catch {
      toast.error('Failed to generate card');
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const submitHandwrittenOrder = async () => {
    if (!recipientAddress.street || !recipientAddress.city || !recipientAddress.state || !recipientAddress.zip) {
      toast.error('Please fill in the complete mailing address');
      return;
    }
    if (credits < 1) {
      toast.error('You need credits to send a handwritten card');
      setShowCreditPurchase(true);
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/cards/handwritten', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tier: deliveryMethod,
          cardType,
          recipientName,
          recipientAddress,
          message,
          handwritingStyle: selectedStyle,
          stationeryId: selectedStationery,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setCredits(data.credits);
        toast.success(data.message);
        setStep(5); // Success step
        onCardCompleted?.({ method: deliveryMethod as 'premium' | 'smart', cardType, recipientName, contactId: selectedContact && selectedContact !== 'custom' ? selectedContact : undefined });
      } else {
        if (data.error === 'Insufficient credits') {
          setShowCreditPurchase(true);
        }
        toast.error(data.error || 'Failed to submit order');
      }
    } catch {
      toast.error('Failed to submit order');
    } finally {
      setIsSubmitting(false);
    }
  };

  const purchaseCredits = (_packageId: string) => { window.location.assign('/mail-credits'); };

  const resetForm = () => {
    setCardType('');
    setSelectedContact('');
    setRecipientName('');
    setRecipientSpecialty('');
    setMessage('');
    setPdfStyle('warm-blue');
    setDeliveryMethod(null);
    setSelectedStyle('');
    setSelectedStationery('');
    setRecipientAddress({ street: '', city: '', state: '', zip: '' });
    setStep(1);
  };

  const canProceedToStep2 = cardType && recipientName;
  const canProceedToStep3 = message.trim().length > 0;
  const charCount = message.length;
  const charLimit = 500;

  return (
    <div className="space-y-6">
      {/* Header */}
      <CoachTour tourId="cards-send-first" />

      {!compact && <Card data-coach="cc-header" className="border-0 shadow-sm" style={{ background: 'linear-gradient(135deg, #23864f 0%, #1c6d41 100%)' }}>
        <CardContent className="p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center flex-shrink-0">
              <PenTool className="w-5 h-5 text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="text-white font-semibold text-base sm:text-lg">Handwritten Card Studio</h3>
              <p className="text-violet-100 text-xs sm:text-sm mt-0.5">
                Create cards to print at home or send real handwritten cards via mail
              </p>
            </div>
            <div className="flex items-center gap-2">
              <GuideMeButton tourId="cards-send-first" className="border-0 hover:bg-violet-50" />
              <Badge className="bg-white/20 text-white border-0 text-xs">
                <CreditCard className="w-3 h-3 mr-1" />
                {credits} credits
              </Badge>
            </div>
          </div>
        </CardContent>
      </Card>}

      {/* Step Indicator */}
      <div data-coach="cc-steps" className="flex items-center gap-2 px-1">
        {[1, 2, 3, 4].map((s) => (
          <div key={s} className="flex items-center gap-2 flex-1">
            <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-medium transition-colors ${
              step >= s ? 'bg-[#23864f] text-white' : 'bg-gray-100 text-gray-400'
            }`}>
              {step > s ? <CheckCircle2 className="w-4 h-4" /> : s}
            </div>
            {s < 4 && <div className={`flex-1 h-0.5 ${step > s ? 'bg-[#23864f]' : 'bg-gray-100'}`} />}
          </div>
        ))}
      </div>

      <AnimatePresence mode="wait">
        {/* STEP 1: Choose Card Type + Recipient */}
        {step === 1 && (
          <motion.div
            key="step1"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-5"
          >
            <div>
              <Label data-coach="cc-type" className="text-sm font-medium mb-3 block">What type of card?</Label>
              <div className="grid gap-2">
                {CARD_TYPES.map((type, typeIdx) => {
                  const Icon = type.icon;
                  return (
                    <button
                      key={type.value}
                      data-coach={typeIdx === 0 ? 'cc-type-first' : undefined}
                      onClick={() => setCardType(type.value)}
                      className={`flex items-center gap-3 p-3 rounded-xl border-2 text-left transition-all ${
                        cardType === type.value
                          ? 'border-[#23864f] bg-violet-50/50 ring-1 ring-[#23864f]/20'
                          : 'border-gray-100 hover:border-gray-200'
                      }`}
                    >
                      <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${type.color}`}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-medium">{type.label}</div>
                        <div className="text-xs text-muted-foreground">{type.description}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div data-coach="cc-recipient-block">
              <Label data-coach="cc-recipient" className="text-sm font-medium mb-2 block">Who is this for?</Label>
              <Select value={selectedContact} onValueChange={handleContactSelect}>
                <SelectTrigger><SelectValue placeholder="Select a contact or enter custom" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="custom">✏️ Type a custom name</SelectItem>
                  {contacts.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name} {c.specialty ? `(${c.specialty})` : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {selectedContact === 'custom' && (
                <div className="grid grid-cols-2 gap-3 mt-3">
                  <div>
                    <Label className="text-xs">Name</Label>
                    <Input value={recipientName} onChange={(e) => setRecipientName(e.target.value)} placeholder="Dr. Jane Smith" className="mt-1" />
                  </div>
                  <div>
                    <Label className="text-xs">Specialty (optional)</Label>
                    <Input value={recipientSpecialty} onChange={(e) => setRecipientSpecialty(e.target.value)} placeholder="Family Medicine" className="mt-1" />
                  </div>
                </div>
              )}
            </div>

            <Button data-coach="cc-next-1" onClick={() => setStep(2)} disabled={!canProceedToStep2} className="w-full sm:w-auto bg-[#23864f] hover:bg-[#1c6d41]">
              Next: Write the Message <ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          </motion.div>
        )}

        {/* STEP 2: Write Message */}
        {step === 2 && (
          <motion.div
            key="step2"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-5"
          >
            <Card className="bg-gray-50/50">
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="text-xs">{CARD_TYPES.find(t => t.value === cardType)?.label}</Badge>
                    <span className="text-sm text-muted-foreground">for <strong>{recipientName}</strong></span>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => setStep(1)} className="text-xs">Change</Button>
                </div>
              </CardContent>
            </Card>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-medium">Card Message</Label>
                <Button data-coach="cc-ai-write" variant="outline" size="sm" onClick={generateMessage} disabled={isGeneratingMessage} className="gap-1.5 text-xs">
                  {isGeneratingMessage ? (
                    <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Generating...</>
                  ) : (
                    <><Sparkles className="w-3.5 h-3.5" /> {message ? 'Regenerate' : 'AI Write for Me'}</>
                  )}
                </Button>
              </div>
              <Textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Click 'AI Write for Me' to generate a personalized message, or write your own..."
                className="min-h-[160px] text-sm leading-relaxed"
              />
              <div className="flex items-center justify-between">
                <p className="text-xs text-muted-foreground">
                  Tip: Add personal touches — mention a shared patient (no PHI!), a recent conversation, or something specific.
                </p>
                <span className={`text-xs ${charCount > charLimit ? 'text-amber-600' : 'text-muted-foreground'}`}>
                  {charCount} chars
                </span>
              </div>
            </div>

            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setStep(1)}>Back</Button>
              <Button data-coach="cc-next-2" onClick={() => setStep(3)} disabled={!canProceedToStep3} className="bg-[#23864f] hover:bg-[#1c6d41]">
                Next: Choose Delivery <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
          </motion.div>
        )}

        {/* STEP 3: Choose Delivery Method */}
        {step === 3 && (
          <motion.div
            key="step3"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-5"
          >
            <Card className="bg-gray-50/50">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-1">
                  <Badge variant="outline" className="text-xs">{CARD_TYPES.find(t => t.value === cardType)?.label}</Badge>
                  <span className="text-sm text-muted-foreground">for <strong>{recipientName}</strong></span>
                </div>
                <p className="text-xs text-muted-foreground line-clamp-2 italic">&ldquo;{message.slice(0, 120)}{message.length > 120 ? '...' : ''}&rdquo;</p>
                <Button variant="ghost" size="sm" onClick={() => setStep(2)} className="text-xs mt-1 -ml-2">Edit message</Button>
              </CardContent>
            </Card>

            <div>
              <Label className="text-sm font-medium mb-3 block">How would you like to deliver this card?</Label>
              <div data-coach="cc-delivery" className="grid gap-3">
                {/* Premium Handwritten */}
                <button
                  onClick={() => { setDeliveryMethod('premium'); setStep(4); }}
                  className="flex items-start gap-4 p-4 rounded-xl border-2 border-gray-100 hover:border-amber-300 hover:bg-amber-50/30 text-left transition-all group"
                >
                  <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-amber-100 to-amber-50 flex items-center justify-center flex-shrink-0">
                    <Crown className="w-5 h-5 text-amber-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold">Premium Handwritten</span>
                      <Badge className="bg-amber-100 text-amber-700 border-0 text-[10px]">Real Pen & Ink</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">Robotic pen writes with real ink on premium card stock. Indistinguishable from hand-written. A6 format, mailed in 1 business day.</p>
                    <div className="flex items-center gap-3 mt-2">
                      <span className="text-xs font-medium text-amber-700">1 credit per card</span>
                      <span className="text-[10px] text-muted-foreground">via Handwrite.io</span>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-gray-300 group-hover:text-amber-500 mt-3 flex-shrink-0" />
                </button>

                {/* Smart Handwritten */}
                <button
                  onClick={() => { setDeliveryMethod('smart'); setStep(4); }}
                  className="flex items-start gap-4 p-4 rounded-xl border-2 border-gray-100 hover:border-violet-300 hover:bg-violet-50/30 text-left transition-all group"
                >
                  <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-violet-100 to-violet-50 flex items-center justify-center flex-shrink-0">
                    <Zap className="w-5 h-5 text-violet-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold">Smart Handwritten</span>
                      <Badge className="bg-violet-100 text-violet-700 border-0 text-[10px]">Hyper-Realistic</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">AI handwriting engine creates beautifully realistic notes. Multiple formats available including notecards and postcards. Great for volume outreach.</p>
                    <div className="flex items-center gap-3 mt-2">
                      <span className="text-xs font-medium text-violet-700">1 credit per card</span>
                      <span className="text-[10px] text-muted-foreground">via Thanks.io</span>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-gray-300 group-hover:text-violet-500 mt-3 flex-shrink-0" />
                </button>

                {/* PDF Download */}
                <button
                  onClick={() => { setDeliveryMethod('pdf'); }}
                  className={`flex items-start gap-4 p-4 rounded-xl border-2 text-left transition-all ${
                    deliveryMethod === 'pdf'
                      ? 'border-[#23864f] bg-violet-50/30 ring-1 ring-[#23864f]/20'
                      : 'border-gray-100 hover:border-gray-200'
                  }`}
                >
                  <div className="w-11 h-11 rounded-xl bg-gray-100 flex items-center justify-center flex-shrink-0">
                    <Download className="w-5 h-5 text-gray-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold">Download PDF</span>
                      <Badge variant="outline" className="text-[10px]">Free</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">Download a 5×7" print-ready card. Print on cardstock at home, fold, and add your handwritten signature.</p>
                  </div>
                </button>
              </div>
            </div>

            {/* PDF Style + Download (if PDF selected) */}
            {deliveryMethod === 'pdf' && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="space-y-4">
                <div>
                  <Label className="text-sm font-medium mb-3 block">Choose a style</Label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {PDF_STYLES.map((s) => (
                      <button
                        key={s.value}
                        onClick={() => setPdfStyle(s.value)}
                        className={`p-3 rounded-xl border-2 text-center transition-all ${
                          pdfStyle === s.value ? 'border-[#23864f] ring-1 ring-[#23864f]/20' : 'border-gray-100 hover:border-gray-200'
                        }`}
                      >
                        <div className="w-8 h-8 rounded-full mx-auto mb-2" style={{ background: s.swatch }} />
                        <div className="text-xs font-medium">{s.label}</div>
                      </button>
                    ))}
                  </div>
                </div>
                <Card className="border-dashed">
                  <CardContent className="p-4">
                    <div className="flex items-start gap-3">
                      <Printer className="w-5 h-5 text-[#23864f] mt-0.5 flex-shrink-0" />
                      <div>
                        <div className="text-sm font-medium">How to print</div>
                        <p className="text-xs text-muted-foreground mt-1">
                          The card downloads as a 5×7" PDF. The top half is the front (fold line), the bottom half is the inside message. Print on cardstock, fold in half, and sign it.
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                <div className="flex gap-2">
                  <Button variant="outline" onClick={() => { setDeliveryMethod(null); }}>Back</Button>
                  <Button onClick={generateAndDownloadPdf} disabled={isGeneratingPdf} className="gap-2 bg-[#23864f] hover:bg-[#1c6d41] flex-1 sm:flex-none">
                    {isGeneratingPdf ? (
                      <><Loader2 className="w-4 h-4 animate-spin" /> Creating Card...</>
                    ) : (
                      <><Download className="w-4 h-4" /> Download Print-Ready Card</>
                    )}
                  </Button>
                </div>
              </motion.div>
            )}

            {deliveryMethod === null && (
              <Button variant="outline" onClick={() => setStep(2)}>Back</Button>
            )}
          </motion.div>
        )}

        {/* STEP 4: Handwritten Card Customization + Address */}
        {step === 4 && (deliveryMethod === 'premium' || deliveryMethod === 'smart') && (
          <motion.div
            key="step4"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-5"
          >
            {/* Summary */}
            <Card className="bg-gray-50/50">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-1">
                  <Badge className={deliveryMethod === 'premium' ? 'bg-amber-100 text-amber-700 border-0 text-xs' : 'bg-violet-100 text-violet-700 border-0 text-xs'}>
                    {deliveryMethod === 'premium' ? '✍️ Premium' : '⚡ Smart'} Handwritten
                  </Badge>
                  <span className="text-sm text-muted-foreground">for <strong>{recipientName}</strong></span>
                </div>
                <p className="text-xs text-muted-foreground line-clamp-2 italic">&ldquo;{message.slice(0, 120)}{message.length > 120 ? '...' : ''}&rdquo;</p>
              </CardContent>
            </Card>

            {/* Credit check */}
            {credits < 1 && (
              <Card className="border-amber-200 bg-amber-50">
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-medium text-amber-800">You need credits to send handwritten cards</p>
                      <p className="text-xs text-amber-700 mt-1">Purchase a credit package below to get started.</p>
                      <Button size="sm" className="mt-2 bg-amber-600 hover:bg-amber-700" onClick={() => setShowCreditPurchase(true)}>
                        <Plus className="w-3.5 h-3.5 mr-1" /> Buy Credits
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Credit purchase modal */}
            {showCreditPurchase && (
              <Card className="border-2 border-[#23864f]/20">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">Purchase Card Credits</CardTitle>
                  <CardDescription className="text-xs">Credits are used to send handwritten cards. Choose a package below.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="grid gap-2">
                    {creditPackages
                      .filter(p => deliveryMethod === 'premium' ? p.tier === 'premium' : p.tier === 'smart')
                      .map(pkg => (
                        <button
                          key={pkg.id}
                          onClick={() => purchaseCredits(pkg.id)}
                          disabled={!!purchasingPackage}
                          className="flex items-center justify-between p-3 rounded-lg border hover:border-[#23864f] hover:bg-violet-50/30 transition-all text-left"
                        >
                          <div>
                            <div className="text-sm font-medium">{pkg.name}</div>
                            <div className="text-xs text-muted-foreground">${pkg.perCard.toFixed(2)} per card</div>
                          </div>
                          <div className="text-right">
                            {purchasingPackage === pkg.id ? (
                              <Loader2 className="w-4 h-4 animate-spin text-[#23864f]" />
                            ) : (
                              <Badge className="bg-[#23864f] text-white">${pkg.price.toFixed(2)}</Badge>
                            )}
                          </div>
                        </button>
                      ))}
                  </div>
                  <p className="text-[10px] text-muted-foreground text-center">
                    Continue to your mail-credit wallet for secure checkout.
                  </p>
                  <Button variant="ghost" size="sm" onClick={() => setShowCreditPurchase(false)} className="w-full text-xs">
                    Cancel
                  </Button>
                </CardContent>
              </Card>
            )}

            {/* Handwriting Style */}
            <div>
              <Label className="text-sm font-medium mb-3 block">Choose handwriting style</Label>
              <div className="grid grid-cols-2 gap-2.5">
                {handwritingStyles.map((hs) => (
                  <button
                    key={hs.id}
                    onClick={() => setSelectedStyle(hs.id)}
                    className={`p-3 rounded-xl border-2 text-center transition-all ${
                      selectedStyle === hs.id
                        ? 'border-[#23864f] ring-1 ring-[#23864f]/20 bg-violet-50/30'
                        : 'border-gray-100 hover:border-gray-200'
                    }`}
                  >
                    <PenTool className="w-5 h-5 mx-auto mb-1.5 text-gray-500" />
                    <div className="text-xs font-medium">{hs.name}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Stationery */}
            <div>
              <Label className="text-sm font-medium mb-3 block">Choose stationery</Label>
              <div className="grid grid-cols-2 gap-2.5">
                {stationeryOptions.map((st) => (
                  <button
                    key={st.id}
                    onClick={() => setSelectedStationery(st.id)}
                    className={`p-3 rounded-xl border-2 text-left transition-all ${
                      selectedStationery === st.id
                        ? 'border-[#23864f] ring-1 ring-[#23864f]/20 bg-violet-50/30'
                        : 'border-gray-100 hover:border-gray-200'
                    }`}
                  >
                    <div className="text-xs font-medium">{st.name}</div>
                    <div className="text-[10px] text-muted-foreground mt-0.5">{st.description}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Mailing Address */}
            <div>
              <Label className="text-sm font-medium mb-3 block flex items-center gap-1.5">
                <MapPin className="w-4 h-4" /> Recipient Mailing Address
              </Label>
              <div className="space-y-3">
                <Input
                  placeholder="Street Address"
                  value={recipientAddress.street}
                  onChange={(e) => setRecipientAddress(prev => ({ ...prev, street: e.target.value }))}
                />
                <MailLocationFields
                  value={{ city: recipientAddress.city, state: recipientAddress.state, zipCode: recipientAddress.zip }}
                  onChange={(v) => setRecipientAddress(prev => ({ ...prev, city: v.city, state: v.state, zip: v.zipCode }))}
                />
              </div>
            </div>

            <div className="flex gap-2">
              <Button variant="outline" onClick={() => { setStep(3); setDeliveryMethod(null); }}>Back</Button>
              <Button
                data-agent-send
                onClick={submitHandwrittenOrder}
                disabled={isSubmitting || credits < 1}
                className={`gap-2 flex-1 sm:flex-none ${
                  deliveryMethod === 'premium'
                    ? 'bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-700 hover:to-amber-600'
                    : 'bg-[#23864f] hover:bg-[#1c6d41]'
                }`}
              >
                {isSubmitting ? (
                  <><Loader2 className="w-4 h-4 animate-spin" /> Submitting...</>
                ) : (
                  <><Mail className="w-4 h-4" /> Send Handwritten Card (1 credit)</>
                )}
              </Button>
            </div>
          </motion.div>
        )}

        {/* STEP 5: Success */}
        {step === 5 && (
          <motion.div
            key="step5"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-center py-8 space-y-4"
          >
            <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8 text-green-600" />
            </div>
            <h3 className="text-lg font-semibold">Card Order Submitted!</h3>
            <p className="text-sm text-muted-foreground max-w-md mx-auto">
              Your {deliveryMethod === 'premium' ? 'premium handwritten' : 'smart handwritten'} card for <strong>{recipientName}</strong> is being prepared.
              It will be mailed within {deliveryMethod === 'premium' ? '1' : '1-3'} business day{deliveryMethod === 'premium' ? '' : 's'}.
            </p>
            <div className="flex items-center justify-center gap-3 pt-2">
              <Button variant="outline" onClick={resetForm}>
                <RefreshCw className="w-4 h-4 mr-1.5" /> Send Another Card
              </Button>
              <Button variant="outline" asChild>
                <a href="/card-orders">
                  <History className="w-4 h-4 mr-1.5" /> View Orders
                </a>
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {step < 5 && <CardCreatorHelp />}
    </div>
  );
}
