import type { HasAriaDisabled } from '../../types/HasAriaDisabled';
import type { HasDisabled } from '../../types/HasDisabled';
import type { HasTheme } from '../../types/HasTheme';
import type { JSXElement, Selector } from '../../types';
import type { InputLabelProps } from '../../components/InputLabel';

/**
 * Status of the options list (dropdown of `SelectButton`/`SelectTextField`, or `SelectList`).
 *
 * - `'idle'` — Default state, no loading indicators.
 * - `'loading'` — Full loading: shows skeleton placeholders, hides real options.
 * - `'loadingMore'` — Paginated loading: appends a skeleton after existing options.
 * - `'error'` — Error state: shows an error message in the dropdown.
 */
export type SelectListStatus = 'idle' | 'loading' | 'loadingMore' | 'error';

/**
 * Context passed to the `renderOption` callback alongside the option object.
 * Contains core-computed values that the consumer should forward to `<Combobox.Option>`.
 */
export interface RenderOptionContext {
    /** Index of the option in the current (possibly section-filtered) list. */
    index: number;
    /** Resolved option id (from `getOptionId`). Should be passed as `value` to `<Combobox.Option>`. */
    value: any;
    /** Resolved option name (from `getOptionName`, falling back to `getOptionId`). */
    name: string;
    /** Whether this option is currently selected. Should be forwarded as `isSelected`. */
    isSelected: boolean;
    /** Resolved description string (from `getOptionDescription`), if any. Should be forwarded as `description`. */
    description?: string | null;
    /**
     * Selection state icon to render after the option label (a check icon when selected, or a checkbox
     * with the multiple selection).
     * Should be forwarded as `after` (appended after any custom `after` content).
     */
    after: JSXElement;
}

export interface BaseSelectProps<O> {
    /** List of option objects. */
    options?: Array<O>;
    /** Option object id selector. */
    getOptionId: Selector<O>;
    /** Option object name selector (falls back to id if not defined). */
    getOptionName?: Selector<O, string | undefined | null>;
    /** Option object description selector. */
    getOptionDescription?: Selector<O, string | undefined | null>;
    /**
     * Custom option render function (core/Vue contract).
     * Receives the option object and a `RenderOptionContext` with core-computed props (`value`,
     * `isSelected`, `description`, `index`). The callee must render a `<Combobox.Option>` and
     * forward those context values, including a unique `key`.
     *
     * @example (Vue / core level)
     * renderOption={(fruit, { value, isSelected, description }) => (
     *     <Combobox.Option key={value} value={value} isSelected={isSelected} description={description}>
     *         <strong>{fruit.name}</strong>
     *     </Combobox.Option>
     * )}
     */
    renderOption?: (option: O, context: RenderOptionContext) => JSXElement;
    /**
     * Selector returning a section id string for each option. Options with the same
     * section id are grouped together. The id is also used as the default displayed
     * label unless `renderSectionTitle` is provided.
     */
    getSectionId?: Selector<O, string | undefined>;
    /**
     * Custom section title render function. Receives the section id and the options
     * in that section. Returns custom JSX to display as the section header.
     * When not provided, the section id is used as a plain text label.
     */
    renderSectionTitle?: (sectionId: string | undefined, options: O[]) => JSXElement;
}

export interface BaseSelectComponents {
    /** Combobox compound component. */
    Combobox: {
        Provider: any;
        Button: any;
        Input: any;
        Popover: any;
        List: any;
        Section: any;
        Option: any;
        State: any;
        OptionSkeleton: any;
        SelectionIcon: any;
    };
    /** Framework-specific InfiniteScroll component (handles IntersectionObserver lifecycle). */
    InfiniteScroll?: any;
}

/**
 * Components needed to render select options (the option and section components are shared
 * by the combobox and the standalone listbox).
 */
export interface RenderSelectOptionsComponents {
    Combobox: Pick<BaseSelectComponents['Combobox'], 'Section' | 'Option' | 'SelectionIcon'>;
}

/**
 * Props for rendering select options.
 */
export interface RenderSelectOptionsProps<O> extends BaseSelectProps<O> {
    /** Selected option (single) or options (multiple). */
    selected?: O | O[];
}

