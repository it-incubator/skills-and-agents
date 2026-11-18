import { z } from 'zod';
import { defineTool, WRITE_MARKER } from '../define-tool';
import { cell, mapHttpError, mdTable, text } from '../tool-helpers';

/**
 * ПРИМЕР — замени на реальный домен. Правила:
 *  1. Tool = тонкий адаптер над ТЕМ ЖЕ use-case'ом/query, что вызывает REST-контроллер.
 *     Никакой своей бизнес-логики и прямых обращений к репозиториям.
 *  2. zod-схема зеркалит class-validator-ограничения REST-DTO (ValidationPipe для MCP
 *     не работает!): те же enum'ы (z.nativeEnum(RealEnum)), min/max, обязательность.
 *  3. Ошибки use-case'а (HttpException) → mapHttpError; ответ — Markdown.
 *  4. Каждый write-tool: mutating: true + описание начинается с WRITE_MARKER;
 *     необратимые — ещё и destructive: true.
 *  5. Списки ограничены (limit по умолчанию/потолок), чтобы не залить контекст модели.
 */

type Deps = {
  // QUERY-вариант (CQRS):   queryBus: QueryBus
  // COMMAND-вариант (CQRS): commandBus: CommandBus
  // сервисный вариант:      itemsService: ItemsService  (тот же, что в контроллере)
};

export function buildExampleTools(_deps: Deps) {
  const listItems = defineTool({
    name: 'list_items',
    title: 'Список элементов',
    description: 'Список элементов с фильтрами и пагинацией. Read-only.',
    mutating: false,
    inputSchema: {
      search: z.string().optional(),
      page: z.number().int().min(1).optional(),
      limit: z.number().int().min(1).max(100).optional(),
    },
    handler: async (args) => {
      // const res = await deps.itemsService.findAll({ ...args });  // как в контроллере
      const rows: string[][] = []; // res.data.map(i => [cell(i.id), cell(i.name)])
      return text(`## Элементы\n\n${mdTable(['id', 'name'], rows)}`);
    },
  });

  const createItem = defineTool({
    name: 'create_item',
    title: `${WRITE_MARKER} Создать элемент`,
    description: `${WRITE_MARKER} Создаёт элемент. Необратимо без явного удаления.`,
    mutating: true,
    destructive: false,
    inputSchema: {
      name: z.string().min(1),
    },
    handler: async (args) => {
      try {
        // const created = await deps.itemsService.create(args);  // как в контроллере
        return text(`Готово: создан элемент ${cell(args.name)}.`);
      } catch (err) {
        return mapHttpError(err);
      }
    },
  });

  return [listItems, createItem];
}
