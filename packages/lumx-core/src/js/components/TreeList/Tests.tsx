/* eslint-disable no-await-in-loop */
import userEvent from '@testing-library/user-event';
import { screen, waitFor, within } from '@testing-library/dom';
import { mdiCheck, mdiCheckboxBlankOutline, mdiCheckboxMarked, mdiChevronDown, mdiChevronRight } from '@lumx/icons';
import { getByClassName, getByTagName, queryAllByClassName } from '../../../testing/queries';
import { CLASSNAME as SELECTION_ICON_CLASSNAME } from '../Composite/CompositeSelectionIcon';
import { CLASSNAME as LIST_ITEM_CLASSNAME } from '../List/ListItem';
import { CLASSNAME as SKELETON_CLASSNAME } from '../Listbox/ListboxOptionSkeleton';
import { CLASSNAME as TREE_LIST_ITEM_CLASSNAME } from './TreeListItem';
import { CLASSNAME as TREE_LIST_SECTION_CLASSNAME } from './TreeListSection';

// ─── Types ───────────────────────────────────────────────────────

/** Combobox components used by the tree tests (the shared list sub-components work in a tree too). */
export interface TreeListComboboxNamespace {
    Provider: any;
    Input: any;
    Button: any;
    Popover: any;
    OptionSkeleton: any;
    State: any;
    List: any;
    Option: any;
    OptionMoreInfo: any;
    SelectionIcon: any;
}

/** Components used by the tree tests and stories. */
export interface TreeListComponents {
    /** The tree (standalone, or in a combobox). */
    TreeList: any;
    TreeListItem: any;
    TreeListSection: any;
    Combobox: TreeListComboboxNamespace;
}

type RenderResult = { unmount: () => void; container: HTMLElement };

/**
 * Options to set up the tree list test suite.
 * Injected by the framework-specific test file (React or Vue).
 */
export interface TreeListTestSetup {
    components: TreeListComponents;
    /**
     * Render a template with controlled state management (one `value` state, set by the
     * `onChangeProp` callback). Mirrors the withValueOnChange Storybook decorator.
     */
    renderWithState: (
        template: (props: any) => any,
        initialArgs?: Record<string, any>,
        options?: { onChangeProp?: string; valueExtract?: (v: any) => any },
    ) => RenderResult;
}

// ─── Templates ───────────────────────────────────────────────────

/**
 * Create framework-agnostic JSX templates for the tree tests (the reference tree of the spec).
 * Exported so the test stories can reuse the same tree.
 */
export function createTreeTemplates({ TreeList, TreeListItem, TreeListSection, Combobox }: TreeListComponents) {
    /**
     * The reference tree:
     * Fruits (value) > Citrus (no value) > Lemon, Orange; Fruits > Apple (description).
     * Vegetables (value) > Leek, Carrot. Drinks (no value) > Lemonade, Water.
     * Snacks (value, lazy: Chips, Nuts).
     */
    const renderTree = ({
        snacks,
        defaultOpen,
        onOpenChange,
        onClick,
    }: {
        snacks?: 'loading' | 'loaded';
        defaultOpen?: string[];
        onOpenChange?: (label: string, isOpen: boolean) => void;
        onClick?: (label: string) => void;
    }) => {
        const item = (label: string, value: string | undefined, children?: any, extra: Record<string, any> = {}) => (
            <TreeListItem
                key={label}
                label={label}
                value={value}
                defaultOpen={defaultOpen?.includes(label)}
                onOpenChange={(isOpen: boolean) => onOpenChange?.(label, isOpen)}
                onClick={() => onClick?.(label)}
                {...extra}
            >
                {children}
            </TreeListItem>
        );
        let snacksChildren;
        if (snacks === 'loading') snacksChildren = <Combobox.OptionSkeleton count={2} />;
        else if (snacks === 'loaded') snacksChildren = [item('Chips', 'chips'), item('Nuts', 'nuts')];
        return [
            item('Fruits', 'fruits', [
                item('Citrus', undefined, [item('Lemon', 'lemon'), item('Orange', 'orange')]),
                item('Apple', 'apple', undefined, { description: 'Red or green' }),
            ]),
            item('Vegetables', 'vegetables', [item('Leek', 'leek'), item('Carrot', 'carrot')]),
            item('Drinks', undefined, [item('Lemonade', 'lemonade'), item('Water', 'water')]),
            item('Snacks', 'snacks', snacksChildren, { hasSubItems: true }),
        ];
    };

    /**
     * Tree with an input trigger.
     * `value`: `{ text, selected }` (the input text and the selected value, or values with
     * `selectionType="multiple"`), set with `onUpdate`.
     * `withoutState`: render no `Combobox.State`.
     * `snacks`: the sub-items of "Snacks" (see `renderTree`).
     */
    const inputTemplate = ({
        value,
        onUpdate,
        onSelect,
        treeOnSelect,
        filter,
        selectionType,
        onOpenChange,
        onClick,
        nbOptionMessage,
        withoutState,
        snacks,
        defaultOpen,
    }: any) => (
        <Combobox.Provider>
            <Combobox.Input
                value={value.text}
                onChange={(text: string) => onUpdate({ ...value, text })}
                filter={filter}
                selectionMode="keep"
                onSelect={onSelect}
                placeholder="Pick a food…"
                toggleButtonProps={{ label: 'Food' }}
            />
            <Combobox.Popover>
                <TreeList
                    aria-label="Food"
                    selectionType={selectionType}
                    value={value.selected}
                    onChange={(selected: string | string[]) => onUpdate({ ...value, selected })}
                    onSelect={treeOnSelect}
                >
                    {renderTree({ snacks, defaultOpen, onOpenChange, onClick })}
                </TreeList>
                {!withoutState && <Combobox.State emptyMessage="No result" nbOptionMessage={nbOptionMessage} />}
            </Combobox.Popover>
        </Combobox.Provider>
    );

    /** Single selection tree with a button trigger. */
    const buttonTemplate = ({ value, onSelect, onOpenChange }: any) => (
        <Combobox.Provider>
            <Combobox.Button label="Food" value={value} onSelect={onSelect} data-testid="combobox-button" />
            <Combobox.Popover>
                <TreeList aria-label="Food" value={value}>
                    {renderTree({ onOpenChange })}
                </TreeList>
            </Combobox.Popover>
        </Combobox.Provider>
    );

    /**
     * Lazy parent item ("Snacks"): opening it starts the load (`value`: the load state).
     * The sub-items arrive when the `load` promise resolves.
     */
    const lazyTemplate = ({ value, onChange, onOpenChange, load }: any) => (
        <Combobox.Provider>
            <Combobox.Input
                value=""
                onChange={() => {}}
                placeholder="Pick a food…"
                toggleButtonProps={{ label: 'Food' }}
            />
            <Combobox.Popover>
                <TreeList aria-label="Food">
                    {renderTree({
                        snacks: value || undefined,
                        onOpenChange: (label, isOpen) => {
                            onOpenChange?.(label, isOpen);
                            if (label !== 'Snacks' || !isOpen || value) return;
                            onChange('loading');
                            load.then(() => onChange('loaded'));
                        },
                    })}
                </TreeList>
                <Combobox.State loadingMessage="Loading snacks…" />
            </Combobox.Popover>
        </Combobox.Provider>
    );

    /**
     * Standalone tree (no combobox), between two buttons: the tree is its own focus owner.
     * `value`: the selected value (or values with `selectionType="multiple"`), set with `onUpdate`.
     */
    const standaloneTemplate = ({
        value,
        onUpdate,
        onSelect,
        onOpenChange,
        onClick,
        selectionType,
        defaultOpen,
    }: any) => (
        <>
            <button type="button">Before</button>
            <TreeList
                aria-label="Food"
                selectionType={selectionType}
                value={value}
                onChange={onUpdate}
                onSelect={onSelect}
            >
                {renderTree({ defaultOpen, onOpenChange, onClick })}
            </TreeList>
            <button type="button">After</button>
        </>
    );

    /**
     * Tree with sections, with an input trigger (`value`: the input text, set with `onChange`):
     * "Fruits" section (label) > Apple, Orange (in Citrus); a section without label > Water, Lemonade.
     */
    const sectionTemplate = ({ value, onChange }: any) => (
        <Combobox.Provider>
            <Combobox.Input
                value={value}
                onChange={onChange}
                filter="auto"
                placeholder="Pick a food…"
                toggleButtonProps={{ label: 'Food' }}
            />
            <Combobox.Popover>
                <TreeList aria-label="Food">
                    <TreeListSection label="Fruits">
                        <TreeListItem label="Apple" value="apple" />
                        <TreeListItem label="Citrus">
                            <TreeListItem label="Orange" value="orange" />
                        </TreeListItem>
                    </TreeListSection>
                    <TreeListSection>
                        <TreeListItem label="Water" value="water" />
                        <TreeListItem label="Lemonade" value="lemonade" />
                    </TreeListSection>
                </TreeList>
            </Combobox.Popover>
        </Combobox.Provider>
    );

    return {
        inputTemplate,
        buttonTemplate,
        lazyTemplate,
        standaloneTemplate,
        sectionTemplate,
    };
}

