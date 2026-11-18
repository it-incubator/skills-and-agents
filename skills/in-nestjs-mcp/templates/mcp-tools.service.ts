import { Injectable } from '@nestjs/common';
import { AnyToolSpec } from './define-tool';
// TODO: импортируй use-case'ы / сервисы, которые уже используют REST-контроллеры.
import { buildExampleTools } from './tools/example.tools';

/**
 * Собирает все tool-спеки. Сюда инжектятся ТЕ ЖЕ зависимости, что у REST-контроллеров:
 * QueryBus/CommandBus (CQRS) или сервисы/use-case'ы (классическая слоистая схема).
 * Прямого доступа к репозиториям/ORM из tool-слоя нет — иначе обходится бизнес-логика.
 *
 * Один домен — один файл `tools/<domain>.tools.ts` с функцией `build<Domain>Tools(deps)`.
 */
@Injectable()
export class McpToolsService {
  constructor(/* private readonly queryBus: QueryBus, private readonly commandBus: CommandBus */) {}

  buildTools(): AnyToolSpec[] {
    return [...buildExampleTools({})] as AnyToolSpec[];
  }
}
