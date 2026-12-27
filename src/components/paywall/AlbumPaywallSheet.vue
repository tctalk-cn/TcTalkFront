<!--
  付费墙：付费专辑 / 会员专享专辑在未解锁时的统一引导弹层
  参考喜马拉雅的做法：先给足试听，试听结束再引导；主推会员畅听，单张购买只作为补充信息
-->
<template>
  <van-popup
      :show="show"
      teleport="body"
      round
      position="bottom"
      :style="{maxHeight:'80%', transform:'none'}"
      :close-on-click-overlay="true"
      @update:show="emit('update:show', $event)"
  >
    <div class="paywall">
      <div class="paywall__head">
        <span class="paywall__badge">{{ isVipAlbum ? 'VIP 会员专享' : '付费专辑' }}</span>
        <van-icon name="cross" class="paywall__close" @click="emit('update:show', false)"/>
      </div>

      <div class="paywall__album">
        <div class="paywall__cover">
          <img v-if="coverUrl" :src="coverUrl" alt="专辑封面"/>
          <van-icon v-else name="music-o" size="1.4rem"/>
          <span class="paywall__lock"><van-icon name="lock"/></span>
        </div>
        <div class="paywall__meta">
          <p class="paywall__name">{{ albumName || '本专辑' }}</p>
          <p class="paywall__episode" v-if="episodeLabel">{{ episodeLabel }}</p>
          <p class="paywall__reason">{{ reasonText }}</p>
        </div>
      </div>

      <ul class="paywall__benefits">
        <li v-for="item in benefits" :key="item">
          <van-icon name="success"/>
          <span>{{ item }}</span>
        </li>
      </ul>

      <div class="paywall__cta">
        <van-button type="primary" round block class="paywall__btn" @click="goVip">
          {{ isVipAlbum ? '开通会员畅听全站' : '开通会员，畅听全站付费内容' }}
        </van-button>
        <!-- 单张购买：会员制是主推方式，购买作为「会员到期后仍可听」的长期权益补充 -->
        <template v-if="!isVipAlbum && price > 0">
          <van-button
              plain
              round
              block
              class="paywall__buy-btn"
              :loading="buying"
              loading-text="下单中..."
              @click="onBuy"
          >
            单独购买本专辑 ￥{{ priceText }}
          </van-button>
          <p class="paywall__buy-hint">购买后长期可听，会员期内无需重复购买</p>
        </template>
        <p class="paywall__agreement">开通即代表同意《会员服务协议》，虚拟内容不支持退款</p>
      </div>
    </div>
  </van-popup>
</template>

<script setup lang="ts">
import {computed, ref, watch} from 'vue'
import {useRouter} from 'vue-router'
import {closeToast, showLoadingToast, showToast} from 'vant'
import {Pages} from '@/router/pages.ts'
import {useAlbumSku, useCreateAlbumOrder} from '@/api/order/order_api.ts'
import {usePayStore} from '@/stores/pay_store.ts'
import {openCashier, watchPaymentReturn} from '@/utils/pay.ts'
import {trackPayWall} from '@/utils/behavior_tracking.ts'

const props = withDefaults(defineProps<{
  show: boolean
  albumName?: string
  coverUrl?: string
  /** 收费方式：VIP / PAID */
  feeType?: string
  /** 单张购买价格，仅付费专辑展示 */
  price?: number
  /** 后端鉴权给出的原因，如"前 3 集免费""购买专辑后可收听完整内容" */
  reason?: string
  /** 当前集数描述，如"第 5 集 / 共 20 集" */
  episodeLabel?: string
  /** 专辑ID，单独购买时必传 */
  albumId?: string | number
  /** 创作者ID，单独购买时必传 */
  creatorMemberId?: string | number
  /** 是否已经接入购买下单能力 */
  buyable?: boolean
  buyHint?: string
  /** 付费推广投放记录 ID，来自召回结果；用于把这次付费墙曝光归到具体投放 */
  promoId?: string | number
  /** 付费钩子类型：FREE_FIRST_N / TRIAL_SECONDS / VIP / NONE，由后端下发，前端只透传 */
  hookType?: string
  /** 专辑价格（分）。埋点统一用分 */
  priceCents?: number
  /** 付费墙触发场景：album_detail / player_trial_end 等，用于分场景算转化率 */
  scene?: string
}>(), {
  albumName: '',
  coverUrl: '',
  feeType: 'VIP',
  price: 0,
  reason: '',
  episodeLabel: '',
  albumId: '',
  creatorMemberId: '',
  buyable: true,
  buyHint: '购买通道筹备中',
  promoId: '',
  hookType: '',
  priceCents: 0,
  scene: 'album_detail',
})

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void
  // 购买成功，父页面据此重新拉取播放鉴权
  (e: 'purchased'): void
}>()

