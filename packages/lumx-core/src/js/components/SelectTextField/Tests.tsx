/* eslint-disable no-await-in-loop */
import userEvent from '@testing-library/user-event';
import { findByRole, getByRole, getByTestId, getConfig, queryByRole, waitFor } from '@testing-library/dom';
import { mdiCheck, mdiCheckboxBlankOutline, mdiCheckboxMarked } from '@lumx/icons';

import { getByClassName, getByTagName, queryByClassName, queryByTagName } from '../../../testing/queries';
import { CLASSNAME as SELECTION_ICON_CLASSNAME } from '../Composite/CompositeSelectionIcon';

// ─── Fixtures ────────────────────────────────────────────────────

interface Fruit {
    id: string;
    name: string;
    category: string;
    description?: string;
}

const FRUITS: Fruit[] = [
    { id: 'apple', name: 'Apple', category: 'Pome', description: 'A sweet red fruit' },
    { id: 'apricot', name: 'Apricot', category: 'Stone', description: 'A soft orange fruit' },
    { id: 'banana', name: 'Banana', category: 'Tropical', description: 'A long yellow fruit' },
    { id: 'blueberry', name: 'Blueberry', category: 'Berry', description: 'A small blue fruit' },
    { id: 'cherry', name: 'Cherry', category: 'Stone', description: 'A small red fruit' },
    { id: 'grape', name: 'Grape', category: 'Berry', description: 'A small purple fruit' },
    { id: 'lemon', name: 'Lemon', category: 'Citrus', description: 'A sour yellow fruit' },
    { id: 'orange', name: 'Orange', category: 'Citrus', description: 'A citrus fruit' },
    { id: 'peach', name: 'Peach', category: 'Stone', description: 'A soft fuzzy fruit' },
    { id: 'strawberry', name: 'Strawberry', category: 'Berry', description: 'A sweet red berry' },
];

export const TRANSLATIONS = {
    clearLabel: 'Clear',
    showSuggestionsLabel: 'Show suggestions',
};

export const MULTI_TRANSLATIONS = {
    ...TRANSLATIONS,
    chipGroupLabel: 'Selected fruits',
    chipRemoveLabel: 'Remove',
};

// ─── Types ───────────────────────────────────────────────────────

type RenderResult = { unmount: () => void; container: HTMLElement };

/**
 * Options to set up the SelectTextField test suite.
 * Injected by the framework-specific test file (React or Vue).
 */
export interface SelectTextFieldTestSetup {
    components: {
        SelectTextField: any;
        Combobox: any;
    };
    /**
     * Render a SelectTextField template with controlled state management.
     *
     * @param template    JSX render function receiving `{ value, onChange, ... }`.
     * @param initialArgs Initial props (value, spies, etc.).
     */
    renderWithState: (template: (props: any) => any, initialArgs?: Record<string, any>) => RenderResult;
}

// ─── DOM Helpers ─────────────────────────────────────────────────
// Options and listbox are rendered in a portal (document.body).
// All option/listbox queries target document.body.
// NB: Queries for the dropdown listbox and options are scoped to `.lumx-listbox-list`
// to avoid matching the SelectionChipGroup's [role="listbox"] and [role="option"] elements.

function getInput(): HTMLInputElement {
    return document.body.querySelector<HTMLInputElement>('[role="combobox"]')!;
}

/**
 * Open the dropdown by clicking the combobox input and wait for it to be expanded.
 * Option / section / skeleton children are unmounted while the dropdown is closed,
 * so any assertion on their presence must open the dropdown first.
 */
async function openByClick(): Promise<void> {
    const input = getInput();
    await userEvent.click(input);
    await waitFor(() => {
        expect(input.getAttribute('aria-expanded')).toBe('true');
    });
}

function getListbox(): HTMLElement | null {
    return document.body.querySelector<HTMLElement>('.lumx-listbox-list[role="listbox"]');
}

function getVisibleOptions(): HTMLElement[] {
    return Array.from(
        document.body.querySelectorAll<HTMLElement>('.lumx-listbox-list [role="option"]:not([data-filtered])'),
    );
}

function getAllOptions(): HTMLElement[] {
    return Array.from(document.body.querySelectorAll<HTMLElement>('.lumx-listbox-list [role="option"]'));
}

/** Get chip elements inside the selection chip group. Chips render as [role="option"] inside a listbox. */
function getChips(): HTMLElement[] {
    return Array.from(
        document.body.querySelectorAll<HTMLElement>('[role="listbox"][aria-label="Selected fruits"] [role="option"]'),
    );
}

// ─── Template factory ─────────────────────────────────────────────

export function createTemplates(SelectTextField: any) {
    /** Default single-select template (filter="auto") */
    const defaultTemplate = (props: any) => (
        <SelectTextField
            selectionType="single"
            label="Select a fruit"
            placeholder="Search fruits..."
            options={FRUITS}
            getOptionId="id"
            getOptionName="name"
            filter="auto"
            translations={TRANSLATIONS}
            {...props}
        />
    );

    /** Single-select with consumer-controlled search (filter="manual" by default) */
    const searchTemplate = (props: any) => {
        const { onSearch, options: filteredOptions, ...rest } = props;
        return (
            <SelectTextField
                selectionType="single"
                label="Select a fruit"
                placeholder="Type to search..."
                options={filteredOptions ?? FRUITS}
                getOptionId="id"
                getOptionName="name"
                filter="manual"
                translations={TRANSLATIONS}
                onSearch={onSearch}
                {...rest}
            />
        );
    };

    /** Default multi-select template (filter="auto") */
    const multiTemplate = (props: any) => (
        <SelectTextField
            selectionType="multiple"
            label="Select fruits"
            placeholder="Search fruits..."
            options={FRUITS}
            getOptionId="id"
            getOptionName="name"
            filter="auto"
            translations={MULTI_TRANSLATIONS}
            {...props}
        />
    );

    return { defaultTemplate, searchTemplate, multiTemplate };
}

// ═══════════════════════════════════════════════════════════════════
// Main test suite
// ═══════════════════════════════════════════════════════════════════

const LOADING_TRANSLATIONS = {
    ...TRANSLATIONS,
    loadingMessage: 'Loading fruits…',
};

const ERROR_TRANSLATIONS = {
    ...TRANSLATIONS,
    errorMessage: 'Failed to load',
    errorTryReloadMessage: 'Please try again later',
};

function getSkeletons(): HTMLElement[] {
    return Array.from(document.body.querySelectorAll<HTMLElement>('.lumx-listbox-option-skeleton'));
}

