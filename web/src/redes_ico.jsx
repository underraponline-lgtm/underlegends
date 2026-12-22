// 🌐 LAS REDES CON SU ÍCONO DE VERDAD, en blanco (Dlx, a la v6 del perfil: «hacer los íconos más reales… en blanco o en
// colores del tema»). Vivían adentro de perfil.jsx; desde el 13/11/2026 también las usa el pie del Inicio (Dlx: «asegúrate
// que todo tenga su ícono de verdad… de las redes sociales»), así que están acá, en un solo lugar. Una red que no está
// acá sale con su nombre
export const RED_SVG = {
  youtube: <><rect x="1.5" y="5" width="21" height="14" rx="4" fill="currentColor" /><polygon points="10,9 15.5,12 10,15" fill="#030304" /></>,
  instagram: <><rect x="3" y="3" width="18" height="18" rx="5.2" fill="none" stroke="currentColor" strokeWidth="2" /><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" strokeWidth="2" /><circle cx="17.3" cy="6.7" r="1.3" fill="currentColor" /></>,
  tiktok: <path d="M14 3v11a3.4 3.4 0 1 1-2.6-3.3V7.6A6.6 6.6 0 1 0 17.1 14V8.7a7 7 0 0 0 4 1.3V6.9A4.2 4.2 0 0 1 17 3Z" fill="currentColor" />,
  spotify: <><circle cx="12" cy="12" r="10" fill="currentColor" /><path d="M6.5 9.3c3.7-1.1 7.8-.8 11 1M7.2 12.5c3-.8 6.2-.5 8.8.9M7.9 15.5c2.3-.6 4.6-.4 6.6.7" fill="none" stroke="#030304" strokeWidth="1.7" strokeLinecap="round" /></>,
  x: <path d="M3.5 3h4.6l4.1 5.6L17 3h3.2l-6.5 7.5L21 21h-4.6l-4.5-6.1L6.6 21H3.4l7-8.1Z" fill="currentColor" />,
  twitch: <path d="M5 3h16v11l-5 5h-4l-3 3H7v-3H3V7l2-4Zm3 4v7M13 7v7" fill="none" stroke="currentColor" strokeWidth="2" />,
  kick: <path d="M4 3h5v5h2V6h2V4h6v5h-2v2h-2v2h2v2h2v5h-6v-2h-2v-2H9v5H4Z" fill="currentColor" />,
  // (Facebook y Threads, 22/12/2026: la Liga ya publica ahí todos los días. El de Threads, el dibujo oficial, un poco más chico para que pese como los demás)
  facebook: <path d="M13.6 21v-8.1h2.7l.4-3.2h-3.1V7.7c0-.9.3-1.6 1.6-1.6h1.7V3.2C16.6 3.1 15.6 3 14.5 3c-2.4 0-4.1 1.5-4.1 4.2v2.5H7.7v3.2h2.7V21h3.2Z" fill="currentColor" />,
  threads: <path d="M12.186 24h-.007c-3.581-.024-6.334-1.205-8.184-3.509C2.35 18.44 1.5 15.586 1.472 12.01v-.017c.03-3.579.879-6.43 2.525-8.482C5.845 1.205 8.6.024 12.18 0h.014c2.746.02 5.043.725 6.826 2.098 1.677 1.29 2.858 3.13 3.509 5.467l-2.04.569c-1.104-3.96-3.898-5.984-8.304-6.015-2.91.022-5.11.936-6.54 2.717C4.307 6.504 3.616 8.914 3.589 12c.027 3.086.718 5.496 2.057 7.164 1.43 1.783 3.631 2.698 6.54 2.717 2.623-.02 4.358-.631 5.8-2.045 1.647-1.613 1.618-3.593 1.09-4.798-.31-.71-.873-1.3-1.634-1.75-.192 1.352-.622 2.446-1.284 3.272-.886 1.102-2.14 1.704-3.73 1.79-1.202.065-2.361-.218-3.259-.801-1.063-.689-1.685-1.74-1.752-2.964-.065-1.19.408-2.285 1.33-3.082.88-.76 2.119-1.207 3.583-1.291a13.853 13.853 0 0 1 3.02.142c-.126-.742-.375-1.332-.75-1.757-.513-.586-1.308-.883-2.359-.89h-.029c-.844 0-1.992.232-2.721 1.32L7.734 7.847c.98-1.454 2.568-2.256 4.478-2.256h.044c3.194.02 5.097 1.975 5.287 5.388.108.046.216.094.321.142 1.49.7 2.58 1.761 3.154 3.07.797 1.82.871 4.79-1.548 7.158-1.85 1.81-4.094 2.628-7.277 2.65Zm1.003-11.69c-.242 0-.487.007-.739.021-1.836.103-2.98.946-2.916 2.143.067 1.256 1.452 1.839 2.784 1.767 1.224-.065 2.818-.543 3.086-3.71a10.5 10.5 0 0 0-2.215-.221z" fill="currentColor" transform="translate(2.1 2.1) scale(.825)" />,
};
RED_SVG.twitter = RED_SVG.x;
// y su nombre, para el `title` y el lector de pantalla (el mismo que `REDES` de servidor.jsx, que no se baja en el Inicio)
export const RED_NOMBRE = { instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube', twitch: 'Twitch', x: 'X', twitter: 'X', kick: 'Kick', facebook: 'Facebook', threads: 'Threads', spotify: 'Spotify' };
