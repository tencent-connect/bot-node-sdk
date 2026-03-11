import { RestyResponse } from 'resty-client';
import { IMessage } from './message';

/**
 * =============  MessageSetting 消息设置接口  =============
 */
export interface MessageSettingAPI {
  /** 获取频道消息频率设置 */
  getMessageSetting: (guildID: string) => Promise<RestyResponse<IMessageSetting>>;
}

/** 消息频率设置 */
export interface IMessageSetting {
  /** 是否禁止创建私信 */
  disable_create_dm?: boolean;
  /** 是否禁止推送消息 */
  disable_push_msg?: boolean;
  /** 子频道 ID 列表 */
  channel_ids?: string[];
  /** 每个子频道允许主动推送消息最大消息条数 */
  channel_push_max_num?: number;
}

/**
 * =============  SettingGuide 设置引导接口  =============
 */
export interface SettingGuideAPI {
  /** 发送频道设置引导消息 */
  postSettingGuide: (channelID: string, atUserIDs?: string[]) => Promise<RestyResponse<IMessage>>;
  /** 发送私信设置引导消息 */
  postDMSettingGuide: (guildID: string, jumpGuildID: string) => Promise<RestyResponse<IMessage>>;
}

/** 设置引导消息体 */
export interface SettingGuideToCreate {
  content?: string;
  setting_guide?: SettingGuide;
}

/** 设置引导 */
export interface SettingGuide {
  guild_id: string;
}
