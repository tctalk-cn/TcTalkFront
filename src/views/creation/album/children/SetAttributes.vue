<template>
  <div class="album-tags">
    <section v-if="!showLoading">
      <HeaderTop head-title="编辑标签" go-back='true'></HeaderTop>
      <!--已选汇总：选中态常驻可见，点 chip 即可取消-->
      <section class="album-tags__card album-tags__selected">
        <div class="selected-head">
          <span class="selected-head__title">已选 {{ selectedChips.length }} 项</span>
          <span class="selected-head__tip">可继续细分，也可直接确认</span>
        </div>
        <div class="selected-list" v-if="selectedChips.length">
          <span
              v-for="chip in selectedChips"
              :key="chip.key"
              class="selected-chip"
              :class="{'selected-chip--fixed': chip.kind === 'cat'}"
              @click="chip.kind !== 'cat' && removeChip(chip)"
          >
            {{ chip.label }}<van-icon v-if="chip.kind !== 'cat'" name="cross"/>
          </span>
        </div>
        <p class="selected-empty" v-else>还没选标签，先从下面的「内容分类」选起</p>
      </section>
      <!--一级分类-->
      <section class="album-category-container">
        <div class="album-category-title">
          <span>内容分类</span>
          <div class="album-more">
            <span>最多选择一个</span>
          </div>
        </div>
        <section>
          <!-- 分类字典兜底：某些频道（如教育、商业财经）ct_category 里还没有配置分类，
               直接空白会让作者以为是页面坏了；这里说明"可以先不选"，后台配好会自动出现 -->
          <p v-if="categoryLevel1.length === 0" class="album-category-empty">
            该频道暂未配置内容分类，可先不选分类直接创建；后台配置后这里会自动出现。
          </p>
          <van-grid v-else :column-num="4" :border="false" class="w-full">
            <van-grid-item v-for="(category) in categoryLevel1" :key="category.id"
                           style="--van-grid-item-content-background: transparent; --van-grid-item-content-padding: 0.2rem;">
              <van-button
                  :type="selectedLevel1CategoryId === category.id ? 'danger' : 'default'"
                  plain
                  class="w-full"
                  size="mini"
                  @click="selectCategoryLevel1(category.id,category.name)">
                {{ category.name }}
              </van-button>
            </van-grid-item>
          </van-grid>
        </section>
      </section>
      <!--二级分类-->
      <section class="album-category-container" v-if="showCategoryLevel2">
        <div class="album-category-title">
          <span>{{ draftAlbumInfo.categoryLevel1Name }}</span>
          <div class="album-more">
            <span>最多选择一个</span>
          </div>
        </div>
        <section>
          <!-- 一级有分类但没铺子分类时同样给说明，避免点完一级后一片空白 -->
          <p v-if="categoryLevel2.length === 0" class="album-category-empty">
            该分类暂未配置下一级，使用上一级分类即可。
          </p>
          <van-grid v-else :column-num="4" :border="false">
            <van-grid-item v-for="(category) in categoryLevel2" :key="category.id"
                           style="--van-grid-item-content-background: transparent; --van-grid-item-content-padding: 0.2rem;">
              <van-button
                  :type="selectedLevel2CategoryId === category.id ? 'danger' : 'default'"
                  plain
                  class="w-full"
                  size="mini"
                  @click="selectCategoryLevel2(category.id, category.name)">
                {{ category.name }}
              </van-button>
            </van-grid-item>
          </van-grid>
        </section>
      </section>
      <!--三级分类-->
      <section class="album-category-container" v-if="showCategoryLevel3">
        <div class="album-category-title">
          <span>{{ draftAlbumInfo.categoryLevel2Name }}</span>
          <div class="album-more">
            <span>最多选择一个</span>
          </div>
        </div>
        <section>
          <van-grid :column-num="4" :border="false">
            <van-grid-item v-for="(category) in categoryLevel3" :key="category.id"
                           style="--van-grid-item-content-background: transparent; --van-grid-item-content-padding: 0.2rem;">
              <van-button
                  :type="selectedLevel3CategoryId === category.id ? 'danger' : 'default'"
                  plain
                  class="w-full"
                  size="mini"
                  @click="selectCategoryLevel3(category.id, category.name)">
                {{ category.name }}
              </van-button>
            </van-grid-item>
          </van-grid>
        </section>
      </section>
      <!--四级分类-->
      <section class="album-category-container" v-if="showCategoryLevel4">
        <div class="album-category-title">
          <span>{{ draftAlbumInfo.categoryLevel3Name }}</span>
          <div class="album-more">
            <span>最多选择一个</span>
          </div>
        </div>
        <section>
          <van-grid :column-num="4" :border="false">
            <van-grid-item v-for="(category) in categoryLevel4" :key="category.id"
                           style="--van-grid-item-content-background: transparent; --van-grid-item-content-padding: 0.2rem;">
              <van-button
                  :type="selectedLevel4CategoryId === category.id ? 'danger' : 'default'"
                  plain
                  class="w-full"
                  size="mini"
                  @click="selectCategoryLevel4(category.id, category.name)">
                {{ category.name }}
              </van-button>
            </van-grid-item>
          </van-grid>
        </section>
      </section>
      <!--标签：推荐标签 + 自定义标签合并成一张卡，并上移到分类之后、属性之前。
          原来标签压在最底部，用户要滚过四级分类加四组属性才看得到，等于藏起来了-->
      <section class="album-tags__card album-tags__tagcard">
        <div class="selected-head">
          <span class="selected-head__title">标签</span>
          <span class="selected-head__tip">已选 {{ selectedTagIds.length + customTags.length }}/6，用户搜索时主要看这些词</span>
        </div>
        <div class="recommend-tags" v-if="recommendList.length">
          <span
              v-for="tg in recommendList"
              :key="tg.name"
              class="recommend-chip"
              :class="{'recommend-chip--on': isSelected(tg.id, tg.name)}"
              @click="selectTag(tg.id, tg.name)"
          >{{ tg.name }}</span>
        </div>
        <!-- 候选为空有两种原因：满 6 个（去掉才有的选）或这个频道确实没词了（让用户自己写），文案要分开 -->
        <p class="recommend-empty" v-else>
          {{ selectedTagIds.length + customTags.length >= 6 ? '6 个标签都选满了，点上面的 × 可以去掉' : '暂时没有更多推荐词，直接在下面自己写一个' }}
        </p>
        <p class="recommend-source" v-if="!recommendFromOps">通用建议词，运营给该频道配置标签后会替换成更贴合的词</p>
        <div class="custom-tag-row">
          <van-field v-model="customerTag"
                     clearable
                     maxlength="15"
                     spellcheck
                     class="custom-tag-field"
                     placeholder="没合适的？自己写一个，最多15字"
                     @keyup.enter="addCustomerTag"/>
          <button type="button"
                  class="custom-tag-btn"
                  :disabled="!customerTag || !customerTag.trim()"
                  @click="addCustomerTag">添加
          </button>
        </div>
        <div class="custom-tag-list" v-if="customTags.length">
          <span class="custom-tag-chip"
                v-for="(tg, index) in customTags"
                :key="tg"
                @click="removeCustomerTag(index)">
            {{ tg }}<van-icon name="cross"/>
          </span>
        </div>
      </section>
      <!--四级属性名称-->
      <section class="album-attribute-container" v-for="(attribute) in categoryLevel4AttributeWithValues">
        <div class="album-attribute-title">
          <span>{{ attribute.categoryAttribute.attributeName }}</span>
          <div class="album-attribute-more">
            <span>已选 {{ countSelectedByAttribute(attribute.categoryAttribute.id) }}/{{ attribute.categoryAttribute.maxSelection || '不限' }}</span>
          </div>
        </div>
        <section>
          <van-grid :column-num="4" :border="false">
            <van-grid-item v-for="(attributeValue,index) in attribute.attributeValues" :key="index"
                           style="--van-grid-item-content-background: transparent; --van-grid-item-content-padding: 0.2rem;">
              <van-button
                  :type="isAttributeValueSelected(attributeValue.id) ? 'danger' : 'default'"
                  plain
                  class="w-full"
                  size="mini"
                  @click="selectAttribute(attributeValue.id,attributeValue.val,attribute.categoryAttribute.id,attribute.categoryAttribute.attributeName,attribute.categoryAttribute.maxSelection)">
                {{ attributeValue.val }}
              </van-button>
            </van-grid-item>
          </van-grid>
        </section>
      </section>
      <!--三级属性名称-->
      <section class="album-attribute-container" v-for="(attribute) in categoryLevel3AttributeWithValues">
        <div class="album-attribute-title">
          <span>{{ attribute.categoryAttribute.attributeName }}</span>
          <div class="album-attribute-more">
            <span>已选 {{ countSelectedByAttribute(attribute.categoryAttribute.id) }}/{{ attribute.categoryAttribute.maxSelection || '不限' }}</span>
          </div>
        </div>
        <section>
          <van-grid :column-num="4" :border="false">
            <van-grid-item v-for="(attributeValue,index) in attribute.attributeValues" :key="index"
                           style="--van-grid-item-content-background: transparent; --van-grid-item-content-padding: 0.2rem;">
              <van-button
                  :type="isAttributeValueSelected(attributeValue.id) ? 'danger' : 'default'"
                  plain
                  class="w-full"
                  size="mini"
                  @click="selectAttribute(attributeValue.id,attributeValue.val,attribute.categoryAttribute.id,attribute.categoryAttribute.attributeName,attribute.categoryAttribute.maxSelection)">
                {{ attributeValue.val }}
              </van-button>
            </van-grid-item>
          </van-grid>
        </section>
      </section>
      <!--二级属性名称-->
      <section class="album-attribute-container" v-for="(attribute) in categoryLevel2AttributeWithValues">
        <div class="album-attribute-title">
          <span>{{ attribute.categoryAttribute.attributeName }}</span>
          <div class="album-attribute-more">
            <span>已选 {{ countSelectedByAttribute(attribute.categoryAttribute.id) }}/{{ attribute.categoryAttribute.maxSelection || '不限' }}</span>
          </div>
        </div>
        <section>
          <van-grid :column-num="4" :border="false">
            <van-grid-item v-for="(attributeValue,index) in attribute.attributeValues" :key="index"
                           style="--van-grid-item-content-background: transparent; --van-grid-item-content-padding: 0.2rem;">
              <van-button
                  :type="isAttributeValueSelected(attributeValue.id) ? 'danger' : 'default'"
                  plain
                  class="w-full"
                  size="mini"
                  @click="selectAttribute(attributeValue.id,attributeValue.val,attribute.categoryAttribute.id,attribute.categoryAttribute.attributeName,attribute.categoryAttribute.maxSelection)">
                {{ attributeValue.val }}
              </van-button>
            </van-grid-item>
          </van-grid>
        </section>
      </section>
      <!--一级属性名称-->
      <section class="album-attribute-container" v-for="(attribute) in categoryLevel1AttributeWithValues">
        <div class="album-attribute-title">
          <span>{{ attribute.categoryAttribute.attributeName }}</span>
          <div class="album-attribute-more">
            <span>已选 {{ countSelectedByAttribute(attribute.categoryAttribute.id) }}/{{ attribute.categoryAttribute.maxSelection || '不限' }}</span>
          </div>
        </div>
        <section>
          <van-grid :column-num="4" :border="false">
            <van-grid-item v-for="(attributeValue,index) in attribute.attributeValues" :key="index"
                           style="--van-grid-item-content-background: transparent; --van-grid-item-content-padding: 0.2rem;">
              <van-button
                  :type="isAttributeValueSelected(attributeValue.id) ? 'danger' : 'default'"
                  plain
                  class="w-full"
                  size="mini"
                  @click="selectAttribute(attributeValue.id,attributeValue.val,attribute.categoryAttribute.id,attribute.categoryAttribute.attributeName,attribute.categoryAttribute.maxSelection)">
                {{ attributeValue.val }}
              </van-button>
            </van-grid-item>
          </van-grid>
        </section>
      </section>
      <div class="album-tags__footer">
        <van-button type="primary" round block @click="confirm" :disabled="!canConfirm">确认
        </van-button>
      </div>
    </section>
    <loading v-if="showLoading"></loading>
    <alert-tip v-if="showAlert" @closeTip="showAlert = false" :alertText="alertText"></alert-tip>
  </div>
