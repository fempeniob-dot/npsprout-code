import { prisma } from '@/lib/db';
import { knowledgeAgent } from './knowledge-policy';

export type IntegrationKind = 'connector' | 'mcp' | 'plugin';
export type ConnectionStatus = 'connected' | 'disconnected' | 'error';
export type AssignmentStatus = 'active' | 'disabled' | 'revoked';

export const INTEGRATION_LABELS: Record<IntegrationKind, string> = {
  connector: 'Connectors',
  mcp: 'MCP Servers',
  plugin: 'Plugins',
};

/** Pre-defined connector catalogue for discovery. */
export const CONNECTOR_CATALOGUE: { name: string; description: string; tools: string[]; icon?: string }[] = [
  { name: 'Gmail', description: 'Read and send email through Gmail.', tools: ['send_email', 'read_inbox', 'search_email', 'draft_email'], icon: 'mail' },
  { name: 'Google Calendar', description: 'Manage calendar events and scheduling.', tools: ['create_event', 'list_events', 'update_event', 'delete_event'], icon: 'calendar' },
  { name: 'Google Drive', description: 'Access and manage files in Google Drive.', tools: ['list_files', 'read_file', 'upload_file', 'share_file'], icon: 'hard-drive' },
  { name: 'Slack', description: 'Send messages and manage Slack channels.', tools: ['send_message', 'list_channels', 'read_channel', 'post_update'], icon: 'message-square' },
  { name: 'Google Sheets', description: 'Read and write spreadsheet data.', tools: ['read_sheet', 'write_sheet', 'create_sheet', 'append_rows'], icon: 'table' },
];

export class IntegrationError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}

const connectionFields = {
  id: true, userId: true, kind: true, name: true, description: true, endpoint: true,
  status: true, statusError: true, tools: true, config: true, createdAt: true, updatedAt: true,
} as const;

const assignmentFields = {
  id: true, userId: true, agentId: true, connectionId: true, toolName: true,
  status: true, createdAt: true, updatedAt: true,
  connection: { select: { id: true, kind: true, name: true, description: true, tools: true, status: true } },
} as const;

export class IntegrationService {
  constructor(private db = prisma) {}

  private own(userId: string) { return { userId }; }
  private scope(userId: string, agentId: string) {
    return { userId, agentId: knowledgeAgent(agentId).id };
  }

