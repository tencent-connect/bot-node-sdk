/**
 * Webhook 相关类型定义
 * 对齐 Go SDK dto/webhook.go
 */

/** 机器人回调校验请求数据 */
export interface WHValidationReq {
  /** 回调校验 plainToken */
  plain_token: string;
  /** 事件时间戳 */
  event_ts: string;
}

/** 机器人回调校验响应结果 */
export interface WHValidationRsp {
  /** 原始 plainToken 原样返回 */
  plain_token: string;
  /** 签名 hex 字符串 */
  signature: string;
}

/** Webhook 回调 Payload（HTTP 网关推送） */
export interface WebhookPayload {
  /** OPCode */
  op: number;
  /** 序列号 */
  s?: number;
  /** 事件类型 */
  t?: string;
  /** 事件数据 */
  d?: any;
  /** 事件 ID */
  id?: string;
}

/** Webhook 回调 ACK 响应体 */
export interface WebhookACK {
  op: number;
  d: number;
}

/**
 * Webhook 事件处理器类型
 * 接收 payload 和原始消息体，返回是否处理成功
 */
export type WebhookEventHandler = (payload: WebhookPayload, rawMessage: Buffer) => boolean | Promise<boolean>;

/** Webhook 凭证（appID + appSecret） */
export interface WebhookCredentials {
  appID: string;
  appSecret: string;
}