</template>
<script setup lang="ts">
import Loading from "@/components/common/Loading.vue";
import HeaderTop from "@/components/layout/header/HeaderTop.vue";
import {useRoute, useRouter} from "vue-router";
import {backToAlbumForm} from "@/utils/album_form_nav.ts";
import {computed, onMounted, ref} from "vue";
import {useAlbumStore} from "@/stores/album_store.ts";
import {storeToRefs} from "pinia";
import AlertTip from "@/components/common/AlertTip.vue";
import {showToast} from "vant";
import {AlbumAlbumAttributeValueCreator} from "@/models/album.ts";

const route = useRoute();
const router = useRouter();
const showLoading = ref(true);
const {
  getCategoryByChannel,
  getTagsByCategory,
  getTagsByChannel,
  getChildrenCategoryByChannel,
  getCategoryAttributesWithValueByCategoryId
} = useAlbumStore();
const {
  // categoryLevel1Id,
  // categoryLevel1Name,
  // categoryLevel2Id,
  // categoryLevel2Name,
  // categoryLevel3Id,
  // categoryLevel3Name,
  // categoryLevel4Id,
  // categoryLevel4Name,
  draftAlbumInfo,
  tagIds,
  tagNames,
  attrWithVals
} = storeToRefs(useAlbumStore());
/**
 * 只要选了内容分类就允许确认：
 * 原来只有一路点到没有子分类时才置 true，用户想在一级分类就收手会以为按钮坏了
 */
