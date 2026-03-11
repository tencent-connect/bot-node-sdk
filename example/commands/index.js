// ============================================================
//  命令模块入口 — 注册所有指令到 registry
// ============================================================
const registry = require('./registry');
const { helpHandler } = require('./help');
const { sendImage, sendVideo, sendAudio, sendFile, sendMarkdown } = require('./media');

// 帮助
registry.register('/help', helpHandler, '显示帮助菜单');

// 富媒体发送（内部自动上传 → 发送）
registry.register('/发图片', sendImage, '发送一张示例图片');
registry.register('/发视频', sendVideo, '发送一段示例视频');
registry.register('/发语音', sendAudio, '发送一段示例语音');
registry.register('/发文件', sendFile, '发送一个示例文件');

// Markdown
registry.register('/发MD', sendMarkdown, '发送 Markdown 示例');

module.exports = registry;
