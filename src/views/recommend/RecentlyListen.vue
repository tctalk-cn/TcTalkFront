<template>
  <div class="recently_listen_container">
    <Title title="继续收听" :show-arrow="true"/>
    <div v-if="!memberListenHistories.length && !memberAlbumSubscriptions.length" class="section-empty">
      <van-icon name="audio" size="1.4rem"/>
      <span>还没有收听记录，先听一集吧</span>
    </div>
    <div v-else class="recent-swiper-wrap">
      <swiper ref="swiperRef" :slidesPerView="3" :spaceBetween="8" @slide-change="onSlideChange">
        <swiper-slide v-for="(item, index) in memberListenHistories"
                      :key="`history-${item.mediaId}-${index}`"
                      @click="router.push({path:'/sound/soundDetail',query:{mediaId:item.mediaId,creatorMemberId:item.memberId}})">
          <ListenPlay :title="item.mediaTitle"
                      :picUrl="item.mediaCoverUrl"
                      :description="item.mediaTitle"
                      :media-listen-to="item.mediaListenTo"
                      :media-total-duration="item.mediaTotalDuration"
                      :index="index"
                      :update-time="item.updateTime"
                      :playing="isCurrent(item.mediaId)"
                      :typ="1"
                      @play="playHistory(item)"/>
        </swiper-slide>
        <swiper-slide v-for="(item, index) in memberAlbumSubscriptions"
                      :key="`sub-${item.id}-${index}`"
                      @click="router.push({path:'/album/albumDetail',query:{albumId: item.id}})">
          <ListenPlay :title="item.subscribedAlbumName"
                      :picUrl="item.subscribedAlbumCoverUrl"
                      :description="item.subscribedAlbumName"
                      :update-time="item.updateTime"
                      :typ="2"
                      @play="player.playAlbum({albumId: item.id, title: item.subscribedAlbumName, cover: item.subscribedAlbumCoverUrl})"/>
        </swiper-slide>
      </swiper>
      <div v-if="!isLastSlide" class="more-listen-next-button" @click="slideNext">
        <van-icon name="arrow" size="12"/>
      </div>
    </div>
  </div>
</template>
<script setup lang="ts">
import Title from "@/components/common/Title.vue";
import {useRouter} from "vue-router";
import {useRecommendStore} from "@/stores/recommend_store.ts";
import {useAudioPlayerStore} from "@/stores/audio_player_store.ts";
import {onMounted, ref} from "vue";
import {MemberListenHistory} from "@/models/member_listen_history.ts";
import {AlbumSubscription} from "@/models/album_subscription.ts";
import ListenPlay from "@/components/common/ListenPlay.vue";
import {Swiper, SwiperSlide} from 'swiper/vue';
import 'swiper/css';

const router = useRouter();
const player = useAudioPlayerStore();
const swiperRef = ref<any>(null);
const {listListenHistory, listAlbumSubscriptions} = useRecommendStore();
const memberListenHistories = ref<MemberListenHistory[]>([]);
const memberAlbumSubscriptions = ref<AlbumSubscription[]>([]);
const isLastSlide = ref(false);

onMounted(async () => {
  const [histories, subscriptions] = await Promise.all([
    listListenHistory("0", 6),
    listAlbumSubscriptions("0", 4),
  ]);
  memberListenHistories.value = histories || [];
  memberAlbumSubscriptions.value = subscriptions || [];
});

const onSlideChange = (swiper: any) => {
  isLastSlide.value = swiper.activeIndex >= swiper.slides.length - swiper.params.slidesPerView;
};
const slideNext = () => swiperRef.value?.swiper?.slideNext();
const isCurrent = (mediaId: string) => player.track?.mediaId === mediaId && player.playing;
const playHistory = (item: MemberListenHistory) => {
  player.setPlaylist(memberListenHistories.value.map(h => ({
    id: h.mediaId,
    mediaId: h.mediaId,
    creatorMemberId: h.memberId,
    title: h.mediaTitle,
    cover: h.mediaCoverUrl,
  })));
  player.playTrack({
    id: item.mediaId,
    mediaId: item.mediaId,
    creatorMemberId: item.memberId,
    title: item.mediaTitle,
    cover: item.mediaCoverUrl,
    duration: item.mediaTotalDuration,
  });
};
</script>

<style lang="scss">
.recently_listen_container {
  width: 100%;

  .recent-swiper-wrap {
    position: relative;
  }

  .section-empty {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    height: 6rem;
    background: #fff;
    border-radius: 0.8rem;
    color: #999;
    font-size: 0.8rem;
  }

  .more-listen-next-button {
    position: absolute;
    top: 45%;
    right: -0.2rem;
    transform: translateY(-50%);
    z-index: 3;
    width: 1.2rem;
    height: 1.2rem;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(0, 0, 0, 0.45);
    color: #fff;
    cursor: pointer;
  }
}
</style>
