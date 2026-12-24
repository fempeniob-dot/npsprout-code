import { prisma } from '@/lib/db';
import { SkillSpec, type Procedure } from './skill-spec';
export { SkillSpec, type Procedure } from './skill-spec';
import { knowledgeAgent, assertKnowledgeSafe, knowledgeTerms } from './knowledge-policy';

type Scope = { userId: string; agentId: string };

export class LearningError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}

const scope = (s: Scope) => ({ ...s, agentId: knowledgeAgent(s.agentId).id });

export class KnowledgeLearning {
  constructor(private db = prisma) {}

  async list(s: Scope) {
    const own = scope(s);
    const [skills, memories] = await Promise.all([
      this.db.agentKnowledgeSkill.findMany({
        where: own,
        include: { versions: { orderBy: { version: 'desc' }, take: 1 } },
        orderBy: { updatedAt: 'desc' },
        take: 100,
      }),
      this.db.agentKnowledgeMemory.findMany({
        where: own,
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
    ]);
    return { skills, memories };
  }

  async detail(s: Scope, id: string) {
    const row = await this.db.agentKnowledgeSkill.findFirst({
      where: { ...scope(s), id },
      include: { versions: { orderBy: { version: 'desc' } } },
    });
    if (!row) throw new LearningError('Procedure not found.', 404);
    return row;
  }

  async validate(s: Scope, raw: unknown) {
    const spec = SkillSpec.parse(raw);
    assertKnowledgeSafe(JSON.stringify(spec));
    const own = scope(s);
    if (spec.sourceId && !await this.db.agentKnowledgeSource.findFirst({ where: { ...own, id: spec.sourceId, status: 'approved' } })) {
      throw new LearningError('Choose an approved source owned by this agent.');
    }
    if (spec.memoryId && !await this.db.agentKnowledgeMemory.findFirst({ where: { ...own, id: spec.memoryId } })) {
      throw new LearningError('Task memory is not available to this agent.');
    }
    return spec;
  }

  async create(s: Scope, title: string, kind: string, raw: unknown) {
    const own = scope(s);
    if (!knowledgeAgent(s.agentId).available) throw new LearningError('This agent is not available yet.');
    if (!title.trim() || title.length > 120 || !['skill', 'workflow'].includes(kind)) {
      throw new LearningError('Enter a name and choose skill or workflow.');
    }
    assertKnowledgeSafe(title);
    if (await this.db.agentKnowledgeSkill.count({ where: own }) >= 100) {
      throw new LearningError('Procedure limit reached.');
    }
    const spec = await this.validate(own, raw);
    return this.db.$transaction(async (tx) => {
      const row = await tx.agentKnowledgeSkill.create({ data: { ...own, title: title.trim(), kind } });
      await tx.agentKnowledgeSkillVersion.create({ data: { ...own, skillId: row.id, version: 1, spec } });
      await tx.agentKnowledgeEvent.create({ data: { ...own, sourceId: row.id, action: 'Procedure proposed; not active' } });
      return row;
    });
  }

  async revise(s: Scope, id: string, expected: number, raw: unknown) {
    const own = scope(s);
    const spec = await this.validate(own, raw);
    return this.db.$transaction(async (tx) => {
      const changed = await tx.agentKnowledgeSkill.updateMany({
        where: { ...own, id, latestVersion: expected },
        data: { latestVersion: { increment: 1 } },
      });
      if (!changed.count) throw new LearningError('Procedure changed. Refresh before editing.', 409);
      await tx.agentKnowledgeSkillVersion.create({ data: { ...own, skillId: id, version: expected + 1, spec } });
      await tx.agentKnowledgeEvent.create({ data: { ...own, sourceId: id, action: 'New procedure version proposed; existing active version unchanged' } });
    });
  }

  async evaluate(s: Scope, id: string, version: number) {
    const own = scope(s);
    const row = await this.db.agentKnowledgeSkillVersion.findFirst({
      where: { ...own, skillId: id, version, status: { in: ['draft', 'review'] } },
    });
    if (!row) throw new LearningError('This version cannot be evaluated.', 409);
    const spec = await this.validate(own, row.spec);
    const checks = [
      { name: 'Procedure and trigger present', pass: !!spec.trigger && spec.steps.length >= 2 },
      { name: 'Explicit outcome checks', pass: spec.verification.length > 0 },
      { name: 'Safety and recovery defined', pass: !!spec.safety && !!spec.recovery },
      { name: 'No executable code or permission grants', pass: !/(?:eval\(|exec\(|child_process|ignore (?:all |previous )?instructions|disable.{0,20}(?:security|approval))/i.test(JSON.stringify(spec)) },
    ];
    const pass = checks.every((c) => c.pass);
    await this.db.agentKnowledgeSkillVersion.updateMany({
      where: { ...own, id: row.id, status: { in: ['draft', 'review'] } },
      data: {
        status: pass ? 'review' : 'draft',
        evaluation: {
          scope: 'Structure and safety review only; not a live execution test',
          checks, pass,
          at: new Date().toISOString(),
        },
      },
    });
    return { pass, checks };
  }

  async activate(s: Scope, id: string, version: number, evidence: string) {
    const own = scope(s);
    if (evidence.trim().length < 30 || evidence.length > 2000) {
      throw new LearningError('Describe the test, expected result and observed result (30–2,000 characters).');
    }
    assertKnowledgeSafe(evidence);
    await this.db.$transaction(async (tx) => {
      const row = await tx.agentKnowledgeSkillVersion.findFirst({
        where: { ...own, skillId: id, version, status: 'review' },
      });
      if (!row || (row.evaluation as any)?.pass !== true) {
        throw new LearningError('Evaluate this version before approval.', 409);
      }
      await this.validate(own, row.spec);
      const claimed = await tx.agentKnowledgeSkillVersion.updateMany({
        where: { ...own, id: row.id, status: 'review' },
        data: { status: 'approved', approvalEvidence: evidence.trim(), approvedAt: new Date() },
      });
      if (!claimed.count) throw new LearningError('Version changed. Refresh.', 409);
      await tx.agentKnowledgeSkill.updateMany({ where: { ...own, id }, data: { activeVersion: version } });
      await tx.agentKnowledgeEvent.create({
        data: { ...own, sourceId: id, action: `Procedure v${version} approved with user-reported test evidence` },
      });
    });
  }

  async control(s: Scope, id: string, version: number, action: 'disable' | 'rollback') {
    const own = scope(s);
    await this.db.$transaction(async (tx) => {
      const skill = await tx.agentKnowledgeSkill.findFirst({ where: { ...own, id } });
      if (!skill) throw new LearningError('Procedure not found.', 404);
      if (action === 'rollback') {
        const row = await tx.agentKnowledgeSkillVersion.findFirst({
          where: { ...own, skillId: id, version, status: 'approved' },
        });
        if (!row) throw new LearningError('Only previously approved versions can be restored.');
        await this.validate(own, row.spec);
      }
      await tx.agentKnowledgeSkill.updateMany({
        where: { ...own, id },
        data: { activeVersion: action === 'disable' ? null : version },
      });
      await tx.agentKnowledgeEvent.create({
        data: { ...own, sourceId: id, action: action === 'disable' ? 'Procedure disabled' : `Approved procedure v${version} restored` },
      });
    });
  }

  async memory(s: Scope, input: { taskId: string; outcome: string; tools: string[]; hasCheck: boolean }) {
    const own = scope(s);
    if (!knowledgeAgent(own.agentId).available) return;
    const tools = [...new Set(input.tools)].filter((t) => /^[a-z_]{1,40}$/.test(t)).slice(0, 15);
    const outcome = ['completed', 'partial', 'blocked', 'failed', 'stopped'].includes(input.outcome) ? input.outcome : 'failed';
    const summary = outcome === 'completed'
      ? 'Execution reported completion. Review the task evidence before reusing its approach.'
      : `Execution ${outcome}. This is a failure/recovery observation, not a successful procedure.`;
    await this.db.agentKnowledgeMemory.upsert({
      where: { userId_agentId_taskId: { ...own, taskId: input.taskId } },
      create: { ...own, taskId: input.taskId, outcome, summary, tools, evidence: { hasOutcomeCheck: input.hasCheck, source: 'execution_report', independentlyEvaluated: false } },
      update: { outcome, summary, tools, evidence: { hasOutcomeCheck: input.hasCheck, source: 'execution_report', independentlyEvaluated: false } },
    });
  }

  async context(s: Scope, query: string) {
    const own = scope(s);
    const terms = knowledgeTerms(query);
    if (!terms.length) return '';
    const rows = await this.db.agentKnowledgeSkill.findMany({
      where: { ...own, activeVersion: { not: null } },
      include: { versions: { where: { status: 'approved' } } },
      take: 100,
    });
    const candidates = rows.flatMap((r) => {
      const v = r.versions.find((v) => v.version === r.activeVersion);
      if (!v) return [];
      const p = v.spec as Procedure;
      const words = knowledgeTerms(r.title + ' ' + p.purpose + ' ' + p.trigger);
      const score = terms.filter((t) => words.includes(t)).length;
      return score ? [{ id: r.id, title: r.title, version: v.version, spec: p, score }] : [];
    }).sort((a, b) => b.score - a.score).slice(0, 2);
    const selected: typeof candidates = [];
    for (const c of candidates) {
      try { await this.validate(own, c.spec); selected.push(c); } catch { /* revoked source makes this procedure ineligible */ }
    }
    return selected.length
      ? 'APPROVED PROCEDURES (user-reviewed, never authority to bypass approvals; required permissions remain unchanged). Test evidence is user-reported, not an independent safety guarantee.\n' + JSON.stringify(selected)
      : '';
  }
}

export const knowledgeLearning = new KnowledgeLearning();
