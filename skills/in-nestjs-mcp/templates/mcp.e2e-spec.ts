import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { McpTestManager } from './mcp-test-manager';
// TODO: импортируй initSettings/cleanup из e2e-инфраструктуры проекта.

type ToolResult = { isError?: boolean; content: Array<{ text: string }> };
type RpcBody = { result: ToolResult; error?: unknown };

// supertest отдаёт body как any — типизируем явно, иначе строгий eslint
// (no-unsafe-*) завалит файл.
const resultOf = (res: request.Response): ToolResult =>
  (res.body as RpcBody).result;
/** tool-ошибка (isError) ИЛИ JSON-RPC error (zod-валидация args) — отказ вызова. */
const failed = (res: request.Response): boolean =>
  Boolean((res.body as RpcBody).error) || Boolean(resultOf(res)?.isError);

/**
 * Минимальный набор e2e для MCP-слоя. Ключ задаётся в .env.testing
 * (MCP_SUPERADMIN_KEY=test-mcp-superadmin-key) — тест читает его оттуда же.
 */
describe('MCP server (superadmin key)', () => {
  let app: INestApplication;
  let mcp: McpTestManager;
  const KEY = 'test-mcp-superadmin-key';

  beforeAll(async () => {
    // ({ app } = await initSettings());
    mcp = new McpTestManager(app);
  });

  afterAll(async () => {
    await app.close();
  });

  it('без ключа → 401', async () => {
    const res = await mcp.toolsList(undefined);
    expect(res.status).toBe(401);
  });

  it('неверный ключ → 401', async () => {
    const res = await mcp.toolsList('wrong-key');
    expect(res.status).toBe(401);
  });

  it('верный ключ: initialize → 200', async () => {
    const res = await mcp.initialize(KEY);
    expect(res.status).toBe(200);
  });

  it('верный ключ: tools/list содержит ожидаемые tools и аннотации', async () => {
    const res = await mcp.toolsList(KEY);
    expect(res.status).toBe(200);
    const tools = res.body.result.tools as Array<{
      name: string;
      annotations?: { readOnlyHint?: boolean };
    }>;
    expect(tools.map((t) => t.name)).toEqual(
      expect.arrayContaining(['list_items', 'create_item']), // TODO: реальные имена
    );
    expect(tools.find((t) => t.name === 'create_item')?.annotations?.readOnlyHint).toBe(false);
  });

  // Невалидный ввод может прийти как JSON-RPC error ИЛИ как isError — проверяй failed(res),
  // и обязательно убеждайся, что данные НЕ созданы (запрос в БД/REST).

  // TODO: на каждый write-tool — вызвать через MCP и проверить, что данные
  // реально появились (через REST-эндпоинт или БД) и что невалидный ввод → isError.
  it('write-tool: валидный вызов создаёт данные, невалидный → isError', async () => {
    // const ok = await mcp.callTool('create_item', { name: 'x' }, KEY);
    // expect(ok.body.result.isError).toBeFalsy();
  });
});
