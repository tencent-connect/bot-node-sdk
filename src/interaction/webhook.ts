/**
 * Webhook HTTP 回调处理模块
 * 对齐 Go SDK interaction/webhook 包
 *
 * 功能：
 * - 签名验证
 * - 心跳 ACK
 * - 回调校验（OpCode 13）
 * - 事件分发
 */
import { IncomingMessage, ServerResponse } from 'http';
import { verify, generate, HEADER_TIMESTAMP } from './signature';
import type {
  WebhookPayload,
  WebhookACK,
  WHValidationReq,
  WHValidationRsp,
  WebhookCredentials,
  WebhookEventHandler,
} from '@src/types/openapi/v1/webhook';
import { OpCode } from '@src/types/websocket-types';
import { BotLogger } from '@src/utils/logger';

// HTTP 回调专用 OPCode（对齐 Go SDK）
const HTTP_CALLBACK_ACK = 12;
const HTTP_CALLBACK_VALIDATION = 13;

// Header 常量
const HEADER_TRACE_ID = 'X-Tps-trace-ID';

/** 事件处理器映射：eventType -> handler */
const eventHandlers = new Map<string, WebhookEventHandler>();

/** 通用兜底处理器 */
let plainHandler: WebhookEventHandler | null = null;

/**
 * 注册事件处理器
 *
 * @param eventType - 事件类型（如 GROUP_AT_MESSAGE_CREATE）
 * @param handler - 事件处理函数
 */
export function registerWebhookHandler(eventType: string, handler: WebhookEventHandler): void {
  eventHandlers.set(eventType, handler);
}

/**
 * 注册通用兜底处理器
 * 当没有匹配的具体事件处理器时，会调用此处理器
 */
export function registerPlainHandler(handler: WebhookEventHandler): void {
  plainHandler = handler;
}

/**
 * 清除所有已注册的 webhook 事件处理器
 */
export function clearWebhookHandlers(): void {
  eventHandlers.clear();
  plainHandler = null;
}

/**
 * 生成心跳 ACK 响应
 */
function genHeartbeatACK(seq: number): string {
  const ack: WebhookACK = { op: OpCode.HEARTBEAT_ACK, d: seq };
  return JSON.stringify(ack);
}

/**
 * 生成事件分发 ACK 响应
 * @param success - 事件是否处理成功，失败时 d=1 表示服务端会重试
 */
function genDispatchACK(success: boolean): string {
  const ack: WebhookACK = { op: HTTP_CALLBACK_ACK, d: success ? 0 : 1 };
  return JSON.stringify(ack);
}

/**
 * 生成回调校验 ACK 响应
 *
 * @param req - 回调校验请求数据
 * @param headers - 原始 HTTP 请求头
 * @param secret - AppSecret
 */
function genValidationACK(
  req: WHValidationReq,
  headers: Record<string, string | string[] | undefined>,
  secret: string,
): string | null {
  // 构造签名用的 headers（设置 timestamp 为 event_ts）
  const sigHeaders: Record<string, string> = {
    [HEADER_TIMESTAMP]: req.event_ts,
  };

  try {
    const sig = generate(secret, sigHeaders, Buffer.from(req.plain_token, 'utf-8'));
    const rsp: WHValidationRsp = {
      plain_token: req.plain_token,
      signature: sig,
    };
    return JSON.stringify(rsp);
  } catch (e) {
    BotLogger.error(`[WEBHOOK] 生成回调校验签名失败: ${e}`);
    return null;
  }
}

/**
 * 读取请求体
 */
