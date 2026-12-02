import { DISABLED_SELECTOR, TABBABLE_ELEMENTS_SELECTOR, UNFOCUSABLE_SUBTREE_SELECTOR } from './constants';

const isFocusable = (element: Element): element is HTMLElement =>
    element.matches(TABBABLE_ELEMENTS_SELECTOR) && !element.matches(DISABLED_SELECTOR);

/** Yield the rendered children of a node: the content of an open shadow root or of a slot replaces the light DOM. */
function* composedChildren(node: Element | ShadowRoot, reverse: boolean): Generator<Element> {
    if (node instanceof Element && node.shadowRoot) {
        yield* composedChildren(node.shadowRoot, reverse);
        return;
    }
    if (node instanceof HTMLSlotElement) {
        const assigned = node.assignedElements({ flatten: true });
        if (assigned.length) {
            yield* reverse ? assigned.reverse() : assigned;
            return;
        }
    }
    let child = reverse ? node.lastElementChild : node.firstElementChild;
    while (child) {
        yield child;
        child = reverse ? child.previousElementSibling : child.nextElementSibling;
    }
}

/** Yield the focusable elements in the composed tree order (open shadow roots included), or in the reverse order. */
function* focusableElements(node: Element | ShadowRoot, reverse = false): Generator<HTMLElement> {
    for (const child of composedChildren(node, reverse)) {
        if (child.matches(UNFOCUSABLE_SUBTREE_SELECTOR)) continue;
        // A host comes before its content in the composed tree order.
        if (!reverse && isFocusable(child)) yield child;
        yield* focusableElements(child, reverse);
        if (reverse && isFocusable(child)) yield child;
    }
}

/** Get the focusable elements in the element, in the composed tree order (open shadow roots included). */
export function getFocusableElements(element: HTMLElement | ShadowRoot): HTMLElement[] {
    return Array.from(focusableElements(element));
}

/** Find the first (or the last, with `reverse`) focusable element in the composed tree order, with an early stop. */
export function findFocusable(node: Element | ShadowRoot, reverse = false): HTMLElement | undefined {
    return focusableElements(node, reverse).next().value || undefined;
}