const canConfirm = computed(() => Boolean(draftAlbumInfo.value.categoryLevel1Id));
const customerTag = ref();
// 自定义标签（确认时并入 tagNames）
const customTags = ref<string[]>([]);

// 添加自定义标签：去空格、去重、与推荐标签共享 6 个上限
const addCustomerTag = () => {
  const name = (customerTag.value || "").trim();
  if (!name) {
    showToast("请输入标签内容");
    return;
  }
  if (customTags.value.includes(name)) {
    showToast("该标签已添加");
    return;
  }
  if (selectedTagIds.value.length + customTags.value.length >= 6) {
    showAlert.value = true;
    alertText.value = "最多选择6个标签";
    return;
  }
  customTags.value.push(name);
  customerTag.value = "";
}

const removeCustomerTag = (index: number) => {
  customTags.value.splice(index, 1);
}
// 一级分类，默认展示
const categoryLevel1 = ref([]);
const selectedLevel1CategoryId = ref(null);
// 二级分类
const showCategoryLevel2 = ref(false);
const categoryLevel2 = ref([]);
const selectedLevel2CategoryId = ref(null);
// 三级分类
const showCategoryLevel3 = ref(false);
const categoryLevel3 = ref([]);
const selectedLevel3CategoryId = ref(null);
// 四级分类
const showCategoryLevel4 = ref(false);
const categoryLevel4 = ref([]);
const selectedLevel4CategoryId = ref(null);
// 标签相关
const tags = ref([]);
// 频道级推荐标签（还没选一级分类时用，字段是 ct_tag.name）
const channelTags = ref([]);
const showTags = ref(false);
const showAlert = ref(false);
const alertText = ref("");
// 被选择中的标签ID集合
const selectedTagIds = ref([]);
// 被选中的标签名称
const selectedTagNames = ref([]);
// 一级属性值集合
const categoryLevel1AttributeWithValues = ref([]);
// 二级属性值集合
const categoryLevel2AttributeWithValues = ref([]);
// 三级属性值集合
const categoryLevel3AttributeWithValues = ref([]);
// 四级属性值集合
const categoryLevel4AttributeWithValues = ref([]);
// 被选择中的属性值ID集合
const selectedAttributeValueIds = ref([]);
// 被选中的属性值名称
const selectedAttributeValueNames = ref([]);
// 创建一个空 Map(key:attributeId，value:已经选择的属性Count)
const selectAttributeCount = new Map();
// 被选中的属性
const selectAttributeIdWithNames = new Map();

