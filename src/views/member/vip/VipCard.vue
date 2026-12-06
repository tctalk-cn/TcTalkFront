<template>
  <div class="vip-card-page">
    <HeaderTop go-back="true" head-title="会员卡" go-back-url="/member"/>

    <!-- 会员卡 -->
    <section class="card-wrap">
      <div class="vip-card" :class="isVip ? 'is-active' : 'is-idle'">
        <div class="vip-card__head">
          <span class="vip-card__brand">TCTALK</span>
          <span class="vip-card__tier">{{ isVip ? tierName : '未开通会员' }}</span>
        </div>

        <p class="vip-card__no">NO. {{ cardNo }}</p>

        <div class="vip-card__meta">
          <div class="vip-card__meta-item">
            <span>有效期至</span>
            <b>{{ isVip ? endDateText || '—' : '—' }}</b>
          </div>
          <div class="vip-card__meta-item">
            <span>剩余天数</span>
            <b>{{ isVip ? `${model.remainDays} 天` : '—' }}</b>
          </div>
          <div class="vip-card__meta-item">
            <span>自动续费</span>
            <b>{{ isVip ? (model.autoRenew ? '已开启' : '未开启') : '—' }}</b>
          </div>
        </div>

        <div class="vip-card__badge">
          <IconPark :icon="Vip" :size="14" theme="filled" fill="currentColor"/>
          <span>{{ isVip ? '会员权益生效中' : '开通后解锁全部会员权益' }}</span>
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
        <button type="button" @click="goProtocol">会员协议</button>
        <button type="button" @click="goService">联系客服</button>
      </div>
    </section>

    <!-- 权益 -->
    <section class="benefits">
      <div class="section-title">
        <h3>我的权益</h3>
        <span v-if="isVip">{{ model.planName || tierName }}</span>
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
        <li v-if="model.autoRenew">当前已开启自动续费，如需关闭请前往「服务中心 - 支付与退款」联系客服处理。</li>
        <li v-else>当前未开启自动续费，到期前续费可继续享受会员权益。</li>
        <li>虚拟会员服务一经开通，非服务不可用等特殊情况不支持退款，请确认后再购买。</li>
      </ol>
    </section>
  </div>
</template>

<script setup lang="ts">
import {computed, onMounted, reactive, ref} from 'vue'
import {storeToRefs} from 'pinia'
import {useRouter} from 'vue-router'
import {showToast} from 'vant'
import {format} from 'date-fns'
import {Vip} from '@icon-park/vue-next'
import HeaderTop from '@/components/layout/header/HeaderTop.vue'
import IconPark from '@/components/common/IconPark.vue'
import {Pages} from '@/router/pages.ts'
import {useProfileStore} from '@/stores/member_store.ts'
import {useMemberVipCurrent} from '@/api/member/member_api.ts'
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
const benefits = ref<BenefitItem[]>(DEFAULT_BENEFITS)
const model = reactive<MemberVipCurrent>({
    vip: false,
    remainDays: 0,
    autoRenew: false,
})

const isVip = computed(() => model.vip)

