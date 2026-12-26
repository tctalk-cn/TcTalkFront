<template>
  <div class="vip-card-page">
    <!-- 会员卡是"能被任意页面叫出来的公共页"（专辑页续费、福利页、我的页都会进来）：
         有站内上一页就 back() 回来源，只有深链/新窗口直接打开时才兜底去会员中心，
         原先写死 go-back-url="/member" 会把从专辑页进来的用户直接甩到 /member -->
    <HeaderTop go-back="true" head-title="会员卡" go-back-fallback="/member"/>

    <!-- 会员卡：多类型会员可叠加，每类各一张卡；未开通时展示一张占位卡 -->
    <section class="card-wrap">
      <div v-if="!subscriptions.length" class="vip-card is-idle">
        <span class="vip-card__sheen" aria-hidden="true"></span>
        <span class="vip-card__watermark" aria-hidden="true">MEMBER</span>
        <div class="vip-card__head">
          <span class="vip-card__brand">TCTALK</span>
          <span class="vip-card__tier">未开通会员</span>
        </div>
        <div class="vip-card__holder">
          <span class="vip-card__holder-label">会员标识</span>
          <p class="vip-card__no">{{ cardNo }}</p>
        </div>
        <div class="vip-card__meta">
          <div class="vip-card__meta-item"><span>有效期至</span><b>—</b></div>
          <div class="vip-card__meta-item"><span>剩余天数</span><b>—</b></div>
          <div class="vip-card__meta-item"><span>自动续费</span><b>—</b></div>
        </div>
        <div class="vip-card__badge">
          <IconPark :icon="Vip" :size="13" theme="outline" fill="currentColor"/>
          <span>开通后解锁全部会员权益</span>
        </div>
      </div>

      <!-- subscriptionId 老数据可能为空，用分类+套餐兜底作 key -->
      <div
          v-for="sub in subscriptions"
          :key="sub.subscriptionId ?? `${sub.categoryCode}-${sub.planId}`"
          class="vip-card is-active"
          :class="toneOf(sub)"
      >
        <span class="vip-card__sheen" aria-hidden="true"></span>
        <span class="vip-card__watermark" aria-hidden="true">MEMBER</span>
        <div class="vip-card__head">
          <span class="vip-card__brand">TCTALK</span>
          <span class="vip-card__tier">{{ tierNameOf(sub) }}</span>
        </div>
        <div class="vip-card__holder">
          <span class="vip-card__holder-label">会员标识</span>
          <p class="vip-card__no">{{ cardNo }}</p>
        </div>
        <div class="vip-card__meta">
          <div class="vip-card__meta-item">
            <span>有效期至</span>
            <b>{{ endDateOf(sub) || '—' }}</b>
          </div>
          <div class="vip-card__meta-item">
            <span>剩余天数</span>
            <b>{{ sub.remainDays }} 天</b>
          </div>
          <div class="vip-card__meta-item">
            <span>自动续费</span>
            <b>{{ sub.autoRenew ? '已开启' : '未开启' }}</b>
          </div>
        </div>
        <div class="vip-card__badge">
          <IconPark :icon="Vip" :size="13" theme="filled" fill="currentColor"/>
          <span>会员权益生效中</span>
        </div>
      </div>
    </section>

    <!-- 操作 -->
    <section class="card-actions">
      <button type="button" class="card-actions__primary" :disabled="loading" @click="goPlans">
        {{ isVip ? '续费会员' : '立即开通' }}
      </button>
      <div class="card-actions__sub">
        <button type="button" @click="copyCardNo">复制卡号</button>
        <span class="card-actions__dot" aria-hidden="true"></span>
        <button type="button" @click="goProtocol">会员协议</button>
        <span class="card-actions__dot" aria-hidden="true"></span>
        <button type="button" @click="goService">联系客服</button>
      </div>
    </section>

    <!-- 权益 -->
    <section class="benefits">
      <div class="section-title">
        <h3>我的权益</h3>
        <span v-if="isVip">{{ tierNames }}</span>
      </div>
      <div class="benefits-grid">
        <div v-for="(item, index) in benefits" :key="`${item.name}-${index}`" class="benefit-item">
          <span class="benefit-item__icon">
            <van-icon :name="item.icon" size="17"/>
          </span>
          <span class="benefit-item__name">{{ item.name }}</span>
          <span v-if="item.desc" class="benefit-item__desc">{{ item.desc }}</span>
        </div>
      </div>
    </section>

    <!-- 说明 -->
    <section class="vip-notes">
      <div class="section-title"><h3>会员说明</h3></div>
      <ol>
        <li>会员权益自开通成功起生效，到期后未续费将自动失效。</li>
        <li v-if="hasAutoRenew">
          当前已开启自动续费，可在
          <span class="vip-notes__link" @click="router.push('/member/subscriptions')">「我的 - 我的订阅」</span>
          中关闭；关闭后当前周期结束不再扣费，已生效权益不受影响。
        </li>
        <li v-else>当前未开启自动续费，到期前续费可继续享受会员权益。</li>
        <li>虚拟会员服务一经开通，非服务不可用等特殊情况不支持退款，请确认后再购买。</li>
      </ol>
    </section>
  </div>
