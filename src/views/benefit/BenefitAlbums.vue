<template>
  <div class="benefit-albums">
    <HeaderTop go-back="true" head-title="会员免费听" go-back-fallback="/benefit"/>

    <!-- 统计条：先把"到底多少部"说清楚，数字来自后台实时聚合，不是套餐里的手填文案 -->
    <section class="summary">
      <p class="summary__total">
        <b>{{ stats.memberTotal }}</b>
        <span>部专辑，会员全部免费听</span>
      </p>
      <p class="summary__sub">
        会员专享 {{ stats.vipTotal }} · 付费专辑 {{ stats.paidTotal }} · 原创独家 {{ stats.exclusiveTotal }}
      </p>
    </section>

    <div class="scope-tabs">
      <button
          v-for="tab in tabs"
          :key="tab.value"
          type="button"
          class="scope-tabs__item"
          :class="{ 'is-active': scope === tab.value }"
          @click="switchScope(tab.value)"
      >
        {{ tab.label }}
        <span class="scope-tabs__count">{{ countOf(tab.value) }}</span>
      </button>
    </div>

    <!-- 触底自动翻页：van-list 自己监听最近的可滚动祖先，
         不需要再让用户点"加载更多"，列表也不会因为按钮把最后一行顶出屏幕 -->
    <van-list
        v-if="ready"
        v-model:loading="loading"
        v-model:error="loadError"
        :finished="finished"
        :finished-text="list.length ? '没有更多了' : ''"
        error-text="加载失败，点击重试"
        class="album-list-wrap"
        @load="onLoad"
    >
      <ul v-if="list.length" class="album-list">
        <li
            v-for="item in list"
            :key="item.albumId"
            class="album-item"
            @click="goAlbum(item.albumId)"
        >
          <img
              class="album-item__cover"
              :src="item.coverUrl || defaultCover"
              :alt="item.name"
              loading="lazy"
              @error="onCoverError"
          />
          <div class="album-item__main">
            <p class="album-item__name">{{ item.name }}</p>
            <p class="album-item__meta">
              {{ item.creatorNickname || '创作者' }}
              <template v-if="item.categoryName"> · {{ item.categoryName }}</template>
              <template v-if="item.worksCount"> · {{ item.worksCount }} 集</template>
            </p>
            <p class="album-item__tags">
              <span class="tag" :class="item.feeType === 'VIP' ? 'is-vip' : 'is-paid'">
                {{ item.feeType === 'VIP' ? '会员专享' : '付费专辑' }}
              </span>
              <span v-if="scopeLabelOf(item.memberScopes)" class="tag is-scope">
                {{ scopeLabelOf(item.memberScopes) }}专享
              </span>
              <span v-if="item.original" class="tag is-original">原创</span>
              <span class="tag is-free">会员免费</span>
            </p>
          </div>
          <van-icon name="arrow" size="12" class="album-item__arrow"/>
        </li>
      </ul>

      <!-- 首屏加载用骨架列表，别用一句话"加载中"，列表页的加载体验要接得住 -->
      <ul v-else-if="loading" class="album-list album-list--skeleton">
        <li v-for="i in 5" :key="i" class="skeleton-row">
          <span class="skeleton-row__cover"/>
          <span class="skeleton-row__main">
            <i/><i/><i/>
          </span>
        </li>
      </ul>

      <p v-else-if="!finished" class="tip">暂无符合条件的专辑</p>
    </van-list>

    <p class="foot-note">仅统计已上架、已过审的专辑；会员到期后这些专辑将回到需购买状态。</p>
  </div>
</template>

<script setup lang="ts">
import {onMounted, reactive, ref} from "vue";
import {useRoute, useRouter} from "vue-router";
import {showToast} from "vant";
import HeaderTop from "@/components/layout/header/HeaderTop.vue";
import {
  useListBenefitAlbums,
  type BenefitAlbumItem,
  type BenefitAlbumScope,
} from "@/api/creation/benefit_album_api.ts";
import {useMemberVipList} from "@/api/member/member_api.ts";

const route = useRoute();
const router = useRouter();

const PAGE_SIZE = 20;
/** 封面缺失时的兜底，避免列表出现破图 */
const defaultCover = "data:image/svg+xml;charset=utf8," + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><rect width="96" height="96" fill="#f2f3f5"/></svg>',
);

const tabs: Array<{ label: string; value: BenefitAlbumScope }> = [
  {label: "全部", value: "all"},
  {label: "会员专享", value: "vip"},
  {label: "付费专辑", value: "paid"},
  {label: "原创独家", value: "exclusive"},
];

const scope = ref<BenefitAlbumScope>(normalizeScope(route.query.scope));
/** 我持有的会员分类，从权益页带过来；直接进来时再拉一次订阅补上 */
const categoryCodes = ref<string>(String(route.query.categoryCodes || ''));
const list = ref<BenefitAlbumItem[]>([]);
const loading = ref(false);
const pageNum = ref(1);
const total = ref(0);
/** 列表放行开关：等会员分类就绪再渲染 van-list，否则首屏会用游客口径算少几部 */
const ready = ref(false);
/** van-list 的"已到底"状态，避免触底后反复请求 */
const finished = ref(false);
/** 单页失败时置 true，列表底部显示"点击重试"，不用 toast 打断滚动 */
const loadError = ref(false);
const stats = reactive({memberTotal: 0, vipTotal: 0, paidTotal: 0, exclusiveTotal: 0});

