# Spike C · Captura en el iPhone

**Estado:** investigado; la página de prueba de la PWA está lista (`spike/iphone-capture`), pero **cambia la recomendación**: para la v1 la captura de voz es un **Atajo de iOS** en el botón de acción que guarda en **iCloud Drive con Protección avanzada de datos**. Falta una prueba de 10 minutos en tu iPhone para confirmarlo.

## Por qué cambia

- Vas a activar la **Protección avanzada de datos**: con ella iCloud Drive tiene cifrado de extremo a extremo (Apple, "iCloud data security overview", support.apple.com/102651). Eso cumple el requisito de cifrado sin que construyamos nada.
- El iPhone 17e tiene **botón de acción** que lanza un Atajo: **2 toques** (botón y tocar para detener), mejor que la meta de 3.
- La PWA arriesga pedir el permiso del micrófono **en cada apertura** (reportes de desarrolladores; WebKit bug 215884) y exige emparejamiento, relay y protocolo propio: semanas de trabajo que no caben en diciembre.
- iCloud Drive encola sin señal y sube solo cuando vuelve.

## Lo que se pierde (y se acepta para la v1)

- Captura solo desde dispositivos Apple. Si la app se publica para otras personas, la Protección avanzada de datos es **opcional para cada una**: sin ella, Apple guarda las llaves de iCloud Drive. Se documenta y se recomienda activarla.
- El aprendizaje del protocolo propio de cifrado (spike E queda como prototipo probado, para una versión futura).
- Texto y enlaces desde el iPhone: también por Atajo (compartir → "Nota SC"), sin PWA.

## Prueba pendiente (10 min)

Instalar **Atajos** (gratis, de Apple, en el App Store), activar la Protección avanzada de datos y seguir la sección "Prueba (B)" del README del spike: botón de acción, tiempo hasta que aparece en el Mac, modo avión y pantalla bloqueada.
