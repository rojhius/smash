# Smash

App web para reservar pistas de pádel y tenis.

**Demo:** https://smash-tepa.vercel.app/

 Proyecto de portafolio con datos de ejemplo de seis clubes de Barcelona.

## Qué incluye

**Vista del jugador**
- Mapa de clubes con filtros de deporte, pista cubierta y fecha.
- Cuadrícula de horarios por pista en tiempo real, con reserva en un toque.
- Pago dividido entre los jugadores (simulado) y código QR de acceso.
- Partidos abiertos filtrados por nivel.
- Marcador en directo punto a punto (punto de oro o ventaja, tie-break), que guarda el resultado y ajusta el nivel.
- Torneos: inscripción por parejas y cuadro de eliminatorias interactivo.
- Perfil con nivel, estadísticas, resultados y ranking.

**Panel del club**
- Resumen con ocupación, ingresos, estado de las pistas, actividad en directo y mapa de horas punta.
- Agenda para bloquear pistas (clases, torneos, mantenimiento).
- Recepción: escáner de QR con la cámara para dar acceso a la pista.
- Precios de hora valle y punta.
- Botón «Simular hora punta» para ver reservas entrando en directo.

**Además**
- Castellano, catalán e inglés.
- Portada de entrada, pantalla completa e instalable en el móvil.
- Las dos vistas se sincronizan entre pestañas del mismo navegador.

## Tecnología

React, TypeScript, Vite, Tailwind CSS y Zustand. Los datos se guardan en el navegador (localStorage), así que no necesita servidor ni base de datos.

## Uso en local

```bash
npm install
npm run dev
```

Para generar la versión de producción:

```bash
npm run build
```

## Publicar en Vercel

Importa este repositorio en Vercel. Detecta Vite automáticamente (comando `npm run build`, carpeta `dist`), sin configuración extra.
