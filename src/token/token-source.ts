import { BotLogger } from '@src/utils/logger';

// Token 域名
const DEFAULT_TOKEN_DOMAIN = 'https://bots.qq.com';
const TOKEN_PATH = '/app/getAppAccessToken';

// 刷新策略常量
const MIN_EXPIRY_DELTA_SEC = 60; // 最少提前 60 秒刷新
const EXPIRY_DELTA_RATIO = 0.1; // 提前 Token TTL 的 10% 刷新
const JITTER_RATIO = 0.05; // 随机抖动为 TTL 的 5%
const MAX_JITTER_MS = 5000; // 最大抖动 5 秒
const MAX_CONSECUTIVE_FAILURES = 10; // 连续失败上限
const RETRY_INTERVAL_SEC = 5; // 失败重试间隔 5 秒

// Token 请求体
interface TokenRequest {
  appId: string;
  clientSecret: string;
}

// Token 响应体（成功时只有 access_token + expires_in，失败时有 code + message）
interface TokenResponse {
  code?: number;
  message?: string;
  access_token: string;
  expires_in: string; // 服务端返回字符串
}

// Token 对象
export interface AccessToken {
  accessToken: string;
  tokenType: string;
  expiresIn: number; // 秒
  expiry: Date;
}

// TokenSource 配置
export interface TokenSourceConfig {
  appID: string;
  secret: string;
  domain?: string;
}

/**
 * QQBotTokenSource
 * 实现 AccessToken 的获取、缓存和自动刷新
 *
 * 刷新策略（对齐 Go SDK botgo/token）：
 * - 首次调用 getToken() 时获取 Token 并自动启动后台定时刷新
 * - 提前量 = max(TTL * 10%, 60s)，避免在 Token 过期瞬间才刷新
 * - 随机抖动 = min(TTL * 5%, 5s)，多实例部署时错开刷新请求
 * - 连续刷新失败 10 次后停止，防止无限重试
 * - 防并发：多个 getToken() 调用复用同一个 pending 请求
 */
export class QQBotTokenSource {
  private config: TokenSourceConfig;
  private cachedToken: AccessToken | null = null;
  private pendingRequest: Promise<AccessToken> | null = null;
  private refreshTimer: ReturnType<typeof setTimeout> | null = null;
  private consecutiveFailures = 0;
  private _stopped = false;
  private _refreshStarted = false;

  constructor(config: TokenSourceConfig) {
    this.config = config;
  }

  /**
   * 获取当前有效的 AccessToken
   * 首次调用时会获取 Token 并自动启动后台刷新
   */
  async getToken(): Promise<AccessToken> {
    // 缓存命中：Token 存在且未过期
    if (this.cachedToken && this.isTokenValid(this.cachedToken)) {
      return this.cachedToken;
    }

    // 防并发：复用正在进行的请求
    if (this.pendingRequest) {
      return this.pendingRequest;
    }

    this.pendingRequest = this.fetchNewToken();
    try {
      const token = await this.pendingRequest;
      this.cachedToken = token;

      // 首次获取成功后自动启动后台刷新
      if (!this._refreshStarted && !this._stopped) {
        this._refreshStarted = true;
        this.scheduleRefresh(token.expiresIn);
      }

      return token;
    } finally {
      this.pendingRequest = null;
    }
  }

  /**
   * 停止自动刷新
   */
  stopRefresh(): void {
    this._stopped = true;
    this._refreshStarted = false;
    if (this.refreshTimer) {
      clearTimeout(this.refreshTimer);
      this.refreshTimer = null;
    }
    BotLogger.info('[TOKEN] 自动刷新已停止');
  }

  /**
   * 主动使缓存失效并重新获取
   */
  async invalidateAndRefresh(): Promise<AccessToken> {
    this.cachedToken = null;
    return this.getToken();
  }

  /**
   * 获取 appID
   */
  getAppID(): string {
    return this.config.appID;
  }

  // ======= 私有方法 =======

  private isTokenValid(token: AccessToken): boolean {
    return token.expiry.getTime() > Date.now();
  }