/** 属性值跟着分类走：分类一变，之前选的属性可能已不在候选里，必须一起清掉，否则会提交无效标签 */
const resetAttributeSelection = () => {
  selectedAttributeValueIds.value = [];
  selectedAttributeValueNames.value = [];
  selectAttributeCount.clear();
  selectAttributeIdWithNames.clear();
};

const isSameCategory = (current: any, next: any) => String(current ?? '') === String(next ?? '');

onMounted(async () => {
  showLoading.value = false;
  categoryLevel1.value = await getCategoryByChannel(route.query.channelId as string, "0");
  // 频道级推荐标签：用户还没点一级分类时也要有词可选，不能只靠通用词库
  if (route.query.channelId) {
    channelTags.value = await getTagsByChannel(String(route.query.channelId), 8);
  }
  await restoreSelections();
})

/**
 * 二次进入本页时还原上次的选中态（创建页 ↔ 标签页经常来回切）。
 * 不还原的话页面是空的，用户一按「确认」就会把已选标签和属性全清掉。
 */
const restoreSelections = async () => {
  const draft = draftAlbumInfo.value;
  if (!draft.categoryLevel1Id) {
    return;
  }
  // 逐级重放，重建「二级/三级/四级候选列表 + 已选层级名称」
  const level2Id = draft.categoryLevel2Id;
  const level3Id = draft.categoryLevel3Id;
  const level4Id = draft.categoryLevel4Id;
  await selectCategoryLevel1(draft.categoryLevel1Id, draft.categoryLevel1Name);
  if (level2Id) {
    await selectCategoryLevel2(level2Id, draft.categoryLevel2Name);
  }
  if (level2Id && level3Id) {
    await selectCategoryLevel3(level3Id, draft.categoryLevel3Name);
  }
  if (level3Id && level4Id) {
    await selectCategoryLevel4(level4Id, draft.categoryLevel4Name);
  }
  restoreSelectedTagsAndAttrs();
};

const restoreSelectedTagsAndAttrs = () => {
  resetAttributeSelection();
  (attrWithVals.value || []).forEach((value: any) => {
    if (!value?.attributeValueId) {
      return;
    }
    selectedAttributeValueIds.value.push(value.attributeValueId);
    selectedAttributeValueNames.value.push(value.attributeValueName);
    selectAttributeIdWithNames.set(value.attributeValueId, `${value.attributeId}:${value.attributeName}`);
    selectAttributeCount.set(value.attributeId, (selectAttributeCount.get(value.attributeId) || 0) + 1);
  });
  selectedTagIds.value = [];
  selectedTagNames.value = [];
  customTags.value = [];
  const ids = tagIds.value || [];
  (tagNames.value || []).forEach((name: string, index: number) => {
    // id 串与名称串严格按位置对齐，自定义标签的 id 位是空串：
    // 这样判断"是不是自定义标签"只看当前位有没有 id，不依赖 ids 长度前缀
    const id = (ids[index] || "").trim();
    if (id) {
      selectedTagIds.value.push(id);
      selectedTagNames.value.push(name);
    } else {
      customTags.value.push(name);
    }
  });
};

/**
 * 一级分类选择
 * @param chooseCategoryLevel1Id 一级分类ID
 * @param chooseCategoryLevel1Name 一级分类名称
 */
const selectCategoryLevel1 = async (chooseCategoryLevel1Id: string, chooseCategoryLevel1Name: string) => {
  const switched = !isSameCategory(selectedLevel1CategoryId.value, chooseCategoryLevel1Id);
  draftAlbumInfo.value.categoryLevel1Id = chooseCategoryLevel1Id;
  draftAlbumInfo.value.categoryLevel1Name = chooseCategoryLevel1Name;
  selectedLevel1CategoryId.value = chooseCategoryLevel1Id;
  // 切换分类时先收起下级列表并清空选中态，避免残留上一次的分类数据
  selectedLevel2CategoryId.value = null;
  selectedLevel3CategoryId.value = null;
  selectedLevel4CategoryId.value = null;
  categoryLevel2.value = [];
  categoryLevel3.value = [];
  categoryLevel4.value = [];
  showCategoryLevel2.value = false;
  showCategoryLevel3.value = false;
  showCategoryLevel4.value = false;
  // 点击一级分类后，需要把此层级下的数据清空
  draftAlbumInfo.value.categoryLevel2Id = null;
  draftAlbumInfo.value.categoryLevel2Name = null;
  draftAlbumInfo.value.categoryLevel3Id = null;
  draftAlbumInfo.value.categoryLevel3Name = null;
  draftAlbumInfo.value.categoryLevel4Id = null;
  draftAlbumInfo.value.categoryLevel4Name = null;
  // 只有真的换了一级分类才清标签与属性：原来重复点同一个分类也会被清空，刚选好的标签莫名消失
  if (switched) {
    selectedTagIds.value = [];
    selectedTagNames.value = [];
    resetAttributeSelection();
  }
  // 查找对应的二级分类信息
  let categoryLevel2List = await getCategoryByChannel(route.query.channelId as string, chooseCategoryLevel1Id);
  if (categoryLevel2List.length > 0) {
    categoryLevel2.value = categoryLevel2List;
    showCategoryLevel2.value = true;
  }
  // 查找分类关联的属性信息
  categoryLevel1AttributeWithValues.value = await getCategoryAttributesWithValueByCategoryId(chooseCategoryLevel1Id);

  tags.value = await getTagsByCategory(chooseCategoryLevel1Id);
  showTags.value = true;
}

