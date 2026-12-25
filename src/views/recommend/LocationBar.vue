<template>
  <div class="location-bar">
    <button class="location-bar__main" type="button" @click="openPicker">
      <span class="location-bar__pin">
        <van-icon name="location" size="0.62rem"/>
      </span>
      <span class="location-bar__city">{{ displayCity }}</span>
      <!-- 本地时间：位置信息的一部分，用户一眼能对上"现在这地方几点" -->
      <span class="location-bar__time">{{ timeText }}</span>
      <span class="location-bar__desc">{{ descText }}</span>
    </button>
    <button class="location-bar__switch" type="button" @click="openPicker">
      切换
      <van-icon name="arrow" size="0.55rem"/>
    </button>
  </div>

  <van-popup
      v-model:show="panelVisible"
      position="bottom"
      round
      teleport="body"
      :style="{ maxHeight: '78vh' }"
      class="loc-popup"
  >
    <div class="loc-popup__head">
      <span class="loc-popup__title">所在位置</span>
      <van-icon name="cross" size="0.85rem" class="loc-popup__close" @click="closePicker"/>
    </div>

    <!-- 当前定位：把「是谁给的」写清楚，用户才知道要不要手动改 -->
    <div class="loc-current">
      <div class="loc-current__info">
        <div class="loc-current__city">
          {{ store.isResolved ? store.cityName : '尚未定位' }}
          <span class="loc-current__badge">{{ store.sourceLabel }}</span>
        </div>
        <div class="loc-current__hint">{{ coordinateHint }}</div>
      </div>
      <button class="loc-current__btn" type="button" :disabled="store.locating" @click="relocate">
        <van-loading v-if="store.locating" size="0.7rem" color="#ee5b3f"/>
        <van-icon v-else name="aim" size="0.7rem"/>
        {{ store.locating ? '定位中' : '重新定位' }}
      </button>
    </div>

    <div class="loc-section">
      <div class="loc-section__title">热门城市</div>
      <div class="loc-chips">
        <button
            v-for="name in HOT_CITY_NAMES"
            :key="name"
            type="button"
            class="loc-chip"
            :class="{ 'is-active': name === store.cityName }"
            @click="pick(name)"
        >
          {{ shortCityName(name) }}
        </button>
      </div>
    </div>

    <div class="loc-section loc-section--scroll">
      <div class="loc-section__title">全部城市</div>
      <div v-for="group in CITY_REGIONS" :key="group.region" class="loc-group">
        <div class="loc-group__name">{{ group.region }}</div>
        <div class="loc-chips">
          <button
              v-for="name in group.cities"
              :key="name"
              type="button"
              class="loc-chip loc-chip--sm"
              :class="{ 'is-active': name === store.cityName }"
              @click="pick(name)"
          >
            {{ shortCityName(name) }}
          </button>
        </div>
      </div>
      <p class="loc-note">位置只保存在本机，用于内容推荐与本地榜单，不会上传精确坐标。</p>
    </div>
  </van-popup>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { showConfirmDialog, showToast } from 'vant'
import { CITY_REGIONS, HOT_CITY_NAMES, shortCityName } from '@/constants/city_location.ts'
import { GPS_FAIL_MESSAGES, useLocationStore } from '@/stores/location_store.ts'

/**
 * 首页顶部的「所在位置」条。
 *
 * 职责只有一件：让用户知道自己当前被判定在哪个城市，并且随时能纠正（自动定位在城市粒度上必然有偏差，
 * 给一个显式的切换入口比追求 100% 精准更实在）。
 */
const store = useLocationStore()

/** 弹层开关放到 store：顶部定位条和「同城热门」区块的入口共用一个弹层 */
const panelVisible = computed({
  get: () => store.panelOpen,
  set: (value: boolean) => (value ? store.openPanel() : store.closePanel()),
})

// ---- 本地时间：位置信息的一部分，每 30 秒刷新一次分钟精度就够，不必每秒重渲染 ----
// 城市表全部落在 UTC+8（含港澳台），所以直接用设备时钟就是该城市时间；
// 以后要支持境外城市，这里必须换成按城市时区换算，不能继续用设备时间。
const now = ref(new Date())
const weekNames = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
let clockTimer: number | undefined
onMounted(() => {
  clockTimer = window.setInterval(() => {
    now.value = new Date()
  }, 30 * 1000)
})
onBeforeUnmount(() => {
  if (clockTimer) window.clearInterval(clockTimer)
})
const timeText = computed(() => {
  const d = now.value
  const pad = (v: number) => String(v).padStart(2, '0')
  return `${d.getMonth() + 1}/${d.getDate()} ${weekNames[d.getDay()]} ${pad(d.getHours())}:${pad(d.getMinutes())}`
})

