import {
    type ComponentPublicInstance,
    type EmitFn,
    type EmitsToProps,
    type PublicProps,
    computed,
    defineComponent,
    ref,
    useAttrs,
    watchEffect,
} from 'vue';

import {
    SelectionChipGroup as UI,
    type SelectionChipGroupProps as UIProps,
    COMPONENT_NAME,
} from '@lumx/core/js/components/Chip/SelectionChipGroup';
import { CLASSNAME as CHIP_CLASSNAME } from '@lumx/core/js/components/Chip';
import { setupSelectionChipGroupEvents } from '@lumx/core/js/components/Chip/setupSelectionChipGroupEvents';
import type { HasAriaDisabled, HasDisabled } from '@lumx/core/js/types';

import { useClassName } from '../../composables/useClassName';
import { useTheme } from '../../composables/useTheme';
import { useDisableStateProps } from '../../composables/useDisableStateProps';
import { useRovingTabIndexContainer } from '../../composables/useRovingTabIndexContainer';
import { getName, keysOf, VueToJSXProps } from '../../utils/VueToJSX';
import { isComponentType } from '../../utils/isComponentType';
import { Icon } from '../icon';
import { Tooltip } from '../tooltip';
import { Text } from '../text';

import Chip from './Chip';
import ChipGroup from './ChipGroup';

/**
 * Props omit 'ref' (handled internally).
 * inputRef is added here for Vue (ref to an associated input element for backspace focus handling).
 */
export type SelectionChipGroupProps<O = any> = VueToJSXProps<UIProps<O>> &
    HasDisabled &
    HasAriaDisabled & {
        /** Ref to the associated input element (for focus restoration on backspace) */
        inputRef?: HTMLInputElement | null;
    };

/** SelectionChipGroup emit schema */
export const emitSchema = {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    change: (_newValue?: any[]) => true,
    /** Model update for `v-model:value`. Typed payload restored via `SelectionChipGroupEmits`. */
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    'update:value': (_newValue?: any[]) => true,
};

/**
 * SelectionChipGroup emits adapted to the value generic type
 */
export type SelectionChipGroupEmits<O> = {
    change: (newValue: O[] | undefined) => void;
    'update:value': (newValue: O[] | undefined) => void;
};

/**
 * SelectionChipGroup component constructor with generic type attached to props
 *
 * Vue's `defineComponent` setup-fn overload cannot carry an unbound generic from the setup
 * signature to the resulting component constructor, so the generic is layered on via cast.
 */
export interface SelectionChipGroupConstructor {
    new <O = any>(
        props: SelectionChipGroupProps<O> & EmitsToProps<SelectionChipGroupEmits<O>> & PublicProps,
    ): {
        $props: SelectionChipGroupProps<O> & EmitsToProps<SelectionChipGroupEmits<O>>;
        $emit: EmitFn<SelectionChipGroupEmits<O>>;
    };
}

/**
 * SelectionChipGroup component.
 *
 * @param  props Component props.
 * @return Vue element.
 */
const SelectionChipGroup = defineComponent(
    // The component is internally typed against `any` — the generic is layered on at export time
    (props: SelectionChipGroupProps<any>, { emit, slots }) => {
        const attrs = useAttrs();
        const className = useClassName(() => props.class);
        const defaultTheme = useTheme();
        const containerRef = ref<ComponentPublicInstance | null>(null);
        const { isAnyDisabled, otherProps } = useDisableStateProps(computed(() => ({ ...props, ...attrs })));

        // Unwrap Vue component instance to the root DOM element
        const getContainer = (): HTMLElement | null => containerRef.value?.$el ?? containerRef.value ?? null;

        // Attach event listeners
        watchEffect((onCleanup) => {
            const cleanup = setupSelectionChipGroupEvents({
                getContainer,
                getInput: () => props.inputRef,
                onChange: (newValue) => {
                    emit('change', newValue);
                    emit('update:value', newValue);
                },
                getValue: () => props.value,
                getOptionId: props.getOptionId,
            });
            onCleanup(cleanup);
        });

        const containerUnwrapped = computed(getContainer);
        useRovingTabIndexContainer({
            containerRef: containerUnwrapped,
            itemSelector: `.${CHIP_CLASSNAME}`,
            itemDisabledSelector: `.${CHIP_CLASSNAME}[aria-disabled="true"]`,
        });

        return () => {
            // Merge getChipProps and chip slot: getChipProps provides base props, slot overrides them,
            // and the core JSX template props take final priority (applied in the core component).
            const getChipProps = (option: unknown) => {
                const chipProps = props.getChipProps?.(option) || {};
                let slotProps: Record<string, any> = {};
                if (slots.chip) {
                    const vnodes = slots.chip({ option });
                    const customChip = vnodes?.find(isComponentType(Chip));
                    slotProps = customChip?.props || {};
                    // Handle the before slot
                    const beforeSlot = (customChip?.children as any)?.before;
                    if (beforeSlot) slotProps.before = beforeSlot();
                }
                // Filter out undefined values from slotProps so they don't override chipProps
                const definedSlotProps = Object.fromEntries(
                    Object.entries(slotProps).filter(([, v]) => v !== undefined),
                );
                return { ...chipProps, ...definedSlotProps };
            };

            const { class: _class, ...restOtherProps } = otherProps.value;

            /*
             * Selector<O> is not assignable to Selector<any>/Selector<unknown> due to function
             * parameter contravariance. The core template is generic, so we let it infer `unknown`
             * by casting the selectors.
             */
            return UI(
                {
                    ...restOtherProps,
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    getOptionId: props.getOptionId as any,
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    getOptionName: props.getOptionName as any,
                    className: className.value,
                    theme: props.theme || defaultTheme.value,
                    isDisabled: isAnyDisabled.value,
                    getChipProps,
                    ref: containerRef,
                },
                { Chip, ChipGroup, Icon, Tooltip, Text },
            );
        };
    },
    {
        name: getName(COMPONENT_NAME),
        inheritAttrs: false,
        props: keysOf<SelectionChipGroupProps>()(
            'getChipProps',
            'getOptionId',
            'getOptionName',
            'value',
            'label',
            'chipRemoveLabel',
            ['isDisabled', Boolean],
            ['disabled', Boolean],
            ['aria-disabled', Boolean, String],
            'theme',
            'class',
            'inputRef',
        ),
        emits: emitSchema,
    },
);

export default SelectionChipGroup as unknown as SelectionChipGroupConstructor & typeof SelectionChipGroup;