// ─── DOM Helpers ─────────────────────────────────────────────────

/** The visible tree items (role queries skip the hidden ones). */
const getTreeItemLabels = () => screen.queryAllByRole('treeitem').map((item) => item.textContent?.trim());

/** Get a visible tree item by its label. */
const getTreeItem = (label: string) => screen.getByRole('treeitem', { name: label });

/** The row of a visible tree item. */
const getRow = (label: string) => getTreeItem(label).closest(`.${TREE_LIST_ITEM_CLASSNAME}__row`) as HTMLElement;

/** The expand toggle of a parent item (a button hidden from assistive technologies). */
const getToggle = (label: string) => within(getRow(label)).getByRole('button', { hidden: true });

const ROOT_ITEMS = ['Fruits', 'Vegetables', 'Drinks', 'Snacks'];

/** State of the input templates: `{ text, selected }` (the selected value, or values in the multiple template). */
const INPUT_STATE = { onChangeProp: 'onUpdate' };
const inputValue = (selected = '') => ({ text: '', selected });
const multipleValue = (selected: string[] = []) => ({ text: '', selected });

/** State of the button template: the selected value. */
const VALUE_STATE = { onChangeProp: 'onSelect', valueExtract: (option: { value: string }) => option.value };

// ─── Test suite ──────────────────────────────────────────────────

