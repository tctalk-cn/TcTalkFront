<template>
  <div class="album-page">
    <!-- 回收站入口已收敛到创作中心页头：回收站是跨类型容器，不该只挂在专辑页 -->
    <!--发布入口：音频/视频统一走发布面板-->
    <button type="button" class="album-publish" @click="openPublish">
      <span class="album-publish__badge"><van-icon name="plus"/></span>
      <span class="album-publish__text">
        <b>发布作品</b>
        <i>上传、录音、朗读、小记，都能发到专辑</i>
      </span>
      <span class="album-publish__cta">立即发布<van-icon name="arrow"/></span>
    </button>
    <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
      <!-- 审核提醒：有审核中/被驳回的专辑时置顶说明，避免作者以为发布失败；
           做成可点：点一下直接把对应专辑滚到屏幕中间，省掉在长列表里自己翻 -->
      <button
          v-if="auditTip"
          type="button"
          class="album-audit-tip"
          :class="`album-audit-tip--${auditTip.tone}`"
          @click="locateAuditAlbum"
      >
        <van-icon :name="auditTip.tone === 'reject' ? 'warning-o' : 'clock-o'"/>
        <span class="album-audit-tip__text">{{ auditTip.text }}</span>
        <span class="album-audit-tip__cta">去处理<van-icon name="arrow"/></span>
      </button>
      <div v-if="focusMissing" class="album-focus-missing">
        <van-icon name="info-o"/>
        <span>{{ focusMissingText }}</span>
        <van-icon name="cross" class="album-focus-missing__close" @click="focusMissing = false"/>
      </div>
      <van-list
          v-model:loading="loading"
          :finished="finished"
          :finished-text="albumList.length ? '没有更多了' : ''"
          @load="loadAlbumData('load')"
      >
        <div class="album-list">
          <div
              v-for="item in albumList"
              :key="item.id"
              class="album-list__row"
              :class="{'is-focus': isFocusAlbum(item.id)}"
          >
            <AlbumItem
                :id="item.id"
                :name="item.name"
                :cover-url="item.coverUrl"
                :album-creator-member-id="item.creatorMemberId"
                :creator-nickname="item.creatorNickname"
                :fee-type="item.feeType"
                :promoting="promotingAlbumIds.has(String(item.id))"
                :audit-status="item.auditStatus"
                :frozen-reason="item.frozenReason"
                :finished="isAlbumFinished(item)"
                :show-play-count="true"
                :play-count="item.viewsCount"
                :show-comment-count="true"
                :comment-count="item.commentCount"
                :show-like-count="true"
                :like-count="item.recommendCount"
                :show-subscription-count="true"
                :subscription-count="item.subscriptionCount"
                :update-time="item.updateTime"
                :tag-names="item.tagNames"
                :on-upload="() => openUpload(item)"
                :on-edit="() => goEdit(item)"
                :on-share="() => openShare(item)"
                :on-more="() => openMore(item)"
            />
          </div>
        </div>
      </van-list>

      <!-- 首屏骨架：等接口回来的这段时间先占位，避免一片空白让人以为页面坏了 -->
      <div v-if="firstLoading" class="album-skeleton">
        <div v-for="i in 2" :key="i" class="album-skeleton__row">
          <span class="album-skeleton__cover"/>
          <span class="album-skeleton__lines">
            <i/><i/><i/>
          </span>
        </div>
      </div>

      <!-- 空状态：一本专辑都没有时，别让列表只显示"没有更多了"，
           直接给出建专辑/传作品两个下一步，把新手拉进主流程 -->
      <div v-if="isEmpty" class="album-empty">
        <span class="album-empty__icon"><van-icon name="music-o"/></span>
        <b>还没有专辑</b>
        <p>先创建一本专辑，再把声音、视频统一发布进来，听友才会持续订阅</p>
        <div class="album-empty__actions">
          <button type="button" class="album-empty__btn album-empty__btn--primary" @click="goCreateAlbum">创建专辑</button>
          <button type="button" class="album-empty__btn" @click="openPublish">上传作品</button>
        </div>
      </div>
    </van-pull-refresh>

    <!--分享面板-->
    <van-share-sheet
        v-model:show="showShare"
        title="分享至"
        :options="shareOptions"
        @select="onShareSelect"
    />

    <!--更多操作：默认的 action-sheet 只有居中文字，层级和危险色都表达不出来，这里换成带图标/副标题的自定义面板-->
    <van-popup v-model:show="showMore" position="bottom" round :z-index="3200" :style="{background: 'transparent'}">
      <div class="more-pop">
        <header class="more-pop__head">
          <div class="more-pop__titles">
            <b>专辑操作</b>
            <span>{{ activeAlbum?.name || '当前专辑' }}</span>
          </div>
          <van-icon name="cross" class="more-pop__close" @click="showMore = false"/>
        </header>

        <button type="button" class="more-pop__row" @click="onMoreSelect({key: 'promote'})">
          <span class="more-pop__icon"><van-icon name="fire-o"/></span>
          <span class="more-pop__text">
            <b>{{ activeAlbumPromoting ? '查看推广进度' : '推广这张专辑' }}</b>
            <em>{{ activeAlbumPromoting ? '调整/查看本档投放的曝光消耗' : '付费买曝光，投放期内优先展示' }}</em>
          </span>
          <van-icon name="arrow" class="more-pop__arrow"/>
        </button>

        <button type="button" class="more-pop__row" @click="onMoreSelect({key: 'data'})">
          <span class="more-pop__icon"><van-icon name="bar-chart-o"/></span>
          <span class="more-pop__text">
            <b>查看数据</b>
            <em>播放、互动、订阅与粉丝变化</em>
          </span>
          <van-icon name="arrow" class="more-pop__arrow"/>
        </button>

        <!-- 已完结的专辑不再收新作品，作者要续更得从这里解除，否则卡片上根本没有上传入口 -->
        <button
            v-if="activeAlbumFinished"
            type="button"
            class="more-pop__row"
            @click="onMoreSelect({key: 'reopen'})"
        >
          <span class="more-pop__icon"><van-icon name="replay"/></span>
          <span class="more-pop__text">
            <b>重新开启连载</b>
            <em>解除完结状态后可以继续上传作品</em>
          </span>
          <van-icon name="arrow" class="more-pop__arrow"/>
        </button>

        <button type="button" class="more-pop__row more-pop__row--danger" @click="onMoreSelect({key: 'delete'})">
          <span class="more-pop__icon"><van-icon name="delete-o"/></span>
          <span class="more-pop__text">
            <b>删除专辑</b>
            <em>移入回收站，7 天内可恢复</em>
          </span>
          <van-icon name="arrow" class="more-pop__arrow"/>
        </button>

        <button type="button" class="more-pop__cancel" @click="showMore = false">取消</button>
      </div>
    </van-popup>

    <!--发布类型选择-->
    <van-popup v-model:show="showUploadType" position="bottom" round :z-index="3200" :style="{background: 'transparent'}">
      <div class="publish-pop">
        <header class="publish-pop__head">
          <div class="publish-pop__titles">
            <b>发布作品</b>
            <span>{{ publishTitle }}</span>
          </div>
          <van-icon name="cross" class="publish-pop__close" @click="showUploadType = false"/>
        </header>

        <PublishModes variant="panel" @select="onSelectMode"/>

        <!-- 一键成片：套模板把已有声音/视频重新加工成片 -->
        <button type="button" class="publish-pop__template" @click="goTemplate">
          <span class="publish-pop__template-icon"><van-icon name="play-circle-o"/></span>
          <span class="publish-pop__template-text">
            <b>一键成片</b>
            <i>套模板自动出片，选一段声音或视频就能生成</i>
          </span>
          <span class="publish-pop__template-cta">去创作<van-icon name="arrow"/></span>
        </button>

        <p class="publish-pop__tip">发布前请确认内容版权，通过审核后自动上架</p>
      </div>
    </van-popup>
  </div>
