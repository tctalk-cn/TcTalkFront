/**
 * 收听历史（ums_listen_history）的时长口径修正。
 *
 * 背景：同一条记录里两个时长字段的单位不一致——
 * - media_total_duration 来自 crms_media.duration_in_ms，经 Kafka 原样落库，是「毫秒」；
 * - media_listen_to 由播放器按 video.currentTime 写，是「秒」。
 * 于是 listened/total ≈ 0.0004，进度条永远空着；total - listened 又被当成秒，
 * 于是一集 5 分钟的内容会被算成「剩3天」。根因在写入侧（MediaCreationServiceImpl 传的是 durationInMs），
 * 这里做一层兜底，让列表/进度在存量脏数据上也显示正确。
 *
 * 判定规则：单集时长超过 12 小时认为不可能是秒，按毫秒换算回秒。
 * 这样即使后端修好、存量数据刷完，本函数也是幂等的（秒制数据不会命中分支）。
 */
const MAX_PLAUSIBLE_SECONDS = 12 * 3600;

/**
 * 归一化一条收听历史的时长。
 *
 * @param total    原始总时长（可能是毫秒，可能是秒）
 * @param listened 已听时长（秒）
 * @returns total/listened 都统一成「秒」，listened 不会超过 total
 */
export function normalizeListenDuration(
    total?: number | string | null,
    listened?: number | string | null,
): { total: number; listened: number } {
  const rawTotal = Math.max(0, Number(total) || 0);
  const rawListened = Math.max(0, Number(listened) || 0);
  if (rawTotal <= MAX_PLAUSIBLE_SECONDS) {
    return { total: rawTotal, listened: Math.min(rawListened, rawTotal) };
  }
  const totalInSeconds = Math.round(rawTotal / 1000);
  return { total: totalInSeconds, listened: Math.min(rawListened, totalInSeconds) };
}
