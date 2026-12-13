# Spike E · Buzón cifrado en Cloudflare

**Estado:** hecho (`spike/encrypted-relay`, 23 pruebas). Con el cambio de captura (ADR 0004) **queda fuera de la v1**, como base probada para una versión futura (Android, otros dispositivos, consulta en el iPhone).

## Lo que aprendimos

- **R2 exige una suscripción** con checkout antes de crear un bucket: descartado sin tu permiso.
- **KV** sirve: valores de 25 MiB, caducidad nativa, 1.000 escrituras y 1.000 listados al día (revisar cada 2–5 min), consistencia eventual de hasta 60 s.
- Riesgo: **10 ms de CPU por petición** en Workers Free; calcular SHA-256 de audios grandes en el relay podría pasarse.
- El protocolo funciona solo con WebCrypto: claves HKDF no extraíbles, AES-256-GCM con `aad`, relleno por tramos y recibos HMAC. Un relay hostil no logra que el iPhone borre capturas no entregadas.
- `crypto.getRandomValues` entrega como máximo 64 KiB por llamada (también en Safari).