export default function treeListTests({ components, renderWithState }: TreeListTestSetup) {
    const templates = createTreeTemplates(components);

    describe('ARIA attributes', () => {
        it('renders a tree with tree items, and a closed group per parent item', async () => {
            renderWithState(templates.inputTemplate, { value: inputValue() }, INPUT_STATE);
            const input = screen.getByRole('combobox');
            await userEvent.click(input);
            await screen.findByRole('tree');
            const tree = screen.getByRole('tree', { name: 'Food' });
            expect(input).toHaveAttribute('aria-controls', tree.id);
            // Closed groups: only the root items are visible.
            expect(getTreeItemLabels()).toEqual(ROOT_ITEMS);

            const fruits = getTreeItem('Fruits');
            expect(fruits).toHaveAttribute('aria-expanded', 'false');
            const group = document.getElementById(fruits.getAttribute('aria-owns') as string) as HTMLElement;
            expect(group).toHaveAttribute('role', 'group');
            expect(group).toHaveAttribute('hidden');
            // The sub-items stay in the DOM.
            expect(within(group).getAllByRole('treeitem', { hidden: true })).toHaveLength(4);
        });

        it('sets aria-selected and data-value on the selectable tree items only', async () => {
            renderWithState(templates.inputTemplate, { value: inputValue('fruits') }, INPUT_STATE);
            await userEvent.click(screen.getByRole('combobox'));
            await screen.findByRole('tree');
            expect(getTreeItem('Fruits')).toHaveAttribute('aria-selected', 'true');
            expect(getTreeItem('Fruits')).toHaveAttribute('data-value', 'fruits');
            expect(getTreeItem('Vegetables')).toHaveAttribute('aria-selected', 'false');
            // The selection icon on the selectable tree items only (empty when not selected).
            const fruitsIcon = getByClassName(getRow('Fruits'), SELECTION_ICON_CLASSNAME);
            expect(getByTagName(fruitsIcon, 'path')).toHaveAttribute('d', mdiCheck);
            const vegetablesIcon = getByClassName(getRow('Vegetables'), SELECTION_ICON_CLASSNAME);
            expect(getByTagName(vegetablesIcon, 'path')).toHaveAttribute('d', '');
            expect(queryAllByClassName(getRow('Drinks'), SELECTION_ICON_CLASSNAME)).toHaveLength(0);
            expect(getTreeItem('Drinks')).not.toHaveAttribute('aria-selected');
            expect(getTreeItem('Drinks')).not.toHaveAttribute('data-value');
            expect(getTreeItem('Drinks')).not.toHaveAttribute('aria-disabled');
        });

        it('has no aria-expanded and no aria-owns on a leaf item', async () => {
            // "Lemon" is visible: its ancestors open for the selection.
            renderWithState(templates.inputTemplate, { value: inputValue('lemon') }, INPUT_STATE);
            await userEvent.click(screen.getByRole('combobox'));
            await screen.findByRole('tree');
            const leaf = getTreeItem('Lemon');
            expect(leaf).not.toHaveAttribute('aria-expanded');
            expect(leaf).not.toHaveAttribute('aria-owns');
            // A lazy parent item is a parent item before its load.
            expect(getTreeItem('Snacks')).toHaveAttribute('aria-expanded', 'false');
        });

        it('hides the expand toggle from assistive technologies', async () => {
            renderWithState(templates.inputTemplate, { value: inputValue() }, INPUT_STATE);
            await userEvent.click(screen.getByRole('combobox'));
            await screen.findByRole('tree');
            const toggle = getToggle('Fruits');
            expect(toggle).toHaveAttribute('aria-hidden', 'true');
            expect(toggle).toHaveAttribute('tabindex', '-1');
        });

        it('links the description with aria-describedby', async () => {
            renderWithState(templates.inputTemplate, { value: inputValue('apple') }, INPUT_STATE);
            await userEvent.click(screen.getByRole('combobox'));
            await screen.findByRole('tree');
            const apple = getTreeItem('Apple');
            const [descriptionId] = (apple.getAttribute('aria-describedby') as string).split(' ');
            expect(document.getElementById(descriptionId)).toHaveTextContent('Red or green');
        });

        it('opens the ancestors of a selected sub-item at any depth', async () => {
            renderWithState(templates.inputTemplate, { value: inputValue('lemon') }, INPUT_STATE);
            await userEvent.click(screen.getByRole('combobox'));
            await screen.findByRole('tree');
            expect(getTreeItem('Fruits')).toHaveAttribute('aria-expanded', 'true');
            expect(getTreeItem('Citrus')).toHaveAttribute('aria-expanded', 'true');
            expect(getTreeItem('Lemon')).toHaveAttribute('aria-selected', 'true');
            expect(getTreeItem('Drinks')).toHaveAttribute('aria-expanded', 'false');
        });
    });

    describe('Keyboard (input trigger)', () => {
        it('opens and closes the parent items with Right and Left', async () => {
            // The navigation rules are in setupTreeList.test.ts: here, the keys from the input reach the tree item.
            const onOpenChange = vi.fn();
            renderWithState(templates.inputTemplate, { value: inputValue(), onOpenChange }, INPUT_STATE);
            await userEvent.click(screen.getByRole('combobox'));
            await screen.findByRole('tree');
            await userEvent.keyboard('{ArrowDown}{ArrowRight}');
            expect(getTreeItem('Fruits')).toHaveAttribute('aria-expanded', 'true');
            expect(onOpenChange).toHaveBeenLastCalledWith('Fruits', true);
            await userEvent.keyboard('{ArrowLeft}');
            expect(getTreeItem('Fruits')).toHaveAttribute('aria-expanded', 'false');
            expect(onOpenChange).toHaveBeenLastCalledWith('Fruits', false);
        });

        it('selects a selectable tree item with Enter and closes the popup', async () => {
            const treeOnSelect = vi.fn();
            const onClick = vi.fn();
            const onSelect = vi.fn();
            renderWithState(
                templates.inputTemplate,
                { value: inputValue(), onClick, onSelect, treeOnSelect },
                INPUT_STATE,
            );
            const input = screen.getByRole('combobox');
            await userEvent.click(input);
            await screen.findByRole('tree');
            await userEvent.keyboard('{ArrowDown}{Enter}');
            expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ value: 'fruits' }));
            expect(onClick).toHaveBeenCalledWith('Fruits');
            // In a combobox, the trigger onSelect handles the selection, not the tree onSelect.
            expect(treeOnSelect).not.toHaveBeenCalled();
            await waitFor(() => expect(input).toHaveAttribute('aria-expanded', 'false'));
        });

        it('opens and closes a non-selectable parent item with Enter (no selection)', async () => {
            const onOpenChange = vi.fn();
            const onClick = vi.fn();
            const onSelect = vi.fn();
            renderWithState(
                templates.inputTemplate,
                { value: inputValue(), onOpenChange, onClick, onSelect },
                INPUT_STATE,
            );
            const input = screen.getByRole('combobox');
            await userEvent.click(input);
            await screen.findByRole('tree');
            await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}');
            expect(input).toHaveAttribute('aria-activedescendant', getTreeItem('Drinks').id);
            await userEvent.keyboard('{Enter}');
            expect(getTreeItem('Drinks')).toHaveAttribute('aria-expanded', 'true');
            expect(onClick).toHaveBeenCalledWith('Drinks');
            expect(onOpenChange).toHaveBeenLastCalledWith('Drinks', true);
            await userEvent.keyboard('{Enter}');
            expect(getTreeItem('Drinks')).toHaveAttribute('aria-expanded', 'false');
            expect(onSelect).not.toHaveBeenCalled();
            expect(input).toHaveAttribute('aria-expanded', 'true');
        });

        it('moves the text caret with Right and Left without an active item', async () => {
            const onOpenChange = vi.fn();
            renderWithState(templates.inputTemplate, { value: inputValue(), onOpenChange }, INPUT_STATE);
            const input = screen.getByRole('combobox');
            await userEvent.click(input);
            await screen.findByRole('tree');
            // Typing clears the active item.
            await userEvent.type(input, 'fr');
            expect(input).toHaveAttribute('aria-activedescendant', '');
            await userEvent.keyboard('{ArrowLeft}');
            expect((input as HTMLInputElement).selectionStart).toBe(1);
            expect(getTreeItem('Fruits')).toHaveAttribute('aria-expanded', 'false');
            await userEvent.keyboard('{ArrowRight}');
            expect((input as HTMLInputElement).selectionStart).toBe(2);
            expect(onOpenChange).not.toHaveBeenCalled();
        });

        it('opens the tooltip of the active tree item', async () => {
            const { TreeList, TreeListItem, Combobox } = components;
            renderWithState(() => (
                <Combobox.Provider>
                    <Combobox.Input value="" onChange={() => {}} toggleButtonProps={{ label: 'Food' }} />
                    <Combobox.Popover>
                        <TreeList aria-label="Food">
                            <TreeListItem label="Fruits" value="fruits" tooltipProps={{ label: 'Fruits info' }} />
                            <TreeListItem
                                label="Vegetables"
                                value="vegetables"
                                tooltipProps={{ label: 'Vegetables info' }}
                            />
                        </TreeList>
                    </Combobox.Popover>
                </Combobox.Provider>
            ));
            await userEvent.click(screen.getByRole('combobox'));
            await screen.findByRole('tree');
            expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

            await userEvent.keyboard('{ArrowDown}');
            expect(await screen.findByRole('tooltip', { name: 'Fruits info' })).toBeInTheDocument();
            expect(screen.queryByRole('tooltip', { name: 'Vegetables info' })).not.toBeInTheDocument();

            await userEvent.keyboard('{ArrowDown}');
            expect(await screen.findByRole('tooltip', { name: 'Vegetables info' })).toBeInTheDocument();
            await waitFor(() => expect(screen.queryByRole('tooltip', { name: 'Fruits info' })).not.toBeInTheDocument());
        });

        it('renders no tooltip on a tree item hidden by the filter', async () => {
            const { TreeList, TreeListItem, Combobox } = components;
            renderWithState(
                ({ value, onUpdate }: any) => (
                    <Combobox.Provider>
                        <Combobox.Input value={value} onChange={onUpdate} toggleButtonProps={{ label: 'Food' }} />
                        <Combobox.Popover>
                            <TreeList aria-label="Food">
                                <TreeListItem label="Fruits" value="fruits" tooltipProps={{ label: 'Fruits info' }} />
                                <TreeListItem
                                    label="Vegetables"
                                    value="vegetables"
                                    tooltipProps={{ label: 'Vegetables info' }}
                                />
                            </TreeList>
                        </Combobox.Popover>
                    </Combobox.Provider>
                ),
                { value: '' },
                { onChangeProp: 'onUpdate' },
            );
            const input = screen.getByRole('combobox');
            await userEvent.click(input);
            await screen.findByRole('tree');
            await userEvent.type(input, 'veg');
            expect(getTreeItemLabels()).toEqual(['Vegetables']);
            await userEvent.keyboard('{ArrowDown}');
            expect(await screen.findByRole('tooltip', { name: 'Vegetables info' })).toBeInTheDocument();
            // "Fruits" is hidden: no tooltip wrapper (its anchor is hidden).
            expect(screen.queryByRole('tooltip', { name: 'Fruits info' })).not.toBeInTheDocument();
        });
    });

    describe('Keyboard (button trigger)', () => {
        // The tree navigation does not depend on the trigger (see the input trigger tests).
        it('opens the tree popup on ArrowDown, with the first tree item active', async () => {
            renderWithState(templates.buttonTemplate, { value: '' }, VALUE_STATE);
            const button = screen.getByTestId('combobox-button');
            button.focus();
            await userEvent.keyboard('{ArrowDown}');
            await waitFor(() => expect(button).toHaveAttribute('aria-activedescendant', getTreeItem('Fruits').id));
            // From the mounted tree (Vue mounts it when the popup opens).
            expect(button).toHaveAttribute('aria-haspopup', 'tree');
            expect(button).toHaveAttribute('aria-expanded', 'true');
        });
    });

    describe('Pointer', () => {
        it('opens and closes a parent item with the expand toggle (no selection, the popup stays open)', async () => {
            const onOpenChange = vi.fn();
            const onClick = vi.fn();
            const onSelect = vi.fn();
            renderWithState(
                templates.inputTemplate,
                { value: inputValue(), onOpenChange, onClick, onSelect },
                INPUT_STATE,
            );
            const input = screen.getByRole('combobox');
            await userEvent.click(input);
            await screen.findByRole('tree');
            expect(getByTagName(getToggle('Fruits'), 'path').getAttribute('d')).toBe(mdiChevronRight);
            await userEvent.click(getToggle('Fruits'));
            expect(getTreeItem('Fruits')).toHaveAttribute('aria-expanded', 'true');
            expect(getByTagName(getToggle('Fruits'), 'path').getAttribute('d')).toBe(mdiChevronDown);
            expect(getTreeItemLabels()).toEqual(['Fruits', 'Citrus', 'Apple', ...ROOT_ITEMS.slice(1)]);
            expect(onOpenChange).toHaveBeenLastCalledWith('Fruits', true);
            expect(input).toHaveFocus();
            await userEvent.click(getToggle('Fruits'));
            expect(getTreeItem('Fruits')).toHaveAttribute('aria-expanded', 'false');
            expect(getByTagName(getToggle('Fruits'), 'path').getAttribute('d')).toBe(mdiChevronRight);
            // The toggle of a selectable parent item is not the row action: no onClick.
            expect(onClick).not.toHaveBeenCalled();
            expect(onSelect).not.toHaveBeenCalled();
            expect(input).toHaveAttribute('aria-expanded', 'true');
            expect(input).toHaveAttribute('aria-activedescendant', '');
        });

        it('calls onClick of a non-selectable parent item with a click on its main expand toggle', async () => {
            const onOpenChange = vi.fn();
            const onClick = vi.fn();
            const onSelect = vi.fn();
            renderWithState(
                templates.inputTemplate,
                { value: inputValue(), onOpenChange, onClick, onSelect },
                INPUT_STATE,
            );
            const input = screen.getByRole('combobox');
            await userEvent.click(input);
            await screen.findByRole('tree');
            await userEvent.click(getToggle('Drinks'));
            expect(onClick).toHaveBeenCalledWith('Drinks');
            expect(getTreeItem('Drinks')).toHaveAttribute('aria-expanded', 'true');
            expect(onOpenChange).toHaveBeenLastCalledWith('Drinks', true);
            expect(onSelect).not.toHaveBeenCalled();
            expect(input).toHaveFocus();
        });
    });

    describe('Row content', () => {
        it('renders the expand toggle (or a spacer on a leaf item) before the before content, and the after content', async () => {
            const { TreeList, TreeListItem } = components;
            renderWithState(() => (
                <TreeList aria-label="Food">
                    <TreeListItem
                        label="Fruits"
                        value="fruits"
                        before={<span data-testid="fruits-before" />}
                        after={<span data-testid="fruits-after" />}
                    >
                        <TreeListItem label="Apple" value="apple" />
                    </TreeListItem>
                    <TreeListItem label="Bread" value="bread" before={<span data-testid="bread-before" />} />
                </TreeList>
            ));
            const fruitsRow = getRow('Fruits');
            const toggle = getToggle('Fruits');
            expect(within(fruitsRow).getByTestId('fruits-before')).toBeInTheDocument();
            expect(within(fruitsRow).getByTestId('fruits-after')).toBeInTheDocument();
            expect(toggle.compareDocumentPosition(screen.getByTestId('fruits-before'))).toBe(
                Node.DOCUMENT_POSITION_FOLLOWING,
            );
            // A leaf item: a spacer (the label stays aligned with the labels of the parent items), no toggle.
            const breadRow = getRow('Bread');
            expect(within(breadRow).queryByRole('button', { hidden: true })).not.toBeInTheDocument();
            expect(getByClassName(breadRow, `${TREE_LIST_ITEM_CLASSNAME}__spacer`)).toBeInTheDocument();
            expect(within(breadRow).getByTestId('bread-before')).toBeInTheDocument();
        });

        it('renders no spacer on a leaf item with noSpacer, and keeps the expand toggle of a parent item', async () => {
            const { TreeList, TreeListItem } = components;
            renderWithState(() => (
                <TreeList aria-label="Food">
                    <TreeListItem label="All food" value="all" noSpacer before={<span data-testid="all-before" />} />
                    <TreeListItem label="Bread" value="bread" noSpacer />
                    <TreeListItem label="Milk" value="milk" />
                    <TreeListItem label="Fruits" value="fruits" noSpacer>
                        <TreeListItem label="Apple" value="apple" />
                    </TreeListItem>
                </TreeList>
            ));
            const allRow = getRow('All food');
            expect(queryAllByClassName(allRow, `${TREE_LIST_ITEM_CLASSNAME}__spacer`)).toHaveLength(0);
            expect(within(allRow).getByTestId('all-before')).toBeInTheDocument();
            // No `before` content: no empty `before` box, so the label starts at the indent.
            expect(queryAllByClassName(getRow('Bread'), `${LIST_ITEM_CLASSNAME}__before`)).toHaveLength(0);
            // Without `noSpacer`, a leaf item with no `before` content keeps its spacer.
            expect(getByClassName(getRow('Milk'), `${TREE_LIST_ITEM_CLASSNAME}__spacer`)).toBeInTheDocument();
            expect(getToggle('Fruits')).toBeInTheDocument();
        });
    });

    describe('Auto filter', () => {
        it('scenario "lemon": shows the matching items with their open ancestors, and their count', async () => {
            const nbOptionMessage = (count: number) => `${count} results`;
            renderWithState(templates.inputTemplate, { value: inputValue(), nbOptionMessage }, INPUT_STATE);
            const input = screen.getByRole('combobox');
            await userEvent.click(input);
            await screen.findByRole('tree');
            // No count without a filter.
            expect(screen.queryByText(/results/)).not.toBeInTheDocument();

            await userEvent.type(input, 'lemon');
            expect(getTreeItemLabels()).toEqual(['Fruits', 'Citrus', 'Lemon', 'Drinks', 'Lemonade']);
            for (const label of ['Fruits', 'Citrus', 'Drinks']) {
                expect(getTreeItem(label)).toHaveAttribute('aria-expanded', 'true');
            }
            expect(await screen.findByText('2 results')).toBeInTheDocument();
        });

        it('hides the tree when the filter hides every tree item, also with a skeleton in a group', async () => {
            renderWithState(templates.inputTemplate, { value: inputValue(), snacks: 'loading' }, INPUT_STATE);
            const input = screen.getByRole('combobox');
            await userEvent.click(input);
            await screen.findByRole('tree');
            const tree = screen.getByRole('tree');
            expect(tree).not.toHaveAttribute('hidden');

            await userEvent.type(input, 'zzz');
            await waitFor(() => expect(tree).toHaveAttribute('hidden'));
            // The skeleton in the group of the hidden "Snacks" is not visible content.
            expect(input).toHaveAttribute('aria-expanded', 'false');
            expect(getTreeItemLabels()).toEqual([]);
            expect(await screen.findByText('No result')).toBeInTheDocument();

            await userEvent.clear(input);
            await waitFor(() => expect(tree).not.toHaveAttribute('hidden'));
            expect(input).toHaveAttribute('aria-expanded', 'true');
        });

        it('keeps the active item when a selection clears the filter', async () => {
            renderWithState(
                templates.inputTemplate,
                { value: multipleValue(), selectionType: 'multiple' },
                INPUT_STATE,
            );
            const input = screen.getByRole('combobox');
            await userEvent.type(input, 'lemon');
            await screen.findByRole('tree');
            await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}');
            expect(input).toHaveAttribute('aria-activedescendant', getTreeItem('Lemon').id);
            // The selection clears the filter: the ancestors of "Lemon" stay open, "Lemon" stays active.
            await userEvent.keyboard('{Enter}');
            await waitFor(() => expect(getTreeItem('Lemon')).toHaveAttribute('aria-selected', 'true'));
            expect(getTreeItem('Citrus')).toHaveAttribute('aria-expanded', 'true');
            expect(input).toHaveAttribute('aria-activedescendant', getTreeItem('Lemon').id);
            // "Drinks" was only open for the filter: back to closed.
            await waitFor(() => expect(getTreeItem('Drinks')).toHaveAttribute('aria-expanded', 'false'));
        });

        it('moves the active item to the parent item when the filter clear closes its group', async () => {
            renderWithState(
                templates.inputTemplate,
                { value: multipleValue(['lemonade']), selectionType: 'multiple' },
                INPUT_STATE,
            );
            const input = screen.getByRole('combobox');
            await userEvent.click(input);
            await screen.findByRole('tree');
            // "Drinks" starts open (selected sub-item): close it.
            await userEvent.click(getToggle('Drinks'));
            await userEvent.type(input, 'lemon');
            await userEvent.keyboard('{ArrowUp}');
            expect(input).toHaveAttribute('aria-activedescendant', getTreeItem('Lemonade').id);
            // Deselect "Lemonade": the filter clears, "Drinks" goes back to closed.
            await userEvent.keyboard('{Enter}');
            await waitFor(() => expect(getTreeItem('Drinks')).toHaveAttribute('aria-expanded', 'false'));
            expect(input).toHaveAttribute('aria-activedescendant', getTreeItem('Drinks').id);
        });
    });

    describe('Manual filter', () => {
        it('opens every parent item with rendered sub-items while the input text is not empty', async () => {
            const onOpenChange = vi.fn();
            renderWithState(
                templates.inputTemplate,
                { value: inputValue(), onOpenChange, filter: 'manual' },
                INPUT_STATE,
            );
            const input = screen.getByRole('combobox');
            await userEvent.click(input);
            await screen.findByRole('tree');
            await userEvent.type(input, 'veg');
            expect(getTreeItem('Fruits')).toHaveAttribute('aria-expanded', 'true');
            // Not a user action: no onOpenChange.
            expect(onOpenChange).not.toHaveBeenCalled();
            await userEvent.clear(input);
            // The open state goes back on the next frame.
            await waitFor(() => expect(getTreeItemLabels()).toEqual(ROOT_ITEMS));
        });

        it('clears the manual filter on a selection (the input text stays)', async () => {
            renderWithState(
                templates.inputTemplate,
                { value: multipleValue([]), filter: 'manual', selectionType: 'multiple' },
                INPUT_STATE,
            );
            const input = screen.getByRole('combobox');
            await userEvent.click(input);
            await screen.findByRole('tree');
            await userEvent.type(input, 'veg');
            expect(getTreeItem('Fruits')).toHaveAttribute('aria-expanded', 'true');
            await userEvent.click(getTreeItem('Carrot'));
            expect(input).toHaveValue('veg');
            // The parent items only open for the filter go back to closed, the ancestors of the selection stay open.
            await waitFor(() => expect(getTreeItem('Fruits')).toHaveAttribute('aria-expanded', 'false'));
            expect(getTreeItem('Vegetables')).toHaveAttribute('aria-expanded', 'true');
        });

        it('applies the typed manual filter again when the popup opens again', async () => {
            renderWithState(templates.inputTemplate, { value: inputValue(), filter: 'manual' }, INPUT_STATE);
            const input = screen.getByRole('combobox');
            await userEvent.click(input);
            await screen.findByRole('tree');
            await userEvent.type(input, 'veg');
            await userEvent.keyboard('{Escape}');
            await waitFor(() => expect(input).toHaveAttribute('aria-expanded', 'false'));
            expect(input).toHaveValue('veg');
            // Reopen (Vue mounts the tree again): the tree gets the typed text again.
            await userEvent.click(screen.getByRole('button', { name: 'Food' }));
            await screen.findByRole('tree');
            expect(getTreeItem('Fruits')).toHaveAttribute('aria-expanded', 'true');
        });
    });

    describe('Standalone tree', () => {
        it('renders a focusable tree with non-focusable tree items, always open', () => {
            renderWithState(templates.standaloneTemplate, { value: '' }, { onChangeProp: 'onUpdate' });
            screen.getByRole('button', { name: 'Before' }).focus();
            const tree = screen.getByRole('tree', { name: 'Food' });
            expect(tree).toHaveAttribute('tabindex', '0');
            expect(tree).not.toHaveAttribute('aria-busy');
            expect(getTreeItemLabels()).toEqual(ROOT_ITEMS);
            for (const item of within(tree).getAllByRole('treeitem')) expect(item).toHaveAttribute('tabindex', '-1');
        });

        it('opens and closes a parent item with Right and Left (keys on the tree)', async () => {
            const onOpenChange = vi.fn();
            renderWithState(templates.standaloneTemplate, { value: '', onOpenChange }, { onChangeProp: 'onUpdate' });
            screen.getByRole('button', { name: 'Before' }).focus();
            await userEvent.tab();
            await userEvent.keyboard('{ArrowRight}');
            expect(getTreeItem('Fruits')).toHaveAttribute('aria-expanded', 'true');
            expect(onOpenChange).toHaveBeenLastCalledWith('Fruits', true);
            await userEvent.keyboard('{ArrowLeft}');
            expect(getTreeItem('Fruits')).toHaveAttribute('aria-expanded', 'false');
        });

        it('calls onSelect with Enter', async () => {
            const onClick = vi.fn();
            const onSelect = vi.fn();
            renderWithState(
                templates.standaloneTemplate,
                { value: '', onClick, onSelect },
                { onChangeProp: 'onUpdate' },
            );
            screen.getByRole('button', { name: 'Before' }).focus();
            await userEvent.tab();
            await userEvent.keyboard('{Enter}');
            expect(onSelect).toHaveBeenLastCalledWith(expect.objectContaining({ value: 'fruits' }));
            expect(onClick).toHaveBeenLastCalledWith('Fruits');
            await waitFor(() => expect(getTreeItem('Fruits')).toHaveAttribute('aria-selected', 'true'));
        });

        it('opens a non-selectable parent item with a click on its expand toggle (no selection)', async () => {
            const onClick = vi.fn();
            const onSelect = vi.fn();
            renderWithState(
                templates.standaloneTemplate,
                { value: '', onClick, onSelect },
                { onChangeProp: 'onUpdate' },
            );
            screen.getByRole('button', { name: 'Before' }).focus();
            const tree = screen.getByRole('tree', { name: 'Food' });
            await userEvent.click(getToggle('Drinks'));
            expect(getTreeItem('Drinks')).toHaveAttribute('aria-expanded', 'true');
            expect(onClick).toHaveBeenCalledWith('Drinks');
            // The main expand toggle: the tree takes the focus, its tree item is the active item.
            expect(tree).toHaveFocus();
            expect(tree).toHaveAttribute('aria-activedescendant', getTreeItem('Drinks').id);
            expect(onSelect).not.toHaveBeenCalled();
        });

        it('calls onChange with the selected value (single selection)', async () => {
            const onUpdate = vi.fn();
            renderWithState(templates.standaloneTemplate, { value: 'lemon', onUpdate }, { onChangeProp: 'onUpdate' });
            screen.getByRole('button', { name: 'Before' }).focus();
            await userEvent.click(getTreeItem('Vegetables'));
            expect(onUpdate).toHaveBeenLastCalledWith('vegetables');
            await screen.findByRole('treeitem', { name: 'Vegetables', selected: true });
            expect(getTreeItem('Lemon')).toHaveAttribute('aria-selected', 'false');
        });

        it('calls onChange with the toggled values (multiple selection), with the selection icon', async () => {
            const onUpdate = vi.fn();
            renderWithState(
                templates.standaloneTemplate,
                { value: ['lemon'], selectionType: 'multiple', onUpdate },
                { onChangeProp: 'onUpdate' },
            );
            expect(screen.getByRole('tree', { name: 'Food' })).toHaveAttribute('aria-multiselectable', 'true');
            // The checkbox icon on the selectable tree items only.
            const lemonIcon = getByClassName(getRow('Lemon'), SELECTION_ICON_CLASSNAME);
            expect(getByTagName(lemonIcon, 'path')).toHaveAttribute('d', mdiCheckboxMarked);
            const orangeIcon = getByClassName(getRow('Orange'), SELECTION_ICON_CLASSNAME);
            expect(getByTagName(orangeIcon, 'path')).toHaveAttribute('d', mdiCheckboxBlankOutline);
            expect(queryAllByClassName(getRow('Citrus'), SELECTION_ICON_CLASSNAME)).toHaveLength(0);
            await userEvent.click(getTreeItem('Orange'));
            expect(onUpdate).toHaveBeenLastCalledWith(['lemon', 'orange']);
            await waitFor(() => expect(getTreeItem('Orange')).toHaveAttribute('aria-selected', 'true'));
            expect(getTreeItem('Lemon')).toHaveAttribute('aria-selected', 'true');
            // The icon follows the selected state.
            const orangeIconAfter = getByClassName(getRow('Orange'), SELECTION_ICON_CLASSNAME);
            expect(getByTagName(orangeIconAfter, 'path')).toHaveAttribute('d', mdiCheckboxMarked);
            await userEvent.click(getTreeItem('Lemon'));
            expect(onUpdate).toHaveBeenLastCalledWith(['orange']);
            await waitFor(() => expect(getTreeItem('Lemon')).toHaveAttribute('aria-selected', 'false'));
        });
    });

    describe('Open at mount', () => {
        it('opens a parent item with defaultOpen at mount, with no onOpenChange', () => {
            const onOpenChange = vi.fn();
            renderWithState(
                templates.standaloneTemplate,
                { value: '', onOpenChange, defaultOpen: ['Drinks'] },
                { onChangeProp: 'onUpdate' },
            );
            expect(getTreeItem('Drinks')).toHaveAttribute('aria-expanded', 'true');
            expect(getTreeItemLabels()).toEqual([...ROOT_ITEMS.slice(0, 2), 'Drinks', 'Lemonade', 'Water', 'Snacks']);
            expect(onOpenChange).not.toHaveBeenCalled();
        });

        it('closes a parent item opened with defaultOpen on a click on its expand toggle', async () => {
            const onOpenChange = vi.fn();
            renderWithState(
                templates.standaloneTemplate,
                { value: '', onOpenChange, defaultOpen: ['Drinks'] },
                { onChangeProp: 'onUpdate' },
            );
            await userEvent.click(getToggle('Drinks'));
            expect(getTreeItem('Drinks')).toHaveAttribute('aria-expanded', 'false');
            expect(onOpenChange).toHaveBeenLastCalledWith('Drinks', false);
        });

        it('keeps the tree items closed at mount without defaultOpen, with the ancestors of a selected sub-item open', () => {
            renderWithState(
                templates.standaloneTemplate,
                { value: 'lemon', onUpdate: () => {} },
                { onChangeProp: 'onUpdate' },
            );
            expect(getTreeItem('Drinks')).toHaveAttribute('aria-expanded', 'false');
            expect(getTreeItem('Fruits')).toHaveAttribute('aria-expanded', 'true');
            expect(getTreeItem('Citrus')).toHaveAttribute('aria-expanded', 'true');
        });

        it('opens a parent item with defaultOpen again at each popup open', async () => {
            renderWithState(templates.inputTemplate, { value: inputValue(), defaultOpen: ['Drinks'] }, INPUT_STATE);
            const input = screen.getByRole('combobox');
            await userEvent.click(input);
            await screen.findByRole('tree');
            expect(getTreeItem('Drinks')).toHaveAttribute('aria-expanded', 'true');
            await userEvent.click(getToggle('Drinks'));
            expect(getTreeItem('Drinks')).toHaveAttribute('aria-expanded', 'false');
            await userEvent.keyboard('{Escape}');
            await waitFor(() => expect(input).toHaveAttribute('aria-expanded', 'false'));
            await userEvent.click(screen.getByRole('button', { name: 'Food' }));
            await screen.findByRole('tree');
            expect(getTreeItem('Drinks')).toHaveAttribute('aria-expanded', 'true');
        });
    });

    describe('Parent adaptation', () => {
        it('uses the id prop on a standalone tree', () => {
            const { TreeList, TreeListItem } = components;
            renderWithState(() => (
                <TreeList aria-label="Food" id="food-tree">
                    <TreeListItem label="Fruits" />
                </TreeList>
            ));
            expect(screen.getByRole('tree')).toHaveAttribute('id', 'food-tree');
        });

        it('ignores the id prop in a combobox (the trigger controls the combobox list ID)', async () => {
            const { TreeList, TreeListItem, Combobox } = components;
            renderWithState(() => (
                <Combobox.Provider>
                    <Combobox.Button label="Food" />
                    <Combobox.Popover>
                        <TreeList aria-label="Food" id="food-tree">
                            <TreeListItem label="Fruits" value="fruits" />
                        </TreeList>
                    </Combobox.Popover>
                </Combobox.Provider>
            ));
            await userEvent.click(screen.getByRole('combobox'));
            const tree = await screen.findByRole('tree');
            expect(tree.id).not.toBe('food-tree');
        });

        it('stays standalone inside a combobox list (the nearest parent wins)', async () => {
            const { TreeList, TreeListItem, Combobox } = components;
            renderWithState(() => (
                <Combobox.Provider>
                    <Combobox.Button label="Fruits" />
                    <Combobox.Popover>
                        <Combobox.List aria-label="Fruits">
                            <Combobox.Option value="apple">Apple</Combobox.Option>
                            <li>
                                <TreeList aria-label="Food">
                                    <TreeListItem label="Fruits" value="fruits" />
                                </TreeList>
                            </li>
                        </Combobox.List>
                    </Combobox.Popover>
                </Combobox.Provider>
            ));
            const button = screen.getByRole('combobox');
            await userEvent.click(button);
            const tree = await screen.findByRole('tree');
            // The combobox list stays the listbox, and the tree is its own focus owner.
            expect(button).toHaveAttribute('aria-haspopup', 'listbox');
            expect(button).toHaveAttribute('aria-controls', screen.getByRole('listbox').id);
            expect(tree).toHaveAttribute('tabindex', '0');
            expect(screen.getByRole('treeitem', { name: 'Fruits' })).toBeInTheDocument();
        });

        it('warns and stays inert as a tree item in another composite (e.g. a combobox list)', async () => {
            const { TreeListItem, Combobox } = components;
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
            renderWithState(() => (
                <Combobox.Provider>
                    <Combobox.Button label="Fruits" />
                    <Combobox.Popover>
                        <Combobox.List aria-label="Fruits">
                            <TreeListItem label="Fruits" value="fruits" />
                        </Combobox.List>
                    </Combobox.Popover>
                </Combobox.Provider>
            ));
            const button = screen.getByRole('combobox');
            await userEvent.click(button);
            await waitFor(() =>
                expect(warn).toHaveBeenCalledWith(
                    expect.stringContaining('TreeListItem must be used within a TreeList'),
                ),
            );
            // Never registered: the keyboard navigation never reaches it.
            await userEvent.keyboard('{ArrowDown}');
            const item = screen.getByRole('treeitem', { name: 'Fruits', hidden: true });
            expect(item.id).not.toBe('');
            expect(button).not.toHaveAttribute('aria-activedescendant', item.id);
            warn.mockRestore();
        });
    });

    describe('Root loading', () => {
        it('sets aria-busy on the tree while it holds root skeletons', async () => {
            const { TreeList, Combobox } = components;
            renderWithState(() => (
                <Combobox.Provider>
                    <Combobox.Input value="" onChange={() => {}} toggleButtonProps={{ label: 'Food' }} />
                    <Combobox.Popover>
                        <TreeList aria-label="Food">
                            <Combobox.OptionSkeleton count={2} />
                        </TreeList>
                    </Combobox.Popover>
                </Combobox.Provider>
            ));
            await userEvent.click(screen.getByRole('combobox'));
            await waitFor(() =>
                expect(screen.getByRole('tree', { hidden: true })).toHaveAttribute('aria-busy', 'true'),
            );
        });
    });

    describe('Section', () => {
        it('renders the sections without ARIA semantics, and their tree items as root tree items', async () => {
            renderWithState(templates.sectionTemplate, { value: '' });
            await userEvent.click(screen.getByRole('combobox'));
            const tree = await screen.findByRole('tree');
            const sections = queryAllByClassName(tree, TREE_LIST_SECTION_CLASSNAME);
            expect(sections).toHaveLength(2);
            for (const section of sections) {
                expect(section).toHaveAttribute('role', 'none');
                const items = getByClassName(section, 'lumx-list-section__items');
                expect(items).toHaveAttribute('role', 'none');
                // A global ARIA attribute would make browsers ignore `role="none"`.
                expect(items).not.toHaveAttribute('aria-labelledby');
            }
            // The label is shown in the first section only.
            expect(within(sections[0]).getByText('Fruits')).toBeInTheDocument();
            expect(getTreeItemLabels()).toEqual(['Apple', 'Citrus', 'Water', 'Lemonade']);
            // No group between the tree and the tree items of a section.
            expect(getTreeItem('Water').closest('[role="group"]')).toBeNull();
        });

        it('moves over the tree items of all the sections with Up and Down', async () => {
            renderWithState(templates.sectionTemplate, { value: '' });
            const input = screen.getByRole('combobox');
            await userEvent.click(input);
            await screen.findByRole('tree');
            for (const label of ['Apple', 'Citrus', 'Water', 'Lemonade']) {
                await userEvent.keyboard('{ArrowDown}');
                expect(input).toHaveAttribute('aria-activedescendant', getTreeItem(label).id);
            }
            // A root tree item in a section has no parent item.
            await userEvent.keyboard('{ArrowLeft}');
            expect(input).toHaveAttribute('aria-activedescendant', getTreeItem('Lemonade').id);
        });

        it('hides a section when the auto filter hides all of its tree items', async () => {
            renderWithState(templates.sectionTemplate, { value: '' });
            const input = screen.getByRole('combobox');
            await userEvent.click(input);
            const tree = await screen.findByRole('tree');
            const [fruits, other] = queryAllByClassName(tree, TREE_LIST_SECTION_CLASSNAME);
            await userEvent.type(input, 'orange');
            expect(getTreeItemLabels()).toEqual(['Citrus', 'Orange']);
            await waitFor(() => expect(other).toHaveAttribute('hidden'));
            expect(fruits).not.toHaveAttribute('hidden');

            await userEvent.clear(input);
            await waitFor(() => expect(other).not.toHaveAttribute('hidden'));
        });
    });

    describe('Item context', () => {
        it('provides the item context to the slots of a tree item', async () => {
            const { TreeList, TreeListItem, Combobox } = components;
            renderWithState(
                ({ value, onChange }: any) => (
                    <TreeList aria-label="Food" value={value} onChange={onChange}>
                        <TreeListItem
                            label="Fruits"
                            value="fruits"
                            before={<Combobox.SelectionIcon />}
                            after={<Combobox.OptionMoreInfo>Fruits info</Combobox.OptionMoreInfo>}
                        />
                        <TreeListItem label="Vegetables" value="vegetables" before={<Combobox.SelectionIcon />} />
                        <TreeListItem label="Drinks" before={<Combobox.SelectionIcon />} />
                    </TreeList>
                ),
                { value: 'fruits' },
            );
            const fruits = getTreeItem('Fruits');
            // The more info popover ID of the tree item (`<itemId>-more-info`).
            expect((fruits.getAttribute('aria-describedby') as string).split(' ')).toContain(`${fruits.id}-more-info`);
            // Selectable tree item: the slot icon reads the selected state from the context (+ the built-in icon).
            const fruitsIconPaths = queryAllByClassName(getRow('Fruits'), SELECTION_ICON_CLASSNAME).map((icon) =>
                getByTagName(icon, 'path').getAttribute('d'),
            );
            expect(fruitsIconPaths).toEqual([mdiCheck, mdiCheck]);
            // Non-selectable tree item: no slot icon (and no built-in icon).
            expect(queryAllByClassName(getRow('Drinks'), SELECTION_ICON_CLASSNAME)).toHaveLength(0);

            // The item context follows the selection: the slot icons update.
            await userEvent.click(getTreeItem('Vegetables'));
            await screen.findByRole('treeitem', { name: 'Vegetables', selected: true });
            const vegetablesIconPaths = queryAllByClassName(getRow('Vegetables'), SELECTION_ICON_CLASSNAME).map(
                (icon) => getByTagName(icon, 'path').getAttribute('d'),
            );
            expect(vegetablesIconPaths).toEqual([mdiCheck, mdiCheck]);
            const fruitsIconPathsAfter = queryAllByClassName(getRow('Fruits'), SELECTION_ICON_CLASSNAME).map((icon) =>
                getByTagName(icon, 'path').getAttribute('d'),
            );
            expect(fruitsIconPathsAfter).toEqual(['', '']);
        });
    });

    describe('Lazy parent item', () => {
        it('loads its sub-items when the user opens it', async () => {
            const onOpenChange = vi.fn();
            let finishLoad = () => {};
            const load = new Promise<void>((resolve) => {
                finishLoad = resolve;
            });
            renderWithState(templates.lazyTemplate, { value: '', onOpenChange, load }, { onChangeProp: 'onChange' });
            const input = screen.getByRole('combobox');
            await userEvent.click(input);
            const tree = await screen.findByRole('tree');
            await userEvent.keyboard('{ArrowUp}');
            expect(input).toHaveAttribute('aria-activedescendant', getTreeItem('Snacks').id);

            await userEvent.keyboard('{ArrowRight}');
            expect(onOpenChange).toHaveBeenLastCalledWith('Snacks', true);
            const snacks = getTreeItem('Snacks');
            expect(snacks).toHaveAttribute('aria-expanded', 'true');
            const group = document.getElementById(snacks.getAttribute('aria-owns') as string) as HTMLElement;
            // Only skeletons, in a group: the tree is not busy (nested skeletons).
            expect(queryAllByClassName(group, SKELETON_CLASSNAME)).toHaveLength(2);
            expect(tree).not.toHaveAttribute('aria-busy');
            // Nothing to move to yet.
            await userEvent.keyboard('{ArrowRight}');
            expect(input).toHaveAttribute('aria-activedescendant', getTreeItem('Snacks').id);

            finishLoad();
            await screen.findByRole('treeitem', { name: 'Chips' });
            await userEvent.keyboard('{ArrowRight}');
            expect(input).toHaveAttribute('aria-activedescendant', getTreeItem('Chips').id);
        });
    });
}
