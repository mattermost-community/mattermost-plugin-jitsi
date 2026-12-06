import {connect} from 'react-redux';
import {bindActionCreators, Dispatch, ActionCreatorsMapObject} from 'redux';

import {getTheme} from 'mattermost-redux/selectors/entities/preferences';
import {getCurrentTeam} from 'mattermost-redux/selectors/entities/teams';
import {getCurrentUser} from 'mattermost-redux/selectors/entities/users';
import {GenericAction, ActionFunc} from 'mattermost-redux/types/actions';

import {GlobalState, plugin} from 'types';
import {enrichMeetingJwt, openJitsiMeeting, setUserStatus} from 'actions';
import manifest from 'manifest';
import {RingInfo} from 'ring';
import {displayUsernameForUser} from 'utils/user_utils';

import {RingNotice} from './ring_notice';

function mapStateToProps(state: GlobalState) {
    const team = getCurrentTeam(state);
    const user = getCurrentUser(state);
    const config = state[`plugins-${manifest.id}` as plugin].config;
    return {
        userId: (user && user.id) || '',
        username: (user && user.username) || '',
        meetingEmbedded: Boolean(config && config.embedded),
        theme: getTheme(state),
        teamName: (team && team.name) || '',
        names: (ring: RingInfo) => {
            const creator = state.entities.users.profiles[ring.userId];
            const channel = state.entities.channels.channels[ring.channelId];
            const direct = !channel || channel.type === 'D' || channel.type === 'G';
            return {
                creatorName: creator ? displayUsernameForUser(creator, state.entities.general.config) : '',
                channelName: direct ? '' : channel.display_name
            };
        }
    };
}

function mapDispatchToProps(dispatch: Dispatch<GenericAction>) {
    return {
        actions: bindActionCreators<ActionCreatorsMapObject<ActionFunc>, any>({
            enrichMeetingJwt,
            openJitsiMeeting,
            setUserStatus
        }, dispatch)
    };
}

export default connect(mapStateToProps, mapDispatchToProps)(RingNotice);
