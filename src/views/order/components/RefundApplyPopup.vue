<template>
  <van-popup
      :show="show"
      position="bottom"
      round
      teleport="body"
      :style="{ maxHeight: '86vh' }"
      @update:show="onUpdateShow"
  >
    <div class="refund-popup">
      <div class="popup-header">
        <span class="title">{{ headerTitle }}</span>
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
              {{ isReward ? '申诉金额' : '退款金额' }}
              <span>¥{{ refundAmount }}</span>
            </div>
          </div>
        </div>

        <!-- 合规提示：先把规则讲清楚，避免用户提交后才知道默认不退 -->
        <div v-if="isReward" class="compliance-tip">
          <div class="tip-title">打赏款默认不支持退款</div>
          <div class="tip-desc">
            打赏属于已完成的消费行为。仅未成年人误消费、主播诱导欺诈、误操作、低俗违规内容等情形可申诉，
            需上传举证材料，平台将在 1-3 个工作日内审核并反馈结论。
          </div>
        </div>

        <!-- 会员是即时生效的虚拟权益，退款口径与实物/内容商品不同，必须提前告知后果 -->
        <div v-else-if="isVip" class="compliance-tip">
          <div class="tip-title">会员为即时生效的虚拟权益</div>
          <div class="tip-desc">
            退款成功后会员权益<b>立即失效</b>；若只退部分金额，剩余权益按退款金额比例折算，折到的时间一到即失效。
            权益已被大量使用的一般不支持退款，如只是不想续费，建议先关闭自动续费，无需退款。
          </div>
        </div>

        <!-- 退款原因：打赏走合规分类，其它商品沿用原口径 -->
        <div class="section-title">
          {{ isReward ? '申诉原因' : '退款原因' }}
          <span v-if="isReward" class="optional">（必选）</span>
        </div>

        <div v-if="isReward" class="reason-list">
          <div
              v-for="item in REWARD_REASONS"
              :key="item.code"
              class="reason-item reason-item--rich"
              :class="{ active: reasonCode === item.code }"
              @click="selectReason(item.code)"
          >
            <div class="reason-main">
              <div class="reason-text">{{ item.text }}</div>
              <div class="reason-sub">{{ item.desc }}</div>
            </div>
            <van-radio :name="item.code" :model-value="reasonCode" checked-color="#ee5b3f"/>
          </div>
        </div>

        <van-radio-group v-else v-model="legacyReason">
          <div class="reason-list">
            <div
                v-for="item in REFUND_REASONS"
                :key="item"
                class="reason-item"
                :class="{ active: legacyReason === item }"
                @click="legacyReason = item"
            >
              <span class="reason-text">{{ item }}</span>
              <van-radio :name="item" checked-color="#ee5b3f"/>
            </div>
          </div>
        </van-radio-group>

        <!-- 未成年人：必须能核验监护人，否则运营无法判断 -->
        <template v-if="isReward && reasonCode === 'MINOR'">
          <div class="section-title">
            监护人信息
            <span class="optional">（用于回访核验）</span>
          </div>
          <div class="form-card">
            <van-field v-model="guardianName" label="监护人姓名" placeholder="请填写监护人真实姓名" maxlength="20"/>
            <van-field v-model="guardianContact" label="联系电话" type="tel" placeholder="请填写可回访的手机号" maxlength="11"/>
            <div class="relation-row">
              <span class="relation-label">监护关系</span>
              <div class="relation-options">
                <span
                    v-for="item in GUARDIAN_RELATIONS"
                    :key="item.value"
                    class="relation-chip"
                    :class="{ active: guardianRelation === item.value }"
                    @click="guardianRelation = item.value"
                >{{ item.label }}</span>
              </div>
            </div>
          </div>
        </template>

        <!-- 举证材料 -->
        <div class="section-title">
          举证材料
          <span class="optional">{{ evidenceRequired ? '（必填）' : '（选填）' }}</span>
        </div>
        <div class="evidence-card">
          <van-uploader
              v-model="fileList"
              :max-count="6"
              :after-read="afterRead"
              :before-delete="beforeDelete"
              accept="image/*"
              multiple
          />
          <div class="evidence-tip">
            {{ evidenceTip }}
          </div>
        </div>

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
            :placeholder="isReward ? '例如：孩子 12 岁，趁家长不在时用手机打赏；或主播承诺内容与实际不符' : '补充说明有助于更快处理退款'"
            class="remark-field"
        />

        <div class="tips">
          {{ isReward
              ? '提交后平台将核对举证材料与账号实名信息，结论与依据会记录在「售后详情」中，退款按原支付渠道退回。'
              : isVip
                  ? '提交后由平台客服在 1-3 个工作日内审核（会员无商家，由平台直接处理）。退款成功后会员权益立即失效，退款按原支付渠道退回，到账时间以银行或支付平台为准。'
                  : '提交后平台客服将在 1-3 个工作日内处理，退款将按原支付渠道退回，到账时间以银行或支付平台为准。' }}
        </div>
      </div>

      <div class="popup-footer">
        <van-button round class="btn-cancel" @click="onUpdateShow(false)">取消</van-button>
        <van-button
            round
            type="primary"
            color="#ee5b3f"
            class="btn-submit"
            :loading="submitLoading"
            :disabled="submitLoading"
            @click="handleSubmit"
        >{{ submitText }}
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
import {useUploadDynamicImage} from "@/api/creation/center_tabs_api.ts";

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
  (e: 'submit', payload: {
    refundReason: string;
    refundRemark?: string;
    reasonCode?: string;
    minorFlag?: number;
    guardianName?: string;
    guardianRelation?: string;
    guardianContact?: string;
    evidenceUrls?: string;
  }): void;
}>();

