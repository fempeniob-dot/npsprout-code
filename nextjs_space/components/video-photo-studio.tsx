'use client';

import { useState, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import {
  Video, Camera, Wand2, Copy, CheckCircle2, Loader2, Upload, Star,
  Lightbulb, Mic, Sun, Frame, Eye, Shirt, AlertTriangle, Sparkles, ChevronDown, ChevronUp
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';

// ========== FILMING CHECKLIST ==========
const FILMING_CHECKLIST = [
  { id: 'lighting', icon: Sun, label: 'Lighting', desc: 'Face a window or use a ring light. Avoid overhead fluorescents — they cast harsh shadows.' },
  { id: 'background', icon: Frame, label: 'Background', desc: 'Clean, uncluttered background. A bookshelf or plant works great. Avoid blank white walls.' },
  { id: 'framing', icon: Eye, label: 'Framing', desc: 'Head and shoulders visible. Eyes at upper third of frame. Leave a little space above your head.' },
  { id: 'audio', icon: Mic, label: 'Audio', desc: 'Record in a quiet room. Use earbuds with a microphone if possible. Test audio before recording.' },
  { id: 'outfit', icon: Shirt, label: 'Outfit', desc: 'Wear what you\'d wear to see a patient. Solid colors work best on camera — avoid busy patterns.' },
  { id: 'eyecontact', icon: Eye, label: 'Eye Contact', desc: 'Look at the camera lens, not the screen. Tape a small sticker near the lens as a reminder.' },
];

// ========== COMPONENT ==========
export function VideoPhotoStudio() {
  // Video Script state
  const [scripts, setScripts] = useState<Array<{ tone: string; script: string; wordCount: number; duration: string; tips: string }>>([]);
  const [scriptLoading, setScriptLoading] = useState(false);
  const [copiedScript, setCopiedScript] = useState<number | null>(null);
  const [expandedScript, setExpandedScript] = useState<number | null>(0);

  // Filming checklist state
  const [checkedItems, setCheckedItems] = useState<Set<string>>(new Set());

  // Photo assessment state
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoResult, setPhotoResult] = useState<{
    score: number;
    strengths: string[];
    improvements: string[];
    verdict: string;
  } | null>(null);
  const [photoLoading, setPhotoLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // ===== Video Script Generation =====
  const generateScripts = async () => {
    setScriptLoading(true);
    try {
      const res = await fetch('/api/ai-automate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'video_script' }),
      });
      if (!res.ok) throw new Error('Failed');
      const data = await res.json();
      setScripts(data?.result?.scripts || []);
      setExpandedScript(0);
      toast.success('3 script variants generated!');
    } catch {
      toast.error('Script generation failed. Please try again.');
    } finally {
      setScriptLoading(false);
    }
  };

  const copyScript = (text: string, idx: number) => {
    navigator.clipboard.writeText(text);
    setCopiedScript(idx);
    toast.success('Script copied — paste into your teleprompter!');
    setTimeout(() => setCopiedScript(null), 2000);
  };

  // ===== Photo Assessment =====
  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Please select an image file');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error('Image must be under 10MB');
      return;
    }
    setPhotoFile(file);
    setPhotoResult(null);
    const reader = new FileReader();
    reader.onloadend = () => setPhotoPreview(reader.result as string);
    reader.readAsDataURL(file);
  };

  const assessPhoto = async () => {
    if (!photoPreview) return;
    setPhotoLoading(true);
    try {
      const res = await fetch('/api/ai-automate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'photo_assess',
          imageData: photoPreview,
        }),
      });
      if (!res.ok) throw new Error('Failed');
      const data = await res.json();
      setPhotoResult(data?.result || null);
      toast.success('Photo assessment complete!');
    } catch {
      toast.error('Assessment failed. Please try again.');
    } finally {
      setPhotoLoading(false);
    }
  };

  // ===== Checklist =====
  const toggleCheck = (id: string) => {
    setCheckedItems(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };
  const checklistProgress = (checkedItems.size / FILMING_CHECKLIST.length) * 100;

  return (
    <div className="space-y-6">
      {/* ===== VIDEO SCRIPT GENERATOR ===== */}
      <Card className="bg-gradient-to-r from-violet-50 to-fuchsia-50 dark:from-violet-950/20 dark:to-fuchsia-950/20 border-violet-200 dark:border-violet-800">
        <CardContent className="pt-5 pb-5">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-violet-100 dark:bg-violet-900/50 rounded-lg">
                <Video className="w-5 h-5 text-violet-600 dark:text-violet-400" />
              </div>
              <div>
                <h3 className="font-semibold text-violet-900 dark:text-violet-200">AI Video Script Generator</h3>
                <p className="text-xs text-violet-600 dark:text-violet-400 mt-0.5">
                  Get 3 script variants for your PT intro video — warm, professional, and conversational.
                  Each is timed to 30 seconds with word count.
                </p>
              </div>
            </div>
            <Button
              onClick={generateScripts}
              disabled={scriptLoading}
              className="bg-violet-600 hover:bg-violet-700 text-white"
              size="sm"
            >
              {scriptLoading ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Wand2 className="w-4 h-4 mr-1.5" />}
              Generate Scripts
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Generated Scripts */}
      <AnimatePresence>
        {scripts.length > 0 && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
            {scripts.map((s, i) => (
              <Card key={i} className="overflow-hidden">
                <div
                  className="flex items-center justify-between p-4 cursor-pointer hover:bg-muted/30 transition-colors"
                  onClick={() => setExpandedScript(expandedScript === i ? null : i)}
                >
                  <div className="flex items-center gap-3">
                    <Badge variant="outline" className="capitalize text-xs">{s.tone}</Badge>
                    <span className="text-xs text-muted-foreground">{s.wordCount} words · ~{s.duration}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={(e) => { e.stopPropagation(); copyScript(s.script, i); }}
                    >
                      {copiedScript === i ? <CheckCircle2 className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
                    </Button>
                    {expandedScript === i ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </div>
                </div>
                <AnimatePresence>
                  {expandedScript === i && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                    >
                      <CardContent className="pt-0 pb-4">
                        <div className="bg-muted/40 rounded-lg p-4 whitespace-pre-wrap text-sm leading-relaxed">
                          {s.script}
                        </div>
                        {s.tips && (
                          <div className="mt-3 flex items-start gap-2 text-xs text-muted-foreground">
                            <Lightbulb className="w-3.5 h-3.5 mt-0.5 text-amber-500 flex-shrink-0" />
                            <span>{s.tips}</span>
                          </div>
                        )}
                      </CardContent>
                    </motion.div>
                  )}
                </AnimatePresence>
              </Card>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ===== FILMING CHECKLIST ===== */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Video className="w-5 h-5 text-primary" /> Filming Checklist
          </CardTitle>
          <CardDescription className="text-xs">
            Complete this checklist before hitting record. Professional quality doesn\'t require professional equipment.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center gap-3 mb-1">
            <Progress value={checklistProgress} className="flex-1 h-2" />
            <span className="text-xs font-medium text-muted-foreground">
              {checkedItems.size}/{FILMING_CHECKLIST.length}
            </span>
          </div>
          {FILMING_CHECKLIST.map((item) => {
            const checked = checkedItems.has(item.id);
            const Icon = item.icon;
            return (
              <div
                key={item.id}
                onClick={() => toggleCheck(item.id)}
                className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-all ${
                  checked
                    ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800'
                    : 'hover:bg-muted/30 border-border'
                }`}
              >
                <div className={`mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-colors ${
                  checked ? 'bg-emerald-500 border-emerald-500' : 'border-muted-foreground/40'
                }`}>
                  {checked && <CheckCircle2 className="w-3.5 h-3.5 text-white" />}
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <Icon className={`w-4 h-4 ${checked ? 'text-emerald-600' : 'text-muted-foreground'}`} />
                    <span className={`text-sm font-medium ${checked ? 'line-through text-muted-foreground' : ''}`}>{item.label}</span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">{item.desc}</p>
                </div>
              </div>
            );
          })}
          {checklistProgress === 100 && (
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="text-center p-3 bg-emerald-50 dark:bg-emerald-950/30 rounded-lg">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 mx-auto mb-1" />
              <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">You\'re ready to record!</p>
            </motion.div>
          )}
        </CardContent>
      </Card>

      {/* ===== HEADSHOT ASSESSMENT ===== */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Camera className="w-5 h-5 text-primary" /> Headshot Assessment
          </CardTitle>
          <CardDescription className="text-xs">
            Upload your current headshot and get AI-powered feedback on how to improve it.
            Profiles with professional photos get approximately 3x more clicks.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-4">
            {/* Upload area */}
            <div
              onClick={() => fileInputRef.current?.click()}
              className={`relative flex-1 min-h-[180px] rounded-xl border-2 border-dashed cursor-pointer transition-all flex items-center justify-center ${
                photoPreview
                  ? 'border-primary/30 bg-muted/20'
                  : 'border-muted-foreground/20 hover:border-primary/40 hover:bg-muted/20'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handlePhotoSelect}
              />
              {photoPreview ? (
                <img
                  src={photoPreview}
                  alt="Your headshot"
                  className="max-h-[200px] rounded-lg object-cover"
                />
              ) : (
                <div className="text-center p-6">
                  <Upload className="w-8 h-8 text-muted-foreground/50 mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">Click to upload your headshot</p>
                  <p className="text-xs text-muted-foreground/60 mt-1">JPG, PNG under 10MB</p>
                </div>
              )}
            </div>

            {/* Results */}
            {photoResult && (
              <motion.div initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} className="flex-1">
                <div className="text-center mb-3">
                  <div className={`text-3xl font-bold ${
                    photoResult.score >= 80 ? 'text-emerald-600' :
                    photoResult.score >= 60 ? 'text-amber-600' : 'text-red-500'
                  }`}>
                    {photoResult.score}/100
                  </div>
                  <p className="text-xs text-muted-foreground">{photoResult.verdict}</p>
                </div>

                {photoResult.strengths.length > 0 && (
                  <div className="mb-3">
                    <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400 mb-1">✓ Strengths</p>
                    {photoResult.strengths.map((s, i) => (
                      <p key={i} className="text-xs text-muted-foreground ml-3 mb-0.5">• {s}</p>
                    ))}
                  </div>
                )}

                {photoResult.improvements.length > 0 && (
                  <div>
                    <p className="text-xs font-medium text-amber-700 dark:text-amber-400 mb-1">↑ Improvements</p>
                    {photoResult.improvements.map((imp, i) => (
                      <p key={i} className="text-xs text-muted-foreground ml-3 mb-0.5">• {imp}</p>
                    ))}
                  </div>
                )}
              </motion.div>
            )}
          </div>

          {photoPreview && !photoResult && (
            <Button
              onClick={assessPhoto}
              disabled={photoLoading}
              className="w-full"
            >
              {photoLoading ? (
                <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Analyzing your photo...</>
              ) : (
                <><Sparkles className="w-4 h-4 mr-2" /> Assess My Headshot</>
              )}
            </Button>
          )}

          {photoPreview && photoResult && (
            <Button
              variant="outline"
              onClick={() => { setPhotoFile(null); setPhotoPreview(null); setPhotoResult(null); }}
              className="w-full"
              size="sm"
            >
              <Upload className="w-4 h-4 mr-2" /> Upload a Different Photo
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
