import { HttpException } from '@nestjs/common';
import { McpToolResult } from './define-tool';

/** Общие хелперы сборки tool-ответов. Ответы — Markdown-текст, ошибки — isError. */

export const text = (md: string): McpToolResult => ({
  content: [{ type: 'text', text: md }],
});

export const errResult = (msg: string): McpToolResult => ({
  isError: true,
  content: [{ type: 'text', text: msg }],
});

/**
 * Бизнес-ошибка use-case'а (NotFound/BadRequest/Conflict/... — любой HttpException)
 * → tool-ошибка с тем же сообщением, что увидел бы REST-клиент. Всё остальное
 * (баг, недоступная БД) пробрасываем — registrar превратит в isError.
 * ВНИМАНИЕ: в цикле batch-tool'а mapHttpError НЕ использовать — он перебрасывает
 * не-HttpException и один сбой оборвёт весь батч; там ловим `err` сами и пишем
 * `err instanceof Error ? err.message : String(err)` в строку результата элемента.
 */
export const mapHttpError = (err: unknown): McpToolResult => {
  if (err instanceof HttpException) {
    return errResult(err.message);
  }
  throw err;
};

/** Ячейка Markdown-таблицы: экранирует `|` и переносы, null/undefined → «—». */
export const cell = (v: unknown): string => {
  if (v === null || v === undefined || v === '') return '—';
  const str = typeof v === 'object' ? JSON.stringify(v) : String(v as string);
  return str.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
};

export const mdTable = (headers: string[], rows: string[][]): string => {
  const head = `| ${headers.join(' | ')} |`;
  const sep = `| ${headers.map(() => '---').join(' | ')} |`;
  const body = rows.map((r) => `| ${r.join(' | ')} |`);
  return [head, sep, ...body].join('\n');
};
