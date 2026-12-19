<template>
  <div class="bank-cards">
    <HeaderTop head-title="我的银行卡" goBack="true"></HeaderTop>

    <!-- 从收银台跳来的场景：绑完卡要能一键回到收银台继续付款，否则用户得自己找回头路 -->
    <div v-if="returnUrl" class="resume">
      <van-icon name="info-o"/>
      <span>绑卡成功后可直接回到收银台继续支付</span>
      <a class="resume__link" @click="backToCashier">继续支付 ›</a>
    </div>

    <div v-if="loading && !cards.length" class="state">
      <van-loading size="1.2rem" vertical>加载中…</van-loading>
    </div>

    <van-empty v-else-if="!cards.length" image="default" description="还没有绑定银行卡">
      <p class="empty-tip">绑定后可选择银行卡支付，卡号只保留后四位</p>
    </van-empty>

    <div v-else class="list">
      <div v-for="card in cards" :key="card.id" class="card">
        <div class="card__icon"><van-icon name="credit-pay"/></div>
        <div class="card__main">
          <p class="card__name">{{ bankCardLabel(card) }}</p>
          <p class="card__meta">
            <span v-if="card.holderName">持卡人 {{ maskName(card.holderName) }}</span>
            <span v-if="card.createTime"> · {{ formatTime(card.createTime) }} 绑定</span>
          </p>
        </div>
        <van-button size="mini" plain type="danger" :loading="unbinding === card.id" @click="unbind(card)">
          解绑
        </van-button>
      </div>
    </div>

    <!-- 说明：为什么只留后四位，避免用户以为"卡没绑上" -->
    <p class="faq">为什么看不到完整卡号？支付只需要卡号后四位做识别，完整卡号不留存，能降低泄露风险。</p>

    <div class="bottom">
      <van-button type="primary" block round @click="openForm">添加银行卡</van-button>
    </div>

    <!-- 添加弹层 -->
    <van-popup v-model:show="showForm" position="bottom" round :style="{ padding: '0.9rem' }">
      <div class="form">
        <div class="form__head">
          <h3>添加银行卡</h3>
          <van-icon name="cross" size="16" @click="showForm = false"/>
        </div>

        <!-- 与实名认证同一套 OCR：拍/传银行卡正面自动回填，避免 16~19 位长卡号手输错一位 -->
        <div class="ocr">
          <div class="ocr__text">
            <p class="ocr__title">上传银行卡照片，自动识别</p>
            <p class="ocr__sub">{{ ocrTip }}</p>
          </div>
          <van-button
            size="mini"
            plain
            type="primary"
            class="ocr__btn"
            :loading="ocrLoading"
            :disabled="ocrLoading"
            @click="triggerOcr"
          >{{ ocrLoading ? "识别中" : "上传图片" }}</van-button>
          <!-- 隐藏的原生 file：移动端点击直接唤起相册/相机，比再套一层上传组件轻 -->
          <input
            ref="ocrInputRef"
            class="ocr__file"
            type="file"
            accept="image/*"
            @change="onOcrFileChange"
          />
        </div>

        <p class="form__label">选择开户行</p>
        <div class="banks">
          <span
            v-for="name in BANKS"
            :key="name"
            class="banks__item"
            :class="{ 'is-active': form.bankName === name }"
            @click="form.bankName = name"
          >{{ name }}</span>
        </div>
        <van-field v-model="form.bankName" placeholder="其他银行，可直接输入" maxlength="20"/>

        <p class="form__label">银行卡号</p>
        <!-- 用 text 而不是 digit：digit 会把空格吃掉，4 位分组就白做了；inputmode 仍唤起数字键盘 -->
        <van-field
          v-model="form.cardNo"
          type="text"
          inputmode="numeric"
          maxlength="23"
          placeholder="请输入银行卡号"
          @update:model-value="onCardNoInput"
        />

        <p class="form__label">持卡人姓名</p>
        <van-field v-model="form.holderName" maxlength="20" placeholder="请输入持卡人姓名"/>

        <p class="form__tip">仅用于识别与展示，完整卡号不会保存</p>

        <van-button type="primary" block round :loading="saving" @click="submit">确认绑定</van-button>
      </div>
    </van-popup>
  </div>
</template>

<script setup lang="ts">
import {onMounted, reactive, ref} from "vue";
import {useRoute, useRouter} from "vue-router";
import {showToast} from "vant";
import HeaderTop from "@/components/layout/header/HeaderTop.vue";
import {
  bankCardLabel,
  useBankCardOcr,
  useBindBankCard,
  useListBankCards,
  useUnbindBankCard,
  type MemberBankCard,
} from "@/api/order/pay_method_api.ts";

