# QQ Bot NodeSDK

QQ 机器人 Node.js SDK，支持频道、群、C2C 单聊场景。

## 功能特性

- **OAuth2 认证** — 基于 AppID + Secret 自动获取和刷新 AccessToken
- **WebSocket** — 长连接接收事件推送（频道 / 群 / C2C / 好友等）
- **Webhook** — HTTP 回调接收事件（Ed25519 签名验证）
- **频道消息 API** — 发送文本、Markdown、Ark、Embed、图片等
- **群消息 API** — 发送群文本、Markdown、富媒体、流式消息等
- **C2C 消息 API** — 单聊文本、富媒体（图片/语音/视频/文件）
- **富媒体上传** — 分步上传 + file_info 发送
- **HTTPS 代理** — 支持 `https_proxy` 环境变量（CONNECT 隧道，方便 Whistle/Charles 抓包）

## 安装

```bash
npm install qq-guild-bot
```

## 快速开始

```js
const { createOpenAPI, createWebsocket } = require('qq-guild-bot');

// 1. 创建 OpenAPI 客户端
const client = createOpenAPI({
  appID: '你的AppID',
  secret: '你的AppSecret',
});

// 2. 创建 WebSocket 连接
const ws = createWebsocket({
  appID: '你的AppID',
  secret: '你的AppSecret',
  intents: ['GROUP_MESSAGES'],
});

// 3. 监听事件
ws.on('READY', (data) => {
  console.log('机器人已上线:', data);
});

ws.on('GROUP_MESSAGES', async (eventData) => {
  if (eventData.eventType === 'C2C_MESSAGE_CREATE') {
    const msg = eventData.msg;
    await client.c2cMessageApi.postC2CMessage(msg.author.id, {
      content: '收到！',
      msg_type: 0,
      msg_id: msg.id,
    });
  }
});
```

## 示例项目

`example/` 目录包含一个完整的模块化示例，覆盖 C2C / 群 / 频道场景：

```bash
# 先构建 SDK
npm run build

# 进入示例目录
cd example
cp .env.example .env  # 填入 AppID 和 Secret
npm install
npm run dev
```

详见 [example/README.md](example/README.md)。

## 本地开发

```bash
# 克隆仓库
git clone https://github.com/tencent-connect/bot-node-sdk.git
cd bot-node-sdk

# 安装依赖
npm install

# 开发模式（watch）
npm run dev

# 生产构建
npm run build

# 运行示例
npm run example

# 运行测试
npm run test
```

> **注意**：修改 SDK 源码后需要 `npm run build`，然后在 `example/` 目录执行 `npm install` 同步最新构建产物。

## 使用文档

[QQ 机器人官方文档](https://bot.q.qq.com/wiki/develop/api-v2/)

[NodeSDK 文档](https://bot.q.qq.com/wiki/develop/nodesdk/)

## 参与共建 [![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg?style=flat-square)](http://makeapullrequest.com)

- 👏 如果您有针对 SDK 的错误修复，请以分支`fix/xxx`向`main`分支发 PR
- 👏 如果您有新的内容贡献，请以分支`feature/xxx`向`main`分支发起 PR
- 👏 如果您有相关的建议或意见，请提[issues](https://github.com/tencent-connect/bot-node-sdk/issues)

## 加入官方社区

欢迎扫码加入**QQ 频道开发者社区**。

![开发者社区](https://mpqq.gtimg.cn/privacy/qq_guild_developer.png)

## 贡献者

<!-- prettier-ignore-start -->
<!-- markdownlint-disable -->
<a href="https://github.com/tencent-connect/bot-node-sdk/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=tencent-connect/bot-node-sdk" />
</a>
<!-- markdownlint-restore -->
<!-- prettier-ignore-end -->

## 注意

`qq-guild-bot`自`v2.0.0`开始，被用作 QQ 频道机器人官方 SDK。原`qq-guild-bot`对应的能力，已迁移到[qq-guild-bot-es](https://www.npmjs.com/package/qq-guild-bot-es)，请知晓!
