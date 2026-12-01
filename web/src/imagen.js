// 🖼️ ACHICAR UNA IMAGEN ANTES DE MANDARLA: el fondo, la foto de tarjeta y el logo de una crew. Se mudó de cuenta.jsx el
// 19/10/2026, cuando el logo de las crews la necesitó también (y crewpanel.jsx no puede importar cuenta.jsx, que lo importa)

/**
 * Recorta al centro a `AN`×`AL` («cover») y la pasa a webp por debajo de `TOPE` bytes; sin webp (Safari viejo), jpeg.
 * 🛡️ El canvas no copia los metadatos: la ubicación de una foto del celular no viaja (ver `tieneMetadatos()` en avisos.js).
 * 🤖 `sinWebp` (23/11/2026): PNG, y si no entra, JPG. Es para lo que va a Discord —la foto y el banner del bot en cada
 * servidor—, que sólo acepta esos dos; el PNG primero porque un logo con transparencia en JPG queda sobre negro.
 * 🔎 `sinAgrandar` (01/12/2026, Dlx: «asegúrate que todo esté en máxima calidad… acá no lo está», con la portada de un
 * perfil): una imagen más chica que `AN`×`AL` se guarda a SU tamaño, con la misma forma, en vez de estirarla. Estirarla
 * no agrega detalle (los fondos de 2400 px de Luck y de LilDrako tienen el detalle de uno de ~1000: medido achicándolos a
 * la mitad y volviéndolos a agrandar, cambian menos de 1 de 255) y le escondía a la página cuánto mide de verdad, que es
 * lo que necesita para no estirarla de más (`usePortadaChica()` de perfil.jsx).
 */
export async function achicar(archivo, AN, AL, TOPE, sinWebp = false, sinAgrandar = false) {
  const url = URL.createObjectURL(archivo);
  try {
    // ⚠️ con un Error con texto (18/11/2026): `onerror` rechazaba con el Event del <img>, que no trae `.message`, y con una
    // HEIC, una TIFF o un archivo dañado el aviso decía «No pude usar esa imagen: undefined»
    const img = await new Promise((ok, mal) => {
      const i = new Image(); i.onload = () => ok(i);
      i.onerror = () => mal(new Error('tu navegador no pudo abrirla; prueba con una JPG o PNG'));
      i.src = url;
    });
    // 🔎 cuánto medía la imagen de verdad, para avisar si es más chica de lo que se va a mostrar (Dlx, 12/11/2026: «el fondo
    // no se ve en HD»)
    const origen = { w: img.naturalWidth, h: img.naturalHeight };
    if (sinAgrandar) {
      // lo que entra del original con la forma pedida («cover»): si mide menos que el cuadro, el cuadro baja a eso
      const anchoUtil = Math.min(img.naturalWidth, (img.naturalHeight * AN) / AL);
      if (anchoUtil < AN) { AL = Math.max(1, Math.round((anchoUtil * AL) / AN)); AN = Math.max(1, Math.round(anchoUtil)); }
    }
    // 📏 si a ese tamaño no entra en el tope ni con la calidad más baja (una foto con mucho grano), se prueba más chica: el
    // 83 % y el 67 %. Medido: un fondo dibujado de 2400×960 pesa 246 KB a 0.92; ruido puro no entra ni a 0.5 (887 KB)
    for (const f of [1, 0.83, 0.67]) {
      const w0 = Math.round(AN * f), h0 = Math.round(AL * f);
      const c = document.createElement('canvas');
      c.width = w0; c.height = h0;
      const x = c.getContext('2d');
      x.imageSmoothingEnabled = true;
      x.imageSmoothingQuality = 'high';
      // «cover»: llena el cuadro y recorta lo que sobra, al centro
      const e = Math.max(w0 / img.naturalWidth, h0 / img.naturalHeight);
      const w = img.naturalWidth * e, h = img.naturalHeight * e;
      x.drawImage(img, (w0 - w) / 2, (h0 - h) / 2, w, h);
      // la calidad más alta que entre en el tope: arrancaba en 0.82, y un fondo quedaba en 97 KB con un tope de 600
      if (sinWebp) {
        const pn = await new Promise((ok) => c.toBlob(ok, 'image/png'));
        if (pn && pn.size <= TOPE && pn.type === 'image/png') { pn.origen = origen; return pn; }
      }
      for (const q of (sinWebp ? [] : [0.92, 0.86, 0.8, 0.72, 0.62, 0.5])) {
        const b = await new Promise((ok) => c.toBlob(ok, 'image/webp', q));
        if (b && b.size <= TOPE && b.type === 'image/webp') { b.origen = origen; return b; }
        if (b && b.type !== 'image/webp') break;
      }
      // sin webp (Safari viejo): jpeg
      for (const q of [0.88, 0.78, 0.68]) {
        const jp = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', q));
        if (jp && jp.size <= TOPE) { jp.origen = origen; return jp; }
      }
    }
    throw new Error('la imagen quedó muy pesada');
  } finally { URL.revokeObjectURL(url); }
}

export const aBase64 = (b) => new Promise((ok, mal) => {
  const r = new FileReader();
  r.onload = () => ok(String(r.result).split(',')[1] || '');
  // lo mismo que en `achicar()` (18/11/2026): el evento del FileReader no trae `.message`
  r.onerror = () => mal(new Error('tu navegador no pudo leerla; prueba de nuevo'));
  r.readAsDataURL(b);
});
