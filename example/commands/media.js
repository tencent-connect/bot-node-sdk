// ============================================================
//  富媒体指令 — /发图片 /发语音 /发视频 /发文件 /发MD
//
//  代码内部分两步：上传 → 用 file_info 发消息
//  对用户来说就是一个指令
// ============================================================
const { FileType, fileTypeName, MsgType, buildTextMessage } = require('../utils/message');

// 示例资源 URL（来自 adelie_robot_svr）
const SAMPLE_URLS = {
  [FileType.IMAGE]: 'https://qqminiapp.cdn-go.cn/open-platform/53e29134/img/qqInterconncet.aa1a9d9c.png',
  [FileType.VIDEO]: 'https://world-channel-image-1251316161.cos.ap-guangzhou.myqcloud.com/botdata/botqqtest.mp4',
  [FileType.AUDIO]: 'https://world-channel-image-1251316161.cos.ap-guangzhou.myqcloud.com/botdata/9bd3288796c60895fea18aa5db76967e.silk',
  [FileType.FILE]: 'https://bot-resource-1251316161.file.myqcloud.com/temp/test_8MB.txt',
};

/**
 * 创建富媒体发送指令处理器
 * 内部流程：上传(srv_send_msg=false) → 获取 file_info → 用 file_info 发消息
 */
function createMediaSendHandler(fileType) {
  const name = fileTypeName(fileType);

  return async function mediaHandler(ctx) {
    const url = SAMPLE_URLS[fileType];
    try {
      // 第一步：上传，获取 file_info
      const uploadRes = await ctx.uploadMedia({
        file_type: fileType,
        url,
        srv_send_msg: false,
      });

      const fileInfo = uploadRes?.data?.file_info;
      if (!fileInfo) {
        await ctx.reply(buildTextMessage(`❌ ${name}上传失败：未获取到 file_info`));
        return;
      }

      console.log(`[media] ${name}上传成功, file_uuid=${uploadRes?.data?.file_uuid || ''}`);

      // 第二步：用 file_info 发消息
      await ctx.reply({
        msg_type: MsgType.RICH_MEDIA,
        media: { file_info: fileInfo },
        msg_seq: ctx.nextSeq(),
      });

      console.log(`[media] ${name}发送成功`);
    } catch (e) {
      console.error(`[media] ${name}发送失败:`, e?.data || e.message);
      try {
        await ctx.reply(buildTextMessage(`❌ 发送${name}失败: ${e?.data?.message || e.message}`));
      } catch (_) {}
    }
  };
}

// ======================== 发 Markdown ========================

const DEFAULT_MD = [
  '# 📋 Markdown 示例',
  '',
  '**加粗文字** *斜体文字*',
  '',
  '- 列表项 1',
  '- 列表项 2',
  '- 列表项 3',
  '',
  '> 这是一段引用文字',
  '',
  '`代码片段` 和 [链接](https://bot.q.qq.com)',
].join('\n');

async function sendMarkdown(ctx) {
  const content = ctx.args?.trim() || DEFAULT_MD;
  try {
    await ctx.reply({
      msg_type: MsgType.MARKDOWN,
      markdown: { content },
    });
    console.log('[media] Markdown 发送成功');
  } catch (e) {
    console.error('[media] Markdown 发送失败:', e?.data || e.message);
    await ctx.reply(buildTextMessage(`❌ 发送 Markdown 失败: ${e?.data?.message || e.message}`)).catch(() => {});
  }
}

module.exports = {
  sendImage: createMediaSendHandler(FileType.IMAGE),
  sendVideo: createMediaSendHandler(FileType.VIDEO),
  sendAudio: createMediaSendHandler(FileType.AUDIO),
  sendFile: createMediaSendHandler(FileType.FILE),
  sendMarkdown,
};
