<template>
  <div class="settings-page">
    <HeaderTop head-title="设置" go-back="true" go-back-fallback="/member"/>

    <!-- 通用 -->
    <section class="group-title">通用</section>
    <section class="group">
      <!-- 定位服务：默认关闭，只有用户在这里或首页询问弹窗里同意过才会使用 GPS -->
      <div class="row" @click="toggleLocation">
        <span class="row__label"><van-icon name="location-o" class="row__icon"/>定位服务</span>
        <div class="row__value" @click.stop>
          <span class="row__muted">{{ locationEnabled ? `已开启 · ${locationCity}` : '已关闭' }}</span>
          <!-- 开关尺寸与上传页保持一致（18px），比默认 22px 更贴合 13px 的行文字，不至于压过标题 -->
          <van-switch
              v-model="locationSwitch"
              class="loc-switch"
              size="18px"
              active-color="#ee5b3f"
              :loading="locationSwitching"
          />
        </div>
      </div>
      <!-- 已下载的音频属于用户主动缓存，单独在离线缓存页管理，不在「清理缓存」里删除 -->
      <div class="row" @click="router.push('/member/offlineCache')">
        <span class="row__label"><van-icon name="down" class="row__icon"/>离线缓存</span>
        <div class="row__value">
          <span class="row__muted">已下载音频</span>
          <van-icon name="arrow" class="row__arrow"/>
        </div>
      </div>
      <div class="row" @click="onClearCache">
        <span class="row__label"><van-icon name="delete-o" class="row__icon"/>清理缓存</span>
        <div class="row__value">
          <span class="row__muted">{{ tempSizeText }}</span>
          <van-icon name="arrow" class="row__arrow"/>
        </div>
      </div>
    </section>

    <!-- 关于 -->
    <section class="group-title">关于</section>
    <section class="group">
      <div class="row row--static">
        <span class="row__label"><van-icon name="info-o" class="row__icon"/>版本号</span>
        <div class="row__value row__muted">v{{ appVersion }}</div>
      </div>
      <div class="row" @click="router.push('/vipOrder/protocol')">
        <span class="row__label"><van-icon name="description" class="row__icon"/>会员服务协议</span>
        <div class="row__value"><van-icon name="arrow" class="row__arrow"/></div>
      </div>
      <!-- 用户协议 / 隐私政策：应用商店与监管的必查项，必须真实可达，不能只写在注册页文案里 -->
      <div class="row" @click="router.push({path: '/member/agreement/user', query: {from: '/member/settings'}})">
        <span class="row__label"><van-icon name="records" class="row__icon"/>用户协议</span>
        <div class="row__value"><van-icon name="arrow" class="row__arrow"/></div>
      </div>
      <div class="row" @click="router.push({path: '/member/agreement/privacy', query: {from: '/member/settings'}})">
        <span class="row__label"><van-icon name="shield-o" class="row__icon"/>隐私政策</span>
        <div class="row__value"><van-icon name="arrow" class="row__arrow"/></div>
      </div>
      <div class="row" @click="router.push('/member/info')">
        <span class="row__label"><van-icon name="user-o" class="row__icon"/>账号与安全</span>
        <div class="row__value"><van-icon name="arrow" class="row__arrow"/></div>
      </div>
    </section>

    <!-- 注销账号：法律赋予用户的权利，必须能在产品里自助完成，不能只留客服入口 -->
    <section class="group-title">账号</section>
    <section class="group">
      <div class="row" @click="onCancelAccount">
        <span class="row__label row__label--danger"><van-icon name="delete-o" class="row__icon row__icon--danger"/>注销账号</span>
        <div class="row__value"><van-icon name="arrow" class="row__arrow"/></div>
      </div>
    </section>

    <p class="settings-tip">
      注销后账号将无法登录，昵称、头像、手机号与邮箱会被清除且不可恢复；订单、售后与发票记录将按法律法规要求继续保存。
      仍有生效中的会员权益时需先到期或先申请退款。
    </p>

    <p class="settings-tip">定位服务关闭后不会再获取你的位置，首页推荐会退回到会员资料或你手动选择的城市（都没有时用默认城市）。清理缓存仅清除可重建的临时数据，不会退出登录，也不会删除已下载的离线音频。</p>
  </div>