</template>
<script setup lang="ts">
import {computed, nextTick, onMounted, ref, watch} from "vue";
import {showConfirmDialog, showToast} from "vant";
import {useAlbumStore} from "@/stores/album_store.ts";
import {Album} from "@/models/album.ts";
import {useRoute, useRouter} from "vue-router";
import {Pages} from "@/router/pages";
import AlbumItem from "@/views/creation/album/components/AlbumItem.vue";
import PublishModes, {type PublishModeKey} from "@/views/creation/components/PublishModes.vue";
import {useAlbumDeletePreview, useUpdateAlbum} from "@/api/creation/album_api.ts";
import {useListActivePromotions} from "@/api/creation/promotion_api.ts";

const router = useRouter();
const route = useRoute();
const {loadAlbums, deleteAlbum} = useAlbumStore();

const refreshing = ref(false);
const loading = ref(false);
const finished = ref(false);
const searchParam = {
  beginAlbumId: "0",
  pageSize: 6,
};
const albumList = ref<Album[]>([]);

/**
 * 完结口径：`finished` 是"申请完结"的布尔位，`updateFrequencyType` 是作者创建时声明的更新频率，
 * 两者都表示这本专辑不再更新。列表统一按"任一命中即完结"打标，避免同一个语义出现两套判断、漏标其中一类。
 * 注意两点：①后端 Jackson 会把数字序列化成字符串，别直接 if (item.finished)；
 * ②历史数据里 update_frequency_type 有存中文"完结"的，新建走 code "finished"，两种都要认。
 */
