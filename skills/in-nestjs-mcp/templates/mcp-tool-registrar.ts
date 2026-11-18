import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { McpRegistryService } from '@rekog/mcp-nest';
import { z } from 'zod';
import { McpToolsService } from './mcp-tools.service';
import { AnyToolSpec, McpToolResult } from './define-tool';

/**
 * Регистрирует tool-спеки (McpToolsService.buildTools) в динамическом реестре
 * @rekog. Аннотации выводятся из полей спеки — забыть write-предупреждение нельзя.
 *
 * Авторизации здесь нет: до tools доходит только запрос, прошедший McpSuperadminGuard
 * (у суперадмина полные права, роли/Casbin не нужны).
 */
@Injectable()
export class McpToolRegistrar implements OnApplicationBootstrap {
  private readonly logger = new Logger(McpToolRegistrar.name);

  constructor(
    private readonly registry: McpRegistryService,
    private readonly toolsService: McpToolsService,
  ) {}

  onApplicationBootstrap(): void {
    const tools = this.toolsService.buildTools();
    for (const tool of tools) {
      this.registry.registerTool({
        name: tool.name,
        description: tool.description,
        parameters: z.object(tool.inputSchema),
        annotations: {
          title: tool.title,
          readOnlyHint: !tool.mutating,
          openWorldHint: false,
          destructiveHint: tool.destructive ?? false,
        },
        handler: (args) => this.runTool(tool, args),
      });
    }
    this.logger.log(`Registered ${tools.length} MCP tools`);
  }

  /**
   * Ловим ЛЮБОЕ исключение хендлера и превращаем в контролируемую tool-ошибку
   * (isError). MCP-контракт: ошибка конкретного вызова — isError, а не разрыв RPC;
   * к тому же для dynamic-tool @rekog не умеет сам оформить throw.
   * Не светим внутренности: HttpException-сообщения tool сам маппит через
   * mapHttpError, здесь — последний рубеж.
   */
  private async runTool(
    tool: AnyToolSpec,
    args: Record<string, unknown>,
  ): Promise<McpToolResult> {
    try {
      return await tool.handler(args as Parameters<typeof tool.handler>[0]);
    } catch (err) {
      this.logger.error(
        `Tool "${tool.name}" failed`,
        err instanceof Error ? err.stack : String(err),
      );
      return {
        isError: true,
        content: [
          {
            type: 'text',
            text: err instanceof Error ? err.message : String(err),
          },
        ],
      };
    }
  }
}
