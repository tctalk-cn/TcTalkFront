import {ref} from "vue";
import {showToast} from "vant";
import {
    useSaveMemberManuscriptDraft,
    usePublishMemberManuscript,
    type MemberManuscriptDraft,
} from "@/api/creation/media_api.ts";
import {useVideoStore} from "@/stores/video_store.ts";

/**
 * 发布入口共用的稿件三态逻辑。
 *
 * 一键成片 / 声音创作 / 视频上传三个入口发布时复用同一条稿件：
 *   选中素材或开始合成 → 上传中(status=3)
 *   文件/成片就绪      → 草稿(status=2)
 *   点发布             → 创建或更新作品 → 稿件改为已发布(status=1)
 * 全程共用同一个 manuscriptId；重新编辑已发布作品用同一个 mediaId，不新建数据。
 *
 * @param buildDraft 由入口提供：把当前表单打包成稿件字段（id/status 由本层补齐）
 */
export function useManuscriptPublish(buildDraft: (status: 2 | 3) => MemberManuscriptDraft) {
    const videoStore = useVideoStore();

    /** 稿件ID：非空表示续编辑同一条，发布时复用 */
    const manuscriptId = ref("");
    /** 创作中心作品ID：非空表示重新编辑已发布作品，走 update 不新建 */
    const existingMediaId = ref("");
    /** 当前稿件状态：3-上传中；2-草稿；1-已发布 */
    const manuscriptStatus = ref(0);

    /** 落草稿/上传中；已发布稿件只更新字段，状态不打回 */
    const saveDraft = async (status: 2 | 3, silent = false): Promise<boolean> => {
        const target: 2 | 3 = existingMediaId.value ? 2 : status;
        try {
            // 带上已有稿件ID：否则每次落草稿都会新建一条，稿件管理里同一份成片会堆出多条草稿
            const res = await useSaveMemberManuscriptDraft({...buildDraft(target), id: manuscriptId.value || undefined});
            const id = res?.data;
            if (id != null && Number(id) > 0) {
                manuscriptId.value = String(id);
                if (!existingMediaId.value) manuscriptStatus.value = target;
                return true;
            }
        } catch (e) {
            // 草稿保存失败不能阻断选文件/合成主流程
        }
        if (!silent) showToast("草稿保存失败，请稍后再试");
        return false;
    };

    /**
     * 统一发布：确保草稿 → 创建或更新作品 → 回写稿件为已发布。
     * @returns 创作中心作品ID
     */
    const publishWithManuscript = async (mediaPayload: Record<string, any>): Promise<string> => {
        // 没有草稿ID时先建一条草稿：后续发布只在它身上改状态，绝不在发布时另起一条数据
        if (!manuscriptId.value && !(await saveDraft(2))) {
            throw new Error("草稿保存失败，请重试");
        }
        let mediaId: number | string;
        if (existingMediaId.value) {
            // 重新编辑已发布稿件：更新原作品，不新建 crms_media
            await videoStore.updateCreationMedia({...mediaPayload, id: existingMediaId.value} as any);
            mediaId = existingMediaId.value;
        } else {
            // 带上稿件ID：后端按稿件做幂等查重，发布超时重试时复用已有作品，不会重复落库
            mediaId = await videoStore.videoCreator({...mediaPayload, manuscriptId: manuscriptId.value || undefined} as any);
            if (mediaId == null || Number(mediaId) <= 0) {
                throw new Error("作品创建失败，请重试");
            }
            // 记下来：回写失败时重试会走更新分支，不会重复建作品
            existingMediaId.value = String(mediaId);
        }
        await usePublishMemberManuscript(manuscriptId.value, mediaId, buildDraft(2));
        return String(mediaId);
    };

    return {manuscriptId, existingMediaId, manuscriptStatus, saveDraft, publishWithManuscript};
}
