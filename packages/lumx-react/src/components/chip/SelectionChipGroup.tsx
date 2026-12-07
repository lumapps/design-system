import React from 'react';

import { CLASSNAME as CHIP_CLASSNAME } from '@lumx/core/js/components/Chip';
import {
    SelectionChipGroup as UI,
    CLASSNAME,
    COMPONENT_NAME,
    type SelectionChipGroupProps as UIProps,
} from '@lumx/core/js/components/Chip/SelectionChipGroup';
import { setupSelectionChipGroupEvents } from '@lumx/core/js/components/Chip/setupSelectionChipGroupEvents';
import type { GenericProps, HasAriaDisabled, HasDisabled } from '@lumx/core/js/types';
import { ReactToJSX } from '@lumx/react/utils/type/ReactToJSX';
import { useDisableStateProps } from '@lumx/react/utils/disabled/useDisableStateProps';

import { Chip } from './Chip';
import { ChipGroup } from './ChipGroup';
import { Icon } from '../icon';
import { Text } from '../text';
import { Tooltip } from '../tooltip';
import { isComponentType } from '../../utils/type/isComponentType';
import { useRovingTabIndexContainer } from '../../hooks/useRovingTabIndexContainer';

/**
 * Defines the props of the component.
 */
export interface SelectionChipGroupProps<O>
    extends GenericProps,
        HasDisabled,
        HasAriaDisabled,
        ReactToJSX<UIProps<O>> {
    /** Callback on option array selected */
    onChange?(newValue?: O[]): void;
    /** Input ref to restore focus */
    inputRef?: React.RefObject<HTMLInputElement>;
    /** Customize how chips should render (return a <Chip> element to override chip props) */
    renderChip?: (option: O) => React.ReactNode;
}

/**
 * SelectionChipGroup component.
 *
 * @param  props Component props.
 * @return React element.
 */
export const SelectionChipGroup = <O,>(props: SelectionChipGroupProps<O>) => {
    const {
        onChange,
        value,
        getOptionId,
        getOptionName,
        inputRef,
        renderChip,
        getChipProps: getChipPropsProp,
        theme,
        isDisabled,
        disabled,
        'aria-disabled': ariaDisabled,
        label,
        chipRemoveLabel,
        ...forwardedProps
    } = props;
    const { isAnyDisabled } = useDisableStateProps(props);
    const [container, setContainer] = React.useState<HTMLDivElement | null>(null);

    // Store latest values in refs so the event handlers always access current state.
    const valueRef = React.useRef(value);
    valueRef.current = value;
    const onChangeRef = React.useRef(onChange);
    onChangeRef.current = onChange;

    // Attach event listeners. Re-runs when the container mounts/unmounts, inputRef or getOptionId change.
    React.useEffect(() => {
        return setupSelectionChipGroupEvents({
            getContainer: () => container,
            getInput: () => inputRef?.current,
            onChange: (newValue) => onChangeRef.current?.(newValue),
            getValue: () => valueRef.current,
            getOptionId,
        });
    }, [container, inputRef, getOptionId]);

    useRovingTabIndexContainer({
        containerRef: container,
        itemSelector: `.${CHIP_CLASSNAME}`,
        itemDisabledSelector: `.${CHIP_CLASSNAME}[aria-disabled="true"]`,
    });

    // Merge getChipProps and renderChip: getChipProps provides base props, renderChip overrides them,
    // and the core JSX template props take final priority (applied in the core component).
    const getChipProps = (option: O) => {
        const chipProps = getChipPropsProp?.(option) || {};
        let renderChipProps: Record<string, any> = {};
        if (renderChip) {
            const customChip = renderChip(option);
            if (isComponentType(Chip)(customChip)) {
                renderChipProps = customChip.props || {};
            }
        }
        // Filter out undefined values from renderChipProps so they don't override chipProps
        const definedRenderChipProps = Object.fromEntries(
            Object.entries(renderChipProps).filter(([, v]) => v !== undefined),
        );
        return { ...chipProps, ...definedRenderChipProps };
    };

    return UI(
        {
            ...forwardedProps,
            value,
            getOptionId,
            getOptionName,
            theme,
            isDisabled: isAnyDisabled,
            label,
            chipRemoveLabel,
            getChipProps,
            ref: setContainer,
        },
        { Chip, ChipGroup, Icon, Text, Tooltip },
    );
};
SelectionChipGroup.displayName = COMPONENT_NAME;
SelectionChipGroup.className = CLASSNAME;
