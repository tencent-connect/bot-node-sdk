import {
  AvailableIntentsEventsEnum,
  GetWsParam,
  IntentEvents,
  OpCode,
  SessionEvents,
  SessionRecord,
  WebsocketCloseReason,
  WsAddressObj,
  WsEventType,
  wsResData,
} from '@src/types/websocket-types';
import WebSocket, { EventEmitter } from 'ws';
import { toObject } from '@src/utils/utils';
import { Properties } from '@src/utils/constants';
import { BotLogger } from '@src/utils/logger';
import { QQBotTokenSource } from '@src/token';

// websocket连接
export class Ws {
  ws!: WebSocket;
  event!: EventEmitter;
  config: GetWsParam;
  heartbeatInterval!: number;
  tokenSource: QQBotTokenSource;
  // 心跳参数，默认为心跳测试
  heartbeatParam = {
    op: OpCode.HEARTBEAT,
    d: null, // 心跳唯一值
  };
  // 是否是断线重连，如果是断线重连的话，不需要走鉴权
  isReconnect: boolean;
  // 记录会话参数
  sessionRecord = {
    sessionID: '',
    seq: 0,
  };
  alive = false;

  constructor(config: GetWsParam, event: EventEmitter, tokenSource: QQBotTokenSource, sessionRecord?: SessionRecord) {
    this.config = config;
    this.isReconnect = false;
    this.event = event;
    this.tokenSource = tokenSource;
    // 如果是重连，则拿到重新的会话记录，然后进入重连步骤
    if (sessionRecord) {
      this.sessionRecord.sessionID = sessionRecord.sessionID;
      this.sessionRecord.seq = sessionRecord.seq;
      this.isReconnect = true;
    }
  }

  // 创建一个websocket连接
  createWebsocket(wsData: WsAddressObj) {
    // 先链接到ws
    this.connectWs(wsData);
    // 对消息进行监听
    return this.createListening();
  }

  // 创建监听
  createListening() {
    // websocket连接已开启
    this.ws.on('open', () => {
      BotLogger.info(`[CLIENT] 开启`);
    });

    // 接受消息
    this.ws.on('message', (data: wsResData) => {
      // 先将消息解析
      const wsRes = toObject(data);
      // 先判断websocket连接是否成功
      if (wsRes?.op === OpCode.HELLO && wsRes?.d?.heartbeat_interval) {
        // websocket连接成功，拿到心跳周期
        this.heartbeatInterval = wsRes?.d?.heartbeat_interval;
        // 非断线重连时，需要鉴权
        this.isReconnect ? this.reconnectWs() : this.authWs();
        return;
      }

      // 鉴权通过
      if (wsRes.t === SessionEvents.READY) {
        BotLogger.info(`[CLIENT] 鉴权通过`);
        const { d, s } = wsRes;
        const { session_id } = d;
        // 获取当前会话参数
        if (session_id && s) {
          this.sessionRecord.sessionID = session_id;
          this.sessionRecord.seq = s;
          this.heartbeatParam.d = s;
        }
        this.event.emit(SessionEvents.READY, { eventType: SessionEvents.READY, msg: d || '' });
        // 第一次发送心跳
        BotLogger.info(`[CLIENT] 发送第一次心跳`, this.heartbeatParam);
        this.sendWs(this.heartbeatParam);
        return;
      }

      // 心跳测试
      if (wsRes.op === OpCode.HEARTBEAT_ACK || wsRes.t === SessionEvents.RESUMED) {
        if (!this.alive) {
          this.alive = true;
          this.event.emit(SessionEvents.EVENT_WS, { eventType: SessionEvents.READY });
        }
        BotLogger.info('[CLIENT] 心跳校验', this.heartbeatParam);
        setTimeout(() => {
          this.sendWs(this.heartbeatParam);
        }, this.heartbeatInterval);
      }

      // 收到服务端断线重连的通知
      if (wsRes.op === OpCode.RECONNECT) {
        // 通知会话，当前已断线
        this.event.emit(SessionEvents.EVENT_WS, { eventType: SessionEvents.RECONNECT });
      }

      // 服务端主动推送的消息
      if (wsRes.op === OpCode.DISPATCH) {
        // 更新心跳唯一值
        const { s } = wsRes;
        if (s) {
          this.sessionRecord.seq = s;
          this.heartbeatParam.d = s;
        }
        // OpenAPI事件分发
        this.dispatchEvent(wsRes.t, wsRes);
      }
    });

    // 监听websocket关闭事件
    this.ws.on('close', (data: number) => {
      BotLogger.info('[CLIENT] 连接关闭', data);
      // 通知会话，当前已断线
      this.alive = false;
      this.event.emit(SessionEvents.EVENT_WS, {
        eventType: SessionEvents.DISCONNECT,
        eventMsg: this.sessionRecord,
        code: data,
      });
      if (data) {
        this.handleWsCloseEvent(data);
      }
    });

    // 监听websocket错误
    this.ws.on('error', () => {
      BotLogger.info(`[CLIENT] 连接错误`);
      this.event.emit(SessionEvents.CLOSED, { eventType: SessionEvents.CLOSED });
    });

    return this.ws;
  }