/** 通用商品订单的原有退款原因口径，保持不变 */
const REFUND_REASONS = [
  '不想要了',
  '购买错误 / 重复购买',
  '内容与描述不符',
  '服务未按约定提供',
  '其他原因',
];

/**
 * 打赏申诉原因分类：与服务端 AfterSaleReasonEnums 一一对应。
 * desc 写"需要什么材料"，用户选之前就知道要准备什么，减少来回补交。
 */
const REWARD_REASONS = [
  {code: 'MINOR', text: '未成年人误消费', desc: '需监护人信息 + 监护关系证明（户口本/出生证明）'},
  {code: 'INDUCE', text: '主播诱导或欺诈', desc: '需聊天记录、直播回放等截图'},
  {code: 'MISTAKE', text: '误操作 / 重复打赏', desc: '如误触、重复下单，可附扣款记录'},
  {code: 'VULGAR', text: '低俗或违规内容', desc: '需截图举证具体内容'},
  {code: 'OTHER', text: '其他原因', desc: '请在下方向平台说明具体情况'},
];

const GUARDIAN_RELATIONS = [
  {value: 'FATHER', label: '父亲'},
  {value: 'MOTHER', label: '母亲'},
  {value: 'GUARDIAN', label: '其他监护人'},
];

const legacyReason = ref<string>(REFUND_REASONS[0]);
const reasonCode = ref<string>('');
const remark = ref('');
const guardianName = ref('');
const guardianContact = ref('');
const guardianRelation = ref<string>('');

/** van-uploader 的文件项，成功上传后回调里带 url */
const fileList = ref<any[]>([]);

const isReward = computed(() => props.order?.orderType === 'CONTENT_REWARD');

/**
 * 会员类订单（购买会员 / 会员续费）。
 * 历史数据里 VIP、MEMBERSHIP_OPEN、MEMBERSHIP_RENEW 三种写法并存，统一按会员处理。
 */
const isVip = computed(() => ['VIP', 'MEMBERSHIP_OPEN', 'MEMBERSHIP_RENEW']
    .includes(String((props.order as any)?.orderType || '').toUpperCase()));

