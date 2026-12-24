'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { FeatureTour } from '@/components/feature-tour';
import { ToolEducationPanel } from '@/components/tool-education-panel';
import { Badge } from '@/components/ui/badge';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import {
  PenTool, Mail, Package, CheckCircle2, Clock, Truck, AlertCircle,
  CreditCard, RefreshCw, Crown, Zap, MapPin, ArrowLeft, Loader2,
  Plus, History, FileText, Heart, Users
} from 'lucide-react';
import Link from 'next/link';
import { MailCreditWallet } from '@/components/mail-credit-wallet';
import { FirstTimeExperience } from '@/components/first-time-experience';
import { CoachTour, GuideMeButton } from '@/components/coach-tour';

interface CardOrderData {
  id: string;
  service: string;
  serviceOrderId: string | null;
  cardType: string;
  recipientName: string;
  recipientAddress: { street: string; city: string; state: string; zip: string } | null;
  message: string;
  handwritingStyle: string | null;
  stationeryId: string | null;
  status: string;
  creditsUsed: number;
  tier: string;
  proofImageUrl: string | null;
  trackingInfo: string | null;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
}

interface OrderStats {
  totalOrders: number;
  totalPremium: number;
  totalSmart: number;
  delivered: number;
}

interface CreditTransaction {
  id: string;
  amount: number;
  type: string;
  description: string;
  balanceAfter: number;
  createdAt: string;
}

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: React.ElementType }> = {
  pending: { label: 'Pending', color: 'bg-gray-100 text-gray-700', icon: Clock },
  processing: { label: 'Processing', color: 'bg-violet-100 text-violet-700', icon: RefreshCw },
  written: { label: 'Written', color: 'bg-purple-100 text-purple-700', icon: PenTool },
  mailed: { label: 'Mailed', color: 'bg-amber-100 text-amber-700', icon: Truck },
  delivered: { label: 'Delivered', color: 'bg-green-100 text-green-700', icon: CheckCircle2 },
  failed: { label: 'Failed', color: 'bg-red-100 text-red-700', icon: AlertCircle },
};

const CARD_TYPE_LABELS: Record<string, string> = {
  referral_thank_you: 'Referral Thank You',
  introduction: 'Introduction',
  holiday_greeting: 'Seasonal Greeting',
  congratulations: 'Congratulations',
  thinking_of_you: 'Thinking of You',
};

