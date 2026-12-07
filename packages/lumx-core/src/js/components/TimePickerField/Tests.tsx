import userEvent from '@testing-library/user-event';
import { screen } from '@testing-library/dom';
import { vi } from 'vitest';

import { getDateAtTime } from '../../utils/time';
import { getByClassName } from '../../../testing/queries';

export const TRANSLATIONS = {
    clearLabel: 'Clear',
    showSuggestionsLabel: 'Show suggestions',
};

type RenderResult = { unmount: () => void; container: HTMLElement };

/**
 * Options to set up the TimePickerField test suite.
 * Injected by the framework-specific test file (React or Vue).
 */
export interface TimePickerFieldTestSetup {
    components: {
        TimePickerField: any;
    };
    /**
     * Render a TimePickerField template with controlled state management.
     *
     * @param template    JSX render function receiving `{ value, onChange, ... }`.
     * @param initialArgs Initial props (value, spies, etc.).
     */
    renderWithState: (template: (props: any) => any, initialArgs?: Record<string, any>) => RenderResult;
}

/** Asymmetric matcher for a Date with the given hour and minute (time-of-day). */
const expectTimeOfDay = (hours: number, minutes: number) =>
    expect.toSatisfy((d: unknown) => d instanceof Date && d.getHours() === hours && d.getMinutes() === minutes);

export function createTemplates(TimePickerField: any) {
    /** Default single time-picker template */
    const defaultTemplate = (props: any) => (
        <TimePickerField label="Start time" locale="en-US" translations={TRANSLATIONS} {...props} />
    );

    return { defaultTemplate };
}

// ═══════════════════════════════════════════════════════════════════
// Main test suite
// ═══════════════════════════════════════════════════════════════════

