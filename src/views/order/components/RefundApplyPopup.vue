<template>
  <van-popup
      :show="show"
      position="bottom"
      round
      teleport="body"
      :style="{ maxHeight: '82vh' }"
      @update:show="onUpdateShow"
  >
    <div class="refund-popup">
      <div class="popup-header">
        <span class="title">申请退款</span>
        <van-icon name="cross" class="close" @click="onUpdateShow(false)"/>
      </div>

      <div class="popup-body">
        <!-- 订单商品 -->
        <div class="order-preview">
          <div class="preview-cover">
            <img :src="coverUrl" alt=""/>
          </div>
          <div class="preview-info">
            <div class="preview-name">{{ productName }}</div>
            <div class="preview-amount">
              退款金额
              <span>¥{{ refundAmount }}</span>
            </div>
          </div>
        </div>

        <!-- 退款原因 -->
        <div class="section-title">退款原因</div>
        <van-radio-group v-model="reason">
          <div class="reason-list">
            <div
                v-for="item in REFUND_REASONS"
                :key="item"
                class="reason-item"
                :class="{ active: reason === item }"
                @click="reason = item"
            >
              <span class="reason-text">{{ item }}</span>
              <van-radio :name="item" checked-color="#ff4444"/>
            </div>
          </div>
        </van-radio-group>

        <!-- 补充说明 -->
        <div class="section-title">
          补充说明
          <span class="optional">（选填）</span>
        </div>
        <van-field
            v-model="remark"
            type="textarea"
            rows="2"
            autosize
            maxlength="100"
            show-word-limit
            placeholder="补充说明有助于更快处理退款"
            class="remark-field"
        />

        <div class="tips">
          提交后商家将在 1-3 个工作日内处理，退款将按原支付渠道退回，到账时间以银行或支付平台为准。
        </div>
      </div>

      <div class="popup-footer">
        <van-button round class="btn-cancel" @click="onUpdateShow(false)">取消</van-button>
        <van-button
            round
            type="primary"
            color="#ff4444"
            class="btn-submit"
            :loading="submitLoading"
            :disabled="submitLoading"
            @click="handleSubmit"
        >提交申请
        </van-button>
      </div>
    </div>
  </van-popup>
</template>

<script setup lang="ts">
import {computed, ref, watch} from "vue";
import {showToast} from "vant";
import defaultCover from "@/assets/images/vip.png";
import type {OrderDTO} from "@/models/order.ts";

const props = withDefaults(defineProps<{
  show: boolean;
  order?: OrderDTO | null;
  submitLoading?: boolean;
}>(), {
  order: null,
  submitLoading: false,
});

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'submit', payload: { refundReason: string; refundRemark?: string }): void;
}>();

/** 可选退款原因 */
const REFUND_REASONS = [
  '不想要了',
  '购买错误 / 重复购买',
  '内容与描述不符',
  '服务未按约定提供',
  '其他原因',
];

const reason = ref<string>(REFUND_REASONS[0]);
const remark = ref('');

// 每次打开重置表单，避免上次填写内容残留
watch(
    () => props.show,
    (visible) => {
      if (visible) {
        reason.value = REFUND_REASONS[0];
        remark.value = '';
      }
    }
);

const coverUrl = computed(() => props.order?.items?.[0]?.skuImgUrl || props.order?.orderImgUrl || defaultCover);

const productName = computed(() => {
  const order = props.order;
  if (!order) return '订单商品';
  return order.items?.[0]?.skuName || order.productName || '订单商品';
});

/** 可退金额：优先实付金额 */
const refundAmount = computed(() => {
  const order = props.order;
  if (!order) return '0.00';
  return order.amountPaid || order.amountTotal || '0.00';
});

const onUpdateShow = (visible: boolean) => {
  emit('update:show', visible);
};

const handleSubmit = () => {
  if (!reason.value) {
    showToast('请选择退款原因');
    return;
  }
  emit('submit', {
    refundReason: reason.value,
    refundRemark: remark.value?.trim() || undefined,
  });
};
</script>

<style scoped lang="scss">
.refund-popup {
  display: flex;
  flex-direction: column;
  max-height: 82vh;
  background: #f5f6f8;
  padding-bottom: env(safe-area-inset-bottom);

  .popup-header {
    position: relative;
    flex: none;
    padding: 16px;
    background: #fff;
    text-align: center;
    border-bottom: 1px solid #f2f2f2;

    .title {
      font-size: 16px;
      font-weight: 600;
      color: #1a1a1a;
    }

    .close {
      position: absolute;
      right: 14px;
      top: 18px;
      font-size: 16px;
      color: #999;
      cursor: pointer;
    }
  }

  .popup-body {
    flex: 1;
    overflow-y: auto;
    padding: 12px;
  }

  .order-preview {
    display: flex;
    align-items: center;
    padding: 12px;
    background: #fff;
    border-radius: 14px;
    margin-bottom: 12px;

    .preview-cover {
      flex: none;
      width: 52px;
      height: 52px;
      margin-right: 10px;
      border-radius: 10px;
      overflow: hidden;
      background: #f7f8fa;

      img {
        display: block;
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
    }

    .preview-info {
      flex: 1;
      min-width: 0;

      .preview-name {
        font-size: 13px;
        font-weight: 500;
        color: #1a1a1a;
        line-height: 1.4;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
      }

      .preview-amount {
        margin-top: 6px;
        font-size: 12px;
        color: #999;

        span {
          margin-left: 4px;
          font-size: 16px;
          font-weight: 700;
          color: #ff4444;
        }
      }
    }
  }

  .section-title {
    margin: 12px 2px 8px;
    font-size: 13px;
    font-weight: 600;
    color: #1a1a1a;

    .optional {
      font-weight: 400;
      color: #999;
    }
  }

  .reason-list {
    background: #fff;
    border-radius: 14px;
    overflow: hidden;

    .reason-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px 14px;
      cursor: pointer;

      & + .reason-item {
        border-top: 1px solid #f7f7f7;
      }

      .reason-text {
        font-size: 13px;
        color: #333;
      }
    }
  }

  .remark-field {
    border-radius: 14px;
    overflow: hidden;
  }

  .tips {
    margin: 12px 2px 4px;
    font-size: 11px;
    line-height: 1.6;
    color: #999;
  }

  .popup-footer {
    flex: none;
    display: flex;
    gap: 12px;
    padding: 12px 12px 16px;
    background: #fff;
    border-top: 1px solid #f2f2f2;

    .van-button {
      flex: 1;
      height: 40px;
    }

    .btn-cancel {
      flex: 0 0 34%;
      border-color: #e5e6eb;
      color: #666;
    }
  }
}
</style>
