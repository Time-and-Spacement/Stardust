# Android system media controls — design

## Intent
Expose Stardust's existing music playback to Android's notification shade and lock-screen media controls in both Chrome and the installed PWA.

## Goals
- Publish the active track's title and artist through the browser Media Session API.
- Support play, pause, previous track, and next track using the existing single audio element and playlist navigation.
- Refresh metadata when tracks change and clear it when playback is explicitly stopped or the track is removed.

## Non-goals and constraints
- Do not create a second audio element or change music storage, cloud sync, or playlist behavior.
- Do not promise identical UI on every Android/browser version; the browser and OS decide when to display controls.
- Artwork is optional. Use a valid existing track artwork URL/data URL only when available; otherwise omit artwork.
- Apply the same code path in Chrome and standalone PWA mode.

## Approaches
- Add Media Session directly to the existing persistent audio-player script (chosen): smallest change and reuses its setTrack, step, and audio event lifecycle.
- Add a second player/service: rejected because it duplicates playback state and risks desynchronisation.
- Add native Android-only controls: rejected for this request because Chrome and PWA both need support and the web Media Session API already provides it.

## Implementation decisions
Use navigator.mediaSession and MediaMetadata when available. Register play, pause, previoustrack, and nexttrack handlers once; update metadata from the track loaded by setTrack; keep playback state synchronized from play/pause; clear metadata and set playback state to none on explicit close. Do not interfere with ordinary in-page controls if the API is unavailable.

## Verification
Add a Node built-in test for the source contract, run it red before implementation and green after. Run JavaScript syntax validation on the updated inline scripts. Real Android notification-shade and lock-screen behavior must still be confirmed on the user's device.
