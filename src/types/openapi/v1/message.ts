import { RestyResponse } from 'resty-client';
import { IMember } from './guild';
import { IUser } from './me';
import type {
  Markdown,
  Stream,
  ActionButton,
  InputNotify,
  CardMessage,
  MediaInfo,
  PromptKeyboard,
  ExtInfo,
  ParallelMessage,
  MessageScene,
  ClientInfo,
  ARKData,
  MessageType,
} from './group-message';

/**
 * =============  Message 消息接口  =============
 */
export interface MessageAPI {
  message: (channelID: string, messageID: string) => Promise<RestyResponse<IMessageRes>>;
  messages: (channelID: string, pager: MessagesPager) => Promise<RestyResponse<IMessage[]>>;
  postMessage: (channelID: string, message: MessageToCreate) => Promise<RestyResponse<IMessage>>;
  patchMessage: (channelID: string, messageID: string, message: MessageToCreate) => Promise<RestyResponse<IMessage>>;
  deleteMessage: (channelID: string, messageID: string, hideTip?: boolean) => Promise<RestyResponse<any>>;
}

// MessageAttachment 附件定义
export interface MessageAttachment {
  url: string;
}

export interface EmbedThumbnail {
  url: string;
}
// EmbedField Embed字段描述

export interface EmbedField {
  name: string; // 字段名
}
export interface Embed {
  title: string;
  description?: string;
  prompt?: string;
  thumbnail?: EmbedThumbnail;
  fields?: EmbedField[];
}

// Ark 消息模版
export interface Ark {
  template_id: string; // ark 模版 ID
  kv: ArkKV[];
}

// ArkKV Ark 键值对
export interface ArkKV {
  key: string;
  value: string;
  obj: ArkObj[];
}

// ArkObj Ark 对象
export interface ArkObj {
  obj_kv: ArkObjKV[];
}

// ArkObjKV Ark 对象键值对
export interface ArkObjKV {
  key: string;
  value: string;
}

// 消息对象(Message) - 接收消息结构
export interface IMessage {
  id: string; // 消息ID
  channel_id: string; // 子频道ID
  guild_id: string; // 频道ID
  group_id?: string; // 群ID
  content: string; // 内容
  timestamp: string; // 发送时间
  edited_timestamp: string; // 消息编辑时间
  mention_everyone: boolean; // 是否@all
  author: IUser;
  member: IMember; // 消息发送方Author的member属性，只是部分属性
  attachments: MessageAttachment[]; // 附件
  embeds: Embed[]; // 结构化消息-embeds
  mentions: IUser[]; // 消息中的提醒信息(@)列表
  ark: Ark; // ark 消息
  seq?: number; // 用于消息间的排序
  seq_in_channel?: string; // 子频道消息 seq
  direct_message?: boolean; // 是否私信消息
  src_guild_id?: string; // 来源频道ID
  message_reference?: MessageReference; // 引用消息
  // 以下为新增字段（对齐 Go SDK）
  message_type?: MessageType; // 消息类型
  file_info?: string; // 富媒体文件信息
  ttl?: number; // 消息有效期
  message_scene?: MessageScene; // 消息场景
  client_info?: ClientInfo; // 客户端信息
  ark_data?: ARKData; // ARK 数据
  parallel_message?: ParallelMessage; // 并行/合并转发消息
  remain_msg_len?: number; // 流式消息剩余长度
}

// 接口返回的数据多一层message
export interface IMessageRes {
  message: IMessage;
}

// MessagesPager 消息分页
export interface MessagesPager {
  // around: 读此id前后的消息	before:读此id之前的消息 after:读此id之后的消息
  type: 'around' | 'before' | 'after'; // 拉取类型
  id: string; // 消息ID
  limit: string; // 最大20
}

export interface MessageReference {
  message_id: string; // 需要引用回复的消息 ID
  ignore_get_message_error?: boolean; // 是否忽略获取引用消息详情错误，默认否
}

