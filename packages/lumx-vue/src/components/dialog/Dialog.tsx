import { Comment, computed, defineComponent, ref, watch, type Ref } from 'vue';
import { useIntersectionObserver } from '@vueuse/core';

import {
    DialogShell,
    isDialogModal,
    type BaseDialogProps,
    type DialogSizes,
    COMPONENT_NAME,
    DEFAULT_PROPS,
} from '@lumx/core/js/components/Dialog';
import { DIALOG_TRANSITION_DURATION } from '@lumx/core/js/constants';
import type { GenericProps, HasCloseMode, JSXElement } from '@lumx/core/js/types';
import { isFocusWithin, setupInitialFocus } from '@lumx/core/js/utils/focus';

import { Portal } from '../../utils/Portal/Portal';
import { ClickAwayProvider } from '../../utils/ClickAway/ClickAwayProvider';
import { ThemeProvider } from '../../utils/theme/ThemeProvider';
import HeadingLevelProvider from '../heading/HeadingLevelProvider';
import ProgressCircular from '../progress/ProgressCircular';
import DialogContent from './DialogContent';

import { useCallbackOnEscape } from '../../composables/useCallbackOnEscape';
import { useClassName } from '../../composables/useClassName';
import { useFocusTrap } from '../../composables/useFocusTrap';
import { IdsRegistryProvider } from '../../utils/IdsRegistryContext';
import { useRestoreFocusOnClose } from '../../composables/useRestoreFocusOnClose';
import { useTransitionVisibility } from '../../composables/useTransitionVisibility';
import { useDisableBodyScroll } from '../../composables/useDisableBodyScroll';
import { getName, keysOf, type ClassValue } from '../../utils/VueToJSX';

export type DialogProps = Pick<BaseDialogProps, 'forceFooterDivider' | 'forceHeaderDivider' | 'isLoading'> &
    HasCloseMode & {
        /** Additional class name. */
        class?: ClassValue;
        /** Whether the dialog is open. */
        isOpen?: boolean;
        /** Size variant. */
        size?: DialogSizes;
        /** Z-axis position. */
        zIndex?: number;
        /**
         * Additional props for the dialog container element.
         * Set `'aria-modal': false` to make the dialog non-modal: the page stays usable (no focus trap, no overlay,
         * no close on click away, rendered in place by default) and escape only closes the dialog when the focus is
         * inside.
         */
        dialogProps?: GenericProps;
        /**
         * Whether the dialog renders in a portal. Defaults to `true` on a modal dialog and `false` on a non-modal one.
         * Give the same value in both modes to switch between modal and non-modal without a new mount of the content.
         */
        usePortal?: boolean;
        /** Reference to the parent element that triggered modal opening (gets focus back on close). */
        parentElement?: HTMLElement;
        /** Element that should receive focus when the dialog opens. By default the first focusable child. */
        focusElement?: HTMLElement;
        /** Reference to the dialog content element. */
        contentRef?: Ref<HTMLDivElement>;
        /** Whether to keep the dialog open on clickaway or escape press. */
        preventAutoClose?: boolean;
        /** Whether to keep the dialog open on escape press. */
        preventCloseOnEscape?: boolean;
        /** Whether to keep the dialog open on clickaway. */
        preventCloseOnClick?: boolean;
        /** Whether to disable body scroll when the dialog is open (ignored on a non-modal dialog: the page stays usable). */
        disableBodyScroll?: boolean;
    };

export const emitSchema = {
    close: () => true,
    visibilityChange: (isVisible: boolean) => typeof isVisible === 'boolean',
    /** Model update for `v-model:is-open`. Only ever sends `false`: the app opens the dialog itself. */
    'update:isOpen': (isOpen: boolean) => typeof isOpen === 'boolean',
};

/**
 * Extract the props of an inline `<header>`/`<footer>` vnode so they can be forwarded to
 * `DialogContent` (mirrors the React wrapper, which forwards the inline element's own props/class).
 * Vue vnodes expose the class under `class`, but `DialogContent` reads `className`, so translate it.
 */
