# מיקרופון

The phone is the microphone, the Bluetooth speaker connected to it plays the voice. One tap turns it on, one tap turns it off, `+` and `−` set the volume.

A static page with no build step and no server. Sound never leaves the phone. It needs HTTPS (or localhost) for microphone access.

- `chain.js`: the sound path and the guard against feedback howls (narrow notches, then a lower volume)
- `app.js`: microphone, buttons, the level shown on the grille
- `sw.js`: opens without internet

Two things to keep when editing:

- `echoCancellation`, `noiseSuppression` and `autoGainControl` stay `false`. With any of them on, Android goes into call mode and the Bluetooth speaker drops to phone-call sound.
- On iPhone the page moves to the phone's own microphone when the speaker's microphone was opened.

Bluetooth itself adds a delay of a fraction of a second that no page can remove. A cable has none.

Tests: `node mic/test/run.js ui` and `node mic/test/run.js sound`. They use a fake microphone and a simulated room, not a real phone and speaker.
