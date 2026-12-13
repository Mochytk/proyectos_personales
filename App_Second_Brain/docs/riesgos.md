# Matriz de riesgos (cierre de la fase 0)

Probabilidad e impacto: alta, media o baja.

| # | Riesgo | Prob. | Impacto | Mitigación | Estado |
| --- | --- | --- | --- | --- | --- |
| 1 | No alcanzar la v1 en diciembre | Alta | Alta | Captura por Atajo (ADR 0004), orden nuevo de fases y lista de recortes (ADR 0007) | Abierto |
| 2 | Whisper transcribe mal el español de Chile | Media | Alta | whisper.cpp turbo en GPU, pista de vocabulario, transcripción cruda siempre guardada; medición en la fase 4 | Abierto |
| 3 | La búsqueda no llega a recall@5 ≥ 80 % | Media | Media | FTS5 ya da 72,7 %; híbrida con embeddings y fechas relativas; dos modelos y llama.cpp como alternativa | Abierto (fase 2) |
| 4 | RAM insuficiente (M1, 8 GB) | Media | Media | Un modelo cargado a la vez, transcripción secuencial y en baja prioridad, núcleo como servicio si hace falta | Abierto |
| 5 | Exfiltración: una nota maliciosa pide a Claude Code usar red o shell | Media | Alta | El MCP no tiene esas herramientas; no autoaprobar red ni shell en sesiones que consultan la bóveda | Riesgo residual: necesita tu aceptación |
| 6 | El Atajo o iCloud Drive tardan o fallan sin señal | Baja | Media | Prueba de 10 min antes de cerrar la fase 0; plan B documentado (PWA + relay) | Abierto |
| 7 | App de Mac sin firma de Apple: Gatekeeper y el llavero vuelven a pedir permiso | Alta | Media | Firma *ad hoc* estable; si la app se publica para otras personas, cuenta de Apple Developer (99 USD al año, decisión tuya) | Abierto |
| 8 | Un archivo importado explota un parser | Media | Alta | Proceso aislado sin red, límites de tamaño, tiempo y memoria; pruebas con archivos maliciosos; revisión independiente | Abierto (fase 2) |
| 9 | Cadena de suministro: transformers.js trae ~500 MB y una versión de desarrollo de onnxruntime-web | Media | Media | Lockfile, `minimumReleaseAge`, scripts bloqueados; evaluar llama.cpp en la fase 2 | Abierto |
| 10 | Pérdida de datos | Baja | Alta | Archivos como fuente de verdad, escritura atómica, FileVault activo, Time Machine cifrado y restauración probada | Parcial (falta el disco) |
| 11 | Secretos en el repo público | Baja | Alta | gitleaks en el CI y en `pre-commit`, `.gitignore` estricto | Mitigado |
| 12 | Este entorno no llega a Hugging Face | Alta | Baja | Correr la medición de embeddings en tu Mac o permitir los hosts en el entorno | Abierto (fase 2) |