/**
 * 我的银行卡：收银台"银行卡支付"的绑卡入口页。
 *
 * 收银台发现会员没绑卡时会跳到这里（带 returnUrl=收银台地址），绑完卡可以直接回收银台继续付款，
 * 避免"跳进来了却不知道怎么回去付款"。
 */

/** 常用银行快捷选项：手输全名太容易写错，导致收银台展示的是错的开户行 */
const BANKS = ["招商银行", "工商银行", "建设银行", "中国银行", "农业银行", "交通银行"];

const route = useRoute();
const router = useRouter();

const cards = ref<MemberBankCard[]>([]);
const loading = ref(false);
const saving = ref(false);
const unbinding = ref<string | number>("");
const showForm = ref(false);

/** 绑卡完成后要回去的收银台地址（来自收银台的 returnUrl） */
const returnUrl = ref(String(route.query.returnUrl || ""));

const form = reactive({bankName: "", cardNo: "", holderName: ""});

/** 识别中的 loading：防止用户连续点上传把模型请求打满 */
const ocrLoading = ref(false);
const ocrInputRef = ref<HTMLInputElement | null>(null);

/** 识别区副标题：默认给操作提示，识别后换成"已识别，请核对"这类结果提示 */
const ocrTip = ref("支持相机拍照或相册选图，识别后请核对卡号与开户行");

/**
 * 卡号输入：只允许数字，且按 4 位分组展示，长卡号肉眼核对不出错
 *
 * @param value 输入框原始值
 */
function onCardNoInput(value: string) {
  const digits = String(value || "").replace(/\D/g, "").slice(0, 19);
  form.cardNo = digits.replace(/(\d{4})(?=\d)/g, "$1 ");
}

/**
 * 姓名脱敏：只留首字，如"刘*"
 *
 * @param name 姓名
 */
function maskName(name?: string) {
  const value = String(name || "").trim();
  if (!value) return "";
  return value.length <= 1 ? value : `${value.slice(0, 1)}*`;
}

/**
 * 绑定时间只展示到分，完整时间戳在移动端太长
 *
 * @param value 时间字符串
 */
function formatTime(value?: string) {
  if (!value) return "";
  return String(value).replace("T", " ").slice(0, 16);
}

/**
 * 拉取已绑定银行卡
 */
async function load() {
  loading.value = true;
  try {
    const res = await useListBankCards();
    if (String(res?.code) !== "200") {
      showToast(res?.message || "银行卡加载失败");
      return;
    }
    cards.value = Array.isArray(res.data) ? res.data : [];
  } catch (e: any) {
    showToast(e?.message || "银行卡加载失败");
  } finally {
    loading.value = false;
  }
}

function openForm() {
  form.bankName = "";
  form.cardNo = "";
  form.holderName = "";
  ocrTip.value = "支持相机拍照或相册选图，识别后请核对卡号与开户行";
  showForm.value = true;
}

/**
 * 触发选图：走原生 input，移动端能直接唤起相机
 */
function triggerOcr() {
  if (ocrLoading.value) return;
  ocrInputRef.value?.click();
}

/**
 * 选图后立即识别并回填：卡号、持卡人、开户行三个字段一起填，用户只需要核对
 *
 * <p>识别失败不做兜底填充——卡号错一位就绑错卡，宁可让用户手输；只把可读原因 toast 出来。</p>
 *
 * @param event input change 事件
 */
async function onOcrFileChange(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  // 选同一张图时 change 不会重复触发，选完必须清空
  input.value = "";
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    showToast("请选择银行卡照片");
    return;
  }
  if (file.size > 5 * 1024 * 1024) {
    showToast("图片不能超过 5MB，请压缩后重试");
    return;
  }

  ocrLoading.value = true;
  ocrTip.value = "正在识别…";
  try {
    const res = await useBankCardOcr(file);
    if (String(res?.code) !== "200" || !res?.data) {
      ocrTip.value = "识别失败，请手动填写";
      showToast(res?.message || "识别失败，请手动填写");
      return;
    }
    const data = res.data;
    if (data.cardNo) onCardNoInput(data.cardNo);
    if (data.holderName) form.holderName = data.holderName;
    if (data.bankName) form.bankName = data.bankName;
    ocrTip.value = data.message || "已识别，请核对后绑定";
    showToast(data.demo ? "已填入示例信息，请改成你的真实银行卡" : "已识别，请核对卡号");
  } catch (e: any) {
    ocrTip.value = "识别失败，请手动填写";
    showToast(e?.message || "识别失败，请手动填写");
  } finally {
    ocrLoading.value = false;
  }
}

/**
 * 提交绑卡：成功后自动回收银台（有 returnUrl 时），否则留在本页继续管理
 */
