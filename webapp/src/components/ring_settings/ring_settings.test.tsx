import * as React from 'react';
import {jest, describe, expect, it} from '@jest/globals';
import {shallow} from 'enzyme';

import {RingSettings} from './ring_settings';

function setup(disableRing: boolean, ringOnMeetingStart: boolean, result: any = {data: {}}) {
    const saveRingSetting = jest.fn(() => Promise.resolve(result));
    const wrapper = shallow(
        <RingSettings
            disableRing={disableRing}
            ringOnMeetingStart={ringOnMeetingStart}
            actions={{saveRingSetting} as any}
        />
    );
    return {wrapper, saveRingSetting};
}

function describedAs(wrapper: any): string {
    return wrapper.find('.section-min__describe').find('FormattedMessage').prop('id');
}

describe('RingSettings', () => {
    it('shows the user\'s choice', () => {
        expect(describedAs(setup(false, true).wrapper)).toBe('jitsi.settings.ring.on');
        expect(describedAs(setup(true, false).wrapper)).toBe('jitsi.settings.ring.off');
    });

    it('says when the admin keeps the ring off and does not offer to edit', () => {
        const {wrapper} = setup(false, false);
        expect(describedAs(wrapper)).toBe('jitsi.settings.ring.off-by-admin');
        expect(wrapper.find('.section-min__edit').exists()).toBe(false);
        wrapper.find('.section-min').simulate('click');
        expect(wrapper.find('.section-max').exists()).toBe(false);
    });

    it('turns the ring off and back to the collapsed row', async () => {
        const {wrapper, saveRingSetting} = setup(false, true);
        wrapper.find('.section-min__edit').simulate('click');
        expect(wrapper.find('input[type="radio"]').at(0).prop('checked')).toBe(true);
        wrapper.find('input[type="radio"]').at(1).simulate('change');
        wrapper.find('button.btn-primary').simulate('click');
        await Promise.resolve();
        await Promise.resolve();
        expect(saveRingSetting).toHaveBeenCalledWith(true);
        expect(wrapper.find('.section-max').exists()).toBe(false);
    });

    it('keeps the form open and shows an error when saving fails', async () => {
        const {wrapper} = setup(true, false, {error: new Error('500')});
        wrapper.find('.section-min').simulate('click');
        wrapper.find('input[type="radio"]').at(0).simulate('change');
        wrapper.find('button.btn-primary').simulate('click');
        await Promise.resolve();
        await Promise.resolve();
        expect(wrapper.find('.section-max').exists()).toBe(true);
        expect(wrapper.find('[role="alert"]').exists()).toBe(true);
    });

    it('cancels without saving', () => {
        const {wrapper, saveRingSetting} = setup(false, true);
        wrapper.find('.section-min').simulate('click');
        wrapper.find('button.btn-tertiary').simulate('click');
        expect(wrapper.find('.section-max').exists()).toBe(false);
        expect(saveRingSetting).not.toBeCalled();
    });
});
