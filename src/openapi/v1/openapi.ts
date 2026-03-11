import { register } from '@src/openapi/openapi';
import resty, { RequestOptions, RestyResponse } from 'resty-client';
import PinsMessage from './pins-message';
import Reaction from './reaction';
import Guild from './guild';
import Channel from './channel';
import Me from './me';
import Message from './message';
import Member from './member';
import Role from './role';
import DirectMessage from './direct-message';
import ChannelPermissions from './channel-permissions';
import Audio from './audio';
import Mute from './mute';
import Announce from './announce';
import Schedule from './schedule';
import GuildPermissions from './guild-permissions';
import Interaction from './interaction';
import GroupMessage from './group-message';
import C2CMessage from './c2c-message';
import { MessageSetting, SettingGuideImpl } from './message-setting';
import { addUserAgent, addAuthorization, addAppID, buildUrl, getProxyConfig } from '@src/utils/utils';
import { QQBotTokenSource } from '@src/token';
import {
  GuildAPI,
  ChannelAPI,
  MeAPI,
  MessageAPI,
  Config,
  IOpenAPI,
  MemberAPI,
  RoleAPI,
  DirectMessageAPI,
  ChannelPermissionsAPI,
  AudioAPI,
  MuteAPI,
  ScheduleAPI,
  AnnounceAPI,
  GuildPermissionsAPI,
  ReactionAPI,
  PinsMessageAPI,
  InteractionAPI,
  GroupMessageAPI,
  C2CMessageAPI,
  MessageSettingAPI,
  SettingGuideAPI,
} from '@src/types';

export const apiVersion = 'v1';

export class OpenAPI implements IOpenAPI {
  static newClient(config: Config) {
    return new OpenAPI(config);
  }

  config: Config = {
    appID: '',
    secret: '',
  };

  // Token 管理
  public tokenSource: QQBotTokenSource;

  public guildApi!: GuildAPI;
  public channelApi!: ChannelAPI;
  public meApi!: MeAPI;
  public messageApi!: MessageAPI;
  public memberApi!: MemberAPI;
  public roleApi!: RoleAPI;
  public muteApi!: MuteAPI;
  public announceApi!: AnnounceAPI;
  public scheduleApi!: ScheduleAPI;
  public directMessageApi!: DirectMessageAPI;
  public channelPermissionsApi!: ChannelPermissionsAPI;
  public audioApi!: AudioAPI;
  public reactionApi!: ReactionAPI;
  public interactionApi!: InteractionAPI;
  public pinsMessageApi!: PinsMessageAPI;
  public guildPermissionsApi!: GuildPermissionsAPI;
  public groupMessageApi!: GroupMessageAPI;
  public c2cMessageApi!: C2CMessageAPI;
  public messageSettingApi!: MessageSettingAPI;
  public settingGuideApi!: SettingGuideAPI;

  constructor(config: Config) {
    this.config = config;
    // 创建 TokenSource
    this.tokenSource = new QQBotTokenSource({
      appID: config.appID,
      secret: config.secret,
    });
    this.register(this);
  }

  public register(client: IOpenAPI) {
    // 注册聚合client
    client.guildApi = new Guild(this.request, this.config);
    client.channelApi = new Channel(this.request, this.config);
    client.meApi = new Me(this.request, this.config);
    client.messageApi = new Message(this.request, this.config);
    client.memberApi = new Member(this.request, this.config);
    client.roleApi = new Role(this.request, this.config);
    client.muteApi = new Mute(this.request, this.config);
    client.announceApi = new Announce(this.request, this.config);
    client.scheduleApi = new Schedule(this.request, this.config);
    client.directMessageApi = new DirectMessage(this.request, this.config);
    client.channelPermissionsApi = new ChannelPermissions(this.request, this.config);
    client.audioApi = new Audio(this.request, this.config);
    client.guildPermissionsApi = new GuildPermissions(this.request, this.config);
    client.reactionApi = new Reaction(this.request, this.config);
    client.interactionApi = new Interaction(this.request, this.config);
    client.pinsMessageApi = new PinsMessage(this.request, this.config);
    client.groupMessageApi = new GroupMessage(this.request, this.config);
    client.c2cMessageApi = new C2CMessage(this.request, this.config);
    client.messageSettingApi = new MessageSetting(this.request, this.config);
    client.settingGuideApi = new SettingGuideImpl(this.request, this.config);
  }

  // 基础rest请求（箭头函数绑定 this）
  public request = async <T extends Record<any, any> = any>(options: RequestOptions): Promise<RestyResponse<T>> => {
    const opts = options as any;
    // 获取 AccessToken
    const token = await this.tokenSource.getToken();

    opts.headers = { ...opts.headers };

    // 添加 UA
    addUserAgent(opts.headers);
    // 添加 AppID
    addAppID(opts.headers, this.config.appID);
    // 添加鉴权信息（QQBot AccessToken）
    addAuthorization(opts.headers, token.accessToken);
    // 组装完整Url
    const botUrl = buildUrl(opts.url, this.config.sandbox);

    // 简化错误信息，后续可考虑通过中间件形式暴露给用户自行处理
    resty.useRes(
      (result) => result,
      (error) => {
        const traceid = error?.response?.headers?.['x-tps-trace-id'];
        if (error?.response?.data) {
          return Promise.reject({
            ...error.response.data,
            traceid,
          });
        }
        if (error?.response) {
          return Promise.reject({
            ...error.response,
            traceid,
          });
        }
        return Promise.reject(error);
      },
    );

    // 合并代理配置（如果有 https_proxy 环境变量，使用 CONNECT 隧道）
    const proxyConfig = getProxyConfig();
    const requestOptions = { ...opts, ...proxyConfig };

    // 打印请求日志
    const method = (opts.method || 'GET').toUpperCase();
    console.log(`[API Request] ${method} ${botUrl}`);
    if (opts.data) {
      console.log(`[API Request Body]`, JSON.stringify(opts.data, null, 2));
    }

    const client = resty.create(requestOptions);
    const response = await client.request<T>(botUrl!, requestOptions);

    // 打印响应日志
    const traceId = response.headers?.['x-tps-trace-id'] || '';
    console.log(`[API Response] ${method} ${botUrl} status=${response.status} trace=${traceId}`);
    if (response.data) {
      console.log(`[API Response Body]`, JSON.stringify(response.data, null, 2));
    }

    return response;
  };
}

export function v1Setup() {
  register(apiVersion, OpenAPI);
}