export function CardOrdersClient({ onCreateCard }: { onCreateCard?: () => void } = {}) {
  const [orders, setOrders] = useState<CardOrderData[]>([]);
  const [stats, setStats] = useState<OrderStats>({ totalOrders: 0, totalPremium: 0, totalSmart: 0, delivered: 0 });
  const [credits, setCredits] = useState(0);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'orders' | 'credits'>('orders');

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [ordersRes, creditsRes] = await Promise.all([
        fetch('/api/cards/orders'),
        fetch('/api/cards/credits'),
      ]);
      const ordersData = await ordersRes.json();
      const creditsData = await creditsRes.json();

      setOrders(ordersData.orders || []);
      setStats(ordersData.stats || { totalOrders: 0, totalPremium: 0, totalSmart: 0, delivered: 0 });
      setCredits(creditsData.credits || 0);
    } catch {
      toast.error('Failed to load order data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric'
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin text-[#23864f]" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <FeatureTour tourId="card-orders" />
      <ToolEducationPanel slug="card-creator" className="mb-4" />
      {/* Header */}
      <Card data-coach="co-header" className="border-0 shadow-sm" style={{ background: 'linear-gradient(135deg, #23864f 0%, #1c6d41 100%)' }}>
        <CardContent className="p-5 sm:p-6">
          <div className="flex items-start justify-between">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center flex-shrink-0">
                <Package className="w-5 h-5 text-white" />
              </div>
              <div>
                <h3 className="text-white font-semibold text-base sm:text-lg">Card Orders & Credits</h3>
                <p className="text-violet-100 text-xs sm:text-sm mt-0.5">
                  Track your handwritten card orders and manage credits
                </p>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row items-end sm:items-center gap-2 flex-shrink-0">
              {/* Standalone page only — inside Send Mail the studio has its own Guide me. */}
              {!onCreateCard && <GuideMeButton tourId="card-orders-track" className="border-white/60 shadow-sm" />}
              {!onCreateCard && <CoachTour tourId="card-orders-track" />}
              <Badge className="bg-white/20 text-white border-0 text-xs flex-shrink-0">
                <CreditCard className="w-3 h-3 mr-1" />
                {credits} credits
              </Badge>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Stats Row */}
      <div data-coach="co-stats" className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card className="bg-gray-50/50">
          <CardContent className="p-3 text-center">
            <div className="text-2xl font-bold text-[#23864f]">{stats.totalOrders}</div>
            <div className="text-xs text-muted-foreground">Total Orders</div>
          </CardContent>
        </Card>
        <Card className="bg-amber-50/50">
          <CardContent className="p-3 text-center">
            <div className="text-2xl font-bold text-amber-700">{stats.totalPremium}</div>
            <div className="text-xs text-muted-foreground">Premium Cards</div>
          </CardContent>
        </Card>
        <Card className="bg-violet-50/50">
          <CardContent className="p-3 text-center">
            <div className="text-2xl font-bold text-violet-700">{stats.totalSmart}</div>
            <div className="text-xs text-muted-foreground">Smart Cards</div>
          </CardContent>
        </Card>
        <Card className="bg-green-50/50">
          <CardContent className="p-3 text-center">
            <div className="text-2xl font-bold text-green-700">{stats.delivered}</div>
            <div className="text-xs text-muted-foreground">Delivered</div>
          </CardContent>
        </Card>
      </div>

      {/* Tab Selector */}
      <div data-coach="co-tabs" className="flex gap-1 bg-gray-100 p-1 rounded-lg">
        <button
          onClick={() => setActiveTab('orders')}
          className={`flex-1 py-2 px-3 rounded-md text-sm font-medium transition-colors ${
            activeTab === 'orders' ? 'bg-white shadow-sm text-[#23864f]' : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          <Mail className="w-4 h-4 inline mr-1.5" /> Orders
        </button>
        <button
          onClick={() => setActiveTab('credits')}
          className={`flex-1 py-2 px-3 rounded-md text-sm font-medium transition-colors ${
            activeTab === 'credits' ? 'bg-white shadow-sm text-[#23864f]' : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          <CreditCard className="w-4 h-4 inline mr-1.5" /> Credits
        </button>
      </div>

      {/* Orders Tab */}
      {activeTab === 'orders' && (
        <div className="space-y-3">
          {orders.length === 0 ? (
            <FirstTimeExperience
              icon={PenTool}
              iconBg="bg-amber-100"
              iconColor="text-amber-700"
              title="Handwritten Cards That Build Referral Relationships"
              whatDescription="Send real, pen-and-ink handwritten cards to referral partners, thanking them for referrals or introducing your practice. Cards are mailed within 3-5 business days."
              communityCounter="1,800+"
              communityCounterLabel="professional cards designed"
              socialProofStat="40% more referrals"
              socialProofLabel="from PMHNPs who send 3+ cards/month"
              ctaLabel="Create Your First Card"
              ctaHref={onCreateCard ? undefined : '/referrals?tab=cards'}
              onCtaClick={onCreateCard}
              secondaryLabel="Learn About Cards"
              secondaryHref="/learning/referral-relationships"
              quickSteps={[
                { icon: Heart, label: 'Thank You Cards', description: 'Thank partners who send you referrals — the #1 relationship builder' },
                { icon: Users, label: 'Introduction Cards', description: 'Introduce your practice to new potential referral sources' },
                { icon: Mail, label: 'Seasonal Greetings', description: 'Stay top-of-mind with holiday and seasonal messages' },
              ]}
              tips={[
                'In-person drop-bys with treats + a follow-up card is the #1 referral-generating combo',
                'Cards are tracked here once ordered — you\'ll see status updates as they\'re written and mailed',
              ]}
              timeEstimate="Takes ~2 minutes to create and send a card"
            />
          ) : (
            orders.map((order, i) => {
              const statusCfg = STATUS_CONFIG[order.status] || STATUS_CONFIG.pending;
              const StatusIcon = statusCfg.icon;
              return (
                <motion.div
                  key={order.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                >
                  <Card className="hover:shadow-md transition-shadow">
                    <CardContent className="p-4">
                      <div className="flex items-start gap-3">
                        <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${
                          order.tier === 'premium' ? 'bg-amber-100' : 'bg-violet-100'
                        }`}>
                          {order.tier === 'premium'
                            ? <Crown className="w-4 h-4 text-amber-600" />
                            : <Zap className="w-4 h-4 text-violet-600" />
                          }
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-medium">{order.recipientName}</span>
                            <Badge variant="outline" className="text-[10px]">
                              {CARD_TYPE_LABELS[order.cardType] || order.cardType}
                            </Badge>
                            <Badge className={`${statusCfg.color} border-0 text-[10px] gap-1`}>
                              <StatusIcon className="w-3 h-3" />
                              {statusCfg.label}
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground mt-1 line-clamp-1 italic">
                            &ldquo;{order.message.slice(0, 100)}{order.message.length > 100 ? '...' : ''}&rdquo;
                          </p>
                          <div className="flex items-center gap-3 mt-2 text-[10px] text-muted-foreground">
                            <span>{order.tier === 'premium' ? 'Premium (Handwrite.io)' : 'Smart (Thanks.io)'}</span>
                            <span>•</span>
                            <span>{formatDate(order.createdAt)}</span>
                            {order.recipientAddress && (
                              <>
                                <span>•</span>
                                <span className="flex items-center gap-0.5">
                                  <MapPin className="w-3 h-3" />
                                  {order.recipientAddress.city}, {order.recipientAddress.state}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })
          )}
        </div>
      )}

      {/* Credit wallet is shared with the handwritten mail studio. Legacy orders stay above. */}
      {activeTab === 'credits' && <MailCreditWallet />}
    </div>
  );
}