  /** List all connections for a user. */
  async listConnections(userId: string) {
    return this.db.agentToolConnection.findMany({
      where: this.own(userId),
      select: connectionFields,
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  /** List assignments for a specific agent. */
  async listAssignments(userId: string, agentId: string) {
    const scope = this.scope(userId, agentId);
    return this.db.agentToolAssignment.findMany({
      where: scope,
      select: assignmentFields,
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }

  /** Create or reconnect a tool connection. */
  async connect(userId: string, input: { kind: IntegrationKind; name: string; description?: string; endpoint?: string; tools?: string[]; config?: string }) {
    const name = input.name.trim();
    if (!name || name.length > 120) throw new IntegrationError('Enter a connection name up to 120 characters.');
    if (!['connector', 'mcp', 'plugin'].includes(input.kind)) throw new IntegrationError('Invalid connection type.');

    // For connectors, seed tools from catalogue
    let tools = input.tools || [];
    if (input.kind === 'connector' && !tools.length) {
      const cat = CONNECTOR_CATALOGUE.find(c => c.name.toLowerCase() === name.toLowerCase());
      if (cat) tools = cat.tools;
    }

    const existing = await this.db.agentToolConnection.findUnique({
      where: { userId_kind_name: { userId, kind: input.kind, name } },
      select: connectionFields,
    });
    if (existing) {
      // Reconnect
      return this.db.agentToolConnection.update({
        where: { id: existing.id },
        data: { status: 'connected', statusError: null, tools: tools.length ? tools : existing.tools, endpoint: input.endpoint || existing.endpoint },
        select: connectionFields,
      });
    }

    if (await this.db.agentToolConnection.count({ where: this.own(userId) }) >= 50) {
      throw new IntegrationError('Connection limit reached (50).');
    }

    return this.db.agentToolConnection.create({
      data: {
        userId, kind: input.kind, name, description: (input.description || '').slice(0, 500),
        endpoint: (input.endpoint || '').slice(0, 2000), tools, status: 'connected',
        config: (input.config || '{}').slice(0, 5000),
      },
      select: connectionFields,
    });
  }

  /** Disconnect (soft-delete) a connection and revoke all agent assignments. */
  async disconnect(userId: string, connectionId: string) {
    const conn = await this.db.agentToolConnection.findFirst({ where: { id: connectionId, userId } });
    if (!conn) throw new IntegrationError('Connection not found.', 404);

    await this.db.$transaction([
      this.db.agentToolAssignment.updateMany({
        where: { connectionId, userId, status: 'active' },
        data: { status: 'revoked' },
      }),
      this.db.agentToolConnection.update({
        where: { id: connectionId },
        data: { status: 'disconnected' },
      }),
    ]);
  }

  /** Remove a connection and all its assignments permanently. */
  async remove(userId: string, connectionId: string) {
    const conn = await this.db.agentToolConnection.findFirst({ where: { id: connectionId, userId } });
    if (!conn) throw new IntegrationError('Connection not found.', 404);
    await this.db.agentToolConnection.delete({ where: { id: connectionId } });
  }

  /** Assign specific tools from a connection to an agent. */
  async assign(userId: string, agentId: string, connectionId: string, toolNames: string[]) {
    const scope = this.scope(userId, agentId);
    const agent = knowledgeAgent(agentId);
    if (!agent.available) throw new IntegrationError('This agent is not available yet.');

    const conn = await this.db.agentToolConnection.findFirst({ where: { id: connectionId, userId } });
    if (!conn) throw new IntegrationError('Connection not found.', 404);
    if (conn.status !== 'connected') throw new IntegrationError('Reconnect this integration before assigning tools.');

    // Validate tool names against connection's discovered tools
    const validTools = conn.tools;
    const names = toolNames.length ? toolNames : ['*'];
    for (const t of names) {
      if (t !== '*' && validTools.length && !validTools.includes(t)) {
        throw new IntegrationError(`Tool "${t}" is not available on this connection.`);
      }
    }

    const created = [];
    for (const toolName of names) {
      const existing = await this.db.agentToolAssignment.findUnique({
        where: { userId_agentId_connectionId_toolName: { userId: scope.userId, agentId: scope.agentId, connectionId, toolName } },
      });
      if (existing) {
        if (existing.status !== 'active') {
          await this.db.agentToolAssignment.update({ where: { id: existing.id }, data: { status: 'active' } });
        }
        created.push(existing);
      } else {
        created.push(await this.db.agentToolAssignment.create({
          data: { userId: scope.userId, agentId: scope.agentId, connectionId, toolName, status: 'active' },
        }));
      }
    }
    return created;
  }

  /** Change assignment status (disable / revoke / re-enable). */
  async updateAssignment(userId: string, assignmentId: string, status: AssignmentStatus) {
    const row = await this.db.agentToolAssignment.findFirst({ where: { id: assignmentId, userId } });
    if (!row) throw new IntegrationError('Assignment not found.', 404);
    return this.db.agentToolAssignment.update({ where: { id: assignmentId }, data: { status } });
  }

  /** Remove an assignment permanently. */
  async removeAssignment(userId: string, assignmentId: string) {
    const row = await this.db.agentToolAssignment.findFirst({ where: { id: assignmentId, userId } });
    if (!row) throw new IntegrationError('Assignment not found.', 404);
    await this.db.agentToolAssignment.delete({ where: { id: assignmentId } });
  }

  /** Get the tool context string for an agent's runtime (injected into the planner). */
  async toolsContext(userId: string, agentId: string): Promise<string> {
    const agent = knowledgeAgent(agentId);
    if (!agent.available) return '';
    const assignments = await this.db.agentToolAssignment.findMany({
      where: { userId, agentId: agent.id, status: 'active' },
      select: {
        toolName: true,
        connection: { select: { kind: true, name: true, description: true, tools: true, status: true } },
      },
      take: 100,
    });
    const active = assignments.filter(a => a.connection.status === 'connected');
    if (!active.length) return '';

    // Group by connection
    const byConn = new Map<string, { kind: string; name: string; description: string; tools: string[] }>();
    for (const a of active) {
      const key = a.connection.name;
      if (!byConn.has(key)) {
        byConn.set(key, { kind: a.connection.kind, name: a.connection.name, description: a.connection.description, tools: [] });
      }
      const entry = byConn.get(key)!;
      if (a.toolName === '*') {
        entry.tools = a.connection.tools;
      } else {
        entry.tools.push(a.toolName);
      }
    }

    const lines = [...byConn.values()].map(c =>
      `${c.kind.toUpperCase()}: ${c.name} — ${c.description}. Available tools: ${c.tools.join(', ') || 'all'}`
    );

    return 'ASSIGNED TOOLS AND INTEGRATIONS for this agent. Use these tools when the task requires their capabilities. Request user approval before sensitive actions.\n' + lines.join('\n');
  }
}

export const integrationService = new IntegrationService();
