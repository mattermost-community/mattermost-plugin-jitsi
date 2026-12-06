// Copyright (c) 2017-present Mattermost, Inc. All Rights Reserved.
// See License.txt for license information.

import * as React from 'react';

import {Channel} from 'mattermost-redux/types/channels';
import {Post} from 'mattermost-redux/types/posts';
import {getConfig} from 'mattermost-redux/selectors/entities/general';
import {GlobalState} from 'mattermost-redux/types/store';

import Icon from './components/icon';
import PostTypeJitsi from './components/post_type_jitsi';
import I18nProvider from './components/i18n_provider';
import RootPortal from './components/root_portal';
import RingNotice from './components/ring_notice';
import RingSettings from './components/ring_settings';
import reducer from './reducers';
import {startMeeting, loadConfig} from './actions';
import manifest from './manifest';
import Client from './client';
import {Ringer, setActiveRinger} from './ring';

class PluginClass {
    rootPortal?: RootPortal;
    ringer?: Ringer;

    initialize(registry: any, store: any) {
        const {id: pluginId} = manifest;
        if ((window as any).JitsiMeetExternalAPI) {
            this.rootPortal = new RootPortal(registry, store);
            if (this.rootPortal) {
                this.rootPortal.render();
            }
        } else {
            const script = document.createElement('script');
            script.type = 'text/javascript';
            script.onload = () => {
                this.rootPortal = new RootPortal(registry, store);
                if (this.rootPortal) {
                    this.rootPortal.render();
                }
            };
            script.src = `${(window as any).basename}/plugins/${pluginId}/jitsi_meet_external_api.js`;
            document.head.appendChild(script);
        }
        registry.registerReducer(reducer);

        const action = (channel: Channel) => {
            store.dispatch(startMeeting(channel.id));
        };
        const helpText = 'Start Jitsi Meeting';

        // Channel header icon
        registry.registerChannelHeaderButtonAction(<Icon/>, action, helpText);

        // App Bar icon
        if (registry.registerAppBarComponent) {
            const config = getConfig(store.getState());
            const siteUrl = (config && config.SiteURL) || '';
            const iconURL = `${siteUrl}/plugins/${pluginId}/public/app-bar-icon.png`;
            registry.registerAppBarComponent(iconURL, action, helpText);
        }

        Client.setServerRoute(getServerRoute(store.getState()));

        // Settings → Jitsi: the user's ring choice, the same as "/jitsi settings ring" (Mattermost 9.11+).
        if (registry.registerUserSettings) {
            const config = getConfig(store.getState());
            registry.registerUserSettings({
                id: pluginId,
                uiName: manifest.name,
                icon: `${(config && config.SiteURL) || ''}/plugins/${pluginId}/public/app-bar-icon.png`,
                sections: [{
                    title: 'ring',
                    component: () => (<I18nProvider><RingSettings/></I18nProvider>)
                }]
            });
        }
        registry.registerPostTypeComponent('custom_jitsi', (props: { post: Post }) => (
            <I18nProvider><PostTypeJitsi post={props.post}/></I18nProvider>));
        registry.registerWebSocketEventHandler('custom_jitsi_config_update', () => store.dispatch(loadConfig()));
        store.dispatch(loadConfig());

        this.initializeRinger(registry, store);
    }

    initializeRinger(registry: any, store: any) {
        const ringer = new Ringer({getState: store.getState});
        this.ringer = ringer;
        setActiveRinger(ringer, () => {
            Client.stopRing().catch(() => {
                // other apps stop by the ring duration anyway
            });
        });
        registry.registerRootComponent(() => (<I18nProvider><RingNotice/></I18nProvider>));
        registry.registerWebSocketEventHandler('posted', ringer.handlePosted);
        registry.registerWebSocketEventHandler(`custom_${manifest.id}_ring_stop`, ringer.stop);
        window.addEventListener('pointerdown', ringer.unlock, true);
        window.addEventListener('keydown', ringer.unlock, true);
    }

    uninitialize() {
        if (this.ringer) {
            this.ringer.stop();
            window.removeEventListener('pointerdown', this.ringer.unlock, true);
            window.removeEventListener('keydown', this.ringer.unlock, true);
            setActiveRinger(null);
        }
        if (this.rootPortal) {
            this.rootPortal.cleanup();
        }
    }
}

(global as any).window.registerPlugin('jitsi', new PluginClass());

function getServerRoute(state: GlobalState) {
    const config = getConfig(state);
    let basePath = '';
    if (config && config.SiteURL) {
        basePath = config.SiteURL;
        if (basePath && basePath[basePath.length - 1] === '/') {
            basePath = basePath.substr(0, basePath.length - 1);
        }
    }
    return basePath;
}
