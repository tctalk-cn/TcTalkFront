<template>
  <header id="head_top" ref="headerRef" :class="headerClass" :style="headerStyle">
    <!-- 左侧：返回 + logo -->
    <section class="head-left">
      <section class="head_goback" v-if="goBack">
        <van-icon name="arrow-left" @click="backHome"/>
      </section>
      <slot name="logo"></slot>
    </section>

    <!-- 中间：标题 -->
    <section class="head-center">
      <span class="title_text" v-if="headTitle">{{ headTitle }}</span>
    </section>

    <!-- 右侧：搜索 / 动作 / 登录 -->
    <section class="head-right">
      <div class="header-search-wrapper" v-if="$slots.search">
        <slot name="search"></slot>
      </div>
      <div class="actions-wrapper" v-if="$slots.actions">
        <slot name="actions"></slot>
      </div>
      <router-link :to="memberInfo?.id ? '/profile':'/login'" v-if="signinUp" class="head_login">
        <svg class="user_avatar" v-if="memberInfo">
          <use xmlns:xlink="http://www.w3.org/1999/xlink" xlink:href="#user"></use>
        </svg>
        <span class="login_span" v-else>登录|注册</span>
      </router-link>
    </section>
  </header>
</template>

<script setup lang="ts">
import {useProfileStore} from "@/stores/member_store.ts";
import {useRouter} from "vue-router";
import {storeToRefs} from "pinia";
import {computed, onBeforeUnmount, onMounted, ref} from "vue";

const props = defineProps<{
  signinUp?: string;
  headTitle?: string;
  goBack?: string;
  /**
   * 固定落地页：不管有没有上一页，返回都去这里（目标恰好是上一页时改走 back 免得压栈）。
   * 只给"流程终点页"用 —— 比如支付结果页，后面那一步是收银台/确认订单页，
   * 退回去会让用户重复下单。普通二级页请用 goBackFallback。
   */
  goBackUrl?: string;
  /**
   * 兜底落地页（普通二级页的标准写法）：有站内上一页就 back() 回真实来源，
   * 只有深链/新窗口直开（history 里没有上一页）才 replace 到这个兜底页。
   * 多入口公共页必须用它，写死固定页会把从别的入口进来的用户甩到错误的页面。
   */
  goBackFallback?: string;
  /**
   * 顶栏样式，默认 solid（沿用原来的蓝色实底），不同页面按内容气质挑选：
   * - solid    蓝色实底，管理型/工具型页面默认值
   * - brand    跟随页面主色实底（如分类页的类目色）
   * - gradient 主色渐变（儿童学习这类轻盈场景）
   * - light    白底毛玻璃 + 深色文字（内容页，让下方彩色卡片当主角）
   * - dark     深色底（播放详情等暗色舞台）
   * - glass    透明悬浮，滚动后自动变成深色毛玻璃（沉浸式）
   */
  variant?: 'solid' | 'brand' | 'gradient' | 'light' | 'dark' | 'glass';
  /** brand / gradient 的主色，不传则回落到品牌蓝 */
  accent?: string;
  /** gradient 的结束色 */
  accentTo?: string;
}>();

const {memberInfo} = storeToRefs(useProfileStore());
const router = useRouter();
const headerRef = ref<HTMLElement | null>(null);
const headerHeight = ref(0);
const scrolled = ref(false);

const headerClass = computed(() => [
  `head--${props.variant || 'solid'}`,
  {'head--scrolled': scrolled.value},
]);

const headerStyle = computed(() => {
  const style: Record<string, string> = {};
  if (props.accent) style['--hd-accent'] = props.accent;
  if (props.accentTo) style['--hd-accent-2'] = props.accentTo;
  return style;
});

// 站内滚动容器不一定是 window（部分布局用 <main> 内部滚动），
// 所以用捕获阶段监听所有滚动事件，取真正滚动那个元素的偏移量
const onScroll = (ev?: Event) => {
  const target = ev?.target as HTMLElement | Document | undefined;
  const y = target && target !== document && 'scrollTop' in (target as HTMLElement)
    ? (target as HTMLElement).scrollTop
    : window.scrollY;
  scrolled.value = (y || 0) > 8;
};