/** 弹窗标题：会员单是"退款+取消权益"，不能只写"申请退款"误导用户 */
const headerTitle = computed(() => {
  if (isReward.value) return '打赏退款申诉';
  if (isVip.value) return '会员退款';
  return '申请退款';
});

/** 提交按钮文案：会员单强调会失去权益 */
const submitText = computed(() => {
  if (isReward.value) return '提交申诉';
  if (isVip.value) return '提交退款申请';
  return '提交申请';
});

/** 需要举证的分类：未成年、诱导欺诈、低俗违规 */
const evidenceRequired = computed(() => ['MINOR', 'INDUCE', 'VULGAR'].includes(reasonCode.value));

const evidenceTip = computed(() => {
  if (!isReward.value) return '如有需要可上传截图，最多 6 张';
  if (reasonCode.value === 'MINOR') return '必传：监护关系证明 + 打赏扣款记录，最多 6 张';
  if (reasonCode.value === 'INDUCE') return '必传：聊天记录或直播录屏截图，最多 6 张';
  if (reasonCode.value === 'VULGAR') return '必传：能体现违规内容的截图，最多 6 张';
  return '可上传扣款记录、聊天记录等截图，最多 6 张';
});

// 每次打开重置表单，避免上次填写内容残留
watch(
    () => props.show,
    (visible) => {
      if (visible) {
        legacyReason.value = REFUND_REASONS[0];
        reasonCode.value = '';
        remark.value = '';
        guardianName.value = '';
        guardianContact.value = '';
        guardianRelation.value = '';
        fileList.value = [];
      }
    }
);

const coverUrl = computed(() => {
  const order: any = props.order;
  return order?.items?.[0]?.skuImgUrl || order?.orderImgUrl || defaultCover;
});

const productName = computed(() => {
  const order: any = props.order;
  if (!order) return '订单商品';
  return order.items?.[0]?.skuName || order.productName || '订单商品';
});

/** 可退金额：优先实付金额 */
const refundAmount = computed(() => {
  const order: any = props.order;
  if (!order) return '0.00';
  return order.amountPaid || order.amountTotal || '0.00';
});

/** 切换分类时清掉与上一种分类强相关的监护人信息，避免脏数据提交 */
const selectReason = (code: string) => {
  reasonCode.value = code;
  if (code !== 'MINOR') {
    guardianName.value = '';
    guardianContact.value = '';
    guardianRelation.value = '';
  }
};

const onUpdateShow = (visible: boolean) => {
  emit('update:show', visible);
};

/**
 * 上传举证图片。
 * 复用创作中心已验证的图片上传接口（member 级鉴权），拿到 URL 后写回文件项，
 * 提交时再按逗号拼接给服务端；单张失败只提示不阻塞其它图片。
 */
const afterRead = async (item: any) => {
  const raw = item.file as File;
  if (!raw) return;
  if (!raw.type.startsWith('image/')) {
    showToast('请上传图片文件');
    item.status = 'failed';
    return;
  }
  if (raw.size > 5 * 1024 * 1024) {
    showToast('单张图片不能超过 5MB');
    item.status = 'failed';
    return;
  }
  item.status = 'uploading';
  item.message = '上传中';
  try {
    const formData = new FormData();
    formData.append('file', raw);
    const res = await useUploadDynamicImage(formData);
    if (Number(res?.code) !== 200 || !res.data) {
      item.status = 'failed';
      item.message = '上传失败';
      showToast(res?.message || '图片上传失败');
      return;
    }
    item.url = res.data;
    item.status = 'done';
    item.message = '';
  } catch (e: any) {
    item.status = 'failed';
    item.message = '上传失败';
    showToast(e?.message || '图片上传失败');
  }
};

/** 删除前清掉上传态，避免残留 failed 项被当成有效材料 */
const beforeDelete = (item: any) => {
  item.status = 'done';
  return true;
};

const uploadedUrls = computed(() => fileList.value
    .filter((item) => item.status === 'done' && item.url)
    .map((item) => item.url as string));

