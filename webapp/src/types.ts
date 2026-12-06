import {GlobalState as ReduxGlobalState} from 'mattermost-redux/types/store';
import {Post} from 'mattermost-redux/types/posts';

export type Config = {
    TeammateNameDisplay?: string
}

export type GlobalState = ReduxGlobalState & {
    'plugins-jitsi': {
        openMeeting: Post | null,
        openMeetingJwt: string | null,
        config: {
            embedded?: boolean,
            // eslint-disable-next-line camelcase
            naming_scheme?: 'ask' | 'words' | 'mattermost' | 'uuid',
            // eslint-disable-next-line camelcase
            show_prejoin_page: boolean,
            // eslint-disable-next-line camelcase
            disable_ring?: boolean,
            // eslint-disable-next-line camelcase
            ring_on_meeting_start?: boolean
        }
    }
}

export type plugin = 'plugins-jitsi'
