<template>
  <div class="quick-upload">
    <van-nav-bar
        :title="isAudio ? '上传音频' : '上传视频'"
        left-arrow
        fixed
        placeholder
        @click-left="goBack"
    />

    <van-form @submit="onSubmit">
      <!-- 媒体文件 -->
      <section class="qu-card">
        <div class="qu-card__title">媒体文件</div>
        <van-uploader
            v-model="fileList"
            :accept="isAudio ? 'audio/*' : 'video/*'"
            :max-count="1"
            :max-size="MAX_SIZE"
            :after-read="afterRead"
            :before-delete="onRemoveFile"
            @oversize="onOversize"
        >
          <div class="qu-uploader">
            <van-icon :name="isAudio ? 'music-o' : 'video-o'" size="1.6rem"/>
            <span>{{ isAudio ? '选择音频文件' : '选择视频文件' }}</span>
            <span class="qu-uploader__tip">单个文件不超过 {{ MAX_SIZE_MB }}MB</span>
          </div>
        </van-uploader>
        <div v-if="uploading" class="qu-status">
          <van-loading size="1rem"/>
          <span>上传中…</span>
        </div>
        <div v-else-if="playUrl" class="qu-status qu-status--ok">
          <van-icon name="passed"/>
          <span>已上传，时长 {{ formatDuration(durationInMs) }}</span>
        </div>
      </section>

      <!-- 标题与描述 -->
      <section class="qu-card">
        <van-field
            v-model="title"
            label="标题"
            placeholder="给这个作品起个名字"
            maxlength="40"
            show-word-limit
            :rules="[{required: true, message: '请填写标题'}]"
        />
        <van-field
            v-model="description"
            label="简介"
            type="textarea"
            rows="2"
            autosize
            maxlength="200"
            show-word-limit
            placeholder="补充一点介绍（选填）"
        />
      </section>

      <!-- 归属专辑 -->
      <section class="qu-card">
        <div class="qu-card__row" @click="openAlbumPicker">
          <span class="qu-card__label">归属专辑</span>
          <div class="qu-card__value">
            <template v-if="selectedAlbum">
              <img class="qu-card__cover" :src="selectedAlbum.coverUrl" alt=""/>
              <span>{{ selectedAlbum.name }}</span>
              <van-tag v-if="isLastSelected(selectedAlbum.id)" type="warning" round>上次选择</van-tag>
            </template>
            <span v-else class="qu-card__placeholder">请选择专辑</span>
            <van-icon name="arrow" class="qu-card__arrow"/>
          </div>
        </div>
        <div v-if="!albums.length && albumsLoaded" class="qu-empty">
          <span>你还没有创建专辑，先创建一个吧</span>
          <van-button size="small" type="primary" round @click="goCreateAlbum">创建专辑</van-button>
        </div>
      </section>

      <!-- 封面（可选） -->
      <section class="qu-card">
        <div class="qu-card__row">
          <span class="qu-card__label">封面</span>
          <div class="qu-card__value">
            <span class="qu-card__placeholder">默认使用专辑封面</span>
          </div>
        </div>
        <van-uploader v-model="coverList" accept="image/*" :max-count="1" :after-read="afterReadCover">
          <div class="qu-cover-uploader">
            <van-icon name="photograph" size="1.2rem"/>
            <span>自定义封面</span>
          </div>
        </van-uploader>
      </section>

      <div class="qu-actions">
        <van-button type="primary" round block :loading="submitting" native-type="submit">
          发布{{ isAudio ? '音频' : '视频' }}
        </van-button>
      </div>
    </van-form>

    <!-- 专辑选择 -->
    <van-popup v-model:show="showAlbumPicker" round position="bottom" :style="{height: '60%'}">
      <div class="qu-picker">
        <div class="qu-picker__header">
          <span>选择专辑</span>
          <van-icon name="cross" @click="showAlbumPicker = false"/>
        </div>
        <div class="qu-picker__body">
          <van-empty v-if="!albums.length" description="还没有专辑">
            <van-button size="small" type="primary" round @click="goCreateAlbum">去创建专辑</van-button>
          </van-empty>
          <div
              v-for="album in albums"
              :key="album.id"
              class="qu-picker__item"
              :class="{active: selectedAlbum?.id === album.id}"
              @click="selectAlbum(album)"
          >
            <img class="qu-picker__cover" :src="album.coverUrl" alt=""/>
            <div class="qu-picker__info">
              <div class="qu-picker__name">{{ album.name }}</div>
              <div class="qu-picker__meta">共 {{ mediaCountOf(album) }} 个作品</div>
            </div>
            <van-tag v-if="isLastSelected(album.id)" type="warning" round>上次选择</van-tag>
            <van-icon v-if="selectedAlbum?.id === album.id" name="success" class="qu-picker__check"/>
          </div>
        </div>
      </div>
    </van-popup>
  </div>
