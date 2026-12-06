import * as React from 'react';
import {FormattedMessage} from 'react-intl';
import {Post} from 'mattermost-redux/types/posts';
import {Theme} from 'mattermost-redux/types/preferences';
import {ActionResult} from 'mattermost-redux/types/actions';
import {UserProfile} from 'mattermost-redux/types/users';

import Svgs from 'constants/svgs';
import {ringingPostId, stopRinging, subscribeRing} from 'ring';
import {joinMeeting, meetingLink as buildMeetingLink} from 'utils/meeting';

import {makeStyleFromTheme} from 'mattermost-redux/utils/theme_utils';

export type Props = {
    post?: Post,
    theme: Theme,
    currentUser: UserProfile,
    creatorName: string,
    useMilitaryTime: boolean,
    meetingEmbedded: boolean,
    actions: {
        enrichMeetingJwt: (jwt: string) => Promise<ActionResult>,
        openJitsiMeeting: (post: Post | null, jwt: string | null) => ActionResult,
        setUserStatus: (userId: string, status: string) => Promise<ActionResult>,
    }
}

type State = {
    meetingJwt?: string,
    ringing: boolean,
    muted: boolean,
}

export class PostTypeJitsi extends React.PureComponent<Props, State> {
    constructor(props: Props) {
        super(props);

        this.state = {ringing: this.isRingingHere(), muted: false};
    }

    unsubscribeRing?: () => void;

    componentDidMount() {
        this.unsubscribeRing = subscribeRing(this.updateRinging);
        this.updateRinging();

        const {post} = this.props;
        if (post && post.props.jwt_meeting) {
            this.props.actions.enrichMeetingJwt(post.props.meeting_jwt).then((response: any) => {
                if (response.data) {
                    this.setState({meetingJwt: response.data.jwt});
                }
            });
        }
    }

    componentWillUnmount() {
        if (this.unsubscribeRing) {
            this.unsubscribeRing();
        }
    }

    isRingingHere = (): boolean => {
        const post = this.props.post;
        return Boolean(post && post.id && ringingPostId() === post.id);
    };

    updateRinging = () => {
        const ringing = this.isRingingHere();
        if (ringing !== this.state.ringing) {
            this.setState({ringing});
        }
    };

    // The mute button silences the ring here and in the user's other apps, like the volume button
    // of a phone: the user does not join, and the meeting post stays as it is.
    muteRing = (e: React.MouseEvent) => {
        e.preventDefault();
        stopRinging();
        this.setState({muted: true});
        this.updateRinging();
    };

    renderMuteButton = (style: any): React.ReactNode => {
        if (!this.state.ringing) {
            return null;
        }
        return (
            <FormattedMessage
                id='jitsi.mute-ring'
                defaultMessage='Mute the ring'
            >
                {(...text: React.ReactNode[]) => (
                    <button
                        type='button'
                        className='btn btn-lg btn-tertiary'
                        style={style.muteButton}
                        title={text.join('')}
                        aria-label={text.join('')}
                        onClick={this.muteRing}
                    >
                        <i
                            style={style.muteIcon}
                            dangerouslySetInnerHTML={{__html: Svgs.SPEAKER_OFF}}
                        />
                    </button>
                )}
            </FormattedMessage>
        );
    };

    renderMutedHint = (style: any): React.ReactNode => {
        if (!this.state.muted) {
            return null;
        }
        return (
            <div style={style.mutedHint}>
                <FormattedMessage
                    id='jitsi.ring-muted-hint'
                    defaultMessage='Ring muted. To turn meeting rings off for good: Settings → Jitsi, or send {command}'
                    values={{command: <code>{'/jitsi settings ring false'}</code>}}
                />
            </div>
        );
    };

    // A middle click or the context menu ("Open link", "Copy link") also means the user has seen
    // the meeting, so they stop the ring too. The browser handles the link as usual.
    stopRingOnOtherClick = () => {
        stopRinging();
    };

    openJitsiMeeting = (e: React.MouseEvent) => {
        stopRinging();
        if (!this.props.post) {
            return;
        }
        e.preventDefault();
        joinMeeting(this.props.post, {
            embedded: this.props.meetingEmbedded,
            userId: this.props.currentUser.id,
            username: this.props.currentUser.username,
            enrichedJwt: this.state.meetingJwt,
            openJitsiMeeting: this.props.actions.openJitsiMeeting,
            setUserStatus: this.props.actions.setUserStatus
        });
    };

    getMeetingLink = (post: Post, jwt?: string): string => buildMeetingLink(post, jwt);