/**
 * 二级分类选择
 * @param chooseCategoryLevel2Id 二级分类ID
 * @param chooseCategoryLevel2Name 二级分类名称
 */
const selectCategoryLevel2 = async (chooseCategoryLevel2Id: string, chooseCategoryLevel2Name: string) => {
  const switched = !isSameCategory(selectedLevel2CategoryId.value, chooseCategoryLevel2Id);
  draftAlbumInfo.value.categoryLevel2Id = chooseCategoryLevel2Id;
  draftAlbumInfo.value.categoryLevel2Name = chooseCategoryLevel2Name;
  selectedLevel2CategoryId.value = chooseCategoryLevel2Id;
  // 切换二级分类时先收起三级、四级列表
  selectedLevel3CategoryId.value = null;
  selectedLevel4CategoryId.value = null;
  categoryLevel3.value = [];
  categoryLevel4.value = [];
  showCategoryLevel3.value = false;
  showCategoryLevel4.value = false;
  // 点击二级分类后，需要把此层级下的数据清空
  draftAlbumInfo.value.categoryLevel3Id = null;
  draftAlbumInfo.value.categoryLevel3Name = null;
  draftAlbumInfo.value.categoryLevel4Id = null;
  draftAlbumInfo.value.categoryLevel4Name = null;
  if (switched) {
    resetAttributeSelection();
  }
  let categoryLevels = await getChildrenCategoryByChannel(route.query.channelId as string, chooseCategoryLevel2Id);
  if (categoryLevels.length > 0) {
    categoryLevel3.value = categoryLevels;
    showCategoryLevel3.value = true;
  }
  // 查找分类关联的属性
  categoryLevel2AttributeWithValues.value = await getCategoryAttributesWithValueByCategoryId(chooseCategoryLevel2Id);
}

/**
 * 三级分类选择
 * @param chooseCategoryLevel3Id 三级分类ID
 * @param chooseCategoryLevel3Name 三级分类名称
 */
const selectCategoryLevel3 = async (chooseCategoryLevel3Id: string, chooseCategoryLevel3Name: string) => {
  const switched = !isSameCategory(selectedLevel3CategoryId.value, chooseCategoryLevel3Id);
  draftAlbumInfo.value.categoryLevel3Id = chooseCategoryLevel3Id;
  draftAlbumInfo.value.categoryLevel3Name = chooseCategoryLevel3Name;
  selectedLevel3CategoryId.value = chooseCategoryLevel3Id;
  // 切换三级分类时先收起四级列表
  selectedLevel4CategoryId.value = null;
  categoryLevel4.value = [];
  showCategoryLevel4.value = false;
  // 点击三级分类后，需要把此层级下的数据清空
  draftAlbumInfo.value.categoryLevel4Id = null;
  draftAlbumInfo.value.categoryLevel4Name = null;
  if (switched) {
    resetAttributeSelection();
  }
  // 查找对应的三级分类信息
  let categoryLevel4List = await getChildrenCategoryByChannel(route.query.channelId as string, chooseCategoryLevel3Id);
  if (categoryLevel4List.length > 0) {
    categoryLevel4.value = categoryLevel4List;
    showCategoryLevel4.value = true;
  }
  // 查找分类关联的属性信息
  categoryLevel3AttributeWithValues.value = await getCategoryAttributesWithValueByCategoryId(chooseCategoryLevel3Id);
}

/**
 * 四级分类选择
 * @param chooseCategoryLevel4Id 四级分类ID
 * @param chooseCategoryLevel4Name 四级分类名称
 */
const selectCategoryLevel4 = async (chooseCategoryLevel4Id: string, chooseCategoryLevel4Name: string) => {
  const switched = !isSameCategory(selectedLevel4CategoryId.value, chooseCategoryLevel4Id);
  draftAlbumInfo.value.categoryLevel4Id = chooseCategoryLevel4Id;
  draftAlbumInfo.value.categoryLevel4Name = chooseCategoryLevel4Name;
  selectedLevel4CategoryId.value = chooseCategoryLevel4Id;
  if (switched) {
    resetAttributeSelection();
  }
  categoryLevel4AttributeWithValues.value = await getCategoryAttributesWithValueByCategoryId(chooseCategoryLevel4Id);
}

// 运营还没给该分类配推荐标签时的兜底词库：
// 标签库(ct_tag)目前是空的，直接显示空卡会让「标签」看起来像坏掉了
const COMMON_TAGS = ['睡前', '通勤', '亲子', '放松', '助眠', '涨知识', '零基础', '经典'];

/**
 * 推荐标签列表，三级兜底：
 * 1. 一级分类配置的运营标签（最贴合，ct_category_tag_relation）；
 * 2. 该频道所有一级分类的标签聚合（用户常在一级分类就收手，不能因此看不到推荐词）；
 * 3. 前端通用词库（运营完全没配时的最后兜底）。
 * 通用词没有 id（id 为空），选中后按名称参与判重，和自定义标签走同一套逻辑。
 */
