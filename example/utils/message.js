// ============================================================
//  消息构建工具 — 封装常用消息体的构造逻辑
// ============================================================

/**
 * 文件类型枚举（对齐 SDK FileType）
 */
const FileType = {
  IMAGE: 1,
  VIDEO: 2,
  AUDIO: 3,
  FILE: 4,
};

/**
 * 消息类型枚举（对齐 SDK MessageType）
 */
const MsgType = {
  TEXT: 0,
  MARKDOWN: 2,
  ARK: 3,
  EMBED: 4,
  INPUT_NOTIFY: 6,
  RICH_MEDIA: 7,
};

/**
 * 根据 content_type 推断文件类型
 */
function inferFileType(contentType) {
  if (!contentType) return FileType.FILE;
  const ct = contentType.toLowerCase();
  if (ct.startsWith('image/')) return FileType.IMAGE;
  if (ct.startsWith('video/')) return FileType.VIDEO;
  if (ct.startsWith('audio/')) return FileType.AUDIO;
  return FileType.FILE;
}

/**
 * 文件类型 → 中文名称
 */
function fileTypeName(type) {
  const names = {
    [FileType.IMAGE]: '图片',
    [FileType.VIDEO]: '视频',
    [FileType.AUDIO]: '语音',
    [FileType.FILE]: '文件',
  };
  return names[type] || '未知';
}

// ======================== 按钮构建 ========================

/**
 * 创建一个 AT 机器人按钮（点击后在输入框填入指令并发送）
 * @param {string} id      - 按钮 ID
 * @param {string} label   - 显示文字
 * @param {string} command - 指令内容（如 "/help"）
 * @param {object} [opts]  - 可选项 { style, enter }
 */
function atBotButton(id, label, command, opts = {}) {
  return {
    id,
    render_data: {
      label,
      visited_label: label,
      style: opts.style ?? 1, // 默认蓝色线框
    },
    action: {
      type: 2, // AT_BOT
      permission: { type: 2 }, // 所有人可点
      data: command,
      enter: opts.enter ?? true, // 直接发送
    },
  };
}

/**
 * 创建回调按钮（触发 INTERACTION 事件）
 */
function callbackButton(id, label, data, opts = {}) {
  return {
    id,
    render_data: {
      label,
      visited_label: opts.visitedLabel || label,
      style: opts.style ?? 0, // 默认灰色线框
    },
    action: {
      type: 1, // CALLBACK
      permission: { type: 2 },
      data,
    },
  };
}

/**
 * 将按钮数组按每行 N 个分组，生成 keyboard.content.rows
 * @param {Array} buttons   - Button 数组
 * @param {number} [perRow] - 每行按钮数，默认 3
 */
function buildKeyboardRows(buttons, perRow = 3) {
  const rows = [];
  for (let i = 0; i < buttons.length; i += perRow) {
    rows.push({ buttons: buttons.slice(i, i + perRow) });
  }
  return rows;
}

/**
 * 构建一条 Markdown + Keyboard 消息体
 */
function buildMarkdownWithKeyboard(markdownContent, buttons, perRow = 3) {
  return {
    msg_type: MsgType.MARKDOWN,
    markdown: { content: markdownContent },
    keyboard: {
      content: {
        rows: buildKeyboardRows(buttons, perRow),
      },
    },
  };
}

/**
 * 构建纯文本消息体
 */
function buildTextMessage(content, msgId) {
  const msg = { content, msg_type: MsgType.TEXT };
  if (msgId) msg.msg_id = msgId;
  return msg;
}

/**
 * 构建富媒体消息体（图片/视频/语音/文件）
 */
function buildRichMediaMessage(fileType, url, opts = {}) {
  return {
    file_type: fileType,
    url,
    srv_send_msg: opts.srvSendMsg ?? false,
    ...(opts.msgSeq != null && { msg_seq: opts.msgSeq }),
  };
}

module.exports = {
  FileType,
  MsgType,
  inferFileType,
  fileTypeName,
  atBotButton,
  callbackButton,
  buildKeyboardRows,
  buildMarkdownWithKeyboard,
  buildTextMessage,
  buildRichMediaMessage,
};