export default function timePickerFieldTests({ components, renderWithState }: TimePickerFieldTestSetup) {
    const { TimePickerField } = components;
    const { defaultTemplate } = createTemplates(TimePickerField);

    describe('Static rendering', () => {
        it('renders the field with the provided label', () => {
            renderWithState(defaultTemplate, { label: 'Start' });
            expect(screen.getByRole('combobox', { name: 'Start' })).toBeInTheDocument();
        });

        it('displays the formatted current value', () => {
            renderWithState(defaultTemplate, { value: getDateAtTime({ hour: 14, minute: 30 }) });
            // en-US short time. Node ICU may use a narrow no-break space (U+202F) between time and AM/PM.
            const inputValue = (screen.getByRole('combobox') as HTMLInputElement).value;
            expect(inputValue).toMatch(/^2:30/);
            expect(inputValue.toUpperCase()).toContain('PM');
        });

        it('renders beforeElement in the field', () => {
            renderWithState(defaultTemplate, { beforeElement: 'Before' });
            expect(getByClassName(document.body, 'lumx-text-field__before-element')).toHaveTextContent('Before');
        });
    });

    describe('option list', () => {
        it('builds 48 entries for the default 30-minute step', async () => {
            renderWithState(defaultTemplate);
            await userEvent.click(screen.getByRole('combobox'));
            expect(screen.queryAllByRole('option')).toHaveLength(48);
        });

        it('honours `step=15`', async () => {
            renderWithState(defaultTemplate, { step: 15 });
            await userEvent.click(screen.getByRole('combobox'));
            expect(screen.queryAllByRole('option')).toHaveLength(96);
        });

        it('keeps options before `minTime` visible but disables them', async () => {
            renderWithState(defaultTemplate, { minTime: getDateAtTime({ hour: 10, minute: 0 }) });
            await userEvent.click(screen.getByRole('combobox'));
            const options = screen.queryAllByRole('option');
            // Full 48-entry list is still rendered.
            expect(options).toHaveLength(48);
            // Find option for 9:30 → must be disabled. 10:00 → enabled.
            const optBefore = options.find((o) => /9:30/.test(o.textContent ?? ''));
            const optAfter = options.find((o) => /10:00/.test(o.textContent ?? ''));
            expect(optBefore).toHaveAttribute('aria-disabled', 'true');
            expect(optAfter).not.toHaveAttribute('aria-disabled', 'true');
        });

        describe('getOptionProps', () => {
            it('is called for each option with the entry and index', async () => {
                const getOptionProps = vi.fn(() => ({}));
                renderWithState(defaultTemplate, { getOptionProps });
                await userEvent.click(screen.getByRole('combobox'));
                expect(getOptionProps).toHaveBeenCalledWith({ hour: 0, minute: 0 });
                expect(getOptionProps).toHaveBeenCalledWith({ hour: 23, minute: 30 });
            });

            it('forwards returned props to the option element', async () => {
                renderWithState(defaultTemplate, {
                    getOptionProps: () => ({ className: 'custom-option' }),
                });
                await userEvent.click(screen.getByRole('combobox'));
                const options = screen.queryAllByRole('option');
                // The role="option" element is inside a <li> that receives the className.
                expect(options[0]?.closest('.custom-option')).toBeInTheDocument();
            });

            it('merges isDisabled with outOfRange via ||', async () => {
                renderWithState(defaultTemplate, {
                    minTime: getDateAtTime({ hour: 10, minute: 0 }),
                    getOptionProps: (entry: any) => ({
                        // out-of-range entries (before 10:00) already disabled by outOfRange;
                        // also disable 10:00 and 10:30 manually.
                        isDisabled: entry.hour === 10,
                    }),
                });
                await userEvent.click(screen.getByRole('combobox'));
                // 9:30 — disabled by outOfRange
                expect(screen.getByRole('option', { name: '9:30 AM' })).toHaveAttribute('aria-disabled', 'true');
                // 10:00 — disabled by getOptionProps (outOfRange is falsy, but || merges)
                expect(screen.getByRole('option', { name: '10:00 AM' })).toHaveAttribute('aria-disabled', 'true');
                // 10:30 — disabled by getOptionProps
                expect(screen.getByRole('option', { name: '10:30 AM' })).toHaveAttribute('aria-disabled', 'true');
                // 11:00 — NOT disabled
                expect(screen.getByRole('option', { name: '11:00 AM' })).not.toHaveAttribute('aria-disabled', 'true');
            });
        });

        it('keeps options after `maxTime` visible but disables them', async () => {
            renderWithState(defaultTemplate, { maxTime: getDateAtTime({ hour: 1, minute: 0 }) });
            await userEvent.click(screen.getByRole('combobox'));
            const options = screen.queryAllByRole('option');
            expect(options).toHaveLength(48);
            // 1:00 enabled, 1:30 disabled.
            const optAt = options.find((o) => /1:00/.test(o.textContent ?? ''));
            const optAfter = options.find((o) => /1:30/.test(o.textContent ?? ''));
            expect(optAt).not.toHaveAttribute('aria-disabled', 'true');
            expect(optAfter).toHaveAttribute('aria-disabled', 'true');
        });
    });

    describe('typed input parsing', () => {
        it('parses a typed time on blur and emits the new Date', async () => {
            const onChange = vi.fn();
            renderWithState(defaultTemplate, { value: getDateAtTime({ hour: 8, minute: 0 }), onChange });
            const input = screen.getByRole('combobox');
            await userEvent.click(input);
            await userEvent.clear(input);
            await userEvent.type(input, '10:30');
            // Blur the input.
            await userEvent.tab();
            expect(onChange).toHaveBeenLastCalledWith(expectTimeOfDay(10, 30), undefined, undefined);
        });

        it('parses a typed time on blur even when it is not in the option list', async () => {
            const onChange = vi.fn();
            renderWithState(defaultTemplate, { value: getDateAtTime({ hour: 8, minute: 0 }), onChange });
            const input = screen.getByRole('combobox') as HTMLInputElement;
            await userEvent.click(input);
            await userEvent.clear(input);
            await userEvent.type(input, '10:33');
            await userEvent.tab();
            expect(onChange).toHaveBeenLastCalledWith(expectTimeOfDay(10, 33), undefined, undefined);
            expect(input.value).toEqual('10:33 AM');
        });

        it('parses a typed time on blur when starting from an empty field (no initial value)', async () => {
            const onChange = vi.fn();
            renderWithState(defaultTemplate, { onChange });
            const input = screen.getByRole('combobox') as HTMLInputElement;
            await userEvent.click(input);
            await userEvent.type(input, '1:01');
            await userEvent.tab();
            expect(onChange).toHaveBeenLastCalledWith(expectTimeOfDay(1, 1), undefined, undefined);
            expect(input.value).toEqual('1:01 AM');

            onChange.mockClear();
            // Focus and blur again to check if the value keeps the same
            await userEvent.click(input);
            await userEvent.tab();
            expect(onChange).not.toHaveBeenCalled();
            expect(input.value).toEqual('1:01 AM');
        });

        it('snaps to `minTime` when the typed input is below it', async () => {
            const onChange = vi.fn();
            renderWithState(defaultTemplate, {
                value: getDateAtTime({ hour: 13, minute: 0 }),
                minTime: getDateAtTime({ hour: 12, minute: 0 }),
                onChange,
            });
            const input = screen.getByRole('combobox');
            await userEvent.click(input);
            await userEvent.clear(input);
            await userEvent.type(input, '9');
            await userEvent.tab();
            expect(onChange).toHaveBeenLastCalledWith(expectTimeOfDay(12, 0), undefined, undefined);
        });

        it('snaps a typed value above a non-step-aligned `maxTime` to the last on-grid option', async () => {
            const onChange = vi.fn();
            renderWithState(defaultTemplate, {
                value: getDateAtTime({ hour: 8, minute: 0 }),
                maxTime: getDateAtTime({ hour: 10, minute: 5 }),
                step: 30,
                onChange,
            });
            const input = screen.getByRole('combobox');
            await userEvent.click(input);
            await userEvent.clear(input);
            await userEvent.type(input, '11:00');
            await userEvent.tab();
            expect(onChange).toHaveBeenLastCalledWith(expectTimeOfDay(10, 0), undefined, undefined);
        });

        it('leaves the typed value unchanged when no on-grid option exists in bounds', async () => {
            const onChange = vi.fn();
            renderWithState(defaultTemplate, {
                value: getDateAtTime({ hour: 22, minute: 0 }),
                minTime: getDateAtTime({ hour: 23, minute: 45 }),
                step: 30,
                onChange,
            });
            const input = screen.getByRole('combobox');
            await userEvent.click(input);
            await userEvent.clear(input);
            await userEvent.type(input, '23:50');
            await userEvent.tab();
            expect(onChange).toHaveBeenLastCalledWith(expectTimeOfDay(23, 50), undefined, undefined);
        });

        it('does not call onChange for an unparseable typed value', async () => {
            const onChange = vi.fn();
            renderWithState(defaultTemplate, { value: getDateAtTime({ hour: 8, minute: 0 }), onChange });
            const input = screen.getByRole('combobox');
            await userEvent.click(input);
            await userEvent.clear(input);
            await userEvent.type(input, 'xyz');
            await userEvent.tab();
            // The implicit `clear` may emit `onChange(undefined, ...)`, but no Date should ever be emitted.
            expect(onChange).not.toHaveBeenCalledWith(expect.any(Date), undefined, undefined);
        });
    });

    describe('input clear', () => {
        it('clears the selection when the user empties the input', async () => {
            const onChange = vi.fn();
            renderWithState(defaultTemplate, { value: getDateAtTime({ hour: 8, minute: 0 }), onChange });
            const input = screen.getByRole('combobox');
            await userEvent.click(input);
            await userEvent.clear(input);
            expect(onChange).toHaveBeenCalledWith(undefined, undefined, undefined);
        });

        it('keeps the selection when the user empties the input with hasClearButton false', async () => {
            const onChange = vi.fn();
            renderWithState(defaultTemplate, {
                value: getDateAtTime({ hour: 8, minute: 0 }),
                hasClearButton: false,
                onChange,
            });
            const input = screen.getByRole('combobox');
            await userEvent.click(input);
            await userEvent.clear(input);
            expect(onChange).not.toHaveBeenCalledWith(undefined, undefined, undefined);
        });
    });

    describe('boundsMode', () => {
        it('clamps value to minTime on mount when boundsMode is "enforce"', () => {
            const onChange = vi.fn();
            renderWithState(defaultTemplate, {
                value: getDateAtTime({ hour: 8, minute: 0 }),
                minTime: getDateAtTime({ hour: 10, minute: 0 }),
                boundsMode: 'enforce' as const,
                onChange,
            });
            expect(onChange).toHaveBeenCalledWith(expectTimeOfDay(10, 0), undefined, undefined);
        });

        it('clamps value to maxTime on mount when boundsMode is "enforce"', () => {
            const onChange = vi.fn();
            renderWithState(defaultTemplate, {
                value: getDateAtTime({ hour: 22, minute: 0 }),
                maxTime: getDateAtTime({ hour: 18, minute: 0 }),
                boundsMode: 'enforce' as const,
                onChange,
            });
            expect(onChange).toHaveBeenCalledWith(expectTimeOfDay(18, 0), undefined, undefined);
        });

        it('does not clamp when boundsMode is not set', () => {
            const onChange = vi.fn();
            renderWithState(defaultTemplate, {
                value: getDateAtTime({ hour: 22, minute: 0 }),
                maxTime: getDateAtTime({ hour: 18, minute: 0 }),
                onChange,
            });
            expect(onChange).not.toHaveBeenCalled();
        });

        it('does not clamp when boundsMode is "on-blur"', () => {
            const onChange = vi.fn();
            renderWithState(defaultTemplate, {
                value: getDateAtTime({ hour: 22, minute: 0 }),
                maxTime: getDateAtTime({ hour: 18, minute: 0 }),
                boundsMode: 'on-blur' as const,
                onChange,
            });
            expect(onChange).not.toHaveBeenCalled();
        });

        it('does not clamp when value is already in bounds', () => {
            const onChange = vi.fn();
            renderWithState(defaultTemplate, {
                value: getDateAtTime({ hour: 12, minute: 0 }),
                minTime: getDateAtTime({ hour: 9, minute: 0 }),
                maxTime: getDateAtTime({ hour: 18, minute: 0 }),
                boundsMode: 'enforce' as const,
                onChange,
            });
            expect(onChange).not.toHaveBeenCalled();
        });

        it('does not clamp when the value already sits exactly on grid-aligned bounds', () => {
            const onChange = vi.fn();
            renderWithState(defaultTemplate, {
                value: getDateAtTime({ hour: 9, minute: 0 }),
                minTime: getDateAtTime({ hour: 9, minute: 0 }),
                maxTime: getDateAtTime({ hour: 18, minute: 0 }),
                step: 30,
                boundsMode: 'enforce' as const,
                onChange,
            });
            expect(onChange).not.toHaveBeenCalled();
        });

        it('snaps up to the next on-grid option when `minTime` is not step-aligned', () => {
            const onChange = vi.fn();
            renderWithState(defaultTemplate, {
                value: getDateAtTime({ hour: 8, minute: 0 }),
                minTime: getDateAtTime({ hour: 10, minute: 5 }),
                step: 30,
                boundsMode: 'enforce' as const,
                onChange,
            });
            expect(onChange).toHaveBeenCalledWith(expectTimeOfDay(10, 30), undefined, undefined);
        });

        it('snaps down to the last on-grid option when `maxTime` is not step-aligned', () => {
            const onChange = vi.fn();
            renderWithState(defaultTemplate, {
                value: getDateAtTime({ hour: 12, minute: 0 }),
                maxTime: getDateAtTime({ hour: 10, minute: 5 }),
                step: 30,
                boundsMode: 'enforce' as const,
                onChange,
            });
            expect(onChange).toHaveBeenCalledWith(expectTimeOfDay(10, 0), undefined, undefined);
        });

        it('does not clamp when no on-grid option exists in bounds', () => {
            const onChange = vi.fn();
            renderWithState(defaultTemplate, {
                value: getDateAtTime({ hour: 22, minute: 0 }),
                minTime: getDateAtTime({ hour: 23, minute: 45 }),
                step: 30,
                boundsMode: 'enforce' as const,
                onChange,
            });
            expect(onChange).not.toHaveBeenCalled();
        });
    });

    describe('Disabled state', () => {
        it('should set the native disabled attribute on the input and not open on click', async () => {
            renderWithState(defaultTemplate, { disabled: true });
            const input = screen.getByRole('combobox') as HTMLInputElement;

            expect(input.disabled).toBe(true);

            await userEvent.click(input);

            expect(input.getAttribute('aria-expanded')).toBe('false');
        });
    });

    describe('selection via click', () => {
        it('emits a Date matching the picked option time-of-day', async () => {
            const onChange = vi.fn();
            renderWithState(defaultTemplate, { value: getDateAtTime({ hour: 8, minute: 0 }), onChange });
            await userEvent.click(screen.getByRole('combobox'));
            // Match "8:00 PM" (any whitespace between time and AM/PM — ICU may use U+202F).
            const option = await screen.findByRole('option', { name: /^8:00\sPM$/i });
            await userEvent.click(option);
            expect(onChange).toHaveBeenLastCalledWith(expectTimeOfDay(20, 0), undefined, undefined);
        });
    });
}
