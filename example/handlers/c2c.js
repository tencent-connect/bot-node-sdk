// ============================================================
//  C2C（单聊）消息处理器
//  场景：
//    1. 指令路由（/help, /上传图片, /发图片 等）
//    2. 收到富媒体 → 回复内容信息 + 回声发回
//    3. 收到纯文本 → 回声
// ============================================================
const registry = require('../commands');
const {
  MsgType,
  FileType,
  fileTypeName,
  inferFileType,
  buildTextMessage,
} = require('../utils/message');

/** 全局递增消息序号 */
let msgSeq = 1;
function nextSeq() {
  return msgSeq++;
}

/**
 * 构建 C2C 回复上下文
 */
function buildCtx(client, msg, args) {
  return {
    client,
    msg,
    args,
    nextSeq,

    async reply(body) {
      return client.c2cMessageApi.postC2CMessage(msg.author.id, {
        ...body,
        msg_id: msg.id,
        msg_seq: body.msg_seq ?? nextSeq(),
      });
    },

    async uploadMedia(richMediaBody) {
      return client.c2cMessageApi.postC2CRichMedia(msg.author.id, richMediaBody);
    },
  };
}

/**
 * 处理收到的附件
 * 1. 先回复一条文本，展示收到的富媒体内容信息
 * 2. 再回声发回原文件
 */
async function handleAttachments(ctx) {
  const { msg } = ctx;
  const attachments = msg.attachments;
  if (!attachments || attachments.length === 0) return false;

  for (const att of attachments) {
    console.log(`[C2C] attachment:`, JSON.stringify(att, null, 2));

    const url = att.url?.startsWith('http') ? att.url : `https://${att.url}`;
    const contentType = att.content_type || '';
    const filename = att.filename || '';
    const size = att.size || '';
    const fileType = inferFileType(att.content_type);
    const typeName = fileTypeName(fileType);

    console.log(`[C2C] 收到${typeName}(file_type=${fileType}): ${url}`);

    // ---- 第一步：回复内容信息 ----
    const infoLines = [`📎 收到${typeName}(file_type=${fileType})`];
    if (filename) infoLines.push(`文件名: ${filename}`);
    if (contentType) infoLines.push(`类型: ${contentType}`);
    if (size) infoLines.push(`大小: ${size}`);
    infoLines.push(`URL: ${url}`);

    try {
      await ctx.reply(buildTextMessage(infoLines.join('\n')));
    } catch (e) {
      console.error(`[C2C] 信息回复失败:`, e?.data || e.message);
    }

    // ---- 第二步：回声发回 ----
    try {
      const uploadRes = await ctx.uploadMedia({
        file_type: fileType,
        url,
        srv_send_msg: false,
      });

      const fileInfo = uploadRes?.data?.file_info;
      if (!fileInfo) {
        await ctx.reply(buildTextMessage(`⚠️ ${typeName}回声上传失败：未获取到 file_info`));
        continue;
      }

      await ctx.reply({
        msg_type: MsgType.RICH_MEDIA,
        media: { file_info: fileInfo },
        msg_seq: nextSeq(),
      });

      console.log(`[C2C] ${typeName}回声成功`);
    } catch (e) {
      console.error(`[C2C] ${typeName}回声失败:`, e?.data || e.message);
      try {
        await ctx.reply(buildTextMessage(`⚠️ ${typeName}回声失败: ${e?.data?.message || e.message}`));
      } catch (_) {}
    }
  }

  return true;
}

/**
 * C2C_MESSAGE_CREATE 事件主处理函数
 */
async function handleC2CMessage(client, eventData) {
  const msg = eventData.msg;
  if (!msg) return;

  const content = msg.content?.trim() || '';
  console.log(`[C2C] 收到消息 from=${msg.author?.id}: ${content || '[富媒体]'}`);

  // 1. 指令匹配
  const matched = registry.match(content);
  if (matched) {
    const ctx = buildCtx(client, msg, matched.args);
    await matched.handler(ctx);
    return;
  }

  // 2. 附件处理（展示信息 + 回声）
  const ctx = buildCtx(client, msg, '');
  const hasAttachment = await handleAttachments(ctx);
  if (hasAttachment) return;

  // 3. 纯文本回声
  if (content) {
    try {
      await ctx.reply(buildTextMessage(`📝 收到：${content}`));
    } catch (e) {
      console.error('[C2C] 文本回声失败:', e?.data || e.message);
    }
    return;
  }

  // 4. 兜底
  try {
    await ctx.reply(buildTextMessage('收到你的消息了，但我还不认识这种格式 🤔'));
  } catch (_) {}
}

module.exports = { handleC2CMessage };