const isAlbumFinished = (item: Album) => {
  if (Number((item as any).finished) === 1) return true;
  const freq = String((item as any).updateFrequencyType || '');
  return freq === 'finished' || freq === '完结';
};

/** 审核状态提示：驳回优先提醒，其次提示还有几个在审核中 */
const auditTip = computed(() => {
  const rejected = albumList.value.filter(a => Number(a.auditStatus) === 2).length;
  const pending = albumList.value.filter(a => Number(a.auditStatus) === 0).length;
  if (rejected > 0) {
    return { tone: 'reject', status: 2, text: `${rejected} 个专辑审核未通过，修改后可重新提交` };
  }
  if (pending > 0) {
    return { tone: 'pending', status: 0, text: `${pending} 个专辑审核中，通过后才会出现在搜索和推荐里` };
  }
  return null;
});

/**
 * 定位能力：两个入口共用一套逻辑——
 * ① 从审核消息进来带 ?focusAlbumId=xxx；② 直接点顶部审核提示条。
 * 列表是分页的，目标可能在后面几页，所以统一"按条件找 → 没找到就自动续拉（最多 10 页）→ 高亮并滚到屏幕中间"。
 */
const focusAlbumId = computed(() => String(route.query.focusAlbumId || ""));
/** 当前高亮的专辑 id：定位成功后写入，卡片据此打描边 */
const highlightId = ref("");
const isFocusAlbum = (id: string | number) => !!highlightId.value && String(id) === highlightId.value;
/** 翻到底都没找到：给一句说明，不能让用户以为点了没反应 */
const focusMissing = ref(false);
const focusMissingText = ref("消息对应的专辑已不在当前列表中（可能已被删除），请确认后再处理");
/** 自动续拉的页数上限，防止列表异常时无限请求 */
const locateLoadPages = ref(0);
/** 待匹配条件；null 表示当前没有定位任务（用普通 ref 存函数，不必响应式） */
const locateMatcher = ref<((album: Album) => boolean) | null>(null);

/**
 * 执行/推进一次定位。
 * 传 matcher 表示开始一个新任务；不传则延续当前任务（续拉一页后由 loadAlbumData 回调进来）。
 */
const locateAlbum = async (
    matcher?: ((album: Album) => boolean) | null,
    missingText?: string,
) => {
  if (matcher) {
    locateMatcher.value = matcher;
    locateLoadPages.value = 0;
    focusMissing.value = false;
    highlightId.value = "";
    if (missingText) focusMissingText.value = missingText;
  }
  const match = locateMatcher.value;
  if (!match) return;
  const target = albumList.value.find(match);
  if (!target) {
    // 目标可能在后面几页：自动续拉，最多 10 页
    if (!finished.value && locateLoadPages.value < 10) {
      locateLoadPages.value += 1;
      loading.value = true;
      loadAlbumData("load"); // 加载完会再次回调本方法
      return;
    }
    focusMissing.value = true;
    locateMatcher.value = null;
    return;
  }
  focusMissing.value = false;
  locateMatcher.value = null;
  highlightId.value = String(target.id);
  await nextTick(); // 等高亮 class 落到 DOM 上再滚动
  const el = document.querySelector(".album-list__row.is-focus");
  if (el && typeof (el as HTMLElement).scrollIntoView === "function") {
    (el as HTMLElement).scrollIntoView({block: "center", behavior: "smooth"});
  }
};

/** 点审核提示条：优先定位第一个"未通过"（其次审核中），让作者落到具体那张卡上 */
const locateAuditAlbum = () => {
  const tip = auditTip.value;
  if (!tip) return;
  locateAlbum(
      (album) => Number(album.auditStatus) === tip.status,
      "没能在当前列表里找到待审核的专辑，下拉刷新后再试一次",
  );
};

// 首屏：先把 query 里的匹配条件挂上，等 van-list 首次加载完再定位（此时不能再触发一次加载）
if (focusAlbumId.value) {
  locateMatcher.value = (album) => String(album.id) === focusAlbumId.value;
}

// 已经在页内时再点另一条审核消息，路由复用同一组件、不会重新加载，这里补一次定位
watch(focusAlbumId, (id) => {
  if (!id) {
    // query 被清掉（返回列表根路径）：收掉高亮和提示，别误报"专辑找不到"
    locateMatcher.value = null;
    highlightId.value = "";
    focusMissing.value = false;
    return;
  }
  locateAlbum((album) => String(album.id) === id);
});

