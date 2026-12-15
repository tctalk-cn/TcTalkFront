<template>
  <div class="rn-page">
    <HeaderTop head-title="实名认证" go-back="true" variant="light"/>

    <div class="rn-body">
      <!-- 已认证：只读展示（脱敏），不再提供再次提交入口 -->
      <template v-if="info.authenticated">
        <section class="rn-done">
          <div class="rn-done__icon"><van-icon name="passed"/></div>
          <h2 class="rn-done__title">已完成实名认证</h2>
          <p class="rn-done__desc">你的身份信息已通过核验，可放心使用提现、创作收益等功能</p>

          <ul class="rn-done__list">
            <li><span>姓名</span><b>{{ info.realName || '—' }}</b></li>
            <li><span>证件号</span><b>{{ info.idCardMasked || '—' }}</b></li>
            <li><span>认证时间</span><b>{{ authTimeText }}</b></li>
          </ul>

          <p class="rn-done__tip">实名信息不支持自助修改，如需变更请联系在线客服</p>
        </section>

        <button class="rn-submit is-active" @click="goBack">返回</button>
      </template>

      <!-- 未认证：上传识别 + 核对提交 -->
      <template v-else>
        <section class="rn-hero">
          <h2 class="rn-hero__title">上传身份证人像面</h2>
          <p class="rn-hero__desc">系统会自动识别姓名与证件号，你只需核对后提交</p>
        </section>

        <!-- 上传区：识别中显示蒙层，避免用户重复点击产生多次识别 -->
        <section class="rn-upload">
          <van-uploader
              v-model="fileList"
              :max-count="1"
              accept="image/*"
              :preview-full-image="true"
              :after-read="afterRead"
              :disabled="ocrLoading || submitting"
          >
            <div class="rn-upload__inner">
              <template v-if="ocrLoading">
                <van-loading size="20" color="#ee5b3f"/>
                <span class="rn-upload__text">正在识别证件信息…</span>
              </template>
              <template v-else-if="ocrResult?.frontImageUrl || fileList.length">
                <span class="rn-upload__text">识别完成，可点击更换照片</span>
              </template>
              <template v-else>
                <van-icon name="photograph" class="rn-upload__icon"/>
                <span class="rn-upload__text">拍摄 / 上传身份证人像面</span>
                <span class="rn-upload__sub">保证四角完整、光线均匀、无反光</span>
              </template>
            </div>
          </van-uploader>
          <p class="rn-upload__hint">仅支持 JPEG / PNG，单张不超过 5MB</p>

          <!-- 演示模式提示：OCR 服务未配置时后端返回示例数据，必须让用户核对 -->
          <div v-if="ocrResult?.demo" class="rn-banner rn-banner--warn">
            <van-icon name="info-o"/>
            <span>{{ ocrResult.message || '当前为演示识别，请核对并修改为你的真实信息' }}</span>
          </div>
        </section>

        <!-- 表单：姓名/证件号必填，民族与住址识别到才展示 -->
        <section class="rn-form">
          <div class="rn-field" :class="{ 'is-error': errors.realName }">
            <span class="rn-field__label">姓名</span>
            <input
                v-model="form.realName"
                class="rn-field__input"
                maxlength="20"
                placeholder="请输入身份证上的姓名"
                @input="errors.realName = ''"
            />
          </div>
          <p v-if="errors.realName" class="rn-error">{{ errors.realName }}</p>

          <div class="rn-field" :class="{ 'is-error': errors.idCardNo }">
            <span class="rn-field__label">身份证号</span>
            <input
                v-model="form.idCardNo"
                class="rn-field__input"
                maxlength="18"
                placeholder="请输入 18 位身份证号"
                @input="errors.idCardNo = ''"
            />
          </div>
          <p v-if="errors.idCardNo" class="rn-error">{{ errors.idCardNo }}</p>

          <div v-if="ocrResult?.nation" class="rn-field rn-field--static">
            <span class="rn-field__label">民族</span>
            <span class="rn-field__value">{{ ocrResult.nation }}</span>
          </div>
          <div v-if="ocrResult?.address" class="rn-field rn-field--static">
            <span class="rn-field__label">住址</span>
            <span class="rn-field__value rn-field__value--wrap">{{ ocrResult.address }}</span>
          </div>
        </section>

        <button
            class="rn-submit"
            :class="{ 'is-active': canSubmit }"
            :disabled="!canSubmit || submitting"
            @click="onSubmit"
        >
          {{ submitting ? '提交中…' : '提交认证' }}
        </button>

        <p class="rn-agreement">
          提交即表示你同意我们依据《隐私政策》处理上述身份信息，信息仅用于身份核验，不做其他用途
        </p>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import HeaderTop from "@/components/layout/header/HeaderTop.vue";