function normalizeScope(value: unknown): BenefitAlbumScope {
  const v = String(value ?? "all");
  return ["all", "vip", "paid", "exclusive"].includes(v) ? (v as BenefitAlbumScope) : "all";
}

/** tab 上的数字跟着页头统计走，切 tab 不会让数字跳动，用户不会怀疑"到底有几部" */
const countOf = (value: BenefitAlbumScope) => {
  if (value === "all") return stats.memberTotal;
  if (value === "vip") return stats.vipTotal;
  if (value === "paid") return stats.paidTotal;
  return stats.exclusiveTotal;
};

/**
 * 拉一页数据。
 *
 * @param page   页码，从 1 开始
 * @param append true 表示追加到现有列表（触底翻页），false 表示整页替换（首屏 / 切 tab）
 * @returns 本页条数，调用方据此判断是否已到底
 */
const fetchPage = async (page: number, append: boolean) => {
  const {data} = await useListBenefitAlbums({
    scope: scope.value,
    pageNum: page,
    pageSize: PAGE_SIZE,
    categoryCodes: categoryCodes.value || undefined,
  });
  const pageList = Array.isArray(data?.list) ? data!.list : [];
  list.value = append ? [...list.value, ...pageList] : pageList;
  total.value = Number(data?.total ?? 0);
  stats.memberTotal = Number(data?.memberTotal ?? 0);
  stats.vipTotal = Number(data?.vipTotal ?? 0);
  stats.paidTotal = Number(data?.paidTotal ?? 0);
  stats.exclusiveTotal = Number(data?.exclusiveTotal ?? 0);
  return pageList.length;
};

/**
 * van-list 触底回调：它自己会把 loading 置 true，这里只管取数并在结束时落状态。
 * 到底判定用「已加载条数 >= 总数」和「本页不满一页」双保险：
 * 后端 total 一旦因为审核状态变化而偏小偏大，晚一帧也不会空转发请求。
 */
const onLoad = async () => {
  loading.value = true;
  loadError.value = false;
  try {
    const size = await fetchPage(pageNum.value, pageNum.value > 1);
    pageNum.value += 1;
    if (size < PAGE_SIZE || list.value.length >= total.value) {
      finished.value = true;
    }
  } catch (e: any) {
    loadError.value = true;
    showToast(e?.message || "加载失败，请稍后重试");
  } finally {
    loading.value = false;
  }
};

const switchScope = (value: BenefitAlbumScope) => {
  if (scope.value === value) return;
  scope.value = value;
  // 切 tab 等于换了一个榜单：页码、到底标记、错误态全部重置，由 van-list 重新触底加载
  pageNum.value = 1;
  list.value = [];
  total.value = 0;
  finished.value = false;
  loadError.value = false;
  // 同步到地址栏：明细页被分享或刷新后仍停在同一个 tab
  router.replace({query: {...route.query, scope: value}});
};

const goAlbum = (albumId: string) => {
  router.push({path: "/album/albumDetail", query: {albumId}});
};

/** 把 "SVIP,KIDS" 这类分类转成标签文案；空值返回空串（不显示档位标签） */
const scopeLabelOf = (scopes?: string) => {
  if (!scopes) return "";
  const labels: Record<string, string> = {
    VIP: "会员",
    SVIP: "SVIP",
    KIDS: "儿童会员",
    FAMILY: "家庭会员",
    COURSE: "课程会员",
  };
  return scopes
      .split(",")
      .map((code) => labels[code.trim().toUpperCase()] || code.trim())
      .filter((label) => !!label)
      .join("/");
};

/** 封面 404 时换成占位图，避免列表出现一排破图（CDN 换域名时长尾专辑最容易掉图） */
const onCoverError = (e: Event) => {
  const img = e.target as HTMLImageElement | null;
  if (img && img.src !== defaultCover) img.src = defaultCover;
};

onMounted(async () => {
  // 直接打开明细页（没带 categoryCodes）时补一次订阅：否则 SVIP 用户会看到"少了几部"的游客口径
  if (!categoryCodes.value) {
    try {
      const {data} = await useMemberVipList();
      const codes = (Array.isArray(data) ? data : [])
          .map((s: any) => String(s?.categoryCode || '').toUpperCase())
          .filter((code: string) => !!code);
      categoryCodes.value = Array.from(new Set(codes)).join(',');
    } catch (e) {
      // 未登录/接口异常就按游客口径展示，不阻塞列表
    }
  }
  // 放行 van-list：它在挂载后立即自检一次，所以首屏加载交给 @load 统一走，避免和手动首查重复请求
  ready.value = true;
});
</script>

