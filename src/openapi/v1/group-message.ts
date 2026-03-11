import {
  Config,
  OpenAPIRequest,
  IMessage,
  GroupMessageAPI,
  GroupMessageToCreate,
  RichMediaMessage,
  MediaResponse,
} from '@src/types';
import { RestyResponse } from 'resty-client';
import { getURL } from './resource';

export default class GroupMessage implements GroupMessageAPI {
  public request: OpenAPIRequest;
  public config: Config;
  constructor(request: OpenAPIRequest, config: Config) {
    this.request = request;
    this.config = config;
  }

  // 发送群消息
  public postGroupMessage(groupID: string, message: GroupMessageToCreate): Promise<RestyResponse<IMessage>> {
    const options = {
      method: 'POST' as const,
      url: getURL('groupMessagesURI'),
      rest: {
        groupID,
      },
      data: message,
    };
    return this.request<IMessage>(options);
  }

  // 撤回群消息
  public retractGroupMessage(groupID: string, messageID: string): Promise<RestyResponse<any>> {
    const options = {
      method: 'DELETE' as const,
      url: getURL('retractGroupMessageURI'),
      rest: {
        groupID,
        messageID,
      },
    };
    return this.request(options);
  }

  // 发送群富媒体消息
  public postGroupRichMedia(groupID: string, message: RichMediaMessage): Promise<RestyResponse<MediaResponse>> {
    const options = {
      method: 'POST' as const,
      url: getURL('groupRichMediaURI'),
      rest: {
        groupID,
      },
      data: message,
    };
    return this.request<MediaResponse>(options);
  }
}
