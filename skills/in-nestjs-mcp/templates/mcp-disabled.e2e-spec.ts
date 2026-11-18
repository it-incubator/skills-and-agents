import { INestApplication } from '@nestjs/common';
// TODO: initSettings проекта (с возможностью override провайдера) + McpTestManager.
// import { McpConfig } from '<path>/mcp.config';  // или ConfigService, если без своего конфига

/**
 * ОТДЕЛЬНЫЙ spec-файл: второй Nest-app в одном jest-процессе падает на глобальных
 * синглтонах (prom-client: "http_requests_total already registered" и т.п.).
 * Проверяет fail-closed: ключ не сконфигурирован → MCP закрыт для всех.
 */
describe('MCP server — ключ не сконфигурирован', () => {
  let app: INestApplication;

  beforeAll(async () => {
    // ({ app } = await initSettings({ customize: (b) =>
    //   b.overrideProvider(McpConfig).useValue({ MCP_SUPERADMIN_KEY: '', MCP_MAX_ROWS: 100 }) }));
  });

  afterAll(async () => {
    await app.close();
  });

  it('пустой MCP_SUPERADMIN_KEY → любой запрос (без ключа / пустой / «верный») → 401', async () => {
    // expect((await mcp.toolsList()).status).toBe(401);
    // expect((await mcp.toolsList('')).status).toBe(401);
    // expect((await mcp.toolsList('test-mcp-superadmin-key')).status).toBe(401);
  });
});
