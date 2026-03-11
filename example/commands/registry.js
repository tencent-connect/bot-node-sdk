// ============================================================
//  命令注册中心 — 类似 adelie_robot_svr 的 cmdMap
//
//  用法:
//    registry.register('/help', helpHandler);
//    const handler = registry.match(content);
//    if (handler) await handler(ctx);
// ============================================================

class CommandRegistry {
  constructor() {
    /** @type {Map<string, { handler: Function, description: string }>} */
    this._commands = new Map();
    /** @type {Function|null} 兜底处理器 */
    this._fallback = null;
  }

  /**
   * 注册指令
   * @param {string}   command     - 指令名（如 "/help"），会统一转小写
   * @param {Function} handler     - async (ctx) => void
   * @param {string}   description - 指令描述（用于 help 菜单）
   */
  register(command, handler, description = '') {
    this._commands.set(command.toLowerCase(), { handler, description });
  }

  /**
   * 设置兜底处理器（无匹配指令时执行）
   */
  setFallback(handler) {
    this._fallback = handler;
  }

  /**
   * 从消息内容中匹配指令
   * - 去除 @机器人 的前缀空格后，取第一个 / 开头的词
   * - 返回 { handler, args } 或 null
   */
  match(content) {
    if (!content) return null;

    // 去除前导 @ 提及和空白
    const cleaned = content.replace(/<@!\d+>/g, '').trim();
    if (!cleaned) return null;

    // 提取指令词（支持 /cmd 和 cmd 两种格式）
    const parts = cleaned.split(/\s+/);
    const cmd = parts[0].toLowerCase();
    const args = parts.slice(1).join(' ');

    const entry = this._commands.get(cmd);
    if (entry) {
      return { handler: entry.handler, args };
    }
    return null;
  }

  /**
   * 获取兜底处理器
   */
  getFallback() {
    return this._fallback;
  }

  /**
   * 获取所有已注册指令（用于 help 菜单）
   * @returns {Array<{command: string, description: string}>}
   */
  listCommands() {
    const list = [];
    for (const [command, { description }] of this._commands) {
      list.push({ command, description });
    }
    return list;
  }
}

// 单例导出
module.exports = new CommandRegistry();
