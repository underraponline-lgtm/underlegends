# -*- coding: utf-8 -*-
"""⏸️ LOS DOS PROGRAMAS QUE APRENDEN, EN PAUSA HASTA QUE DISCORD DÉ PERMISO (24/12/2026).

Regla 21 de la política de desarrolladores de Discord: no se entrena un modelo con lo que dicen los mensajes sin permiso
expreso de ellos. En el formulario de los intents (mandado el 24/12/2026) se contestó que NO se entrena ninguna IA con mensajes, y que
estos dos están apagados y no se prenden sin permiso de Discord: ese permiso todavía NO se pidió. Dlx: «sure turn them off but dont make them lose the intelligence like ur resetting them».

Son `bot/decidir_aprende.py` (quién es un nombre de una llave) y `bot/ulaya_aprende.py` (quién ganó una batalla).
⚠️ EN PAUSA NO SE BORRA NADA: `datos/decidir_modelo.json` y `datos/decidir_examen.json` quedan como estaban y no se leen ni se
escriben. El de ULAYA no llegó a entrenarse nunca (76 batallas de 100): ella opina con la fórmula.

🔴 PARA PRENDERLOS: sólo con el sí de Discord por escrito, y el de Dlx. Es poner `PERMISO = True`, y nada más.
⚠️ Nunca `ulaya_aprende.py --formula` para pausar: ése sí borra los pesos.
"""

PERMISO = False

AVISO = '⏸️ en pausa hasta que Discord dé permiso (bot/modelos_permiso.py): no aprende ni contesta, y lo aprendido queda guardado'