// 消息体结构（发送消息）
export interface MessageToCreate {
  content?: string;
  embed?: Embed;
  ark?: Ark;
  message_reference?: MessageReference;
  image?: string;
  msg_id?: string; // 要回复的消息id,不为空则认为是被动消息
  keyboard?: MessageKeyboard;
  // 以下为新增字段（对齐 Go SDK）
  msg_type?: MessageType; // 消息类型
  markdown?: Markdown; // Markdown 消息
  event_id?: string; // 回复事件 ID
  timestamp?: number; // 时间戳
  msg_seq?: number; // 消息去重序号
  subscribe_id?: string; // 订阅消息 ID
  input_notify?: InputNotify; // 输入状态通知
  media?: MediaInfo; // 富媒体信息（通过上传接口获得）
  prompt_keyboard?: PromptKeyboard; // 交互区按钮
  action_button?: ActionButton; // 消息操作按钮
  stream?: Stream; // 流式消息
  card?: CardMessage; // 卡片消息
  ext_info?: ExtInfo; // 扩展信息
  is_wakeup?: boolean; // 召回消息
  feature_id?: number;
}

// ========= Keyboard 消息按钮组件（增强） =========

// MessageKeyboard 消息按钮组件
export interface MessageKeyboard {
  id?: string; // 模板 ID
  content?: CustomKeyboard; // 自定义内容
}

// CustomKeyboard 自定义 Keyboard
export interface CustomKeyboard {
  rows?: Row[];
  style?: KeyboardStyle;
}

// KeyboardStyle 键盘样式
export interface KeyboardStyle {
  /** 内容与外部的间距（单位px） */
  column_count?: number;
}

// Row 每行结构
export interface Row {
  buttons?: Button[];
}

// Button 单个按钮
export interface Button {
  id?: string; // 按钮 ID
  render_data?: RenderData; // 渲染展示字段
  action?: Action; // 该按钮操作相关字段
  group_id?: string; // 同组互斥（仅 action.type=1 回调互动时有效）
}

// RenderData 按钮渲染展示
export interface RenderData {
  label?: string; // 按钮上的文字
  visited_label?: string; // 点击后按钮上文字
  style?: number; // 按钮样式：0=灰色线框, 1=蓝色线框, 3=白底红字, 4=蓝底白字
}

// Action 按钮点击操作
export interface Action {
  type?: ActionType; // 操作类型
  permission?: Permission; // 可操作权限
  click_limit?: number; // 可点击的次数, 默认不限
  data?: string; // 操作相关数据
  enter?: boolean; // 是否直接发送（AT机器人时）
  at_bot_show_channel_list?: boolean; // false:当前 true:弹出展示子频道选择器
  subscribe_data?: SubscribeData; // 订阅数据（仅 type=4 时有效）
  modal?: Modal; // 二次确认弹窗
}

/** 操作类型枚举 */
export enum ActionType {
  /** HTTP/小程序链接 */
  URL = 0,
  /** 回调互动 */
  CALLBACK = 1,
  /** @机器人 */
  AT_BOT = 2,
  /** 客户端 native 跳转（MQQ API） */
  MQQ_API = 3,
  /** 订阅按钮 */
  SUBSCRIBE = 4,
}

// Permission 按钮操作权限
export interface Permission {
  type?: PermissionType; // 按钮的权限类型
  specify_role_ids?: string[]; // 身份组
  specify_user_ids?: string[]; // 指定 UserID
}

/** 权限类型枚举 */
export enum PermissionType {
  /** 指定用户 */
  SPECIFY_USER_IDS = 0,
  /** 管理者 */
  MANAGER = 1,
  /** 所有人 */
  ALL = 2,
  /** 指定身份组 */
  SPECIFY_ROLE_IDS = 3,
}

/** 二次确认弹窗 */
export interface Modal {
  /** 确认提示文本（最多 40 字符） */
  content?: string;
  /** 确认按钮文字（最多 4 字符） */
  confirm_text?: string;
  /** 取消按钮文字（最多 4 字符） */
  cancel_text?: string;
}

/** 订阅数据 */
export interface SubscribeData {
  template_ids?: TemplateID[];
}

/** 模板 ID */
export interface TemplateID {
  id?: string;
}
