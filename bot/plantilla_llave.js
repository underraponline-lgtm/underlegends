// 📋 LA PLANTILLA DE LLAVE (Dlx, 01/12/2026: «haz todos»). ⚠️ GENERADO por `python bot/plantilla_llave.py --copias`:
// no se edita a mano. El texto vive en bot/plantilla_llave.py y su self-check se pone rojo si esto se separa.
// La usan el botón «📋 Plantilla» de /llave (`pl:ver`) y «📄 El ejemplo, para copiar» (`pl:ej`) en bot/worker.js.
export const PLANTILLA = {
  "titulo": "📋 Plantilla de llave",
  "intro": "Si escribes tu llave así, el bot de la **Liga Global** la lee solo y tus resultados entran al ranking sin preguntarte nada. Es una recomendación, no una obligación: tu llave cuenta igual.",
  "reglas": [
    "El nombre del evento en el primer renglón, siempre igual, y no lo cambies después.",
    "Una ronda por título, escrita de corrido (`CUARTOS`, no `C U A R T O S`).",
    "Una batalla por renglón: `Nombre 🇦🇷 vs Nombre 🇨🇱`, con la bandera de cada uno.",
    "Al terminar, el podio con 🥇 🥈 🥉 y el puesto escrito (`🥇 Campeón: Nombre`). Si alguien entró de walk-in o volvió revivido, escríbelo entre paréntesis al lado de su nombre: `Tato 🇸🇻 (walk-in)`.",
    "Si te equivocas, edita el mismo mensaje: no publiques otro."
  ],
  "ejemplo": "# NOMBRE DEL EVENTO VOL. 3\n1 vs 1 · 29/11\n\n## CUARTOS\nMakmah 🇻🇪 vs Mito 🇦🇷\nNumber 🇺🇾 vs Deko 🇦🇷\nLeyenda 🇦🇷 vs Tato 🇸🇻\nVilca 🇵🇪 vs Shadow 🇨🇴\n\n## SEMIFINALES\nMakmah 🇻🇪 vs Number 🇺🇾\nTato 🇸🇻 vs Vilca 🇵🇪\n\n## TERCER PUESTO\nNumber 🇺🇾 vs Vilca 🇵🇪\n\n## FINAL\nMakmah 🇻🇪 vs Tato 🇸🇻\n\n🥇 Campeón: Makmah 🇻🇪\n🥈 Subcampeón: Tato 🇸🇻\n🥉 Tercer puesto: Number 🇺🇾",
  "cierre": "Copia el ejemplo, cambia los nombres y publícalo en el canal de llaves de tu servidor."
};

// el panel tal como se fija en el canal de llaves (`--publicar`); efímero, con `flags | 64`
export const PLANTILLA_MSG = {
  "flags": 32768,
  "components": [
    {
      "type": 17,
      "accent_color": 14947187,
      "components": [
        {
          "type": 12,
          "items": [
            {
              "media": {
                "url": "https://underlegends.pages.dev/discord/portada-eventos.png?v=1"
              },
              "description": "Under Legends · Eventos"
            }
          ]
        },
        {
          "type": 10,
          "content": "## 📋 Plantilla de llave\nSi escribes tu llave así, el bot de la **Liga Global** la lee solo y tus resultados entran al ranking sin preguntarte nada. Es una recomendación, no una obligación: tu llave cuenta igual."
        },
        {
          "type": 14,
          "divider": true,
          "spacing": 1
        },
        {
          "type": 10,
          "content": "**1.** El nombre del evento en el primer renglón, siempre igual, y no lo cambies después.\n**2.** Una ronda por título, escrita de corrido (`CUARTOS`, no `C U A R T O S`).\n**3.** Una batalla por renglón: `Nombre 🇦🇷 vs Nombre 🇨🇱`, con la bandera de cada uno.\n**4.** Al terminar, el podio con 🥇 🥈 🥉 y el puesto escrito (`🥇 Campeón: Nombre`). Si alguien entró de walk-in o volvió revivido, escríbelo entre paréntesis al lado de su nombre: `Tato 🇸🇻 (walk-in)`.\n**5.** Si te equivocas, edita el mismo mensaje: no publiques otro."
        },
        {
          "type": 10,
          "content": "**Ejemplo**\n```text\n# NOMBRE DEL EVENTO VOL. 3\n1 vs 1 · 29/11\n\n## CUARTOS\nMakmah 🇻🇪 vs Mito 🇦🇷\nNumber 🇺🇾 vs Deko 🇦🇷\nLeyenda 🇦🇷 vs Tato 🇸🇻\nVilca 🇵🇪 vs Shadow 🇨🇴\n\n## SEMIFINALES\nMakmah 🇻🇪 vs Number 🇺🇾\nTato 🇸🇻 vs Vilca 🇵🇪\n\n## TERCER PUESTO\nNumber 🇺🇾 vs Vilca 🇵🇪\n\n## FINAL\nMakmah 🇻🇪 vs Tato 🇸🇻\n\n🥇 Campeón: Makmah 🇻🇪\n🥈 Subcampeón: Tato 🇸🇻\n🥉 Tercer puesto: Number 🇺🇾\n```"
        },
        {
          "type": 10,
          "content": "-# Copia el ejemplo, cambia los nombres y publícalo en el canal de llaves de tu servidor."
        }
      ]
    },
    {
      "type": 1,
      "components": [
        {
          "type": 2,
          "style": 2,
          "label": "El ejemplo, para copiar",
          "emoji": {
            "name": "📄"
          },
          "custom_id": "pl:ej"
        },
        {
          "type": 2,
          "style": 5,
          "label": "La guía para organizar",
          "emoji": {
            "name": "📖"
          },
          "url": "https://underlegends.pages.dev/freestyle-rap/guia/organizar?de=dc-plantilla-llave"
        }
      ]
    }
  ],
  "allowed_mentions": {
    "parse": []
  }
};