const recommendList = computed(() => {
  // 已选词不再留在候选里：留着的话点它只是取消选中，用户会以为标签没生效
  const pickedNames = new Set([...selectedTagNames.value, ...customTags.value]);
  if (tags.value.length) {
    return tags.value
        .filter((tg: any) => !pickedNames.has(tg.tagName))
        .map((tg: any) => ({id: String(tg.id), name: tg.tagName}));
  }
  if (channelTags.value.length) {
    return channelTags.value
        .filter((tg: any) => !pickedNames.has(tg.name))
        .map((tg: any) => ({id: String(tg.id), name: tg.name}));
  }
  return COMMON_TAGS.filter(name => !pickedNames.has(name)).map(name => ({id: '', name}));
});

// 展示的是运营配置的标签（分类级或频道级）还是纯前端兜底词，文案要说清，不然像在怪运营没配
const recommendFromOps = computed(() => Boolean(tags.value.length || channelTags.value.length));

const isSelected = (tagId: string, tagName?: string) => {
  // 通用标签没有 id，用名称判重；有 id 的按 id 判重
  return tagId ? selectedTagIds.value.includes(tagId) : selectedTagNames.value.includes(tagName || '');
}

const selectTag = (tagId: string, tagName: string) => {
  const index = tagId
      ? selectedTagIds.value.indexOf(tagId)
      : selectedTagNames.value.indexOf(tagName);
  if (index > -1) {
    // 如果存在则取消选择
    selectedTagIds.value.splice(index, 1);
    selectedTagNames.value.splice(index, 1);
  } else if (selectedTagIds.value.length + customTags.value.length >= 6) {
    showAlert.value = true;
    alertText.value = '最多选择6个标签';
    return;
  } else {
    // 如果不存在则添加到选中数组
    selectedTagIds.value.push(tagId);
    selectedTagNames.value.push(tagName);
  }
}

// 判断属性值是否被选中
const isAttributeValueSelected = (attributeValueId: string) => {
  // 判断 attributeValueId 是否在 selectedAttributeValueIds 中
  return selectedAttributeValueIds.value.includes(attributeValueId);
}

const selectAttribute = (attributeValueId: string, attributeValueName: string, attributeId: string, attributeName: string, maxSelection: number) => {
  // 检查 attributeValueId 是否已经在 selectedAttributeValueIds 中
  const index = selectedAttributeValueIds.value.indexOf(attributeValueId);
  if (index > -1) {
    // 如果存在则取消选择
    selectedAttributeValueIds.value.splice(index, 1);
    selectedAttributeValueNames.value.splice(index, 1);
    // 减少对应 attributeId 的计数
    const count = selectAttributeCount.get(attributeId) || 0;
    selectAttributeCount.set(attributeId, count - 1);
    selectAttributeIdWithNames.delete(attributeValueId);
  } else if (selectedAttributeValueIds.value.length >= 10) {
    showAlert.value = true;
    alertText.value = '最多选择10个属性';
    return;
  } else {
    // 获取当前属性的计数
    const count = selectAttributeCount.get(attributeId) || 0;
    if (count >= maxSelection) {
      showToast('最多选择' + maxSelection + "个");
      return;
    }
    // 如果不存在则添加到选中数组
    selectedAttributeValueIds.value.push(attributeValueId);
    selectedAttributeValueNames.value.push(attributeValueName);
    selectAttributeCount.set(attributeId, count + 1);
    selectAttributeIdWithNames.set(attributeValueId, attributeId + ":" + attributeName);
  }
}

/**
 * 已选汇总：把「分类层级 + 属性 + 标签」摊平成 chips。
 * 之前选中态只体现在各个分组按钮的颜色上，页面一长就看不到自己选了什么，容易漏选或重复选。
 */
interface SelectedChip {
  key: string;
  label: string;
  kind: 'cat' | 'attr' | 'tag' | 'custom';
  value: string;
  index?: number;
}

const selectedChips = computed<SelectedChip[]>(() => {
  const chips: SelectedChip[] = [];
  const draft = draftAlbumInfo.value;
  const categories: Array<[string, any]> = [
    ['categoryLevel1Name', draft.categoryLevel1Name],
    ['categoryLevel2Name', draft.categoryLevel2Name],
    ['categoryLevel3Name', draft.categoryLevel3Name],
    ['categoryLevel4Name', draft.categoryLevel4Name],
  ];
  categories.forEach(([key, name]) => {
    if (name) {
      chips.push({key: `cat-${key}`, label: String(name), kind: 'cat', value: String(name)});
    }
  });
  selectedAttributeValueIds.value.forEach((id: string, index: number) => {
    chips.push({
      key: `attr-${id}`,
      label: selectedAttributeValueNames.value[index] || String(id),
      kind: 'attr',
      value: String(id),
    });
  });
  selectedTagIds.value.forEach((id: string, index: number) => {
    chips.push({
      // 通用标签的 id 是空串，key 里带上位置才不会撞 key
      key: `tag-${index}-${id}`,
      label: selectedTagNames.value[index] || String(id),
      kind: 'tag',
      value: String(id),
    });
  });
  customTags.value.forEach((name: string, index: number) => {
    chips.push({key: `custom-${index}-${name}`, label: name, kind: 'custom', value: name, index});
  });
  return chips;
});

/** 每个属性组已选多少个（用于「已选 n/max」提示）。Map 非响应式，靠已选数组触发重算 */
const countSelectedByAttribute = (attributeId: string) => {
  return selectedAttributeValueIds.value.filter((valueId: string) => {
    const attrIdWithName = selectAttributeIdWithNames.get(valueId) || '';
    return attrIdWithName.split(':')[0] === String(attributeId);
  }).length;
};

