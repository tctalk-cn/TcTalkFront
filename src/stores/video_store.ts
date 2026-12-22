// 视频存储Store
import {MediaData} from "@/models/media.ts";
import {defineStore} from "pinia";
import {useUploadVideo} from "@/api/creation/video_api.ts";
import {useDeleteMediaById} from "@/api/creation/video_api.ts";
import {useUploadCover} from "@/api/creation/video_api.ts";
import {useAddComment, useListComment} from "@/api/creation/comment_api.ts";
import {useQueryMediaById, useUpdateCreationMedia, useVideoCreator} from "@/api/creation/video_api.ts";
import {useQueryMemberManuscript} from "@/api/creation/media_api.ts";
import {MediaReplayCreator} from "@/models/media_replay.ts";
import {MediaCommentCreator} from "@/models/media_comment.ts";
import {VideoDataCreator} from "@/models/video.ts";
import {useAddReplay} from "@/api/creation/replay_api.ts";
import {useProxyM3u8} from "../api/creation/video_api.ts";
import {BgmMixResult, useUploadWithBgm} from "@/api/creation/bgm_api.ts";

export const useVideoStore = defineStore(
    "video", {
        state: () => {
            return {
                permissionsVal: "公开",
                permissions: 0,
                usedTags: [],
                usedAlbumId: '',
                videoDescription: '',
                title: '',
                mediaData: {} as MediaData,
            }
        },
        actions: {
            // 上传视频数据
            /**
             * 上传音视频源文件
             *
             * @param file 源文件
             * @param onProgress 上传进度（0-100），用于上传页展示真实进度条
             */
            async uploadVideo(file: File, onProgress?: (percent: number) => void) {
                let formData = new FormData();
                formData.append('file', file);
                try {
                    const {data} = await useUploadVideo(formData, onProgress);
                    return data;
                } catch (err) {
                    throw new Error(err);
                }
            },
            // 上传视频并合成背景音乐（服务端混音后只入库成品）
            async uploadVideoWithBgm(file: File, bgmId: string, bgmVolume: number, originVolume: number, mode: string, onProgress?: (percent: number) => void): Promise<BgmMixResult> {
                const {code, message, data} = await useUploadWithBgm(file, bgmId, bgmVolume, originVolume, mode, onProgress);
                if (Number(code) !== 200) {
                    throw new Error(message || "背景音乐合成失败");
                }
                return data;
            },
            // 上传视频封面
            async uploadCover(file: File) {
                let formData = new FormData();
                formData.append('file', file);
                try {
                    const {data} = await useUploadCover(formData);
                    return data;
                } catch (err) {
                    throw new Error(err);
                }
            },
            // 添加视频作品；返回创作中心作品ID，稿件发布时用它绑定同一条稿件
            async videoCreator(videoDataCreator: VideoDataCreator) {
                const res = await useVideoCreator(videoDataCreator);
                // 发布前内容机审不通过时后端返回 code!=200 且 message 是具体原因，
                // 这里必须抛出去，否则会被上层当成"创建失败，请重试"，用户看不出改哪里
                if (Number((res as any)?.code) !== 200) {
                    throw new Error((res as any)?.message || "作品创建失败，请重试");
                }
                return (res as any).data;
            },
            // 重新编辑发布：按作品ID更新原作品，不新建数据
            async updateCreationMedia(videoDataCreator: VideoDataCreator & { id: number | string }) {
                const res = await useUpdateCreationMedia(videoDataCreator);
                if (Number((res as any)?.code) !== 200) {
                    throw new Error((res as any)?.message || "发布失败，请重试");
                }
                return (res as any).data;
            },
            // 获取作品明细：优先创作中心，稿件管理（会员稿件表）的数据兜底
            async queryMediaById(memberId: string, mediaId: string) {
                let media = null as MediaData | null;
                try {
                    const {data} = await useQueryMediaById(memberId, mediaId);
                    media = data;
                } catch (e) {
                    media = null;
                }
                if (media && media.id) {
                    return media;
                }
                const {data: manuscript} = await useQueryMemberManuscript(memberId, mediaId);
                if (!manuscript) {
                    return media;
                }
                return {
                    id: String(manuscript.id),
                    coverUrl: manuscript.coverUrl,
                    playUrl: manuscript.playUrl ?? '',
                    fullHlsUrl: manuscript.fullHlsUrl ?? '',
                    height: 0,
                    width: 0,
                    title: manuscript.title,
                    durationInMs: manuscript.durationInMs,
                    description: manuscript.description ?? '',
                    commentCount: manuscript.commentCount ?? 0,
                    shareCount: 0,
                    playCount: manuscript.playCount ?? 0,
                    barrageCount: 0,
                    collectionCount: 0,
                    createTime: manuscript.createTime,
                    praisedCount: manuscript.praisedCount ?? 0,
                    creatorUsername: '',
                    creatorMemberId: String(manuscript.creatorMemberId ?? manuscript.memberId ?? memberId),
                    creatorNickname: '',
                    mediaType: manuscript.mediaType,
                    position: 0,
                    albumId: String(manuscript.albumId ?? ''),
                    albumName: manuscript.albumName ?? '',
                    permissions: 0,
                } as MediaData;
            },
            // 数据还原
            resetState() {
                this.permissionsVal = "公开";
                this.permissions = 0;
                this.usedTags = [];
                this.videoDescription = '';
                this.title = '';
                this.usedAlbumId = '';
            },
            // listComment 列举媒体的评论列表
            async listComment(mediaCreatorMemberId: string, mediaId: string, mediaType: number, toCommentId: string, pageSize: number) {
                const {data} = await useListComment(mediaCreatorMemberId, mediaId, mediaType, toCommentId, pageSize);
                return data;
            },
            // 添加评论
            async addComment(commentCreator: MediaCommentCreator) {
                const {data} = await useAddComment(commentCreator);
                return data;
            },
            // 评论回复
            async addReplay(replayCreator: MediaReplayCreator) {
                const {data} = await useAddReplay(replayCreator);
                return data;
            },

            // 修改权限
            async resetPermission(permissions: number) {
                this.permissions = permissions;
                if (permissions === 0) {
                    this.permissionsVal = "公开";
                } else if (permissions === 1) {
                    this.permissionsVal = "仅自己可见";
                } else if (permissions === 2) {
                    this.permissionsVal = "仅好友可见";
                } else {
                    this.permissionsVal = "仅指定人群可见";
                }
            },
            // 评论回复
            async deleteMediaById(mediaId: string) {
                const {data} = await useDeleteMediaById(mediaId);
                return data;
            },

            async proxyM3u8(mediaId: string,creatorMemberId: string) {
                const {data} = await useProxyM3u8(mediaId,creatorMemberId);
                return data;
            },
        }
    })