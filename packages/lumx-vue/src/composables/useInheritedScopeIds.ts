import { getCurrentInstance, type ComponentInternalInstance, type VNode } from 'vue';

// `slotScopeIds` is set by the Vue compiler/runtime but is not part of the public `VNode` type.
type VNodeWithSlotScopeIds = VNode & { slotScopeIds?: string[] | null };

/**
 * Composable that collects the `<style scoped>` ids of the parent chain of the current component.
 *
 * Follows the walk of `setScopeId` of `@vue/runtime-core`, without its dev-only and Suspense cases:
 * Vue stops this walk at a fragment root, so a fragment component must pass the ids on itself for a
 * parent's scoped rule to still apply.
 *
 * @return A function (not a `computed`: `vnode` and `subTree` are not reactive) that returns the
 *         scope ids to apply, ordered from the closest parent to the furthest one.
 */
export function useInheritedScopeIds(): () => string[] {
    const instance = getCurrentInstance();

    return () => {
        const scopeIds: string[] = [];
        let current: ComponentInternalInstance | null = instance;

        while (current) {
            const vnode = current.vnode as VNodeWithSlotScopeIds;
            if (vnode.scopeId) scopeIds.push(vnode.scopeId);
            if (vnode.slotScopeIds) scopeIds.push(...vnode.slotScopeIds);

            const { parent } = current;
            current = parent && parent.subTree === current.vnode ? parent : null;
        }

        return scopeIds;
    };
}
