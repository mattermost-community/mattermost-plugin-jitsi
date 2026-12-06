import * as React from 'react';
import {FormattedMessage} from 'react-intl';
import {ActionResult} from 'mattermost-redux/types/actions';

export type Props = {

    // disableRing is the user's own choice ("/jitsi settings ring false").
    disableRing: boolean,

    // ringOnMeetingStart is what the server decided: off also when an admin turned the ring off
    // for everyone or listed this user in JitsiRingExcludedUsers.
    ringOnMeetingStart: boolean,
    actions: {
        saveRingSetting: (disableRing: boolean) => Promise<ActionResult>,
    },
};

type State = {
    editing: boolean,
    draftOn: boolean,
    saving: boolean,
    error: boolean,
};

// RingSettings is the ring section of the plugin tab in Settings, the same choice as
// "/jitsi settings ring true|false", laid out like the built-in settings (collapsed row with Edit,
// expanded radio buttons with Save and Cancel).
export class RingSettings extends React.PureComponent<Props, State> {
    constructor(props: Props) {
        super(props);
        this.state = {editing: false, draftOn: !props.disableRing, saving: false, error: false};
    }

    // turnedOffByAdmin: the user has not turned the ring off, the server still keeps it silent.
    turnedOffByAdmin(): boolean {
        return !this.props.disableRing && !this.props.ringOnMeetingStart;
    }

    edit = () => {
        if (this.turnedOffByAdmin()) {
            return;
        }
        this.setState({editing: true, draftOn: !this.props.disableRing, error: false});
    };

    cancel = () => {
        this.setState({editing: false, error: false});
    };

    save = async () => {
        this.setState({saving: true, error: false});
        const result: any = await this.props.actions.saveRingSetting(!this.state.draftOn);
        if (result && result.error) {
            this.setState({saving: false, error: true});
            return;
        }
        this.setState({saving: false, editing: false});
    };

    renderTitle() {
        return (
            <FormattedMessage
                id='jitsi.settings.ring.title'
                defaultMessage='Ring when someone starts a meeting'
            />
        );
    }

    renderValue() {
        if (this.turnedOffByAdmin()) {
            return (
                <FormattedMessage
                    id='jitsi.settings.ring.off-by-admin'
                    defaultMessage='Off: turned off by the system admin'
                />
            );
        }
        return this.props.disableRing ? (
            <FormattedMessage
                id='jitsi.settings.ring.off'
                defaultMessage='Off'
            />
        ) : (
            <FormattedMessage
                id='jitsi.settings.ring.on'
                defaultMessage='On'
            />
        );
    }

    renderRadio(on: boolean, label: React.ReactNode) {
        return (
            <div className='radio'>
                <label>
                    <input
                        type='radio'
                        name='jitsiRing'
                        checked={this.state.draftOn === on}
                        onChange={() => this.setState({draftOn: on})}
                    />
                    {label}
                </label>
                <br/>
            </div>
        );
    }

    render() {
        if (!this.state.editing) {
            const disabled = this.turnedOffByAdmin();
            return (
                <div
                    className={'section-min' + (disabled ? ' isDisabled' : '')}
                    onClick={this.edit}
                >
                    <div className='section-min__header'>
                        <h4 className='section-min__title'>{this.renderTitle()}</h4>
                        {disabled ? null : (
                            <button
                                className='color--link style--none section-min__edit'
                                onClick={this.edit}
                                aria-expanded={false}
                            >
                                <i className='icon icon-pencil-outline'/>
                                <FormattedMessage
                                    id='jitsi.settings.edit'
                                    defaultMessage='Edit'
                                />
                            </button>
                        )}
                    </div>
                    <div className='section-min__describe'>{this.renderValue()}</div>
                </div>
            );
        }

        return (
            <section className='section-max form-horizontal'>
                <h4 className='col-sm-12 section-title'>{this.renderTitle()}</h4>
                <div className='sectionContent col-sm-10 col-sm-offset-2'>
                    <div className='setting-list'>
                        <div className='setting-list-item'>
                            <fieldset>
                                {this.renderRadio(true, (
                                    <FormattedMessage
                                        id='jitsi.settings.ring.on'
                                        defaultMessage='On'
                                    />
                                ))}
                                {this.renderRadio(false, (
                                    <FormattedMessage
                                        id='jitsi.settings.ring.off'
                                        defaultMessage='Off'
                                    />
                                ))}
                            </fieldset>
                            <div className='setting-list__hint'>
                                <FormattedMessage
                                    id='jitsi.settings.ring.hint'
                                    defaultMessage='A ringtone in direct and group messages and small channels, a short chime in larger ones. To silence a single ring, use the mute button next to Join Meeting. The same as /jitsi settings ring true|false.'
                                />
                            </div>
                        </div>
                        <div className='setting-list-item'>
                            <hr/>
                            {this.state.error ? (
                                <div
                                    role='alert'
                                    className='has-error'
                                >
                                    <FormattedMessage
                                        id='jitsi.settings.save-error'
                                        defaultMessage='Could not save the setting, please try again.'
                                    />
                                </div>
                            ) : null}
                            <button
                                className='btn btn-primary'
                                disabled={this.state.saving}
                                onClick={this.save}
                            >
                                <FormattedMessage
                                    id='jitsi.settings.save'
                                    defaultMessage='Save'
                                />
                            </button>
                            <button
                                className='btn btn-tertiary'
                                onClick={this.cancel}
                            >
                                <FormattedMessage
                                    id='jitsi.settings.cancel'
                                    defaultMessage='Cancel'
                                />
                            </button>
                        </div>
                    </div>
                </div>
            </section>
        );
    }
}
