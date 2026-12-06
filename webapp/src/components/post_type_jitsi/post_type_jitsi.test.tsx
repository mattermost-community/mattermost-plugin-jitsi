import * as React from 'react';
import {jest, describe, expect, it} from '@jest/globals';
import {shallow} from 'enzyme';
import {FormattedMessage} from 'react-intl';

import {Post} from 'mattermost-redux/types/posts';

import {setActiveRinger, Ringer} from 'ring';

import {PostTypeJitsi} from './post_type_jitsi';
import Constants from 'mattermost-redux/constants/general';

const openNothing = () => null;

describe('PostTypeJitsi', () => {
    const basePost: Post = {
        id: 'test',
        create_at: 100,
        update_at: 100,
        edit_at: 100,
        delete_at: 100,
        message: 'test-message',
        is_pinned: false,
        user_id: 'test-user-id',
        channel_id: 'test-channel-id',
        root_id: '',
        parent_id: '',
        original_id: '',
        type: 'custom_jitsi',
        hashtags: '',
        pending_post_id: '',
        reply_count: 0,
        metadata: {
            embeds: [],
            emojis: [],
            files: [],
            images: {},
            reactions: []
        },
        props: {
            jwt_meeting_valid_until: 123,
            meeting_link: 'http://test-meeting-link/test',
            jwt_meeting: true,
            meeting_jwt: 'xxxxxxxxxxxx',
            meeting_topic: 'Test topic',
            meeting_id: 'test',
            meeting_personal: false
        }
    };

    const actions = {
        enrichMeetingJwt: jest.fn().mockImplementation(() => Promise.resolve({data: {jwt: 'test-enriched-jwt'}})),
        openJitsiMeeting: jest.fn(),
        setUserStatus: jest.fn().mockImplementation(() => Promise.resolve({data: {user_id: 'test-user-id', status: Constants.DND}}))
    };

    const theme = {
        buttonColor: '#fabada'
    };

    const defaultProps = {
        post: basePost,
        theme,
        creatorName: 'test',
        currentUser: {
            first_name: 'First',
            last_name: 'Last',
            username: 'firstLast'
        },
        useMilitaryTime: false,
        meetingEmbedded: false,
        actions
    };

    it('should render null if the post type is null', () => {
        defaultProps.actions.enrichMeetingJwt.mockClear();
        const props = {...defaultProps};
        delete props.post;
        const wrapper = shallow(
            <PostTypeJitsi {...props}/>
        );
        expect(wrapper).toMatchSnapshot();
        expect(defaultProps.actions.enrichMeetingJwt).not.toBeCalled();
    });

    it('should render a post if the post type is not null, and should try to enrich the token', () => {
        defaultProps.actions.enrichMeetingJwt.mockClear();
        const wrapper = shallow(
            <PostTypeJitsi {...defaultProps}/>
        );
        expect(defaultProps.actions.enrichMeetingJwt).toBeCalled();
        expect(wrapper).toMatchSnapshot();
    });

    it('should render a post without token if there is no jwt token, and shouldn\'t try to enrich the token', () => {
        defaultProps.actions.enrichMeetingJwt.mockClear();
        const props = {
            ...defaultProps,
            post: {
                ...defaultProps.post,
                props: {
                    ...defaultProps.post.props,
                    jwt_meeting: false
                }
            }
        };

        const wrapper = shallow(
            <PostTypeJitsi {...props}/>
        );
        expect(wrapper).toMatchSnapshot();
        expect(defaultProps.actions.enrichMeetingJwt).not.toBeCalled();
    });

    it('should render the default topic if the topic is empty', () => {
        const props = {
            ...defaultProps,
            post: {
                ...defaultProps.post,
                props: {
                    ...defaultProps.post.props,
                    meeting_topic: null
                }
            }
        };

        const wrapper = shallow(
            <PostTypeJitsi {...props}/>
        );
        expect(wrapper.find('h1')).toMatchSnapshot();
    });

    it('should render the a different subtitle if the meeting is personal', () => {
        const props = {
            ...defaultProps,
            post: {
                ...defaultProps.post,
                props: {
                    ...defaultProps.post.props,
                    meeting_personal: true
                }
            }
        };

        const wrapper = shallow(
            <PostTypeJitsi {...props}/>
        );
        expect(wrapper).toMatchSnapshot();
    });

    it('should prevent the default link behavior and call the action to open jitsi if embedded is true', () => {
        defaultProps.actions.openJitsiMeeting.mockClear();
        const props = {
            ...defaultProps,
            meetingEmbedded: true
        };

        const wrapper = shallow(<PostTypeJitsi {...props}/>);
        const event = {preventDefault: jest.fn()};
        wrapper.find('a.btn-primary').simulate('click', event);
        expect(defaultProps.actions.openJitsiMeeting).toBeCalled();
        expect(event.preventDefault).toBeCalled();
    });

    it('should open jitsi in a new window with the user display name and not call the action if embedded is false', () => {
        defaultProps.actions.openJitsiMeeting.mockClear();
        const open = jest.spyOn(window, 'open').mockImplementation(openNothing);
        const props = {
            ...defaultProps,
            meetingEmbedded: false
        };

        const wrapper = shallow(<PostTypeJitsi {...props}/>);
        const event = {preventDefault: jest.fn()};
        wrapper.find('a.btn-primary').simulate('click', event);
        expect(defaultProps.actions.openJitsiMeeting).not.toBeCalled();
        expect(event.preventDefault).toBeCalled();
        expect(open).toBeCalledWith(
            'http://test-meeting-link/test?jwt=xxxxxxxxxxxx#config.callDisplayName=%22Test%20topic%22&userInfo.displayName=%22firstLast%22',
            '_blank',
            'noopener,noreferrer'
        );
        open.mockRestore();
    });

    it('should stop the ring on a middle click or the context menu without changing the link behavior', () => {
        for (const eventName of ['auxclick', 'contextmenu']) {
            const stop = jest.fn();
            const notify = jest.fn();
            setActiveRinger({stop, ringingPostId: () => null} as unknown as Ringer, notify);
            const wrapper = shallow(<PostTypeJitsi {...defaultProps}/>);
            const links = wrapper.find('a');
            for (let i = 0; i < links.length; i++) {
                const event = {preventDefault: jest.fn()};
                links.at(i).simulate(eventName, event);
                expect(event.preventDefault).not.toBeCalled();
            }
            expect(stop).toHaveBeenCalledTimes(links.length);
            expect(notify).toHaveBeenCalledTimes(links.length);
            setActiveRinger(null);
        }
    });

    it('should show the mute button only while this meeting rings and stop the ring without joining', () => {
        let ringing: string | null = 'other-post';
        const stop = jest.fn(() => {
            ringing = null;
        });
        const notify = jest.fn();
        setActiveRinger({stop, ringingPostId: () => ringing} as unknown as Ringer, notify);
        const muteMessage = (w: any) => w.find(FormattedMessage).filterWhere((m: any) => m.prop('id') === 'jitsi.mute-ring');

        let wrapper = shallow(<PostTypeJitsi {...defaultProps}/>);
        expect(muteMessage(wrapper).exists()).toBe(false);

        ringing = 'test';
        wrapper = shallow(<PostTypeJitsi {...defaultProps}/>);
        const button = muteMessage(wrapper).renderProp('children')('Mute the ring');
        expect(button.find('button').prop('title')).toBe('Mute the ring');
        const event = {preventDefault: jest.fn()};
        button.find('button').simulate('click', event);
        expect(stop).toHaveBeenCalledTimes(1);
        expect(notify).toHaveBeenCalledTimes(1);
        expect(actions.openJitsiMeeting).not.toBeCalled();

        wrapper.update();
        expect(muteMessage(wrapper).exists()).toBe(false);
        expect(wrapper.find(FormattedMessage).filterWhere((m: any) => m.prop('id') === 'jitsi.ring-muted-hint').exists()).toBe(true);
        setActiveRinger(null);
    });

    it('should not put the user display name in the link that can be copied', () => {
        const wrapper = shallow(<PostTypeJitsi {...defaultProps}/>);
        const links = wrapper.find('a');
        expect(links.length).toBeGreaterThan(0);
        for (let i = 0; i < links.length; i++) {
            expect(links.at(i).prop('href')).not.toContain('userInfo.displayName');
        }
    });
});
