import { RestyResponse } from 'resty-client';
import { IMessage, MessageToCreate } from './message';

/**
 * =============  GroupMessage 群消息接口  =============
 */
export interface GroupMessageAPI {
  // 发送群消息
  postGroupMessage: (groupID: string, message: GroupMessageToCreate) => Promise<RestyResponse<IMessage>>;
  // 撤回群消息
  retractGroupMessage: (groupID: string, messageID: string) => Promise<RestyResponse<any>>;
  // 发送群富媒体消息
  postGroupRichMedia: (groupID: string, message: RichMediaMessage) => Promise<RestyResponse<MediaResponse>>;
}

/**
 * =============  C2CMessage C2C 私聊消息接口  =============
 */
export interface C2CMessageAPI {
  // 发送 C2C 消息
  postC2CMessage: (userID: string, message: C2CMessageToCreate) => Promise<RestyResponse<IMessage>>;
  // 撤回 C2C 消息
  retractC2CMessage: (userID: string, messageID: string) => Promise<RestyResponse<any>>;
  // 发送 C2C 富媒体消息
  postC2CRichMedia: (userID: string, message: RichMediaMessage) => Promise<RestyResponse<MediaResponse>>;
}

// 群消息发送结构体
export interface GroupMessageToCreate extends MessageToCreate {
  msg_type?: MessageType; // 消息类型
  event_id?: string; // 要回复的事件ID
  msg_seq?: number; // 消息序号（去重用）
}

// C2C消息发送结构体
export interface C2CMessageToCreate extends MessageToCreate {
  msg_type?: MessageType; // 消息类型
  event_id?: string; // 要回复的事件ID
  msg_seq?: number; // 消息序号（去重用）
}

// ========= 消息类型枚举 =========

/** 消息类型（msg_type） */
export enum MessageType {
  TEXT = 0, // 文字消息
  MARKDOWN = 2, // Markdown 消息
  ARK = 3, // Ark 模板消息
  EMBED = 4, // Embed 消息
  AT = 5, // @消息
  INPUT_NOTIFY = 6, // 输入状态消息
  RICH_MEDIA = 7, // 富媒体消息（图片、视频等）
  CARD = 8, // 卡片消息
  PARALLEL = 101, // 并行消息（逐条转发）
  CHAT_HISTORY = 102, // 聊天消息（合并转发）
  REFERENCE = 103, // 引用消息
}

// ========= 富媒体消息 =========

/** 富媒体消息（用于上传/发送图片、视频、语音、文件） */
export interface RichMediaMessage {
  file_type: FileType; // 文件类型
  url?: string; // 文件 URL（http/https）
  srv_send_msg?: boolean; // true: 直接发送到群/C2C（占用主动消息频率）；false: 仅上传
  content?: string;
  msg_seq?: number; // 消息序号
  file_name?: string; // 直传文件名
  file_data?: string; // 文件 base64 数据
}

/** 文件类型 */
export enum FileType {
  IMAGE = 1, // 图片
  VIDEO = 2, // 视频
  AUDIO = 3, // 语音（仅支持 silk 格式）
  FILE = 4, // 文件
}

/** 富媒体上传响应 */
export interface MediaResponse {
  file_uuid?: string;
  file_info?: string;
  ttl?: number;
}

// ========= Markdown 消息 =========

/** Markdown 消息 */
export interface Markdown {
  /** 模版 ID */
  template_id?: number;
  /** 自定义模板 ID */
  custom_template_id?: string;
  /** 模版参数 */
  params?: MarkdownParams[];
  /** 原生 markdown 内容 */
  content?: string;
  /** 样式 */
  style?: MarkdownStyle;
  /** 引导消息 */
  process_msg?: string;
  /** 申请授权 */
  apply_authorize?: MarkdownApplyAuthorize;
}

/** Markdown 参数 */
export interface MarkdownParams {
  key: string;
  values: string[];
}

/** Markdown 样式 */
export interface MarkdownStyle {
  /** 字体大小: small / middle / large */
  main_font_size?: string;
  /** 布局: hide_avatar_and_center 隐藏头像并居中 */
  layout?: string;
}

