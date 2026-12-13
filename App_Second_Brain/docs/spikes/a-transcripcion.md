# Spike A · Transcripción local

**Estado:** el benchmark está listo (`spike/whisper-benchmark`, 18 pruebas) pero **no se ha corrido en el Mac**. Para no frenar el calendario, se decide con la evidencia documental y se mide en la fase 4 con tus grabaciones reales.

## Lo que sabemos sin medir

- `faster-whisper` (CTranslate2) **solo acepta `cpu` o `cuda`**: en un Mac no usa la GPU. Fuente: código y documentación de faster-whisper 1.2.1.
- `whisper.cpp` usa **Metal** en Apple silicon y está en Homebrew (`whisper.cpp` 1.9.5, MIT, binarios para macOS 26 y 27).
- `large-v3-turbo` cuantizado `q5_0` pesa **547 MiB** (SHA-1 publicado en el repo oficial), así que cabe con holgura en 8 GB junto a la app.
- `whisper-cli` acepta una pista de vocabulario (`--prompt`) y solo lee WAV, MP3, OGG y FLAC: los `.m4a` del iPhone se convierten con `afconvert`, que viene con macOS.

## Recomendación provisional (ADR 0005)

`whisper.cpp` con `large-v3-turbo-q5_0`, un audio a la vez y con prioridad baja (`taskpolicy -b`). En la fase 4 se corre `bench.py` con tus 3 guiones: si el WER sin tildes pasa de 15 % o la velocidad baja de 3× tiempo real, se prueba `small` o el modelo turbo sin cuantizar.