<style lang="scss" scoped>
.benefit-albums {
  min-height: 100vh;
  padding-bottom: 1.2rem;
  background: $page-bg;
}

.summary {
  margin: 0.5rem 0.6rem 0;
  padding: 0.7rem 0.75rem;
  border-radius: 0.8rem;
  background: $surface;
  box-shadow: 0 0.1rem 0.3rem rgba(31, 35, 41, 0.04);

  &__total {
    display: flex;
    align-items: baseline;
    gap: 0.25rem;
    margin: 0;
    color: $ink-900;

    b {
      font-size: 1.15rem;
      font-weight: 700;
      color: $brand-500;
    }

    span {
      font-size: 0.66rem;
      font-weight: 600;
    }
  }

  &__sub {
    margin: 0.25rem 0 0;
    font-size: 0.56rem;
    line-height: 1.5;
    color: $ink-500;
  }
}

.scope-tabs {
  display: flex;
  gap: 0.3rem;
  margin: 0.45rem 0.6rem 0;
  overflow-x: auto;

  &::-webkit-scrollbar {
    display: none;
  }

  &__item {
    flex: 0 0 auto;
    display: inline-flex;
    align-items: center;
    gap: 0.16rem;
    padding: 0.26rem 0.5rem;
    border: 1px solid $line;
    border-radius: 0.5rem;
    background: $surface;
    color: $ink-600;
    font-size: 0.58rem;

    &.is-active {
      border-color: rgba(238, 91, 63, 0.4);
      background: rgba(238, 91, 63, 0.08);
      color: $brand-600;
      font-weight: 600;
    }
  }

  &__count {
    font-size: 0.54rem;
    opacity: 0.75;
  }
}

.album-list {
  margin: 0.45rem 0.6rem 0;
  padding: 0;
  list-style: none;
  border-radius: 0.8rem;
  background: $surface;
  overflow: hidden;
}

.album-item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 0.6rem;

  & + & {
    border-top: 1px solid $line;
  }

  &__cover {
    flex: 0 0 auto;
    width: 2.4rem;
    height: 2.4rem;
    border-radius: 0.4rem;
    object-fit: cover;
    background: $surface-sunken;
  }

  &__main {
    flex: 1 1 auto;
    min-width: 0;
  }

  &__name {
    margin: 0;
    font-size: 0.68rem;
    font-weight: 600;
    color: $ink-900;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__meta {
    margin: 0.14rem 0 0;
    font-size: 0.54rem;
    color: $ink-500;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__tags {
    display: flex;
    gap: 0.2rem;
    margin: 0.24rem 0 0;
  }

  &__arrow {
    flex: 0 0 auto;
    color: $ink-300;
  }
}

.tag {
  padding: 0.02rem 0.22rem;
  border-radius: 0.16rem;
  font-size: 0.48rem;
  line-height: 1.5;

  &.is-vip {
    background: rgba(238, 91, 63, 0.1);
    color: $brand-600;
  }

  &.is-paid {
    background: rgba(12, 115, 194, 0.1);
    color: $text-link;
  }

  &.is-original {
    background: rgba(217, 138, 0, 0.12);
    color: #b06f00;
  }

  /* 档位标签单独一个色，和"会员专享/付费专辑"区分开：用户扫一眼就知道自己还差哪一档 */
  &.is-scope {
    background: rgba(124, 77, 255, 0.12);
    color: #6b3fd4;
    font-weight: 600;
  }

  &.is-free {
    background: $surface-sunken;
    color: $ink-500;
  }
}

.album-list-wrap {
  /* van-list 需要能拿到列表的滚动上下文，这里不设固定高度，跟随页面滚动 */
  min-height: 1px;
}

.tip {
  margin: 0.8rem 0 0;
  text-align: center;
  font-size: 0.58rem;
  color: $ink-400;
}

/* 首屏骨架：和真实行同样的高度节奏，加载完不会有一次跳动 */
.album-list--skeleton .skeleton-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 0.6rem;

  & + .skeleton-row {
    border-top: 1px solid $line;
  }

  &__cover {
    flex: 0 0 auto;
    width: 2.4rem;
    height: 2.4rem;
    border-radius: 0.4rem;
    background: $surface-sunken;
    animation: skeleton-pulse 1.2s ease-in-out infinite;
  }

  &__main {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 0.24rem;

    i {
      display: block;
      height: 0.32rem;
      border-radius: 0.16rem;
      background: $surface-sunken;
      animation: skeleton-pulse 1.2s ease-in-out infinite;

      &:nth-child(1) {
        width: 55%;
      }

      &:nth-child(2) {
        width: 38%;
      }

      &:nth-child(3) {
        width: 28%;
      }
    }
  }
}

@keyframes skeleton-pulse {
  0%, 100% {
    opacity: 0.55;
  }
  50% {
    opacity: 1;
  }
}

.foot-note {
  margin: 0.5rem 0.6rem 0;
  font-size: 0.52rem;
  line-height: 1.6;
  color: $ink-400;
}
</style>
