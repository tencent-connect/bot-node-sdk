import { GetWsParam, SessionEvents, SessionRecord, WsObjRequestOptions } from '@src/types/websocket-types';
import { Ws } from '@src/client/websocket/websocket';
import { EventEmitter } from 'ws';
import resty from 'resty-client';
import { QQBotTokenSource } from '@src/token';
import { BotLogger } from '@src/utils/logger';
import { getProxyConfig } from '@src/utils/utils';

export default class Session {
  config: GetWsParam;
  heartbeatInterval!: number;
  ws!: Ws;
  event!: EventEmitter;
  sessionRecord: SessionRecord | undefined;
  tokenSource: QQBotTokenSource;

  constructor(config: GetWsParam, event: EventEmitter, sessionRecord?: SessionRecord) {
    this.config = config;
    this.event = event;
    // 创建 TokenSource
    this.tokenSource = new QQBotTokenSource({
      appID: config.appID,
      secret: config.secret,
    });
    // 如果会话记录存在的话，继续透传
    if (sessionRecord) {
      this.sessionRecord = sessionRecord;
    }
    this.createSession();
  }

  // 新建会话
  async createSession() {
    this.ws = new Ws(this.config, this.event, this.tokenSource, this.sessionRecord || undefined);

    try {
      // 获取 AccessToken
      const token = await this.tokenSource.getToken();

      // 拿到 ws地址等信息
      const reqOptions = WsObjRequestOptions(this.config.sandbox as boolean);
      // 使用 QQBot AccessToken 鉴权
      reqOptions.headers.Authorization = `QQBot ${token.accessToken}`;

      // 合并代理配置（如果有 https_proxy 环境变量，使用 CONNECT 隧道）
      const axiosOptions: any = { ...reqOptions, ...getProxyConfig() };

      const r = await resty.create(axiosOptions).get(axiosOptions.url as string, {});
      const wsData = r.data;
      if (!wsData) throw new Error('获取ws连接信息异常');
      BotLogger.info(`[SESSION] WebSocket 地址获取成功: ${wsData.url}`);
      this.ws.createWebsocket(wsData);
    } catch (e) {
      BotLogger.info('[ERROR] createSession: ', e);
      this.event.emit(SessionEvents.EVENT_WS, {
        eventType: SessionEvents.DISCONNECT,
        eventMsg: this.sessionRecord,
      });
    }
  }

  // 关闭会话
  closeSession() {
    this.ws.closeWs();
  }
}
