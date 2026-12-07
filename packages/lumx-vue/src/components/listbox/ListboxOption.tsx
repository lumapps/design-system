import { computed, defineComponent, ref, useAttrs, watch, toRef } from 'vue';

import {
    ListboxOption as UI,
    type ListboxOptionProps as UIProps,
    type ListboxOptionPropsToOverride,
    COMPONENT_NAME,
    CLASSNAME,
} from '@lumx/core/js/components/Listbox/ListboxOption';
import type { HasAriaDisabled, HasDisabled, JSXElement } from '@lumx/core/js/types';

import { useId } from '../../composables/useId';
import { useClassName } from '../../composables/useClassName';
import { useDisableStateProps } from '../../composables/useDisableStateProps';
import { useWatchDisposable } from '../../composables/useWatchDisposable';
import { getName, keysOf, VueToJSXProps } from '../../utils/VueToJSX';
import { Tooltip } from '../tooltip';
import type { TooltipProps } from '../tooltip/Tooltip';
import { useCompositeContext } from '../composite/CompositeContext';
import { useCompositeEvent } from '../composite/useCompositeEvent';
import { provideCompositeItemContext } from '../composite/CompositeItemContext';
import { useListboxHandle } from './context/useListboxHandle';
import { optionActiveEvent } from '@lumx/core/js/components/Composite/constants';

export type ListboxOptionProps = VueToJSXProps<
    UIProps,
    ListboxOptionPropsToOverride | 'descriptionId' | 'hidden' | 'isGrid' | 'id'
> &
    HasDisabled &
    HasAriaDisabled & {
        /** Props forwarded to a Tooltip wrapping the option trigger element. */
        tooltipProps?: Partial<TooltipProps>;
        /** Props forwarded to the inner action element (e.g. `{ as: 'a', href: '/foo' }`). */
        actionProps?: Record<string, any>;
    };

export const emitSchema = {
    click: () => true,
};

/**
 * Combobox.Option component - wraps ListItem with option role and data-value.
 *
 * @param props Component props.
 * @return Vue element.
 */
const ListboxOption = defineComponent(
    (props: ListboxOptionProps, { slots, emit }) => {
        const attrs = useAttrs();
        const className = useClassName(() => props.class);
        const { type } = useCompositeContext();
        const list = useListboxHandle();
        const isGrid = type === 'grid';
        const optionId = useId();
        const descriptionId = useId();
        const optionRef = ref<HTMLElement | null>(null);
        const isFiltered = ref(false);
        const { isAnyDisabled } = useDisableStateProps(computed(() => ({ ...props, ...attrs })));

        // Force the tooltip open while the option is the active descendant (keyboard highlight).
        const isActive = useCompositeEvent(list, optionActiveEvent(optionId), false);

        // Provide the item context to children (e.g. OptionMoreInfo)
        provideCompositeItemContext({
            itemId: optionId,
            // Getter: keeps the provided `isSelected` reactive.
            get isSelected() {
                return Boolean(props.isSelected);
            },
        });

        // Register option with the combobox handle when both are available
        useWatchDisposable([list, optionRef], ([listValue, element]) => {
            if (!listValue || !element) return;
            return listValue.registerOption(element, (filtered) => {
                isFiltered.value = filtered;
            });
        });

        // Re-evaluate filter state when the option value changes.
        watch(
            toRef(props, 'value'),
            () => {
                const listValue = list.value;
                const element = optionRef.value;
                if (!listValue || !element) return;
                listValue.refilterOption(element);
            },
            // ensuring data-value is committed before re-evaluating the filter.
            { flush: 'post' },
        );

        // Update optionRef when the option element is mounted/unmounted
        const setOptionRef = (el: Element | null) => {
            optionRef.value = el as HTMLElement | null;
        };

        const handleClick = () => {
            emit('click');
            // Also call attrs.onClick for compatibility with core JSX
            (attrs.onClick as any)?.();
        };

        /** Get slot content, falling back to attrs (JSX prop syntax used in tests). */
        const getSlotOrAttr = (name: string) => (slots[name]?.() ?? attrs[name]) as JSXElement;

        return () => {
            const before = getSlotOrAttr('before');
            const after = getSlotOrAttr('after');
            const children = slots.default?.() as JSXElement;
            const { tooltipProps } = props;

            return UI(
                {
                    ref: setOptionRef as any,
                    hidden: isFiltered.value,
                    value: props.value,
                    description: props.description,
                    children,
                    isSelected: props.isSelected,
                    isDisabled: isAnyDisabled.value,
                    isGrid,
                    before,
                    after,
                    handleClick,
                    actionProps: props.actionProps,
                    id: optionId,
                    descriptionId,
                    tooltipProps: (tooltipProps && {
                        ...tooltipProps,
                        forceOpen: tooltipProps.forceOpen || isActive.value,
                    }) as any,
                    className: className.value,
                },
                { Tooltip },
            );
        };
    },
    {
        name: getName(COMPONENT_NAME),
        inheritAttrs: false,
        props: keysOf<ListboxOptionProps>()(
            'value',
            'description',
            ['isDisabled', Boolean],
            ['disabled', Boolean],
            ['aria-disabled', Boolean, String],
            ['isSelected', Boolean],
            'tooltipProps',
            'actionProps',
            'class',
        ),
        emits: emitSchema,
    },
);

export { COMPONENT_NAME, CLASSNAME };
export default ListboxOption;
