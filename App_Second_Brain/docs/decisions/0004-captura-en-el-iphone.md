# 0004 · Captura en el iPhone

- **Estado:** Propuesta: falta confirmar con la prueba de 10 minutos del Atajo
- **Fecha:** 13-12-2026
- **Reemplaza:** la opción por defecto de la fase 0 (PWA + relay de Cloudflare)

## Contexto
La meta es capturar en 3 toques o menos, sin señal y con cifrado de extremo a extremo. Activarás la Protección avanzada de datos de iCloud y la v1 debe estar en diciembre (spikes C y E).

## Decisión
- Un **Atajo de iOS** asignado al **botón de acción** graba y guarda el `.m4a` en `iCloud Drive/Atajos/SegundoCerebro/`. Otro Atajo, desde la hoja de compartir, guarda texto o enlaces como `.txt`.
- iCloud Drive, con **Protección avanzada de datos**, es el canal cifrado de extremo a extremo.
- En el Mac, el núcleo **vigila esa carpeta**: importa cada archivo a `inbox/` (escritura atómica, `capture_id` = hash del archivo para no duplicar), lo transcribe y, solo después de escribir la nota, mueve el original a `attachments/`.
- La PWA, el relay y el protocolo de sincronización propio quedan **fuera de la v1** (documentados y probados en los spikes C y E).

## Alternativas
PWA + relay (más control y multiplataforma, pero semanas de trabajo y posible permiso de micrófono en cada apertura); Notas de Voz de Apple (no deja automatizar la exportación).

## Consecuencias
- Solo dispositivos Apple en la v1.
- Si la app se publica para otras personas, la Protección avanzada de datos es decisión de cada una: sin ella, Apple guarda las llaves de iCloud Drive. Se documenta y se recomienda.
- `protocolo-sincronizacion.md` queda como diseño para una versión futura.

## Cómo revertir
Volver a la PWA + relay: el prototipo y sus pruebas están en `spike/encrypted-relay` y `spike/iphone-capture`.