</template>

<script setup lang="ts">
import {computed, onMounted, ref} from 'vue'
import {useRouter} from 'vue-router'
import {showConfirmDialog, showToast} from 'vant'
import HeaderTop from '@/components/layout/header/HeaderTop.vue'
import {formatSize} from '@/utils/offline_cache'
import {GPS_FAIL_MESSAGES, useLocationStore} from '@/stores/location_store.ts'
import {useCancelAccount} from '@/api/member/member_api.ts'
import {useProfileStore} from '@/stores/member_store.ts'
// resolveJsonModule 已开启，直接取工程版本号作为关于页展示版本
import pkg from '../../../../package.json'

const router = useRouter()

const locationStore = useLocationStore()
/** 定位服务是否开启：直接映射 store，首页询问弹窗里点过「允许」这里也会同步显示为开 */
const locationEnabled = computed(() => locationStore.gpsEnabled)
const locationCity = computed(() => locationStore.shortName || '定位中')
const locationSwitching = ref(false)

/** 注销请求进行中：防止重复点导致并发注销、按钮无反馈 */
const canceling = ref(false)

/**
 * 开关的双向绑定：真正的落库动作在 applyLocation 里，
 * 这里只做「读 store / 交给 applyLocation」，避免 v-model 直接改本地临时值造成界面与 store 不一致。
 */
const locationSwitch = computed({
  get: () => locationStore.gpsEnabled,
  set: (enabled: boolean) => {
    void applyLocation(enabled)
  },
})

/** 点整行也能切换；箱内开关自身的点击用 @click.stop 拦住，避免一次点击改两次 */
function toggleLocation() {
  if (locationSwitching.value) return
  locationSwitch.value = !locationSwitch.value
}

/**
 * 打开/关闭定位服务。
 * 打开时会立即定一次并反馈城市，让用户马上看到这个开关的实际作用；
 * 关闭时清掉 GPS 结果并退回手动/资料城市，不会留下一个来源是 GPS 的旧位置。
 */
async function applyLocation(enabled: boolean) {
  if (locationSwitching.value) return
  locationSwitching.value = true
  try {
    if (!enabled) {
      await locationStore.disableGps()
      showToast('已关闭定位服务')
      return
    }
    const result = await locationStore.enableGps()
    if (result.ok) {
      showToast(`已定位到${locationStore.shortName}`)
      return
    }
    // 浏览器层面被拒绝时开关已回关，提示要给出可执行的下一步
    showToast(GPS_FAIL_MESSAGES[result.reason || 'unavailable'] || '定位失败，请重试')
  } finally {
    locationSwitching.value = false
  }
}

/** 工程版本号：发版时随 package.json 自动更新 */
const appVersion = computed(() => pkg.version || '1.0.0')

/**
 * 可安全清理的本地临时键：
 * 这些都是下次进入对应场景可自动重建的访客标识；登录态、装扮偏好、收听草稿、
 * 离线下载音频都不在此列，绝不能当缓存清掉。
 */
const CLEARABLE_KEYS = ['liveGuestId']

/** 统计可清理临时键占用的字节数（清不到的偏好/登录态不计入） */
function readTempBytes(): number {
  let bytes = 0
  for (const key of CLEARABLE_KEYS) {
    const raw = localStorage.getItem(key)
    if (raw) bytes += raw.length
  }
  return bytes
}

const tempBytes = ref(0)
const tempSizeText = computed(() => (tempBytes.value > 0 ? formatSize(tempBytes.value) : '暂无'))

const refreshSize = () => {
  tempBytes.value = readTempBytes()
}

