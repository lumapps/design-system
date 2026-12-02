// @vitest-environment jsdom
import { getDeepActiveElement } from './getDeepActiveElement';

describe(getDeepActiveElement.name, () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    it('should return the active element of the document', () => {
        document.body.innerHTML = '<button id="button">Button</button>';
        const button = document.getElementById('button') as HTMLElement;
        button.focus();
        expect(getDeepActiveElement(document)).toBe(button);
    });

    it('should return the focused element inside nested open shadow roots', () => {
        document.body.innerHTML = '<div id="outer"></div>';
        const outer = (document.getElementById('outer') as HTMLElement).attachShadow({ mode: 'open' });
        outer.innerHTML = '<div id="inner"></div>';
        const inner = (outer.getElementById('inner') as HTMLElement).attachShadow({ mode: 'open' });
        inner.innerHTML = '<input id="deep" />';
        const deep = inner.getElementById('deep') as HTMLElement;
        deep.focus();
        expect(getDeepActiveElement(document)).toBe(deep);
        expect(getDeepActiveElement(outer)).toBe(deep);
    });

    it('should return null when the focus is not in the shadow root', () => {
        document.body.innerHTML = '<div id="host"></div>';
        const shadow = (document.getElementById('host') as HTMLElement).attachShadow({ mode: 'open' });
        expect(getDeepActiveElement(shadow)).toBeNull();
    });
});
