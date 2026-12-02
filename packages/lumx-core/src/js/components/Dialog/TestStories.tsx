import { expect, screen, waitFor, within } from 'storybook/test';
import { DEMO_SHADOW_FORM_TAG, defineDemoShadowForm } from '@lumx/core/stories/utils/defineDemoShadowForm';

/** Press Tab with the real browser keyboard: synthetic events do not move the focus into a shadow root. */
const pressTab = async (shift = false) => {
    const { userEvent } = await import('vitest/browser');
    await userEvent.keyboard(shift ? '{Shift>}{Tab}{/Shift}' : '{Tab}');
};

/** Dialog stories with a play test and no screenshot. */
export function setup({ components: { Dialog } }: { components: { Dialog: any } }) {
    const meta = {
        component: Dialog,
        tags: ['!snapshot'],
    };

    /** Focus trap with focusable elements inside a web component (open shadow root) */
    const FocusTrapInShadowDOM = {
        beforeEach: defineDemoShadowForm,
        render: () => {
            const DemoShadowForm: any = DEMO_SHADOW_FORM_TAG;
            return (
                <Dialog isOpen>
                    <DemoShadowForm data-testid="shadow-form" />
                    <button type="button">Cancel</button>
                    <button type="button">Confirm</button>
                </Dialog>
            );
        },
        async play() {
            // The real keyboard exists only in the vitest browser runner.
            if (!(globalThis as { __vitest_browser__?: boolean }).__vitest_browser__) return;

            const host = await screen.findByTestId('shadow-form');
            const shadowRoot = host.shadowRoot as ShadowRoot;
            const shadowContent = within(shadowRoot.firstElementChild as HTMLElement);
            const fieldA = shadowContent.getByRole('textbox', { name: 'Shadow field A' });
            const fieldB = shadowContent.getByRole('textbox', { name: 'Shadow field B' });
            const cancel = screen.getByRole('button', { name: 'Cancel' });
            const confirm = screen.getByRole('button', { name: 'Confirm' });

            // Initial focus on the first focusable element.
            await waitFor(() => expect(shadowRoot.activeElement).toBe(fieldA));

            await pressTab();
            expect(shadowRoot.activeElement).toBe(fieldB);

            await pressTab();
            expect(cancel).toHaveFocus();

            await pressTab();
            expect(confirm).toHaveFocus();

            // Wrap from the last focusable to the first.
            await pressTab();
            expect(shadowRoot.activeElement).toBe(fieldA);

            // Wrap from the first focusable to the last.
            await pressTab(true);
            expect(confirm).toHaveFocus();

            // Shift+Tab from a shadow field in the middle.
            fieldB.focus();
            await pressTab(true);
            expect(shadowRoot.activeElement).toBe(fieldA);
        },
    };

    return { meta, FocusTrapInShadowDOM };
}
