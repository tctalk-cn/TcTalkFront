<template>
  <div class="plan-category-section">
    <swiper
        :slidesPerView="2"
        :spaceBetween="10">
      <swiper-slide v-for="(item, index) in planCategories"
                    class="plan-item"
                    :key="index"
                    @click="goDetail(item)">
        <div class="plan-type">{{ item.categoryName }}</div>
        <div class="plan-desc">
          <span>{{ item.bestPlanPromotionLabel }}</span>
          <van-icon name="arrow" size="12"/>
        </div>
      </swiper-slide>
    </swiper>
  </div>
</template>

<script setup lang="ts">
import {ref, onMounted} from 'vue';
import {useRouter} from 'vue-router';
import {Swiper, SwiperSlide} from "swiper/vue";
// 引入 Swiper 样式
import 'swiper/css';
import 'swiper/css/navigation';
import 'swiper/css/pagination';
import 'swiper/css/autoplay';
import {MemberPlanCategory} from "@/models/member_plan_category.ts";
import {useProfileStore} from "@/stores/member_store.ts";
import {Pages} from "@/router/pages.ts";

const {listEnabledPlanCategory} = useProfileStore();

const router = useRouter();

const swiperWidth = ref(0);
// 会员计划分类
const planCategories = ref<MemberPlanCategory[]>();

onMounted(async () => {
  // 保证屏幕展示2个slide
  swiperWidth.value = window.innerWidth * 0.48;
  planCategories.value = await listEnabledPlanCategory();
});

const goDetail = (item) => {
  router.push({
    name: Pages.planCategory,
    params: {
      id: item.id
    },
    query:{
      categoryCode:item.categoryCode,
    }
  });
};
</script>

<style lang="scss" scoped>
.plan-category-section {
  margin-top: 0.1rem;
  padding: 0 0.05rem;
}

.plan-item {
  /* 白卡内的浅品牌底卡：与上面的会员卡形成"白底 + 浅底"两级，不再叠三层橙 */
  box-sizing: border-box;
  background: $brand-50;
  border: 1px solid $brand-100;
  border-radius: 0.5rem;
  padding: 0.45rem 0.55rem;
  color: $brand-700;
  display: flex;
  flex-direction: column;
  justify-content: center;
  height: 2.9rem;

  &:active {
    background: $brand-100;
  }
}

.plan-type {
  font-size: 0.78rem;
  font-weight: 700;
  color: $brand-700;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.plan-desc {
  font-size: $font-size-sm;
  color: $brand-600;
  margin-top: 0.16rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.2rem;

  span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

</style>