// 加载专辑数据
const loadAlbumData = async (type = 'refresh') => {
  if (type === 'refresh') {
    searchParam.beginAlbumId = "0";
    refreshing.value = false;
    finished.value = false;  // 确保刷新时重新开始加载
  }
  const albums = await loadAlbums(searchParam.beginAlbumId, searchParam.pageSize);

  if (!albums || albums.length === 0) {
    finished.value = true;  // 确保没有数据时停止加载
    loading.value = false;
    return;
  }

  if (type === 'refresh') {
    albumList.value = albums;
  } else {
    // 续拉按 id 去重：游标偶发重入时同一本专辑会被拉两次，卡片 key 是 id，重复会渲染成两张一样的卡
    const loadedIds = new Set(albumList.value.map((album) => String(album.id)));
    albumList.value = albumList.value.concat(
        albums.filter((album) => !loadedIds.has(String(album.id))),
    );
  }

  searchParam.beginAlbumId = albums[albums.length - 1].id;
  if (albums.length < searchParam.pageSize) {
    finished.value = true;
  }
  loading.value = false;
  // 首屏加载完再定位：此时 DOM 才渲染出目标专辑
  locateAlbum();
}

// 刷新
const onRefresh = () => {
  // 清空数据
  finished.value = false;
  /**
   * 刷新期间必须把 van-list 的 loading 占住：
   * 上面刚把 finished 置回 false，van-list 一旦看到「未加载完 + 不在加载中」，
   * 会在 list 更新后自己再触发一次 @load，那次走的是 'load' 分支（append），
   * 两个请求都以 beginAlbumId=0 拉第一页，结果同一本专辑在列表里出现两次。
   */
  loading.value = true;
  // 刷新
  refreshing.value = true;
  // 刷新后原来的高亮/定位任务已经过期，清掉避免滚到错的地方
  locateMatcher.value = null;
  highlightId.value = "";
  focusMissing.value = false;
  loadPromotions();
  loadAlbumData();
}

/**
 * 在投推广的专辑 ID 集合。
 *
 * 单独拉一次而不是塞进专辑列表接口：推广状态变化频率远高于专辑本身，
 * 且召回侧精排也用同一份快照，前端复用同一口径就不会出现"卡片显示推广中、首页却没加权"。
 * 失败静默：拿不到就只是不显示角标，不能让作者管理页因此报错。
 */
const promotingAlbumIds = ref<Set<string>>(new Set());

const loadPromotions = async () => {
  try {
    const res = await useListActivePromotions();
    const list = res.code === 200 && Array.isArray(res.data) ? res.data : [];
    promotingAlbumIds.value = new Set(list.map(item => String(item.albumId)));
  } catch {
    promotingAlbumIds.value = new Set();
  }
}

onMounted(loadPromotions);

// 当前操作的专辑
const activeAlbum = ref<Album | null>(null);
const showShare = ref(false);
const showMore = ref(false);

const shareOptions = [
  // 两个端内渠道还没接 SDK，用一行短副标题提前说明，避免点了才发现用不了（副标题过长会挤到相邻项）
  {name: '微信', icon: 'wechat', description: '暂未接入'},
  {name: '朋友圈', icon: 'wechat-moments', description: '暂未接入'},
  {name: '复制链接', icon: 'link'},
];

// 菜单项文案直接写在模板里（需要图标和两行排版），这里只保留 select 处理逻辑

// 发布面板：音频/视频二选一，发布到当前操作的专辑（顶部入口则用上次使用的专辑）
const showUploadType = ref(false);

/**
 * 顶部"发布作品"没有明确专辑上下文，文案却承诺"发布到上次使用的专辑"，
 * 所以这里用 localStorage 记住最近一次从卡片上传的专辑，让这句承诺成立；
 * 只存 id/name 这类非敏感标识，读回时再和当前列表对齐，避免把作品发到已删除的专辑。
 */
const LAST_PUBLISH_ALBUM_KEY = 'album:lastPublishAlbum';

const rememberedAlbum = (): Album | null => {
  try {
    const saved = JSON.parse(localStorage.getItem(LAST_PUBLISH_ALBUM_KEY) || 'null') as { id?: string } | null;
    if (!saved?.id) return null;
    const found = albumList.value.find((item) => String(item.id) === String(saved.id)) || null;
    if (!found) return null;
    // 上一次发过的专辑可能已经变成待审核/已完结，这两种情况卡片上都不给上传，
    // 顶部入口也不能偷偷沿用，否则等于绕过了卡片上的限制
    const uploadable = Number(found.auditStatus ?? 1) === 1 && !isAlbumFinished(found);
    return uploadable ? found : null;
  } catch (e) {
    return null;
  }
};

const rememberAlbum = (album: Album) => {
  try {
    localStorage.setItem(LAST_PUBLISH_ALBUM_KEY, JSON.stringify({id: album.id, name: album.name}));
  } catch (e) {
    // 隐私模式/配额满时存不进去也不影响发布，静默降级
  }
};

const publishTitle = computed(() => activeAlbum.value
    ? `发布到「${activeAlbum.value.name}」`
    : '上传时再选择要发布的专辑');

