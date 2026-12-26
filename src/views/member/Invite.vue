<template>
  <div class="member-invite">
    <HeaderTop go-back="true" head-title="邀请好友" go-back-fallback="/member"/>

    <!-- 邀请码主卡 -->
    <section class="invite-hero">
      <span class="invite-hero__glow"/>
      <div class="invite-hero__main">
        <p class="invite-hero__title">邀请好友加入，一起领福利</p>
        <p class="invite-hero__sub">好友通过你的邀请码注册成功后，即可获得对应奖励</p>
        <div class="invite-code-row">
          <span class="invite-code-row__code">{{ inviteCode || '—' }}</span>
          <button type="button" class="invite-code-row__btn" @click="copyCode">复制邀请码</button>
        </div>
        <button type="button" class="invite-hero__link" @click="copyLink">复制邀请链接</button>
      </div>
    </section>

    <!-- 奖励概览 -->
    <section class="invite-stats">
      <div class="invite-stat">
        <p class="invite-stat__num">{{ summary.totalCount ?? 0 }}</p>
        <p class="invite-stat__label">已邀请</p>
      </div>
      <div class="invite-stat">
        <p class="invite-stat__num">{{ totalPoints }}</p>
        <p class="invite-stat__label">累计积分</p>
      </div>
      <div class="invite-stat">
        <p class="invite-stat__num">{{ totalVipDays }}</p>
        <p class="invite-stat__label">累计会员天数</p>
      </div>
    </section>

    <h3 class="invite-section-title">邀请记录</h3>
    <van-pull-refresh v-model="refreshing" @refresh="reload">
      <van-list
          v-model:loading="loading"
          :finished="finished"
          finished-text="没有更多了"
          @load="loadList"
      >
        <div class="invite-list">
          <div v-for="item in records" :key="item.inviteeId" class="invite-item">
            <div class="invite-item__body">
              <p class="invite-item__title">好友 #{{ item.inviteeId }}</p>
              <p class="invite-item__date">{{ item.createTime || '—' }}</p>
            </div>
            <span class="invite-item__reward">{{ rewardText(item) }}</span>
            <span class="invite-item__status" :class="item.rewardStatus === 1 ? 'is-done' : 'is-pending'">
              {{ item.rewardStatus === 1 ? '已发放' : '待发放' }}
            </span>
          </div>
          <van-empty v-if="finished && !records.length" image="default" description="还没有邀请记录，快把邀请链接发给好友吧"/>
        </div>
      </van-list>
    </van-pull-refresh>
  </div>
</template>

<script setup lang="ts">
import {computed, onMounted, ref} from 'vue'
import {showToast} from 'vant'
import HeaderTop from '@/components/layout/header/HeaderTop.vue'
import {useMyInviteCode, useInviteSummary, type InviteRecord} from '@/api/member/growth_invite_api.ts'

const inviteCode = ref('')
const records = ref<InviteRecord[]>([])
const loading = ref(false)
const finished = ref(false)
const refreshing = ref(false)

const summary = ref<{totalCount?: number, records?: InviteRecord[]}>({})

const totalPoints = computed(() =>
  records.value.reduce((sum, r) => sum + Number(r.rewardPoints || 0), 0),
)
const totalVipDays = computed(() =>
  records.value.reduce((sum, r) => sum + Number(r.rewardVipDays || 0), 0),
)

const rewardText = (item: InviteRecord) => {
  const parts: string[] = []
  if (Number(item.rewardPoints || 0) > 0) parts.push(`${item.rewardPoints} 积分`)
  if (Number(item.rewardVipDays || 0) > 0) parts.push(`${item.rewardVipDays} 天会员`)
  return parts.length ? parts.join(' + ') : '待结算'
}

const inviteLink = () => `${window.location.origin}${window.location.pathname}#/login?inviteCode=${encodeURIComponent(inviteCode.value)}`

const copyText = async (text: string, tip: string) => {
  if (!text) {
    showToast('邀请码尚未生成')
    return
  }
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text)
    } else {
      const input = document.createElement('input')
      input.value = text
      document.body.appendChild(input)
      input.select()
      document.execCommand('copy')
      document.body.removeChild(input)
    }
    showToast(tip)
  } catch (e) {
    showToast('复制失败，请手动复制')
  }
}

