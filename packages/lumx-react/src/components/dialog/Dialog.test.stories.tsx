import { setup } from '@lumx/core/js/components/Dialog/TestStories';

import { Dialog } from './Dialog';

const { meta, ...testStories } = setup({ components: { Dialog } });

export default { ...meta, title: 'LumX components/dialog/Dialog/Tests' };

export const FocusTrapInShadowDOM = { ...testStories.FocusTrapInShadowDOM };