/**
 * Shared translation labels for SelectTextField wrappers (React and Vue).
 */
export interface SelectTextFieldTranslations {
    /** Accessible label for the clear button. */
    clearLabel?: string;
    /** Accessible label for the show-suggestions toggle button. When omitted, the toggle button is not rendered. */
    showSuggestionsLabel?: string;
    /** Accessible label for the chip group. */
    chipGroupLabel?: string;
    /** Accessible label for the remove action on chips (used in visually hidden text). */
    chipRemoveLabel?: string;
    /** Screen reader loading announcement (e.g. "Loading…"). */
    loadingMessage?: string;
    /**
     * Message to display when the list has no visible options.
     * Can be a plain string or a function receiving the current input value (for dynamic messages).
     * When omitted, the empty state is not shown.
     */
    emptyMessage?: string | ((inputValue: string) => string);
    /**
     * Message callback to display the number of available options.
     * Called with the current visible option count and should return a human-readable string
     * (e.g. `(n) => \`${n} result(s) available\``).
     * Displayed when the combobox is open, not empty, not loading, and not in error.
     * When omitted, no option count message is shown.
     */
    nbOptionMessage?: (optionsLength: number) => string;
    /** Error title displayed in the dropdown (e.g. "Failed to load"). */
    errorMessage?: string;
    /** Secondary error message (e.g. "Please try again"). */
    errorTryReloadMessage?: string;
}

/**
 * Shared translation labels for SelectButton wrappers (React and Vue).
 */
export interface SelectButtonTranslations {
    /** Screen reader loading announcement (e.g. "Loading…"). */
    loadingMessage?: string;
    /**
     * Message to display when the list has no visible options.
     * Can be a plain string or a function receiving the current input value (for dynamic messages).
     * When omitted, the empty state is not shown.
     */
    emptyMessage?: string | ((inputValue: string) => string);
    /**
     * Message callback to display the number of available options.
     * Called with the current visible option count and should return a human-readable string.
     * Displayed when the dropdown is open, not empty, not loading, and not in error.
     * When omitted, no option count message is shown.
     */
    nbOptionMessage?: (optionsLength: number) => string;
    /** Error title displayed in the dropdown (e.g. "Failed to load"). */
    errorMessage?: string;
    /** Secondary error message (e.g. "Please try again"). */
    errorTryReloadMessage?: string;
}

/**
 * Wrapper-level props shared between React and Vue SelectButton implementations.
 * These are framework-specific concerns (not part of the core template) that both
 * wrappers need — extracted here to avoid duplication.
 */
export interface BaseSelectButtonWrapperProps<O>
    extends Pick<
        BaseSelectProps<O>,
        'options' | 'getOptionId' | 'getOptionName' | 'getOptionDescription' | 'getSectionId'
    > {
    /**
     * Selection type. Discriminator that wrappers expand into a typed union:
     * `'single'` (default) → `value?: O`, `'multiple'` → `value: O[]`.
     */
    selectionType?: 'single' | 'multiple';
    /** Button label (used for ARIA and when no selection). */
    label: string;
    /**
     * Status of the dropdown list.
     * @default 'idle'
     */
    listStatus?: SelectListStatus;
    /** Optional translations for screen-reader announcements (loading/empty/error/option count). */
    translations?: SelectButtonTranslations;
}

/**
 * Shared translation labels for SelectList wrappers (React and Vue).
 * Same messages as the SelectButton (the list is always visible, so there is no input value).
 */
export type SelectListTranslations = SelectButtonTranslations;

/**
 * Wrapper-level props shared between React and Vue SelectList implementations.
 */
export interface BaseSelectListWrapperProps<O>
    extends Pick<
        BaseSelectProps<O>,
        'options' | 'getOptionId' | 'getOptionName' | 'getOptionDescription' | 'getSectionId'
    > {
    /**
     * Selection type. Discriminator that wrappers expand into a typed union:
     * `'single'` (default) → `value?: O`, `'multiple'` → `value: O[]`.
     */
    selectionType?: 'single' | 'multiple';
    /**
     * Status of the list.
     * @default 'idle'
     */
    listStatus?: SelectListStatus;
    /** Optional translations for screen-reader announcements (loading/empty/error/option count). */
    translations?: SelectListTranslations;
}