/** 空状态：首屏加载完且确实一条都没有，才展示引导，避免加载中闪一下 */
const isEmpty = computed(() => !loading.value && !refreshing.value && finished.value && albumList.value.length === 0);

/** 首屏骨架：正在拉第一页且手上一条数据都没有时才占位 */
const firstLoading = computed(() => loading.value && albumList.value.length === 0);

const openPublish = () => {
  activeAlbum.value = rememberedAlbum();
  showUploadType.value = true;
};

/** 卡片上的"上传作品"：直接带上这张专辑，省掉发布面板里再选一次 */
const openUpload = (album: Album) => {
  activeAlbum.value = album;
  rememberAlbum(album);
  showUploadType.value = true;
};

const goCreateAlbum = () => {
  router.push({name: Pages.albumCreate});
};

const goUpload = (type: 'audio' | 'video', album?: Album | null) => {
  const query: Record<string, string> = {type};
  if (album?.id) {
    query.albumId = String(album.id);
  }
  router.push({name: Pages.quickUpload, query});
};

// 一键成片：跳到创作中心的模板广场，套模板生成后可再发布到专辑
const goTemplate = () => {
  showUploadType.value = false;
  router.push('/creative/center/myTemplate');
};

const onSelectMode = (mode: PublishModeKey) => {
  showUploadType.value = false;
  if (mode === 'audio' || mode === 'video') {
    goUpload(mode, activeAlbum.value);
    return;
  }
  const query: Record<string, string> = {mode};
  if (activeAlbum.value?.id) {
    query.albumId = String(activeAlbum.value.id);
  }
  router.push({name: Pages.voiceCreate, query});
};

// 专辑详情链接（与卡片点击跳转保持一致）
const albumDetailUrl = (album: Album) => {
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}#/creative/albumCreativeDetail?albumId=${album.id}&albumCreatorMemberId=${album.creatorMemberId}`;
};

