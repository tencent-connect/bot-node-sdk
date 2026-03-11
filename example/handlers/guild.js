// ============================================================
//  频道消息处理器 — PUBLIC_GUILD_MESSAGES / DIRECT_MESSAGE
// ============================================================
const registry = require('../commands');
const { buildTextMessage } = require('../utils/message');

let msgSeq = 1;
function nextSeq() {
  return msgSeq++;
}

/**
 * 构建频道回复上下文
 */
function buildCtx(client, msg, args) {
  return {
    client,
    msg,
    args,
    nextSeq,

    async reply(body) {
      return client.messageApi.postMessage(msg.channel_id, {
        ...body,
        msg_id: msg.id,
      });
    },

    // 频道暂不支持富媒体上传接口，使用 image URL 直接发
    async uploadMedia() {
      throw new Error('频道场景暂不支持 uploadMedia');
    },
  };
}

/**
 * AT_MESSAGE_CREATE 事件处理（公域 @机器人）
 */
async function handleGuildMessage(client, eventData) {
  const msg = eventData.msg;
  if (!msg) return;

  const content = msg.content?.trim() || '';
  console.log(`[Guild] 收到频道消息 channel=${msg.channel_id}: ${content}`);

  // 1. 指令匹配
  const matched = registry.match(content);
  if (matched) {
    const ctx = buildCtx(client, msg, matched.args);
    await matched.handler(ctx);
    return;
  }

  // 2. 文本回声
  try {
    const ctx = buildCtx(client, msg, '');
    await ctx.reply(buildTextMessage(`你好！收到你的消息: ${content}`));
  } catch (e) {
    console.error('[Guild] 回复失败:', e?.data || e.message);
  }
}

/**
 * 私信消息处理
 */
async function handleDirectMessage(client, eventData) {
  console.log('[DM] 收到私信:', JSON.stringify(eventData.msg?.content || eventData));
}

module.exports = { handleGuildMessage, handleDirectMessage };
