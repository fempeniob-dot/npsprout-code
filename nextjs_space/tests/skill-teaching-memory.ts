// Isolated skill persistence: never connects to member data.
export function skillMemory() {
  let serial = 0;
  const skills: any[] = [], versions: any[] = [], events: any[] = [];
  const match = (row: any, where: any): boolean => Object.entries(where || {}).every(([key, value]: any) => {
    if (value && typeof value === 'object') {
      if ('in' in value) return value.in.includes(row[key]);
      if ('not' in value) return row[key] !== value.not;
    }
    return row[key] === value;
  });
  const materialize = (row: any, args: any) => {
    if (!row) return null;
    const copy = structuredClone(row);
    if (args.include?.versions) {
      const options = args.include.versions;
      copy.versions = versions.filter(v => v.skillId === row.id && match(v, options.where)).sort((a, b) => b.version - a.version).slice(0, options.take || versions.length).map(v => structuredClone(v));
    }
    return copy;
  };
  const table = (rows: any[], defaults = {}) => ({
    findFirst: async (args: any) => materialize(rows.find(r => match(r, args.where)), args),
    findMany: async (args: any = {}) => rows.filter(r => match(r, args.where)).slice(0, args.take || rows.length).map(r => materialize(r, args)),
    count: async (args: any) => rows.filter(r => match(r, args.where)).length,
    create: async ({ data }: any) => { const row = { id: `fixture-${++serial}`, ...defaults, ...structuredClone(data) }; rows.push(row); return structuredClone(row); },
    updateMany: async ({ where, data }: any) => {
      const found = rows.filter(r => match(r, where));
      for (const row of found) for (const [key, value] of Object.entries(data) as any) row[key] = value && typeof value === 'object' && 'increment' in value ? row[key] + value.increment : structuredClone(value);
      return { count: found.length };
    },
  });
  const db: any = { agentKnowledgeSkill: table(skills, { latestVersion: 1, activeVersion: null }), agentKnowledgeSkillVersion: table(versions, { status: 'draft', evaluation: null }), agentKnowledgeEvent: table(events), agentKnowledgeSource: table([]), agentKnowledgeMemory: table([]) };
  db.$transaction = async (fn: any) => fn(db);
  return { db, skills, versions, events };
}
