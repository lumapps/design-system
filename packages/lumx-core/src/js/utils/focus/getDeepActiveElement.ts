/**
 * Get the focused element, also inside open shadow roots.
 * (The `activeElement` of a document or a shadow root is the shadow host when the focus is in its shadow root.)
 */
export function getDeepActiveElement(root: Document | ShadowRoot): Element | null {
    let { activeElement } = root;
    while (activeElement?.shadowRoot?.activeElement) {
        activeElement = activeElement.shadowRoot.activeElement;
    }
    return activeElement;
}