export default function selectTextFieldTests({ components, renderWithState }: SelectTextFieldTestSetup) {
    const { SelectTextField, Combobox } = components;
    const { defaultTemplate, searchTemplate, multiTemplate } = createTemplates(SelectTextField);

    // ─── Static rendering ────────────────────────────────────────

    describe('Static rendering', () => {
        it('should render the input with label', () => {
            renderWithState(defaultTemplate);
            // Use testing-library getByRole to find by accessible name (label element, not aria-label on input)
            const input = getByRole(document.body, 'combobox', { name: 'Select a fruit' });
            expect(input).toBeTruthy();
        });

        it('should forward a class name to the label via inputProps.labelProps', () => {
            renderWithState(defaultTemplate, { inputProps: { labelProps: { className: 'visually-hidden' } } });
            const label = document.body.querySelector<HTMLLabelElement>('label.lumx-input-label');
            expect(label).toHaveClass('visually-hidden');
        });

        it('should forward a class name to the label via labelProps', () => {
            renderWithState(defaultTemplate, { labelProps: { className: 'visually-hidden' } });
            const label = document.body.querySelector<HTMLLabelElement>('label.lumx-input-label');
            expect(label).toHaveClass('visually-hidden');
        });

        it('should render placeholder when no value is selected', () => {
            renderWithState(defaultTemplate);
            const input = getInput();
            expect(input.getAttribute('placeholder')).toBe('Search fruits...');
            expect(input.value).toBe('');
        });

        it('should display selected value name in the input', () => {
            renderWithState(defaultTemplate, { value: FRUITS[2] }); // FRUITS[2] = Banana
            const input = getInput();
            expect(input.value).toBe('Banana');
        });

        it('should render the toggle button', () => {
            renderWithState(defaultTemplate);
            const toggleButton = document.body.querySelector<HTMLButtonElement>('[aria-label="Show suggestions"]');
            expect(toggleButton).toBeTruthy();
        });

        it('should not render the toggle button when showSuggestionsLabel is omitted', () => {
            const { showSuggestionsLabel: _, ...translationsWithoutToggle } = TRANSLATIONS;
            renderWithState(defaultTemplate, { translations: translationsWithoutToggle });
            // No button with aria-expanded should exist besides the combobox input itself
            const toggleButtons = document.body.querySelectorAll<HTMLButtonElement>('button[aria-expanded]');
            expect(toggleButtons).toHaveLength(0);
        });

        it('should render the clear button when value is set', () => {
            renderWithState(defaultTemplate, { value: FRUITS[0] });
            const clearButton = document.body.querySelector<HTMLButtonElement>('[aria-label="Clear"]');
            expect(clearButton).toBeTruthy();
        });

        it('should not render clear button when hasClearButton is false', () => {
            renderWithState(defaultTemplate, { value: FRUITS[0], hasClearButton: false });
            const clearButton = document.body.querySelector<HTMLButtonElement>('[aria-label="Clear"]');
            expect(clearButton).toBeNull();
        });

        it('should not render clear button when no value is selected', () => {
            renderWithState(defaultTemplate);
            const clearButton = document.body.querySelector<HTMLButtonElement>('[aria-label="Clear"]');
            expect(clearButton).toBeNull();
        });

        it('should render options in the listbox', async () => {
            renderWithState(defaultTemplate);
            await openByClick();
            const options = getAllOptions();
            expect(options).toHaveLength(FRUITS.length);
            expect(options[0].textContent).toBe('Apple');
            expect(options[1].textContent).toBe('Apricot');
            expect(options[2].textContent).toBe('Banana');
        });

        it('should render option descriptions when getOptionDescription is provided', async () => {
            renderWithState(defaultTemplate, { getOptionDescription: 'description' });
            await openByClick();
            const options = getAllOptions();
            const describedBy = options[0].getAttribute('aria-describedby');
            expect(describedBy).toBeTruthy();
            const descriptionId = describedBy!.split(' ')[0];
            const description = document.getElementById(descriptionId);
            expect(description?.textContent).toBe('A sweet red fruit');
        });

        it('should mark selected option with aria-selected', async () => {
            renderWithState(defaultTemplate, { value: FRUITS[1] }); // Apricot
            await openByClick();
            const options = getAllOptions();
            expect(options[0].getAttribute('aria-selected')).toBe('false');
            expect(options[1].getAttribute('aria-selected')).toBe('true');
            expect(options[2].getAttribute('aria-selected')).toBe('false');
        });

        it('should render in disabled state', () => {
            renderWithState(defaultTemplate, { isDisabled: true, value: FRUITS[0] });
            const input = getInput();
            expect((input as HTMLInputElement).disabled).toBe(true);
            expect(input.value).toBe('Apple');
        });

        it('should render sections when getSectionId is provided', async () => {
            renderWithState(defaultTemplate, {
                getSectionId: 'category',
            });
            await openByClick();
            const groups = document.body.querySelectorAll('[role="group"]');
            expect(groups.length).toBeGreaterThan(0);
        });

        it('should render beforeOptions content', async () => {
            renderWithState(defaultTemplate, {
                beforeOptions: <div data-testid="before-content">Before</div>,
            });
            await openByClick();
            const beforeContent = document.body.querySelector('[data-testid="before-content"]');
            expect(beforeContent).toBeTruthy();
            expect(beforeContent?.textContent).toBe('Before');
        });

        it('should render beforeElement before the input', () => {
            renderWithState(defaultTemplate, { beforeElement: 'Before' });
            const beforeElement = getByClassName(document.body, 'lumx-text-field__before-element');
            expect(beforeElement).toHaveTextContent('Before');
        });

        it('should render beforeElement after the icon', () => {
            renderWithState(defaultTemplate, { icon: 'mdi-icon-path', beforeElement: 'Before' });
            const icon = getByClassName(document.body, 'lumx-text-field__input-icon');
            const beforeElement = getByClassName(document.body, 'lumx-text-field__before-element');
            expect(icon.nextElementSibling).toBe(beforeElement);
        });

        it('should render beforeElement from inputProps', () => {
            renderWithState(defaultTemplate, { inputProps: { beforeElement: 'Nested' } });
            const beforeElement = getByClassName(document.body, 'lumx-text-field__before-element');
            expect(beforeElement).toHaveTextContent('Nested');
        });

        it('should give precedence to beforeElement over inputProps.beforeElement', () => {
            renderWithState(defaultTemplate, { beforeElement: 'Top', inputProps: { beforeElement: 'Nested' } });
            const beforeElement = getByClassName(document.body, 'lumx-text-field__before-element');
            expect(beforeElement).toHaveTextContent('Top');
            expect(beforeElement).not.toHaveTextContent('Nested');
        });

        it('should render beforeElement before the chips in multiple selection', () => {
            renderWithState(multiTemplate, { value: [FRUITS[0]], beforeElement: 'Before' });
            const beforeElement = getByClassName(document.body, 'lumx-text-field__before-element');
            const chips = getByClassName(document.body, 'lumx-text-field__chips');
            expect(beforeElement.nextElementSibling).toBe(chips);
        });

        it('should have proper ARIA attributes on the combobox', () => {
            renderWithState(defaultTemplate);
            const input = getInput();
            expect(input.getAttribute('aria-autocomplete')).toBe('list');
            expect(input.getAttribute('aria-controls')).toBeTruthy();
            expect(input.getAttribute('aria-expanded')).toBeTruthy();
        });

        it('should render the listbox with aria-label', () => {
            renderWithState(defaultTemplate);
            const listbox = getListbox();
            expect(listbox?.getAttribute('aria-label')).toBe('Select a fruit');
        });

        it('should label the listbox like the input when the label is empty', () => {
            renderWithState(defaultTemplate, {
                label: '',
                inputProps: { 'aria-labelledby': 'external-label' },
            });

            expect(queryByTagName(document.body, 'label')).toBeNull();
            expect(getInput()).toHaveAttribute('aria-labelledby', 'external-label');
            const listbox = getListbox();
            expect(listbox).toHaveAttribute('aria-labelledby', 'external-label');
            expect(listbox).not.toHaveAttribute('aria-label');
        });

        it('should label the input and the listbox from the aria-labelledby prop when the label is empty', () => {
            renderWithState(defaultTemplate, { label: '', 'aria-labelledby': 'external-label' });

            expect(queryByTagName(document.body, 'label')).toBeNull();
            expect(getInput()).toHaveAttribute('aria-labelledby', 'external-label');
            const listbox = getListbox();
            expect(listbox).toHaveAttribute('aria-labelledby', 'external-label');
            expect(listbox).not.toHaveAttribute('aria-label');
        });

        it('should give precedence to the aria-labelledby prop over the input props', () => {
            renderWithState(defaultTemplate, {
                label: '',
                'aria-labelledby': 'prop-label',
                inputProps: { 'aria-labelledby': 'input-props-label' },
            });

            expect(getInput()).toHaveAttribute('aria-labelledby', 'prop-label');
            expect(getListbox()).toHaveAttribute('aria-labelledby', 'prop-label');
        });

        it('should keep the listbox labelled by the label when aria-labelledby is set', () => {
            renderWithState(defaultTemplate, { 'aria-labelledby': 'external-label' });

            expect(getInput()).toHaveAttribute('aria-labelledby', 'external-label');
            const listbox = getListbox();
            expect(listbox).toHaveAttribute('aria-label', 'Select a fruit');
            expect(listbox).not.toHaveAttribute('aria-labelledby');
        });

        it('should forward the aria-label prop to the input', () => {
            renderWithState(defaultTemplate, { 'aria-label': 'Fruit' });

            expect(getInput()).toHaveAttribute('aria-label', 'Fruit');
        });

        it('should forward the deprecated ariaLabel prop to the input', () => {
            renderWithState(defaultTemplate, { ariaLabel: 'Fruit' });

            expect(getInput()).toHaveAttribute('aria-label', 'Fruit');
        });

        it('should give precedence to the aria-label prop over the input props', () => {
            renderWithState(defaultTemplate, { 'aria-label': 'Fruit', inputProps: { 'aria-label': 'Other' } });

            expect(getInput()).toHaveAttribute('aria-label', 'Fruit');
        });
    });

    // ─── Open and select ─────────────────────────────────────────

    describe('Open and select', () => {
        it('should open on click and close after selecting an option', async () => {
            renderWithState(defaultTemplate);
            const input = getInput();

            await userEvent.click(input);
            await waitFor(() => {
                expect(input.getAttribute('aria-expanded')).toBe('true');
            });

            expect(getListbox()).toBeTruthy();

            const options = getVisibleOptions();
            await userEvent.click(options[2]); // Banana

            await waitFor(() => {
                expect(input.getAttribute('aria-expanded')).toBe('false');
                expect(input.value).toBe('Banana');
            });
        });

        it('should show selected value in input when pre-selected', async () => {
            renderWithState(defaultTemplate, { value: FRUITS[3] }); // Blueberry
            expect(getInput().value).toBe('Blueberry');
        });

        it('should call onOpen with true when opening and false when closing', async () => {
            const onOpen = vi.fn();
            renderWithState(defaultTemplate, { onOpen });
            const input = getInput();

            // Open on click
            await userEvent.click(input);
            await waitFor(() => {
                expect(input.getAttribute('aria-expanded')).toBe('true');
            });
            expect(onOpen).toHaveBeenCalledWith(true);

            // Close by selecting an option
            const options = getVisibleOptions();
            await userEvent.click(options[0]); // Apple

            await waitFor(() => {
                expect(input.getAttribute('aria-expanded')).toBe('false');
            });
            expect(onOpen).toHaveBeenCalledWith(false);
        });
    });

    // ─── Inline (no popover) ─────────────────────────────────────

    describe('Inline list (popoverProps={false})', () => {
        it('should render the list inline in a scroll box, open without user interaction', async () => {
            renderWithState(defaultTemplate, { popoverProps: false });
            const input = getInput();

            await waitFor(() => {
                expect(input.getAttribute('aria-expanded')).toBe('true');
            });
            expect(queryByClassName(document.body, 'lumx-combobox-popover')).toBeNull();
            const scrollBox = getByClassName(document.body, 'lumx-select-text-field__scroll');
            expect(scrollBox).toHaveClass(
                'lumx-scroll-box',
                'lumx-scroll-box--scroll-snap',
                'lumx-flex-box--fill-space',
            );
            expect(scrollBox).toHaveAttribute('tabindex', '-1');
            expect(scrollBox).toContainElement(getListbox());
            expect(getVisibleOptions()).toHaveLength(FRUITS.length);
        });

        it('should not render the toggle button', () => {
            renderWithState(defaultTemplate, { popoverProps: false });
            expect(queryByRole(document.body, 'button', { name: 'Show suggestions' })).toBeNull();
        });

        it('should keep the list open after selection, and not call onOpen', async () => {
            const onOpen = vi.fn();
            renderWithState(defaultTemplate, { popoverProps: false, onOpen });
            const input = getInput();

            await userEvent.click(input);
            await userEvent.click(getVisibleOptions()[2]); // Banana

            await waitFor(() => {
                expect(input.value).toBe('Banana');
            });
            await new Promise((resolve) => {
                requestAnimationFrame(resolve);
            });
            expect(input.getAttribute('aria-expanded')).toBe('true');
            expect(getVisibleOptions()).toHaveLength(FRUITS.length);
            expect(onOpen).not.toHaveBeenCalled();
        });

        it('should keep the list open in multiple selection', async () => {
            renderWithState(multiTemplate, { popoverProps: false });
            const input = getInput();

            await userEvent.click(input);
            await userEvent.click(getVisibleOptions()[0]); // Apple
            await userEvent.click(getVisibleOptions()[1]); // Apricot

            await waitFor(() => {
                expect(getChips()).toHaveLength(2);
            });
            expect(input.getAttribute('aria-expanded')).toBe('true');
        });
    });

    // ─── Clear button ────────────────────────────────────────────

    describe('Clear button', () => {
        it('should clear the selection when clicking the clear button', async () => {
            renderWithState(defaultTemplate, { value: FRUITS[0] });
            const input = getInput();

            expect(input.value).toBe('Apple');

            const clearButton = document.body.querySelector<HTMLButtonElement>('[aria-label="Clear"]')!;
            await userEvent.click(clearButton);

            await waitFor(() => {
                expect(input.value).toBe('');
            });
        });

        it('should not show clear button when hasClearButton is false', async () => {
            renderWithState(defaultTemplate, { value: FRUITS[0], hasClearButton: false });
            expect(getInput().value).toBe('Apple');
            expect(document.body.querySelector('[aria-label="Clear"]')).toBeNull();
        });
    });

    // ─── Input clear ─────────────────────────────────────────────

    describe('Input clear', () => {
        it('should clear the selection when the user empties the input', async () => {
            const onChange = vi.fn();
            renderWithState(defaultTemplate, { value: FRUITS[0], onChange });
            const input = getInput();

            // Input shows the selected value name
            expect(input.value).toBe('Apple');

            // User focuses the field and clears the text
            await userEvent.click(input);
            await userEvent.clear(input);

            await waitFor(() => {
                expect(onChange).toHaveBeenCalledWith(undefined);
            });
        });

        it('should not clear the selection while the user is still typing (non-empty input)', async () => {
            const onChange = vi.fn();
            renderWithState(defaultTemplate, { value: FRUITS[0], onChange });
            const input = getInput();

            await userEvent.click(input);
            await userEvent.type(input, 'App');

            // onChange must not have been called with undefined during partial typing
            expect(onChange).not.toHaveBeenCalledWith(undefined);
        });

        it('should not clear the selection when the user empties the input with hasClearButton false', async () => {
            const onChange = vi.fn();
            renderWithState(defaultTemplate, { value: FRUITS[0], hasClearButton: false, onChange });
            const input = getByRole(document.body, 'combobox');

            await userEvent.click(input);
            await userEvent.clear(input);

            expect(onChange).not.toHaveBeenCalledWith(undefined);
        });

        it('should clear the selection on Escape when the dropdown is closed', async () => {
            const onChange = vi.fn();
            renderWithState(defaultTemplate, { value: FRUITS[0], onChange });
            const input = getByRole(document.body, 'combobox');

            await userEvent.click(input);
            await userEvent.keyboard('{Escape}');
            await userEvent.keyboard('{Escape}');

            expect(onChange).toHaveBeenCalledWith(undefined);
        });

        it('should not clear the selection on Escape with hasClearButton false', async () => {
            const onChange = vi.fn();
            renderWithState(defaultTemplate, { value: FRUITS[0], hasClearButton: false, onChange });
            const input = getByRole(document.body, 'combobox');

            await userEvent.click(input);
            await userEvent.keyboard('{Escape}');
            await userEvent.keyboard('{Escape}');

            expect(onChange).not.toHaveBeenCalledWith(undefined);
            expect(input).toHaveValue('Apple');
        });
    });

    // ─── Empty input with searchInputValue="" ─────────────────────

    describe('Empty input with searchInputValue=""', () => {
        it('should keep the input empty on first render', () => {
            renderWithState(defaultTemplate, { value: FRUITS[0], searchInputValue: '', hasClearButton: false });
            expect(getByRole(document.body, 'combobox')).toHaveValue('');
        });

        it('should mark the selected option with aria-selected', async () => {
            renderWithState(defaultTemplate, { value: FRUITS[0], searchInputValue: '', hasClearButton: false });
            await userEvent.click(getByRole(document.body, 'combobox'));
            expect(await findByRole(document.body, 'option', { name: 'Apple' })).toHaveAttribute(
                'aria-selected',
                'true',
            );
        });

        it('should show the typed text while searching', async () => {
            renderWithState(defaultTemplate, { value: FRUITS[0], searchInputValue: '', hasClearButton: false });
            const input = getByRole(document.body, 'combobox');

            await userEvent.click(input);
            await userEvent.type(input, 'ban');

            expect(input).toHaveValue('ban');
        });

        it('should select an option by click and return the input to empty', async () => {
            const onChange = vi.fn();
            renderWithState(defaultTemplate, {
                value: FRUITS[0],
                searchInputValue: '',
                hasClearButton: false,
                onChange,
            });
            const input = getByRole(document.body, 'combobox');

            await userEvent.click(input);
            await userEvent.click(await findByRole(document.body, 'option', { name: 'Banana' }));

            await waitFor(() => {
                expect(onChange).toHaveBeenCalledWith(FRUITS[2]);
                expect(input).toHaveValue('');
            });
        });

        it('should return the input to empty on blur after typing', async () => {
            renderWithState(defaultTemplate, { value: FRUITS[0], searchInputValue: '', hasClearButton: false });
            const input = getByRole(document.body, 'combobox');

            await userEvent.click(input);
            await userEvent.type(input, 'ban');
            await userEvent.tab();

            await waitFor(() => {
                expect(input).toHaveValue('');
            });
        });

        it('should not clear the selection when the typed text is erased back to empty', async () => {
            const onChange = vi.fn();
            renderWithState(defaultTemplate, {
                value: FRUITS[0],
                searchInputValue: '',
                hasClearButton: false,
                onChange,
            });
            const input = getByRole(document.body, 'combobox');

            await userEvent.click(input);
            await userEvent.type(input, 'ban');
            await userEvent.clear(input);

            expect(onChange).not.toHaveBeenCalledWith(undefined);
            expect(input).toHaveValue('');
        });

        it('should not show the clear button while the input is empty', () => {
            renderWithState(defaultTemplate, { value: FRUITS[0], searchInputValue: '' });
            expect(queryByRole(document.body, 'button', { name: 'Clear' })).toBeNull();
        });
    });

    // ─── Search / filter ─────────────────────────────────────────

    describe('Search / filter', () => {
        it('should call onSearch when typing', async () => {
            const onSearch = vi.fn();
            renderWithState(searchTemplate, { onSearch, options: FRUITS });
            const input = getInput();

            await userEvent.click(input);
            await waitFor(() => {
                expect(input.getAttribute('aria-expanded')).toBe('true');
            });

            await userEvent.type(input, 'ban');
            expect(onSearch).toHaveBeenCalled();
        });

        it('should use filter="auto" when no onSearch is provided', async () => {
            renderWithState(defaultTemplate);
            const input = getInput();

            await userEvent.click(input);
            await waitFor(() => {
                expect(input.getAttribute('aria-expanded')).toBe('true');
            });

            await waitFor(() => {
                expect(getVisibleOptions()).toHaveLength(FRUITS.length);
            });

            await userEvent.type(input, 'Ap');

            await waitFor(() => {
                // Apple, Apricot, and Grape contain "ap" (case-insensitive substring match)
                expect(getVisibleOptions().length).toBe(3);
            });
        });

        it('should reset filter after selecting an option', async () => {
            renderWithState(defaultTemplate);
            const input = getInput();

            await userEvent.click(input);
            await waitFor(() => {
                expect(input.getAttribute('aria-expanded')).toBe('true');
            });

            await userEvent.type(input, 'Ap');
            await waitFor(() => {
                expect(getVisibleOptions().length).toBe(3);
            });

            const filteredOptions = getVisibleOptions();
            await userEvent.click(filteredOptions[0]);

            await waitFor(() => {
                expect(input.getAttribute('aria-expanded')).toBe('false');
                expect(input.value).toBe('Apple');
            });

            await userEvent.click(input);
            await waitFor(() => {
                expect(input.getAttribute('aria-expanded')).toBe('true');
            });

            await waitFor(() => {
                expect(getVisibleOptions()).toHaveLength(FRUITS.length);
            });
        });

        it('should reset filter after clearing the selection', async () => {
            renderWithState(defaultTemplate, { value: FRUITS[0] });
            const input = getInput();

            expect(input.value).toBe('Apple');

            const clearButton = document.body.querySelector<HTMLButtonElement>('[aria-label="Clear"]')!;
            await userEvent.click(clearButton);
            await waitFor(() => {
                expect(input.value).toBe('');
            });

            await userEvent.click(input);
            await waitFor(() => {
                expect(input.getAttribute('aria-expanded')).toBe('true');
            });

            await waitFor(() => {
                expect(getVisibleOptions()).toHaveLength(FRUITS.length);
            });
        });

        it('should filter with substring matching (not just prefix)', async () => {
            renderWithState(defaultTemplate);
            const input = getInput();

            await userEvent.click(input);
            await waitFor(() => {
                expect(input.getAttribute('aria-expanded')).toBe('true');
            });

            // "ana" is a substring of "Banana" but not a prefix
            await userEvent.type(input, 'ana');

            await waitFor(() => {
                const visible = getVisibleOptions();
                expect(visible.length).toBe(1);
                expect(visible[0].textContent).toBe('Banana');
            });
        });

        it('should not filter when filter is "manual"', async () => {
            renderWithState(defaultTemplate, { filter: 'manual' });
            const input = getInput();

            await userEvent.click(input);
            await waitFor(() => {
                expect(input.getAttribute('aria-expanded')).toBe('true');
            });

            await waitFor(() => {
                expect(getVisibleOptions()).toHaveLength(FRUITS.length);
            });

            await userEvent.type(input, 'xyz');

            // All options should still be visible
            await waitFor(() => {
                expect(getVisibleOptions()).toHaveLength(FRUITS.length);
            });
        });

        it('should show consumer-filtered options with filter="manual" (single select)', async () => {
            // Simulate consumer-controlled search: pass a pre-filtered subset of options
            const filteredFruits = FRUITS.filter((f) => f.name.toLowerCase().includes('ap'));
            renderWithState(searchTemplate, { options: filteredFruits });
            const input = getInput();

            await userEvent.click(input);
            await waitFor(() => {
                expect(input.getAttribute('aria-expanded')).toBe('true');
            });

            // Only the pre-filtered options should be rendered
            await waitFor(() => {
                const options = getVisibleOptions();
                expect(options).toHaveLength(filteredFruits.length);
            });

            // Selecting a filtered option should work
            const options = getVisibleOptions();
            await userEvent.click(options[0]);
            await waitFor(() => {
                expect(input.value).toBe(filteredFruits[0].name);
            });
        });

        it('should show consumer-filtered options with filter="manual" (multiple select)', async () => {
            // Simulate consumer-controlled search: pass a pre-filtered subset of options
            const filteredFruits = FRUITS.filter((f) => f.name.toLowerCase().includes('ber'));
            renderWithState(searchTemplate, {
                options: filteredFruits,
                selectionType: 'multiple',
                translations: MULTI_TRANSLATIONS,
            });
            const input = getInput();

            await userEvent.click(input);
            await waitFor(() => {
                expect(input.getAttribute('aria-expanded')).toBe('true');
            });

            // Only the pre-filtered options should be rendered
            await waitFor(() => {
                const options = getVisibleOptions();
                expect(options).toHaveLength(filteredFruits.length);
            });

            // Selecting options in multi mode should add chips
            const options = getVisibleOptions();
            await userEvent.click(options[0]);
            await waitFor(() => {
                expect(getChips()).toHaveLength(1);
            });

            // Dropdown stays open after selection in multi mode
            expect(input.getAttribute('aria-expanded')).toBe('true');
        });

        it('should support filter="auto" with onSearch together', async () => {
            const onSearch = vi.fn();
            renderWithState(searchTemplate, { filter: 'auto', onSearch, options: FRUITS });
            const input = getInput();

            await userEvent.click(input);
            await waitFor(() => {
                expect(input.getAttribute('aria-expanded')).toBe('true');
            });

            await userEvent.type(input, 'Ap');

            // Client-side filtering should hide non-matching options
            await waitFor(() => {
                expect(getVisibleOptions().length).toBe(3); // Apple, Apricot, Grape
            });

            // onSearch should also have been called
            expect(onSearch).toHaveBeenCalled();
        });
    });

    // ─── Sections ────────────────────────────────────────────────

    describe('Sections', () => {
        it('should render sections as ARIA groups and allow selecting options', async () => {
            renderWithState(defaultTemplate, {
                getSectionId: 'category',
            });
            const input = getInput();

            await userEvent.click(input);
            await waitFor(() => {
                expect(input.getAttribute('aria-expanded')).toBe('true');
            });

            const groups = document.body.querySelectorAll('[role="group"]');
            expect(groups.length).toBeGreaterThan(0);

            const options = getVisibleOptions();
            expect(options).toHaveLength(FRUITS.length);

            const blueberry = Array.from(options).find((o) => o.textContent === 'Blueberry')!;
            await userEvent.click(blueberry);

            await waitFor(() => {
                expect(input.value).toBe('Blueberry');
            });
        });
    });

    // ─── Custom option render ────────────────────────────────────

    describe('Custom option render', () => {
        it('should render custom option content and show descriptions', async () => {
            renderWithState(defaultTemplate, {
                getOptionDescription: 'description',
                renderOption: (fruit: Fruit) => (
                    <Combobox.Option value={fruit.id}>
                        <strong>{fruit.name}</strong>
                    </Combobox.Option>
                ),
            });
            const input = getInput();

            await userEvent.click(input);
            await waitFor(() => {
                expect(getListbox()).toBeTruthy();
            });

            const options = getVisibleOptions();
            const firstOption = options[0];
            expect(firstOption.textContent).toContain('Apple');

            const describedBy = firstOption.getAttribute('aria-describedby') as string;
            const descriptionId = describedBy.split(' ')[0];
            const description = document.getElementById(descriptionId);
            expect(description?.textContent).toBe('A sweet red fruit');
        });
    });

    // ─── Selection icon ──────────────────────────────────────────

    describe('Selection icon', () => {
        it('should render a check icon on the selected option (single selection)', async () => {
            renderWithState(defaultTemplate, { value: FRUITS[1] });
            await userEvent.click(getInput());

            const selected = await findByRole(document.body, 'option', { name: 'Apricot', selected: true });
            const selectedIcon = getByClassName(selected.closest('li') as HTMLElement, SELECTION_ICON_CLASSNAME);
            expect(getByTagName(selectedIcon, 'path')).toHaveAttribute('d', mdiCheck);
            const other = await findByRole(document.body, 'option', { name: 'Apple', selected: false });
            const otherIcon = getByClassName(other.closest('li') as HTMLElement, SELECTION_ICON_CLASSNAME);
            expect(getByTagName(otherIcon, 'path')).toHaveAttribute('d', '');
        });

        it('should render a checkbox icon on the options (multiple selection)', async () => {
            renderWithState(multiTemplate, { value: [FRUITS[0]] });
            await userEvent.click(getInput());

            const selected = await findByRole(document.body, 'option', { name: 'Apple', selected: true });
            const selectedIcon = getByClassName(selected.closest('li') as HTMLElement, SELECTION_ICON_CLASSNAME);
            expect(getByTagName(selectedIcon, 'path')).toHaveAttribute('d', mdiCheckboxMarked);
            const other = await findByRole(document.body, 'option', { name: 'Apricot', selected: false });
            const otherIcon = getByClassName(other.closest('li') as HTMLElement, SELECTION_ICON_CLASSNAME);
            expect(getByTagName(otherIcon, 'path')).toHaveAttribute('d', mdiCheckboxBlankOutline);
        });

        it('should render the selection icon after the custom `after` content', async () => {
            renderWithState(defaultTemplate, {
                value: FRUITS[0],
                renderOption: (fruit: Fruit) => (
                    <Combobox.Option value={fruit.id} after={<span data-testid={`after-${fruit.id}`} />}>
                        {fruit.name}
                    </Combobox.Option>
                ),
            });
            await userEvent.click(getInput());

            const selected = await findByRole(document.body, 'option', { name: 'Apple', selected: true });
            const item = selected.closest('li') as HTMLElement;
            const customAfter = getByTestId(item, 'after-apple');
            const icon = getByClassName(item, SELECTION_ICON_CLASSNAME);
            expect(getByTagName(icon, 'path')).toHaveAttribute('d', mdiCheck);
            expect(customAfter.compareDocumentPosition(icon)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
        });
    });

    // ─── Keyboard navigation ─────────────────────────────────────

    describe('Keyboard navigation', () => {
        it('should navigate with ArrowDown and select with Enter', async () => {
            renderWithState(defaultTemplate);
            const input = getInput();

            await userEvent.click(input);
            await waitFor(() => {
                expect(input.getAttribute('aria-expanded')).toBe('true');
            });

            await userEvent.keyboard('{ArrowDown}');
            const firstOption = getAllOptions()[0];
            await waitFor(() => {
                expect(input.getAttribute('aria-activedescendant')).toBe(firstOption?.id ?? '');
            });

            await userEvent.keyboard('{Enter}');
            await waitFor(() => {
                expect(input.getAttribute('aria-expanded')).toBe('false');
                expect(input.value).toBe('Apple');
            });
        });

        it('should focus selected option when pressing ArrowDown with a pre-selected value', async () => {
            renderWithState(defaultTemplate, { value: FRUITS[4] }); // Cherry (index 4)
            const input = getInput();

            await userEvent.click(input);
            await waitFor(() => {
                expect(input.getAttribute('aria-expanded')).toBe('true');
            });

            await userEvent.keyboard('{ArrowDown}');
            const allOptions = getAllOptions();
            const cherryOption = allOptions[4];
            await waitFor(() => {
                expect(input.getAttribute('aria-activedescendant')).toBe(cherryOption?.id ?? '');
                expect(cherryOption.getAttribute('aria-selected')).toBe('true');
            });
        });

        it('should focus selected option when pressing ArrowUp with a pre-selected value', async () => {
            renderWithState(defaultTemplate, { value: FRUITS[2] }); // Banana (index 2)
            const input = getInput();

            await userEvent.click(input);
            await waitFor(() => {
                expect(input.getAttribute('aria-expanded')).toBe('true');
            });

            // Close first, then ArrowUp to reopen
            await userEvent.keyboard('{Escape}');
            await waitFor(() => {
                expect(input.getAttribute('aria-expanded')).toBe('false');
            });

            await userEvent.keyboard('{ArrowUp}');
            await waitFor(() => {
                expect(input.getAttribute('aria-expanded')).toBe('true');
            });

            const allOptions = getAllOptions();
            const bananaOption = allOptions[2];
            await waitFor(() => {
                expect(input.getAttribute('aria-activedescendant')).toBe(bananaOption?.id ?? '');
                expect(bananaOption.getAttribute('aria-selected')).toBe('true');
            });
        });

        it('should close dropdown on Escape', async () => {
            renderWithState(defaultTemplate);
            const input = getInput();

            await userEvent.click(input);
            await waitFor(() => {
                expect(input.getAttribute('aria-expanded')).toBe('true');
            });

            await userEvent.keyboard('{Escape}');
            await waitFor(() => {
                expect(input.getAttribute('aria-expanded')).toBe('false');
            });
        });
    });

    // ─── Disabled state (isDisabled) ────────────────────────────

    describe('Disabled state (isDisabled)', () => {
        it('should set the native disabled attribute on the input', () => {
            renderWithState(defaultTemplate, { isDisabled: true, value: FRUITS[0] });
            const input = getInput();

            expect(input.value).toBe('Apple');
            expect(input.disabled).toBe(true);
        });

        it('should not open dropdown on click when disabled', async () => {
            renderWithState(defaultTemplate, { isDisabled: true });
            const input = getInput();

            await userEvent.click(input);

            // Dropdown should remain closed (browser blocks events on disabled inputs)
            expect(input.getAttribute('aria-expanded')).toBe('false');
        });

        it('should not show clear button when disabled', () => {
            renderWithState(defaultTemplate, { isDisabled: true, value: FRUITS[0] });
            const clearButton = document.body.querySelector<HTMLButtonElement>('[aria-label="Clear"]');
            expect(clearButton).toBeNull();
        });

        it('should not be focusable when disabled', () => {
            renderWithState(defaultTemplate, { isDisabled: true });
            const input = getInput();

            input.focus();

            // A natively disabled input should not receive focus
            expect(document.activeElement).not.toBe(input);
        });

        it('should treat disabled as an alias of isDisabled', async () => {
            renderWithState(defaultTemplate, { disabled: true, value: FRUITS[0] });
            const input = getInput();

            expect(input.disabled).toBe(true);

            await userEvent.click(input);

            expect(input.getAttribute('aria-expanded')).toBe('false');
        });
    });

    // ─── Aria-disabled state ─────────────────────────────────────

    describe('Aria-disabled state', () => {
        it('should NOT set the native disabled attribute on the input', () => {
            renderWithState(defaultTemplate, { 'aria-disabled': true, value: FRUITS[0] });
            const input = getInput();

            expect(input.value).toBe('Apple');
            expect(input.disabled).toBe(false);
        });

        it('should set aria-disabled on the input', () => {
            renderWithState(defaultTemplate, { 'aria-disabled': true });
            const input = getInput();

            expect(input.getAttribute('aria-disabled')).toBe('true');
        });

        it('should still be focusable when aria-disabled', () => {
            renderWithState(defaultTemplate, { 'aria-disabled': true });
            const input = getInput();

            // Wrap in eventWrapper to flush framework state updates triggered by focus.
            getConfig().eventWrapper(() => {
                input.focus();
            });

            expect(document.activeElement).toBe(input);
        });

        it('should not open dropdown on focus when aria-disabled', async () => {
            renderWithState(defaultTemplate, { 'aria-disabled': true });
            const input = getInput();

            // Wrap in eventWrapper to flush framework state updates triggered by focus.
            getConfig().eventWrapper(() => {
                input.focus();
            });

            // Give time for any async handlers to fire
            await waitFor(() => {
                expect(input.getAttribute('aria-expanded')).toBe('false');
            });
        });

        it('should not open dropdown on click when aria-disabled', async () => {
            renderWithState(defaultTemplate, { 'aria-disabled': true });
            const input = getInput();

            await userEvent.click(input);

            await waitFor(() => {
                expect(input.getAttribute('aria-expanded')).toBe('false');
            });
        });

        it('should make the input read-only when aria-disabled', () => {
            renderWithState(defaultTemplate, { 'aria-disabled': true });
            const input = getInput();

            expect(input.readOnly).toBe(true);
        });

        it('should not show clear button when aria-disabled', () => {
            renderWithState(defaultTemplate, { 'aria-disabled': true, value: FRUITS[0] });
            const clearButton = document.body.querySelector<HTMLButtonElement>('[aria-label="Clear"]');
            expect(clearButton).toBeNull();
        });

        it('should apply disabled styling (lumx-text-field--is-disabled class)', () => {
            renderWithState(defaultTemplate, { 'aria-disabled': true });
            const textField = document.body.querySelector('.lumx-text-field');
            expect(textField?.classList.contains('lumx-text-field--is-disabled')).toBe(true);
        });

        it('should disable the toggle button when aria-disabled', () => {
            renderWithState(defaultTemplate, { 'aria-disabled': true });
            const toggleButton = document.body.querySelector<HTMLButtonElement>('[aria-label="Show suggestions"]');
            expect(toggleButton?.disabled).toBe(true);
        });
    });

    // ─── Required state (isRequired) ─────────────────────────────

    describe('Required state (isRequired)', () => {
        it('should set aria-required on the input', () => {
            renderWithState(defaultTemplate, { isRequired: true });
            const input = getByRole(document.body, 'combobox');

            expect(input.getAttribute('aria-required')).toBe('true');
        });

        it('should NOT set the native required attribute on the input', () => {
            // The input text is not the combobox value, so native constraint validation
            // would report an empty input as invalid even when an option is selected.
            renderWithState(defaultTemplate, { isRequired: true });
            const input = getByRole(document.body, 'combobox') as HTMLInputElement;

            expect(input.hasAttribute('required')).toBe(false);
            expect(input.validity.valueMissing).toBe(false);
        });

        it('should mark the label as required', () => {
            renderWithState(defaultTemplate, { isRequired: true });
            const label = getByTagName(document.body, 'label');

            expect(label.classList.contains('lumx-input-label--is-required')).toBe(true);
        });

        it('should set aria-required and no native required in multiple selection', () => {
            renderWithState(multiTemplate, { isRequired: true, value: [FRUITS[0]] });
            const input = getByRole(document.body, 'combobox') as HTMLInputElement;

            expect(input.getAttribute('aria-required')).toBe('true');
            expect(input.hasAttribute('required')).toBe(false);
            expect(input.validity.valueMissing).toBe(false);
        });

        it('should set aria-required and no native required with filter="off"', () => {
            // `filter="off"` makes the input read only, so the native `required`
            // attribute never triggers constraint validation.
            renderWithState(defaultTemplate, { isRequired: true, filter: 'off' });
            const input = getByRole(document.body, 'combobox') as HTMLInputElement;

            expect(input.readOnly).toBe(true);
            expect(input.getAttribute('aria-required')).toBe('true');
            expect(input.hasAttribute('required')).toBe(false);
        });

        it('should not set aria-required by default', () => {
            renderWithState(defaultTemplate);
            const input = getByRole(document.body, 'combobox');

            expect(input.hasAttribute('aria-required')).toBe(false);
        });
    });

    // ─── Multiple selection ──────────────────────────────────────

    describe('Multiple selection', () => {
        it('should add chips when selecting options and keep dropdown open', async () => {
            renderWithState(multiTemplate, { value: [] });
            const input = getInput();

            await userEvent.click(input);
            await waitFor(() => {
                expect(input.getAttribute('aria-expanded')).toBe('true');
            });

            const options = getVisibleOptions();
            await userEvent.click(options[0]); // Apple

            await waitFor(() => {
                expect(input.getAttribute('aria-expanded')).toBe('true');
            });

            // Select second option
            const optionsAfter = getVisibleOptions();
            await userEvent.click(optionsAfter[1]); // Apricot

            await waitFor(() => {
                // Chips render as [role="option"] elements inside a [role="listbox"]
                expect(getChips().length).toBe(2);
            });

            expect(input.value).toBe('');
        });

        it('should deselect an option when clicking it again', async () => {
            renderWithState(multiTemplate, { value: [FRUITS[0], FRUITS[2]] }); // Apple, Banana
            const input = getInput();

            await waitFor(() => {
                expect(getChips().length).toBe(2);
            });

            await userEvent.click(input);
            await waitFor(() => {
                expect(input.getAttribute('aria-expanded')).toBe('true');
            });

            const options = getVisibleOptions();
            await userEvent.click(options[0]); // Deselect Apple

            await waitFor(() => {
                expect(getChips().length).toBe(1);
            });
        });

        it('should remove a chip by clicking it', async () => {
            renderWithState(multiTemplate, { value: [FRUITS[0], FRUITS[2]] }); // Apple, Banana

            await waitFor(() => {
                expect(getChips().length).toBe(2);
            });

            const firstChip = getChips()[0]!;
            await userEvent.click(firstChip);

            await waitFor(() => {
                expect(getChips().length).toBe(1);
            });
        });

        it('should remove a chip by clicking its close icon', async () => {
            renderWithState(multiTemplate, { value: [FRUITS[0], FRUITS[2]] }); // Apple, Banana

            await waitFor(() => {
                expect(getChips().length).toBe(2);
            });

            // The close icon sits in the chip `after` element. A click there must also remove the chip.
            const closeIcon = getChips()[0]!.querySelector<HTMLElement>('.lumx-chip__after')!;
            expect(closeIcon).toBeTruthy();
            await userEvent.click(closeIcon);

            await waitFor(() => {
                expect(getChips().length).toBe(1);
            });
        });

        it('should render pre-selected values as chips', async () => {
            renderWithState(multiTemplate, { value: [FRUITS[0], FRUITS[3], FRUITS[7]] }); // Apple, Blueberry, Orange
            const input = getInput();

            expect(input.value).toBe('');
            expect(getChips().length).toBe(3);
        });

        it('should display option name in each chip', async () => {
            renderWithState(multiTemplate, { value: [FRUITS[0], FRUITS[2]] }); // Apple, Banana

            const chips = getChips();
            expect(chips).toHaveLength(2);

            // Each chip should contain the option name as visible text
            expect(chips[0].textContent).toContain('Apple');
            expect(chips[1].textContent).toContain('Banana');
        });

        it('should keep dropdown open after each selection', async () => {
            renderWithState(multiTemplate, { value: [] });
            const input = getInput();

            await userEvent.click(input);
            await waitFor(() => {
                expect(input.getAttribute('aria-expanded')).toBe('true');
            });

            const options = getVisibleOptions();
            await userEvent.click(options[0]);

            await waitFor(() => {
                expect(input.getAttribute('aria-expanded')).toBe('true');
            });

            const optionsAfter = getVisibleOptions();
            await userEvent.click(optionsAfter[2]);

            await waitFor(() => {
                expect(input.getAttribute('aria-expanded')).toBe('true');
            });
        });

        it('should select via keyboard and keep dropdown open with preserved visual focus', async () => {
            renderWithState(multiTemplate, { value: [] });
            const input = getInput();

            await userEvent.click(input);
            await waitFor(() => {
                expect(input.getAttribute('aria-expanded')).toBe('true');
            });

            await userEvent.keyboard('{ArrowDown}');
            const firstOption = getAllOptions()[0];
            await waitFor(() => {
                expect(input.getAttribute('aria-activedescendant')).toBe(firstOption?.id ?? '');
            });

            await userEvent.keyboard('{Enter}');

            await waitFor(() => {
                expect(input.getAttribute('aria-expanded')).toBe('true');
            });

            await waitFor(() => {
                expect(input.getAttribute('aria-activedescendant')).toBe(firstOption?.id ?? '');
            });

            await waitFor(() => {
                expect(getChips().length).toBe(1);
            });
        });

        it('should focus first selected option when pressing ArrowDown in multi mode', async () => {
            renderWithState(multiTemplate, { value: [FRUITS[2], FRUITS[5]] }); // Banana, Grape
            const input = getInput();

            await userEvent.click(input);
            await waitFor(() => {
                expect(input.getAttribute('aria-expanded')).toBe('true');
            });

            await userEvent.keyboard('{ArrowDown}');
            const allOptions = getAllOptions();
            const bananaOption = allOptions[2];
            await waitFor(() => {
                expect(input.getAttribute('aria-activedescendant')).toBe(bananaOption?.id ?? '');
                expect(bananaOption.getAttribute('aria-selected')).toBe('true');
            });
        });

        it('should mark selected options with aria-selected in multi mode', async () => {
            renderWithState(multiTemplate, { value: [FRUITS[0], FRUITS[2]] }); // Apple, Banana
            const input = getInput();

            await userEvent.click(input);
            await waitFor(() => {
                expect(input.getAttribute('aria-expanded')).toBe('true');
            });

            const options = getAllOptions();
            await waitFor(() => {
                expect(options[0].getAttribute('aria-selected')).toBe('true');
                expect(options[1].getAttribute('aria-selected')).toBe('false');
                expect(options[2].getAttribute('aria-selected')).toBe('true');
                expect(options[3].getAttribute('aria-selected')).toBe('false');
            });
        });

        it('should set aria-multiselectable on the listbox in multi mode', async () => {
            renderWithState(multiTemplate, { value: [] });
            const input = getInput();

            await userEvent.click(input);
            await waitFor(() => {
                expect(input.getAttribute('aria-expanded')).toBe('true');
            });

            await waitFor(() => {
                const listbox = getListbox();
                expect(listbox?.getAttribute('aria-multiselectable')).toBe('true');
            });
        });

        it('should not show a clear button in multi mode', () => {
            renderWithState(multiTemplate, { value: [FRUITS[0]] });
            expect(document.body.querySelector('[aria-label="Clear"]')).toBeNull();
        });

        it('should call onSearch when typing in multi mode', async () => {
            const onSearch = vi.fn();
            renderWithState(searchTemplate, {
                onSearch,
                options: FRUITS,
                selectionType: 'multiple',
                translations: MULTI_TRANSLATIONS,
            });
            const input = getInput();

            await userEvent.click(input);
            await waitFor(() => {
                expect(input.getAttribute('aria-expanded')).toBe('true');
            });

            await userEvent.type(input, 'ber');
            expect(onSearch).toHaveBeenCalled();
        });

        it('should reset filter after selecting in multi mode', async () => {
            renderWithState(multiTemplate, { value: [] });
            const input = getInput();

            await userEvent.click(input);
            await waitFor(() => {
                expect(input.getAttribute('aria-expanded')).toBe('true');
            });

            await waitFor(() => {
                expect(getVisibleOptions()).toHaveLength(FRUITS.length);
            });

            await userEvent.type(input, 'Ap');
            await waitFor(() => {
                expect(getVisibleOptions().length).toBe(3); // Apple, Apricot, Grape
            });

            const filteredOptions = getVisibleOptions();
            await userEvent.click(filteredOptions[0]);

            await waitFor(() => {
                expect(input.getAttribute('aria-expanded')).toBe('true');
                expect(getVisibleOptions()).toHaveLength(FRUITS.length);
            });
        });

        it('should focus the last selected chip when pressing Backspace at the start of an empty input', async () => {
            renderWithState(multiTemplate, { value: [FRUITS[0], FRUITS[2]] }); // Apple, Banana
            const input = getInput();

            await waitFor(() => {
                expect(getChips().length).toBe(2);
            });

            // Focus the empty input (cursor naturally at position 0).
            await userEvent.click(input);
            expect(document.activeElement).toBe(input);

            await userEvent.keyboard('{Backspace}');

            // The last selected chip should receive focus, not the input.
            const chips = getChips();
            const lastChip = chips[chips.length - 1];
            expect(document.activeElement).toBe(lastChip);
        });
    });

    // ─── Empty and option count messages ────────────────────────

    describe('Empty and option count messages', () => {
        const EMPTY_TRANSLATIONS = {
            ...TRANSLATIONS,
            emptyMessage: 'No results found',
        };

        const NB_OPTION_TRANSLATIONS = {
            ...TRANSLATIONS,
            emptyMessage: 'No results found',
            nbOptionMessage: (n: number) => `${n} result(s) available`,
        };

        it('should show empty message when all options are filtered out', async () => {
            renderWithState(defaultTemplate, {
                translations: EMPTY_TRANSLATIONS,
            });
            const input = getInput();

            await userEvent.click(input);
            await waitFor(() => {
                expect(input.getAttribute('aria-expanded')).toBe('true');
            });

            await userEvent.type(input, 'zzz');

            await waitFor(() => {
                expect(getVisibleOptions().length).toBe(0);
            });

            await waitFor(() => {
                expect(getByRole(document.body, 'status')).toHaveTextContent('No results found');
            });
        });

        it('should show option count message when list has options', async () => {
            renderWithState(defaultTemplate, {
                translations: NB_OPTION_TRANSLATIONS,
            });
            const input = getInput();

            await userEvent.click(input);
            await waitFor(() => {
                expect(input.getAttribute('aria-expanded')).toBe('true');
            });

            await waitFor(() => {
                expect(getByRole(document.body, 'status')).toHaveTextContent('10 result(s) available');
            });
        });

        it('should update option count when filtering', async () => {
            renderWithState(defaultTemplate, {
                translations: NB_OPTION_TRANSLATIONS,
            });
            const input = getInput();

            await userEvent.click(input);
            await waitFor(() => {
                expect(input.getAttribute('aria-expanded')).toBe('true');
            });

            await userEvent.type(input, 'bl');

            await waitFor(() => {
                expect(getVisibleOptions().length).toBe(1);
            });

            await waitFor(() => {
                expect(getByRole(document.body, 'status')).toHaveTextContent('1 result(s) available');
            });
        });

        it('should show empty message instead of option count when all filtered out', async () => {
            renderWithState(defaultTemplate, {
                translations: NB_OPTION_TRANSLATIONS,
            });
            const input = getInput();

            await userEvent.click(input);
            await waitFor(() => {
                expect(input.getAttribute('aria-expanded')).toBe('true');
            });

            await userEvent.type(input, 'zzz');

            await waitFor(() => {
                expect(getVisibleOptions().length).toBe(0);
            });

            await waitFor(() => {
                expect(getByRole(document.body, 'status')).toHaveTextContent('No results found');
                expect(getByRole(document.body, 'status')).not.toHaveTextContent('result(s) available');
            });
        });
    });

    // ─── Loading and error states ────────────────────────────────

    describe('Loading state', () => {
        it('should render skeleton placeholders when status is loading', async () => {
            renderWithState(defaultTemplate, {
                listStatus: 'loading',
                options: [],
                translations: LOADING_TRANSLATIONS,
            });
            const input = getInput();

            await userEvent.click(input);
            await waitFor(() => {
                expect(input.getAttribute('aria-expanded')).toBe('true');
            });

            await waitFor(() => {
                expect(getSkeletons()).toHaveLength(3);
            });
        });

        it('should hide options when status is loading', async () => {
            renderWithState(defaultTemplate, {
                listStatus: 'loading',
                options: FRUITS,
                translations: LOADING_TRANSLATIONS,
            });
            const input = getInput();

            await userEvent.click(input);
            await waitFor(() => {
                expect(input.getAttribute('aria-expanded')).toBe('true');
            });

            await waitFor(() => {
                // Options are replaced by skeletons
                expect(getAllOptions()).toHaveLength(0);
                expect(getSkeletons()).toHaveLength(3);
            });
        });

        it('should render skeletons after options when status is loadingMore', async () => {
            renderWithState(defaultTemplate, {
                listStatus: 'loadingMore',
                options: FRUITS.slice(0, 3),
                translations: LOADING_TRANSLATIONS,
            });
            const input = getInput();

            await userEvent.click(input);
            await waitFor(() => {
                expect(input.getAttribute('aria-expanded')).toBe('true');
            });

            await waitFor(() => {
                // Options remain visible
                expect(getVisibleOptions()).toHaveLength(3);
                // One skeleton appended
                expect(getSkeletons()).toHaveLength(1);
            });
        });

        it('should keep options visible when status is loadingMore', async () => {
            renderWithState(defaultTemplate, {
                listStatus: 'loadingMore',
                options: FRUITS.slice(0, 5),
                translations: LOADING_TRANSLATIONS,
            });
            const input = getInput();

            await userEvent.click(input);
            await waitFor(() => {
                expect(input.getAttribute('aria-expanded')).toBe('true');
            });

            await waitFor(() => {
                const options = getVisibleOptions();
                expect(options).toHaveLength(5);
                expect(options[0].textContent).toBe('Apple');
                expect(options[4].textContent).toBe('Cherry');
            });
        });

        it('should not render skeletons when status is idle', () => {
            renderWithState(defaultTemplate, {
                listStatus: 'idle',
                translations: LOADING_TRANSLATIONS,
            });

            expect(getSkeletons()).toHaveLength(0);
        });

        it('should guard onLoadMore when status is loading', async () => {
            const onLoadMore = vi.fn();
            renderWithState(defaultTemplate, {
                listStatus: 'loading',
                options: [],
                onLoadMore,
                translations: LOADING_TRANSLATIONS,
            });
            const input = getInput();

            await userEvent.click(input);
            await waitFor(() => {
                expect(input.getAttribute('aria-expanded')).toBe('true');
            });

            // Wait a tick to let InfiniteScroll potentially fire
            await waitFor(() => {
                expect(onLoadMore).not.toHaveBeenCalled();
            });
        });

        it('should guard onLoadMore when status is loadingMore', async () => {
            const onLoadMore = vi.fn();
            renderWithState(defaultTemplate, {
                listStatus: 'loadingMore',
                options: FRUITS.slice(0, 3),
                onLoadMore,
                translations: LOADING_TRANSLATIONS,
            });
            const input = getInput();

            await userEvent.click(input);
            await waitFor(() => {
                expect(input.getAttribute('aria-expanded')).toBe('true');
            });

            // Wait a tick to let InfiniteScroll potentially fire
            await waitFor(() => {
                expect(onLoadMore).not.toHaveBeenCalled();
            });
        });

        it('should guard onLoadMore when status is error', async () => {
            const onLoadMore = vi.fn();
            renderWithState(defaultTemplate, {
                listStatus: 'error',
                options: [],
                onLoadMore,
                translations: ERROR_TRANSLATIONS,
            });
            const input = getInput();

            await userEvent.click(input);
            await waitFor(() => {
                // aria-expanded is false: error state has no selectable options
                expect(input.getAttribute('aria-expanded')).toBe('false');
            });

            // Wait a tick to let InfiniteScroll potentially fire
            await waitFor(() => {
                expect(onLoadMore).not.toHaveBeenCalled();
            });
        });
    });

    describe('Error state', () => {
        it('should render error message when status is error', async () => {
            renderWithState(defaultTemplate, {
                listStatus: 'error',
                options: [],
                translations: ERROR_TRANSLATIONS,
            });
            const input = getInput();

            await userEvent.click(input);
            await waitFor(() => {
                // aria-expanded is false: error state has no selectable options
                expect(input.getAttribute('aria-expanded')).toBe('false');
            });

            await waitFor(() => {
                expect(getByRole(document.body, 'status')).toHaveTextContent('Failed to load');
                expect(getByRole(document.body, 'status')).toHaveTextContent('Please try again later');
            });
        });

        it('should not render skeletons when status is error', async () => {
            renderWithState(defaultTemplate, {
                listStatus: 'error',
                options: [],
                translations: ERROR_TRANSLATIONS,
            });
            const input = getInput();

            await userEvent.click(input);
            await waitFor(() => {
                // aria-expanded is false: error state has no selectable options
                expect(input.getAttribute('aria-expanded')).toBe('false');
            });

            expect(getSkeletons()).toHaveLength(0);
        });
    });
}
