<template>
  <div class="service-eval">
    <HeaderTop head-title="服务评价" goBack="true" goBackFallback="/messageCenter" variant="light"/>

    <div v-if="loading" class="service-eval__state">
      <van-loading size="20" vertical>加载中…</van-loading>
    </div>

    <!-- 没带会话号或会话不属于自己：不猜，直接说明 -->
    <div v-else-if="!sessionId || loadError" class="service-eval__state">
      <van-empty image="search" :description="loadError || '缺少会话信息，无法评价'"/>
      <van-button class="service-eval__state-btn" round type="primary" @click="goCenter">返回消息中心</van-button>
    </div>

    <!-- 已评价：展示上次结果，不给二次修改入口（后端也是幂等不可改） -->
    <div v-else-if="submitted" class="service-eval__card">
      <div class="service-eval__thanks">感谢你的评价</div>
      <div class="service-eval__stars">
        <van-rate :model-value="submitted.score" readonly :size="22" color="#ff8b5c"/>
      </div>
      <div v-if="splitTags(submitted.tags).length" class="service-eval__chips">
        <span v-for="t in splitTags(submitted.tags)" :key="t" class="service-eval__chip">{{ t }}</span>
      </div>
      <p v-if="submitted.comment" class="service-eval__comment">{{ submitted.comment }}</p>
      <p class="service-eval__note">
        {{ submitted.score >= 4 ? '你的认可已用来沉淀这类问题的标准解法，下次同类问题会更快更准。' : '这条反馈会进入人工质检，用来定位答错的地方。' }}
      </p>
      <van-button class="service-eval__btn" round block type="primary" @click="goCenter">返回消息中心</van-button>
    </div>

    <template v-else>
      <div class="service-eval__card">
        <h2 class="service-eval__title">本次客服服务还满意吗？</h2>
        <p class="service-eval__sub">评价只提交一次，提交后不可修改</p>

        <div class="service-eval__stars">
          <van-rate v-model="score" :size="30" color="#ff8b5c" void-color="#e7e9ee" gutter="6"/>
          <span class="service-eval__score-text">{{ scoreText }}</span>
        </div>

        <div class="service-eval__section">
          <span class="service-eval__label">{{ score >= 4 ? '哪里做得好（可多选）' : '哪里需要改进（可多选）' }}</span>
          <div class="service-eval__chips">
            <span
                v-for="t in tagOptions"
                :key="t"
                class="service-eval__chip"
                :class="{'is-active': picked.includes(t)}"
                @click="toggleTag(t)"
            >{{ t }}</span>
          </div>
        </div>

        <div class="service-eval__section">
          <span class="service-eval__label">想补充的（选填）</span>
          <van-field
              v-model="comment"
              type="textarea"
              rows="3"
              maxlength="200"
              show-word-limit
              placeholder="具体哪句答错了、哪里没解决，写清楚更好定位"
              class="service-eval__textarea"
          />
        </div>
      </div>

      <div class="service-eval__ops">
        <van-button class="service-eval__btn" round block type="primary" :loading="submitting" @click="submit">
          提交评价
        </van-button>
        <van-button class="service-eval__btn service-eval__btn--ghost" round block @click="goCenter">
          暂不评价
        </van-button>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import {computed, ref} from "vue";
import {useRoute, useRouter} from "vue-router";
import {showToast} from "vant";
import HeaderTop from "@/components/layout/header/HeaderTop.vue";
import {useGetSessionEval, useSubmitSessionEval} from "@/api/customer/customer_api.ts";

const route = useRoute();
const router = useRouter();

const sessionId = String(route.query.sessionId ?? "");
const loading = ref(true);
const loadError = ref("");
const submitting = ref(false);
const score = ref(5);
const comment = ref("");
const picked = ref<string[]>([]);
const submitted = ref<{ score: number; tags?: string; comment?: string } | null>(null);

/** 标签按分数切换：好评问「好在哪」，差评问「哪里不好」，同一套标签问两类人会都答不准 */
const GOOD_TAGS = ["响应快", "答得清楚", "问题解决了", "态度好"];
const BAD_TAGS = ["响应慢", "答非所问", "问题没解决", "态度不好"];

const tagOptions = computed(() => (score.value >= 4 ? GOOD_TAGS : BAD_TAGS));

const scoreText = computed(() => {
  const map: Record<number, string> = {1: "很不满意", 2: "不满意", 3: "一般", 4: "满意", 5: "非常满意"};
  return map[score.value] ?? "";
});

