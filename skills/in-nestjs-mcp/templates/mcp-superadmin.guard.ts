import { createHash, timingSafeEqual } from 'node:crypto';
import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Request } from 'express';

/** Заголовок статик-ключа суперадмина. */
export const MCP_SUPERADMIN_HEADER = 'x-mcp-superadmin-key';

/**
 * Guard MCP-эндпоинта. Единственный режим аутентификации — суперадмин-ключ из env:
 * заголовок `x-mcp-superadmin-key` === непустой MCP_SUPERADMIN_KEY → полные права
 * (все tools, включая write). Иначе → 401 до транспорта и tools.
 *
 * - Ключ не задан / пуст → MCP выключен: любой запрос → 401 (fail-closed).
 * - Сравнение константного времени (хэш + timingSafeEqual), чтобы не светить
 *   длину/префикс ключа по таймингу.
 * - Ключ нигде не логируем.
 *
 * Если в проекте конфиг читается через свой класс (validated config) — замени
 * ConfigService на него; читать нужно значение MCP_SUPERADMIN_KEY.
 */
@Injectable()
export class McpSuperadminGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const expected = this.config.get<string>('MCP_SUPERADMIN_KEY') ?? '';
    const provided = request.header(MCP_SUPERADMIN_HEADER) ?? '';

    if (expected && provided && safeEqual(provided, expected)) {
      return true;
    }
    throw new UnauthorizedException('Unauthorized');
  }
}

function safeEqual(a: string, b: string): boolean {
  const ha = createHash('sha256').update(a).digest();
  const hb = createHash('sha256').update(b).digest();
  return timingSafeEqual(ha, hb);
}
