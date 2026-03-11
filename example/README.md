# QQ Bot SDK 示例项目

## 快速开始

1. 复制 `.env.example` 为 `.env`，填入你的 AppID 和 Secret：

   ```bash
   cp .env.example .env
   ```

2. 安装依赖并启动：

   ```bash
   npm install
   npm run dev
   ```

   或者从根目录启动：

   ```bash
   # 在 bot-node-sdk 根目录
   npm install          # 安装 SDK 依赖
   npm run build        # 构建 SDK
   cd example
   npm install          # 安装示例依赖（同步最新 SDK 构建产物）
   npm run dev
   ```

## 项目结构

```
example/
├── index.js              # 入口：配置加载 + WebSocket/Webhook 事件分发
├── .env.example           # 环境变量模板
├── handlers/
│   ├── c2c.js             # C2C 单聊消息处理（指令路由 + 富媒体回声）
│   ├── group.js           # 群消息处理（与 C2C 对称）
│   └── guild.js           # 频道消息处理
├── commands/
│   ├── index.js           # 指令注册入口（所有指令在此注册）
│   ├── registry.js        # 指令路由中心（cmdMap）
│   ├── help.js            # /help — Markdown 帮助菜单（参数指令标签）
│   └── media.js           # /发图片 /发语音 /发视频 /发文件 /发MD
└── utils/
    └── message.js         # 消息体构建工具（类型推断、按钮构造等）
```

## 支持的指令

| 指令       | 说明                              |
| ---------- | --------------------------------- |
| `/help`    | 显示帮助菜单（Markdown 参数指令） |
| `/发图片`  | 发送一张示例图片                  |
| `/发视频`  | 发送一段示例视频                  |
| `/发语音`  | 发送一段示例语音                  |
| `/发文件`  | 发送一个示例文件                  |
| `/发MD`    | 发送 Markdown 示例（可带自定义内容） |

- `/发MD` 不带参数时发送默认示例，带参数时用参数内容作为 Markdown 正文
- 富媒体发送内部自动分两步（上传获取 file_info → 用 file_info 发消息），对用户透明

## C2C / 群消息回声

收到以下类型的消息会先回复内容信息（文件名、类型、大小、URL），再回声发回原文件：

- ✅ 纯文本
- ✅ 图片
- ✅ 语音
- ✅ 视频
- ✅ 文件

## 添加新指令

在 `commands/` 目录新建文件，然后在 `commands/index.js` 中注册即可：

```js
// commands/ping.js
async function pingHandler(ctx) {
  await ctx.reply({ content: 'pong! 🏓', msg_type: 0 });
}
module.exports = { pingHandler };
```

```js
// commands/index.js 中添加:
const { pingHandler } = require('./ping');
registry.register('/ping', pingHandler, '测试延迟');
```

重启后生效，`/help` 菜单会自动包含新指令。

## ctx 上下文对象

指令处理器接收一个 `ctx` 对象，包含以下方法：

| 属性/方法 | 说明 |
| --- | --- |
| `ctx.msg` | 原始消息对象 |
| `ctx.args` | 指令参数（指令名之后的文本） |
| `ctx.reply(body)` | 回复消息（自动带 msg_id 做被动回复） |
| `ctx.uploadMedia(body)` | 上传富媒体文件，返回 file_info |
| `ctx.nextSeq()` | 获取递增的消息序号（用于去重） |