import {computed, onMounted, reactive, ref} from "vue";
import {useRouter} from "vue-router";
import {showToast} from "vant";
import {format} from "date-fns";
import {useIdCardOcr, useRealNameInfo, useSubmitRealName} from "@/api/member/member_real_name_api.ts";
import type {IdCardOcrResult, RealNameInfo} from "@/models/member_real_name.ts";
import {useProfileStore} from "@/stores/member_store.ts";

const router = useRouter();
const profileStore = useProfileStore();

/** 姓名：中文、字母、少数民族间隔号；2-20 位（与后端 NAME_REGEX 保持一致） */
const NAME_RE = /^[\u4e00-\u9fa5A-Za-z·]{2,20}$/;
/** 18 位身份证基础格式（地区码 + 合法出生日期段 + 顺序码 + 校验位） */
const ID_CARD_RE = /^[1-9]\d{5}(18|19|20)\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])\d{3}[\dXx]$/;
const ID_WEIGHTS = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2];
const ID_CHECK_CODES = ['1', '0', 'X', '9', '8', '7', '6', '5', '4', '3', '2'];

const info = ref<RealNameInfo>({authenticated: false, realName: null, idCardMasked: null, gender: null, birthday: null, nation: null, createTime: null});
const ocrResult = ref<IdCardOcrResult | null>(null);
const fileList = ref<any[]>([]);
const ocrLoading = ref(false);
const submitting = ref(false);
const errors = reactive<{ realName: string; idCardNo: string }>({realName: '', idCardNo: ''});
const form = reactive<{ realName: string; idCardNo: string }>({realName: '', idCardNo: ''});

const canSubmit = computed(() => NAME_RE.test(form.realName.trim()) && ID_CARD_RE.test(form.idCardNo.trim()));

// 认证时间只展示到天，避免暴露精确操作时刻
const authTimeText = computed(() => {
  const t = info.value?.createTime;
  if (!t) return '—';
  const d = new Date(t);
  return isNaN(d.getTime()) ? '—' : format(d, 'yyyy-MM-dd');
});

// 本地校验位计算：与后端 GB 11643 一致，先在端上挡掉明显错号，减少无意义的识别/提交往返
const isValidIdCard = (idCardNo: string) => {
  if (!ID_CARD_RE.test(idCardNo)) return false;
  let sum = 0;
  for (let i = 0; i < 17; i++) sum += Number(idCardNo[i]) * ID_WEIGHTS[i];
  return ID_CHECK_CODES[sum % 11] === idCardNo[17].toUpperCase();
};

/**
 * 选图后立即识别：识别失败不阻断流程，用户可手填；
 * van-uploader 的 file 是 File，需要自己拼 FormData。
 */