const vnodeChildProps = (vnode: any): GenericProps | undefined => {
    if (!vnode?.props) return undefined;
    const { class: klass, ...rest } = vnode.props;
    return { ...rest, ...(klass != null ? { className: klass } : {}) };
};

const Dialog = defineComponent(
    (props: DialogProps, { emit, slots, attrs }) => {
        const className = useClassName(() => props.class);

        const rootRef = ref<HTMLDivElement | null>(null);
        const wrapperRef = ref<HTMLDivElement | null>(null);
        const localContentRef = ref<HTMLDivElement | null>(null);

        // Sentinel refs for scroll divider detection — passed as callback refs to core JSX
        const sentinelTopRef = ref<HTMLElement | null>(null);
        const sentinelBottomRef = ref<HTMLElement | null>(null);
        const setSentinelTop = (el: HTMLElement | null) => {
            sentinelTopRef.value = el;
        };
        const setSentinelBottom = (el: HTMLElement | null) => {
            sentinelBottomRef.value = el;
        };

        // Intersection observer for scroll-triggered header/footer dividers
        const hasTopIntersection = ref<boolean | null>(null);
        const hasBottomIntersection = ref<boolean | null>(null);
        useIntersectionObserver(sentinelTopRef, (entries) => {
            const entry = entries[0];
            hasTopIntersection.value = entry ? !entry.isIntersecting : null;
        });
        useIntersectionObserver(sentinelBottomRef, (entries) => {
            const entry = entries[0];
            hasBottomIntersection.value = entry ? !entry.isIntersecting : null;
        });

        const isModal = computed(() => isDialogModal(props.dialogProps));

        // Close on escape (a tooltip or popover opened inside registers after the dialog and so gets the escape first).
        // Non-modal: the page stays usable, so only close when the focus is inside the dialog.
        const shouldPreventCloseOnEscape = computed(() => props.preventAutoClose || props.preventCloseOnEscape);
        const handleClose = () => {
            emit('close');
            emit('update:isOpen', false);
        };
        const onEscape = () => {
            if (isModal.value || isFocusWithin(wrapperRef.value)) handleClose();
        };
        useCallbackOnEscape(
            onEscape,
            computed(() => Boolean(props.isOpen && !shouldPreventCloseOnEscape.value)),
        );

        // Focus trap inside the dialog wrapper
        const focusZoneElement = computed(() => {
            if (!isModal.value || !props.isOpen) return false as const;
            return wrapperRef.value || false;
        });
        useFocusTrap(
            focusZoneElement,
            computed(() => props.focusElement),
        );

        // Non-modal: without the focus trap, move the focus into the dialog on open ourselves.
        watch(
            () => Boolean(props.isOpen && wrapperRef.value),
            (isReady, _, onCleanup) => {
                const wrapper = wrapperRef.value;
                if (isModal.value || !isReady || !wrapper) return;
                const controller = new AbortController();
                setupInitialFocus({ focusZoneElement: wrapper, focusElement: props.focusElement }, controller.signal);
                onCleanup(() => controller.abort());
            },
            { flush: 'post' },
        );

        // Restore focus to parentElement when dialog closes
        useRestoreFocusOnClose(
            computed(() => true),
            computed(() => undefined) as Ref<HTMLElement | undefined>,
            computed(() => props.parentElement) as Ref<HTMLElement | undefined>,
            wrapperRef as Ref<HTMLElement | undefined>,
            computed(() => Boolean(props.isOpen)),
        );

        // Disable body scroll when dialog is open (not on a non-modal dialog: the page stays usable)
        useDisableBodyScroll(
            computed(() => isModal.value && props.disableBodyScroll !== false && Boolean(props.isOpen)),
        );

        // Track animation state: keeps dialog mounted during close animation
        const isVisible = useTransitionVisibility(
            computed(() => Boolean(props.isOpen)),
            DIALOG_TRANSITION_DURATION,
            computed(() => (v: boolean) => emit('visibilityChange', v)),
        );

        // Mount guard: keep mounted during open, animation, or hide mode
        const isMounted = computed(() => props.isOpen || isVisible.value || props.closeMode === 'hide');

        // Click-away: only the wrapper section is allowed to be clicked inside
        const clickAwayRefs = computed(() => [wrapperRef]) as Ref<Array<Ref<HTMLElement | undefined>>>;
        const shouldPreventCloseOnClickAway = computed(() => props.preventAutoClose || props.preventCloseOnClick);

        // Merge external contentRef with internal one via callback ref
        const contentRefCallback = (el: HTMLDivElement | null) => {
            localContentRef.value = el;
            if (props.contentRef) {
                (props.contentRef as Ref<HTMLDivElement | null>).value = el;
            }
        };

        return () => {
            if (!isMounted.value) return null;

            // Support React-style children where <header> and <footer> are passed inline
            // (used by core component JSX). Falls back to named slots for regular Dialog usage.
            const defaultChildren = slots.default?.() ?? [];
            const headerVnode = defaultChildren.find((c: any) => c.type === 'header');
            const footerVnode = defaultChildren.find((c: any) => c.type === 'footer');
            const hasPartitioned = Boolean(headerVnode || footerVnode);
            const bodyChildren = hasPartitioned
                ? defaultChildren.filter((c: any) => c.type !== 'header' && c.type !== 'footer' && c.type !== Comment)
                : defaultChildren;

            return DialogShell({
                ...attrs,
                Portal,
                HeadingLevelProvider,
                ThemeProvider,
                IdsRegistryProvider,
                className: className.value,
                isLoading: props.isLoading,
                isOpen: props.isOpen,
                isVisible: isVisible.value,
                size: props.size ?? DEFAULT_PROPS.size,
                zIndex: props.zIndex,
                isModal: isModal.value,
                usePortal: props.usePortal,
                ref: rootRef,
                children: (
                    <DialogContent
                        ClickAwayProvider={ClickAwayProvider}
                        ProgressCircular={ProgressCircular}
                        clickAwayRefs={clickAwayRefs}
                        content={(bodyChildren.length ? bodyChildren : undefined) as JSXElement}
                        contentRef={contentRefCallback}
                        dialogProps={props.dialogProps}
                        footerChildContent={
                            (slots.footer?.() ?? (footerVnode as any)?.children) as JSXElement | undefined
                        }
                        footerChildProps={slots.footer ? undefined : vnodeChildProps(footerVnode)}
                        forceFooterDivider={props.forceFooterDivider}
                        forceHeaderDivider={props.forceHeaderDivider}
                        handleClose={handleClose}
                        hasBottomIntersection={hasBottomIntersection.value}
                        hasTopIntersection={hasTopIntersection.value}
                        headerChildContent={
                            (slots.header?.() ?? (headerVnode as any)?.children) as JSXElement | undefined
                        }
                        headerChildProps={slots.header ? undefined : vnodeChildProps(headerVnode)}
                        isLoading={props.isLoading}
                        rootRef={rootRef as Ref<HTMLElement | undefined>}
                        setSentinelBottom={setSentinelBottom}
                        setSentinelTop={setSentinelTop}
                        shouldPreventCloseOnClickAway={shouldPreventCloseOnClickAway.value}
                        wrapperRef={wrapperRef as Ref<HTMLElement | undefined>}
                    />
                ),
            });
        };
    },
    {
        name: getName(COMPONENT_NAME),
        inheritAttrs: false,
        props: keysOf<DialogProps>()(
            'class',
            'closeMode',
            'contentRef',
            'dialogProps',
            ['disableBodyScroll', Boolean],
            'focusElement',
            ['forceFooterDivider', Boolean],
            ['forceHeaderDivider', Boolean],
            ['isLoading', Boolean],
            ['isOpen', Boolean],
            'parentElement',
            ['preventAutoClose', Boolean],
            ['preventCloseOnClick', Boolean],
            ['preventCloseOnEscape', Boolean],
            'size',
            ['usePortal', Boolean],
            'zIndex',
        ),
        emits: emitSchema,
    },
);

export default Dialog;
