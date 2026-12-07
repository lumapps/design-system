/* eslint-disable vue/one-component-per-file */
import { render, screen } from '@testing-library/vue';
import userEvent from '@testing-library/user-event';
import { defineComponent, h } from 'vue';

import comboboxTests from '@lumx/core/js/components/Combobox/Tests';
import { CLASSNAME as TEXT_FIELD_CLASSNAME } from '@lumx/core/js/components/TextField/constants';
import { CLASSNAME as COMBOBOX_BUTTON_CLASSNAME } from '@lumx/core/js/components/Combobox/ComboboxButton';
import { getByClassName } from '@lumx/core/testing/queries';
import { commonTestsSuiteVTL, renderWithState, SetupRenderOptions } from '@lumx/vue/testing';

import { Button, IconButton } from '@lumx/vue';

import { Combobox } from '.';
import ComboboxButton from './ComboboxButton';
import ComboboxInput from './ComboboxInput';
import ComboboxProvider from './ComboboxProvider';

describe('<Combobox>', () => {
    comboboxTests({
        components: { Combobox, IconButton, Button },
        renderWithState,
    });

    // ── Combobox.Input — commonTestsSuiteVTL ──────────────────────
    describe('<Combobox.Input>', () => {
        /**
         * Setup function for commonTestsSuiteVTL.
         * Renders Combobox.Input inside a Provider (required for context)
         * and returns named DOM references.
         */
        const setup = (propsOverride: any = {}, options: SetupRenderOptions<any> = {}, slots?: any) => {
            const Wrapper = defineComponent({
                setup() {
                    return () =>
                        h(ComboboxProvider, null, {
                            default: () =>
                                h(
                                    ComboboxInput,
                                    {
                                        placeholder: 'Pick a fruit…',
                                        ...propsOverride,
                                    },
                                    slots,
                                ),
                        });
                },
            });

            render(Wrapper, options);

            const element = getByClassName(document.body, TEXT_FIELD_CLASSNAME);
            const inputNative = document.body.querySelector('input') as HTMLInputElement;

            return {
                props: propsOverride,
                element,
                inputNative,
            };
        };

        commonTestsSuiteVTL(setup, {
            baseClassName: TEXT_FIELD_CLASSNAME,
            forwardClassName: 'element',
            forwardAttributes: 'inputNative',
            applyTheme: {
                affects: [{ element: 'element' }],
                viaProp: true,
                viaContext: true,
                defaultTheme: 'light',
            },
        });

        it('should render the beforeElement prop in the input', () => {
            const { element } = setup({ beforeElement: 'Before prop' });
            const beforeElement = getByClassName(element, `${TEXT_FIELD_CLASSNAME}__before-element`);
            expect(beforeElement).toHaveTextContent('Before prop');
        });

        it('should render the beforeElement slot in the input', () => {
            const { element } = setup({}, {}, { beforeElement: () => h('span', 'Before slot') });
            const beforeElement = getByClassName(element, `${TEXT_FIELD_CLASSNAME}__before-element`);
            expect(beforeElement).toHaveTextContent('Before slot');
        });

        it('should give precedence to the beforeElement slot over the prop', () => {
            const { element } = setup(
                { beforeElement: 'Before prop' },
                {},
                { beforeElement: () => h('span', 'Before slot') },
            );
            const beforeElement = getByClassName(element, `${TEXT_FIELD_CLASSNAME}__before-element`);
            expect(beforeElement).toHaveTextContent('Before slot');
            expect(beforeElement).not.toHaveTextContent('Before prop');
        });

        it('should update v-model:value when the user types', async () => {
            render({
                template:
                    '<div><ComboboxProvider><ComboboxInput v-model:value="value" label="Fruit" /></ComboboxProvider><span data-testid="out">{{ value }}</span></div>',
                components: { ComboboxProvider, ComboboxInput },
                data() {
                    return { value: '' };
                },
            });
            await userEvent.type(screen.getByRole('combobox', { name: 'Fruit' }), 'ap');

            expect(screen.getByTestId('out')).toHaveTextContent('ap');
        });
    });

    // ── Combobox.Button — commonTestsSuiteVTL ─────────────────────
    describe('<Combobox.Button>', () => {
        /**
         * Setup function for commonTestsSuiteVTL.
         * Renders Combobox.Button inside a Provider (required for context)
         * and returns named DOM references.
         */
        const setup = (propsOverride: any = {}, options: SetupRenderOptions<any> = {}) => {
            const Wrapper = defineComponent({
                setup() {
                    return () =>
                        h(ComboboxProvider, null, {
                            default: () =>
                                h(ComboboxButton, {
                                    label: 'Select a fruit',
                                    ...propsOverride,
                                }),
                        });
                },
            });

            render(Wrapper, options);

            const element = getByClassName(document.body, COMBOBOX_BUTTON_CLASSNAME);

            return {
                props: propsOverride,
                element,
            };
        };

        commonTestsSuiteVTL(setup, {
            baseClassName: COMBOBOX_BUTTON_CLASSNAME,
            forwardClassName: 'element',
            forwardAttributes: 'element',
            applyTheme: {
                affects: [{ element: 'element' }],
                viaProp: true,
                viaContext: true,
                defaultTheme: 'light',
            },
        });

        it('should forward the scope id of a scoped parent to the button element', () => {
            const ScopedButton = defineComponent({
                setup() {
                    return () => h(ComboboxButton, { label: 'Select a fruit', class: 'fruit-btn' });
                },
            });
            Object.assign(ScopedButton, { __scopeId: 'data-v-parent' });
            const Wrapper = defineComponent({
                setup() {
                    return () => h(ComboboxProvider, null, { default: () => h(ScopedButton) });
                },
            });

            render(Wrapper);

            const button = getByClassName(document.body, COMBOBOX_BUTTON_CLASSNAME);
            expect(button).toHaveAttribute('data-v-parent');
            expect(button).toHaveClass('fruit-btn');
        });
    });
});