const afterRead = async (item: any) => {
  const file: File | undefined = item?.file || item;
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) {
    showToast('图片不能超过 5MB，请压缩后重试');
    fileList.value = [];
    return;
  }
  ocrLoading.value = true;
  try {
    const formData = new FormData();
    formData.append('file', file);
    const res = await useIdCardOcr(formData);
    if (Number(res.code) !== 200 || !res.data) {
      // 后端 message 是给用户看的（如"未能识别出有效身份证号"），直接透出
      showToast(res.message || '识别失败，请手动填写');
      return;
    }
    ocrResult.value = res.data;
    // 只在用户尚未填写时回填，避免覆盖用户已经改过的值
    if (!form.realName) form.realName = res.data.name || '';
    if (!form.idCardNo) form.idCardNo = res.data.idCardNo || '';
    if (res.data.demo) showToast(res.data.message || '已填入示例信息，请核对');
  } catch (e: any) {
    console.warn('身份证识别失败', e);
    showToast(e?.message || '识别服务不可用，请手动填写');
  } finally {
    ocrLoading.value = false;
  }
};

const onSubmit = async () => {
  errors.realName = '';
  errors.idCardNo = '';
  const realName = form.realName.trim();
  const idCardNo = form.idCardNo.trim().toUpperCase();
  if (!NAME_RE.test(realName)) {
    errors.realName = '请输入 2-20 位真实姓名（中文或字母）';
    return;
  }
  if (!isValidIdCard(idCardNo)) {
    errors.idCardNo = '身份证号不合法，请核对后重新输入';
    return;
  }
  submitting.value = true;
  try {
    const res = await useSubmitRealName({
      realName,
      idCardNo,
      frontImageUrl: ocrResult.value?.frontImageUrl || null,
    });
    if (Number(res.code) !== 200) {
      // 常见拒绝原因：已认证、证件号被其他账号占用；后端 message 可直接展示
      showToast(res.message || '认证失败，请稍后重试');
      return;
    }
    showToast({type: 'success', message: '实名认证成功'});
    // 同步会员资料页的"已实名认证"状态（Info.vue 读的是 memberInfo.authenticated）
    await profileStore.loadMemberInfo();
    await loadInfo();
  } catch (e: any) {
    console.warn('提交实名认证失败', e);
    showToast(e?.message || '认证失败，请稍后重试');
  } finally {
    submitting.value = false;
  }
};

const loadInfo = async () => {
  try {
    const res = await useRealNameInfo();
    if (res.data) info.value = res.data;
  } catch (e) {
    console.warn('获取实名认证信息失败', e);
  }
};

const goBack = () => router.back();

onMounted(loadInfo);
</script>

<style lang="scss" scoped>
.rn-page {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 202;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  background: $page-bg;
  padding-bottom: 1.2rem;
}

.rn-body {
  padding: 0.5rem 0.5rem 0;
}

/* 顶部文案 */
.rn-hero {
  padding: 0.2rem 0.1rem 0.5rem;

  &__title {
    @include sc(0.9rem, $ink-900);
    font-weight: 700;
  }

  &__desc {
    margin-top: 0.16rem;
    @include sc(0.55rem, $ink-500);
    line-height: 1.6;
  }
}

/* 上传区 */
.rn-upload {
  background: $surface;
  border-radius: $border-radius-mx;
  padding: 0.5rem;
  box-shadow: 0 2px 10px rgba(20, 40, 70, 0.05);

  :deep(.van-uploader) {
    width: 100%;
  }

  :deep(.van-uploader__wrapper) {
    width: 100%;
  }

  :deep(.van-uploader__input-wrapper) {
    width: 100%;
  }

  &__inner {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.16rem;
    width: 100%;
    min-height: 2.6rem;
    padding: 0.4rem;
    border: 1px dashed $line-strong;
    border-radius: $border-radius-md;
    background: $surface-sunken;
  }

  &__icon {
    font-size: 1rem;
    color: $brand-500;
  }

  &__text {
    @include sc(0.62rem, $ink-700);
  }

  &__sub {
    @include sc(0.5rem, $ink-400);
  }

  &__hint {
    margin-top: 0.24rem;
    @include sc(0.5rem, $ink-400);
  }
}

