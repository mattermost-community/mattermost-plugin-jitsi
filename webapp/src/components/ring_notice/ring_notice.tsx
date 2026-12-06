import * as React from 'react';
import {FormattedMessage} from 'react-intl';
import {Theme} from 'mattermost-redux/types/preferences';
import {Post} from 'mattermost-redux/types/posts';
import {ActionResult} from 'mattermost-redux/types/actions';
import {makeStyleFromTheme, changeOpacity} from 'mattermost-redux/utils/theme_utils';

import Svgs from 'constants/svgs';
import {currentRing, RingInfo, stopRinging, subscribeRing} from 'ring';
import {joinMeeting} from 'utils/meeting';

export type Names = {
    creatorName: string,
    channelName: string, // empty for direct and group messages
};

export type Props = {
    theme: Theme,
    teamName: string,

    // names resolves the caller and the channel of the ringing meeting from the store.
    names: (ring: RingInfo) => Names,
    navigate?: (path: string) => void,
    userId: string,
    username: string,
    meetingEmbedded: boolean,
    actions: {
        enrichMeetingJwt: (jwt: string) => Promise<ActionResult>,
        openJitsiMeeting: (post: Post | null, jwt: string | null) => ActionResult,
        setUserStatus: (userId: string, status: string) => Promise<ActionResult>,
    },
};

type State = {
    ring: RingInfo | null,

    // The user's own JWT for the ringing meeting, fetched as soon as it rings: the browser lets a
    // click open a window only right away, not after waiting for the server.
    enriched?: {postId: string, jwt: string},
};

function defaultNavigate(path: string) {
    const w = window as any;
    if (w.WebappUtils && w.WebappUtils.browserHistory) {
        w.WebappUtils.browserHistory.push(path);
    } else {
        window.location.assign((w.basename || '') + path);
    }
}

// RingNotice floats over any screen while a meeting rings, so the user who hears the ring finds the
// meeting (it may be in another channel or team) or mutes the ring without looking for the post.
export class RingNotice extends React.PureComponent<Props, State> {
    unsubscribe?: () => void;

    constructor(props: Props) {
        super(props);
        this.state = {ring: null}; // componentDidMount picks up a ring already playing
    }

    componentDidMount() {
        this.unsubscribe = subscribeRing(this.update);
        this.update();
    }

    componentWillUnmount() {
        if (this.unsubscribe) {
            this.unsubscribe();
        }
    }

    update = () => {
        const ring = currentRing();
        const previous = this.state.ring;
        this.setState({ring});
        if (ring && ring.post && (!previous || previous.postId !== ring.postId)) {
            this.fetchJwt(ring);
        }
    };

    fetchJwt(ring: RingInfo) {
        const post = ring.post;
        if (!post || !post.props || !post.props.jwt_meeting || !post.props.meeting_jwt) {
            return;
        }
        this.props.actions.enrichMeetingJwt(post.props.meeting_jwt).then((response: any) => {
            if (response && response.data && response.data.jwt) {
                this.setState({enriched: {postId: ring.postId, jwt: response.data.jwt}});
            }
        }, () => null);
    }

    join = () => {
        const ring = this.state.ring;
        stopRinging();
        this.update();
        if (!ring || !ring.post) {
            return;
        }
        const enriched = this.state.enriched;
        joinMeeting(ring.post as Post, {
            embedded: this.props.meetingEmbedded,
            userId: this.props.userId,
            username: this.props.username,
            enrichedJwt: enriched && enriched.postId === ring.postId ? enriched.jwt : undefined, // eslint-disable-line no-undefined
            openJitsiMeeting: this.props.actions.openJitsiMeeting,
            setUserStatus: this.props.actions.setUserStatus
        });
    };

    // Going to the meeting does not stop the ring: the post there has Join Meeting and mute.
    goToMeeting = () => {
        const ring = this.state.ring;
        if (!ring || !ring.postId) {
            return;
        }
        (this.props.navigate || defaultNavigate)(`/${this.props.teamName}/pl/${ring.postId}`);
    };

    mute = () => {
        stopRinging();
        this.update();
    };

    render() {
        const ring = this.state.ring;
        if (!ring) {
            return null;
        }
        const style = getStyle(this.props.theme);
        const {creatorName, channelName} = this.props.names(ring);

        return (
            <div
                style={style.notice}
                role='alert'
            >
                <i
                    style={style.icon}
                    dangerouslySetInnerHTML={{__html: Svgs.VIDEO_CAMERA_3}}
                />
                <div style={style.text}>
                    <div style={style.title}>
                        <FormattedMessage
                            id='jitsi.ring-notice'
                            defaultMessage='{creator} is calling you to a meeting'
                            values={{creator: creatorName}}
                        />
                    </div>
                    <div style={style.details}>
                        {ring.topic}
                        {channelName ? ` · ${channelName}` : ''}
                    </div>
                </div>
                {ring.post && ring.post.props && ring.post.props.meeting_link ? (
                    <button
                        type='button'
                        className='btn btn-sm btn-primary'
                        style={style.goButton}
                        onClick={this.join}
                    >
                        <FormattedMessage
                            id='jitsi.ring-join'
                            defaultMessage='Join'
                        />
                    </button>
                ) : null}
                <button
                    type='button'
                    className='btn btn-sm btn-tertiary'
                    style={style.goButton}
                    onClick={this.goToMeeting}
                >
                    <FormattedMessage
                        id='jitsi.ring-go-to-meeting'
                        defaultMessage='Go to meeting'
                    />
                </button>
                <FormattedMessage
                    id='jitsi.mute-ring'
                    defaultMessage='Mute the ring'
                >
                    {(...text: React.ReactNode[]) => (
                        <button
                            type='button'
                            className='btn btn-sm btn-tertiary'
                            style={style.muteButton}
                            title={text.join('')}
                            aria-label={text.join('')}
                            onClick={this.mute}
                        >
                            <i
                                style={style.muteIcon}
                                dangerouslySetInnerHTML={{__html: Svgs.SPEAKER_OFF}}
                            />
                        </button>
                    )}
                </FormattedMessage>
            </div>
        );
    }
}

const getStyle = makeStyleFromTheme((theme) => {
    return {
        notice: {
            position: 'fixed',
            top: '56px',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 1040,
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            maxWidth: 'calc(100vw - 32px)',
            padding: '10px 12px 10px 16px',
            borderRadius: '8px',
            border: `1px solid ${changeOpacity(theme.centerChannelColor, 0.16)}`,
            borderLeft: `4px solid ${theme.buttonBg}`,
            background: theme.centerChannelBg,
            color: theme.centerChannelColor,
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.24)'
        },
        icon: {
            display: 'inline-flex',
            fill: theme.buttonBg
        },
        text: {
            minWidth: 0
        },
        title: {
            fontWeight: 600,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis'
        },
        details: {
            fontSize: '12px',
            opacity: 0.72,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis'
        },
        goButton: {
            whiteSpace: 'nowrap'
        },
        muteButton: {
            display: 'inline-flex',
            alignItems: 'center',
            padding: '0 10px'
        },
        muteIcon: {
            display: 'inline-flex',
            fill: 'currentColor'
        }
    };
});