</template>

<script setup lang="ts">
import {computed, onMounted, ref} from 'vue'
import {storeToRefs} from 'pinia'
import {useRouter} from 'vue-router'
import {showToast} from 'vant'
import {format} from 'date-fns'
import {Vip} from '@icon-park/vue-next'
import HeaderTop from '@/components/layout/header/HeaderTop.vue'
import IconPark from '@/components/common/IconPark.vue'
import {Pages} from '@/router/pages.ts'
import {useProfileStore} from '@/stores/member_store.ts'
import {useMemberVipCurrent, useMemberVipList} from '@/api/member/member_api.ts'
import type {MemberVipCurrent} from '@/models/member_vip.ts'

interface BenefitItem {
    name: string
    desc?: string
    icon: string
}

/** 后端未下发权益快照时的兜底展示 */
const DEFAULT_BENEFITS: BenefitItem[] = [
    {name: '会员曲库', desc: '付费专辑畅听', icon: 'music-o'},
    {name: '免广告', desc: '播放无贴片广告', icon: 'closed-eye'},
    {name: '专属音质', desc: '高码率音质', icon: 'volume-o'},
    {name: '会员购折扣', desc: '商城专属价', icon: 'gift-card-o'},
    {name: '抢先听', desc: '新专辑提前解锁', icon: 'clock-o'},
    {name: '专属客服', desc: '优先响应', icon: 'service-o'},
]

const router = useRouter()
const profileStore = useProfileStore()
const {listEnabledPlanCategory} = profileStore
const {memberInfo} = storeToRefs(profileStore)

const loading = ref(true)
/** 全部生效中的订阅：一张会员卡对应一条订阅；未登录/无会员时为空数组 */
const subscriptions = ref<MemberVipCurrent[]>([])
const benefits = ref<BenefitItem[]>(DEFAULT_BENEFITS)

const isVip = computed(() => subscriptions.value.length > 0)
// 任一张卡开启自动续费，说明文案即按"已开启"展示
const hasAutoRenew = computed(() => subscriptions.value.some((sub) => sub.autoRenew))

// 多张叠加卡时，标题展示各类型档位，避免只显示其中一张的名字让人以为只有一个会员
const tierNames = computed(() => {
    const names = subscriptions.value.map(tierNameOf).filter(Boolean)
    return Array.from(new Set(names)).join(' / ')
})

const cardNo = computed(() => {
    const raw = memberInfo.value?.uid || memberInfo.value?.id || ''
    if (!raw) return '00000000'
    // 卡号按分组展示，避免整串数字挤在一起
    return String(raw).replace(/(.{4})/g, '$1 ').trim()
})

const toDate = (v?: string | number | null): Date | null => {
    if (v === null || v === undefined || v === '') return null
    const d = new Date(v)
    return isNaN(d.getTime()) ? null : d
}

/** 单张卡的有效期文案：后端 startTime/endTime 可能是 ISO 串或时间戳，统一走 toDate 兼容 */
const endDateOf = (sub: MemberVipCurrent) => {
    const d = toDate(sub.endTime)
    return d ? format(d, 'yyyy-MM-dd') : ''
}