const copyText = async (text: string) => {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (e) {
    // 忽略，走兜底方案
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.setAttribute('readonly', '');
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch (e) {
    return false;
  }
};

// 编辑：进入创建页的编辑模式（携带 albumId 与创建者ID）
const goEdit = (album: Album) => {
  router.push({
    name: Pages.albumCreate,
    query: {albumId: album.id, albumCreatorMemberId: album.creatorMemberId},
  });
};

const openShare = (album: Album) => {
  activeAlbum.value = album;
  showShare.value = true;
};

const onShareSelect = async (option: { name: string }) => {
  showShare.value = false;
  const album = activeAlbum.value;
  if (!album) return;
  const isCopy = option.name === '复制链接';
  const ok = await copyText(albumDetailUrl(album));
  if (isCopy) {
    showToast(ok ? '链接已复制' : '复制失败，请稍后重试');
    return;
  }
  // 微信/朋友圈的端内 SDK 还没接：别让用户点了只看到"暂不支持"就断在这，
  // 直接把链接复制好并把下一步说清楚，一样能完成分享
  showToast(ok ? '链接已复制，去微信粘贴给好友' : '分享暂未接入，请稍后重试');
};

const openMore = (album: Album) => {
  activeAlbum.value = album;
  showMore.value = true;
};

/** 菜单里"重新开启连载"只对已完结的专辑出现，判定口径与卡片上的已完结角标保持一致 */
const activeAlbumFinished = computed(() => (activeAlbum.value ? isAlbumFinished(activeAlbum.value) : false));

/** 当前专辑是否在投推广：决定菜单文案是「推广这张专辑」还是「查看推广进度」 */
const activeAlbumPromoting = computed(() => (
    activeAlbum.value ? promotingAlbumIds.value.has(String(activeAlbum.value.id)) : false
));

/**
 * "···"只承载低频动作：查看数据、删除。
 * 编辑/分享/上传都在卡片上直接可见，不再进菜单，避免同一动作两套入口。
 */
const onMoreSelect = async (action: { key: string }) => {
  const album = activeAlbum.value;
  if (!album) return;
  if (action.key === 'data') {
    showMore.value = false;
    router.push({
      path: '/creative/albumStatistic',
      query: {albumId: album.id, albumCreatorMemberId: album.creatorMemberId},
    });
    return;
  }
  // 推广入口带上 albumId：推广页据此预选这本专辑，作者不用在长列表里再找一次
  if (action.key === 'promote') {
    showMore.value = false;
    // Pages.promotion 是路由名（'promotion'），按 name 跳转；写成 path 会被当成相对路径，
    // 在 /creative/center/... 下解析成 /creative/center/promotion，命中不到路由，页面空白
    router.push({name: Pages.promotion, query: {albumId: album.id}});
    return;
  }
  if (action.key === 'reopen') {
    showMore.value = false;
    await new Promise((resolve) => setTimeout(resolve, 300));
    try {
      await showConfirmDialog({
        title: '重新开启连载',
        message: `「${album.name}」将恢复为连载状态，之后可以继续上传新作品；已发布的作品和订阅关系不受影响。`,
        confirmButtonText: '重新开启',
      });
    } catch (e) {
      return; // 用户取消
    }
    try {
      /*
       * /album/update 是选择性更新，只带需要翻的两个状态位即可，不会动其它字段。
       * finished 和 updateFrequencyType 必须一起改：后端把完结拆成了布尔位 + 更新频率两处，
       * 历史数据里频率还存过中文「完结」，只改 finished 会让列表判定（两者取或）继续认为已完结。
       */
      await useUpdateAlbum({
        id: album.id,
        finished: false,
        updateFrequencyType: 'serial',
      } as Album);
      // 本地同步改一份，卡片立刻恢复「上传」入口，不用整页重拉
      album.finished = false;
      album.updateFrequencyType = 'serial';
      showToast('已重新开启连载，可以继续上传作品了');
    } catch (e: any) {
      showToast(e?.message || '开启失败，请稍后重试');
    }
    return;
  }
  if (action.key === 'delete') {
    // 先收起动作面板再弹确认框：两者同为浮层，面板还开着时确认框会被压在面板下面
    showMore.value = false;
    await new Promise((resolve) => setTimeout(resolve, 300));
    // 先问后端这张专辑下还有几个作品：作品会跟着专辑一起进回收站，
    // 不提前说清，用户会以为只删了专辑、作品还能播
    let worksCount = 0;
    try {
      const {data} = await useAlbumDeletePreview(album.id);
      worksCount = Number(data?.worksCount ?? 0);
    } catch (e) {
      // 预览失败不阻断删除，按"无作品"口径提示即可
    }
    const message = worksCount > 0
        ? `「${album.name}」下还有 ${worksCount} 个作品，将一并移入回收站。7 天内可恢复，到期后自动彻底删除。`
        : `「${album.name}」将移入回收站，7 天内可恢复，到期后自动彻底删除。`;
    try {
      await showConfirmDialog({
        title: '移入回收站',
        message,
        confirmButtonText: '移入回收站',
        confirmButtonColor: '#ee5b3f',
      });
    } catch (e) {
      return; // 用户取消
    }
    try {
      await deleteAlbum(album.id);
      showToast(worksCount > 0 ? `已移入回收站，含 ${worksCount} 个作品` : '已移入回收站');
      albumList.value = albumList.value.filter((item) => item.id !== album.id);
      // 删到一本不剩时，van-list 不会再触发 load，finished 需手动置位，空状态才出得来
      if (albumList.value.length === 0) {
        finished.value = true;
      }
    } catch (e) {
      showToast('删除失败，请稍后重试');
    }
  }
};

</script>

<style lang="scss" scoped>
.album-publish {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  width: 100%;
  box-sizing: border-box;
  margin: 0.25rem 0 0.35rem;
  padding: 0.65rem 0.7rem;
  border: 1px solid $brand-100;
  border-radius: 0.9rem;
  background: $brand-gradient-soft;
  text-align: left;
  cursor: pointer;
  transition: transform 0.15s ease, box-shadow 0.15s ease;

  &:active {
    transform: translateY(1px);
    box-shadow: 0 1px 6px rgba(238, 91, 63, 0.14);
  }

  &__badge {
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 1.9rem;
    height: 1.9rem;
    border-radius: 0.62rem;
    font-size: 0.95rem;
    color: #fff;
    background: $brand-gradient;
  }

  &__text {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 0.1rem;

    b {
      font-size: 0.85rem;
      font-weight: 600;
      color: $ink-900;
      line-height: 1.2;
    }

    i {
      font-style: normal;
      font-size: 0.66rem;
      color: $ink-500;
      line-height: 1.2;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  }

  &__cta {
    flex: none;
    display: inline-flex;
    align-items: center;
    gap: 0.1rem;
    padding: 0.3rem 0.62rem;
    border-radius: 999px;
    font-size: 0.7rem;
    font-weight: 600;
    color: #fff;
    background: $brand-gradient;
    box-shadow: 0 2px 6px rgba(238, 91, 63, 0.24);
  }
}

/* 目标专辑找不到时的说明条：语气中性，不当作错误弹窗 */
.album-focus-missing {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  margin: 0.5rem 0 0;
  padding: 0.5rem 0.6rem;
  border-radius: 0.6rem;
  background: #eef4ff;
  color: #3b6fd4;
  font-size: 0.75rem;
  line-height: 1.5;

  &__close {
    margin-left: auto;
    opacity: 0.6;
  }
}

.album-audit-tip {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  width: 100%;
  box-sizing: border-box;
  margin: 0.5rem 0 0;
  padding: 0.5rem 0.6rem;
  border: 0;
  border-radius: 0.6rem;
  font-family: inherit;
  font-size: 0.75rem;
  line-height: 1.5;
  text-align: left;
  cursor: pointer;
  transition: opacity 0.15s ease;

  &:active {
    opacity: 0.8;
  }

  :deep(svg) {
    flex-shrink: 0;
  }

  /* 文案最多两行，超长不把"去处理"挤出去 */
  &__text {
    flex: 1;
    min-width: 0;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
  }

  &__cta {
    flex: none;
    display: inline-flex;
    align-items: center;
    gap: 0.05rem;
    font-size: 0.7rem;
    opacity: 0.85;
  }

  &--pending {
    background: #fff8ec;
    color: #b7791f;
  }

  &--reject {
    background: #fdeceb;
    color: #c0392b;
  }
}

/* 首屏骨架：结构和真实卡片对齐（封面 + 三行文字），加载完替换时不会跳动 */
.album-skeleton {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 0.5rem 0 1rem;

  &__row {
    display: flex;
    gap: 0.75rem;
    padding: 0.75rem;
    border-radius: 0.75rem;
    background: var(--module-bg, #fff);
    border: 1px solid rgba(0, 0, 0, 0.04);
  }

  &__cover {
    flex: none;
    width: 6.5rem;
    height: 4.875rem;
    border-radius: 0.5rem;
  }

  &__lines {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    padding-top: 0.15rem;

    i {
      height: 0.6rem;
      border-radius: 0.3rem;

      &:nth-child(1) {
        width: 55%;
      }

      &:nth-child(2) {
        width: 35%;
      }

      &:nth-child(3) {
        width: 80%;
        margin-top: auto;
        height: 1.5rem;
      }
    }
  }

  &__cover,
  &__lines i {
    background: linear-gradient(90deg, rgba(0, 0, 0, 0.05) 25%, rgba(0, 0, 0, 0.09) 37%, rgba(0, 0, 0, 0.05) 63%);
    background-size: 400% 100%;
    animation: album-skeleton-shimmer 1.4s ease infinite;
  }
}

@keyframes album-skeleton-shimmer {
  0% {
    background-position: 100% 50%;
  }
  100% {
    background-position: 0 50%;
  }
}

/* 空状态：比"没有更多了"多给一步动作，把新手直接导进建专辑/发布流程 */
.album-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.35rem;
  margin: 1.2rem 0 0;
  padding: 1.6rem 1rem 1.4rem;
  border-radius: 0.9rem;
  background: var(--module-bg, #fff);
  border: 1px dashed rgba(238, 91, 63, 0.28);
  text-align: center;

  &__icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 2.4rem;
    height: 2.4rem;
    margin-bottom: 0.15rem;
    border-radius: 50%;
    background: $brand-gradient-soft;
    color: var(--dress-brand-500, #ee5b3f);
    font-size: 1.2rem;
  }

  b {
    font-size: 0.9rem;
    font-weight: 600;
    color: $ink-900;
  }

  p {
    margin: 0;
    max-width: 16rem;
    font-size: 0.72rem;
    line-height: 1.6;
    color: $ink-500;
  }

  &__actions {
    display: flex;
    gap: 0.5rem;
    margin-top: 0.6rem;
  }

  &__btn {
    min-width: 5.4rem;
    height: 1.9rem;
    padding: 0 0.8rem;
    border: 1px solid var(--border, #e5e5e5);
    border-radius: 999px;
    background: transparent;
    color: var(--text-secondary, #666);
    font-size: 0.75rem;
    line-height: 1;

    &:active {
      opacity: 0.75;
    }

    &--primary {
      border-color: transparent;
      background: $brand-gradient;
      color: #fff;
      font-weight: 600;
      box-shadow: 0 2px 8px rgba(238, 91, 63, 0.24);
    }
  }
}

.album-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 0.5rem 0 1rem;

  /* 消息定位到的那张专辑：淡橙描边 + 轻微底色，比纯滚动更能说明"就是这张" */
  &__row {
    border-radius: 0.8rem;
    transition: box-shadow 0.25s ease;

    &.is-focus {
      box-shadow: 0 0 0 2px rgba(238, 91, 63, 0.55);
      background: #fff7f4;
    }
  }
}

.publish-pop {
  box-sizing: border-box;
  padding: 0.9rem 0.9rem 1.4rem;
  background: #f6f8fb;
  border-radius: 1rem 1rem 0 0;

  &__head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    padding: 0 0.1rem 0.7rem;
  }

  &__titles {
    display: flex;
    flex-direction: column;
    gap: 0.15rem;

    b {
      font-size: 0.98rem;
      font-weight: 700;
      color: #1f2b3d;
      line-height: 1.25;
    }

    span {
      font-size: 0.7rem;
      color: #7b8798;
      line-height: 1.3;
    }
  }

  &__close {
    padding: 0.15rem;
    font-size: 1rem;
    color: #98a2b3;
  }

  &__tip {
    margin: 0.7rem 0 0;
    text-align: center;
    font-size: 0.66rem;
    color: #939dac;
  }

  /* 一键成片入口：主推，用渐变实底和上面的白底模式卡区分 */
  &__template {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    width: 100%;
    margin-top: 0.55rem;
    padding: 0.55rem 0.6rem;
    border: 0;
    border-radius: 0.8rem;
    background: $brand-gradient;
    text-align: left;
    font-family: inherit;
    cursor: pointer;
    box-shadow: 0 0.2rem 0.55rem rgba(238, 91, 63, 0.26);

    &:active {
      opacity: 0.9;
    }
  }

  &__template-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 1.7rem;
    height: 1.7rem;
    flex: none;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.22);
    color: #fff;
    font-size: 0.95rem;
  }

  &__template-text {
    display: flex;
    flex-direction: column;
    gap: 0.1rem;
    flex: 1;
    min-width: 0;

    b {
      font-size: 0.8rem;
      font-weight: 700;
      color: #fff;
    }

    i {
      font-style: normal;
      font-size: 0.62rem;
      color: rgba(255, 255, 255, 0.86);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  }

  &__template-cta {
    display: inline-flex;
    align-items: center;
    gap: 0.08rem;
    flex: none;
    padding: 0.14rem 0.45rem;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.2);
    color: #fff;
    font-size: 0.62rem;
  }
}

/* 专辑操作面板：白底卡片 + 图标块，主操作和危险操作一眼分得开 */
.more-pop {
  box-sizing: border-box;
  padding: 0.9rem 0.9rem 1.2rem;
  background: #f6f8fb;
  border-radius: 1rem 1rem 0 0;

  &__head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    padding: 0 0.1rem 0.6rem;
  }

  &__titles {
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
    min-width: 0;

    b {
      font-size: 0.95rem;
      font-weight: 700;
      color: #1f2b3d;
      line-height: 1.25;
    }

    span {
      font-size: 0.7rem;
      color: #7b8798;
      line-height: 1.3;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  }

  &__close {
    padding: 0.15rem;
    font-size: 1rem;
    color: #98a2b3;
  }

  &__row {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    width: 100%;
    margin-bottom: 0.5rem;
    padding: 0.62rem 0.65rem;
    border: 0;
    border-radius: 0.8rem;
    background: #fff;
    text-align: left;
    font-family: inherit;
    box-shadow: 0 1px 6px rgba(31, 43, 61, 0.05);
    transition: transform 0.16s ease, box-shadow 0.16s ease;

    &:active {
      transform: scale(0.985);
      box-shadow: 0 1px 3px rgba(31, 43, 61, 0.08);
    }
  }

  &__icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 1.9rem;
    height: 1.9rem;
    flex: none;
    border-radius: 0.6rem;
    background: rgba(238, 91, 63, 0.1);
    color: var(--dress-brand-500, #ee5b3f);
    font-size: 0.92rem;
  }

  &__text {
    display: flex;
    flex-direction: column;
    gap: 0.12rem;
    flex: 1;
    min-width: 0;

    b {
      font-size: 0.8rem;
      font-weight: 600;
      color: #1f2b3d;
      line-height: 1.25;
    }

    em {
      font-style: normal;
      font-size: 0.64rem;
      color: #8b96a6;
      line-height: 1.3;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  }

  &__arrow {
    flex: none;
    font-size: 0.72rem;
    color: #c3cad6;
  }

  /* 危险操作：只把文字和图标染红，底色仍用浅红，避免整块红得像警告条 */
  &__row--danger {
    .more-pop__icon {
      background: rgba(238, 91, 63, 0.12);
      color: #e34a2c;
    }

    .more-pop__text b {
      color: #e34a2c;
    }
  }

  &__cancel {
    width: 100%;
    margin-top: 0.15rem;
    padding: 0.6rem 0;
    border: 0;
    border-radius: 0.8rem;
    background: #fff;
    color: #66707f;
    font-family: inherit;
    font-size: 0.78rem;
    box-shadow: 0 1px 6px rgba(31, 43, 61, 0.05);

    &:active {
      background: #f2f4f8;
    }
  }
}

:global(#root-body.dark) .more-pop {
  background: #1b1f26;

  .more-pop__titles b {
    color: #f2f4f8;
  }

  .more-pop__row,
  .more-pop__cancel {
    background: #242a33;
    box-shadow: none;
    color: #d5dae2;
  }

  .more-pop__text b {
    color: #f2f4f8;
  }
}
</style>
