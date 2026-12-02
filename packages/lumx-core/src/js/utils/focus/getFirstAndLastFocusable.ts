import { findFocusable } from './getFocusableElements';

/**
 * Get first and last elements focusable in an element.
 *
 * @param parentElement The element in which to search focusable elements.
 * @return first and last focusable elements
 */
export function getFirstAndLastFocusable(parentElement: HTMLElement | ShadowRoot) {
    // First non disabled element.
    const first = findFocusable(parentElement);
    // Last non disabled element.
    const last = first && findFocusable(parentElement, true);

    if (last && first) {
        return { first, last };
    }
    return {};
}