const handleSubmit = () => {
  if (isReward.value) {
    if (!reasonCode.value) {
      showToast('请选择申诉原因');
      return;
    }
    if (evidenceRequired.value && uploadedUrls.value.length === 0) {
      showToast('该原因需要上传举证材料');
      return;
    }
    if (reasonCode.value === 'MINOR') {
      if (!guardianName.value.trim()) {
        showToast('请填写监护人姓名');
        return;
      }
      if (!/^1\d{10}$/.test(guardianContact.value.trim())) {
        showToast('请填写正确的监护人手机号');
        return;
      }
      if (!guardianRelation.value) {
        showToast('请选择监护关系');
        return;
      }
    }
    const reasonText = REWARD_REASONS.find((item) => item.code === reasonCode.value)?.text || '打赏退款申诉';
    emit('submit', {
      refundReason: reasonText,
      refundRemark: remark.value?.trim() || undefined,
      reasonCode: reasonCode.value,
      minorFlag: reasonCode.value === 'MINOR' ? 1 : 0,
      guardianName: reasonCode.value === 'MINOR' ? guardianName.value.trim() : undefined,
      guardianRelation: reasonCode.value === 'MINOR' ? guardianRelation.value : undefined,
      guardianContact: reasonCode.value === 'MINOR' ? guardianContact.value.trim() : undefined,
      evidenceUrls: uploadedUrls.value.length ? uploadedUrls.value.join(',') : undefined,
    });
    return;
  }

  if (!legacyReason.value) {
    showToast('请选择退款原因');
    return;
  }
  emit('submit', {
    refundReason: legacyReason.value,
    refundRemark: remark.value?.trim() || undefined,
    evidenceUrls: uploadedUrls.value.length ? uploadedUrls.value.join(',') : undefined,
  });
};
</script>

<style scoped lang="scss">
.refund-popup {
  display: flex;
  flex-direction: column;
  max-height: 86vh;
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
          color: #ee5b3f;
        }
      }
    }
  }

  // 合规提示：浅暖底 + 左侧细色条，信息层级明确又不喧宾夺主
  .compliance-tip {
    margin-bottom: 12px;
    padding: 11px 12px 11px 14px;
    border-radius: 12px;
    background: #fff8f2;
    border-left: 3px solid #ee5b3f;

    .tip-title {
      font-size: 13px;
      font-weight: 600;
      color: #b5431f;
    }

    .tip-desc {
      margin-top: 5px;
      font-size: 11.5px;
      line-height: 1.65;
      color: #8a6a56;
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

      &.active {
        background: #fdf5f3;
      }

      .reason-text {
        font-size: 13px;
        color: #333;
      }

      &--rich {
        align-items: flex-start;
      }

      .reason-main {
        flex: 1;
        min-width: 0;
        padding-right: 10px;
      }

      .reason-sub {
        margin-top: 3px;
        font-size: 11px;
        line-height: 1.5;
        color: #9aa0ac;
      }
    }
  }

  .form-card {
    background: #fff;
    border-radius: 14px;
    overflow: hidden;
    padding-bottom: 4px;

    .relation-row {
      display: flex;
      align-items: center;
      padding: 10px 16px 12px;

      .relation-label {
        flex: none;
        width: 84px;
        font-size: 14px;
        color: #646566;
      }

      .relation-options {
        display: flex;
        gap: 8px;

        .relation-chip {
          padding: 5px 12px;
          border-radius: 999px;
          border: 1px solid #eceef1;
          font-size: 12px;
          color: #666;
          background: #fafbfc;

          &.active {
            border-color: #ee5b3f;
            color: #ee5b3f;
            background: #fdf1ed;
          }
        }
      }
    }
  }

  .evidence-card {
    padding: 12px 14px;
    background: #fff;
    border-radius: 14px;

    .evidence-tip {
      margin-top: 8px;
      font-size: 11px;
      line-height: 1.6;
      color: #9aa0ac;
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
