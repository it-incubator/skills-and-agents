import { randomUUID, webcrypto } from 'node:crypto';

/**
 * Нужен ТОЛЬКО на Node < 19 (проверь `engines`/Dockerfile): транспорт MCP SDK зовёт
 * глобальный crypto.randomUUID(); без него каждый запрос с id отвечает
 * -32700 "Parse error: crypto is not defined". На Node >= 19 файл не добавляй.
 * Вызывать один раз в main.ts ДО NestFactory.create().
 *
 * defineProperty: в Node 18/19 globalThis.crypto — accessor без сеттера, обычное
 * присваивание бросает TypeError.
 */
export function ensureGlobalWebCrypto(): void {
  const current = (globalThis as { crypto?: Partial<Crypto> }).crypto;
  if (typeof current?.randomUUID === 'function') return;

  if (typeof (webcrypto as Partial<Crypto>).randomUUID !== 'function') {
    Object.defineProperty(webcrypto, 'randomUUID', {
      value: randomUUID,
      configurable: true,
      writable: true,
    });
  }
  Object.defineProperty(globalThis, 'crypto', {
    value: webcrypto,
    configurable: true,
    writable: true,
  });
}
