/**
 * 媒体地址归一化。
 *
 * 网关（http://localhost:8000 / 127.0.0.1:8000）开了 Basic 认证，
 * <audio>、<img>、hls.js 这些无法携带请求头的请求一旦直连网关，
 * 浏览器就会弹出原生的登录框。所以网关地址统一换成本地同源代理：
 *   http://localhost:8000/creation_api/xxx  ->  /creation_api/xxx
 *   http://localhost:8000/hls/parser/xxx    ->  /creation_api/hls/parser/xxx
 * MinIO（tctalk.org:9999）等公网地址保持原样。
 */
export function normalizeMediaSrc(url: string): string {
  if (!url) return "";
  let out = String(url).trim();
  try {
    const parsed = new URL(out, window.location.origin);
    if (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1") {
      if (parsed.port === "8000") {
        out = parsed.pathname + parsed.search;
      }
    }
  } catch {
    // 相对地址直接走下面的分支
  }
  if (out.startsWith("/hls/")) {
    out = `/creation_api${out}`;
  }
  return out;
}