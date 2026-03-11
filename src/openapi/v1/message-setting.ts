import { Config, OpenAPIRequest, MessageSettingAPI, IMessageSetting, SettingGuideAPI, IMessage } from '@src/types';
import { RestyResponse } from 'resty-client';
import { getURL } from './resource';

/** 消息设置 API 实现 */
export class MessageSetting implements MessageSettingAPI {
  public request: OpenAPIRequest;
  public config: Config;

  constructor(request: OpenAPIRequest, config: Config) {
    this.request = request;
    this.config = config;
  }

  /** 获取频道消息频率设置 */
  public getMessageSetting(guildID: string): Promise<RestyResponse<IMessageSetting>> {
    const options = {
      method: 'GET' as const,
      url: getURL('messageSettingURI'),
      rest: {
        guildID,
      },
    };
    return this.request<IMessageSetting>(options);
  }
}

/** 设置引导 API 实现 */
export class SettingGuideImpl implements SettingGuideAPI {
  public request: OpenAPIRequest;
  public config: Config;

  constructor(request: OpenAPIRequest, config: Config) {
    this.request = request;
    this.config = config;
  }

  /** 发送频道设置引导消息 */
  public postSettingGuide(channelID: string, atUserIDs?: string[]): Promise<RestyResponse<IMessage>> {
    let content = '';
    if (atUserIDs && atUserIDs.length > 0) {
      content = atUserIDs.map((id) => `<@${id}>`).join('');
    }
    const options = {
      method: 'POST' as const,
      url: getURL('settingGuideURI'),
      rest: {
        channelID,
      },
      data: {
        content,
      },
    };
    return this.request<IMessage>(options);
  }

  /** 发送私信设置引导消息 */
  public postDMSettingGuide(guildID: string, jumpGuildID: string): Promise<RestyResponse<IMessage>> {
    const options = {
      method: 'POST' as const,
      url: getURL('dmSettingGuideURI'),
      rest: {
        guildID,
      },
      data: {
        setting_guide: {
          guild_id: jumpGuildID,
        },
      },
    };
    return this.request<IMessage>(options);
  }
}