/* 提示条：演示模式/识别告警 */
.rn-banner {
  display: flex;
  align-items: flex-start;
  gap: 0.16rem;
  margin-top: 0.3rem;
  padding: 0.28rem 0.34rem;
  border-radius: $border-radius-md;
  @include sc(0.52rem, $ink-700);
  line-height: 1.55;

  :deep(.van-icon) {
    margin-top: 0.04rem;
    font-size: 0.6rem;
    flex: none;
  }

  &--warn {
    background: #fff8e6;
    color: #8a5b00;
  }
}

/* 表单 */
.rn-form {
  margin-top: 0.3rem;
  background: $surface;
  border-radius: $border-radius-mx;
  overflow: hidden;
  box-shadow: 0 2px 10px rgba(20, 40, 70, 0.05);
}

.rn-field {
  display: flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.4rem 0.42rem;
  position: relative;

  &:not(:last-child)::after {
    content: "";
    position: absolute;
    left: 0.42rem;
    right: 0;
    bottom: 0;
    height: 1px;
    background: $line;
  }

  &__label {
    flex: none;
    width: 1.5rem;
    @include sc(0.62rem, $ink-700);
  }

  &__input {
    flex: 1;
    min-width: 0;
    height: 0.72rem;
    background: transparent;
    @include sc(0.64rem, $ink-900);

    &::placeholder {
      color: $ink-300;
    }
  }

  &__value {
    flex: 1;
    @include sc(0.6rem, $ink-500);

    &--wrap {
      line-height: 1.55;
      word-break: break-all;
    }
  }

  &.is-error {
    background: rgba(240, 68, 56, 0.04);
  }

  &--static:active {
    background: transparent;
  }
}

.rn-error {
  margin: 0.12rem 0.42rem 0.2rem;
  @include sc(0.52rem, $danger);
}

/* 主按钮 */
.rn-submit {
  display: block;
  width: 100%;
  margin-top: 0.6rem;
  height: 1.6rem;
  line-height: 1.6rem;
  border: none;
  border-radius: $border-radius-mx;
  background: $line-strong;
  @include sc(0.68rem, $fc);
  font-weight: 600;
  transition: opacity $transition-time-normal, background $transition-time-normal, box-shadow $transition-time-normal;

  &.is-active {
    background: $brand-gradient;
    box-shadow: 0 6px 16px rgba(238, 91, 63, 0.28);
  }

  &:active {
    opacity: 0.85;
  }
}

.rn-agreement {
  margin-top: 0.34rem;
  @include sc(0.48rem, $ink-400);
  line-height: 1.6;
  text-align: center;
}

/* 已认证态 */
.rn-done {
  margin-top: 0.3rem;
  padding: 0.7rem 0.5rem 0.5rem;
  background: $surface;
  border-radius: $border-radius-mx;
  text-align: center;
  box-shadow: 0 2px 10px rgba(20, 40, 70, 0.05);

  &__icon {
    :deep(.van-icon) {
      font-size: 1.4rem;
      color: $success;
    }
  }

  &__title {
    margin-top: 0.24rem;
    @include sc(0.8rem, $ink-900);
    font-weight: 700;
  }

  &__desc {
    margin-top: 0.16rem;
    @include sc(0.54rem, $ink-500);
    line-height: 1.6;
  }

  &__list {
    margin-top: 0.4rem;
    text-align: left;

    li {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0.32rem 0;
      position: relative;

      &:not(:last-child)::after {
        content: "";
        position: absolute;
        left: 0;
        right: 0;
        bottom: 0;
        height: 1px;
        background: $line;
      }

      span {
        @include sc(0.58rem, $ink-500);
      }

      b {
        @include sc(0.6rem, $ink-900);
        font-weight: 600;
      }
    }
  }

  &__tip {
    margin-top: 0.4rem;
    @include sc(0.5rem, $ink-400);
  }
}
</style>