const tierName = computed(() => {
    if (model.planName) return model.planName
    const code = (model.categoryCode || '').toUpperCase()
    if (code === 'SVIP') return '超级会员'
    if (code === 'KIDS') return '儿童会员'
    return '会员'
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

const endDateText = computed(() => {
    const d = toDate(model.endTime)
    return d ? format(d, 'yyyy-MM-dd') : ''
})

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

const fetchCurrent = async () => {
    loading.value = true
    try {
        const {data} = await useMemberVipCurrent()
        if (data) {
            Object.assign(model, data)
            const parsed = parseBenefits(data.benefitsJson)
            if (parsed.length) {
                benefits.value = parsed
            }
        }
    } catch (e) {
        console.warn('获取会员状态失败', e)
    } finally {
        loading.value = false
    }
}

const goPlans = async () => {
    try {
        const cats = await listEnabledPlanCategory()
        const code = model.categoryCode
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

onMounted(fetchCurrent)
</script>

<style lang="scss" scoped>
.vip-card-page {
    min-height: 100vh;
    padding-bottom: 1.5rem;
    background: var(--body-bg, #f5f5f5);
}

.card-wrap {
    padding: 0.6rem 0.6rem 0;
}

.vip-card {
    position: relative;
    overflow: hidden;
    padding: 0.9rem 1rem 0.85rem;
    border-radius: 0.9rem;
    color: #fff;
    box-shadow: 0 0.25rem 0.7rem rgba(91, 61, 0, 0.25);

    &::after {
        content: '';
        position: absolute;
        right: -1.6rem;
        top: -1.6rem;
        width: 5.4rem;
        height: 5.4rem;
        border-radius: 50%;
        background: rgba(255, 255, 255, 0.08);
    }

    &.is-active {
        background: linear-gradient(135deg, #3a3327 0%, #5b4a2a 55%, #2f2a22 100%);
    }

    &.is-idle {
        background: linear-gradient(135deg, #6b7280 0%, #4b5563 100%);
    }

    &__head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.5rem;
    }

    &__brand {
        font-size: 0.85rem;
        font-weight: 700;
        letter-spacing: 0.14em;
        color: #ffd98a;
    }

    &__tier {
        padding: 0.1rem 0.45rem;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.16);
        font-size: 0.58rem;
        line-height: 1.5;
        max-width: 60%;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    &__no {
        margin: 0.7rem 0 0;
        font-size: 1rem;
        font-weight: 600;
        letter-spacing: 0.12em;
        color: rgba(255, 255, 255, 0.92);
    }

    &__meta {
        display: flex;
        gap: 0.6rem;
        margin-top: 0.75rem;
    }

    &__meta-item {
        flex: 1;
        min-width: 0;

        span {
            display: block;
            font-size: 0.55rem;
            color: rgba(255, 255, 255, 0.65);
        }

        b {
            display: block;
            margin-top: 0.15rem;
            font-size: 0.7rem;
            font-weight: 600;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        }
    }

    &__badge {
        display: inline-flex;
        align-items: center;
        gap: 0.2rem;
        margin-top: 0.75rem;
        padding: 0.1rem 0.4rem;
        border-radius: 999px;
        background: rgba(255, 217, 138, 0.16);
        color: #ffd98a;
        font-size: 0.55rem;
        line-height: 1.6;
    }
}

.card-actions {
    margin: 0.5rem 0.6rem 0;

    &__primary {
        width: 100%;
        height: 2.2rem;
        border: none;
        border-radius: 999px;
        background: linear-gradient(135deg, #ffe08a 0%, #ffca4d 100%);
        color: #5a3d00;
        font-size: 0.8rem;
        font-weight: 700;

        &:active {
            opacity: 0.85;
        }

        &:disabled {
            opacity: 0.6;
        }
    }

    &__sub {
        display: flex;
        justify-content: center;
        gap: 1.4rem;
        margin-top: 0.5rem;

        button {
            border: none;
            background: transparent;
            color: var(--text-secondary, #888);
            font-size: 0.62rem;
            line-height: 1.6;

            &:active {
                opacity: 0.6;
            }
        }
    }
}

.section-title {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    padding: 0 0.1rem 0.35rem;

    h3 {
        margin: 0;
        color: var(--text, #333);
        font-size: 0.8rem;
        font-weight: 600;
    }

    span {
        color: var(--text-secondary, #999);
        font-size: 0.58rem;
    }
}

.benefits {
    margin: 0.5rem 0.6rem 0;
    padding: 0.55rem 0.6rem 0.5rem;
    border-radius: 0.8rem;
    background: var(--module-bg, #fff);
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
    gap: 0.18rem;
    padding: 0.3rem 0.1rem;

    &__icon {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 1.9rem;
        height: 1.9rem;
        border-radius: 50%;
        background: rgba(255, 202, 77, 0.16);
        color: #c8912a;
    }

    &__name {
        color: var(--text, #333);
        font-size: 0.62rem;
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
    margin: 0.5rem 0.6rem 0;
    padding: 0.55rem 0.7rem 0.7rem;
    border-radius: 0.8rem;
    background: var(--module-bg, #fff);

    ol {
        margin: 0.2rem 0 0;
        padding-left: 0.9rem;
    }

    li {
        color: var(--text-secondary, #777);
        font-size: 0.6rem;
        line-height: 1.7;
    }
}

:global(#root-body.dark) .benefit-item__icon {
    background: rgba(255, 202, 77, 0.1);
}
</style>