onMounted(() => {
  if (headerRef.value) {
    // 把这层顶栏的底色交给状态栏那条填色层，页面切走时清掉。
    // 只取纯色不取渐变：顶栏的渐变是铺在它自己那一段高度上的，直接搬到状态栏那一段反而会接不上。
    const cs = getComputedStyle(headerRef.value);
    if (cs.backgroundColor && cs.backgroundColor !== 'rgba(0, 0, 0, 0)') {
      document.documentElement.style.setProperty('--st-bg', cs.backgroundColor);
    }
    headerHeight.value = headerRef.value.offsetHeight;
    // 吸顶的二级栏（分类筛选、tab 等）用 top: var(--header-h) 对齐，换样式时不用逐页改数值
    document.documentElement.style.setProperty('--header-h', `${headerHeight.value}px`);
  }
  // glass 变体需要在滚动后补上毛玻璃底，否则白字压在白底内容上看不清
  document.addEventListener('scroll', onScroll, {passive: true, capture: true});
  onScroll();
});

onBeforeUnmount(() => {
  document.removeEventListener('scroll', onScroll, {capture: true});
  document.documentElement.style.removeProperty('--st-bg');
  document.documentElement.style.removeProperty('--st-bg-image');
});

/** 归一化站内路径：去掉 query/hash 和结尾斜杠，只留 path 用于比较 */
function normalizePath(path?: string | null): string {
  if (!path) return '';
  const pure = path.split('#')[0].split('?')[0];
  return pure.replace(/\/+$/, '') || '/';
}

function backHome() {
  // history.state.back 为 vue-router 记录的上一条站内路由，避免直接打开页面时退回浏览器外部历史
  const historyBack = window.history.state?.back as string | undefined;
  const target = props?.goBackUrl;
  if (target) {
    // 上一页正好就是要回退的目标时直接 back：push 会把目标页再压一层栈，
    // 两个页面互相用 go-back-url 指回对方就会形成 A→B→A→B 的死循环（如 /member/info ↔ /member/payoutAccount）
    if (normalizePath(historyBack) === normalizePath(target)) {
      router.back();
    } else {
      // 目标不是上一页（深链进入、跨层跳转）时用 replace：当前页不留在回退栈里，
      // 否则用户在新页面再点返回又会回到这个已经离开的页面
      router.replace(target);
    }
    return;
  }
  if (historyBack) {
    router.back();
  } else if (props.goBackFallback) {
    // 没有站内上一页（深链/新窗口打开）才用兜底页，避免直接打开时退回浏览器外部历史
    router.replace(props.goBackFallback);
  } else {
    // 必须用 replace：深链进入时当前页是历史栈的第一条，push('/') 会把首页压成第二条，
    // 用户到了首页再按返回（App 物理返回键/浏览器后退）又被送回刚才那个详情页，来回打转
    router.replace("/");
  }
}

// 暴露 headerHeight 供父组件 Tabs offset-top 使用
defineExpose({headerHeight});
</script>