const splitTags = (tags?: string) =>
    (tags || "").split(",").map((t) => t.trim()).filter(Boolean);

const toggleTag = (tag: string) => {
  const idx = picked.value.indexOf(tag);
  if (idx >= 0) picked.value.splice(idx, 1);
  else picked.value.push(tag);
};

const goCenter = () => router.replace("/messageCenter");

const load = async () => {
  if (!sessionId) {
    loading.value = false;
    return;
  }
  try {
    const {data} = await useGetSessionEval(sessionId);
    if (data) {
      submitted.value = {score: Number(data.score), tags: data.tags, comment: data.comment};
    }
  } catch (e: any) {
    // 「请先登录」这类也要给出可读提示，而不是空白页
    loadError.value = e?.response?.data?.message || e?.message || "评价信息加载失败";
  } finally {
    loading.value = false;
  }
};

const submit = async () => {
  if (!score.value) {
    showToast("请先选择星级");
    return;
  }
  submitting.value = true;
  try {
    const tags = picked.value.join(",");
    const {data} = await useSubmitSessionEval({
      sessionId,
      score: score.value,
      tags: tags || undefined,
      comment: comment.value.trim() || undefined,
    });
    submitted.value = {
      score: Number(data?.score ?? score.value),
      tags: data?.tags ?? tags,
      comment: data?.comment ?? comment.value.trim(),
    };
    showToast("评价已提交");
  } catch (e: any) {
    showToast(e?.response?.data?.message || e?.message || "提交失败，请稍后再试");
  } finally {
    submitting.value = false;
  }
};

load();
</script>

<style lang="scss" scoped>
.service-eval {
  min-height: 100vh;
  padding: 0.3rem 0.3rem 1.2rem;
  background: #f5f6f8;

  &__state {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding-top: 2rem;
  }

  &__state-btn {
    width: 6rem;
    margin-top: 0.3rem;
    background: linear-gradient(135deg, #ff8b5c, #ee5b3f);
    border: none;
  }

  &__card {
    padding: 0.6rem 0.6rem 0.7rem;
    background: #fff;
    border-radius: 0.5rem;
    box-shadow: 0 2px 10px rgba(31, 36, 48, 0.05);
  }

  &__title {
    margin: 0;
    @include sc(0.74rem, #1f2430);
    font-weight: 700;
  }

  &__sub {
    margin: 0.16rem 0 0;
    @include sc(0.54rem, #a8adb6);
  }

  &__stars {
    display: flex;
    align-items: center;
    gap: 0.24rem;
    margin-top: 0.48rem;
  }

  &__score-text {
    @include sc(0.58rem, #ee5b3f);
    font-weight: 600;
  }

  &__section {
    margin-top: 0.5rem;
  }

  &__label {
    display: block;
    margin-bottom: 0.2rem;
    @include sc(0.56rem, #8a9099);
  }

  &__chips {
    display: flex;
    flex-wrap: wrap;
    gap: 0.2rem;
  }

  &__chip {
    padding: 0.16rem 0.36rem;
    border-radius: 0.32rem;
    border: 1px solid #e7e9ee;
    background: #f7f8fa;
    @include sc(0.56rem, #4a4f59);

    &.is-active {
      color: #ee5b3f;
      background: #ffede8;
      border-color: #ffc7b8;
    }
  }

  &__textarea {
    padding: 0.2rem;
    background: #f7f8fa;
    border-radius: 0.32rem;
  }

  &__thanks {
    @include sc(0.7rem, #1f2430);
    font-weight: 700;
  }

  &__comment {
    margin: 0.3rem 0 0;
    padding: 0.3rem;
    background: #f7f8fa;
    border-radius: 0.32rem;
    @include sc(0.58rem, #4a4f59);
    line-height: 1rem;
    white-space: pre-wrap;
  }

  &__note {
    margin: 0.3rem 0 0;
    @include sc(0.54rem, #a8adb6);
    line-height: 0.9rem;
  }

  &__ops {
    display: flex;
    flex-direction: column;
    gap: 0.24rem;
    padding: 0 0.2rem;
    margin-top: 0.6rem;
  }

  &__btn {
    height: 1.7rem;
    font-size: 0.66rem;
    border: none;
    background: linear-gradient(135deg, #ff8b5c, #ee5b3f);
    box-shadow: 0 4px 12px rgba(238, 91, 63, 0.25);

    &--ghost {
      color: #6b7280;
      background: #fff;
      border: 1px solid #e7e9ee;
      box-shadow: none;
    }
  }
}
</style>
