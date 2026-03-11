// ============================================================
//  /help 指令 — 回复 Markdown（使用参数指令标签）
//
//  <qqbot-cmd-input>：点击后插入输入框，用户可编辑后再发送
//  参考：https://bot.q.qq.com/wiki/develop/api-v2/server-inter/message/trans/text-chain.html
// ============================================================
const registry = require('./registry');
const { MsgType } = require('../utils/message');

/**
 * 生成 help Markdown 消息体
 */
function buildHelpMessage() {
  const commands = registry.listCommands();

  const lines = [
    '🤖 **机器人帮助菜单**',
    '',
    '点击指令可插入输入框：',
    '',
  ];

  commands.forEach(({ command, description }) => {
    const encoded = encodeURIComponent(command);
    lines.push(`<qqbot-cmd-input text="${encoded}" show="${encoded}" /> ${description}`);
  });

  lines.push('');
  lines.push('直接发送图片、语音、视频、文件，机器人会展示内容并回声发回 🔊');

  return {
    msg_type: MsgType.MARKDOWN,
    markdown: { content: lines.join('\n') },
  };
}

/**
 * help 指令处理器
 */
async function helpHandler(ctx) {
  const helpMsg = buildHelpMessage();
  try {
    await ctx.reply(helpMsg);
    console.log('[help] 帮助菜单已发送');
  } catch (e) {
    console.error('[help] 发送失败:', e?.data || e.message);
  }
}

module.exports = { helpHandler, buildHelpMessage };
