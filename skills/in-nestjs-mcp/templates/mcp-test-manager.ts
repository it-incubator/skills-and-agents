import { INestApplication } from '@nestjs/common';
import request from 'supertest'; // если в проекте `import * as request` — поправь под него

export const MCP_SUPERADMIN_HEADER = 'x-mcp-superadmin-key';

/**
 * HTTP-обёртка MCP-эндпоинта (POST /<prefix>/mcp, JSON-RPC / Streamable HTTP).
 * `superadminKey: undefined` → заголовка нет вообще (кейс «без авторизации»).
 */
export class McpTestManager {
  constructor(
    private readonly app: INestApplication,
    private readonly path = '/api/mcp', // TODO: <globalPrefix>/mcp
  ) {}

  private post(body: unknown, superadminKey?: string) {
    const req = request(this.app.getHttpServer())
      .post(this.path)
      .set('accept', 'application/json, text/event-stream');
    if (superadminKey !== undefined) {
      req.set(MCP_SUPERADMIN_HEADER, superadminKey);
    }
    return req.send(body as object);
  }

  initialize(superadminKey?: string) {
    return this.post(
      {
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: {
          protocolVersion: '2025-06-18',
          capabilities: {},
          clientInfo: { name: 'e2e', version: '0.0.0' },
        },
      },
      superadminKey,
    );
  }

  toolsList(superadminKey?: string) {
    return this.post(
      { jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} },
      superadminKey,
    );
  }

  callTool(name: string, args: Record<string, unknown>, superadminKey?: string) {
    return this.post(
      {
        jsonrpc: '2.0',
        id: 3,
        method: 'tools/call',
        params: { name, arguments: args },
      },
      superadminKey,
    );
  }
}