const router = useRouter()
const {generateRequestId, createAndPay} = usePayStore()
const buying = ref(false)
const isVipAlbum = computed(() => (props.feeType || '').toUpperCase() !== 'PAID')
const priceText = computed(() => Number(props.price || 0).toFixed(2).replace(/\.00$/, ''))

// 没拿到后端原因时按收费方式兜底，避免弹层出现空文案
const reasonText = computed(() => {
  if (props.reason) return props.reason
  return isVipAlbum.value ? '本集为会员专享内容，开通会员即可畅听' : '本集为付费内容，开通会员即可畅听'
})

const benefits = computed(() => (isVipAlbum.value
    ? ['畅听全站会员专享专辑', '会员专区内容抢先听', '播放免广告，音频可离线缓存']
    : ['会员期内畅听本专辑及全站付费专辑', '付费专辑无需再单独购买', '播放免广告，音频可离线缓存']))

const goVip = () => {
  emit('update:show', false)
  router.push({name: Pages.homeMember})
}

/**
 * 付费墙展示即上报一次（同一会话内同专辑去重）。
 *
 * <p>这是商业指标的分母：只有「点击」没有「付费墙 PV」，算出来的是点击后转化率，
 * 会系统性高估免费爆款；把 PV 记在弹层真正可见的时刻（而不是点击购买时），
 * 才能回答「多少人在付费墙前犹豫后走了」——这个流失才是排版/钩子优化要打的点。</p>
 */
watch(() => props.show, (visible) => {
  if (!visible) return
  trackPayWall({
    albumId: props.albumId,
    creatorMemberId: props.creatorMemberId,
    // 价格为 0 的挂账专辑不参与定价分析，避免把「还没配价」当成「0 元转化」
    promoId: props.promoId || undefined,
    hookType: props.hookType || undefined,
    priceCents: Number(props.priceCents || 0) || undefined,
    scene: props.scene,
  })
}, {immediate: true})

// 单独购买：下单 → 生成支付单 → 支付，成功后通知父页面刷新鉴权
const onBuy = async () => {
  if (buying.value) {
    return
  }
  if (!props.albumId || !props.creatorMemberId) {
    showToast('缺少专辑信息，暂时无法购买')
    return
  }
  buying.value = true
  // 用句柄关 loading：finally 里再调 closeToast() 会把分支里弹出的业务提示一起关掉
  const loadingToast = showLoadingToast({message: '正在下单...', forbidClick: true, duration: 0})
  try {
    // 1. 取专辑 SKU（价格由后端按收费配置返回）
    const skuRes = await useAlbumSku(props.albumId, props.creatorMemberId, props.albumName)
    if (String(skuRes?.code) !== '200' || !skuRes?.data?.skuId) {
      showToast(skuRes?.message || '该专辑暂不支持单独购买')
      return
    }

    // 2. 创建专辑订单
    const orderRes = await useCreateAlbumOrder({
      orderType: 'album',
      skuId: String(skuRes.data.skuId),
      orderSource: 'DIRECT'
    })
    if (String(orderRes?.code) !== '200' || !orderRes?.data?.id) {
      showToast(orderRes?.message || '下单失败，请稍后再试')
      return
    }
    const order = orderRes.data

    // 3. 生成支付请求
    const reqRes = await generateRequestId({
      orderId: String(order.id),
      orderNo: order.orderNo,
      channelCode: 'WECHAT',
      bizType: 'PAY'
    })
    if (String(reqRes?.code) !== '200') {
      showToast(reqRes?.message || '生成支付请求失败')
      return
    }

    // 4. 发起支付
    const payRes = await createAndPay({
      orderId: String(order.id),
      orderNo: order.orderNo,
      channelCode: 'WECHAT',
      requestId: reqRes.data,
      clientType: 'H5',
      bizType: 'PAY'
    })
    if (String(payRes?.code) !== '200') {
      showToast(payRes?.message || '发起支付失败')
      return
    }
    const pay = payRes.data
    if (pay?.internalPaySuccess) {
      loadingToast.close()
      showToast('购买成功，正在为你解锁')
      emit('update:show', false)
      emit('purchased')
    } else if (pay?.payUrl) {
      loadingToast.close()
      // 收银台是订单服务里的页面，必须按地址打开；之前把 payUrl 当 HTML 写进空窗口，页面只有一串文字
      if (!openCashier(pay.payUrl)) {
        showToast('支付页面未能自动打开，请检查浏览器设置')
        return
      }
      showToast('支付页面已打开，完成支付后回到本页即可')
      // 回到本页补查一次支付结果，成功了直接解锁
      watchPaymentReturn(String(pay.paymentRecordId || ''), () => {
        showToast('购买成功，正在为你解锁')
        emit('update:show', false)
        emit('purchased')
      })
    }
  } catch (error) {
    console.error('专辑购买失败:', error)
    loadingToast.close()
    showToast('网络异常，请稍后重试')
  } finally {
    // 只关自己的 loading，别动已经弹出的业务提示
    loadingToast.close()
    buying.value = false
  }
}
</script>

