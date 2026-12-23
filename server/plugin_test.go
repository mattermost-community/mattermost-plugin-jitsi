package main

import (
	"crypto/rand"
	"crypto/rsa"
	"encoding/json"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/cristalhq/jwt/v2"
	"github.com/mattermost/mattermost/server/public/model"
	"github.com/mattermost/mattermost/server/public/plugin/plugintest"
	"github.com/mattermost/mattermost/server/public/pluginapi/i18n"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/require"
)

func testPrivateKey(t *testing.T) *rsa.PrivateKey {
	t.Helper()
	key, err := rsa.GenerateKey(rand.Reader, 2048)
	require.Nil(t, err)
	return key
}

func TestVerifyJwt(t *testing.T) {
	key := testPrivateKey(t)
	claims := Claims{}
	claims.Subject = "1234567890"
	claims.IssuedAt = jwt.NewNumericDate(time.Unix(1516239022, 0))

	token, err := signClaims(key, &claims)
	require.Nil(t, err)

	t.Run("wrong key should fail", func(t *testing.T) {
		otherKey := testPrivateKey(t)
		result, err := verifyJwt(&otherKey.PublicKey, token)
		require.NotNil(t, err)
		require.Nil(t, result)
	})
	t.Run("right key should work", func(t *testing.T) {
		result, err := verifyJwt(&key.PublicKey, token)
		require.Nil(t, err)
		require.Equal(t, "1234567890", result.Subject)
		issuedAt, err := result.IssuedAt.MarshalJSON()
		require.Nil(t, err)
		require.Equal(t, "1516239022", string(issuedAt))
	})
}

func TestSignClaims(t *testing.T) {
	key := testPrivateKey(t)
	claims := Claims{}
	claims.Issuer = "test"
	claims.Audience = []string{"test-app-id"}
	claims.ExpiresAt = jwt.NewNumericDate(time.Time{})
	claims.Subject = "test"
	claims.Room = "test"

	token, err := signClaims(key, &claims)
	require.Nil(t, err)

	newClaims, err := verifyJwt(&key.PublicKey, token)
	require.Nil(t, err)
	require.Equal(t, &claims, newClaims)
}

func TestStartMeeting(t *testing.T) {
	p := Plugin{
		configuration: &configuration{
			JitsiURL: "http://test",
		},
	}
	apiMock := plugintest.API{}
	defer apiMock.AssertExpectations(t)
	apiMock.On("GetBundlePath").Return("..", nil)
	config := model.Config{}
	config.SetDefaults()
	apiMock.On("GetConfig").Return(&config, nil)

	p.SetAPI(&apiMock)

	i18nBundle, err := i18n.InitBundle(p.API, filepath.Join("assets", "i18n"))
	require.Nil(t, err)
	p.b = i18nBundle

	testUser := model.User{Id: "test-id", Username: "test-username", FirstName: "test-first-name", LastName: "test-last-name", Nickname: "test-nickname"}
	testChannel := model.Channel{Id: "test-id", Type: model.ChannelTypeDirect, Name: "test-name", DisplayName: "test-display-name"}

	t.Run("start meeting without topic or id", func(t *testing.T) {
		apiMock.On("CreatePost", mock.MatchedBy(func(post *model.Post) bool {
			return strings.HasPrefix(post.Props["meeting_link"].(string), "http://test/")
		})).Return(&model.Post{}, nil)
		b, _ := json.Marshal(UserConfig{Embedded: false, NamingScheme: "mattermost"})
		apiMock.On("KVGet", "config_test-id", mock.Anything).Return(b, nil)

		meetingID, err := p.startMeeting(&testUser, &testChannel, "", "", false, "")
		require.Nil(t, err)
		require.Regexp(t, "^test-username-", meetingID)
	})

	t.Run("start meeting with topic and without id", func(t *testing.T) {
		apiMock.On("CreatePost", mock.MatchedBy(func(post *model.Post) bool {
			return strings.HasPrefix(post.Props["meeting_link"].(string), "http://test/")
		})).Return(&model.Post{}, nil)
		b, _ := json.Marshal(UserConfig{Embedded: false, NamingScheme: "mattermost"})
		apiMock.On("KVGet", "config_test-id", mock.Anything).Return(b, nil)

		meetingID, err := p.startMeeting(&testUser, &testChannel, "", "Test topic", false, "")
		require.Nil(t, err)
		require.Regexp(t, "^Test-topic-", meetingID)
	})

	t.Run("start meeting without topic and with id", func(t *testing.T) {
		apiMock.On("CreatePost", mock.MatchedBy(func(post *model.Post) bool {
			return strings.HasPrefix(post.Props["meeting_link"].(string), "http://test/")
		})).Return(&model.Post{}, nil)
		b, _ := json.Marshal(UserConfig{Embedded: false, NamingScheme: "mattermost"})
		apiMock.On("KVGet", "config_test-id", mock.Anything).Return(b, nil)

		meetingID, err := p.startMeeting(&testUser, &testChannel, "test-id", "", false, "")
		require.Nil(t, err)
		require.Regexp(t, "^test-username-", meetingID)
	})

	t.Run("start meeting with topic and id", func(t *testing.T) {
		testUser := model.User{Id: "test-id", Username: "test-username", FirstName: "test-first-name", LastName: "test-last-name", Nickname: "test-nickname"}
		testChannel := model.Channel{Id: "test-id", Type: model.ChannelTypeOpen, TeamId: "test-team-id", Name: "test-name", DisplayName: "test-display-name"}

		apiMock.On("CreatePost", mock.MatchedBy(func(post *model.Post) bool {
			return strings.HasPrefix(post.Props["meeting_link"].(string), "http://test/")
		})).Return(&model.Post{}, nil)
		b, _ := json.Marshal(UserConfig{Embedded: false, NamingScheme: "mattermost"})
		apiMock.On("KVGet", "config_test-id", mock.Anything).Return(b, nil)

		meetingID, err := p.startMeeting(&testUser, &testChannel, "test-id", "Test topic", false, "")
		require.Nil(t, err)
		require.Equal(t, "test-id", meetingID)
	})
}
