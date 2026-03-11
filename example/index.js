// ============================================================
//  QQ Guild Bot Node SDK — Example 入口
//  模块结构:
//    handlers/   事件处理器（c2c / group / guild）
//    commands/   指令系统（help / echo / media …）
//    utils/      消息构建工具
// ============================================================
require('dotenv').config();

const {
  createOpenAPI,
  createWebsocket,
  webhookHandler,
  registerWebhookHandler,
  registerPlainHandler,
} = require('qq-guild-bot');

const http = require('http');

// ---- 加载指令注册（会自动注册所有指令到 registry） ----
require('./commands');

// ---- 加载事件处理器 ----
const { handleC2CMessage } = require('./handlers/c2c');
const { handleGroupMessage } = require('./handlers/group');
const { handleGuildMessage, handleDirectMessage } = require('./handlers/guild');

// ============================================================
// 1. 配置（从 .env 读取）
// ============================================================
const config = {
  appID: process.env.BOT_APP_ID || '',
  secret: process.env.BOT_APP_SECRET || '',
  sandbox: process.env.BOT_SANDBOX === 'true',
};

if (!config.appID || !config.secret) {
  console.error('❌ 请先在 .env 文件中配置 BOT_APP_ID 和 BOT_APP_SECRET');
  console.error('   可参考 .env.example 模板');
  process.exit(1);
}

// ============================================================
// 2. 创建 OpenAPI 客户端
// ============================================================
const client = createOpenAPI(config);

// ============================================================
// 3. WebSocket 模式
// ============================================================
function startWebSocket() {
  const ws = createWebsocket({
    ...config,
    intents: [
      'GUILDS',
      'GUILD_MEMBERS',
      'GUILD_MESSAGES',
      'GUILD_MESSAGE_REACTIONS',
      'DIRECT_MESSAGE',
      'PUBLIC_GUILD_MESSAGES',
      'INTERACTION',
      'MESSAGE_AUDIT',
      'FORUMS_EVENT',
      'AUDIO_ACTION',
      'GROUP_MESSAGES',
    ],
  });

  // ---- 基础事件 ----
  ws.on('READY', (data) => {
    console.log('[READY] 🤖 机器人已上线:', JSON.stringify(data, null, 2));
  });

  ws.on('ERROR', (data) => {
    console.error('[ERROR]', JSON.stringify(data, null, 2));
  });

  // ---- 频道消息（公域 @机器人） ----
  ws.on('PUBLIC_GUILD_MESSAGES', (eventData) => {
    console.log('[EVENT] PUBLIC_GUILD_MESSAGES', eventData.eventType, JSON.stringify(eventData.msg, null, 2));
    if (eventData.eventType === 'AT_MESSAGE_CREATE') {
      handleGuildMessage(client, eventData);
    }
  });

  // ---- 频道私域消息 ----
  ws.on('GUILD_MESSAGES', (eventData) => {
    console.log('[EVENT] GUILD_MESSAGES', eventData.eventType, JSON.stringify(eventData.msg, null, 2));
  });

  // ---- 私信消息 ----
  ws.on('DIRECT_MESSAGE', (eventData) => {
    console.log('[EVENT] DIRECT_MESSAGE', eventData.eventType, JSON.stringify(eventData.msg, null, 2));
    handleDirectMessage(client, eventData);
  });

  // ---- 群 / C2C 消息 ----
  ws.on('GROUP_MESSAGES', (eventData) => {
    console.log('[EVENT]', eventData.eventType, JSON.stringify(eventData.msg, null, 2));

    switch (eventData.eventType) {
      case 'GROUP_AT_MESSAGE_CREATE':
        handleGroupMessage(client, eventData);
        break;

      case 'C2C_MESSAGE_CREATE':
        handleC2CMessage(client, eventData);
        break;

      case 'FRIEND_ADD':
      case 'FRIEND_DEL':
        break;

      default:
        break;
    }
  });

  // ---- 互动事件（按钮回调） ----
  ws.on('INTERACTION', (data) => {
    console.log('[EVENT] INTERACTION', JSON.stringify(data, null, 2));
  });

  // ---- 其他事件 ----
  ws.on('GUILDS', (d) => console.log('[EVENT] GUILDS', d.eventType, JSON.stringify(d.msg, null, 2)));
  ws.on('GUILD_MEMBERS', (d) => console.log('[EVENT] GUILD_MEMBERS', d.eventType, JSON.stringify(d.msg, null, 2)));
  ws.on('GUILD_MESSAGE_REACTIONS', (d) => console.log('[EVENT] GUILD_MESSAGE_REACTIONS', d.eventType, JSON.stringify(d.msg, null, 2)));
  ws.on('MESSAGE_AUDIT', (d) => console.log('[EVENT] MESSAGE_AUDIT', d.eventType, JSON.stringify(d.msg, null, 2)));
  ws.on('FORUMS_EVENT', (d) => console.log('[EVENT] FORUMS_EVENT', d.eventType, JSON.stringify(d.msg, null, 2)));
  ws.on('AUDIO_ACTION', (d) => console.log('[EVENT] AUDIO_ACTION', d.eventType, JSON.stringify(d.msg, null, 2)));
}

// ============================================================
// 4. Webhook 模式
// ============================================================
function startWebhook(port = 8080) {
  registerWebhookHandler('GROUP_AT_MESSAGE_CREATE', async (payload) => {
    console.log('[Webhook] 群@消息:', JSON.stringify(payload.d));
    return true;
  });

  registerWebhookHandler('C2C_MESSAGE_CREATE', async (payload) => {
    console.log('[Webhook] C2C消息:', JSON.stringify(payload.d));
    return true;
  });

  registerWebhookHandler('AT_MESSAGE_CREATE', async (payload) => {
    console.log('[Webhook] 频道@消息:', JSON.stringify(payload.d));
    return true;
  });

  registerPlainHandler((payload) => {
    console.log(`[Webhook] 未注册事件: ${payload.t}`, JSON.stringify(payload.d));
    return true;
  });

  const server = http.createServer((req, res) => {
    if (req.method === 'POST' && req.url === '/webhook') {
      webhookHandler(req, res, {
        appID: config.appID,
        appSecret: config.secret,
      });
    } else {
      res.writeHead(404);
      res.end('Not Found');
    }
  });

  server.listen(port, () => {
    console.log(`[Webhook] HTTP 服务已启动: http://localhost:${port}/webhook`);
  });
}

// ============================================================
// 5. 启动入口
// ============================================================
const MODE = process.env.MODE || 'ws';

switch (MODE) {
  case 'ws':
    console.log('🚀 以 WebSocket 模式启动...');
    startWebSocket();
    break;

  case 'webhook':
    console.log('🚀 以 Webhook 模式启动...');
    startWebhook(process.env.PORT ? parseInt(process.env.PORT) : 8080);
    break;

  default:
    console.log(`未知模式: ${MODE}，请设置 MODE=ws|webhook`);
}