function readBody(req: IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

/**
 * 处理 Webhook HTTP 回调
 *
 * 此函数实现了完整的 Webhook 回调处理流程：
 * 1. 读取请求体
 * 2. Ed25519 签名验证
 * 3. 解析 Payload
 * 4. 根据 OPCode 分发处理：
 *    - OpCode 13: 回调校验（Validation）
 *    - OpCode 1: 心跳 ACK
 *    - OpCode 0: 事件分发
 *
 * @param req - Node.js HTTP IncomingMessage
 * @param res - Node.js HTTP ServerResponse
 * @param credentials - Webhook 凭证（appID + appSecret）
 *
 * @example
 * ```ts
 * import http from 'http';
 * import { webhookHandler, registerWebhookHandler } from 'qq-guild-bot';
 *
 * // 注册事件处理器
 * registerWebhookHandler('GROUP_AT_MESSAGE_CREATE', (payload) => {
 *   console.log('收到群@消息:', payload.d);
 *   return true;
 * });
 *
 * const server = http.createServer((req, res) => {
 *   webhookHandler(req, res, { appID: 'xxx', appSecret: 'yyy' });
 * });
 * server.listen(8080);
 * ```
 */
export async function webhookHandler(
  req: IncomingMessage,
  res: ServerResponse,
  credentials: WebhookCredentials,
): Promise<void> {
  try {
    // 1. 读取 body
    const body = await readBody(req);

    BotLogger.debug(`[WEBHOOK] body: ${body.toString()}, len: ${body.length}`);
    BotLogger.debug(`[WEBHOOK] headers: ${JSON.stringify(req.headers)}`);

    const traceID = (req.headers[HEADER_TRACE_ID.toLowerCase()] as string) || '';

    // 2. 签名验证
    const headers = req.headers as Record<string, string | string[] | undefined>;
    let pass: boolean;
    try {
      pass = verify(credentials.appSecret, headers, body);
    } catch (e) {
      BotLogger.error(`[WEBHOOK] 签名验证异常: ${e}, traceID: ${traceID}`);
      res.writeHead(401);
      res.end();
      return;
    }

    if (!pass) {
      BotLogger.error(`[WEBHOOK] 签名验证失败, traceID: ${traceID}`);
      res.writeHead(401);
      res.end();
      return;
    }

    // 3. 解析 Payload
    let payload: WebhookPayload;
    try {
      payload = JSON.parse(body.toString('utf-8'));
    } catch (e) {
      BotLogger.error(`[WEBHOOK] 解析 payload 失败: ${e}, traceID: ${traceID}`);
      res.writeHead(400);
      res.end();
      return;
    }

    BotLogger.info(`[WEBHOOK] payload: op=${payload.op}, t=${payload.t || ''}, traceID: ${traceID}`);

    // 4. 回调校验（OpCode 13）
    if (payload.op === HTTP_CALLBACK_VALIDATION) {
      const data = payload.d as Record<string, any> | undefined;
      if (!data || typeof data.plain_token !== 'string' || typeof data.event_ts !== 'string') {
        BotLogger.error(`[WEBHOOK] 回调校验数据无效: ${JSON.stringify(payload.d)}, traceID: ${traceID}`);
        res.writeHead(400);
        res.end();
        return;
      }

      const validationReq: WHValidationReq = {
        plain_token: data.plain_token,
        event_ts: data.event_ts,
      };

      const validationRsp = genValidationACK(validationReq, headers, credentials.appSecret);
      if (validationRsp) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(validationRsp);
      } else {
        res.writeHead(500);
        res.end();
      }
      return;
    }

    // 5. 心跳处理（OpCode 1）
    if (payload.op === OpCode.HEARTBEAT) {
      const seq = typeof payload.d === 'number' ? payload.d : 0;
      const ack = genHeartbeatACK(seq);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(ack);
      return;
    }

    // 6. 事件分发（OpCode 0）
    if (payload.op === OpCode.DISPATCH) {
      let success = false;
      try {
        success = await parseAndHandle(payload, body, traceID);
      } catch (e) {
        BotLogger.error(`[WEBHOOK] 事件处理异常: ${e}, traceID: ${traceID}`);
      }
      const ack = genDispatchACK(success);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(ack);
      return;
    }

    // 未知 OpCode
    BotLogger.warn(`[WEBHOOK] 未知 OpCode: ${payload.op}, traceID: ${traceID}`);
    res.writeHead(200);
    res.end();
  } catch (e) {
    BotLogger.error(`[WEBHOOK] 处理异常: ${e}`);
    res.writeHead(500);
    res.end();
  }
}

/**
 * 解析并处理事件
 */
async function parseAndHandle(payload: WebhookPayload, rawMessage: Buffer, traceID: string): Promise<boolean> {
  const eventType = payload.t;
  if (!eventType) {
    BotLogger.warn(`[WEBHOOK] 事件类型为空, traceID: ${traceID}`);
    return false;
  }

  // 查找具体事件处理器
  const handler = eventHandlers.get(eventType);
  if (handler) {
    const result = await handler(payload, rawMessage);
    return result;
  }

  // 兜底处理器
  if (plainHandler) {
    const result = await plainHandler(payload, rawMessage);
    return result;
  }

  BotLogger.warn(`[WEBHOOK] 未注册事件处理器: ${eventType}, traceID: ${traceID}`);
  return true; // 没有处理器时默认成功，避免服务端重试
}
