import {Post} from 'mattermost-redux/types/posts';
import Constants from 'mattermost-redux/constants/general';

// meetingLink returns the link to the meeting of a Jitsi post, with the given JWT or the meeting JWT.
export function meetingLink(post: Post, jwt?: string): string {
    const props = post.props;
    let link = props.meeting_link;
    if (jwt) {
        link += '?jwt=' + encodeURIComponent(jwt);
    } else if (props.jwt_meeting) {
        link += '?jwt=' + encodeURIComponent(props.meeting_jwt);
    }
    link += `#config.callDisplayName=${encodeURIComponent(`"${props.meeting_topic || props.default_meeting_topic}"`)}`;
    return link;
}

export type JoinOptions = {
    embedded: boolean,
    userId: string,
    username: string,

    // enrichedJwt is the user's own JWT for the meeting, if the server gave one.
    enrichedJwt?: string,
    openJitsiMeeting: (post: Post | null, jwt: string | null) => any,
    setUserStatus: (userId: string, status: string) => any,
};

// joinMeeting opens the meeting the way Join Meeting does: embedded in Mattermost or in a new window.
// The display name is added only when the current user opens the meeting, so the link that people
// copy from the post and share does not carry the copier's name.
export function joinMeeting(post: Post, options: JoinOptions) {
    if (options.embedded) {
        // could be improved by using an enum in the future for the status
        options.setUserStatus(options.userId, Constants.DND);
        options.openJitsiMeeting(post, options.enrichedJwt || post.props.meeting_jwt || null);
        return;
    }
    if (options.enrichedJwt) {
        // The enriched JWT already carries the user's name and avatar.
        window.open(meetingLink(post, options.enrichedJwt), '_blank', 'noopener,noreferrer');
        return;
    }
    const displayName = `&userInfo.displayName=${encodeURIComponent(`"${options.username}"`)}`;
    window.open(meetingLink(post) + displayName, '_blank', 'noopener,noreferrer');
}