<style lang="scss" scoped>
#head_top {
  /* 高度与前景色都走变量：页面里的吸顶栏直接 top: var(--header-h) 即可对齐 */
  --hd-h: 2.1rem;
  --hd-fg: #fff;
  --hd-icon-bg: rgba(255, 255, 255, 0.15);
  --hd-icon-active: rgba(255, 255, 255, 0.28);

  display: flex;
  align-items: center;
  justify-content: space-between;
  /* 高度就是顶栏本身的高度：状态栏那一条由 #status-scrim 负责上色，
     页面内容统一从状态栏下方开始，图标和返回箭头不会被系统状态栏吃掉触摸。 */
  height: var(--hd-h);
  padding: 0 0.5rem;
  /* solid 跟当前主题皮肤走（--dress-header-bg 由装扮 store 写入），未装扮时是品牌橙 */
  background-color: var(--dress-header-bg, #{$blue});
  color: var(--hd-fg);
  position: sticky;
  top: 0;
  z-index: 100;
  transition: background-color 0.25s ease, box-shadow 0.25s ease, backdrop-filter 0.25s ease;

  /* ---------- 变体 ---------- */
  &.head--brand {
    background-color: var(--hd-accent, #{$blue});
    background-image: linear-gradient(180deg, rgba(255, 255, 255, 0.1), rgba(0, 0, 0, 0.06));
  }

  &.head--gradient {
    background-color: var(--hd-accent, #{$blue});
    background-image: linear-gradient(120deg, var(--hd-accent, #{$blue}) 0%, var(--hd-accent-2, #{$blue}) 100%);
  }

  &.head--light {
    --hd-fg: #1f2430;
    --hd-icon-bg: rgba(31, 36, 48, 0.06);
    --hd-icon-active: rgba(31, 36, 48, 0.13);
    background-color: rgba(255, 255, 255, 0.92);
    backdrop-filter: saturate(180%) blur(12px);
    box-shadow: 0 1px 0 rgba(31, 36, 48, 0.07);
  }

  &.head--dark {
    background-color: #24272d;
    background-image: linear-gradient(180deg, #2b2f36 0%, #24272d 100%);
    box-shadow: inset 0 -1px 0 rgba(255, 255, 255, 0.06);
  }

  &.head--glass {
    background-color: transparent;
    box-shadow: none;

    &.head--scrolled {
      background-color: rgba(20, 24, 32, 0.74);
      backdrop-filter: blur(14px);
      box-shadow: 0 1px 0 rgba(255, 255, 255, 0.08);
    }
  }

  /* 实底变体滚动时补一层很淡的投影，内容从下面穿过去也不会和标题糊在一起 */
  &.head--scrolled:not(.head--glass):not(.head--light) {
    box-shadow: 0 2px 12px rgba(20, 26, 38, 0.1);
  }

  .head-left, .head-center, .head-right {
    display: flex;
    align-items: center;
  }

  .head-left { flex: 0 0 auto; }
  // 标题绝对居中，右侧按钮再多也不会把标题挤偏
  .head-center {
    position: absolute;
    left: 50%;
    transform: translateX(-50%);
    max-width: 35%;
    justify-content: center;
    .title_text {
      color: var(--hd-fg);
      font-weight: 600;
      font-size: 0.8rem;
      letter-spacing: 0.02rem;
      max-width: 100%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }
  .head-right {
    flex: 0 0 auto;
    justify-content: flex-end;
    gap: 0.36rem;

    .header-search-wrapper {
      display: flex;
      align-items: center;
      justify-content: center;
      flex: none;
      width: 1.5rem;
      height: 1.5rem;
      border-radius: 50%;
      background: var(--hd-icon-bg);
      backdrop-filter: blur(2px);
      cursor: pointer;

      &:active { background: var(--hd-icon-active); }

      :deep(.van-icon) {
        font-size: 16px;
        color: var(--hd-fg);
      }
    }

    // 多个操作按钮时，每个图标独立成一个圆形按钮，避免挤在同一个圆里
    .actions-wrapper {
      display: flex;
      align-items: center;
      /* 多图标页面（如「我的」5 个入口）原来 0.2rem 间距挤成一排，放大到 0.3rem 留出呼吸空间 */
      gap: 0.3rem;
      flex: none;

      :deep(.van-icon) {
        display: flex;
        align-items: center;
        justify-content: center;
        flex: none;
        width: 1.5rem;
        height: 1.5rem;
        border-radius: 50%;
        background: var(--hd-icon-bg);
        backdrop-filter: blur(2px);
        /* 字号跟随圆钮走 rem，原来写死 16px 会把 19px 的圆塞满，看起来贴着边 */
        font-size: 0.82rem;
        color: var(--hd-fg);
        cursor: pointer;

        &:active { background: var(--hd-icon-active); }
      }
    }

    .head_login {
      display: flex;
      align-items: center;
      flex: none;
      color: var(--hd-fg);

      .user_avatar {
        fill: var(--hd-fg);
        width: 0.7rem;
        height: 0.7rem;
      }

      .login_span {
        color: var(--hd-fg);
        font-size: 0.65rem;
      }
    }
  }

  /* 沉浸式顶栏（glass/dark）浮在封面图/深色舞台上：裸箭头压在花哨的图上几乎看不见，
     而且右侧动作按钮是圆底、左侧是光箭头，两边不对称。这里给返回箭头配同款半透明圆底。 */
  &.head--glass .head_goback :deep(.van-icon),
  &.head--dark .head_goback :deep(.van-icon) {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 1.5rem;
    height: 1.5rem;
    border-radius: 50%;
    background: var(--hd-icon-bg);
    backdrop-filter: blur(2px);
    font-size: 0.82rem;

    &:active { background: var(--hd-icon-active); }
  }

  .head_goback {
    display: flex;
    align-items: center;
    justify-content: center;
    margin-right: 0.3rem;
    /* 图标本身只有 18px，手指很难点中：补内边距把热区撑到约 30px 见方，
       再用负的左边距/上下外边距抵掉，视觉位置和顶栏高度都不变 */
    padding: 0.3rem;
    margin-left: -0.3rem;
    margin-top: -0.3rem;
    margin-bottom: -0.3rem;
    cursor: pointer;

    :deep(.van-icon) {
      font-size: 18px;
      color: var(--hd-fg);
    }
  }
}
</style>