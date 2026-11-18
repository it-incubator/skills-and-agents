import { McpModule, McpTransportType } from '@rekog/mcp-nest';
import { McpAuthModule } from './mcp-auth.module';
import { McpSuperadminGuard } from './mcp-superadmin.guard';
import { McpToolsService } from './mcp-tools.service';
import { McpToolRegistrar } from './mcp-tool-registrar';

/**
 * MCP-сервер (Streamable HTTP, stateless) на @rekog/mcp-nest. Путь —
 * `/<globalPrefix>/mcp`. Транспортом, контроллером и дискавери владеет
 * библиотека; мы даём guard (суперадмин-ключ) и регистрацию tool-спек.
 *
 * Контроллеров в нашем коде нет. Подключение в AppModule:
 *   imports:   [...mcpImports]
 *   providers: [...mcpProviders]
 * А модули, чьи use-case'ы/сервисы использует McpToolsService, должны быть
 * доступны AppModule (импортированы туда или экспортируют провайдеры).
 */
export const mcpImports = [
  McpAuthModule,
  McpModule.forRoot({
    name: '<SERVICE_NAME>-mcp', // TODO: имя сервиса
    version: '0.0.1',
    instructions:
      '<ONE-PARAGRAPH DESCRIPTION OF WHAT THE TOOLS DO>. ' + // TODO
      'Аутентификация: заголовок `x-mcp-superadmin-key`.',
    transport: McpTransportType.STREAMABLE_HTTP,
    mcpEndpoint: 'mcp',
    guards: [McpSuperadminGuard],
    streamableHttp: {
      statelessMode: true,
      enableJsonResponse: true,
    },
  }),
];

export const mcpProviders = [McpToolsService, McpToolRegistrar];