/** Markdown 授权申请 */
export interface MarkdownApplyAuthorize {
  scope?: string;
  callback_data?: string;
}

// ========= 流式消息 (Stream) =========

/** 流式消息 */
export interface Stream {
  /** 状态: 1=正文生成中, 10=正文结束, 11=引导消息生成中, 20=引导消息结束 */
  state?: number;
  /** 流式消息 ID（第一条不填，后续填第一片返回的 msgID） */
  id?: string;
  /** 流式消息序号（从 0 开始） */
  index?: number;
  /** 重新生成标记，reset 时 index 从 0 开始 */
  reset?: boolean;
}

/** 流式消息状态常量 */
export enum StreamState {
  /** 正文生成中 */
  CONTENT_GENERATING = 1,
  /** 正文结束 */
  CONTENT_END = 10,
  /** 引导消息生成中 */
  GUIDE_GENERATING = 11,
  /** 引导消息结束 */
  GUIDE_END = 20,
}

// ========= 消息操作按钮 (ActionButton) =========

/** 消息操作按钮 */
export interface ActionButton {
  /** 模块 ID（待废弃） */
  template_id?: number;
  /** 回调数据（最长 128 字符） */
  callback_data?: string;
  /** 反馈按钮（赞踩） */
  feedback?: boolean;
  /** TTS 语音播放 */
  tts?: boolean;
  /** 重新生成 */
  re_generate?: boolean;
  /** 停止生成 */
  stop_generate?: boolean;
  /** 分享 */
  share?: boolean;
  /** 复制 */
  copy?: boolean;
  /** 跳转按钮 */
  jump_btn?: ActionJumpButton;
}

/** 跳转按钮 */
export interface ActionJumpButton {
  /** 按钮标题 */
  title?: string;
  /** 链接（必填） */
  url: string;
}

// ========= 输入状态通知 (InputNotify) =========

/** 输入状态通知 */
export interface InputNotify {
  /** 输入类型: 1=对方正在输入, 2=取消展示 */
  input_type?: number;
  /** 状态持续时长（秒） */
  input_second?: number;
}

// ========= 卡片消息 (CardMessage) =========

/** 卡片消息 */
export interface CardMessage {
  /** 卡片类型: "tuwen" 图文消息 */
  type?: string;
  /** 卡片内容 */
  content?: Record<string, string>;
}

// ========= 并行消息 & 聊天记录 =========

/** 并行消息 / 聊天记录（转发消息） */
export interface ParallelMessage {
  msg_nodes?: MessageNode[];
}

/** 消息节点 */
export interface MessageNode {
  message_type?: MessageType;
  content?: string;
  attachments?: Array<{ url: string }>;
  ark_data?: ARKData;
}

/** ARK 数据 */
export interface ARKData {
  template_id?: number;
  kv?: Array<{
    key: string;
    value?: string;
    obj?: Array<{ obj_kv?: Array<{ key: string; value?: string }> }>;
  }>;
}

// ========= 富媒体文件信息 (MediaInfo) =========

/** 富媒体文件信息（通过上传接口获得） */
export interface MediaInfo {
  file_info?: string;
}

// ========= 交互区按钮 (PromptKeyboard) =========

/** 交互区按钮（消息底部快捷按钮区域） */
export interface PromptKeyboard {
  keyboard?: import('./message').MessageKeyboard;
}

// ========= 扩展信息 (ExtInfo) =========

/** 扩展信息 */
export interface ExtInfo {
  /** 批量回复的其它 msgid/eventid */
  reply_ids?: string[];
  /** 透传字段 */
  extend?: Record<string, string>;
  /** 需隐藏的 message ids */
  hide_ids?: string[];
}

// ========= 消息场景 & 客户端信息 =========

/** 消息场景 */
export interface MessageScene {
  /** 来源: realtime_voice / ai_search / 默认 AIO */
  source?: string;
  callback_data?: string;
  ext?: string[];
}

/** 客户端信息 */
export interface ClientInfo {
  /** 客户端版本号 */
  version?: number;
  /** 平台: 1=安卓, 2=iOS, 3=Windows, 4=Mac */
  platform?: number;
}
