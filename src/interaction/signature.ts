/**
 * Ed25519 签名验证模块
 * 对齐 Go SDK interaction/signature 包
 *
 * 处理平台和机器人开发者之间的互动请求中的签名验证
 */
import nacl from 'tweetnacl';

// HTTP Header 常量
export const HEADER_SIG = 'X-Signature-Ed25519';
export const HEADER_TIMESTAMP = 'X-Signature-Timestamp';

/** Ed25519 seed 长度（32 字节） */
const ED25519_SEED_SIZE = 32;

/**
 * 从 secret 派生 Ed25519 密钥对
 *
 * 规则：将 secret 重复拼接至不小于 32 字节，然后截取前 32 字节作为 seed
 */
function genKeyPair(secret: string): nacl.SignKeyPair {
  if (!secret) {
    throw new Error('secret invalid');
  }
  let seed = secret;
  while (seed.length < ED25519_SEED_SIZE) {
    seed = seed + seed; // 等价于 strings.Repeat(seed, 2)
  }
  // 截取前 32 字节作为 seed
  const seedBytes = Buffer.from(seed.slice(0, ED25519_SEED_SIZE), 'utf-8');
  return nacl.sign.keyPair.fromSeed(seedBytes);
}

/**
 * 拼接待签名内容: timestamp + body
 */
function genOriginalContent(timestamp: string, body: Buffer): Buffer {
  if (!timestamp) {
    throw new Error('timestamp is nil');
  }
  return Buffer.concat([Buffer.from(timestamp, 'utf-8'), body]);
}

/**
 * 验证签名
 *
 * @param secret - AppSecret
 * @param headers - HTTP 请求头（需包含 X-Signature-Ed25519 和 X-Signature-Timestamp）
 * @param httpBody - HTTP 请求体原始字节
 * @returns 签名是否有效
 */
export function verify(
  secret: string,
  headers: Record<string, string | string[] | undefined>,
  httpBody: Buffer,
): boolean {
  const keyPair = genKeyPair(secret);

  // 获取 signature hex 字符串
  const sigHex = getHeader(headers, HEADER_SIG);
  if (!sigHex) {
    throw new Error('not found signature');
  }

  // hex 解码
  const sigBuffer = Buffer.from(sigHex, 'hex');
  if (sigBuffer.length !== nacl.sign.signatureLength) {
    throw new Error('signature decode result is not a valid buf');
  }

  // 获取 timestamp
  const timestamp = getHeader(headers, HEADER_TIMESTAMP);
  if (!timestamp) {
    throw new Error('timestamp is nil');
  }

  const content = genOriginalContent(timestamp, httpBody);
  return nacl.sign.detached.verify(content, sigBuffer, keyPair.publicKey);
}

/**
 * 生成签名
 *
 * SDK 中主要用于配合验证签名进行测试，也用于 Webhook 回调校验回包
 *
 * @param secret - AppSecret
 * @param headers - HTTP 请求头（需包含 X-Signature-Timestamp）
 * @param httpBody - HTTP 请求体原始字节
 * @returns hex 编码的签名字符串
 */
export function generate(
  secret: string,
  headers: Record<string, string | string[] | undefined>,
  httpBody: Buffer,
): string {
  const keyPair = genKeyPair(secret);

  const timestamp = getHeader(headers, HEADER_TIMESTAMP);
  if (!timestamp) {
    throw new Error('timestamp is nil');
  }

  const content = genOriginalContent(timestamp, httpBody);
  const sig = nacl.sign.detached(content, keyPair.secretKey);
  return Buffer.from(sig).toString('hex');
}

/**
 * 从 headers 中获取值（兼容大小写不一致的情况）
 */
function getHeader(headers: Record<string, string | string[] | undefined>, name: string): string | undefined {
  // 直接查找
  const val = headers[name] ?? headers[name.toLowerCase()];
  if (Array.isArray(val)) return val[0];
  return val;
}
