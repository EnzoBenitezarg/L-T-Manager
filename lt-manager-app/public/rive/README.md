# Milo en Rive — especificación del archivo

El archivo `.riv` no se puede generar desde el editor de código: se construye con el **Rive CLI** o el
editor de Rive, y ambos requieren tu cuenta. Mientras no exista, la app usa el **Milo en SVG**, que ya
funciona con los ocho estados.

## Cómo activarlo

1. Generar `milo.riv` (ver abajo) y guardarlo en `public/rive/milo.riv`.
2. Poner `NEXT_PUBLIC_AGENTE_RIVE=1` en el entorno del build.
3. Recompilar. `Mascota.jsx` detecta el archivo y cambia solo; si falta o falla, vuelve al SVG.

## Cómo se genera

Con el CLI instalado y la sesión iniciada:

    rive create milo --from-remote-file <archivo>   # o rive create milo para empezar de cero
    cd milo
    rive                                            # preview con rebuild en vivo
    rive build                                       # genera el .riv

El proyecto es texto (RML) y se versiona: conviene commitear la carpeta del proyecto y el `.riv` final.

## Contrato que la app espera

| Cosa | Valor exacto |
|---|---|
| Artboard | `Milo` |
| State machine | `estado` |
| Inputs booleanos | `reposo`, `caminando`, `senalando`, `tocando`, `pensando`, `feliz`, `alerta`, `dormido` |
| Tamaño | cuadrado, 120×120 en pantalla (diseñar a 240×240 para pantallas density 2) |
| Paleta | cuerpo `#8B5CF6`, ojos blancos, pupila `#0B0B12`, alerta `#E5484D` |

La app prende un input y apaga el resto. Las transiciones entre estados se definen dentro de la máquina.

## Animaciones esperadas por estado

| Input | Qué se ve |
|---|---|
| `reposo` | Respiración sutil y parpadeo cada tanto |
| `caminando` | Loop de piernas en contrafase con rebote de 4 px |
| `senalando` | Brazo derecho extendido, cuerpo inclinado |
| `tocando` | Brazo baja, cuerpo se comprime y vuelve |
| `pensando` | Inclinado, tres puntos flotando |
| `feliz` | Ojos en arco, salmilo corto |
| `alerta` | Cejas, color de aviso, vibración breve |
| `dormido` | Ojos cerrados, se sienta, zetas flotando |

## Presupuesto

- `.riv` menor a 300 KB.
- Una sola instancia en pantalla.
- Sin mallas ni efectos que pidan GPU: Canvas 2D.
- Primer frame menor a 400 ms y CPU en reposo menor a 2 % en el equipo de referencia.