  private async fetchNewToken(): Promise<AccessToken> {
    const url = this.getTokenURL();
    const body: TokenRequest = {
      appId: this.config.appID,
      clientSecret: this.config.secret,
    };

    BotLogger.info('[TOKEN] 开始获取 AccessToken');

    const response: any = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      throw new Error(`[TOKEN] HTTP 请求失败: ${response.status} ${response.statusText}`);
    }

    const data: TokenResponse = await response.json();

    // 失败时服务端返回 code + message；成功时直接返回 access_token + expires_in（无 code 字段）
    if (data.code && data.code !== 0) {
      throw new Error(`[TOKEN] 获取 Token 失败: ${data.code} ${data.message}`);
    }

    if (!data.access_token) {
      throw new Error(`[TOKEN] 响应缺少 access_token: ${JSON.stringify(data)}`);
    }

    const expiresIn = parseInt(data.expires_in, 10);
    const expiry = new Date(Date.now() + expiresIn * 1000);

    BotLogger.info(`[TOKEN] Token 获取成功, 有效期 ${expiresIn}s, 过期时间 ${expiry.toLocaleTimeString()}`);

    return {
      accessToken: data.access_token,
      tokenType: 'QQBot',
      expiresIn,
      expiry,
    };
  }

  private getTokenURL(): string {
    const domain = this.config.domain || DEFAULT_TOKEN_DOMAIN;
    return `${domain}${TOKEN_PATH}`;
  }

  /**
   * 定时刷新调度器
   * 在 Token 过期前提前刷新，保证 getToken() 始终能返回有效 Token
   */
  private scheduleRefresh(tokenTTLSec: number): void {
    if (this._stopped) return;

    // 清除旧定时器
    if (this.refreshTimer) {
      clearTimeout(this.refreshTimer);
      this.refreshTimer = null;
    }

    const refreshMs = this.calcRefreshDelay(tokenTTLSec);
    const refreshSec = Math.round(refreshMs / 1000);
    BotLogger.info(`[TOKEN] 将在 ${refreshSec}s 后自动刷新 Token`);

    this.refreshTimer = setTimeout(async () => {
      try {
        BotLogger.info('[TOKEN] 开始自动刷新 Token');
        this.cachedToken = null; // 使缓存失效
        const token = await this.getToken();
        this.consecutiveFailures = 0;
        // getToken 内部已经调用了 scheduleRefresh，不需要再次调度
      } catch (e) {
        this.consecutiveFailures++;
        BotLogger.info(`[TOKEN] 自动刷新失败 (${this.consecutiveFailures}/${MAX_CONSECUTIVE_FAILURES}): ${e}`);
        if (this.consecutiveFailures >= MAX_CONSECUTIVE_FAILURES) {
          BotLogger.info('[TOKEN] 连续刷新失败超过上限，停止自动刷新');
          this._stopped = true;
          this._refreshStarted = false;
          return;
        }
        // 失败后短间隔重试
        this.scheduleRefresh(RETRY_INTERVAL_SEC);
      }
    }, refreshMs);
  }

  /**
   * 计算下次刷新延迟（毫秒）
   *
   * 策略：
   *   refreshDelay = TTL - max(TTL * 10%, 60s) - random(0, min(TTL * 5%, 5s))
   *
   * 例：TTL=2522s → 提前量=252s, 抖动≤5s → 约 2265~2270s 后刷新
   * 例：TTL=120s  → 提前量=60s,  抖动≤5s → 约 55~60s 后刷新
   * 例：TTL=30s   → 提前量=60s > TTL, 立即刷新
   */
  private calcRefreshDelay(tokenTTLSec: number): number {
    const ttlMs = tokenTTLSec * 1000;

    // 提前量 = max(TTL * 10%, 60s)
    const deltaMs = Math.max(tokenTTLSec * EXPIRY_DELTA_RATIO, MIN_EXPIRY_DELTA_SEC) * 1000;

    // 如果 TTL 比提前量还小，立即刷新
    if (ttlMs <= deltaMs) {
      return 0;
    }

    let refreshMs = ttlMs - deltaMs;

    // 随机抖动 = min(TTL * 5%, 5s)
    const jitterMs = Math.min(tokenTTLSec * JITTER_RATIO * 1000, MAX_JITTER_MS);
    refreshMs -= Math.floor(Math.random() * jitterMs);

    return Math.max(refreshMs, 0);
  }
}
