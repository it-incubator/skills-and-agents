import { z, ZodRawShape } from 'zod';

/**
 * Результат tool'а. Свой тип вместо импорта из @modelcontextprotocol/sdk:
 * SDK — чистый ESM с exports-картой, а node10-резолюция TypeScript (дефолт для
 * module: commonjs) её не читает. Структура совпадает с McpToolResult SDK.
 */
export type McpToolResult = {
  content: Array<{ type: 'text'; text: string }>;
  isError?: boolean;
};

/**
 * Маркер write-операции. Описание ЛЮБОГО mutating-tool обязано начинаться с него —
 * и модель, и человек видят предупреждение ещё до вызова. defineTool проверяет это
 * при регистрации, чтобы правило нельзя было обойти по невнимательности.
 */
export const WRITE_MARKER = '⚠️ ИЗМЕНЯЕТ ДАННЫЕ:';

export type ToolSpec<Shape extends ZodRawShape = ZodRawShape> = {
  name: string;
  title: string;
  description: string;
  /** zod raw shape — SDK строит из него JSON-schema и валидирует args. */
  inputSchema: Shape;
  /** true → tool пишет данные: readOnlyHint=false + обязательный WRITE_MARKER. */
  mutating?: boolean;
  /** → destructiveHint. true для необратимых операций (удаление, перезапись). */
  destructive?: boolean;
  handler: (
    args: z.infer<z.ZodObject<Shape>>,
  ) => Promise<McpToolResult> | McpToolResult;
};

/** Тип-ластик: список tool'ов с разными схемами хранится единообразно. */
export type AnyToolSpec = ToolSpec<ZodRawShape>;

/**
 * Фабрика спецификации tool'а. Generic `Shape` прокидывает инференс zod-схемы в
 * `args` хендлера — автор пишет типизированный handler, а не `args: unknown`.
 */
export function defineTool<Shape extends ZodRawShape>(
  spec: ToolSpec<Shape>,
): ToolSpec<Shape> {
  if (spec.mutating && !spec.description.trimStart().startsWith(WRITE_MARKER)) {
    throw new Error(
      `MCP tool "${spec.name}" is mutating but its description does not start ` +
        `with the write-marker "${WRITE_MARKER}".`,
    );
  }
  return spec;
}