// 档位名以分类编码为准，套餐名兜底（老数据可能查不到分类配置）
const tierNameOf = (sub: MemberVipCurrent) => {
    if (sub.planName) return sub.planName;
    const code = (sub.categoryCode || '').toUpperCase();
    if (code === 'SVIP') return '超级会员';
    if (code === 'KIDS') return '儿童会员';
    if (code === 'VIP') return 'VIP 会员';
    return '会员';
}

// 卡面配色按会员分类分档，但都收敛在品牌橙的同一色系内，避免和全站色调割裂。
// 未知分类回落到默认橙色基调（tone-vip 的样式即 .vip-card.is-active 默认值）。
const toneOf = (sub: MemberVipCurrent) => {
    const code = (sub.categoryCode || '').toUpperCase();
    if (sub.planName) {
        if (code === 'SVIP') return 'tone-svip';
        if (code === 'KIDS') return 'tone-kids';
    }
    if (code === 'SVIP') return 'tone-svip';
    if (code === 'KIDS') return 'tone-kids';
    return 'tone-vip';
}

/** 解析订阅携带的权益快照，解析不出时回落到默认权益 */
const parseBenefits = (json?: string | null) => {
    if (!json) return []
    try {
        const arr = JSON.parse(json)
        if (!Array.isArray(arr)) return []
        return arr
            .map((item: any) => ({
                name: item?.benefitName || item?.name || '',
                desc: typeof item?.benefitDesc === 'string' ? item.benefitDesc : '',
                icon: 'passed',
            }))
            .filter((item: BenefitItem) => !!item.name)
    } catch (e) {
        return []
    }
}

/**
 * 加载全部生效中的会员订阅。
 * 历史坑点：这里原来调 /subscription/current，后端只取到期最晚的一条，
 * 用户叠加买了多类会员时页面只能展示一张卡，因此改用 list-current 列表接口。
 */
const fetchSubscriptions = async () => {
    loading.value = true
    try {
        const {data} = await useMemberVipList()
        subscriptions.value = Array.isArray(data) ? data : []
        // 权益合并去重：多张卡各自带一份快照，统一汇总到"我的权益"
        const merged = subscriptions.value.flatMap((sub) => parseBenefits(sub.benefitsJson))
        const unique = merged.filter((item, i) => merged.findIndex((x) => x.name === item.name) === i)
        if (unique.length) {
            benefits.value = unique
        }
    } catch (e) {
        // 后端未部署列表接口时退回单条，至少展示到期最晚的那一个身份
        console.warn('获取会员订阅列表失败，回退单条接口', e)
        try {
            const {data} = await useMemberVipCurrent()
            subscriptions.value = data?.vip ? [data] : []
        } catch (err) {
            subscriptions.value = []
        }
    } finally {
        loading.value = false
    }
}

const goPlans = async () => {
    try {
        const cats = await listEnabledPlanCategory()
        // 有多类会员时，续费优先指向最近到期的那一类（列表按到期倒序，取最后一条）
        const code = subscriptions.value[subscriptions.value.length - 1]?.categoryCode
        const target = (cats || []).find((c) => c.categoryCode === code) || (cats || [])[0]
        if (target) {
            router.push({
                name: Pages.planCategory,
                params: {id: target.id},
                query: {categoryCode: target.categoryCode},
            })
            return
        }
    } catch (e) {
        console.warn('跳转套餐页失败', e)
    }
    showToast('套餐信息加载失败，请稍后重试')
}

const copyCardNo = async () => {
    const text = String(memberInfo.value?.uid || memberInfo.value?.id || '')
    if (!text) {
        showToast('暂未获取到卡号')
        return
    }
    try {
        await navigator.clipboard.writeText(text)
        showToast('卡号已复制')
    } catch (e) {
        showToast(`卡号：${text}`)
    }
}

const goProtocol = () => {
    router.push('/vipOrder/protocol')
}

const goService = () => {
    router.push('/service')
}

onMounted(fetchSubscriptions)
</script>

