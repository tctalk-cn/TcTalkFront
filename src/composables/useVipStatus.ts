/**
 * 会员状态（全站复用）
 *
 * 学习域等页面需要判断"当前账号是否有效会员"，但会员状态接口只应该拉一次。
 * 这里做模块级缓存：首页/详情/播放页共享同一份结果，避免每页各请求一遍。
 */
import {computed, ref} from 'vue';
import {useMemberVipCurrent} from '@/api/member/member_api.ts';
import type {MemberVipCurrent} from '@/models/member_vip.ts';

const state = ref<MemberVipCurrent | null>(null);
const loading = ref(false);
const loaded = ref(false);
let pending: Promise<MemberVipCurrent | null> | null = null;

const doFetch = async (): Promise<MemberVipCurrent | null> => {
    try {
        const res = await useMemberVipCurrent();
        state.value = res?.data ?? null;
        loaded.value = true;
        return state.value;
    } catch (e) {
        // 未登录 / 接口异常都按"非会员"处理，页面照常可看
        state.value = null;
        loaded.value = true;
        return null;
    } finally {
        loading.value = false;
        pending = null;
    }
};

export function useVipStatus() {
    const ensure = async (force = false): Promise<MemberVipCurrent | null> => {
        if (!force && loaded.value) {
            return state.value;
        }
        if (pending) {
            return pending;
        }
        loading.value = true;
        pending = doFetch();
        return pending;
    };

    const isVip = computed(() => Boolean(state.value?.vip));

    const categoryCode = computed(() => (state.value?.categoryCode || '').toUpperCase());

    const endDateText = computed(() => {
        const raw = state.value?.endTime;
        if (!raw) return '';
        const d = new Date(raw as string | number);
        if (Number.isNaN(d.getTime())) return '';
        const pad = (n: number) => String(n).padStart(2, '0');
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    });

    /** 会员文案：区分儿童会员与通用会员 */
    const tierName = computed(() => {
        if (!isVip.value) return '普通用户';
        if (categoryCode.value === 'KIDS') return '儿童会员';
        if (categoryCode.value === 'SVIP') return '超级会员';
        return state.value?.planName || '会员';
    });

    return {
        vip: state,
        loading,
        loaded,
        ensure,
        isVip,
        categoryCode,
        endDateText,
        tierName,
        refresh: () => ensure(true),
        reset: () => {
            state.value = null;
            loaded.value = false;
        },
    };
}
