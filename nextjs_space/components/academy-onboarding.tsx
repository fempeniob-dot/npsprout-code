'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { motion } from 'framer-motion';
import { GraduationCap, ArrowRight, Loader2, BookOpen, Award, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';

const LICENSE_TYPES = [
  'PMHNP-BC',
  'PMHNP',
  'FNP-BC',
  'FNP',
  'AGNP-C',
  'DNP',
  'NP (Other)',
  'RN',
  'LPC / LMHC',
  'LCSW',
  'PsyD / PhD',
  'MD / DO',
  'Student / Pre-License',
  'Other',
];

const US_STATES = [
  'AL','AK','AZ','AR','CA','CO','CT','DE','FL','GA',
  'HI','ID','IL','IN','IA','KS','KY','LA','ME','MD',
  'MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ',
  'NM','NY','NC','ND','OH','OK','OR','PA','RI','SC',
  'SD','TN','TX','UT','VT','VA','WA','WV','WI','WY','DC',
];

export function AcademyOnboarding() {
  const router = useRouter();
  const { update: updateSession } = useSession() || {};
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [licenseType, setLicenseType] = useState('');
  const [stateOfPractice, setStateOfPractice] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async () => {
    if (!firstName.trim() || !lastName.trim()) {
      toast.error('Please enter your first and last name');
      return;
    }
    if (!licenseType) {
      toast.error('Please select your license type');
      return;
    }
    if (!stateOfPractice) {
      toast.error('Please select your state');
      return;
    }

    setSaving(true);
    try {
      // Update profile with lightweight data
      const res = await fetch('/api/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          practiceName: `${firstName.trim()} ${lastName.trim()}`,
          states: [stateOfPractice],
          certifications: [licenseType],
          onboardingStage: 'completed',
        }),
      });

      if (!res.ok) {
        toast.error('Failed to save. Please try again.');
        return;
      }

      // Track milestone
      await fetch('/api/milestones', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ milestone: 'onboarding_complete' }),
      }).catch(() => {});

      // Update session token
      await updateSession?.({ onboardingStage: 'completed' });

      toast.success('Welcome! Let\'s start learning.');
      router.replace('/learning');
    } catch {
      toast.error('Something went wrong. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-paper flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-lg"
      >
        {/* Header */}
        <div className="text-center mb-8">
          <div className="w-14 h-14 rounded-2xl bg-[#E6F1EA] flex items-center justify-center mx-auto mb-4">
            <GraduationCap className="w-7 h-7 text-primary" />
          </div>
          <h1 className="font-display text-[28px] font-medium tracking-[-0.02em] text-forest">Welcome to Growth Academy</h1>
          <p className="text-ink-muted mt-2 text-sm">Quick setup — then straight to your first course</p>
        </div>

        {/* Form Card */}
        <div className="bg-white rounded-[28px] shadow-lift border border-line p-6 sm:p-8 space-y-5">
          {/* Name Row */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="ao-first" className="text-sm font-medium">First Name</Label>
              <Input
                id="ao-first"
                placeholder="Jane"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="h-10 rounded-xl bg-white border-line"
                autoFocus
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ao-last" className="text-sm font-medium">Last Name</Label>
              <Input
                id="ao-last"
                placeholder="Smith"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="h-10 rounded-xl bg-white border-line"
              />
            </div>
          </div>

          {/* License Type */}
          <div className="space-y-1.5">
            <Label className="text-sm font-medium">License / Certification</Label>
            <Select value={licenseType} onValueChange={setLicenseType}>
              <SelectTrigger className="h-10 rounded-xl bg-white border-line">
                <SelectValue placeholder="Select your credential" />
              </SelectTrigger>
              <SelectContent>
                {LICENSE_TYPES.map(lt => (
                  <SelectItem key={lt} value={lt}>{lt}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* State */}
          <div className="space-y-1.5">
            <Label className="text-sm font-medium">Primary State of Practice</Label>
            <Select value={stateOfPractice} onValueChange={setStateOfPractice}>
              <SelectTrigger className="h-10 rounded-xl bg-white border-line">
                <SelectValue placeholder="Select your state" />
              </SelectTrigger>
              <SelectContent>
                {US_STATES.map(s => (
                  <SelectItem key={s} value={s}>{s}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Submit */}
          <Button
            onClick={handleSubmit}
            disabled={saving}
            className="w-full h-11 rounded-full bg-primary hover:bg-brand-700 text-white font-medium text-sm"
          >
            {saving ? (
              <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Setting up...</>
            ) : (
              <>Start Learning <ArrowRight className="w-4 h-4 ml-2" /></>
            )}
          </Button>
        </div>

        {/* What's included */}
        <div className="mt-6 grid grid-cols-3 gap-3">
          {[
            { icon: BookOpen, label: '7 Free Courses', sub: 'Self-paced' },
            { icon: Award, label: 'Certificates', sub: 'Shareable' },
            { icon: Zap, label: 'Marketing Tools', sub: 'Unlock as you learn' },
          ].map(item => (
            <div key={item.label} className="text-center p-3 rounded-xl bg-white border border-line">
              <item.icon className="w-5 h-5 text-primary mx-auto mb-1.5" />
              <p className="text-xs font-medium text-ink">{item.label}</p>
              <p className="text-[10px] text-ink-muted">{item.sub}</p>
            </div>
          ))}
        </div>

        <p className="text-center text-[10px] text-ink-muted mt-4">Takes about 15 seconds · No credit card required</p>
      </motion.div>
    </div>
  );
}
