export const DEMO_SHADOW_FORM_TAG = 'demo-shadow-form';

/** Define a demo web component that renders two text fields in an open shadow root. */
export const defineDemoShadowForm = () => {
    if (customElements.get(DEMO_SHADOW_FORM_TAG)) return;

    customElements.define(
        DEMO_SHADOW_FORM_TAG,
        class extends HTMLElement {
            constructor() {
                super();
                this.attachShadow({ mode: 'open' }).innerHTML = `
                    <div>
                        <label for="a">Shadow field A</label> <input id="a" />
                        <label for="b">Shadow field B</label> <input id="b" />
                    </div>
                `;
            }
        },
    );
};