/** 去掉一个已选 chip：分类不支持在此删除（会牵动下级候选列表），到对应分组点掉即可 */
const removeChip = (chip: SelectedChip) => {
  if (chip.kind === 'attr') {
    const attrIdWithName = selectAttributeIdWithNames.get(chip.value) || '';
    const [attributeId, attributeName] = attrIdWithName.split(':');
    selectAttribute(chip.value, chip.label, attributeId, attributeName, 1);
    return;
  }
  if (chip.kind === 'tag') {
    selectTag(chip.value, chip.label);
    return;
  }
  if (chip.kind === 'custom' && typeof chip.index === 'number') {
    removeCustomerTag(chip.index);
  }
};

const confirm = () => {
  // 推荐标签 + 自定义标签一起回填；自定义标签没有 id，补空串占位保证两个数组等长
  tagNames.value = [...selectedTagNames.value, ...customTags.value];
  tagIds.value = [...selectedTagIds.value, ...customTags.value.map(() => "")];
  // 先清空旧数据
  attrWithVals.value = [];
  // 重新构建
  for (let i = 0; i < selectedAttributeValueIds.value.length; i++) {
    const attributeValueId = selectedAttributeValueIds.value[i];
    const attrIdWithName = selectAttributeIdWithNames.get(attributeValueId);
    const attrIdWithNameArr = attrIdWithName.split(":");
    const attrVal = {
      attributeId: attrIdWithNameArr[0],
      attributeName: attrIdWithNameArr[1],
      attributeValueId: selectedAttributeValueIds.value[i],
      attributeValueName: selectedAttributeValueNames.value[i],
      attributeValueOrder: i,
    } as AlbumAlbumAttributeValueCreator;
    attrWithVals.value.push(attrVal);
  }
  // 退回原来那条表单记录，不要 push 新的 albumCreate（否则返回会再退回本页）
  backToAlbumForm(router);
}
</script>

