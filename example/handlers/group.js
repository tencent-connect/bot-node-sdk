// ============================================================
//  群消息处理器 — GROUP_AT_MESSAGE_CREATE
//  功能与 C2C 对称：指令路由 + 附件信息展示 + 回声
// ============================================================
const registry = require('../commands');
const {
  MsgType,
  FileType,
  fileTypeName,
  inferFileType,
  buildTextMessage,
} = require('../utils/message');

let msgSeq = 1;
function nextSeq() {
  return msgSeq++;
}

/**
 * 构建群回复上下文
 */
function buildCtx(client, msg, args) {
  return {
    client,
    msg,
    args,
    nextSeq,

    async reply(body) {
      return client.groupMessageApi.postGroupMessage(msg.group_id, {
        ...body,
        msg_id: msg.id,
        msg_seq: body.msg_seq ?? nextSeq(),
      });
    },

    async uploadMedia(richMediaBody) {
      return client.groupMessageApi.postGroupRichMedia(msg.group_id, richMediaBody);
    },
  };
}

/**
 * 处理群消息附件：展示内容信息 + 回声
 */
async function handleAttachments(ctx) {
  const { msg } = ctx;
  const attachments = msg.attachments;
  if (!attachments || attachments.length === 0) return false;

  for (const att of attachments) {
    const url = att.url?.startsWith('http') ? att.url : `https://${att.url}`;
    const contentType = att.content_type || '未知';
    const filename = att.filename || '';
    const size = att.size || '';
    const fileType = inferFileType(att.content_type);
    const typeName = fileTypeName(fileType);

    console.log(`[Group] 收到${typeName}: ${url}`);

    // 回复内容信息
    const infoLines = [`📎 收到${typeName}`];
    if (filename) infoLines.push(`文件名: ${filename}`);
    infoLines.push(`类型: ${contentType}`);
    if (size) infoLines.push(`大小: ${size}`);
    infoLines.push(`URL: ${url}`);

    try {
      await ctx.reply(buildTextMessage(infoLines.join('\n')));
    } catch (e) {
      console.error(`[Group] 信息回复失败:`, e?.data || e.message);
    }

    // 回声发回
    try {
      const uploadRes = await ctx.uploadMedia({
        file_type: fileType,
        url,
        srv_send_msg: false,
      });

      const fileInfo = uploadRes?.data?.file_info;
      if (!fileInfo) {
        await ctx.reply(buildTextMessage(`⚠️ ${typeName}回声上传失败`));
        continue;
      }

      await ctx.reply({
        msg_type: MsgType.RICH_MEDIA,
        media: { file_info: fileInfo },
        msg_seq: nextSeq(),
      });

      console.log(`[Group] ${typeName}回声成功`);
    } catch (e) {
      console.error(`[Group] ${typeName}回声失败:`, e?.data || e.message);
    }
  }

  return true;
}

/**
 * GROUP_AT_MESSAGE_CREATE 事件主处理函数
 */
async function handleGroupMessage(client, eventData) {
  const msg = eventData.msg;
  if (!msg) return;

  const content = msg.content?.trim() || '';
  console.log(`[Group] 收到群消息 group=${msg.group_id}: ${content || '[富媒体]'}`);

  // 1. 指令匹配
  const matched = registry.match(content);
  if (matched) {
    const ctx = buildCtx(client, msg, matched.args);
    await matched.handler(ctx);
    return;
  }

  // 2. 附件处理
  const ctx = buildCtx(client, msg, '');
  const hasAttachment = await handleAttachments(ctx);
  if (hasAttachment) return;

  // 3. 文本回声
  if (content) {
    try {
      await ctx.reply(buildTextMessage(`📝 收到：${content}`));
    } catch (e) {
      console.error('[Group] 文本回声失败:', e?.data || e.message);
    }
    return;
  }

  // 4. 兜底
  try {
    await ctx.reply(buildTextMessage('收到你的消息了 👋'));
  } catch (_) {}
}

module.exports = { handleGroupMessage };