const displayCity = computed(() => (store.isResolved ? store.shortName : '定位中'))
const descText = computed(() => {
  if (store.locating) return '正在获取位置…'
  if (!store.isResolved) return '点击选择城市'
  return store.source === 'default' ? '未获取到定位，点击切换' : '为你推荐本地热门'
})
/** 有真实坐标时才展示距离级别信息，手动选择/兜底不编造坐标 */
const coordinateHint = computed(() => {
  if (!store.hasCoords) return '暂无精确坐标，可点右侧重新定位'
  return `坐标 ${store.lat.toFixed(2)}, ${store.lng.toFixed(2)}`
})

function openPicker() {
  store.openPanel()
}

function closePicker() {
  store.closePanel()
}

function pick(name: string) {
  if (!store.setCityByName(name)) {
    showToast('暂不支持该城市')
    return
  }
  closePicker()
  showToast(`已切换到${store.shortName}`)
}

async function relocate() {
  // 主动点「重新定位」本身就是明确同意使用定位：顺带把定位服务打开，
  // 否则设置页显示「已关闭」、首页却又能定位成功，两边状态对不上
  const result = await store.enableGps()
  if (result.ok) {
    closePicker()
    showToast(`已定位到${store.shortName}`)
    return
  }
  // 分场景给具体原因，统一提示"定位失败"用户不知道下一步该干嘛
  showToast(GPS_FAIL_MESSAGES[result.reason || 'unavailable'] || '定位失败，请手动选择城市')
}

/**
 * 首次进入首页时的定位授权询问（新用户注册后走的就是这里）。
 *
 * 只在「没有任何可用城市线索 + 还没问过用户」时才弹：
 * 已有会员资料城市、收货地址或手动选择过的老用户不会被追问，
 * 已经点过「暂不开启」的用户也不会反复被打扰（想开只能去设置页）。
 * 定位权限是敏感能力，必须由用户明确同意后再触发浏览器授权框。
 */
async function askLocationPermission() {
  if (store.gpsPrompted || store.locating) return
  // 界面已有可信城市（手动/资料/地址）就别问了，纯打扰
  if (store.source === 'manual' || store.source === 'profile' || store.source === 'address') return
  // 设备根本不支持定位时问了也做不到，只会让用户白点一次
  if (typeof navigator === 'undefined' || !navigator.geolocation) return
  try {
    await showConfirmDialog({
      title: '开启定位服务',
      message: '开启后会按你所在城市推荐本地热门内容与本地榜单。位置只保存在本机，不会上传精确坐标，随时可以在「设置 - 定位服务」里关闭。',
      confirmButtonText: '允许定位',
      cancelButtonText: '暂不开启',
      confirmButtonColor: '#ee5b3f',
    })
  } catch (e) {
    // 点「暂不开启」或关闭弹窗：记住这次选择，不再追问
    store.declineGps()
    return
  }
  const result = await store.enableGps()
  if (result.ok) {
    showToast(`已定位到${store.shortName}`)
    return
  }
  showToast(GPS_FAIL_MESSAGES[result.reason || 'unavailable'] || '定位失败，请手动选择城市')
}

onMounted(async () => {
  // 静默解析：命中缓存/会员资料/收货地址都不会有副作用，未授权定位时也不会去请求浏览器定位
  await store.resolve()
  void askLocationPermission()
})
</script>

