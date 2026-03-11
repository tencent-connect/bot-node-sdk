import {
  Config,
  OpenAPIRequest,
  IMessage,
  C2CMessageAPI,
  C2CMessageToCreate,
  RichMediaMessage,
  MediaResponse,
} from '@src/types';
import { RestyResponse } from 'resty-client';
import { getURL } from './resource';

export default class C2CMessage implements C2CMessageAPI {
  public request: OpenAPIRequest;
  public config: Config;
  constructor(request: OpenAPIRequest, config: Config) {
    this.request = request;
    this.config = config;
  }

  // 发送 C2C 消息
  public postC2CMessage(userID: string, message: C2CMessageToCreate): Promise<RestyResponse<IMessage>> {
    const options = {
      method: 'POST' as const,
      url: getURL('c2cMessagesURI'),
      rest: {
        userID,
      },
      data: message,
    };
    return this.request<IMessage>(options);
  }

  // 撤回 C2C 消息
  public retractC2CMessage(userID: string, messageID: string): Promise<RestyResponse<any>> {
    const options = {
      method: 'DELETE' as const,
      url: getURL('retractC2CMessageURI'),
      rest: {
        userID,
        messageID,
      },
    };
    return this.request(options);
  }

  // 发送 C2C 富媒体消息
  public postC2CRichMedia(userID: string, message: RichMediaMessage): Promise<RestyResponse<MediaResponse>> {
    const options = {
      method: 'POST' as const,
      url: getURL('c2cRichMediaURI'),
      rest: {
        userID,
      },
      data: message,
    };
    return this.request<MediaResponse>(options);
  }
}
