// @vitest-environment jsdom
import { getFocusableElements } from './getFocusableElements';

function htmlToElement(html: string): any {
    const template = document.createElement('template');
    template.innerHTML = html.trim();
    return template.content.firstChild;
}

describe(getFocusableElements.name, () => {
    it('should get empty', () => {
        const element = htmlToElement('<div></div>');
        const focusable = getFocusableElements(element);
        expect(focusable).toEqual([]);
    });

    it('should get single item', () => {
        const element = htmlToElement('<div><button /></div>');
        const focusable = getFocusableElements(element);
        expect(focusable).toMatchInlineSnapshot(`
            [
              <button />,
            ]
        `);
    });

    describe('match focusable elements', () => {
        it('should match input element', () => {
            const element = htmlToElement('<div><input /></div>');
            const focusable = getFocusableElements(element);
            expect(focusable).toMatchInlineSnapshot(`
                [
                  <input />,
                ]
            `);
        });

        it('should match link element', () => {
            const element = htmlToElement('<div><a href="#" /></div>');
            const focusable = getFocusableElements(element);
            expect(focusable).toMatchInlineSnapshot(`
                [
                  <a
                    href="#"
                  />,
                ]
            `);
        });

        it('should match textarea element', () => {
            const element = htmlToElement('<div><textarea /></div>');
            const focusable = getFocusableElements(element);
            expect(focusable).toMatchInlineSnapshot(`
                [
                  <textarea>
                    &lt;/div&gt;
                  </textarea>,
                ]
            `);
        });

        it('should match element with tabindex', () => {
            const element = htmlToElement('<div><span tabindex="0" /></div>');
            const focusable = getFocusableElements(element);
            expect(focusable).toMatchInlineSnapshot(`
                [
                  <span
                    tabindex="0"
                  />,
                ]
            `);
        });

        it('should keep disabled=false', () => {
            const element = htmlToElement('<div><button disabled="false" /><button /></div>');
            const focusable = getFocusableElements(element);
            expect(focusable).toMatchInlineSnapshot(`
                [
                  <button
                    disabled="false"
                  />,
                  <button />,
                ]
            `);
        });

        it('should keep aria-disabled=false', () => {
            const element = htmlToElement('<div><button aria-disabled="false" /><button /></div>');
            const focusable = getFocusableElements(element);
            expect(focusable).toMatchInlineSnapshot(`
                [
                  <button
                    aria-disabled="false"
                  />,
                  <button />,
                ]
            `);
        });

        it('should keep aria-disabled (focusable per ARIA semantics)', () => {
            const element = htmlToElement('<div><button aria-disabled /><button /></div>');
            const focusable = getFocusableElements(element);
            expect(focusable).toMatchInlineSnapshot(`
                [
                  <button
                    aria-disabled=""
                  />,
                  <button />,
                ]
            `);
        });
    });

    describe('skip disabled elements', () => {
        it('should skip disabled', () => {
            const element = htmlToElement('<div><button disabled /><button /></div>');
            const focusable = getFocusableElements(element);
            expect(focusable).toMatchInlineSnapshot(`
                [
                  <button />,
                ]
            `);
        });

        it('should skip tabindex=-1', () => {
            const element = htmlToElement('<div><button tabindex="-1" /><button /></div>');
            const focusable = getFocusableElements(element);
            expect(focusable).toMatchInlineSnapshot(`
                [
                  <button />,
                ]
            `);
        });

        it('should skip input type hidden', () => {
            const element = htmlToElement('<div><input type="hidden" /><button /></div>');
            const focusable = getFocusableElements(element);
            expect(focusable).toMatchInlineSnapshot(`
                [
                  <button />,
                ]
            `);
        });

        it('should skip hidden input', () => {
            const element = htmlToElement('<div><input hidden /><button /></div>');
            const focusable = getFocusableElements(element);
            expect(focusable).toMatchInlineSnapshot(`
                [
                  <button />,
                ]
            `);
        });
    });

    describe('unfocusable subtree', () => {
        it('should skip elements in a hidden parent', () => {
            const element = htmlToElement(
                '<div><button id="visible"></button><div hidden><button id="in-hidden"></button></div></div>',
            );
            const focusable = getFocusableElements(element);
            expect(focusable.map((el) => el.id)).toEqual(['visible']);
        });

        it('should skip elements in an inert parent', () => {
            const element = htmlToElement(
                '<div><button id="visible"></button><div inert><button id="in-inert"></button></div></div>',
            );
            const focusable = getFocusableElements(element);
            expect(focusable.map((el) => el.id)).toEqual(['visible']);
        });

        it('should skip the shadow root content of a hidden host', () => {
            const element = htmlToElement('<div><button id="visible"></button><div hidden></div></div>');
            const shadow = element.children[1].attachShadow({ mode: 'open' });
            shadow.innerHTML = '<input id="in-shadow" />';
            const focusable = getFocusableElements(element);
            expect(focusable.map((el) => el.id)).toEqual(['visible']);
        });
    });

    describe('open shadow root', () => {
        it('should get elements in the shadow root, in composed tree order', () => {
            const element = htmlToElement(
                '<div><button id="before"></button><div></div><button id="after"></button></div>',
            );
            const shadow = element.children[1].attachShadow({ mode: 'open' });
            shadow.innerHTML = '<input id="in-shadow" />';
            const focusable = getFocusableElements(element);
            expect(focusable.map((el) => el.id)).toEqual(['before', 'in-shadow', 'after']);
        });

        it('should get the host before its shadow root content', () => {
            const element = htmlToElement('<div><div id="host" tabindex="0"></div></div>');
            const shadow = element.firstChild.attachShadow({ mode: 'open' });
            shadow.innerHTML = '<input id="in-shadow" />';
            const focusable = getFocusableElements(element);
            expect(focusable.map((el) => el.id)).toEqual(['host', 'in-shadow']);
        });

        it('should get slotted elements at the slot position', () => {
            const element = htmlToElement('<div><div><button id="slotted"></button></div></div>');
            const shadow = element.firstChild.attachShadow({ mode: 'open' });
            shadow.innerHTML = '<input id="first" /><slot></slot><input id="last" />';
            const focusable = getFocusableElements(element);
            expect(focusable.map((el) => el.id)).toEqual(['first', 'slotted', 'last']);
        });

        it('should skip light DOM children that are not slotted', () => {
            const element = htmlToElement('<div><div><button id="not-slotted"></button></div></div>');
            const shadow = element.firstChild.attachShadow({ mode: 'open' });
            shadow.innerHTML = '<input id="in-shadow" />';
            const focusable = getFocusableElements(element);
            expect(focusable.map((el) => el.id)).toEqual(['in-shadow']);
        });

        it('should get the slot fallback content when nothing is slotted', () => {
            const element = htmlToElement('<div><div></div></div>');
            const shadow = element.firstChild.attachShadow({ mode: 'open' });
            shadow.innerHTML = '<slot><button id="fallback"></button></slot>';
            const focusable = getFocusableElements(element);
            expect(focusable.map((el) => el.id)).toEqual(['fallback']);
        });

        it('should get elements slotted through nested slots', () => {
            const element = htmlToElement('<div><div><button id="slotted"></button></div></div>');
            const outer = element.firstChild.attachShadow({ mode: 'open' });
            outer.innerHTML = '<div><slot></slot></div>';
            const inner = outer.firstChild.attachShadow({ mode: 'open' });
            inner.innerHTML = '<input id="first" /><slot></slot>';
            const focusable = getFocusableElements(element);
            expect(focusable.map((el) => el.id)).toEqual(['first', 'slotted']);
        });
    });
});