<style lang="scss" scoped>
.vip-card-page {
    min-height: 100vh;
    padding-bottom: 1.5rem;
    background: var(--body-bg, #f5f5f5);
    /* 顶部一层暖色渐隐背景，让会员卡浮在品牌色上，和「我的」页顶部呼应 */
    background-image: linear-gradient(180deg, rgba(var(--dress-brand-400-rgb, 255, 122, 69), 0.16) 0%, rgba(var(--dress-brand-400-rgb, 255, 122, 69), 0) 40%);
    background-repeat: no-repeat;
}

.card-wrap {
    display: flex;
    flex-direction: column;
    gap: 0.7rem;
    padding: 0.9rem 0.6rem 0;
}

.vip-card {
    position: relative;
    overflow: hidden;
    box-sizing: border-box;
    min-height: 8.6rem;
    padding: 0.95rem 1.05rem 0.9rem;
    display: flex;
    flex-direction: column;
    border-radius: 0.95rem;
    color: var(--fg);

    /* 卡面主色收敛在品牌色系；浅/深卡靠下面这套令牌整体换肤，
       tone-vip/tone-svip/tone-kids/is-idle 各自覆盖，避免硬编码白色导致浅卡看不见字 */
    --c1: #ff9a52;
    --c2: #f0603c;
    --sheen: rgba(255, 255, 255, 0.5);
    --accent: #ffe9c2;
    --accent-text: #fff3d6;
    --fg: #ffffff;
    --fg-dim: rgba(255, 255, 255, 0.62);
    --glass: rgba(255, 255, 255, 0.16);
    --glass-line: rgba(255, 255, 255, 0.22);
    --wm: rgba(255, 255, 255, 0.16);
    --glow: rgba(217, 67, 44, 0.28);
    --edge: transparent;
    --no-shadow: 0 0.05rem 0.1rem rgba(120, 40, 10, 0.18);

    background: linear-gradient(135deg, var(--c1) 0%, var(--c2) 100%);
    border: 1px solid var(--edge);
    box-shadow: 0 0.5rem 1.1rem var(--glow);

    /* ===== 普通 VIP：象牙白 + 香槟金描边，浅色高级会员卡 ===== */
    &.tone-vip {
        --c1: #fffdf8;
        --c2: #f5e9d2;
        --sheen: rgba(255, 255, 255, 0.9);
        --accent: #{$gold-600};
        --accent-text: #7a5a22;
        --fg: #4a371d;
        --fg-dim: rgba(90, 66, 30, 0.55);
        --glass: rgba(201, 162, 94, 0.12);
        --glass-line: rgba(201, 162, 94, 0.32);
        --wm: rgba(184, 134, 59, 0.14);
        --glow: rgba(184, 134, 59, 0.2);
        --edge: rgba(201, 162, 94, 0.5);
        --no-shadow: none;
    }

    /* ===== 超级会员 SVIP：黑金金属，深色奢华 ===== */
    &.tone-svip {
        --c1: #2b2721;
        --c2: #141108;
        --sheen: rgba(255, 224, 160, 0.22);
        --accent: #f3d488;
        --accent-text: #f3d488;
        --fg: #f6e8c6;
        --fg-dim: rgba(246, 232, 198, 0.6);
        --glass: rgba(255, 255, 255, 0.08);
        --glass-line: rgba(243, 212, 136, 0.26);
        --wm: rgba(243, 212, 136, 0.12);
        --glow: rgba(0, 0, 0, 0.42);
        --edge: rgba(243, 212, 136, 0.32);
        --no-shadow: 0 0.05rem 0.12rem rgba(0, 0, 0, 0.45);
    }

    /* ===== 儿童会员 KIDS：亮暖橙，活泼 ===== */
    &.tone-kids {
        --c1: #ffb45c;
        --c2: #ff7a45;
        --sheen: rgba(255, 255, 255, 0.6);
        --accent: #fff5dc;
        --accent-text: #fff7e6;
        --fg: #ffffff;
        --fg-dim: rgba(255, 255, 255, 0.74);
        --glass: rgba(255, 255, 255, 0.2);
        --glass-line: rgba(255, 255, 255, 0.3);
        --wm: rgba(255, 255, 255, 0.18);
        --glow: rgba(240, 120, 60, 0.32);
        --no-shadow: 0 0.05rem 0.1rem rgba(150, 60, 10, 0.16);
    }

    /* ===== 未开通：淡暖底占位，仍属品牌色族，不冷调割裂 ===== */
    &.is-idle {
        --c1: #fff6ef;
        --c2: #ffe7d9;
        --sheen: rgba(255, 255, 255, 0.8);
        --accent: #{$brand-600};
        --accent-text: #{$brand-700};
        --fg: #{$brand-700};
        --fg-dim: rgba(185, 58, 36, 0.5);
        --glass: rgba(238, 91, 63, 0.07);
        --glass-line: rgba(238, 91, 63, 0.16);
        --wm: rgba(185, 58, 36, 0.1);
        --glow: rgba(217, 67, 44, 0.1);
        --edge: rgba(238, 91, 63, 0.18);
        --no-shadow: none;
    }

    &__sheen {
        position: absolute;
        top: -45%;
        left: -10%;
        width: 70%;
        height: 180%;
        transform: rotate(18deg);
        background: radial-gradient(ellipse at center, var(--sheen), transparent 70%);
        opacity: 0.5;
        pointer-events: none;
    }

    &__watermark {
        position: absolute;
        right: 0.7rem;
        bottom: 0.45rem;
        font-size: 1.5rem;
        font-weight: 800;
        font-style: italic;
        letter-spacing: 0.14em;
        color: var(--wm);
        pointer-events: none;
    }

    &__head {
        position: relative;
        z-index: 1;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.5rem;
    }

    &__brand {
        display: inline-flex;
        align-items: center;
        gap: 0.32rem;
        font-size: 0.9rem;
        font-weight: 800;
        letter-spacing: 0.16em;
        color: var(--accent);

        &::before {
            content: '';
            width: 0.34rem;
            height: 0.34rem;
            border-radius: 50%;
            background: var(--accent);
            box-shadow: 0 0 0 0.12rem color-mix(in srgb, var(--accent) 26%, transparent);
        }
    }

    &__tier {
        padding: 0.14rem 0.5rem;
        border-radius: 999px;
        background: var(--glass);
        border: 1px solid var(--glass-line);
        color: var(--accent-text);
        font-size: 0.58rem;
        font-weight: 600;
        line-height: 1.5;
        max-width: 60%;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    &__holder {
        position: relative;
        z-index: 1;
        margin-top: 0.95rem;
    }

    &__holder-label {
        display: block;
        font-size: 0.5rem;
        letter-spacing: 0.18em;
        color: var(--fg-dim);
    }

    &__no {
        margin: 0.16rem 0 0;
        font-size: 1.06rem;
        font-weight: 700;
        letter-spacing: 0.14em;
        font-variant-numeric: tabular-nums;
        font-family: 'DIN Alternate', 'Bahnschrift', ui-monospace, 'SFMono-Regular', Consolas, monospace;
        color: var(--fg);
        text-shadow: var(--no-shadow);
    }

    &__meta {
        position: relative;
        z-index: 1;
        display: flex;
        gap: 0.4rem;
        margin-top: auto;
        padding: 0.5rem 0.55rem;
        border-radius: 0.6rem;
        background: var(--glass);
        border: 1px solid var(--glass-line);
    }

    &__meta-item {
        flex: 1;
        min-width: 0;

        & + & {
            padding-left: 0.4rem;
            border-left: 1px solid var(--glass-line);
        }

        span {
            display: block;
            font-size: 0.52rem;
            color: var(--fg-dim);
        }

        b {
            display: block;
            margin-top: 0.16rem;
            font-size: 0.72rem;
            font-weight: 700;
            color: var(--fg);
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        }
    }

    &__badge {
        position: relative;
        z-index: 1;
        align-self: flex-start;
        display: inline-flex;
        align-items: center;
        gap: 0.24rem;
        margin-top: 0.6rem;
        padding: 0.14rem 0.5rem;
        border-radius: 999px;
        background: color-mix(in srgb, var(--accent) 18%, transparent);
        color: var(--accent-text);
        font-size: 0.56rem;
        font-weight: 600;
        line-height: 1.6;
    }
}

.card-actions {
    margin: 0.5rem 0.6rem 0;

    &__primary {
        width: 100%;
        height: 2.3rem;
        border: none;
        border-radius: 999px;
        background: $brand-gradient;
        color: #fff;
        font-size: 0.82rem;
        font-weight: 700;
        letter-spacing: 0.04em;
        box-shadow: 0 0.4rem 0.8rem rgba(217, 67, 44, 0.28);
        transition: transform $transition-time-fast ease, opacity $transition-time-fast ease;

        &:active {
            transform: scale(0.98);
            opacity: 0.92;
        }

        &:disabled {
            opacity: 0.6;
            box-shadow: none;
        }
    }

    &__sub {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 0.55rem;
        margin-top: 0.6rem;

        button {
            border: none;
            background: transparent;
            color: var(--text-secondary, #888);
            font-size: 0.64rem;
            line-height: 1.6;

            &:active {
                color: $brand-500;
            }
        }

        .card-actions__dot {
            width: 0.18rem;
            height: 0.18rem;
            border-radius: 50%;
            background: var(--text-secondary, #cfcfcf);
            opacity: 0.7;
        }
    }
}

.section-title {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    padding: 0 0.1rem 0.4rem;

    h3 {
        position: relative;
        margin: 0;
        padding-left: 0.5rem;
        color: var(--text, #333);
        font-size: 0.82rem;
        font-weight: 700;

        /* 左侧品牌色小竖条，给分组标题一点结构感 */
        &::before {
            content: '';
            position: absolute;
            left: 0;
            top: 50%;
            transform: translateY(-50%);
            width: 0.16rem;
            height: 0.82em;
            border-radius: 2px;
            background: $brand-gradient;
        }
    }

    span {
        color: $brand-500;
        font-size: 0.58rem;
        font-weight: 600;
    }
}

.benefits {
    margin: 0.7rem 0.6rem 0;
    padding: 0.65rem 0.6rem 0.55rem;
    border-radius: 0.8rem;
    background: var(--module-bg, #fff);
    box-shadow: 0 0.15rem 0.5rem rgba(31, 35, 41, 0.04);
}

.benefits-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.5rem 0.2rem;
    padding-top: 0.2rem;
}

.benefit-item {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.2rem;
    padding: 0.35rem 0.1rem;

    &__icon {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 2rem;
        height: 2rem;
        border-radius: 0.65rem;
        background: linear-gradient(135deg, rgba(var(--dress-brand-400-rgb, 255, 122, 69), 0.16), rgba(var(--dress-brand-500-rgb, 238, 91, 63), 0.1));
        color: $brand-500;
    }

    &__name {
        color: var(--text, #333);
        font-size: 0.62rem;
        font-weight: 500;
        line-height: 1.3;
        text-align: center;
    }

    &__desc {
        color: var(--text-secondary, #999);
        font-size: 0.52rem;
        line-height: 1.3;
        text-align: center;
    }
}

.vip-notes {
    margin: 0.7rem 0.6rem 0;
    padding: 0.65rem 0.7rem 0.7rem;
    border-radius: 0.8rem;
    background: var(--module-bg, #fff);
    box-shadow: 0 0.15rem 0.5rem rgba(31, 35, 41, 0.04);

    ol {
        margin: 0.2rem 0 0;
        padding-left: 0.95rem;
    }

    /* 可点击的"我的订阅"：做成品牌色文字链，用户一眼知道这里能点进去关续费 */
    &__link {
        color: var(--brand-600, #d9432c);
        text-decoration: underline;
    }

    li {
        color: var(--text-secondary, #777);
        font-size: 0.6rem;
        line-height: 1.75;

        &::marker {
            color: $brand-400;
        }
    }
}

:global(#root-body.dark) .benefit-item__icon {
    background: rgba(var(--dress-brand-500-rgb, 238, 91, 63), 0.14);
}
</style>