const copyCode = () => copyText(inviteCode.value, '邀请码已复制')
const copyLink = () => copyText(inviteLink(), '邀请链接已复制')

const loadList = async () => {
  try {
    const [codeRes, summaryRes] = await Promise.all([useMyInviteCode(), useInviteSummary()])
    inviteCode.value = codeRes?.data?.inviteCode || ''
    summary.value = summaryRes?.data || {}
    records.value = Array.isArray(summary.value.records) ? summary.value.records : []
    finished.value = true
  } catch (e) {
    finished.value = true
    showToast('邀请信息加载失败')
  } finally {
    loading.value = false
    refreshing.value = false
  }
}

const reload = () => {
  finished.value = false
  loading.value = true
  loadList()
}

onMounted(loadList)
</script>

<style scoped lang="scss">
.member-invite {
  min-height: 100vh;
  background: #f7f8fa;
  padding-bottom: 1.2rem;
}

.invite-hero {
  position: relative;
  display: flex;
  align-items: center;
  margin: 0.5rem 0.6rem 0;
  padding: 1rem 0.9rem;
  border-radius: 0.9rem;
  overflow: hidden;
  color: #fff;
  background: $brand-hero;

  &__glow {
    position: absolute;
    top: -2.6rem;
    right: -1.8rem;
    width: 6rem;
    height: 6rem;
    border-radius: 50%;
    background: radial-gradient(circle, rgba(255, 255, 255, 0.22) 0%, transparent 70%);
  }

  &__main {
    position: relative;
    flex: 1;
    min-width: 0;
  }

  &__title {
    margin: 0;
    font-size: 0.92rem;
    font-weight: 700;
  }

  &__sub {
    margin: 0.25rem 0 0;
    font-size: 0.58rem;
    opacity: 0.88;
  }
}

.invite-code-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-top: 0.7rem;

  &__code {
    flex: 1;
    padding: 0.45rem 0.6rem;
    border-radius: 0.5rem;
    background: rgba(255, 255, 255, 0.18);
    font-size: 0.86rem;
    font-weight: 700;
    letter-spacing: 0.08rem;
  }

  &__btn {
    flex: none;
    height: 1.7rem;
    padding: 0 0.7rem;
    border: 1px solid rgba(255, 255, 255, 0.7);
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.16);
    color: #fff;
    font-size: 0.62rem;
  }
}

.invite-hero__link {
  margin-top: 0.55rem;
  padding: 0;
  border: 0;
  background: transparent;
  color: #fff;
  font-size: 0.6rem;
  text-decoration: underline;
}

.invite-stats {
  display: flex;
  margin: 0.5rem 0.6rem 0;
  padding: 0.7rem 0;
  border-radius: 0.8rem;
  background: #fff;
  box-shadow: 0 2px 8px rgba(20, 40, 70, 0.05);
}

.invite-stat {
  flex: 1;
  text-align: center;

  &__num {
    margin: 0;
    font-size: 0.92rem;
    font-weight: 700;
    color: #1f2329;
  }

  &__label {
    margin: 0.15rem 0 0;
    font-size: 0.55rem;
    color: #8a8f99;
  }
}

.invite-section-title {
  margin: 0.8rem 0.8rem 0.2rem;
  font-size: 0.74rem;
  font-weight: 700;
  color: #1f2329;
}

.invite-list {
  padding: 0.35rem 0.8rem 0;
}

.invite-item {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  padding: 0.7rem;
  margin-bottom: 0.55rem;
  background: #fff;
  border-radius: 0.7rem;

  &__body {
    flex: 1;
    min-width: 0;
  }

  &__title {
    margin: 0;
    font-size: 0.78rem;
    font-weight: 600;
    color: #1f2329;
  }

  &__date {
    margin: 0.15rem 0 0;
    font-size: 0.62rem;
    color: #8a8f99;
  }

  &__reward {
    flex: none;
    font-size: 0.72rem;
    font-weight: 600;
    color: #c0571a;
  }

  &__status {
    flex: none;
    padding: 0.1rem 0.4rem;
    border-radius: 0.5rem;
    font-size: 0.6rem;

    &.is-done {
      color: #168a5c;
      background: #e6f6ee;
    }

    &.is-pending {
      color: #8a8f99;
      background: #f2f3f5;
    }
  }
}
</style>
