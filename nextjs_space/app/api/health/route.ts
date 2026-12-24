export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

interface CheckResult {
  name: string;
  status: 'pass' | 'fail' | 'warn';
  duration: number;
  message?: string;
}

async function runCheck(name: string, fn: () => Promise<void>): Promise<CheckResult> {
  const start = Date.now();
  try {
    await fn();
    return { name, status: 'pass', duration: Date.now() - start };
  } catch (error: any) {
    return { name, status: 'fail', duration: Date.now() - start, message: error?.message?.substring(0, 200) || 'Unknown error' };
  }
}

export async function GET() {
  const start = Date.now();
  const checks: CheckResult[] = [];

  // 1. Database connectivity
  checks.push(await runCheck('database', async () => {
    await prisma.$queryRaw`SELECT 1`;
  }));

  // 2. User table accessible
  checks.push(await runCheck('user_table', async () => {
    await prisma.user.count();
  }));

  // 3. Core tables accessible
  checks.push(await runCheck('core_tables', async () => {
    await Promise.all([
      prisma.moveTemplate.count(),
      prisma.course.count(),
      prisma.template.count(),
    ]);
  }));

  // 4. LLM API reachable
  checks.push(await runCheck('llm_api', async () => {
    const apiKey = process.env.ABACUSAI_API_KEY;
    if (!apiKey) throw new Error('ABACUSAI_API_KEY not configured');
    const res = await fetch('https://apps.abacus.ai/v1/models', {
      headers: { 'Authorization': `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) throw new Error(`LLM API responded ${res.status}`);
  }));

  // 5. Auth system
  checks.push(await runCheck('auth_system', async () => {
    const nextauthUrl = process.env.NEXTAUTH_URL;
    if (!nextauthUrl) throw new Error('NEXTAUTH_URL not configured');
    const res = await fetch(`${nextauthUrl}/api/auth/providers`, {
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) throw new Error(`Auth providers responded ${res.status}`);
  }));

  // 6. Event tracking system
  checks.push(await runCheck('event_tracking', async () => {
    await prisma.userEvent.count();
  }));

  const totalDuration = Date.now() - start;
  const failedCount = checks.filter(c => c.status === 'fail').length;
  const totalCount = checks.length;
  const status = failedCount === 0 ? 'healthy' : failedCount <= 1 ? 'degraded' : 'unhealthy';

  // Store result
  try {
    await prisma.healthCheck.create({
      data: {
        checkType: 'full',
        status,
        results: JSON.stringify(checks),
        duration: totalDuration,
        failedCount,
        totalCount,
      },
    });
  } catch (e) {
    console.error('[Health Check] Failed to store result:', e);
  }

  return NextResponse.json({
    status,
    duration: totalDuration,
    checks,
    failedCount,
    totalCount,
    timestamp: new Date().toISOString(),
    // Marker added to verify the Abacus <-> GitHub collaboration workflow.
    collaborationCheck: 'ok',
  });
}