    renderUntilDate = (post: Post, style: any): React.ReactNode => {
        const props = post.props;

        if (props.jwt_meeting) {
            const date = new Date(props.jwt_meeting_valid_until * 1000);
            let dateStr = props.jwt_meeting_valid_until;
            if (!isNaN(date.getTime())) {
                dateStr = date.toString();
            }
            return (
                <div style={style.validUntil}>
                    <FormattedMessage
                        id='jitsi.link-valid-until'
                        defaultMessage=' Meeting link valid until: '
                    />
                    <b>{dateStr}</b>
                </div>
            );
        }
        return null;
    };

    render() {
        const style = getStyle(this.props.theme);
        const post = this.props.post;
        if (!post) {
            return null;
        }

        const props = post.props;

        const meetingLink = this.getMeetingLink(post);

        const preText = (
            <FormattedMessage
                id='jitsi.creator-has-started-a-meeting'
                defaultMessage='{creator} has started a meeting'
                values={{creator: this.props.creatorName}}
            />
        );

        let subtitle = (
            <FormattedMessage
                id='jitsi.meeting-id'
                defaultMessage='Meeting ID: '
            />
        );
        if (props.meeting_personal) {
            subtitle = (
                <FormattedMessage
                    id='jitsi.personal-meeting-id'
                    defaultMessage='Personal Meeting ID (PMI): '
                />
            );
        }

        let title = (
            <FormattedMessage
                id='jitsi.default-title'
                defaultMessage='Jitsi Meeting'
            />
        );
        if (props.meeting_topic) {
            title = props.meeting_topic;
        }

        return (
            <div>
                {preText}
                <div style={style.attachment}>
                    <div style={style.content}>
                        <div style={style.container}>
                            <h1 style={style.title}>
                                {title}
                            </h1>
                            <span>
                                {subtitle}
                                <a
                                    target='_blank'
                                    rel='noopener noreferrer'
                                    onClick={this.openJitsiMeeting}
                                    onAuxClick={this.stopRingOnOtherClick}
                                    onContextMenu={this.stopRingOnOtherClick}
                                    href={meetingLink}
                                >
                                    {props.meeting_id}
                                </a>
                            </span>
                            <div>
                                <div style={style.body}>
                                    <div style={style.buttons}>
                                        <a
                                            className='btn btn-lg btn-primary'
                                            style={style.button}
                                            target='_blank'
                                            rel='noopener noreferrer'
                                            onClick={this.openJitsiMeeting}
                                            onAuxClick={this.stopRingOnOtherClick}
                                            onContextMenu={this.stopRingOnOtherClick}
                                            href={meetingLink}
                                        >
                                            <i
                                                style={style.buttonIcon}
                                                dangerouslySetInnerHTML={{__html: Svgs.VIDEO_CAMERA_3}}
                                            />
                                            <FormattedMessage
                                                id='jitsi.join-meeting'
                                                defaultMessage='JOIN MEETING'
                                            />
                                        </a>
                                        {this.renderMuteButton(style)}
                                    </div>
                                    {this.renderMutedHint(style)}
                                    {this.renderUntilDate(post, style)}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        );
    }
}

const getStyle = makeStyleFromTheme((theme) => {
    return {
        attachment: {
            marginLeft: '-20px',
            position: 'relative'
        },
        content: {
            borderRadius: '4px',
            borderStyle: 'solid',
            borderWidth: '1px',
            borderColor: '#BDBDBF',
            margin: '5px 0 5px 20px',
            padding: '2px 5px'
        },
        container: {
            borderLeftStyle: 'solid',
            borderLeftWidth: '4px',
            padding: '10px',
            borderLeftColor: '#89AECB'
        },
        body: {
            overflowX: 'auto',
            overflowY: 'hidden',
            paddingRight: '5px',
            width: '100%'
        },
        title: {
            fontSize: '16px',
            fontWeight: '600',
            height: '22px',
            lineHeight: '18px',
            margin: '5px 0 1px 0',
            padding: '0'
        },
        button: {
            fontFamily: 'Open Sans',
            fontSize: '12px',
            fontWeight: 'bold',
            letterSpacing: '1px',
            lineHeight: '19px',
            marginTop: '12px',
            borderRadius: '4px',
            color: theme.buttonColor
        },
        buttonIcon: {
            paddingRight: '8px',
            fill: theme.buttonColor
        },
        buttons: {
            display: 'flex',
            alignItems: 'stretch',
            gap: '8px'
        },
        muteButton: {
            marginTop: '12px',
            borderRadius: '4px',
            padding: '0 14px',
            display: 'inline-flex',
            alignItems: 'center'
        },
        muteIcon: {
            display: 'inline-flex',
            fill: 'currentColor'
        },
        mutedHint: {
            marginTop: '10px',
            opacity: 0.72
        },
        validUntil: {
            marginTop: '10px'
        }
    };
});