<style lang="scss" scoped>
.album-tags {
  --ac-primary: #ee5b3f;
  --ac-text: #25272c;
  --ac-text-sub: #8a93a3;
  --ac-text-placeholder: #b9c1cd;
  --ac-inset-bg: #f5f7fb;
  --ac-card-shadow: 0 0.1rem 0.6rem rgba(31, 51, 82, 0.06), 0 0.02rem 0.12rem rgba(31, 51, 82, 0.04);
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  right: 0;
  bottom: 0;
  // 与创建专辑页保持同一套浅色底：浅蓝白渐变 + 顶部淡蓝光晕
  // fixed 全屏容器不吃 #app 的 padding-top（--st-top），必须自己让出状态栏：
  // 否则顶栏会滑到系统状态栏底下，返回箭头点不到（截图反馈"找不到返回"）
  padding: var(--st-top, 0px) 0.6rem 4.6rem;
  background-color: #f5f8fc;
  background-image:
          radial-gradient(120% 42% at 50% -6%, rgba(49, 144, 232, 0.16) 0%, rgba(49, 144, 232, 0) 72%),
          linear-gradient(180deg, #f4f8fd 0%, #f8fafd 46%, #f2f5fa 100%);
  background-repeat: no-repeat;
  overflow-y: auto;
  z-index: 1000;
  color: var(--ac-text);

  // 导航栏通栏
  :deep(#head_top) {
    margin: 0 -0.6rem 0.5rem;
  }

  // 所有分组统一成白色卡片：圆角 + 轻投影，与浅色底拉开层级
  &__card,
  .album-category-container,
  .album-attribute-container,
  .album-tag-container {
    background-color: #fff;
    border-radius: $border-radius-mx;
    box-shadow: var(--ac-card-shadow);
    margin-bottom: 0.55rem;
    padding: 0 0.9rem 0.55rem;
    overflow: hidden;
  }

  &__custom {
    padding: 0.6rem 0.9rem;
  }

  // 已选汇总条：常驻在顶部，白卡 + 实心小 chip，和下方“待选”按钮的浅底胶囊形成对比
  &__selected {
    padding: 0.6rem 0.9rem 0.5rem;
    // 吸顶：滚动到下半页时仍能看到自己选了什么
    position: sticky;
    top: 0;
    z-index: 10;
    background-color: #fff;
  }

  .selected-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.5rem;

    &__title {
      font-size: 0.72rem;
      font-weight: 600;
      color: var(--ac-text);
    }

    &__tip {
      font-size: 0.58rem;
      color: var(--ac-text-sub);
    }
  }

  .selected-list {
    display: flex;
    flex-wrap: wrap;
    gap: 0.3rem;
    padding-top: 0.45rem;
  }

  .selected-chip {
    display: inline-flex;
    align-items: center;
    gap: 0.14rem;
    padding: 0.16rem 0.42rem 0.16rem 0.5rem;
    border-radius: 999px;
    font-size: 0.6rem;
    line-height: 1.5;
    color: var(--ac-primary);
    background-color: rgba(247, 91, 82, 0.09);
    border: 1px solid rgba(247, 91, 82, 0.22);

    .van-icon {
      font-size: 0.56rem;
      color: rgba(238, 91, 63, 0.75);
    }

    // 分类层级只展示不可点删除：删掉一级会让下级候选全部失效
    &--fixed {
      padding-right: 0.5rem;
      color: #5b6472;
      background-color: var(--ac-inset-bg);
      border-color: #e8edf4;
      cursor: default;
    }
  }

  .selected-empty {
    margin: 0.4rem 0 0;
    font-size: 0.6rem;
    color: var(--ac-text-placeholder);
  }

  // 分类字典为空时的说明文案（频道没配分类 / 一级没配子分类）
  .album-category-empty {
    margin: 0.2rem 0;
    padding: 0.55rem 0.7rem;
    font-size: 0.6rem;
    line-height: 1.5;
    color: var(--ac-text-secondary, #8a94a6);
    background: var(--ac-inset-bg, #f6f8fb);
    border-radius: 0.4rem;
  }

  // 分组标题行
  .album-category-title,
  .album-attribute-title,
  .album-tag-title {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.5rem;
    padding: 0.7rem 0 0.4rem;

    span,
    .album-more span,
    .album-attribute-more span,
    .album-tag-more span {
      font-size: 0.58rem;
      line-height: 1.5;
      color: var(--ac-text-sub);
    }

    span:first-of-type {
      font-size: 0.75rem;
      font-weight: 600;
      color: var(--ac-text);
    }
  }

  // 选项（分类 / 属性 / 标签）：统一为胶囊 chip，去掉原来的蓝红混搭小人字按钮
  :deep(.van-grid-item__content) {
    background-color: transparent;
    padding: 0.18rem;
  }

  :deep(.van-button--mini) {
    width: 100%;
    height: 1.8rem;
    padding: 0 0.2rem;
    border-radius: 999px;
    font-size: 0.65rem;
    line-height: 1.62rem;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  :deep(.van-button--default.van-button--plain) {
    color: #5b6472;
    background-color: var(--ac-inset-bg);
    border-color: #e8edf4;
  }

  :deep(.van-button--danger.van-button--plain) {
    color: var(--ac-primary);
    background-color: rgba(247, 91, 82, 0.09);
    border-color: rgba(247, 91, 82, 0.45);
    font-weight: 500;
  }

  // 自定义标签输入行
  .custom-tag-row {
    display: flex;
    align-items: center;
    gap: 0.55rem;
  }

  // 推荐标签：横排胶囊，选中态用主色描边+浅底，和下面的分类/属性按钮区分开
  .recommend-tags {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
    padding: 0.45rem 0 0.15rem;
  }

  .recommend-chip {
    display: inline-flex;
    align-items: center;
    height: 1.8rem;
    padding: 0 0.75rem;
    border: 1px solid #e8edf4;
    border-radius: 999px;
    background-color: var(--ac-inset-bg);
    font-size: 0.65rem;
    color: #5b6472;
    transition: all $transition-time-fast;

    &--on {
      color: var(--ac-primary);
      background-color: rgba(247, 91, 82, 0.09);
      border-color: rgba(247, 91, 82, 0.45);
      font-weight: 500;
    }
  }

  .recommend-empty {
    margin: 0.4rem 0 0.15rem;
    font-size: 0.62rem;
    line-height: 1.5;
    color: var(--ac-text-placeholder);
  }

  .recommend-source {
    margin: 0.1rem 0 0.25rem;
    font-size: 0.58rem;
    line-height: 1.5;
    color: var(--ac-text-placeholder);
  }

  :deep(.custom-tag-field.van-cell) {
    flex: 1;
    min-width: 0;
    padding: 0;
    background-color: transparent;

    &::after {
      display: none;
    }
  }

  :deep(.custom-tag-field .van-field__control) {
    font-size: 0.7rem;
    color: var(--ac-text);

    &::placeholder {
      font-size: 0.62rem;
      color: var(--ac-text-placeholder);
    }
  }

  .custom-tag-btn {
    flex-shrink: 0;
    height: 1.85rem;
    padding: 0 1rem;
    border: none;
    border-radius: 999px;
    font-size: 0.65rem;
    font-weight: 500;
    color: #fff;
    background-color: var(--ac-primary);
    box-shadow: 0 0.1rem 0.4rem rgba(247, 91, 82, 0.28);
    transition: opacity $transition-time-fast;

    &:active:not(:disabled) {
      opacity: 0.85;
    }

    &:disabled {
      opacity: 0.5;
      box-shadow: none;
    }
  }

  .custom-tag-list {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
    padding-top: 0.55rem;
  }

  .custom-tag-chip {
    display: inline-flex;
    align-items: center;
    gap: 0.15rem;
    padding: 0.22rem 0.55rem;
    border-radius: 999px;
    font-size: 0.6rem;
    color: var(--ac-primary);
    background-color: rgba(247, 91, 82, 0.09);
    border: 1px solid rgba(247, 91, 82, 0.22);

    .van-icon {
      font-size: 0.6rem;
    }

    &:active {
      opacity: 0.7;
    }
  }

  // 底部固定操作栏
  &__footer {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 1001;
    padding: 0.55rem 0.9rem calc(0.55rem + env(safe-area-inset-bottom));
    background-color: rgba(255, 255, 255, 0.94);
    backdrop-filter: blur(8px);
    border-top: 1px solid rgba(20, 32, 56, 0.06);
    box-shadow: 0 -0.12rem 0.7rem rgba(31, 51, 82, 0.07);

    :deep(.van-button) {
      height: 2.35rem;
      border: none;
      border-radius: 999px;
      font-size: 0.75rem;
      font-weight: 500;
    }

    :deep(.van-button--primary) {
      background-color: var(--ac-primary);
      border-color: var(--ac-primary);
      box-shadow: 0 0.1rem 0.45rem rgba(247, 91, 82, 0.3);
    }

    :deep(.van-button--primary.van-button--disabled) {
      opacity: 0.5;
      box-shadow: none;
    }
  }
}
</style>
