import { Global, Module } from '@nestjs/common';
import { McpSuperadminGuard } from './mcp-superadmin.guard';

/**
 * Guard вынесен в ОТДЕЛЬНЫЙ @Global-модуль.
 *
 * Зачем global: контроллер MCP создаёт @rekog внутри своего динамического
 * McpModule и резолвит guard'ы (`guards: [McpSuperadminGuard]`) в ЕГО инжекторе,
 * а не в AppModule. Обычный провайдер AppModule там не виден → DI-ошибка при
 * старте. @Global кладёт экспортируемый guard в глобальный скоуп, откуда его
 * достаёт McpModule. ConfigService должен быть global (ConfigModule.isGlobal) —
 * если нет, добавь `imports: [ConfigModule]`.
 */
@Global()
@Module({
  providers: [McpSuperadminGuard],
  exports: [McpSuperadminGuard],
})
export class McpAuthModule {}