<style scoped lang="scss">
.location-bar {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.28rem 0.12rem 0.28rem 0.36rem;
  border-radius: 999px;
  background: linear-gradient(180deg, #fffdfc 0%, #fff 100%);
  border: 1px solid #f0f1f4;
}

.location-bar__main {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0;
  border: 0;
  background: transparent;
  text-align: left;
  cursor: pointer;
}

.location-bar__pin {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.15rem;
  height: 1.15rem;
  border-radius: 50%;
  color: #fff;
  background: linear-gradient(135deg, #ff8b5c 0%, #ee5b3f 100%);
  box-shadow: 0 2px 6px rgba(238, 91, 63, 0.28);
}

.location-bar__city {
  flex: none;
  font-size: 0.82rem;
  font-weight: 700;
  color: #21242b;
  line-height: 1.4;
}

.location-bar__desc {
  flex: 1;
  min-width: 0;
  font-size: 0.66rem;
  color: #969daa;
  line-height: 1.4;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

// 本地时间：等宽数字，避免分钟跳动时宽度抖动
.location-bar__time {
  flex: none;
  padding: 0 0.22rem;
  border-radius: 0.24rem;
  background: #f4f6f9;
  color: #6b7280;
  font-size: 0.6rem;
  line-height: 1.6;
  font-variant-numeric: tabular-nums;
}

.location-bar__switch {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 0.05rem;
  height: 0.92rem;
  padding: 0 0.34rem;
  border: 0;
  border-radius: 999px;
  background: #f5f6f8;
  color: #626b7a;
  font-size: 0.64rem;
  line-height: 1;
  cursor: pointer;

  &:active {
    background: #eceef2;
  }
}

.loc-popup {
  display: flex;
  flex-direction: column;
  padding-bottom: env(safe-area-inset-bottom);
  background: #fff;
}

.loc-popup__head {
  position: relative;
  padding: 0.85rem 0.8rem 0.5rem;
  text-align: center;
}

.loc-popup__title {
  font-size: 0.94rem;
  font-weight: 700;
  color: #21242b;
}

.loc-popup__close {
  position: absolute;
  top: 0.85rem;
  right: 0.85rem;
  color: #9aa1ad;
}

.loc-current {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  margin: 0.2rem 0.8rem 0.6rem;
  padding: 0.55rem 0.6rem 0.55rem 0.7rem;
  border-radius: 0.7rem;
  background: linear-gradient(135deg, rgba(255, 139, 92, 0.1) 0%, rgba(238, 91, 63, 0.06) 100%);
  border: 1px solid rgba(238, 91, 63, 0.16);
}

.loc-current__info {
  flex: 1;
  min-width: 0;
}

.loc-current__city {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  font-size: 0.92rem;
  font-weight: 700;
  color: #21242b;
  line-height: 1.4;
}

.loc-current__badge {
  flex: none;
  padding: 0 0.24rem;
  border-radius: 0.24rem;
  background: rgba(238, 91, 63, 0.12);
  color: #ee5b3f;
  font-size: 0.58rem;
  font-weight: 600;
  line-height: 1.5;
}

.loc-current__hint {
  margin-top: 0.1rem;
  font-size: 0.64rem;
  color: #98a0ad;
  line-height: 1.4;
}

.loc-current__btn {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 0.15rem;
  height: 1.15rem;
  padding: 0 0.5rem;
  border: 0;
  border-radius: 999px;
  background: #fff;
  color: #ee5b3f;
  font-size: 0.7rem;
  font-weight: 600;
  box-shadow: 0 2px 8px rgba(238, 91, 63, 0.14);
  cursor: pointer;

  &:disabled {
    color: #c3c9d2;
    box-shadow: none;
  }
}

.loc-section {
  padding: 0.2rem 0.8rem 0.4rem;

  &__title {
    margin-bottom: 0.34rem;
    font-size: 0.74rem;
    font-weight: 600;
    color: #6b7280;
  }

  &--scroll {
    flex: 1;
    overflow-y: auto;
    padding-bottom: 0.6rem;
  }
}

.loc-group {
  margin-bottom: 0.42rem;

  &__name {
    margin-bottom: 0.24rem;
    font-size: 0.64rem;
    color: #a3aab6;
  }
}

.loc-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.28rem;
}

.loc-chip {
  height: 1.3rem;
  padding: 0 0.42rem;
  border: 1px solid #eef0f3;
  border-radius: 0.4rem;
  background: #f7f8fa;
  color: #4b5563;
  font-size: 0.72rem;
  line-height: 1;
  cursor: pointer;

  &--sm {
    height: 1.18rem;
    padding: 0 0.34rem;
    font-size: 0.68rem;
  }

  &.is-active {
    border-color: transparent;
    background: linear-gradient(135deg, #ff8b5c 0%, #ee5b3f 100%);
    color: #fff;
    font-weight: 600;
    box-shadow: 0 3px 10px rgba(238, 91, 63, 0.24);
  }
}

.loc-note {
  margin: 0.3rem 0 0;
  font-size: 0.6rem;
  color: #b0b6c0;
  line-height: 1.5;
}
</style>
