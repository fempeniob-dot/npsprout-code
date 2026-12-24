import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

// The hosted database sits behind a pooler capped at 15 sessions shared by the
// preview and production servers. Prisma's default pool is sized from CPU count
// (num_cpus * 2 + 1 = 65 on this machine), so any burst of parallel queries
// could exhaust the pooler with "max clients reached". Several deployed copies
// plus the preview share those 15 slots, so each keeps a single connection. Cap it and
// let Prisma queue excess queries instead (pool_timeout is generous because the
// statement timeout is only 5s, so queued work drains quickly).
function withPoolLimits(url: string | undefined): string | undefined {
  if (!url) return url
  const connection = new URL(url)
  // Enforce the cap even when the supplied URL contains a larger pool setting.
  connection.searchParams.set('connection_limit', '1')
  if (!connection.searchParams.has('pool_timeout')) {
    connection.searchParams.set('pool_timeout', '30')
  }
  return connection.toString()
}

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({ datasourceUrl: withPoolLimits(process.env.DATABASE_URL) })

// Reuse one client per server process in every environment, so no code path
// can open a second pool against the 15-session limit.
globalForPrisma.prisma = prisma
