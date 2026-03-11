import { Config, OpenAPIRequest, ChannelAPI, PostChannelObj, IChannel, PatchChannelObj } from '@src/types';
import { getTimeStampNumber } from '@src/utils/utils';
import { RestyResponse } from 'resty-client';
import { getURL } from './resource';

export default class Channel implements ChannelAPI {
  public request: OpenAPIRequest;
  public config: Config;
  constructor(request: OpenAPIRequest, config: Config) {
    this.request = request;
    this.config = config;
  }
  // 获取子频道信息
  public channel(channelID: string): Promise<RestyResponse<IChannel>> {
    const options = {
      method: 'GET' as const,
      url: getURL('channelURI'),
      rest: {
        channelID,
      },
    };
    return this.request<IChannel>(options);
  }

  // 获取频道下的子频道列表
  public channels(guildID: string): Promise<RestyResponse<IChannel[]>> {
    const options = {
      method: 'GET' as const,
      url: getURL('channelsURI'),
      rest: {
        guildID,
      },
    };
    return this.request<IChannel[]>(options);
  }

  // 创建子频道
  public postChannel(guildID: string, channel: PostChannelObj): Promise<RestyResponse<IChannel>> {
    if (channel.position === 0) {
      channel.position = getTimeStampNumber();
    }
    const options = {
      method: 'POST' as const,
      url: getURL('channelsURI'),
      rest: {
        guildID,
      },
      data: channel,
    };
    return this.request<IChannel>(options);
  }

  // 修改子频道信息
  public patchChannel(channelID: string, channel: PatchChannelObj): Promise<RestyResponse<IChannel>> {
    if (channel.position === 0) {
      channel.position = getTimeStampNumber();
    }
    const options = {
      method: 'PATCH' as const,
      url: getURL('channelURI'),
      rest: {
        channelID,
      },
      data: channel,
    };
    return this.request<IChannel>(options);
  }
  // 删除指定子频道
  public deleteChannel(channelID: string): Promise<RestyResponse<any>> {
    const options = {
      method: 'DELETE' as const,
      url: getURL('channelURI'),
      rest: {
        channelID,
      },
    };
    return this.request(options);
  }

  // 创建私密子频道（便捷封装）
  public createPrivateChannel(
    guildID: string,
    channel: PostChannelObj,
    userIDs?: string[],
  ): Promise<RestyResponse<IChannel>> {
    // 对齐 Go SDK: 若指定 userIDs 则 PrivateType=1(仅群主管理员可见+指定成员)
    // 否则 PrivateType=2(管理员+指定成员可见)
    if (userIDs && userIDs.length > 0) {
      channel.private_type = 1;
      channel.private_user_ids = userIDs;
    } else {
      channel.private_type = 2;
    }
    return this.postChannel(guildID, channel);
  }
}
