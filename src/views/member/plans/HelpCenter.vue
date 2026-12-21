<template>
  <div class="help-center-container">
    <div class="help-center-head">
      <h3 class="help-center-title">帮助中心</h3>
      <button type="button" class="help-center-more" @click="goServiceCenter">
        全部问题
        <van-icon name="arrow" size="11"/>
      </button>
    </div>

    <!-- 会员/付费类问题：只放与这一页决策相关的条目，避免把整个 FAQ 库搬进来 -->
    <van-collapse v-if="faqs.length" v-model="activeFaq" accordion class="help-faq">
      <van-collapse-item
          v-for="faq in faqs"
          :key="faq.id"
          :name="faq.id"
          :title="faq.question"
      >
        <p class="help-faq__answer">{{ faq.answer }}</p>
      </van-collapse-item>
    </van-collapse>

    <!-- 联系客服：付费链路走不通时用户必须先找到人，不能只留一个标题 -->
    <section class="help-service">
      <div class="help-service__main">
        <p class="help-service__title">没找到答案？联系在线客服</p>
        <p class="help-service__desc">{{ SERVICE_CONTACT.replyTip }} · {{ SERVICE_CONTACT.workTime }}</p>
        <p class="help-service__phone">
          <van-icon name="phone-o" size="12"/>
          {{ SERVICE_CONTACT.hotline }}
        </p>
      </div>
      <div class="help-service__actions">
        <button type="button" class="help-service__btn" @click="onCopyHotline">复制热线</button>
        <button type="button" class="help-service__btn help-service__btn--primary" @click="openChat">在线客服</button>
      </div>
    </section>

    <p class="help-service__mail">邮箱：{{ SERVICE_CONTACT.email }}（24 小时内回复）</p>

    <!-- 服务中心进线：不带订单/专辑上下文，由 AI 先应答，需要时转人工 -->
    <CustomerChatPopup v-model:show="showChat" entry-source="vip_plan"/>
  </div>
</template>

<script setup lang="ts">
import {ref} from 'vue'
import {useRouter} from 'vue-router'
import {Collapse as VanCollapse, CollapseItem as VanCollapseItem, showToast} from 'vant'
import CustomerChatPopup from '@/views/order/components/CustomerChatPopup.vue'
import {SERVICE_CONTACT, SERVICE_FAQ} from '@/constants/service_center.ts'
import {Pages} from '@/router/pages.ts'

const router = useRouter()
const showChat = ref(false)
const activeFaq = ref<number | null>(null)

/**
 * 会员购买页只相关问题：会员权益、续费、到账、退款。
 * 从统一 FAQ 库里挑「会员与权益 / 支付与退款」两类，条数控制在 5 条，
 * 再多会把这个页面撑成长文档，反而找不到重点。
 */
const faqs = SERVICE_FAQ
    .filter((item) => item.category === 'vip' || item.category === 'pay')
    .slice(0, 5)

const goServiceCenter = () => {
  router.push({name: Pages.serviceCenter})
}

const openChat = () => {
  showChat.value = true
}

const onCopyHotline = async () => {
  try {
    await navigator.clipboard.writeText(SERVICE_CONTACT.hotline)
    showToast('客服热线已复制')
  } catch (e) {
    showToast(`客服热线：${SERVICE_CONTACT.hotline}`)
  }
}
</script>

<style scoped lang="scss">
.help-center-container {
  margin-top: 0.75rem;
  padding: 0.7rem 0.7rem 0.75rem;
  border-radius: 0.75rem;
  background: var(--module-bg, #fff);
}

.help-center-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.2rem;

  .help-center-title {
    margin: 0;
    color: var(--text, #333);
    font-size: 0.78rem;
    font-weight: 600;
  }

  .help-center-more {
    display: flex;
    align-items: center;
    gap: 0.1rem;
    padding: 0;
    border: none;
    background: transparent;
    color: var(--text-secondary, #999);
    font-size: 0.6rem;

    &:active {
      opacity: 0.7;
    }
  }
}

.help-faq {
  :deep(.van-cell) {
    padding-left: 0;
    padding-right: 0;
  }

  :deep(.van-collapse-item__title) {
    color: var(--text, #333);
    font-size: 0.7rem;
    line-height: 1.45;
  }

  :deep(.van-hairline--top-bottom::after) {
    border: none;
  }

  &__answer {
    margin: 0;
    color: var(--text-secondary, #666);
    font-size: 0.66rem;
    line-height: 1.6;
    text-align: left;
  }
}

.help-service {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  margin-top: 0.65rem;
  padding: 0.7rem 0.7rem;
  border-radius: 0.65rem;
  background: linear-gradient(135deg, #fff4ef 0%, #fdf1ec 100%);
  border: 1px solid rgba(238, 91, 63, 0.12);

  &__main {
    flex: 1;
    min-width: 0;
  }

  &__title {
    margin: 0;
    color: #1f2329;
    font-size: 0.7rem;
    font-weight: 600;
  }

  &__desc {
    margin: 0.2rem 0 0;
    color: #8b9199;
    font-size: 0.56rem;
    line-height: 1.4;
  }

  &__phone {
    display: flex;
    align-items: center;
    gap: 0.15rem;
    margin: 0.2rem 0 0;
    color: #b93a24;
    font-size: 0.66rem;
    font-weight: 600;
    letter-spacing: 0.02em;
  }

  &__actions {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
    flex: none;
  }

  &__btn {
    height: 1.5rem;
    padding: 0 0.55rem;
    border: 1px solid rgba(238, 91, 63, 0.4);
    border-radius: 999px;
    background: transparent;
    color: #b93a24;
    font-size: 0.58rem;
    line-height: 1;
    white-space: nowrap;

    &:active {
      opacity: 0.75;
    }

    &--primary {
      border-color: transparent;
      background: linear-gradient(135deg, #ff7a45 0%, #ee5b3f 100%);
      color: #fff;
      font-weight: 600;
    }
  }

  &__mail {
    margin: 0.5rem 0 0;
    color: var(--text-secondary, #a0a4ab);
    font-size: 0.54rem;
    text-align: center;
  }
}
</style>
