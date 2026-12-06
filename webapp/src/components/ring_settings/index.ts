import {connect} from 'react-redux';
import {bindActionCreators, Dispatch, ActionCreatorsMapObject} from 'redux';

import {GenericAction, ActionFunc} from 'mattermost-redux/types/actions';

import {GlobalState, plugin} from 'types';
import {saveRingSetting} from 'actions';
import manifest from 'manifest';

import {RingSettings} from './ring_settings';

function mapStateToProps(state: GlobalState) {
    const config = state[`plugins-${manifest.id}` as plugin].config || {};
    return {
        disableRing: Boolean(config.disable_ring),
        ringOnMeetingStart: Boolean(config.ring_on_meeting_start)
    };
}

function mapDispatchToProps(dispatch: Dispatch<GenericAction>) {
    return {
        actions: bindActionCreators<ActionCreatorsMapObject<ActionFunc>, any>({saveRingSetting}, dispatch)
    };
}

export default connect(mapStateToProps, mapDispatchToProps)(RingSettings);
