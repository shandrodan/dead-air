# Voice clips

`lost-dog.mp3` is the Lost Dog station's placeholder programme. It's made with
[Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) (hexgrad/kokoro-82m), whose model and voices are
under the Apache License 2.0, so the clip can ship with the app. Made through OpenRouter's
text-to-speech endpoint with voice `bm_daniel`, speed 0.9, mp3:

> This is the Regional Service. Mrs Pell has lost a small terrier called Nell. If you see her,
> telephone the station.

`node tools/build-placeholder-audio.mjs` turns it into `src/sounds/lost-dog-*.snd`.
