<template>
  <div class="hero-banner">
    <swiper :modules="modules as any" :autoplay="autoplayOptions as any"
            :loop="loopProp" :pagination="paginationProp" class="hero-swiper">
      <swiper-slide v-for="banner in banners" :key="banner.id">
        <div class="hero-slide" :style="{ background: banner.bg }" @click="openAlbum(banner.album)">
          <div class="hero-text">
            <span class="hero-kicker">{{ banner.kicker }}</span>
            <h2>{{ banner.title }}</h2>
            <p>{{ banner.subtitle }}</p>
            <button class="hero-btn" @click.stop="play(banner.album)">
              <van-icon name="play-circle" size="0.9rem"/> 立即收听
            </button>
          </div>
          <div class="hero-art">
            <img v-if="banner.album" :src="banner.album.coverUrl" :alt="banner.album.albumTitle"/>
          </div>
        </div>
      </swiper-slide>
    </swiper>
  </div>
</template>

<script setup lang="ts">
import {onMounted, ref} from "vue";
import {useRouter} from "vue-router";
import {Swiper, SwiperSlide} from 'swiper/vue';
import {Autoplay, Pagination} from 'swiper/modules';
import 'swiper/css';
import 'swiper/css/pagination';
import {useRecallStore} from "@/stores/recall_store.ts";
import {useAudioPlayerStore} from "@/stores/audio_player_store.ts";
import type {AlbumForRecallResp} from "@/models/album.ts";

interface Banner {
  id: string;
  kicker: string;
  title: string;
  subtitle: string;
  bg: string;
  album: AlbumForRecallResp | null;
}

const modules: any[] = [Autoplay, Pagination];
const autoplayOptions = {delay: 4200, disableOnInteraction: false};
const loopProp: any = true;
const paginationProp: any = {clickable: true};
const router = useRouter();
const player = useAudioPlayerStore();
const {recommendForUserTopK} = useRecallStore();
const albums = ref<AlbumForRecallResp[]>([]);

const palette = [
  'linear-gradient(120deg,#ff8a3d,#ff5f6d)',
  'linear-gradient(120deg,#5b6cff,#8b5cf6)',
  'linear-gradient(120deg,#16a394,#0e7490)',
];

const banners = ref<Banner[]>([
  {id: 'placeholder', kicker: '今日精选', title: '把好故事装进口袋', subtitle: '千万听众正在听', bg: palette[0], album: null},
  {id: 'placeholder-2', kicker: '编辑推荐', title: '每天一点新知识', subtitle: '通勤路上也能听', bg: palette[1], album: null},
  {id: 'placeholder-3', kicker: '限时免费', title: '经典好书免费听', subtitle: '听见文字的力量', bg: palette[2], album: null},
]);

onMounted(async () => {
  try {
    const data = await recommendForUserTopK(3);
    if (!data?.length) return;
    banners.value = data.slice(0, 3).map((album: AlbumForRecallResp, index: number) => ({
      id: album.albumId,
      kicker: ['今日精选', '编辑推荐', '限时免费'][index],
      title: album.albumTitle,
      subtitle: album.albumDesc || `${album.categoryLevel1Name || '有声书'} · 每天一点好声音`,
      bg: palette[index % palette.length],
      album,
    }));
  } catch (e) {
    console.warn('load hero banners failed', e);
  }
});

const play = (album: AlbumForRecallResp) => {
  if (!album) return;
  player.setPlaylist(banners.value.filter(b => b.album).map(b => ({
    id: b.album!.albumId,
    title: b.album!.albumTitle,
    cover: b.album!.coverUrl,
    creator: b.album!.categoryLevel1Name || '',
  })));
  player.playAlbum({
    albumId: album.albumId,
    creatorMemberId: album.creatorMemberId,
    title: album.albumTitle,
    cover: album.coverUrl,
    creator: album.categoryLevel1Name,
  });
};

const openAlbum = (album: AlbumForRecallResp) => {
  if (!album) return;
  router.push({path: '/album/albumDetail', query: {albumId: album.albumId, albumCreatorMemberId: album.creatorMemberId}});
};
</script>

<style lang="scss" scoped>
.hero-banner {
  border-radius: 0.8rem;
  overflow: hidden;
  box-shadow: 0 0.2rem 0.5rem rgba(0, 0, 0, 0.1);
}

.hero-swiper {
  height: 9.5rem;
}

.hero-slide {
  height: 9.5rem;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1rem 1rem 1rem 1.2rem;
  color: #fff;
  cursor: pointer;

  .hero-text {
    flex: 1;
    min-width: 0;

    .hero-kicker {
      display: inline-block;
      font-size: 0.65rem;
      padding: 0.1rem 0.4rem;
      border-radius: 0.6rem;
      background: rgba(255, 255, 255, 0.22);
      margin-bottom: 0.4rem;
    }

    h2 {
      margin: 0;
      font-size: 1.15rem;
      font-weight: 700;
      line-height: 1.35;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    p {
      margin: 0.3rem 0 0.7rem;
      font-size: 0.7rem;
      opacity: 0.86;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }

  .hero-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.2rem;
    border: 0;
    background: #fff;
    color: #ff5f3d;
    font-size: 0.72rem;
    font-weight: 600;
    border-radius: 1rem;
    padding: 0.3rem 0.7rem;
    box-shadow: 0 0.2rem 0.5rem rgba(0, 0, 0, 0.15);
  }

  .hero-art {
    width: 7.2rem;
    height: 7.2rem;
    flex-shrink: 0;
    margin-left: 0.5rem;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      border-radius: 0.6rem;
      box-shadow: 0 0.4rem 1rem rgba(0, 0, 0, 0.25);
      transform: rotate(5deg);
    }
  }
}

:deep(.swiper-pagination-bullet) {
  background: #fff;
  opacity: 0.5;
}

:deep(.swiper-pagination-bullet-active) {
  opacity: 1;
  width: 0.9rem;
  border-radius: 0.4rem;
}
</style>
