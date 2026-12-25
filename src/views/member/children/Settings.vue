<template>
  <div class="settings-page">
    <HeaderTop head-title="设置" go-back="true" go-back-url="/member"/>

    <!-- 通用 -->
    <section class="group-title">通用</section>
    <section class="group">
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
      <div class="row" @click="router.push('/member/info')">
        <span class="row__label"><van-icon name="user-o" class="row__icon"/>账号与安全</span>
        <div class="row__value"><van-icon name="arrow" class="row__arrow"/></div>
      </div>
    </section>

    <p class="settings-tip">清理缓存仅清除可重建的临时数据，不会退出登录，也不会删除已下载的离线音频。</p>
  </div>
</template>

<script setup lang="ts">
import {computed, onMounted, ref} from 'vue'
import {useRouter} from 'vue-router'
import {showConfirmDialog, showToast} from 'vant'
import HeaderTop from '@/components/layout/header/HeaderTop.vue'
import {formatSize} from '@/utils/offline_cache'
// resolveJsonModule 已开启，直接取工程版本号作为关于页展示版本
import pkg from '../../../../package.json'

const router = useRouter()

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

onMounted(refreshSize)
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

.settings-tip {
  margin: 0.8rem 0.5rem 0;
  font-size: 11.5px;
  line-height: 1.7;
  color: #a3aab6;
}
</style>