</template>

<script setup lang="ts">
import {computed, onMounted, ref} from "vue";
import {useRoute, useRouter} from "vue-router";
import {showToast} from "vant";
import type {Album} from "@/models/album.ts";
import {useAlbumStore} from "@/stores/album_store.ts";
import {useVideoStore} from "@/stores/video_store.ts";

const route = useRoute();
const router = useRouter();
const albumStore = useAlbumStore();
const videoStore = useVideoStore();

const MAX_SIZE_MB = 200;
const MAX_SIZE = MAX_SIZE_MB * 1024 * 1024;
const LAST_ALBUM_KEY = "tc-last-upload-album";

const isAudio = computed(() => String(route.query.type || "video") === "audio");

const fileList = ref<any[]>([]);
const coverList = ref<any[]>([]);
const albums = ref<Album[]>([]);
const albumsLoaded = ref(false);
const selectedAlbum = ref<Album | null>(null);
const lastSelectedAlbumId = ref<string>("");
const showAlbumPicker = ref(false);

const title = ref("");
const description = ref("");
const playUrl = ref("");
const coverUrl = ref("");
const sizeInBytes = ref(0);
const durationInMs = ref(0);
const uploading = ref(false);
const submitting = ref(false);

const formatDuration = (ms: number) => {
  const total = Math.round((ms || 0) / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
};

const isLastSelected = (albumId?: string | number) =>
    !!albumId && String(albumId) === String(lastSelectedAlbumId.value);

const mediaCountOf = (album: Album) => Number((album as any).mediaCount ?? (album as any).mediaNum ?? 0);

/** 本地读时长：上传接口取不到时兜底 */
const readDuration = (file: File): Promise<number> =>
    new Promise((resolve) => {
      const el = document.createElement(isAudio.value ? "audio" : "video");
      const url = URL.createObjectURL(file);
      el.preload = "metadata";
      el.onloadedmetadata = () => {
        const duration = Number.isFinite(el.duration) ? el.duration * 1000 : 0;
        URL.revokeObjectURL(url);
        resolve(duration);
      };
      el.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(0);
      };
      el.src = url;
    });

const onOversize = () => showToast(`文件不能超过 ${MAX_SIZE_MB}MB`);

const afterRead = async (item: any) => {
  const file: File = item?.file;
  if (!file) return;
  uploading.value = true;
  playUrl.value = "";
  try {
    const localDuration = await readDuration(file);
    const res = await videoStore.uploadVideo(file);
    playUrl.value = res?.videoUrl || "";
    sizeInBytes.value = res?.sizeInBytes || file.size || 0;
    durationInMs.value = res?.durationInSec ? Math.round(res.durationInSec * 1000) : Math.round(localDuration);
    if (!title.value) {
      title.value = file.name.replace(/\.[^.]+$/, "").slice(0, 40);
    }
    showToast("上传成功");
  } catch (e: any) {
    showToast(e?.message || "上传失败，请重试");
    fileList.value = [];
  } finally {
    uploading.value = false;
  }
};

const onRemoveFile = () => {
  playUrl.value = "";
  sizeInBytes.value = 0;
  durationInMs.value = 0;
  return true;
};

const afterReadCover = async (item: any) => {
  const file: File = item?.file;
  if (!file) return;
  try {
    coverUrl.value = await videoStore.uploadCover(file);
  } catch (e) {
    showToast("封面上传失败");
  }
};

const loadAlbums = async () => {
  try {
    // beginAlbumId 传空串后端会返回 400，从 0 开始分页
    const data = await albumStore.loadAlbums("0", 30);
    albums.value = Array.isArray(data) ? data : [];
  } catch (e) {
    albums.value = [];
  } finally {
    albumsLoaded.value = true;
  }
};

/** 默认选中上次使用的专辑；若从专辑页带着 albumId 进来，优先选中该专辑 */
const initDefaultAlbum = async () => {
  const queryAlbumId = String(route.query.albumId || "");
  const localLast = localStorage.getItem(LAST_ALBUM_KEY) || "";
  let serverLast: Album | null = null;
  try {
    serverLast = await albumStore.queryLastSelected();
  } catch (e) {
    serverLast = null;
  }
  lastSelectedAlbumId.value = String(serverLast?.id || localLast || "");
  const target = albums.value.find((a) => String(a.id) === queryAlbumId)
      || albums.value.find((a) => String(a.id) === lastSelectedAlbumId.value)
      || albums.value.find((a) => String(a.id) === localLast)
      || albums.value[0];
  selectedAlbum.value = target ?? null;
};

const openAlbumPicker = () => {
  if (!albums.length) {
    showToast("还没有专辑，请先创建专辑");
    return;
  }
  showAlbumPicker.value = true;
};