  // 连接ws
  connectWs(wsData: WsAddressObj) {
    // 创建websocket连接
    this.ws = new WebSocket(wsData.url);
  }

  // 鉴权（使用 QQBot AccessToken）
  async authWs() {
    try {
      const token = await this.tokenSource.getToken();
      // 鉴权参数
      const authOp = {
        op: OpCode.IDENTIFY,
        d: {
          token: `QQBot ${token.accessToken}`,
          intents: this.getValidIntents(),
          shard: this.checkShards(this.config.shards) || [0, 1],
          properties: {
            $os: Properties.os,
            $browser: Properties.browser,
            $device: Properties.device,
          },
        },
      };
      // 发送鉴权请求
      this.sendWs(authOp);
    } catch (e) {
      BotLogger.info('[CLIENT] 鉴权失败: ', e);
      this.event.emit(SessionEvents.EVENT_WS, { eventType: SessionEvents.DISCONNECT });
    }
  }

  // 校验intents类型
  getValidIntents() {
    // 判断用户有没有给到需要监听的事件类型
    const intentsIn = this.getValidIntentsType();
    if (intentsIn.length > 0) {
      const intents = { value: 0 };
      if (intentsIn.length === 1) {
        intents.value = IntentEvents[intentsIn[0]];
        return intents.value;
      }
      intentsIn.forEach((e) => {
        intents.value = IntentEvents[e] | intents.value;
      });
      return intents.value;
    }
  }

  // 校验intents格式
  getValidIntentsType(): AvailableIntentsEventsEnum[] {
    const intentsIn = this.config.intents;
    // 全部可监听事件
    const defaultIntents = Object.keys(AvailableIntentsEventsEnum) as AvailableIntentsEventsEnum[];
    // 如果开发者没传intents，我们默认给他开启全部监听事件
    if (!intentsIn) {
      BotLogger.info('[CLIENT] intents不存在，默认开启全部监听事件');
      return defaultIntents;
    }
    // 如果开发者传入intents为空数组，我们默认给他开启全部监听事件
    if (intentsIn.length === 0) {
      BotLogger.info('[CLIENT] intents为空，默认开启全部监听事件');
      return defaultIntents;
    }
    // 如果intents大于可监听数
    if (intentsIn.length > defaultIntents.length) {
      BotLogger.info('[CLIENT] intents中的监听事件大于可监听数，仅开启有效监听事件');
    }
    // 如果intents中数据格式不对
    const typeIn = intentsIn.every((item) => typeof item === 'string');
    if (!typeIn) {
      BotLogger.info('[CLIENT] intents中存在不合法类型，仅开启有效监听事件');
      return intentsIn.filter((item) => typeof item === 'string');
    }
    return intentsIn;
  }

  // 校验shards
  checkShards(shardsArr: Array<number> | undefined) {
    // 没有传shards进来
    if (!shardsArr) {
      return BotLogger.info('shards 不存在');
    }
    // 传进来的符合要求
    if (Array.isArray(shardsArr) && shardsArr.length === 2 && shardsArr[0] < shardsArr[1]) {
      return shardsArr;
    }
    return BotLogger.info('shards 错误');
  }

  // 发送websocket
  sendWs(msg: unknown) {
    try {
      // 先将消息转为字符串
      this.ws.send(typeof msg === 'string' ? msg : JSON.stringify(msg));
    } catch (e) {
      BotLogger.info(e);
    }
  }

  // 重新连接
  reconnect() {
    BotLogger.info('[CLIENT] 等待断线重连');
  }

  // 重新重连Ws（使用 QQBot AccessToken）
  async reconnectWs() {
    try {
      const token = await this.tokenSource.getToken();
      const reconnectParam = {
        op: OpCode.RESUME,
        d: {
          token: `QQBot ${token.accessToken}`,
          session_id: this.sessionRecord.sessionID,
          seq: this.sessionRecord.seq,
        },
      };
      this.sendWs(reconnectParam);
    } catch (e) {
      BotLogger.info('[CLIENT] 重连鉴权失败: ', e);
      this.event.emit(SessionEvents.EVENT_WS, { eventType: SessionEvents.DISCONNECT });
    }
  }

  // OpenAPI事件分发
  dispatchEvent(eventType: string, wsRes: wsResData) {
    const msg = wsRes.d;
    const eventId = wsRes.id || '';
    // 如果没有事件，即刻退出
    if (!msg || !eventType) return;
    this.event.emit(WsEventType[eventType], { eventType, eventId, msg });
  }

  // 主动关闭会话
  closeWs() {
    this.ws.close();
  }

  // ws关闭的原因
  handleWsCloseEvent(code: number) {
    WebsocketCloseReason.forEach((e) => {
      if (e.code === code) {
        this.event.emit(SessionEvents.ERROR, { eventType: SessionEvents.ERROR, msg: e.reason });
      }
    });
  }
}
