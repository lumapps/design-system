/* eslint-disable vue/one-component-per-file */
import { defineComponent, h, renderSlot } from 'vue';
import { render } from '@testing-library/vue';
import { useInheritedScopeIds } from './useInheritedScopeIds';

describe('useInheritedScopeIds', () => {
    let result!: string[];

    const Probe = defineComponent({
        setup() {
            const getScopeIds = useInheritedScopeIds();
            return () => {
                result = getScopeIds();
                return h('div');
            };
        },
    });

    it('should return the scope id of a direct parent', () => {
        const Parent = defineComponent({
            setup() {
                return () => h(Probe);
            },
        });
        Object.assign(Parent, { __scopeId: 'data-v-parent' });

        render(Parent);

        expect(result).toEqual(['data-v-parent']);
    });

    it('should walk up the chain while each component is the root of its parent', () => {
        const Middle = defineComponent({
            setup() {
                return () => h(Probe);
            },
        });
        Object.assign(Middle, { __scopeId: 'data-v-mid' });

        const Grandparent = defineComponent({
            setup() {
                return () => h(Middle);
            },
        });
        Object.assign(Grandparent, { __scopeId: 'data-v-gp' });

        render(Grandparent);

        expect(result).toEqual(['data-v-mid', 'data-v-gp']);
    });

    it('should stop the walk when the component is not the root of its parent', () => {
        const Middle = defineComponent({
            setup() {
                return () => h('div', [h(Probe)]);
            },
        });
        Object.assign(Middle, { __scopeId: 'data-v-mid' });

        const Grandparent = defineComponent({
            setup() {
                return () => h(Middle);
            },
        });
        Object.assign(Grandparent, { __scopeId: 'data-v-gp' });

        render(Grandparent);

        expect(result).toEqual(['data-v-mid']);
    });

    it('should return the slotted scope id when the component is rendered in the slot of a scoped component', () => {
        const Slotted = defineComponent({
            setup(_, { slots }) {
                return () => renderSlot(slots, 'default');
            },
        });
        Object.assign(Slotted, { __scopeId: 'data-v-slotted' });

        const Parent = defineComponent({
            setup() {
                return () => h(Slotted, null, { default: () => h(Probe) });
            },
        });

        render(Parent);

        expect(result).toContain('data-v-slotted-s');
    });
});