/** 清理临时缓存：先二次确认，明确告知不影响登录与离线下载 */
async function onClearCache() {
  if (tempBytes.value <= 0) {
    showToast('暂无缓存可清理')
    return
  }
  try {
    await showConfirmDialog({
      title: '清理缓存',
      message: '将清除本地临时数据，不会退出登录，也不会删除已下载的离线音频。',
      confirmButtonText: '清理',
      confirmButtonColor: '#ee5b3f',
    })
  } catch (e) {
    return
  }
  let cleared = 0
  for (const key of CLEARABLE_KEYS) {
    if (localStorage.getItem(key) != null) {
      localStorage.removeItem(key)
      cleared++
    }
  }
  refreshSize()
  showToast(cleared > 0 ? '临时缓存已清理' : '暂无缓存可清理')
}

/**
 * 注销账号。
 * 交互上做成"输入注销原因 + 二次确认"两段：注销不可逆，单点一次就执行的风险太大；
 * 成功后立刻清本地登录态并跳登录页，避免用户留在需要登录态的页面上继续点。
 */
async function onCancelAccount() {
  if (canceling.value) return
  const reason = ''
  try {
    const result = await showConfirmDialog({
      title: '注销账号',
      message: '注销后账号无法登录，昵称、头像、手机号与邮箱将被清除且不可恢复；订单、售后与发票记录按法律法规要求继续保存。是否继续？',
      confirmButtonText: '继续注销',
      confirmButtonColor: '#ee0a24',
    })
    // 该弹层返回的 action 是 'confirm'；用户取消时会走 catch
    if (result !== 'confirm') return
  } catch (e) {
    return
  }
  canceling.value = true
  try {
    const res = await useCancelAccount(reason)
    if (res?.code !== 200) {
      showToast(res?.message || '注销失败，请稍后重试')
      return
    }
    const profileStore = useProfileStore()
    await profileStore.signOut()
    localStorage.removeItem('userProfile')
    showToast('账号已注销')
    router.replace('/login')
  } catch (e: any) {
    showToast(e?.message || '注销失败，请稍后重试')
  } finally {
    canceling.value = false
  }
}

onMounted(() => {
  refreshSize()
  // 直接进设置页（没经过首页）时也静默解析一次，保证「已开启」后面的城市名不是空的；
  // 未授权定位时 resolve 不会去请求浏览器定位，不会在这里弹系统授权框
  void locationStore.resolve()
})
</script>

<style lang="scss" scoped>
.settings-page {
  min-height: 100vh;
  background: #f2f3f5;
  padding-bottom: 1.2rem;
}

.group-title {
  padding: 0.4rem 0.5rem 0.2rem;
  font-size: 12px;
  color: #999;
}

.group {
  margin: 0.3rem 0.3rem 0;
  background: #fff;
  border-radius: 0.3rem;
  overflow: hidden;
}

.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.52rem 0.4rem;
  position: relative;

  &:not(:last-child)::after {
    content: "";
    position: absolute;
    left: 0.7rem;
    right: 0;
    bottom: 0;
    height: 1px;
    background: #f0f0f0;
  }

  &:active {
    background: #f7f8fa;
  }

  &--static:active {
    background: #fff;
  }

  &__label {
    display: flex;
    align-items: center;
    flex: none;
    font-size: 13px;
    color: #333;
  }

  &__icon {
    margin-right: 0.2rem;
    font-size: 14px;
    color: #4b8dff;

    /* 注销这类不可逆操作用危险色，避免和普通设置项混在一起被误点 */
    &--danger {
      color: #ee0a24;
    }
  }

  /* 危险操作文字：同色系，保持整行语义一致 */
  &__label--danger {
    color: #ee0a24;
  }

  &__value {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    max-width: 65%;
    font-size: 12px;
    color: #999;
  }

  &__muted {
    color: #999;
  }

  &__arrow {
    margin-left: 0.16rem;
    color: #ccc;
    font-size: 12px;
  }
}

/* 定位服务开关：跟右侧文字留一点间距，避免文字紧贴滑块 */
.loc-switch {
  margin-left: 0.24rem;
  flex: none;
}

.settings-tip {
  margin: 0.8rem 0.5rem 0;
  font-size: 11.5px;
  line-height: 1.7;
  color: #a3aab6;
}
</style>