async function submit() {
  const bankName = form.bankName.trim();
  const cardNo = form.cardNo.replace(/\s/g, "");
  const holderName = form.holderName.trim();
  if (!bankName) {
    showToast("请选择或填写开户行");
    return;
  }
  if (cardNo.length < 12) {
    showToast("请输入正确的银行卡号");
    return;
  }
  if (!holderName) {
    showToast("请填写持卡人姓名");
    return;
  }

  saving.value = true;
  try {
    const res = await useBindBankCard({bankName, cardNo, holderName});
    if (String(res?.code) !== "200") {
      showToast(res?.message || "绑定失败，请稍后重试");
      return;
    }
    showForm.value = false;
    showToast("银行卡绑定成功");
    await load();
    if (returnUrl.value) {
      // 稍微停一下让用户看到成功提示，再跳回收银台，避免"闪一下就没了"
      setTimeout(() => backToCashier(), 600);
    }
  } catch (e: any) {
    showToast(e?.message || "绑定失败，请稍后重试");
  } finally {
    saving.value = false;
  }
}

/**
 * 解绑：二次确认，避免误触
 *
 * @param card 目标银行卡
 */
async function unbind(card: MemberBankCard) {
  unbinding.value = card.id;
  try {
    const res = await useUnbindBankCard(card.id);
    if (String(res?.code) !== "200") {
      showToast(res?.message || "解绑失败");
      return;
    }
    showToast("已解绑");
    await load();
  } catch (e: any) {
    showToast(e?.message || "解绑失败");
  } finally {
    unbinding.value = "";
  }
}

/**
 * 回到收银台继续支付（收银台是被跳走的独立页面，直接整页跳转）
 */
function backToCashier() {
  if (!returnUrl.value) return;
  window.location.href = returnUrl.value;
}

onMounted(load);
</script>

<style scoped lang="scss">
.bank-cards {
  min-height: 100vh;
  background: #f5f6f8;
  padding-bottom: 5rem;
}

.resume {
  display: flex;
  align-items: center;
  gap: 0.2rem;
  margin: 0.4rem 0.6rem 0;
  padding: 0.45rem 0.6rem;
  border-radius: 0.5rem;
  background: #fff7f3;
  color: #b5502f;
  font-size: 0.5rem;

  &__link {
    margin-left: auto;
    color: #ee5b3f;
    white-space: nowrap;
  }
}

.state {
  padding: 2rem 0;
  text-align: center;
}

.empty-tip {
  margin-top: 0.4rem;
  font-size: 0.48rem;
  color: #a6adbb;
}

.list {
  padding: 0.5rem 0.6rem 0;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.card {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  background: #fff;
  border-radius: 0.6rem;
  padding: 0.6rem;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);

  &__icon {
    width: 1.6rem;
    height: 1.6rem;
    border-radius: 0.45rem;
    background: #eef4ff;
    color: #2f6fed;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 0.9rem;
  }

  &__main {
    flex: 1;
    min-width: 0;
  }

  &__name {
    margin: 0;
    font-size: 0.58rem;
    font-weight: 600;
    color: #1f2329;
  }

  &__meta {
    margin: 0.15rem 0 0;
    font-size: 0.46rem;
    color: #8f959e;
  }
}

.faq {
  margin: 0.6rem 0.6rem 0;
  font-size: 0.46rem;
  color: #a6adbb;
  line-height: 1.6;
}

.bottom {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 0.5rem 0.6rem calc(0.5rem + env(safe-area-inset-bottom, 0px));
  background: rgba(245, 246, 248, 0.96);
}

.form {
  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 0.5rem;

    h3 {
      margin: 0;
      font-size: 0.62rem;
      color: #1f2329;
    }
  }

  &__label {
    margin: 0.5rem 0 0.25rem;
    font-size: 0.5rem;
    color: #646a73;
  }

  &__tip {
    margin: 0.4rem 0 0.7rem;
    font-size: 0.44rem;
    color: #a6adbb;
  }
}

.ocr {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.45rem 0.5rem;
  margin-bottom: 0.3rem;
  border-radius: 0.4rem;
  background: #f7f8fa;

  &__text {
    flex: 1;
    min-width: 0;
  }

  &__title {
    margin: 0;
    font-size: 0.5rem;
    color: #1f2329;
    font-weight: 500;
  }

  &__sub {
    margin: 0.12rem 0 0;
    font-size: 0.44rem;
    color: #8f959e;
    line-height: 1.4;
  }

  &__btn {
    flex: none;
  }

  /* 隐藏原生 file：点按钮代触发，避免 iOS 上原生控件样式不可控 */
  &__file {
    display: none;
  }
}

.banks {
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
  margin-bottom: 0.3rem;

  &__item {
    padding: 0.24rem 0.45rem;
    border-radius: 999px;
    background: #f2f3f5;
    color: #646a73;
    font-size: 0.48rem;

    &.is-active {
      background: #fff1ec;
      color: #ee5b3f;
      font-weight: 500;
    }
  }
}
</style>
