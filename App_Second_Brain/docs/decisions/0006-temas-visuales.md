# 0006 · Temas visuales

- **Estado:** Aceptada (elegida por ti el 23-10-2026)
- **Fecha:** 13-12-2026

## Contexto
Presentamos tres direcciones (lienzo privado de diseño): Fichero, Recorrido y Margen. Te gustaron las tres.

## Decisión
La app implementa **los tres temas, elegibles en Ajustes**; **Fichero es el tema por defecto**. Comparten pantallas, componentes, textos y accesibilidad; cada tema cambia colores, tipografías y su componente distintivo (ficha con signatura, línea del día, anotaciones al margen). Cada tema tiene modo claro y oscuro (RF-7.4).

## Alternativas
Un solo tema (menos trabajo); temas solo de color (pierden lo distintivo de cada uno).

## Consecuencias
Más trabajo y pruebas en la fase 3 (seis paletas). Si diciembre aprieta, Recorrido y Margen se entregan después de Fichero (ADR 0007).

## Cómo revertir
Quitar un tema es quitar su archivo de tokens y su componente; el resto no depende de él.
