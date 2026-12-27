/**
 * 模拟器 DNS 别名服务（仅用于本地真机/模拟器验证）
 *
 * 背景：后端下发的媒体地址走 tctalk.org（封面 8000、MinIO 9999），该域名只靠宿主机 hosts
 * 里 `127.0.0.1 tctalk.org` 生效，Android 模拟器有独立 DNS，解析不到这些地址，导致封面裂图、
 * 音频播不了。Play Store 镜像的 AVD 无法 adb root，改不了系统 hosts，所以换成劫持 DNS：
 *
 *   node emulator-dns-alias.js
 *   emulator.exe -avd <avd> -dns-server 10.0.2.2 -no-snapshot-load
 *
 * 模拟器会把 10.0.2.2（宿主机回环别名）当 DNS 服务器，本脚本监听 127.0.0.1:53 应答：
 * tctalk.org 直接返回 10.0.2.2（模拟器侧访问宿主机服务用这个地址），其余域名原样转发给上游 DNS，
 * 不影响模拟器内的其它联网行为。
 *
 * 端口说明：宿主机 0.0.0.0:53 被 ICS（SharedAccess）占着，绑具体地址才抢得到。
 * 监听地址要跟 `emulator -dns-server` 传的地址一致：
 *   - 模拟器的 DNS 代理（10.0.2.3）会把查询转给 -dns-server 指定的地址，
 *     这个地址必须是"宿主机真实可达的 IP"，填 10.0.2.2 会被当普通主机地址发出去而失效；
 *   - 所以这里默认用当前 WLAN 地址（脚本参数可覆盖），并且要绑在这个地址上而不是 127.0.0.1。
 */
import dgram from "node:dgram";

/** 监听地址：穿进来的第一个参数，默认回环（仅本机调试用） */
const BIND_ADDRESS = process.argv[2] || "127.0.0.1";

/** 别名表：域名 -> 模拟器内可达的宿主机地址 */
const ALIASES = {"tctalk.org": "10.0.2.2"};
/** 上游 DNS：先用宿主机当前 DNS，再兜底公共 DNS */
const UPSTREAMS = ["192.168.8.1", "192.168.110.1", "114.114.114.114"];
/** 别名记录的 TTL（秒）：短一点，改完别名重新查立刻生效 */
const ALIAS_TTL = 60;

/** 解析查询名与 qtype；压缩指针不会出现在问题段，读到 0 结尾即可 */
function readQuestion(msg) {
  if (msg.length < 12) return null;
  const labels = [];
  let offset = 12;
  while (offset < msg.length) {
    const len = msg[offset];
    if (len === 0) {
      offset += 1;
      break;
    }
    if (len & 0xc0) return null; // 问题段不该有指针，真有就交给上游
    labels.push(msg.toString("utf8", offset + 1, offset + 1 + len));
    offset += 1 + len;
  }
  if (offset + 4 > msg.length) return null;
  return {
    name: labels.join(".").toLowerCase(),
    qtype: msg.readUInt16BE(offset),
    qEnd: offset + 4,
  };
}

/** 复制问题段与请求 ID，拼一个标准响应头；answers 为 0 时即为空应答 */
function buildHeader(msg, qEnd, answerCount) {
  const header = Buffer.alloc(12);
  msg.copy(header, 0, 0, 2); // 保留请求 ID，客户端靠它配对
  header.writeUInt16BE(0x8180, 2); // QR=1 + RD + RA，RCODE=0
  header.writeUInt16BE(1, 4); // QDCOUNT
  header.writeUInt16BE(answerCount, 6);
  header.writeUInt16BE(0, 8);
  header.writeUInt16BE(0, 10);
  return Buffer.concat([header, msg.subarray(12, qEnd)]);
}

/** A 记录应答：域名指针指回问题段，避免重复写域名 */
function buildAAnswer(msg, question, ip) {
  const answer = Buffer.alloc(16);
  answer.writeUInt16BE(0xc00c, 0); // 指向偏移 12 的查询名
  answer.writeUInt16BE(1, 2); // TYPE=A
  answer.writeUInt16BE(1, 4); // CLASS=IN
  answer.writeUInt32BE(ALIAS_TTL, 6);
  answer.writeUInt16BE(4, 10);
  ip.split(".").forEach((part, index) => answer.writeUInt8(Number(part), 12 + index));
  return Buffer.concat([buildHeader(msg, question.qEnd, 1), answer]);
}

/** 别名域名的其它记录（AAAA 等）回空应答，客户端会自动回落到 A 记录 */
function buildEmptyAnswer(msg, question) {
  return buildHeader(msg, question.qEnd, 0);
}

/** 非别名域名：转发给上游，失败或超时换下一个 */
function forward(msg, rinfo, upstreamIndex) {
  if (upstreamIndex >= UPSTREAMS.length) return;
  const socket = dgram.createSocket("udp4");
  let settled = false;
  const finish = (response) => {
    if (settled) return;
    settled = true;
    if (response) server.send(response, rinfo.port, rinfo.address);
    try {
      socket.close();
    } catch {
      // 已经关过就忽略
    }
    if (!response) forward(msg, rinfo, upstreamIndex + 1);
  };
  socket.on("message", (response) => finish(response));
  socket.on("error", () => finish(null));
  socket.send(msg, 53, UPSTREAMS[upstreamIndex], () => undefined);
  // 上游不回应时不能一直挂着，2 秒后换下一个
  setTimeout(() => finish(null), 2000).unref();
}

const server = dgram.createSocket("udp4");
server.on("message", (msg, rinfo) => {
  const question = readQuestion(msg);
  if (!question) {
    forward(msg, rinfo, 0);
    return;
  }
  const aliasIp = ALIASES[question.name];
  if (!aliasIp) {
    forward(msg, rinfo, 0);
    return;
  }
  server.send(
    question.qtype === 1 ? buildAAnswer(msg, question, aliasIp) : buildEmptyAnswer(msg, question),
    rinfo.port,
    rinfo.address,
  );
  console.log(`[alias] ${question.name} type=${question.qtype} -> ${question.qtype === 1 ? aliasIp : "(empty)"}`);
});
server.on("error", (error) => {
  console.error(`[fatal] ${error.code === "EADDRINUSE" ? "53 端口被占用，先确认没有其它 DNS 服务在跑" : error.message}`);
  process.exit(1);
});
server.bind(53, BIND_ADDRESS, () => {
  const targets = Object.entries(ALIASES).map(([name, ip]) => `${name}=${ip}`).join(", ");
  console.log(`[ready] ${BIND_ADDRESS}:53 已监听，别名 ${targets}，上游 ${UPSTREAMS.join("/")}`);
});