const selectAlbum = (album: Album) => {
  selectedAlbum.value = album;
  showAlbumPicker.value = false;
};

const goCreateAlbum = () => {
  showAlbumPicker.value = false;
  router.push({name: "albumCreate"});
};

const goBack = () => {
  if (window.history.length > 1) {
    router.back();
    return;
  }
  router.replace({name: "home"});
};

const onSubmit = async () => {
  if (!playUrl.value) {
    showToast("请先上传文件");
    return;
  }
  if (!selectedAlbum.value) {
    showToast("请选择归属专辑");
    openAlbumPicker();
    return;
  }
  submitting.value = true;
  try {
    const album = selectedAlbum.value;
    await videoStore.videoCreator({
      title: title.value.trim(),
      description: description.value,
      coverUrl: coverUrl.value || album.coverUrl || "",
      playUrl: playUrl.value,
      height: 0,
      width: 0,
      sizeInBytes: sizeInBytes.value,
      durationInMs: durationInMs.value,
      permissions: 0,
      albumId: String(album.id),
      albumName: album.name,
      mediaType: isAudio.value ? 1 : 0,
      tags: "",
    } as any);
    localStorage.setItem(LAST_ALBUM_KEY, String(album.id));
    showToast(isAudio.value ? "音频已发布" : "视频已发布");
    setTimeout(() => router.replace({name: "home"}), 600);
  } catch (e: any) {
    showToast(e?.message || "发布失败，请重试");
  } finally {
    submitting.value = false;
  }
};

onMounted(async () => {
  await loadAlbums();
  await initDefaultAlbum();
});
</script>

<style lang="scss" scoped>
.quick-upload {
  min-height: 100%;
  background: #f5f5f5;
  padding-bottom: 5rem;
  box-sizing: border-box;
}

.qu-card {
  background: #fff;
  margin: 0.6rem;
  padding: 0.7rem 0.8rem;
  border-radius: 0.7rem;

  &__title {
    font-size: 0.85rem;
    font-weight: 600;
    color: #222;
    margin-bottom: 0.6rem;
  }

  &__row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.35rem 0;
  }

  &__label {
    font-size: 0.82rem;
    color: #333;
    flex-shrink: 0;
  }

  &__value {
    display: flex;
    align-items: center;
    gap: 0.3rem;
    font-size: 0.8rem;
    color: #333;
    max-width: 70%;
  }

  &__cover {
    width: 1.5rem;
    height: 1.5rem;
    border-radius: 0.25rem;
    object-fit: cover;
  }

  &__placeholder {
    color: #bbb;
    font-size: 0.78rem;
  }

  &__arrow {
    color: #ccc;
  }
}

.qu-uploader {
  width: 100%;
  min-height: 6rem;
  border: 1px dashed #d9d9d9;
  border-radius: 0.6rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.25rem;
  color: #888;
  font-size: 0.8rem;
  background: #fafafa;

  &__tip {
    font-size: 0.68rem;
    color: #bbb;
  }
}

.qu-cover-uploader {
  display: flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.4rem 0.7rem;
  border: 1px dashed #d9d9d9;
  border-radius: 0.5rem;
  color: #888;
  font-size: 0.75rem;
}

.qu-status {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  margin-top: 0.5rem;
  font-size: 0.75rem;
  color: #888;

  &--ok {
    color: #07c160;
  }
}

.qu-empty {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  margin-top: 0.5rem;
  padding: 0.5rem 0.6rem;
  background: #fff9f0;
  border-radius: 0.5rem;
  font-size: 0.75rem;
  color: #b26a00;
}

.qu-actions {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 0.6rem 0.8rem calc(0.6rem + env(safe-area-inset-bottom));
  background: #fff;
  box-shadow: 0 -0.1rem 0.4rem rgba(0, 0, 0, 0.06);
}

.qu-picker {
  height: 100%;
  display: flex;
  flex-direction: column;

  &__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.8rem 1rem;
    font-size: 0.9rem;
    font-weight: 600;
    border-bottom: 1px solid #f2f2f2;
  }

  &__body {
    flex: 1;
    overflow-y: auto;
    padding: 0.4rem 0.6rem 1rem;
  }

  &__item {
    display: flex;
    align-items: center;
    gap: 0.55rem;
    padding: 0.55rem 0.4rem;
    border-radius: 0.5rem;

    &.active {
      background: #fff5ec;
    }
  }

  &__cover {
    width: 2.6rem;
    height: 2.6rem;
    border-radius: 0.35rem;
    object-fit: cover;
    flex-shrink: 0;
    background: #eee;
  }

  &__info {
    flex: 1;
    min-width: 0;
  }

  &__name {
    font-size: 0.85rem;
    color: #222;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__meta {
    font-size: 0.68rem;
    color: #999;
  }

  &__check {
    color: #ee5b3f;
  }
}
</style>