/**
 * Wrapper-level props shared between React and Vue SelectTextField implementations.
 * These are framework-specific concerns (not part of the core template) that both
 * wrappers need — extracted here to avoid duplication.
 */
export interface BaseSelectTextFieldWrapperProps<O>
    extends Pick<
            BaseSelectProps<O>,
            'options' | 'getOptionId' | 'getOptionName' | 'getOptionDescription' | 'getSectionId'
        >,
        HasAriaDisabled,
        HasDisabled,
        HasTheme {
    /** Selection type: 'single' or 'multiple'. */
    selectionType: 'single' | 'multiple';
    /**
     * Status of the dropdown list.
     * @default 'idle'
     */
    listStatus?: SelectListStatus;
    /**
     * Controls how the combobox filters options as the user types.
     *
     * - `'auto'` — Options that do not match the input value are hidden client-side.
     * - `'manual'` — All options remain visible; filtering is the consumer's
     *   responsibility (e.g. by updating the `options` prop in response to `onSearch`).
     * - `'off'` — Like `'manual'`, but the input is also set to `readOnly` and
     *   `openOnFocus` defaults to `true` (useful for static dropdowns / pure pickers).
     *
     * This prop is independent of `onSearch`: you can use both together (e.g. client-side
     * filtering + tracking search text for a "create" action), or use `filter: 'manual'`
     * without `onSearch` for static dropdowns.
     */
    filter: 'auto' | 'manual' | 'off';
    /**
     * Controlled search input value.
     * When provided, this value seeds the visible search text in the input. In multiple selection,
     * `''` resets it.
     * In single selection, `''` (empty string) keeps the input empty while the option stays selected:
     * the input shows only the text the user types. When you copy `onSearch` into this prop, pass
     * `search || undefined` so that the input shows the name of the selected option when idle.
     */
    searchInputValue?: string;
    /**
     * Whether the selection can be cleared (single selection): with a clear button, when the user
     * erases the input text, and with Escape. When `false`, the selection stays.
     * @default true
     */
    hasClearButton?: boolean;
    /**
     * When true, the dropdown opens automatically when the input receives focus.
     * When false (default), the dropdown only opens on click, typing, or keyboard navigation.
     *
     * @default false
     */
    openOnFocus?: boolean;
    /**
     * Field label (required). Also used as aria-label for the listbox.
     * When empty, the listbox uses the input `aria-labelledby`.
     */
    label: string;
    /** Input placeholder text. */
    placeholder?: string;
    /** Leading icon (SVG path). */
    icon?: string;
    /**
     * Required field indicator. Marks the label and sets `aria-required` on the input.
     * The native `required` attribute is not used: the input text is not the field value.
     */
    isRequired?: boolean;
    /** Error state flag. */
    hasError?: boolean;
    /** Error message text. */
    error?: string;
    /** Helper text below the field. */
    helper?: string;
    /** Native input id attribute. */
    id?: string;
    /** Native input name attribute. */
    name?: string;
    /** Whether displayed with valid style. */
    isValid?: boolean;
    /** Maximum string length (shows character counter). */
    maxLength?: number;
    /** Accessible label for the input element (overrides the visual label for screen readers). */
    'aria-label'?: string;
    /**
     * @deprecated Use `aria-label` instead.
     */
    ariaLabel?: string;
    /** Id of the element(s) labelling the input (and the listbox when `label` is empty). */
    'aria-labelledby'?: string;
    /** Additional props forwarded to the field label (e.g. `className: 'visually-hidden'`, `typography`). */
    labelProps?: Partial<Omit<InputLabelProps, 'children' | 'htmlFor' | 'id'>>;
    /** Additional props forwarded to the Combobox.Input (and ultimately to TextField). */
    inputProps?: Record<string, any>;
    /**
     * Props forwarded to the Combobox.Popover.
     * Set to `false` to render the list inline below the text field, with no popover (the list is always visible).
     * The parent must give the list a bounded height (flex column) so that the list scrolls.
     * Use it only as the main content of a dedicated container (ex: a picker dialog), not in a form.
     */
    popoverProps?: Record<string, any> | false;
    /** Labels for the clear button, toggle button, and chip group. */
    translations: SelectTextFieldTranslations;
}
