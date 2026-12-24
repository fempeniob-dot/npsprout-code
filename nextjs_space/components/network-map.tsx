'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Loader2, ZoomIn, ZoomOut, Maximize2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface Node {
  id: string;
  label: string;
  practiceName?: string;
  specialty?: string;
  stage: string;
  referralCount?: number;
  touchpointCount?: number;
  type?: string;
  // Simulation coords
  x?: number;
  y?: number;
  vx?: number;
  vy?: number;
}

interface Edge {
  source: string;
  target: string;
  strength: number;
  referralCount: number;
  stage: string;
}

const STAGE_COLORS: Record<string, string> = {
  you: '#23864f',
  to_contact: '#94a3b8',
  contacted: '#3b82f6',
  warm: '#f59e0b',
  referring: '#22c55e',
};

const STAGE_LABELS: Record<string, string> = {
  to_contact: 'To Contact',
  contacted: 'Contacted',
  warm: 'Warm',
  referring: 'Referring',
};

export function NetworkMap() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [nodes, setNodes] = useState<Node[]>([]);
  const [edges, setEdges] = useState<Edge[]>([]);
  const [loading, setLoading] = useState(true);
  const [hoveredNode, setHoveredNode] = useState<Node | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const animFrameRef = useRef<number>(0);
  const draggingRef = useRef(false);
  const lastMouseRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    fetch('/api/referral-contacts/network')
      .then(r => r.json())
      .then(data => {
        if (data.nodes) {
          // Initialize positions in a circle
          const centerX = 400;
          const centerY = 300;
          const arranged = data.nodes.map((n: Node, i: number) => {
            if (n.type === 'center' || n.id === 'you') {
              return { ...n, x: centerX, y: centerY, vx: 0, vy: 0 };
            }
            const angle = (i / (data.nodes.length - 1)) * Math.PI * 2;
            const radius = 120 + Math.random() * 80;
            return {
              ...n,
              x: centerX + Math.cos(angle) * radius,
              y: centerY + Math.sin(angle) * radius,
              vx: 0,
              vy: 0,
            };
          });
          setNodes(arranged);
          setEdges(data.edges || []);
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  // Simple force simulation
  const simulate = useCallback(() => {
    setNodes(prev => {
      const next = prev.map(n => ({ ...n }));
      const centerNode = next.find(n => n.id === 'you');
      if (!centerNode) return prev;

      // Forces
      for (let i = 0; i < next.length; i++) {
        const a = next[i];
        if (a.id === 'you') continue;

        // Repulsion between non-center nodes
        for (let j = i + 1; j < next.length; j++) {
          const b = next[j];
          if (b.id === 'you') continue;
          const dx = (b.x || 0) - (a.x || 0);
          const dy = (b.y || 0) - (a.y || 0);
          const dist = Math.sqrt(dx * dx + dy * dy) || 1;
          if (dist < 100) {
            const force = (100 - dist) * 0.03;
            const fx = (dx / dist) * force;
            const fy = (dy / dist) * force;
            a.vx = (a.vx || 0) - fx;
            a.vy = (a.vy || 0) - fy;
            b.vx = (b.vx || 0) + fx;
            b.vy = (b.vy || 0) + fy;
          }
        }

        // Attraction to center based on stage
        const edgeData = edges.find(e => e.target === a.id);
        const idealDist = a.stage === 'referring' ? 100 : a.stage === 'warm' ? 150 : a.stage === 'contacted' ? 200 : 240;
        const dx = (a.x || 0) - (centerNode.x || 0);
        const dy = (a.y || 0) - (centerNode.y || 0);
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        const diff = dist - idealDist;
        const force = diff * 0.01;
        a.vx = (a.vx || 0) - (dx / dist) * force;
        a.vy = (a.vy || 0) - (dy / dist) * force;

        // Damping
        a.vx = (a.vx || 0) * 0.85;
        a.vy = (a.vy || 0) * 0.85;

        a.x = (a.x || 0) + (a.vx || 0);
        a.y = (a.y || 0) + (a.vy || 0);
      }

      return next;
    });
  }, [edges]);

  // Run simulation
  useEffect(() => {
    if (nodes.length === 0) return;
    let tick = 0;
    const run = () => {
      if (tick < 150) {
        simulate();
        tick++;
        animFrameRef.current = requestAnimationFrame(run);
      }
    };
    animFrameRef.current = requestAnimationFrame(run);
    return () => cancelAnimationFrame(animFrameRef.current);
  }, [nodes.length > 0, simulate]);

  // Draw
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || nodes.length === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.scale(dpr, dpr);

    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.translate(pan.x + w / 2, pan.y + h / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-400, -300);

    // Draw edges
    for (const edge of edges) {
      const source = nodes.find(n => n.id === edge.source);
      const target = nodes.find(n => n.id === edge.target);
      if (!source || !target) continue;

      ctx.beginPath();
      ctx.moveTo(source.x || 0, source.y || 0);
      ctx.lineTo(target.x || 0, target.y || 0);
      ctx.strokeStyle = STAGE_COLORS[edge.stage] || '#e2e8f0';
      ctx.lineWidth = Math.max(1, Math.min(edge.strength * 0.5, 4));
      ctx.globalAlpha = 0.4;
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Show referral count on edge
      if (edge.referralCount > 0) {
        const mx = ((source.x || 0) + (target.x || 0)) / 2;
        const my = ((source.y || 0) + (target.y || 0)) / 2;
        ctx.fillStyle = '#22c55e';
        ctx.beginPath();
        ctx.arc(mx, my, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(edge.referralCount), mx, my);
      }
    }

    // Draw nodes
    for (const node of nodes) {
      const x = node.x || 0;
      const y = node.y || 0;
      const color = STAGE_COLORS[node.stage] || '#94a3b8';
      const radius = node.id === 'you' ? 24 : 12 + (node.referralCount || 0) * 2;

      // Glow for referring
      if (node.stage === 'referring') {
        ctx.beginPath();
        ctx.arc(x, y, radius + 4, 0, Math.PI * 2);
        ctx.fillStyle = `${color}30`;
        ctx.fill();
      }

      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Label
      ctx.fillStyle = '#1e293b';
      ctx.font = node.id === 'you' ? 'bold 11px system-ui' : '10px system-ui';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      const label = node.label.length > 14 ? node.label.slice(0, 12) + '…' : node.label;
      ctx.fillText(label, x, y + radius + 4);
    }

    ctx.restore();
  }, [nodes, edges, zoom, pan]);

  // Mouse interaction
  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (draggingRef.current) {
      const dx = e.clientX - lastMouseRef.current.x;
      const dy = e.clientY - lastMouseRef.current.y;
      setPan(prev => ({ x: prev.x + dx, y: prev.y + dy }));
      lastMouseRef.current = { x: e.clientX, y: e.clientY };
      return;
    }

    const rect = canvas.getBoundingClientRect();
    const mx = (e.clientX - rect.left - rect.width / 2 - pan.x) / zoom + 400;
    const my = (e.clientY - rect.top - rect.height / 2 - pan.y) / zoom + 300;

    let found: Node | null = null;
    for (const node of nodes) {
      const dx = (node.x || 0) - mx;
      const dy = (node.y || 0) - my;
      const r = node.id === 'you' ? 24 : 16;
      if (dx * dx + dy * dy < r * r) {
        found = node;
        break;
      }
    }
    setHoveredNode(found);
    canvas.style.cursor = found ? 'pointer' : draggingRef.current ? 'grabbing' : 'grab';
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (nodes.length <= 1) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <p className="text-sm text-muted-foreground">Add referral contacts to see your network map.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      <Card>
        <CardHeader className="pb-2 pt-4 px-4">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm">Referral Network</CardTitle>
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setZoom(z => Math.min(z + 0.2, 3))}>
                <ZoomIn className="w-3.5 h-3.5" />
              </Button>
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setZoom(z => Math.max(z - 0.2, 0.4))}>
                <ZoomOut className="w-3.5 h-3.5" />
              </Button>
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }}>
                <Maximize2 className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="px-4 pb-4">
          <div className="relative">
            <canvas
              ref={canvasRef}
              className="w-full rounded-lg border bg-gradient-to-br from-slate-50 to-white dark:from-slate-900 dark:to-slate-950"
              style={{ height: 450 }}
              onMouseMove={handleMouseMove}
              onMouseDown={(e) => { draggingRef.current = true; lastMouseRef.current = { x: e.clientX, y: e.clientY }; }}
              onMouseUp={() => { draggingRef.current = false; }}
              onMouseLeave={() => { draggingRef.current = false; setHoveredNode(null); }}
              onWheel={(e) => { e.preventDefault(); setZoom(z => Math.max(0.4, Math.min(3, z - e.deltaY * 0.001))); }}
            />

            {/* Tooltip */}
            {hoveredNode && hoveredNode.id !== 'you' && (
              <div className="absolute top-3 right-3 bg-background border rounded-lg shadow-lg p-3 max-w-[200px] pointer-events-none z-10">
                <p className="font-semibold text-sm">{hoveredNode.label}</p>
                {hoveredNode.practiceName && <p className="text-xs text-muted-foreground">{hoveredNode.practiceName}</p>}
                {hoveredNode.specialty && <p className="text-xs text-muted-foreground">{hoveredNode.specialty}</p>}
                <div className="flex items-center gap-1.5 mt-1.5">
                  <Badge variant="secondary" className="text-[9px] h-4" style={{ backgroundColor: `${STAGE_COLORS[hoveredNode.stage]}20`, color: STAGE_COLORS[hoveredNode.stage] }}>
                    {STAGE_LABELS[hoveredNode.stage] || hoveredNode.stage}
                  </Badge>
                  {(hoveredNode.referralCount || 0) > 0 && (
                    <Badge variant="secondary" className="text-[9px] h-4 bg-green-100 text-green-700">
                      {hoveredNode.referralCount} referral{hoveredNode.referralCount !== 1 ? 's' : ''}
                    </Badge>
                  )}
                </div>
                <p className="text-[10px] text-muted-foreground mt-1">{hoveredNode.touchpointCount || 0} touchpoints</p>
              </div>
            )}
          </div>

          {/* Legend */}
          <div className="flex flex-wrap items-center gap-3 mt-3">
            {Object.entries(STAGE_LABELS).map(([stage, label]) => (
              <div key={stage} className="flex items-center gap-1.5">
                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: STAGE_COLORS[stage] }} />
                <span className="text-xs text-muted-foreground">{label}</span>
              </div>
            ))}
            <div className="flex items-center gap-1.5">
              <div className="w-4 h-4 rounded-full bg-green-500 flex items-center justify-center">
                <span className="text-[7px] text-white font-bold">N</span>
              </div>
              <span className="text-xs text-muted-foreground">Referrals received</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