<style lang="scss" scoped>
.paywall {
  max-height: 80vh;
  overflow-y: auto;
  padding: 0.9rem 1rem calc(1rem + env(safe-area-inset-bottom));
  background: #fff;

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  &__badge {
    display: inline-flex;
    align-items: center;
    padding: 0.1rem 0.45rem;
    border-radius: 0.6rem;
    font-size: 0.64rem;
    font-weight: 600;
    color: #8a5a17;
    background: linear-gradient(135deg, #ffe9bd, #ffd08a);
  }

  &__close {
    font-size: 1rem;
    color: #b6b6b6;
  }

  &__album {
    display: flex;
    gap: 0.7rem;
    margin-top: 0.7rem;
  }

  &__cover {
    position: relative;
    flex: 0 0 auto;
    width: 3.6rem;
    height: 3.6rem;
    border-radius: 0.5rem;
    overflow: hidden;
    background: linear-gradient(135deg, #2b2b3a, #4a3b1a);
    display: flex;
    align-items: center;
    justify-content: center;
    color: rgba(255, 255, 255, 0.85);

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  &__lock {
    position: absolute;
    right: 0.2rem;
    bottom: 0.2rem;
    width: 1.1rem;
    height: 1.1rem;
    border-radius: 50%;
    background: rgba(0, 0, 0, 0.55);
    color: #ffd08a;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 0.6rem;
  }

  &__meta {
    flex: 1;
    min-width: 0;
  }

  &__name {
    font-size: 0.92rem;
    font-weight: 600;
    color: #232323;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__episode {
    margin-top: 0.12rem;
    font-size: 0.7rem;
    color: #9a9a9a;
  }

  &__reason {
    margin-top: 0.22rem;
    font-size: 0.72rem;
    line-height: 1.4;
    color: #8a5a17;
  }

  &__benefits {
    margin: 0.8rem 0 0;
    padding: 0.6rem 0.7rem;
    list-style: none;
    border-radius: 0.5rem;
    background: #fbf7ee;

    li {
      display: flex;
      align-items: center;
      gap: 0.35rem;
      font-size: 0.72rem;
      color: #5c5c5c;

      & + li {
        margin-top: 0.35rem;
      }

      .van-icon {
        color: #c8912f;
      }
    }
  }

  &__cta {
    margin-top: 0.9rem;
  }

  &__btn {
    height: 2.4rem;
    font-size: 0.85rem;
    font-weight: 600;
    border: none;
    background: linear-gradient(135deg, #3a3a4a, #6b5524);
  }

  &__buy {
    margin-top: 0.5rem;
    text-align: center;
    font-size: 0.7rem;
    color: #9a9a9a;

    span {
      color: #c0a062;
    }
  }

  &__buy-btn {
    margin-top: 0.55rem;
    height: 2.1rem;
    font-size: 0.78rem;
    font-weight: 600;
    color: #8a5a17;
    border-color: #e6c98f;
    background: #fff8ea;
  }

  &__buy-hint {
    margin-top: 0.3rem;
    text-align: center;
    font-size: 0.62rem;
    color: #b3a68f;
  }

  &__agreement {
    margin-top: 0.45rem;
    text-align: center;
    font-size: 0.62rem;
    color: #c2c2c2;
  }
}
</style>