import { withValueOnChange } from '@lumx/react/stories/decorators/withValueOnChange';
import { setup } from '@lumx/core/js/components/TreeList/Stories';

import { Combobox } from '../combobox';
import { Icon } from '../icon';
import { TreeList, TreeListItem, TreeListSection } from '.';

const { meta, ...stories } = setup({
    components: { TreeList, TreeListItem, TreeListSection, Combobox, Icon },
    decorators: { withValueOnChange },
});

export default {
    title: 'LumX components/tree-list/TreeList',
    ...meta,
};

export const Standalone = { ...stories.Standalone };
export const StandaloneDefaultOpen = { ...stories.StandaloneDefaultOpen };
export const StandaloneMultipleSelection = { ...stories.StandaloneMultipleSelection };
export const InComboboxInput = { ...stories.InComboboxInput };
export const InComboboxInline = { ...stories.InComboboxInline };
export const InComboboxButton = { ...stories.InComboboxButton };
export const InComboboxMultipleSelection = { ...stories.InComboboxMultipleSelection };
export const LazyParentItem = { ...stories.LazyParentItem };
export const WithSections = { ...stories.WithSections };
export const LeafItemWithNoSpacer = { ...stories.LeafItemWithNoSpacer };
