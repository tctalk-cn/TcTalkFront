// 儿童教育：孩子档案与当前孩子的全局状态
import {computed, ref} from "vue";
import {defineStore} from "pinia";
import {createChild, currentUserId, fetchChildren} from "@/api/learn/learn_api.ts";
import type {ChildProfile} from "@/models/learn.ts";

export const useLearnStore = defineStore('learn', () => {
    const children = ref<ChildProfile[]>([]);
    const currentChildId = ref<number | null>(null);
    const loading = ref(false);
    const loaded = ref(false);

    const currentChild = computed<ChildProfile | null>(() => {
        if (!children.value.length) return null;
        return children.value.find(c => c.id === currentChildId.value) ?? children.value[0];
    });

    const userId = computed(() => currentUserId());

    const loadChildren = async (force = false) => {
        const uid = currentUserId();
        if (!uid) {
            children.value = [];
            loaded.value = true;
            return [];
        }
        if (loaded.value && !force) {
            return children.value;
        }
        loading.value = true;
        try {
            children.value = await fetchChildren(uid);
            // 选中的孩子被删掉时回落到第一个
            if (!children.value.some(c => c.id === currentChildId.value)) {
                currentChildId.value = children.value[0]?.id ?? null;
            }
            loaded.value = true;
            return children.value;
        } finally {
            loading.value = false;
        }
    };

    const selectChild = (id: number) => {
        currentChildId.value = id;
    };

    const addChild = async (profile: ChildProfile) => {
        const uid = currentUserId();
        if (!uid) throw new Error('请先登录');
        await createChild(uid, profile);
        await loadChildren(true);
        const created = children.value.find(c => c.nickname === profile.nickname);
        if (created?.id) currentChildId.value = created.id;
        return created;
    };

    return {children, currentChildId, currentChild, loading, loaded, userId, loadChildren, selectChild, addChild};
}, {
    persist: {
        paths: ['currentChildId'],
    },
});