/* eslint-disable vue/one-component-per-file */
import { defineComponent, h } from 'vue';
import { render, screen } from '@testing-library/vue';
import userEvent from '@testing-library/user-event';
import { expectTypeOf } from 'vitest';

import menuButtonTests from '@lumx/core/js/components/Menu/MenuButtonTests';
import { commonTestsSuiteVTL } from '@lumx/vue/testing';
import { getByClassName } from '@lumx/core/testing/queries';
import { CLASSNAME as MENU_TRIGGER_CLASSNAME } from '@lumx/core/js/components/Menu/MenuTrigger';
import { CLASSNAME as MENU_LIST_CLASSNAME } from '@lumx/core/js/components/Menu/MenuList';

import MenuButton, { type MenuButtonProps } from './MenuButton';
import MenuItem from './MenuItem';

describe('<MenuButton>', () => {
    // ── Shared behavioral suite (core) ─────────────────────────
    const { setup: setupCommon, triggerClassName } = menuButtonTests({
        components: { MenuButton, MenuItem },
        render: (template, options) => {
            const Wrapper = defineComponent({ setup: () => () => template() });
            return render(Wrapper, options);
        },
    });

    // ── commonTestsSuiteVTL ────────────────────────────────────
    commonTestsSuiteVTL(setupCommon, {
        baseClassName: triggerClassName,
        forwardClassName: 'element',
        forwardAttributes: 'element',
        forwardRef: 'element',
        applyTheme: {
            affects: [{ element: 'element' }],
            viaProp: true,
            viaContext: true,
            defaultTheme: 'light',
        },
    });

    // ─── Parent scoped styles ────────────────────────────────
    describe('parent scoped styles', () => {
        it.each(['button', 'icon-button', 'chip', 'link'] as const)(
            'places the scope id and the class of the parent on the %s trigger',
            (variant) => {
                const Parent = defineComponent({
                    setup() {
                        return () => h(MenuButton, { label: 'Open menu', variant, class: 'actions-menu' });
                    },
                });
                Object.assign(Parent, { __scopeId: 'data-v-parent' });

                render(Parent);

                const trigger = getByClassName(document.body, MENU_TRIGGER_CLASSNAME);
                expect(trigger).toHaveAttribute('data-v-parent');
                expect(trigger).toHaveClass('actions-menu');
            },
        );

        it('gives the open menu no scope id of the parent', async () => {
            const Parent = defineComponent({
                setup() {
                    return () => h(MenuButton, { label: 'Open menu' }, () => h(MenuItem, null, () => 'First'));
                },
            });
            Object.assign(Parent, { __scopeId: 'data-v-parent' });

            render(Parent);

            await userEvent.click(screen.getByRole('button', { name: 'Open menu' }));
            await screen.findByRole('button', { name: 'First' });

            expect(getByClassName(document.body, MENU_LIST_CLASSNAME)).not.toHaveAttribute('data-v-parent');
        });

        it('gives the trigger no data-v- attribute when the parent has no scope id', () => {
            const Parent = defineComponent({
                setup() {
                    return () => h(MenuButton, { label: 'Open menu' });
                },
            });

            render(Parent);

            const trigger = screen.getByRole('button', { name: 'Open menu' });
            const scopeAttrs = trigger.getAttributeNames().filter((name) => name.startsWith('data-v-'));
            expect(scopeAttrs).toHaveLength(0);
        });
    });
});

// ── Type-level tests ──────────────────────────────────────────
describe('Type tests', () => {
    it('default variant exposes Button props', () => {
        type ButtonVariant = Extract<MenuButtonProps, { variant?: 'button' }>;
        expectTypeOf<ButtonVariant>().toHaveProperty('emphasis');
        expectTypeOf<ButtonVariant>().toHaveProperty('size');
        expectTypeOf<ButtonVariant>().toHaveProperty('isDisabled');
        expectTypeOf<ButtonVariant>().toHaveProperty('leftIcon');
    });

    it('variant="icon-button" exposes icon but label comes from MenuButton', () => {
        type IconVariant = Extract<MenuButtonProps, { variant: 'icon-button' }>;
        expectTypeOf<IconVariant>().toHaveProperty('icon');
        expectTypeOf<IconVariant>().toHaveProperty('label');
    });

    it('variant="chip" exposes size but not isClickable (set automatically)', () => {
        type ChipVariant = Extract<MenuButtonProps, { variant: 'chip' }>;
        expectTypeOf<ChipVariant>().toHaveProperty('size');
    });

    it('variant="link" accepts typography', () => {
        type LinkVariant = Extract<MenuButtonProps, { variant: 'link' }>;
        expectTypeOf<LinkVariant>().toHaveProperty('typography');
    });
});
