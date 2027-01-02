/* eslint-disable */
// 🐉 LAS APERTURAS DE LOS DROPS: doce historias, tres por cada clase de premio, con huevos en 3D y el dragón dibujado encima.
// Es la fuente: sale de la versión que Dlx aprobó en el artifact del 29/12/2026 («agrega en aleatorio esos estilos de drops que creamos en
// 3D, 2D, etc. y que reemplacen al actual», 30/12). Quién la llama y de dónde salen los premios: index.js. El estilo, escenas.css.
//   montar({dlg, sonidos}) → {Ab, RZ, SON}   ·   dlg: el <dialog id="ap"> · sonidos: la carpeta de los .m4a · necesita window.THREE (tres.js)
//   Ab.abre({tipo, quieto, pide, sigue, cerrar, listo, t1, t2})   ·   pide() → {r, n, ps, t1, t2} o {h, p} si no se pudo
//   ps: [{r, n, k, h, img, html?, et?, nota?}] (`html` en vez de la foto: una pieza de la Tienda; `pinta(li)` la ajusta a su ficha): la rareza, el nombre, qué es, alto/ancho de la foto, la foto, la etiqueta y un renglón amarillo
// Un guion nuevo es ESC.<tipo>.<nombre>=(E,o)=>({async corre(){…}, cuadro(dt,t){…}, atras(x,dt,t){…}, frente(x,dt,t){…}}): entra solo al sorteo.
export function montar({dlg,sonidos}){
/* SON: el sonido de las aperturas. Sin dependencias. Se arma con fuente/arma.py; no se edita a mano la version de afuera.
   SON.listo() en el primer toque · SON.carga('drop') · SON.toca('cascara',{vol,tono,en,pan}) · SON.bucle('fuego') · SON.beat() · SON.remate(0..5)
   `tono` siempre va en semitonos (0 = como es). `en` siempre va en segundos desde ahora. Si no hay audio, todo contesta y nada suena. */
const SON=(function(G){
const MAPA={"comun":{"toque":[[0.132,0.07392,0.896],[0.25091,0.07719,0.951],[0.37308,0.07442,0.881]],"rebote":[[0.49249,0.21345,0.813],[0.75093,0.21381,0.813],[1.00973,0.22898,0.805]],"aspira":[[1.2837,0.45,0.49,0.45],[1.77868,0.7,0.407,0.7],[2.52367,1.0,0.35,1.0]],"premio":[[3.56866,0.94166,0.853,0.11],[4.55531,0.9442,0.848,0.11],[5.54449,0.97569,0.865,0.11]],"puntos":[[6.56517,0.12685,0.695],[6.73701,0.12517,0.726],[6.90717,0.12773,0.65]],"puntos_fin":[[7.07989,0.56619,0.457]],"sube":[[7.69107,0.95,0.525,0.13]],"repetido":[[8.68605,0.90785,0.849]],"remate0":[[9.63889,1.0,0.759]],"remate1":[[10.68388,1.4,0.625]],"remate2":[[12.12887,1.84771,0.741]],"remate3":[[14.02156,2.51365,0.614]],"remate4":[[16.5802,3.13952,0.604]],"remate5":[[19.76472,4.04018,0.662,0.3]]},"cascara":{"cascara":[[0.132,0.37043,0.919],[0.54741,0.39379,0.919],[0.98619,0.34023,0.893],[1.37141,0.31757,0.858],[1.73397,0.34671,0.869]],"revienta":[[2.12567,0.96916,0.705],[3.13982,0.93714,0.714],[4.12195,0.93354,0.711]],"golpecito":[[5.10048,0.26703,0.799],[5.41249,0.27444,0.792],[5.73193,0.38753,0.626],[6.16444,0.27295,0.765],[6.48238,0.40905,0.637]],"bebe":[[6.93642,0.61998,0.332],[7.60138,0.70902,0.305],[8.3554,0.53837,0.355],[8.93875,0.76449,0.294]]},"ala":{"ruge_corto":[[0.132,1.36744,0.58],[1.54442,1.4,0.565]],"aleteo":[[2.98941,0.49778,0.349,0.15],[3.53218,0.50646,0.333,0.162],[4.08363,0.51002,0.359,0.174],[4.63864,0.52798,0.329,0.186]],"pasada":[[5.21161,1.9,0.392,0.9]],"escama":[[7.1566,0.44247,0.603],[7.64406,0.45086,0.567],[8.13991,0.46109,0.552],[8.64599,0.46937,0.626]]},"fuego":{"llama":[[0.132,1.3749,0.629],[1.55188,1.4,0.726],[2.99687,1.3973,0.634]],"fuego":[[4.50916,3.6,0.313]]},"voz":{"ruge":[[0.132,2.6202,0.655],[2.79719,2.3576,0.657],[5.19977,2.86311,0.744]]},"bicho":{"grunido":[[0.132,1.45,0.329],[1.62698,1.65,0.347],[3.32197,1.25,0.296]],"late":[[4.61696,0.59993,0.56],[5.26188,0.61195,0.56]],"gota":[[5.91882,0.5761,0.447],[6.53991,0.58864,0.432],[7.17354,0.591,0.464],[7.80952,0.59193,0.441]]},"star":{"cae_cristal":[[0.132,1.12814,0.483],[1.30512,1.16796,0.495]],"cristal":[[2.51807,0.44844,0.643],[3.0115,0.47295,0.666],[3.52943,0.41392,0.593],[3.98834,0.40306,0.585]],"raja_cristal":[[4.43639,0.55551,0.625],[5.03689,0.53882,0.643],[5.6207,0.54088,0.641],[6.20658,0.5588,0.6]],"estalla_cristal":[[6.81036,2.64277,0.517]],"canta1":[[9.56812,3.0,0.148]],"canta2":[[12.77311,3.0,0.127]]},"nido":{"brasas":[[0.202,4.7,0.511]],"chispa":[[5.03698,0.26118,0.864],[5.34315,0.26558,0.919],[5.65372,0.3,0.918],[5.99871,0.3,0.88],[6.3437,0.3,0.793]],"soplo":[[6.68868,1.07905,0.322],[7.81272,1.08721,0.289]],"calor":[[9.01492,3.0,0.176]]},"cofre":{"inhala":[[0.132,2.17032,0.196],[2.3473,2.28104,0.202]],"exhala":[[4.67333,2.31499,0.232],[7.03331,2.49308,0.227]],"seguro1":[[9.57138,0.63984,0.528,0.062],[10.25621,0.65288,0.532,0.062]],"seguro2":[[10.95408,0.93816,0.482,0.276],[11.93723,0.92977,0.482,0.306]],"seguro3":[[12.912,1.18873,0.545,0.4],[14.14571,1.1459,0.534,0.4]],"tapa":[[15.3366,2.01562,0.484]],"moneda":[[17.39721,0.36517,0.496],[17.80737,0.43313,0.522],[18.28549,0.51125,0.478]],"monedas":[[18.84172,1.00707,0.501],[19.89379,1.22032,0.42],[21.15909,1.49689,0.371]],"derrite":[[22.77098,2.7,0.324]],"viento":[[25.67596,2.4,0.135]],"candado":[[28.21095,0.71061,0.475],[28.96655,0.70143,0.466]]},"plaza":{"publico":[[0.132,0.87236,0.361],[1.04934,0.8963,0.308],[1.99063,1.48776,0.291],[3.52338,1.40658,0.32],[4.97494,1.03109,0.376]],"gente":[[6.12102,4.8,0.231]]},"drop":{"subida":[[0.132,2.0,0.408,2.0]],"freno":[[2.17698,0.53601,0.401],[2.75798,0.61948,0.37]],"scratch_corto":[[3.42245,0.24,0.357],[3.70744,0.3,0.335]],"scratch_largo":[[4.05243,0.62,0.31],[4.71741,0.8,0.309]],"impacto":[[5.5624,1.65626,0.652]]},"b0":{"k":[[0.132,0.28834,1.0]],"s":[[0.46533,0.24576,1.0],[0.75608,0.24698,1.0]],"h":[[1.04805,0.04451,1.0],[1.13755,0.05912,1.0]],"o":[[1.24166,0.29968,1.0]],"x":[[1.58633,0.1,1.0]],"b":[[1.73132,1.0,1.0]],"m":[[2.8463,10.66667,1.0]]},"b1":{"k":[[0.132,0.20751,1.0]],"s":[[0.38449,0.23079,1.0]],"c":[[0.66027,0.27943,1.0]],"h":[[0.98469,0.03535,1.0],[1.06503,0.04222,1.0]],"o":[[1.15224,0.25134,1.0]],"x":[[1.44857,0.06912,1.0]],"b":[[1.56268,1.5,1.0]],"m":[[3.17766,6.76057,1.0]]},"b2":{"k":[[0.132,0.23274,1.0]],"s":[[0.40973,0.24426,1.0]],"c":[[0.69898,0.3085,1.0]],"h":[[1.05247,0.02846,1.0],[1.12592,0.03757,1.0]],"o":[[1.20848,0.31059,1.0]],"x":[[1.56406,0.06696,1.0]],"b":[[1.67601,1.7,1.0]],"m":[[3.491,6.85714,1.0]]},"b3":{"k":[[0.132,0.19156,1.0]],"s":[[0.36855,0.20447,1.0],[0.618,0.20789,1.0]],"h":[[0.87088,0.03519,1.0],[0.95107,0.04537,1.0]],"o":[[1.04143,0.25902,1.0]],"x":[[1.34544,0.07,1.0]],"b":[[1.46043,0.6,1.0]],"m":[[2.17542,5.51723,1.0]]},"b4":{"k":[[0.132,0.20605,1.0]],"s":[[0.38304,0.169,1.0],[0.59703,0.16902,1.0]],"c":[[0.81104,0.25993,1.0]],"h":[[1.11596,0.03961,1.0],[1.20057,0.09,1.0]],"x":[[1.33556,0.19002,1.0],[1.57057,0.21424,1.0]],"b":[[1.8298,0.8,1.0]],"m":[[2.74478,9.79592,1.0]]},"b5":{"k":[[0.132,0.26673,1.0]],"s":[[0.44372,0.24939,1.0],[0.7381,0.24531,1.0]],"h":[[1.02839,0.1,1.0],[1.17338,0.09,1.0]],"x":[[1.30837,0.3417,1.0],[1.69506,0.06567,1.0]],"b":[[1.80571,0.9,1.0]],"m":[[2.8207,9.6,1.0]]}},BEATS=[{"n":"Boom bap","bpm":90,"swing":0.2,"tarde":0.01,"ten":0.007,"k":["9......6..9.....","9..5......9..7..","9......6..9.....","9..5...7..9.7..."],"s":["....9.......9...","....9..2....9..3","....9.......9.2.","....9..2.2..9..5"],"h":["8.5.8.5.8.5.8.54","8.5.8.538.5.8.5.","8.5.8.5.8.5.8.54","8.538.5.8.5.8..."],"o":["................","................","................","..............7."],"c":null,"x":["..4...4...4...4.","..4...4...4...4.","..4...4...4...4.","..4...4...4...4."],"vol":{"k":1.0,"s":0.95,"h":0.38,"o":0.32,"x":0.25,"b":0.62,"m":0.74},"duck":0.25,"br":33,"b":[[0.0,33,5.0],[7.0,33,2.0],[10.0,36,3.0],[14.0,31,2.0],[16.0,29,6.0],[23.0,29,1.5],[26.0,36,2.5],[30.0,29,2.0],[32.0,38,5.0],[39.0,38,2.0],[42.0,36,3.0],[46.0,33,2.0],[48.0,28,6.0],[55.0,31,2.0],[58.0,35,2.0],[60.0,31,2.0],[62.0,32,2.0]]},{"n":"Drill","bpm":142,"swing":0,"tarde":0,"ten":0.003,"k":["9.........7.....","..9...7......7..","9.....7...8.....","..9...7...9....."],"s":["........9.......","............9...","........9......3","............9..5"],"h":["8..6..8.8..6..8.","8..6..r.8..6.8t.","8..6..8.8..6..8.","8..6..8.r..6.rt."],"o":["................","..............5.","................","................"],"c":["........7.......","............7...","........7.......","............7..."],"x":["...5......5.....",".....5....5.....","...5......5.....",".....5..5......."],"vol":{"k":0.92,"s":0.82,"c":0.5,"h":0.36,"o":0.3,"x":0.34,"b":0.5,"m":1.02,"q":9},"duck":0.3,"br":33,"b":[[0.0,28,9.0],[10.0,28,5.0,40],[18.0,24,4.0],[22.0,24,6.0,31],[32.0,33,9.0],[42.0,33,5.0,28],[50.0,23,4.0],[54.0,35,8.0,23]]},{"n":"Trap","bpm":140,"swing":0,"tarde":0,"ten":0.003,"k":["9.....7...9.....","9..7......9..6..","9.....7...9.....","9..7..7...9...7."],"s":["........9.......","........9.......","........9.......","........9......."],"h":["7.5.7.5.7.5.7.r.","7.5.7.t.7.5.7575","7.5.7.5.7.5.r.r.","7.r.7.5.t.5.7rt."],"o":["................","..............6.","................","....6..........."],"c":["........8.......","........8......4","........8.......","........8.....4."],"x":["............4...","......4.........","............4...","......4....4...."],"vol":{"k":0.9,"s":0.74,"c":0.62,"h":0.35,"o":0.28,"x":0.26,"b":0.4,"m":0.7,"q":9},"duck":0.35,"br":33,"b":[[0.0,35,6.0],[6.0,35,4.0],[10.0,35,6.0],[16.0,31,3.0],[19.0,31,7.0],[26.0,31,3.0],[29.0,33,3.0],[32.0,28,6.0],[38.0,28,4.0],[42.0,28,6.0],[48.0,30,3.0],[51.0,30,3.0],[54.0,30,4.0],[58.0,30,6.0,42]]},{"n":"Doble tempo","bpm":174,"swing":0.04,"tarde":0,"ten":0.003,"k":["9.........9.....","9..7......9.....","9.........9.....","9..7......9..7.."],"s":["....9.......9...","....9..3.3..9..2","....9.......9...","....9..3.3..9.59"],"h":["8.5.8.5.8.5.8.5.","8.5.8.5.8.538.5.","8.5.8.5.8.5.8.5.","8.538.5.8.5.8..."],"o":["................","..............6.","................","......6.......6."],"c":null,"x":[".3.3.3.3.3.3.3.3",".3.3.3.3.3.3.3.3",".3.3.3.3.3.3.3.3",".3.3.3.3.3.3.3.3"],"vol":{"k":0.95,"s":0.94,"h":0.34,"o":0.28,"x":0.17,"b":0.5,"m":0.76},"duck":0.3,"br":38,"b":[[0.0,38,3.0],[3.0,38,2.0],[6.0,38,2.0],[10.0,41,3.0],[14.0,36,2.0],[16.0,34,3.0],[19.0,34,2.0],[22.0,34,2.0],[26.0,38,3.0],[30.0,34,2.0],[32.0,36,3.0],[35.0,36,2.0],[38.0,36,2.0],[42.0,40,3.0],[46.0,36,2.0],[48.0,33,3.0],[51.0,33,2.0],[54.0,33,2.0],[58.0,37,3.0],[61.0,40,3.0]]},{"n":"Dembow","bpm":98,"swing":0,"tarde":0.004,"ten":0.004,"k":["9...9...9...9...","9...9...9...9...","9...9...9...9...","9...9...9...9.7."],"s":["...8..8....8..8.","...8..8....8..8.","...8..8....8..8.","...8..8....8..88"],"h":["..6...6...6...6.","..6...6...6...6.","..6...6...6...6.","..6...6...6...6."],"o":["................","................","................","................"],"c":["....5.......5...","....5.......5...","....5.......5...","....5.......5..."],"x":["................","..........5.6.75","................","........5.5.6677"],"vol":{"k":0.92,"s":0.8,"c":0.36,"h":0.36,"o":0.26,"x":0.56,"b":0.48,"m":0.98,"q":8},"duck":0.3,"br":33,"b":[[0.0,33,3.0],[3.0,33,3.0],[6.0,33,2.0],[8.0,33,3.0],[11.0,36,3.0],[14.0,31,2.0],[16.0,29,3.0],[19.0,29,3.0],[22.0,29,2.0],[24.0,29,3.0],[27.0,36,3.0],[30.0,29,2.0],[32.0,31,3.0],[35.0,31,3.0],[38.0,31,2.0],[40.0,31,3.0],[43.0,35,3.0],[46.0,31,2.0],[48.0,28,3.0],[51.0,28,3.0],[54.0,28,2.0],[56.0,28,3.0],[59.0,31,3.0],[62.0,32,2.0]]},{"n":"Andino","bpm":100,"swing":0.06,"tarde":0.004,"ten":0.006,"k":["9.....7.9.......","9.....7.9.....6.","9.....7.9.......","9..7..7.9...7..."],"s":["....9.......9...","....9.......9..3","....9.......9...","....9..3....9.56"],"h":["6.546.546.546.54","6.546.546.546.54","6.546.546.546.54","6.546.546.546.54"],"o":["................","................","................","................"],"c":null,"x":["7..45...7..45...","7..45...7..45.5.","7..45...7..45...","7..45..57..4567."],"vol":{"k":0.9,"s":0.78,"h":0.22,"o":0.26,"x":0.76,"b":0.58,"m":0.7},"duck":0.22,"br":35,"b":[[0.0,40,3.0],[3.0,40,1.0],[4.0,40,3.0],[8.0,35,3.0],[12.0,40,3.0],[16.0,31,3.0],[19.0,31,1.0],[20.0,31,3.0],[24.0,38,3.0],[28.0,31,3.0],[32.0,36,3.0],[35.0,36,1.0],[36.0,36,3.0],[40.0,31,3.0],[44.0,36,3.0],[48.0,35,3.0],[51.0,35,1.0],[52.0,35,3.0],[56.0,30,3.0],[60.0,35,2.0],[62.0,38,2.0]]}];
const ESCENAS={drop:['comun','cascara','drop','plaza'],star:['comun','ala','star','fuego','bicho','cascara'],nido:['comun','cascara','nido','fuego','bicho'],cofre:['comun','voz','cofre','bicho','cascara']};
ESCENAS.huevo=ESCENAS.drop;ESCENAS.diamante=ESCENAS.star;
/* nombres que juntan varias muestras, o el golpe suelto de algo que tambien es bucle */
const JUNTA={scratch:['scratch_corto','scratch_largo'],fuego:['llama'],brasas:['chispa'],respira:['exhala'],latido:['late'],gente:['publico'],diamante:['cristal'],sube_rareza:['sube'],'gruñido':['grunido'],nace:['bebe']};
/* cuanto varia solo cada vez que suena (en semitonos). Lo que canta una nota no se mueve */
const FIJO=/^(remate|sube|puntos|premio|repetido|estalla|canta|subida|aspira)/;
const LAZO={
 fuego:{c:[['fuego',k=>.55+.45*k,k=>k*2.5]],f:k=>1100*Math.pow(8,k)},
 brasas:{c:[['brasas',k=>.7+.5*k,k=>k*2],['calor',k=>k*k*.9,k=>k*5]],f:k=>2600*Math.pow(6,k)},
 calor:{c:[['calor',k=>.4+.6*k,k=>k*5]],f:k=>500*Math.pow(14,k)},
 diamante:{c:[['canta1',k=>.9-.35*k,k=>k*5],['canta2',k=>Math.pow(k,1.3)*1.15,k=>k*5]],f:k=>3200*Math.pow(5,k)},
 derrite:{c:[['derrite',k=>.5+.5*k,k=>k*3]],f:k=>2500*Math.pow(6,k)},
 /* lo que chupa el cofre o el huevo antes de reventar */
 aspira:{c:[['viento',k=>.8+.4*k,k=>k*7]],f:k=>3000*Math.pow(5,k)},
 gente:{c:[['gente',k=>.6+.8*k,k=>k*1.5]],f:k=>1300*Math.pow(8,k)},
 /* estos no son una vuelta: son golpes sueltos con un ritmo que la tension apura */
 respira:{s:(i,k)=>i%2?['exhala',2.75-1.1*k,k*2]:['inhala',2.15-.75*k,k*3]},
 latido:{s:(i,k)=>['late',(1.28-.86*k)*(.97+Math.random()*.06),k*1.5]},
 golpecito:{s:(i,k)=>['golpecito',(1.05*Math.pow(.13,k))*(.55+Math.random()*.9),k*3-1+Math.random()*2]}};
LAZO.golpecitos=LAZO.golpecito;
const nada=()=>{},med=s=>Math.pow(2,s/12);
function crea(ops){ops=ops||{};let A=ops.ctx||null,mas,fx,bt,cinta,rv,mudo=false,vol=1,ultRes=-1e9,uB=-1;const off=!!ops.ctx,BUF={},BYT={},CAR={},ult={},aviso={},lazos=new Set,vivos=new Set,SOBRE={};let act=null,reloj=0;
let base=ops.base;if(base==null){const s=typeof document!='undefined'&&document.currentScript&&document.currentScript.src;base=s?s.replace(/[^\/]*$/,''):''}
for(const b in MAPA)for(const n in MAPA[b])if(!/^b\d/.test(b))SOBRE[n]=b;
/* ---------- la salida: pegamento, techo blando y limitador. Nada pasa de 0,94 */
function arma(){const g=v=>{const x=A.createGain();x.gain.value=v;return x},co=(th,ra,at,re,kn)=>{const c=A.createDynamicsCompressor();c.threshold.value=th;c.ratio.value=ra;c.attack.value=at;c.release.value=re;c.knee.value=kn;return c};
mas=g(mudo?0:vol);const peg=co(-12,1.8,.014,.16,8),lim=co(-3,20,.001,.08,2),ent=g(.82),sal=g(.80),cur=new Float32Array(2049);
for(let i=0;i<2049;i++){const x=(i/1024-1)*1.0,a=Math.abs(x);cur[i]=Math.sign(x)*(a<.7?a:.7+.24*Math.tanh((a-.7)/.24))}
const cl=A.createWaveShaper();cl.curve=cur;cl.oversample='2x';ent.connect(peg);peg.connect(lim);lim.connect(sal);sal.connect(cl);cl.connect(mas);mas.connect(A.destination);
fx=g(1);fx.connect(ent);bt=g(.82);bt.connect(ent);
/* sala corta en estereo para que el beat, que viaja en mono, tenga ancho */
const n=Math.floor(A.sampleRate*1.15),ir=A.createBuffer(2,n,A.sampleRate);for(let c=0;c<2;c++){const d=ir.getChannelData(c);let l=0;for(let i=0;i<n;i++){const t=i/A.sampleRate,w=(Math.random()*2-1)*Math.exp(-t*5.2)*Math.min(1,t/.012);const k=.55-.38*Math.min(1,t/.7);l+=(w-l)*k;d[i]=l}for(let k=0;k<7;k++)d[Math.floor((.006+.045*Math.random())*A.sampleRate)]+=(Math.random()<.5?-1:1)*.5*Math.pow(.8,k)}
const cv=A.createConvolver();cv.buffer=ir;rv=g(1);const hp=A.createBiquadFilter();hp.type='highpass';hp.frequency.value=260;rv.connect(hp);hp.connect(cv);cinta=g(1);cv.connect(cinta);cinta.connect(ent)}
if(A)arma();
const T=()=>A?A.currentTime:0,anda=()=>A&&(off||A.state=='running'||(typeof performance!='undefined'&&performance.now()-ultRes<700));
function listo(){try{if(!A){const C=G.AudioContext||G.webkitAudioContext;if(!C)return Promise.resolve(false);A=new C({latencyHint:'interactive'});arma();const b=A.createBuffer(1,1,A.sampleRate),s=A.createBufferSource();s.buffer=b;s.connect(A.destination);s.start(0);
 document.addEventListener('visibilitychange',()=>{if(!A)return;if(document.hidden)A.suspend().catch(nada);else{ultRes=performance.now();A.resume().catch(nada)}})}
 ultRes=performance.now();const p=A.state=='running'?Promise.resolve():A.resume();for(const b in BYT)abre(b);return Promise.resolve(p).then(()=>true,()=>false)}catch(e){return Promise.resolve(false)}}
/* ---------- bajar y abrir. Bajar se puede antes del primer toque; abrir necesita el contexto */
const baja=b=>BYT[b]||(BYT[b]=(fetch(base+b+'.m4a').then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()})).catch(()=>{setTimeout(()=>{delete BYT[b];delete CAR[b]},8000);return null}));
function abre(b){if(!MAPA[b])return Promise.resolve(null);const y=baja(b);if(!A)return y.then(()=>null);return CAR[b]||(CAR[b]=y.then(a=>a&&new Promise(k=>{try{const p=A.decodeAudioData(a.slice(0),k,()=>k(null));p&&p.catch&&p.catch(()=>k(null))}catch(e){k(null)}})).then(u=>{if(!u)return null;
 /* la marca del principio dice cuanto silencio metio este navegador al abrir el archivo */
 const d=u.getChannelData(0),n=Math.min(d.length,Math.floor(u.sampleRate*.165));let m=0,j=0;for(let i=0;i<n;i++){const v=Math.abs(d[i]);if(v>m){m=v;j=i}}return BUF[b]={u,o:m>.3?j/u.sampleRate:.062}}))}
const carga=q=>{const L=new Set;for(const x of [].concat(q==null?Object.keys(ESCENAS):q)){if(ESCENAS[x])ESCENAS[x].forEach(b=>L.add(b));else if(MAPA[x])L.add(x);else for(const n of nombres(x))SOBRE[n]&&L.add(SOBRE[n])}return Promise.all([...L].map(abre)).then(()=>true,()=>false)};
const nombres=n=>{if(LAZO[n]&&LAZO[n].c&&!JUNTA[n])return LAZO[n].c.map(c=>c[0]);if(JUNTA[n])return JUNTA[n].concat(LAZO[n]&&LAZO[n].c?LAZO[n].c.map(c=>c[0]):[]);return [n]};
const avisa=n=>{if(!aviso[n]){aviso[n]=1;try{console.warn('SON: no existe el sonido «'+n+'»')}catch(e){}}};
/* ---------- una muestra */
function suena(b,m,o){if(o.pan)o.g*=1.414;/* o: t, g, r(razon), pan, sale, dur, vuelta */const B=BUF[b];if(!B||!A)return null;const s=A.createBufferSource(),g=A.createGain(),t=Math.max(o.t,T());s.buffer=B.u;s.playbackRate.value=o.r||1;g.gain.value=o.g;s.connect(g);let f=g;
 if(o.pan&&A.createStereoPanner&&B.u.numberOfChannels==1||o.pan&&A.createStereoPanner&&(o.g/=1.414,g.gain.value=o.g,1)){const p=A.createStereoPanner(),L=m[1]/(o.r||1);if(Array.isArray(o.pan)){p.pan.setValueAtTime(o.pan[0],t);p.pan.linearRampToValueAtTime(o.pan[1],t+L)}else p.pan.value=Math.max(-1,Math.min(1,o.pan));g.connect(p);f=p}
 f.connect(o.sale||fx);if(o.manda){const w=A.createGain();w.gain.value=o.manda;g.connect(w);w.connect(rv)}
 const i=B.o+m[0];if(o.vuelta){s.loop=true;s.loopStart=i;s.loopEnd=i+m[1];s.start(t,i+(o.desde||0)%m[1])}else s.start(t,i+(o.salta||0),(o.dur?Math.min(m[1],o.dur*(o.r||1)):m[1]-(o.salta||0))+.004);
 const v={s,g,t};vivos.add(v);s.onended=()=>{vivos.delete(v);try{g.disconnect()}catch(e){}};v.para=(d,cu)=>{try{const q=Math.max(cu||0,T()),k=d||.02;g.gain.cancelScheduledValues(q);g.gain.setValueAtTime(o.g,q);g.gain.linearRampToValueAtTime(0,q+k);s.stop(q+k+.02)}catch(e){}};return v}
function elige(L,cl,v){if(v!=null)return L[((v%L.length)+L.length)%L.length];if(L.length<2)return L[0];let i;do i=Math.floor(Math.random()*L.length);while(i===ult[cl]);ult[cl]=i;return L[i]}
const MUDA={dur:0,pega:0,para:nada};
function toca(n,o){o=o||{};try{const J=JUNTA[n]||[n],L=[];for(const j of J)if(SOBRE[j])for(const m of MAPA[SOBRE[j]][j])L.push([SOBRE[j],m,j]);if(!L.length){avisa(n);return MUDA}
 const [b,m,j]=elige(L,n,o.v);if(!anda())return MUDA;if(!BUF[b]){const p=T();abre(b).then(()=>{if(BUF[b]&&T()-p<.3)dispara(b,m,j,o)});return {dur:m[1],pega:m[3]||0,para:nada}}return dispara(b,m,j,o)}catch(e){return MUDA}}
function dispara(b,m,j,o){const fijo=FIJO.test(j),r=med((o.tono||0)+(fijo?0:(Math.random()-.5)*.7)),t=o.a!=null?o.a:T()+(o.en||0)-(o.pega?(m[3]||0)/r:0),v=suena(b,m,{t,g:m[2]*(o.vol==null?1:o.vol)*(fijo?1:.9+Math.random()*.2),r,pan:o.pan});return v?{dur:m[1]/r,pega:(m[3]||0)/r,para:s=>v.para(s||.05)}:MUDA}
/* ---------- bucles */
function bucle(n,o){o=o||{};const D=LAZO[n],M={vol:nada,tono:nada,tension:nada,para:nada,alPulso:nada};if(!D){avisa(n);return M}let V=o.vol==null?1:o.vol,K=o.tension||0,Z=o.tono||0,fin=false,gm=null,fl=null,cs=[],pul=[],i=0,sig=0;const ent=o.entra==null?.25:o.entra;
 const ram=(p,v,s)=>{const t=T();try{p.cancelScheduledValues(t);p.setTargetAtTime(v,t,Math.max(.004,(s||0)/3))}catch(e){}};
 const pone=s=>{if(!gm)return;if(fl)ram(fl.frequency,Math.min(18000,D.f(K)),s);cs.forEach((c,q)=>{ram(c.g.gain,c.m[2]*D.c[q][1](K),s);ram(c.s.playbackRate,med(Z+D.c[q][2](K)),s)})};
 const nec=D.c?D.c.map(c=>c[0]):[0,1].map(q=>D.s(q,0)[0]);
 const va=()=>{if(fin||!A||gm)return;gm=A.createGain();gm.gain.value=0;gm.connect(fx);ram(gm.gain,V,ent);
  if(D.c){fl=A.createBiquadFilter();fl.type='lowpass';fl.frequency.value=Math.min(18000,D.f(K));fl.Q.value=.4;fl.connect(gm);for(const c of D.c){const b=SOBRE[c[0]],m=MAPA[b][c[0]][0];if(!BUF[b]){gm.disconnect();gm=null;cs=[];return}cs.push(Object.assign(suena(b,m,{t:T(),g:m[2]*c[1](K),r:med(Z+c[2](K)),sale:fl,vuelta:1,desde:Math.random()*m[1]}),{m}))}}else sig=T()+.05};
 const h={vol(v,s){V=v;gm&&ram(gm.gain,v,s==null?.1:s)},tono(v,s){Z=v;pone(s==null?.1:s)},tension(k,s){K=Math.max(0,Math.min(1,k));pone(s==null?.08:s)},alPulso(f){pul.push(f);return h},
  para(s){if(fin)return;fin=true;s=s==null?.3:s;lazos.delete(h);if(gm){ram(gm.gain,0,s);const g=gm;cs.forEach(c=>{try{c.s.stop(T()+s*1.6+.05)}catch(e){}});if(!off)setTimeout(()=>{try{g.disconnect()}catch(e){}},s*1600+2500)}},
  _t(H){if(D.s&&gm&&!fin)while(sig<H){if(sig<T()-.3)sig=T()+.03;const [nm,seg,z]=D.s(i++,K),b=SOBRE[nm],m=b&&elige(MAPA[b][nm],nm);if(m&&BUF[b]){const r=med(Z+z);suena(b,m,{t:sig,g:m[2]*(.85+.15*Math.random())*(.75+.35*K),r,sale:gm});const q=sig;pul.forEach(f=>luego(q,()=>f({tipo:nm,t:q,dur:m[1]/r})))}sig+=seg}}};
 lazos.add(h);if(!A)listo();if(A)Promise.all(nec.map(x=>abre(SOBRE[x]))).then(va);if(nec.every(x=>BUF[SOBRE[x]]))va();tic();return h}
/* ---------- el reloj: mira un poco adelante y deja todo agendado con la hora del audio */
function luego(t,f){if(off)return f();const d=(t-T()+.012+(A.outputLatency||0))*1000;setTimeout(()=>{try{f()}catch(e){setTimeout(()=>{throw e})}},Math.max(0,d))}
function pasa(H){lazos.forEach(l=>l._t(H));if(act)act._t(H)}
function tic(){if(off||reloj)return;reloj=setInterval(()=>{if(!lazos.size&&!act){clearInterval(reloj);reloj=0;return}if(anda())pasa(T()+.13)},25)}
/* ---------- el beat */
function beat(q,ops2){ops2=ops2||{};if(q==null)do q=Math.floor(Math.random()*BEATS.length);while(BEATS.length>1&&q===uB);q=((q%BEATS.length)+BEATS.length)%BEATS.length;uB=q;if(act)act.para(.05);
 const D=BEATS[q],B='b'+q,P=60/D.bpm/4,PU=D.bpm>120?8:4,V=D.vol,W=G_=>{const x=A.createGain();x.gain.value=G_;return x};let K=0,t0=0,p=0,go=[],vivo=true,mel=null,ba=null,ab=null,N=null,estado='sube',desde=0,cu=null,cama=0,espera=null,rol=[],colg=[],gen=0;
 const S=n=>MAPA[B]&&MAPA[B][n],hum=()=>(Math.random()-.5)*2*D.ten;
 const nodos=()=>{if(N||!A)return N;N={s:W(1),hp:A.createBiquadFilter(),lp:A.createBiquadFilter(),bat:W(1),baj:W(1),mel:W(0),ml:A.createBiquadFilter(),du:W(1),man:W(0)};N.hp.type='highpass';N.hp.frequency.value=22;N.hp.Q.value=.5;N.lp.type='lowpass';N.lp.frequency.value=19000;N.lp.Q.value=.3;N.ml.type='lowpass';N.ml.frequency.value=2100;N.ml.Q.value=.5;
  N.bh=A.createBiquadFilter();N.bh.type='highpass';N.bh.frequency.value=36;N.bh.Q.value=.6;N.bm=A.createBiquadFilter();N.bm.type='peaking';N.bm.frequency.value=620;N.bm.Q.value=.5;N.bm.gain.value=V.q||5;N.bat.connect(N.hp);N.baj.connect(N.bh);N.bh.connect(N.bm);N.bm.connect(N.du);N.ml.connect(N.mel);N.mel.connect(N.du);N.mel.connect(N.man);N.man.gain.value=.30;N.man.connect(rv);N.du.connect(N.hp);N.hp.connect(N.lp);N.lp.connect(N.s);N.s.connect(bt);N.s.gain.value=.74;return N};
 const av=(tipo,t,f,x)=>{const ge=gen;if(go.length)luego(t,()=>{if(vivo&&ge==gen)go.forEach(g=>g(Object.assign({tipo,t,fuerza:f},x)))})};
 const pega=(n,t,g,o)=>{const L=S(n);if(!L)return null;return suena(B,elige(L,B+n),Object.assign({t,g:.891*g,sale:N.bat},o))};
 const bajo=(e,t,g)=>{const L=S('b');if(!L)return;const r=med(e[1]-D.br),d=e[2]*P,v=suena(B,L[0],{t,g:.9*V.b*g,r,sale:N.baj,dur:d+.03});if(!v)return;if(ba)ba.para(.012,t);ba=v;if(e[3]!=null){v.s.playbackRate.setValueAtTime(r,t+d*.45);v.s.playbackRate.exponentialRampToValueAtTime(med(e[3]-D.br),t+d*.45+Math.min(.13,d*.4))}v.g.gain.setValueAtTime(.9*V.b*g,t+d-.012);v.g.gain.linearRampToValueAtTime(0,t+d+.028);av('bajo',t,1,{nota:e[1],dur:d})};
 const empMel=t=>{const L=S('m');if(!L)return;const m=L[0],r=m[1]/(64*P);mel=suena(B,m,{t,g:.891,r,sale:N.ml,vuelta:1})};
 const empieza=t=>{t0=t;p=0;empMel(t)};
 const F=c=>c=='.'?0:c=='r'?.6:c=='t'?.55:(+c)/9;
 const paso=(i,t)=>{const c=(i>>4)%4,s=i%16,dr=estado=='drop',ti=t+(i&1?P*D.swing:0),x=dr?1:.9;const Kk=(cu&&t>cu.t+cu.d*.5)?0:F(D.k[c][s]);
  if(K>0){if(Kk){const u=Math.max(T(),ti);pega('k',u,V.k*Kk*x);const q=N.du.gain;q.setTargetAtTime(1-D.duck,u,.004);q.setTargetAtTime(1,u+.055,.06);av('bombo',u,Kk)}
   const sn=cu&&t>=cu.t-.01?0:F(D.s[c][s]);if(sn){const u=ti+D.tarde+(sn<.5?hum():0);pega('s',u,V.s*Math.pow(sn,1.25)*x,{manda:.16});if(sn>.5)av('caja',u,sn)}
   if(D.c&&!(cu&&t>=cu.t-.01)){const v=F(D.c[c][s]);if(v)pega('c',ti+D.tarde+.004,V.c*v*x,{manda:.2})}
   const h=D.h[c][s],hv=F(h);if(hv){const n=h=='r'?2:h=='t'?3:1;for(let k=0;k<n;k++){const u=ti+hum()*(n>1?.3:1)+k*P/n;if(ab){ab.para(.012,u);ab=null}pega('h',u,V.h*hv*(.85+.3*Math.random())*(n>1?.7+.3*k/(n-1):1),{pan:.18})}av('plato',ti,hv)}
   const o=F(D.o[c][s])||(dr&&S('o')&&PU==4&&s%4==2&&c%2?.55:0)||(dr&&S('o')&&PU==8&&s==6?.5:0);if(o)ab=pega('o',ti+.001,V.o*o,{pan:.18,manda:.06});
   const xv=F(D.x[c][s]);if(xv)pega('x',ti+hum(),V.x*xv*x,{pan:-.34,manda:.12});}
  if(K>1&&!(cu&&t>cu.t+cu.d*.5))for(const e of D.b)if(Math.floor(e[0])==i%64)bajo(e,ti+(e[0]%1)*P+D.tarde*.6,x)};
 const h={i:q,n:D.n,bpm:D.bpm,pulso:PU*P,compas:16*P,capas:['bateria','bajo','melodia'],get cuantas(){return K},get listo(){return espera||Promise.resolve(!!BUF[B])},get estado(){return estado},
  /* capa(1) bateria · capa(2) + bajo · capa(3) + melodia. Entra en el paso siguiente, sin romper el compas */
  capa(k){k=Math.max(0,Math.min(3,k|0));K=k;if(!vivo||!A)return h;if(!BUF[B]){return h}nodos();if(estado=='corte'&&k>0){estado='sube';t0=0;cu=null;for(const v of rol)v.para(.01);rol=[];N.hp.frequency.cancelScheduledValues(T());N.hp.frequency.setValueAtTime(22,T())}if(k>0&&!t0)empieza(T()+.03);const t=T();N.s.gain.cancelScheduledValues(t);N.s.gain.setTargetAtTime(estado=='drop'?1:.74,t,.01);N.mel.gain.cancelScheduledValues(t);N.mel.gain.setTargetAtTime(k>2?V.m*(ops2.mel||1):0,t,.02);if(k<2&&ba){ba.para(.05);ba=null}return h},
  /* segundos que faltan para la proxima raya de n semicorcheas: para que un golpe del dibujo caiga a tiempo */
  prox(n){if(!t0||!A)return 0;const l=(n||4)*P,x=(T()-t0)%l;return x<0?-x:(l-x)%l},
  fase(){if(!t0||!A)return {paso:0,compas:0,pulso:0};const x=Math.max(0,(T()-t0)/P);return {paso:x%64,compas:Math.floor(x/16)%4,pulso:(x/PU)%1}},
  /* la cuenta: n pulsos de subida desde el proximo pulso, y se corta sola justo al final */
  cuenta(n,o){o=o||{};n=n||4;const CU=4,d=n*CU*P;if(!vivo||!A||!BUF[B]||!anda())return {en:0,dur:d,total:d};nodos();if(!t0)empieza(T()+.03);let e=h.prox(CU);const t=T()+e;cu={t,d};const a=N.hp.frequency;a.cancelScheduledValues(T());a.setValueAtTime(30,t);a.exponentialRampToValueAtTime(420,t+d);
   const M=SOBRE.subida&&BUF[SOBRE.subida]&&MAPA[SOBRE.subida].subida[0];if(M){const r=Math.max(.7,Math.min(1.5,M[1]/d)),l=M[1]/r,q=Math.max(0,l-d);rol.push(suena(SOBRE.subida,M,{t:t+d-l+q,g:M[2]*1.05,r,salta:q*r}))}
   const R=[];for(let k=0;k<n;k++){const u=t+k*CU*P,f=n-k;av('cuenta',u,1,{va:f});const dv=k<n/2?1:k<n-1?2:4;for(let j=0;j<dv;j++)R.push([u+j*CU*P/dv,(k+j/dv)/n])}for(const [u,k] of R)rol.push(pega('s',u,V.s*(.22+.62*k*k),{r:1+.12*k,manda:.12}));rol=rol.filter(Boolean);
   if(o.corta!==false){cu.fin=t+d;corte(t+d)}return {en:e,dur:d,total:e+d}},
  /* todo se calla de golpe, como cuando el DJ apaga el plato */
  corta(){if(!vivo||!A||!N)return h;if(estado=='corte'){if(!cu||!cu.fin||cu.fin-T()<.06)return h;gen++;for(const v of rol)v.para(.012);for(const v of colg)v.para(.012);colg=[];rol=[];cu=null}corte(T());return h},
  /* el drop: golpe, remate de la rareza y el beat entero con los filtros abiertos. Ocho compases fuerte y despues queda de fondo */
  suelta(r,o){o=o||{};if(!vivo||!A||!anda())return {en:0};const t=T()+.03;for(const v of rol)if(v.t+.02>T()-2)v.para(.01);rol=[];for(const v of colg)v.para(.01);colg=[];const I=SOBRE.impacto,M=I&&BUF[I]&&MAPA[I].impacto[0];r=r==null?0:r;if(M)suena(I,M,{t,g:M[2]*(.72+.056*r)});if(o.remate!==false)remate(r,{a:t,vol:.9});if(!BUF[B])return {en:.03};
   if(mel){mel.para(.01);mel=null}if(ba){ba.para(.01);ba=null}nodos();cu=null;K=3;estado='drop';const g=(x,v)=>{x.cancelScheduledValues(T());x.setValueAtTime(v,t)};g(N.hp.frequency,22);g(N.lp.frequency,19000);g(N.ml.frequency,16000);g(N.mel.gain,V.m*1.12*(ops2.mel||1));g(N.man.gain,.42);g(cinta.gain,1);
   N.s.gain.cancelScheduledValues(T());N.s.gain.setValueAtTime(.62,t);N.s.gain.linearRampToValueAtTime(1,t+[.5,.8,1.1,1.6,2.1,2.7][r]);empieza(t);cama=t+(o.compases||8)*16*P;tic();return {en:.03,compas:16*P}},
  alGolpe(f){go.push(f);return h},
  para(s){if(!vivo)return;vivo=false;if(act===h)act=null;s=s==null?.6:s;if(N){const t=T();N.s.gain.cancelScheduledValues(t);N.s.gain.setTargetAtTime(0,t,Math.max(.005,s/3));if(mel)mel.para(s*1.6);const x=N;if(!off)setTimeout(()=>{try{x.s.disconnect();x.man.disconnect()}catch(e){}},s*1600+1200)}},
  _t(H){if(!vivo||!t0||!N||!BUF[B])return;if(estado=='corte'&&!(cu&&cu.fin>T()))return;if(t0+p*P<T()-.25)p=Math.ceil((T()-t0)/P);while(t0+p*P<H){const t=t0+p*P;if(cu&&cu.fin&&t>=cu.fin-.004)return;if(K>0)paso(p,t);p++}if(cama&&T()>cama){cama=0;const t=T();N.s.gain.setTargetAtTime(.42,t,.5);N.lp.frequency.setTargetAtTime(3800,t,.5)}}};
 const corte=t=>{estado='corte';const g=N.s.gain;g.cancelScheduledValues(t);g.setValueAtTime(.74,t);g.linearRampToValueAtTime(0,t+.014);N.man.gain.cancelScheduledValues(t);N.man.gain.setValueAtTime(0,t+.01);cinta.gain.cancelScheduledValues(t);cinta.gain.setValueAtTime(1,t);cinta.gain.linearRampToValueAtTime(0,t+.05);N.hp.frequency.cancelScheduledValues(t+.001);N.hp.frequency.setValueAtTime(22,t+.05);if(mel){mel.para(.02,t);colg.push(mel);mel=null}if(ba){ba.para(.01,t);colg.push(ba);ba=null}const M=SOBRE.freno&&BUF[SOBRE.freno]&&elige(MAPA[SOBRE.freno].freno,'freno');if(M){const v=suena(SOBRE.freno,M,{t,g:M[2]});v&&colg.push(v)}av('corte',t,1);if(!(cu&&cu.fin))t0=0};
 act=h;if(!A&&!off)listo();if(A&&!BUF[B])espera=abre(B).then(()=>{espera=null;if(vivo&&K)h.capa(K);return !!BUF[B]});tic();return h}
/* si dos partes del dibujo lo piden a la vez, suena una */
let uR=-9;function remate(r,o){r=Math.max(0,Math.min(5,r|0));const t=o&&o.a!=null?o.a:T()+(o&&o.en||0);if(Math.abs(t-uR)<1.5)return MUDA;if(anda())uR=t;return toca('remate'+r,o)}
const pub={listo,carga,toca,bucle,beat,remate,
 mudo(b){mudo=!!b;if(mas){const t=T();mas.gain.cancelScheduledValues(t);mas.gain.setTargetAtTime(mudo?0:vol,t,.015)}},vol(v){vol=Math.max(0,Math.min(1.2,v));if(!mudo&&mas)mas.gain.setTargetAtTime(vol,T(),.03)},
 calla(s){s=s==null?.08:s;uR=-9;[...lazos].forEach(l=>l.para(s));if(act)act.para(s);[...vivos].forEach(v=>v.para(s))},
 get t(){return T()},get retraso(){return .012+(A&&A.outputLatency||0)},get anda(){return !!(A&&A.state=='running')},get mudado(){return mudo},get base(){return base},set base(v){base=v},
 beats:BEATS.map((b,i)=>({i,n:b.n,bpm:b.bpm})),nombres:[...new Set(Object.keys(SOBRE).concat(Object.keys(JUNTA)))].filter(n=>!/^(canta\d|inhala|exhala)$/.test(n)).sort(),bucles:Object.keys(LAZO),escenas:Object.keys(ESCENAS),
 /* cuantos segundos despues de empezar cae el golpe de cada sonido, para que el dibujo llegue a tiempo */
 pega:n=>{const j=(JUNTA[n]||[n])[0],m=SOBRE[j]&&MAPA[SOBRE[j]][j][0];return m&&m[3]||0},_crea:crea,_pasa:pasa,_BUF:BUF,_pon(b,u){CAR[b]=Promise.resolve(u);BUF[b]=u}};
return pub}
return crea({base:sonidos});
})(window);

/* ---- las piezas en 3D: geometrías, materiales y luces que comparten las escenas ---- */
const piezas=(()=>{
let T;
const azar=s=>()=>((s=Math.imul(s^s>>>15,1|s),s=s+Math.imul(s^s>>>7,61|s)^s,(s^s>>>14)>>>0)/4294967296);

/* junta muchas piezas quietas en una sola, con su color */
const planas=new WeakMap,plana=g=>{let a=planas.get(g);if(!a){const q=g.index?g.toNonIndexed():g;planas.set(g,a=[q.attributes.position.array,q.attributes.normal.array,q.attributes.position.count])}return a};
let tM,tP,tQ,tE,tS,t3,tK;
function Mole(){this.q=[];this.t=0;this.p=this.q}
Mole.prototype.pon=function(g,x,y,z,o){o=o||{};if(!tM){tM=new T.Matrix4;tP=new T.Vector3;tQ=new T.Quaternion;tE=new T.Euler;tS=new T.Vector3;t3=new T.Matrix3;tK=new T.Color}
tM.compose(tP.set(x,y,z),tQ.setFromEuler(tE.set(o.rx||0,o.ry||0,o.rz||0)),tS.set(o.sx||o.s||1,o.sy||o.s||1,o.sz||o.s||1));t3.getNormalMatrix(tM);tK.set(o.c||'#888').convertSRGBToLinear();const a=plana(g);this.q.push([a,tM.elements.slice(),t3.elements.slice(),tK.r,tK.g,tK.b]);this.t+=a[2];return this};
/* de a trozos: cada vuelta calcula unos miles de puntos y devuelve el turno */
Mole.prototype.hila=function*(){const N3=this.t*3,P=new Float32Array(N3),Q=new Float32Array(N3),K=new Float32Array(N3);let k=0,v=0;
for(const [a,m,w,r,g,b] of this.q){const A=a[0],B=a[1],n=a[2]*3;for(let i=0;i<n;i+=3,k+=3){const x=A[i],y=A[i+1],z=A[i+2],e=B[i],f=B[i+1],h=B[i+2];P[k]=m[0]*x+m[4]*y+m[8]*z+m[12];P[k+1]=m[1]*x+m[5]*y+m[9]*z+m[13];P[k+2]=m[2]*x+m[6]*y+m[10]*z+m[14];
const c=w[0]*e+w[3]*f+w[6]*h,d=w[1]*e+w[4]*f+w[7]*h,u=w[2]*e+w[5]*f+w[8]*h,l=1/(Math.sqrt(c*c+d*d+u*u)||1);Q[k]=c*l;Q[k+1]=d*l;Q[k+2]=u*l;K[k]=r;K[k+1]=g;K[k+2]=b}if((v+=n)>18000){v=0;yield}}
const o=new T.BufferGeometry();o.setAttribute('position',new T.BufferAttribute(P,3));o.setAttribute('normal',new T.BufferAttribute(Q,3));o.setAttribute('color',new T.BufferAttribute(K,3));return o};
Mole.prototype.geo=function(){const h=this.hila();let r;while(!(r=h.next()).done);return r.value};
Mole.prototype.malla=function(mat){return this.p.length?new T.Mesh(this.geo(),mat):null};

const lona=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;t.anisotropy=8;return t};
const LETRA=px=>`900 ultra-condensed ${px}px Archivo, "Arial Narrow", sans-serif`;
/* ⚠️ LOS EFECTOS DE LUZ SE PREPARAN TODOS A LA VEZ Y SIN PARAR LA PÁGINA (31/12/2026, Dlx: «subía a la torre y se me está lagueando»). three.js r128
   los pide de a uno y espera cada uno: medido, 3,5 segundos con todo congelado al abrir el primer Drop. Acá se piden juntos (`f`), se espera
   sin trabar y recién después se le cuentan a three.js los datos que no pudo leer. Sin esa función en el aparato, es como antes */
const compila=async(R,f,s)=>{R.debug.checkShaderErrors=false;const gl=R.getContext(),x=gl.getExtension('KHR_parallel_shader_compile');if(!x)return f();const ya=new Set(R.info.programs),lee=gl.getProgramParameter;gl.getProgramParameter=(p,k)=>k===35718?0:lee.call(gl,p,k);try{f()}finally{delete gl.getProgramParameter}
const P=R.info.programs.filter(p=>!ya.has(p)),t0=performance.now();if(!P.length)return;while(performance.now()-t0<9000&&P.some(p=>!gl.getProgramParameter(p.program,x.COMPLETION_STATUS_KHR)))await new Promise(k=>setTimeout(k,16));
let U;for(const p of P){const u=p.getUniforms();U=u.constructor;const n=new U(gl,p.program);u.seq=n.seq;u.map=n.map}
const m1=m=>{const q=R.properties.get(m);if(q.currentProgram&&q.uniforms)q.uniformsList=U.seqWithValue(q.currentProgram.getUniforms().seq,q.uniforms)};if(s.isMaterial)m1(s);else s.traverse(o=>[].concat(o.material||[]).forEach(m1))};
let hecho=null;
/* ¿lo 3D lo hace el procesador? Pasa sin tarjeta gráfica, o con la aceleración del navegador apagada (mucha gente la apaga para transmitir por Discord) */
const aMano=()=>{try{const g=document.createElement('canvas').getContext('webgl',{failIfMajorPerformanceCaveat:true});if(!g)return true;const x=g.getExtension('WEBGL_debug_renderer_info'),n=String(x?g.getParameter(x.UNMASKED_RENDERER_WEBGL):''),l=g.getExtension('WEBGL_lose_context');l&&l.loseContext();return /swiftshader|llvmpipe|software|basic render/i.test(n)}catch(e){return false}};
return ()=>hecho=hecho||(async()=>{T=window.THREE;const sin=aMano(),lie=document.createElement('canvas'),R=new T.WebGLRenderer({canvas:lie,antialias:!sin,alpha:true,powerPreference:'high-performance'});
R.outputEncoding=T.sRGBEncoding;R.setClearColor(0,0);R.toneMapping=T.ACESFilmicToneMapping;R.toneMappingExposure=1.15;R.shadowMap.enabled=!sin;R.shadowMap.type=T.PCFSoftShadowMap;
const E=new T.Scene,C=new T.PerspectiveCamera(40,1,.1,80);E.fog=new T.Fog('#07060c',11,26);
const ambH=()=>{const s=new T.Scene,b=new T.BoxGeometry(1,1,1),p=(c,k,x,y,z,a,l,d,l2)=>{const m=new T.Mesh(b,new T.MeshBasicMaterial({color:new T.Color(c).convertSRGBToLinear().multiplyScalar(k),side:l2||T.FrontSide}));m.position.set(x,y,z);m.scale.set(a,l,d);s.add(m)};p('#4a4d5c',.55,0,0,0,20,14,20,T.BackSide);p('#fff4e0',5,0,6.6,2,9,.2,6);p('#dfe8ff',3.2,-9.6,2,2,.2,6,7);p('#ffd0e2',1.6,9.6,1,0,.2,7,5);p('#ffffff',2,0,2.5,9.6,8,3,.2);const t=pm.fromScene(s,.039).texture;pm.dispose();return t};let pm;await compila(R,()=>pm=new T.PMREMGenerator(R),{traverse:g=>g({material:pm._blurMaterial})});const amb=ambH();
const mS=new T.MeshLambertMaterial({vertexColors:true}),mE=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
const lin=c=>new T.Color(c).convertSRGBToLinear();
const met=(c,r,m)=>new T.MeshStandardMaterial({color:lin(c),metalness:m==null?1:m,roughness:r==null?.42:r,envMap:amb,envMapIntensity:.95});
const mMet=new T.MeshStandardMaterial({vertexColors:true,metalness:1,roughness:.4,envMap:amb,envMapIntensity:1}),mMat=new T.MeshStandardMaterial({vertexColors:true,metalness:.08,roughness:.5,envMap:amb,envMapIntensity:.7});
const ORO=met('#E3A92C',.38),NEG=met('#1b1b22',.55,.25),GRI=met('#9aa0ad',.42),OSC='#0b0b10';
/* geometrias */
const G={caja:new T.BoxGeometry(1,1,1),cil:new T.CylinderGeometry(1,1,1,28),cil8:new T.CylinderGeometry(1,1,1,9),oct:new T.CylinderGeometry(1,1,1,8),bola:new T.SphereGeometry(1,20,14),bol:new T.SphereGeometry(1,9,7),ico1:new T.IcosahedronGeometry(1,1),nube:new T.IcosahedronGeometry(1,2),aro:new T.TorusGeometry(1,.1,10,44),fino:new T.TorusGeometry(1,.045,8,48),foco:new T.OctahedronGeometry(1,0),pl:new T.PlaneGeometry(1,1)};
const forma=(pts,d,b,sg,cs)=>{const s=new T.Shape;pts(s);const g=new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:b>0,bevelSize:b,bevelThickness:b,bevelSegments:sg||3,curveSegments:cs||12});g.center();return g};
const rrec=(s,w,h,r)=>{const a=w/2,b=h/2;s.moveTo(-a+r,-b);s.lineTo(a-r,-b);s.quadraticCurveTo(a,-b,a,-b+r);s.lineTo(a,b-r);s.quadraticCurveTo(a,b,a-r,b);s.lineTo(-a+r,b);s.quadraticCurveTo(-a,b,-a,b-r);s.lineTo(-a,-b+r);s.quadraticCurveTo(-a,-b,-a+r,-b)};
const rbs={},rb=(w,h,d,r)=>{const k=[w,h,d,r]+'';return rbs[k]=rbs[k]||forma(s=>rrec(s,w-2*r,h-2*r,r*.7),d-2*r,r)};
const rl=(w,h,d,r)=>{const k='l'+[w,h,d,r];return rbs[k]=rbs[k]||forma(s=>rrec(s,w-2*r,h-2*r,r*.7),d-2*r,r,1,2)};
const estr=(s,r,q)=>{for(let i=0;i<10;i++){const a=Math.PI/2+i*Math.PI/5,k=i%2?q:r;s[i?'lineTo':'moveTo'](Math.cos(a)*k,Math.sin(a)*k)}};
const esc=(s,k)=>{s.moveTo(0,1.1*k);s.quadraticCurveTo(.5*k,.96*k,.92*k,.8*k);s.lineTo(.92*k,.04*k);s.quadraticCurveTo(.86*k,-.7*k,0,-1.14*k);s.quadraticCurveTo(-.86*k,-.7*k,-.92*k,.04*k);s.lineTo(-.92*k,.8*k);s.quadraticCurveTo(-.5*k,.96*k,0,1.1*k)};
G.esc=forma(s=>{esc(s,1);const h=new T.Path;esc(h,.8);s.holes.push(h)},.2,.06);G.escF=forma(s=>esc(s,.84),.12,.02);G.escH=forma(s=>{esc(s,.7);const h=new T.Path;esc(h,.65);s.holes.push(h)},.17,.012);
G.est=forma(s=>estr(s,.46,.2),.16,.05);G.hoja=forma(s=>{s.moveTo(0,0);s.quadraticCurveTo(.2,.2,0,.62);s.quadraticCurveTo(-.2,.2,0,0)},.04,.025,1);
G.cor=forma(s=>{s.moveTo(-.5,0);s.lineTo(-.6,.52);s.lineTo(-.28,.26);s.lineTo(0,.66);s.lineTo(.28,.26);s.lineTo(.6,.52);s.lineTo(.5,0)},.16,.04);G.gema=new T.CylinderGeometry(.34,.02,.44,8);G.gema2=new T.CylinderGeometry(.22,.34,.14,8);
G.kite=forma(s=>{s.moveTo(0,.86);s.quadraticCurveTo(.46,.62,.5,.24);s.lineTo(0,-.94);s.lineTo(-.5,.24);s.quadraticCurveTo(-.46,.62,0,.86)},.09,.05);G.tapa=new T.CylinderGeometry(1,1,1,22,1,false,0,Math.PI);
const M=(g,m,x,y,z,sx,sy,sz)=>{const o=new T.Mesh(g,m);o.position.set(x||0,y||0,z||0);if(sx!=null)o.scale.set(sx,sy==null?sx:sy,sz==null?sx:sz);return o},GR=(...a)=>{const g=new T.Group;a.forEach(o=>o&&g.add(o));return g};
const dosMoles=f=>{const a=new Mole,b=new Mole;f(a,b);return GR(a.malla(mMet),b.malla(mMat))};
const somb=m=>{m.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});return m};
const basi=(c,o)=>new T.MeshBasicMaterial(Object.assign({color:lin(c),toneMapped:false},o||{})),suma=(t,c,a)=>new T.MeshBasicMaterial({map:t,color:lin(c),transparent:true,opacity:a,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,fog:false,toneMapped:false});
const haz=lona(64,128,x=>{const i=x.createImageData(64,128);for(let b=0;b<128;b++)for(let a=0;a<64;a++){const q=(a-31.5)/(9+22*(b/127)),h=Math.max(0,1-q*q),k=(b*64+a)*4;i.data[k]=i.data[k+1]=i.data[k+2]=255;i.data[k+3]=255*h*h*Math.pow(1-b/127,.8)*.9}x.putImageData(i,0,0)});
const halo=lona(128,128,x=>{const g=x.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.3,'rgba(255,255,255,.45)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,128,128)});
return {sin,T,R,G,M,rb,dosMoles,somb,basi,suma,haz,halo,lona,LETRA,amb,lin,met,ORO,NEG,Mole,compila}})().catch(e=>{hecho=null;throw e})})();
/* trazos.js */
const TZ={"magenta": "M598,237 L580,218 L566,208 L556,203 L535,196 L518,193 L504,193 L503,192 L520,186 L536,184 L562,184 L584,188 L598,192 L627,203 L626,205 L614,209 L604,217 L600,226 L598,237Z M748,293 L746,292 L737,272 L729,259 L720,252 L710,245 L708,204 L710,204 L719,217 L737,252 L745,276 L748,287 L748,293Z M858,439 L856,438 L854,429 L850,420 L839,406 L790,368 L777,357 L776,354 L800,372 L827,387 L869,406 L869,409 L858,439Z", "ojoB": "M698,376 L688,376 L666,371 L654,365 L641,354 L631,338 L626,326 L624,314 L624,302 L626,294 L632,294 L652,302 L682,320 L706,339 L718,352 L728,364 L727,368 L722,370 L698,376Z", "ojo": "M698,369 L688,369 L670,366 L655,359 L646,352 L637,338 L633,327 L631,314 L632,301 L656,311 L682,326 L706,345 L720,363 L719,364 L714,366 L698,369Z"};

/* nucleo.js */
/* APERTURAS DEL DRAGÓN: lo que comparten las cuatro.
   Tres capas: papel y dragón de atrás (2D), los huevos en 3D con borde de tinta, y lo de adelante (2D). */
const RZ=[{n:'Común',c:'#AEB8C6',cl:'#EEF2F7',os:'#3c4452'},{n:'Raro',c:'#29B298',cl:'#A4F5E2',os:'#0B5A4C'},{n:'Épico',c:'#8F4FF5',cl:'#DCC8FF',os:'#3B1488'},{n:'Mítico',c:'#F0367F',cl:'#FFC6DC',os:'#8A0E47'},{n:'Legendario',c:'#F5B81F',cl:'#FFF0B0',os:'#8A5700'},{n:'Dragón',c:'#7FD9F5',cl:'#FFFFFF',os:'#3A3F9E'}];
/* por dónde pasa el color hasta llegar al que te tocó */
const VA=[[0,0,0],[0,1,1],[0,1,2],[1,2,3],[1,3,4],[2,4,5]],MITAD=[375,1000,2500,6250,15000,25000];
const INK='#0b0a0d',TAU=6.2832,mil=n=>String(n).replace(/\B(?=(\d{3})+$)/g,'.'),cla=(v,a,b)=>Math.max(a,Math.min(b,v)),mez=(a,b,k)=>a+(b-a)*k,az=(a,b)=>a+Math.random()*(b-a),uno=a=>a[Math.floor(Math.random()*a.length)];
const sal=k=>1-Math.pow(1-k,3),ent=k=>k*k*k,sua=k=>k*k*(3-2*k),reb=k=>{const c=1.9;return 1+(c+1)*Math.pow(k-1,3)+c*Math.pow(k-1,2)},bota=k=>{const n=7.5625,d=2.75;return k<1/d?n*k*k:k<2/d?n*(k-=1.5/d)*k+.75:k<2.5/d?n*(k-=2.25/d)*k+.9375:n*(k-=2.625/d)*k+.984375};
const hx=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)),rgb=(v,a)=>`rgba(${v.map(Math.round).join()},${a==null?1:a})`,mc=(a,b,k)=>a.map((v,i)=>mez(v,b[i],k));
let quieto=false;
/* si los sonidos no llegaron, todo sigue igual pero callado */
const SO=new Proxy({},{get:(_,k)=>(...a)=>{try{const S=SON;if(S&&S[k])return S[k](...a)}catch(e){console.warn('sonido',k,e.message)}return NADA}}),NADA={vol(){},tono(){},tension(){},para(){},capa(){},cuenta(){},corta(){},suelta(){},alGolpe(){},n:'',bpm:92,then:undefined};

const ESC={};/* ESC.drop={beat:f,plato:f,…}: cada tipo tiene varios guiones */
const Ab=(()=>{
const D=dlg,q=s=>D.querySelector(s),cA=q('.c-a'),cF=q('.c-f'),/* lo de atrás llena la pantalla: sin transparencia, el navegador no tiene que mezclarlo con lo de abajo */a=cA.getContext('2d',{alpha:false}),f=cF.getContext('2d');
let T,R,PZ_,act=[],cosas=[],id=0,ult=0,t=0,vel=1,mano=null,hold=null,apr=false,esc=null,op=null,bu=[],fase='',antes='';
const E={D,a,f,W:0,H:0,u:0,pc:true,sac:0,gol:0,rayo:0,rayoC:'#fff',punta:null,mira:null,
fondoA:[22,18,38],fondoB:[8,7,14],_fa:[22,18,38],_fb:[8,7,14],papel:.5};
const base=async()=>{if(T)return;const z=await piezas();if(T)return;PZ_=z;T=PZ_.T;R=PZ_.R;if(PZ_.sin&&!sabe)niv=6;Object.assign(E,{T,R,Z:PZ_});const cv=R.domElement;cv.className='c-g';cv.removeAttribute('style');cF.before(cv)};
/* el papel de atrás: puntos de imprenta que laten con la música */
let pat=null;const puntos=()=>{const c=document.createElement('canvas'),z=26;c.width=z;c.height=z;const x=c.getContext('2d');x.fillStyle='#000';for(const [X,Y] of [[z*.25,z*.25],[z*.75,z*.75]]){x.beginPath();x.arc(X,Y,z*.17,0,TAU);x.fill()}return c};
/* ---- que no se trabe (02/01/2027; Dlx: «escuché que aún se laguean en algunos dispositivos lentos») ----
   Lo que pesa no es el 3D: es lo dibujado en 2D, sobre todo lo de ATRÁS (medido apagando una pieza a la vez: de 17 ms por cuadro, 13 eran de ahí).
   Por eso, si el aparato no da abasto, lo de atrás se dibuja primero con menos puntos y después cada dos o tres cuadros; el huevo, lo que
   ganaste y la historia siguen enteros. El último nivel es para cuando el 3D lo hace el procesador: ahí sí, el huevo con menos puntos. Cada nivel: puntos de atrás · cada cuántos cuadros se pinta · puntos del resto · cada cuántos se renueva la sombra · papelitos */
const NIV=[[1,1,1,1,1],[.8,1,1,2,1],[.7,2,1,4,.8],[.6,2,.8,4,.7],[.5,3,.66,6,.6],[.5,4,.5,12,.5],[.7,4,.32,30,.4]],NG='lg:ap-nivel';
/* arranca donde ese aparato terminó la última vez; la primera, según la memoria y los núcleos que diga tener */
let sabe=false,niv=(()=>{try{const g=localStorage.getItem(NG);if(g){sabe=true;return cla(Math.round(+g)||0,0,6)}}catch(e){}const m=navigator.deviceMemory||8,n=navigator.hardwareConcurrency||8;return m<=2?3:m<=4||n<=4?1:0})();
let vn=0,vs=0,vj=0,salta=4,bien=0,piso=0,subio=false,m0=0,nada=0,base0=0,fijo=false;
const pone=n=>{niv=cla(n,0,6);salta=4;R.shadowMap.autoUpdate=NIV[niv][3]==1;try{localStorage.setItem(NG,String(niv))}catch(e){}};
/* se mira cada medio segundo: `ms` entre un cuadro y el otro, `js` lo que tardó en armarse. Va a 30 clavados con poco trabajo = un iPhone ahorrando
   batería: bajar no ayuda, se vuelve a lo de antes y no se insiste. Si sobra, sube de a uno; si ahí no aguanta, no vuelve a probar */
const cuida=(ms,js)=>{if(salta>0){salta--;return}if(fijo||ms>900)return;vn++;vs+=ms;vj+=js;if(vs<450||vn<4)return;const m=vs/vn,j=vj/vn;vn=vs=vj=0;
if(m>23.5){bien=0;if(subio){subio=false;piso=niv+1}if(m0&&m>m0*.93)nada++;else nada=0;if(!m0)base0=niv;if(nada>1&&m<36&&j<12){pone(base0);fijo=true;return}m0=m;const to=m>45?6:5;if(niv<to)pone(Math.min(to,niv+(m>75?3:m>42?2:1)))}
else{m0=nada=0;subio=false;if(m<18.6&&j<7&&niv>piso){if(++bien>5){bien=0;subio=true;pone(niv-1)}}else bien=0}};
let falta=true;const mide=()=>{const w=D.clientWidth,h=D.clientHeight,N=NIV[niv],d0=Math.min(devicePixelRatio||1,w>900?1.5:2),d=d0*N[2],da=d0*N[0],cam=w!=E.W||h!=E.H;if(!cam&&E._d==d&&E._da==da)return;E.W=w;E.H=h;E.pc=w>h*1.05;E.u=E.pc?h*.72:Math.min(w,h*.56);
if(cam||E._da!=da){E._da=da;cA.width=w*da;cA.height=h*da;falta=true}if(cam||E._d!=d){E._d=d;cF.width=w*d;cF.height=h*d;R.setPixelRatio(d);R.setSize(w,h,false)}if(cam&&E.C){E.C.aspect=w/h;encuadra()}};
const encuadra=()=>{const C=E.C;C.fov=E.pc?34:46;C.setViewOffset(E.W,E.H,0,E.H*(E.pc?.075:.07),E.W,E.H);C.updateProjectionMatrix()};
const luces=s=>{const h=new T.HemisphereLight('#d6dcff','#2a2036',.62),d=new T.DirectionalLight('#fff3e2',1.3),r=new T.DirectionalLight('#9fb4ff',.7),p=new T.PointLight('#ffffff',0,12,1.6);d.position.set(3,8,6);d.castShadow=true;d.shadow.mapSize.set(1024,1024);Object.assign(d.shadow.camera,{left:-6,right:6,top:7,bottom:-4,near:1,far:24});d.shadow.bias=-.0006;d.shadow.normalBias=.03;r.position.set(-5,4,-5);p.position.set(0,1.2,2.8);s.add(h,d,r,p);return {h,d,r,p}};
/* ---- el tiempo ---- */
E.va=(ms,g,ez)=>new Promise(k=>{const my=id;if(quieto){g&&g(1);return setTimeout(k,Math.min(ms,90))}act.push({t:0,ms,g:g||(()=>0),ez:ez||(v=>v),k,my})});
E.espera=ms=>E.va(ms);
E.lento=async(v,ms)=>{const x=vel;vel=v;await new Promise(r=>setTimeout(r,ms));vel=x==v?1:x};
let anda=false,nc=0,dA=0,raf=0,hz=[],js=0;/* en una pantalla de 120 por segundo o más se dibuja uno de cada dos: a la vista es igual y el teléfono no se calienta */
const sobra=n=>{const q=n-raf;raf=n;if(q>2){hz.push(q);if(hz.length>16)hz.shift()}if(hz.length<12)return false;const p=hz.slice().sort((x,y)=>x-y)[3];return p<9.4&&n-ult<16.6-p/2};
const cuadro=n=>{if(!D.open){anda=false;return}if(sobra(n)){requestAnimationFrame(cuadro);return}const j0=performance.now(),ms=n-ult;if(E.s&&!quieto)cuida(ms,js);ult=n;mide();const N=NIV[niv];nc++;if(N[3]>1)R.shadowMap.needsUpdate=nc%N[3]==1;
/* la historia va por el reloj aunque se vean pocos cuadros (dv); lo que rebota o vuela, con un paso que aguante (dt) */
const dv=cla(ms/1000||.016,.001,.25)*vel,dt=Math.min(.1,dv);t+=dt;
if(hold){const ap=apr||hold.auto;hold.p=cla(hold.p+(ap?dv/hold.s:-dv*hold.baja),0,1);hold.g(hold.p,ap,dt);if(hold.p>=1){const h=hold;hold=null;h.k()}}
for(const x of act.slice()){if(!act.includes(x))continue;x.t+=dv*1000;const k=Math.min(1,x.t/x.ms);x.g(x.ez(k),k);if(k>=1){act.splice(act.indexOf(x),1);x.k()}}
if(!E.s){requestAnimationFrame(cuadro);return}
E.sac*=Math.exp(-dt*5.5);E.gol*=Math.exp(-dt*7);const sx=quieto?0:az(-1,1)*E.sac*.09,sy=quieto?0:az(-1,1)*E.sac*.09;
for(const c of cosas)c.vive(dt,t);esc&&esc.cuadro&&esc.cuadro(dt,t);
/* atrás: en un aparato lento, cada tantos cuadros */
const d=E._d,W=E.W,H=E.H;dA+=dt;if(falta||nc%N[1]==0){const dt=dA,d=E._da;dA=0;falta=false;const k=1-Math.exp(-dt*6);E._fa=mc(E._fa,E.fondoA,k);E._fb=mc(E._fb,E.fondoB,k);a.setTransform(d,0,0,d,0,0);const cy=H*.42,g=a.createRadialGradient(W/2,cy,0,W/2,cy,Math.hypot(W,H)*.62);g.addColorStop(0,rgb(mc(E._fa,[255,255,255],E.gol*.12)));g.addColorStop(1,rgb(E._fb));a.fillStyle=g;a.fillRect(0,0,W,H);
if(E.rayo>.01){a.globalAlpha=E.rayo;a.fillStyle=E.rayoC;a.beginPath();const RR=Math.hypot(W,H),n2=16,gi=quieto?0:t*.16;for(let i=0;i<n2;i++){const A=gi+i/n2*TAU;a.moveTo(W/2,cy);a.lineTo(W/2+Math.cos(A)*RR,cy+Math.sin(A)*RR);a.lineTo(W/2+Math.cos(A+Math.PI/n2)*RR,cy+Math.sin(A+Math.PI/n2)*RR)}a.fill();a.globalAlpha=1}
pat=pat||a.createPattern(puntos(),'repeat');a.save();a.globalAlpha=.16*E.papel+E.gol*.1;a.fillStyle=pat;a.translate(W/2,cy);const zz=1+E.gol*.05;a.scale(zz,zz);a.fillRect(-W,-H,W*2,H*2);a.restore();
a.save();a.translate(sx*E.u,sy*E.u);esc&&esc.atras&&esc.atras(a,dt,t);a.restore()}
/* 3D */
const C=E.C,cx=C.position.x,cY=C.position.y;C.position.x+=sx*1.6;C.position.y+=sy*1.6;C.lookAt(E.mira);R.render(E.s,C);C.position.x=cx;C.position.y=cY;
/* adelante */
f.setTransform(d,0,0,d,0,0);f.clearRect(0,0,W,H);f.save();f.translate(sx*E.u,sy*E.u);esc&&esc.frente&&esc.frente(f,dt,t);PA.pinta(f,dt);f.restore();js=performance.now()-j0;
requestAnimationFrame(cuadro)};
E.px=v=>{const p=v.clone().project(E.C);return [(p.x+1)/2*E.W,(1-p.y)/2*E.H]};
E.mas=o=>{cosas.push(o);return o};E.fuera=o=>{cosas=cosas.filter(x=>x!=o);o.g&&E.s.remove(o.g)};
/* papelitos con borde de tinta */
const PA=(()=>{const L=[];return {L,tira(n,x,y,fu,cs,o={}){if(quieto)return;const u=E.u;n=Math.ceil(n*NIV[niv][4]);for(let i=0;i<n;i++){const A=o.a==null?Math.random()*TAU:o.a+az(-.5,.5)*(o.ab||1),v=fu*u*az(.35,1.15);L.push({x,y,a:Math.cos(A)*v,b:Math.sin(A)*v-(o.a==null?fu*u*.25:0),v:az(.9,2.2),g:Math.random()*TAU,w:az(-7,7),s:u*az(.012,.034)*(o.z||1),c:cs[i%cs.length],k:o.k||0})}},
pinta(x,dt){const u=E.u;for(let i=L.length-1;i>=0;i--){const p=L[i];p.v-=dt;if(p.v<=0){L.splice(i,1);continue}p.b+=u*2.2*dt;p.a*=1-dt*.9;p.b*=1-dt*.6;p.x+=p.a*dt;p.y+=p.b*dt;p.g+=p.w*dt;const s=p.s*Math.min(1,p.v*2.5);x.save();x.translate(p.x,p.y);x.rotate(p.g);x.scale(1,.35+.65*Math.abs(Math.cos(p.g*1.3)));x.fillStyle=p.c;x.strokeStyle=INK;x.lineWidth=Math.max(1.4,s*.28);x.beginPath();if(p.k){x.moveTo(0,-s);x.quadraticCurveTo(s,-s*.4,0,s*1.3);x.quadraticCurveTo(-s,-s*.4,0,-s)}else x.rect(-s,-s*.66,s*2,s*1.32);x.stroke();x.fill();x.restore()}}}})();E.PA=PA;
/* ---- lo que se lee y se toca ---- */
const dq=q('.ap-t'),bt=q('.ir'),b2=q('.ap-o'),bm=q('.ap-m'),li=q('.ap-l');let desde=0;const recien=()=>performance.now()-desde<420;/* quien viene tocando rapido no cae en un boton que acaba de salir */
E.dice=(h,p,b)=>{dq.innerHTML=(h?`<p class="ap-h gr">${h}</p>`:'')+(p?`<p class="ap-p">${p}</p>`:'');bt.hidden=!b;if(b){bt.textContent=b;bt.focus({preventScroll:true})}D.classList.toggle('mudo',!h&&!p)};
E.toca=(h,p,b)=>new Promise(k=>{E.dice(h,p,b);fase='toca';vel=1;mano=e=>{mano=null;fase='';E.dice('','');SO.toca('toque',{vol:.5});k(e)};if(E.auto)setTimeout(()=>mano&&mano(),E.auto)});
/* mantener apretado: `s` segundos hasta llenar; si sueltas, baja */
E.manten=(h,p,b,s,g,baja)=>new Promise(k=>{E.dice(h,p,b);fase='manten';vel=1;apr=false;hold={p:0,s,g,baja:baja==null?.55:baja,auto:quieto||!!E.auto,k:()=>{fase='';apr=false;E.dice('','');k()}}});
E.flash=(c,o,ms)=>{if(quieto)return;const e=q('.ap-f');e.style.background=c;e.animate([{opacity:o},{opacity:0}],{duration:ms||420,easing:'cubic-bezier(.23,1,.32,1)'})};
E.vibra=v=>navigator.vibrate&&!quieto&&navigator.vibrate(v);
E.color=c=>D.style.setProperty('--r',c);
E.grande=n=>{const e=q('.ap-n');e.textContent=n;if(!quieto)e.animate([{opacity:0,transform:'translate(-50%,-50%) scale(1.9)'},{opacity:1,transform:'translate(-50%,-50%) scale(1)',offset:.22},{opacity:1,transform:'translate(-50%,-50%) scale(.97)',offset:.7},{opacity:0,transform:'translate(-50%,-50%) scale(.9)'}],{duration:620,easing:'cubic-bezier(.23,1,.32,1)'})};
E.fondo=(x,y)=>{E.fondoA=hx(x);E.fondoB=hx(y)};
E.bucle=n=>{const b=SO.bucle(n)||NADA;bu.push(b);return b};
/* subió de color: lo dice el fondo, el sonido y la pantalla */
E.subio=n=>{if(n<=0)return;E.color(RZ[n].c);E.fondo(RZ[n].os,'#0b0912');SO.toca('sube',{tono:n*2});E.flash(RZ[n].c,.45,360)};
/* ---- lo que ganaste ---- */
const carta=(p,i,solo)=>{const z=RZ[p.r],re=p.nota?`<em>${p.nota}</em>`:!p.re?'':solo?`<em><b>Ya lo tenías</b>${mil(MITAD[p.r])} Puntos</em>`:`<em>+${mil(MITAD[p.r])} · ya lo tenías</em>`;return `<li class="${p.id[0]=='C'?'tj':''}${re?' re':''}" style="--r:${z.c};--i:${i};--h:${p.h}"><span class="fo">${p.html||`<img src="${p.img}" alt="">`}</span><i>${p.et||z.n}</i><b class="gr">${p.n}</b><s>${p.k}</s>${re}</li>`};
E.premio=async(ps,o={})=>{const my=id;fase='gana';vel=1;const m=Math.max(...ps.map(p=>p.r)),z=RZ[m];E.color(z.c);E.dice('','');li.className='ap-l'+(ps.length==1?' solo':ps.length<4?' poca':ps.length>8?' lleno mucho':ps.length>5?' lleno':' mas');li.innerHTML=ps.map((p,i)=>carta(p,i,ps.length==1)).join('');li.hidden=false;D.classList.add('gano');op.pinta&&op.pinta(li);const L=[...li.children];
if(!quieto){L.forEach(e=>e.style.opacity=0);for(let i=0;i<L.length;i++){if(my!=id)return;const p=ps[i],e=L[i];e.style.opacity='';{const q=e.getBoundingClientRect(),dx=innerWidth/2-q.left-q.width/2,dy=innerHeight*.44-q.top-q.height/2,so=ps.length==1;e.animate([{opacity:1,transform:`translate(${dx}px,${dy}px) scale(.16) rotate(${i%2?14:-14}deg)`,filter:'brightness(4)'},{transform:`translate(0,${so?-14:-8}px) scale(1.05) rotate(${i%2?-2:2}deg)`,filter:'brightness(1.6)',offset:.62},{transform:'none',filter:'none'}],{duration:so?620:420,easing:'cubic-bezier(.23,1,.32,1)'})};SO.toca('premio',{tono:i});if(p.r>=3){E.sac=.5;E.vibra(40)}if(p.re||p.nota)setTimeout(()=>my==id&&SO.toca('repetido'),240);if(L.length>1)await E.espera(L.length>8?150:p.r>=3?430:230)}}
await E.espera(ps.length==1?750:350);if(my!=id)return;bt.textContent=op.t1||'Otra vez';b2.textContent=op.t2||'Ver los otros';bt.hidden=op.t1==='';b2.hidden=false;bm.hidden=!op.tm;bm.textContent=op.tm||'';desde=performance.now();D.classList.remove('mudo');(bt.hidden?b2:bt).focus({preventScroll:true});op.listo&&op.listo()};
/* el estallido de siempre: se va el huevo, entra el color */
E.estalla=(r,p)=>{const z=RZ[r];SO.remate(r);E.flash('#fff',.95,420+r*50);E.vibra(r>2?[80,40,140]:60);E.sac=.7+r*.22;E.gol=1;E.fondo(z.c,z.os);E.rayoC=z.cl;E.va(500,k=>E.rayo=k*.55,sal);const c=p||[E.W/2,E.H*.42];PA.tira(r>2?120:56,c[0],c[1],1.5,[z.c,z.cl,'#fff',r>3?'#E41373':'#FFD84D'])};
/* ---- abrir ---- */
const VISTO=new Set,VI={};E.veces=k=>VI[k]||0;
/* el guion sale al azar y nunca el mismo dos veces seguidas */
const ultG={};const guion=k=>{const G=Object.keys(ESC[k]),x=G.length>1?G.filter(n=>n!=ultG[k]):G,g=op.guion&&ESC[k][op.guion]?op.guion:uno(x);ultG[k]=g;return g};
/* al cerrar o pasar al siguiente se suelta lo que ocupaba la escena; lo compartido se vuelve a subir solo */
const libera=()=>{const e=E.s;if(!e)return;E.s=null;const v=new Set;e.traverse(o=>{if(o.geometry&&!v.has(o.geometry)){v.add(o.geometry);o.geometry.dispose()}if(o.isInstancedMesh)o.dispose();if(o.shadow&&o.shadow.map){o.shadow.map.dispose();o.shadow.map=null}for(const m of [].concat(o.material||[]))for(const k of ['map','alphaMap','emissiveMap'])if(m[k]&&!v.has(m[k])){v.add(m[k]);m[k].dispose()}});R.renderLists.dispose()};
async function abre(o){op=o;quieto=!!o.quieto;const my=++id;if(!T){await base();if(my!=id)return}libera();act=[];cosas=[];hold=null;mano=null;fase='';vel=1;PA.L.length=0;bu.forEach(b=>b.para(.1));bu=[];SO.calla();Object.assign(E,{sac:0,gol:0,rayo:0,papel:.5,auto:o.auto||0});VI[o.tipo]=(VI[o.tipo]||0)+1;
const s=new T.Scene,C=new T.PerspectiveCamera(34,1,.1,90);E.s=s;E.C=C;E.mira=new T.Vector3(0,.6,0);C.position.set(0,2.4,9);E.L=luces(s);E.W=0;vn=vs=vj=m0=nada=bien=0;salta=6;nc=dA=js=0;R.shadowMap.autoUpdate=NIV[niv][3]==1;E.fondo('#1d1733','#0b0912');E._fa=E.fondoA;E._fb=E.fondoB;E.color('#fff');
li.hidden=true;li.innerHTML='';D.classList.remove('gano','mal');b2.hidden=true;bm.hidden=true;E.dice('','');D.dataset.q=o.tipo;const abierto=D.open;if(!abierto){D.showModal();antes=document.documentElement.style.overflow;document.documentElement.style.overflow='hidden'}mide();const g=guion(o.tipo);E.guion=g;D.dataset.g=g;SO.carga(o.tipo);await document.fonts.load('900 60px Archivo');if(my!=id)return;
/* lo que salió lo decide el servidor: se pide al empezar y se espera con la pantalla ya abierta */
if(o.pide){E.dice('Ya viene','');let x=null;try{x=await o.pide()}catch(e){x=null}if(my!=id)return;if(!x||!x.ps){fase='mal';D.classList.add('mal');desde=performance.now();E.dice(x&&x.h||'No se pudo abrir',x&&x.p||'Revisa tu conexión. Tu Drop sigue guardado.','');b2.textContent='Cerrar';b2.hidden=false;b2.focus({preventScroll:true});return}Object.assign(o,x);E.dice('','')}

E.vivo=()=>my==id&&D.open;const V=E.va,wrap=x=>x;const nueva=!VISTO.has(g);if(nueva){VISTO.add(g);E.dice('Ya viene','');await new Promise(k=>requestAnimationFrame(()=>setTimeout(k,30)));if(my!=id)return}esc=ESC[o.tipo][g](E,o);/* los materiales se preparan aquí, con la pantalla quieta, y no a mitad de la historia */try{await PZ_.compila(R,()=>R.compile(s,C),s)}catch(e){console.warn('efectos',e.message)}if(my!=id)return;if(nueva)E.dice('','');if(!anda){anda=true;ult=performance.now();requestAnimationFrame(cuadro)}
op.empieza&&op.empieza();try{await esc.corre(o)}catch(e){if(E.vivo()){console.error(e);await E.premio(o.ps)}}/* si la escena falla, lo que ganaste se ve igual */}
const da=e=>{SO.listo();if(fase=='toca'&&mano)return mano(e);if(!fase&&vel==1&&!hold)vel=op&&op.prisa?1:2.2};
bt.onclick=()=>{if(fase=='gana'){if(!recien()&&op.sigue)op.sigue()}else if(fase!='manten')da()};bm.onclick=()=>{if(fase=='gana'&&!recien()&&op.todos)op.todos()};b2.onclick=()=>{if(!recien())D.close()};q('.ap-x').onclick=()=>D.close();
const S=q('.ap-s');S.onclick=()=>{const m=S.getAttribute('aria-pressed')=='true';S.setAttribute('aria-pressed',!m);S.textContent=m?'Sin sonido':'Con sonido';SO.mudo(m)};
D.addEventListener('pointerdown',e=>{if(e.target.closest('.ap-a')||fase=='gana')return;if(fase=='manten'){SO.listo();apr=true;return}if(e.target.closest('button'))return;esc&&esc.baja&&esc.baja(e);da(e)});
D.addEventListener('pointermove',e=>esc&&esc.mueve&&esc.mueve(e));['pointerup','pointercancel','pointerleave'].forEach(k=>D.addEventListener(k,e=>{apr=false;esc&&esc.suelta&&esc.suelta(e)}));D.addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('keydown',e=>{if(!D.open||!(e.key=='Enter'||e.key==' '))return;if(fase=='manten'){e.preventDefault();apr=true;return}if(!(D.getRootNode().activeElement||D).closest('button')&&!e.repeat){e.preventDefault();da()}});addEventListener('keyup',()=>apr=false);
D.addEventListener('close',()=>{id++;setTimeout(()=>D.open||libera(),60);act=[];hold=null;mano=null;bu.forEach(b=>b.para(.1));bu=[];SO.calla();esc=null;document.documentElement.style.overflow=antes;if(R)R.setSize(2,2,false);cA.width=cF.width=2;E.W=0;E._d=E._da=0;op&&op.cerrar&&op.cerrar()});
return {abre,E,base,suena:v=>{S.setAttribute('aria-pressed',!!v);S.textContent=v?'Con sonido':'Sin sonido';SO.mudo(!v)},get fase(){return fase}}})();

/* huevos.js */
/* LOS HUEVOS. Uno de escamas (el color es la rareza) y uno de diamante (Star Dragon).
   Los dos hablan igual: { g, tinte(r,ms), raja(n), late(f), aplasta(f), luz, calor, estalla(f), vive(dt,t) } */
const HUEVO=(()=>{
let T,Z,ESCAMA,BASE=null,HULL=null;
/* tres tonos por rareza: hondo, medio y borde claro */
const TON=[['#454e5e','#8b97a9','#e3e9f1'],['#064a40','#1fa58a','#8dffe2'],['#2f0d7c','#7c36ee','#d3b8ff'],['#74002f','#ea2370','#ffb3d0'],['#7d4300','#f2a90a','#fff0a8'],['#1d2a9c','#3fb4ea','#f2fdff']];
const COR=['#ffe9b0','#d6fff4','#f0e2ff','#ffe0ec','#fff6cc','#ffffff'];
const N_PED=24;
const az0=s=>()=>((s=Math.imul(s^s>>>15,1|s),s=s+Math.imul(s^s>>>7,61|s)^s,(s^s>>>14)>>>0)/4294967296);
/* el perfil: más fino arriba que abajo */
const perfil=t=>[Math.sin(t)*(.86-.12*Math.cos(t)-.05*Math.cos(t)*Math.cos(t)),Math.cos(t)*1.1];
const punto=(t,q,m)=>{const [r,y]=perfil(t);return new T.Vector3(Math.sin(q)*(r+m),y+Math.cos(t)*m,Math.cos(q)*(r+m))};
/* la cáscara: escamas como tejas, repartidas en pedazos irregulares */
const cascara=()=>{if(BASE)return BASE;const s=new T.Shape;s.moveTo(0,.5);s.quadraticCurveTo(.5,.46,.5,.05);s.quadraticCurveTo(.46,-.28,0,-.62);s.quadraticCurveTo(-.46,-.28,-.5,.05);s.quadraticCurveTo(-.5,.46,0,.5);
ESCAMA=new T.ExtrudeGeometry(s,{depth:.1,bevelEnabled:true,bevelSize:.05,bevelThickness:.06,bevelSegments:2,curveSegments:5});ESCAMA.translate(0,0,-.05);const P=ESCAMA.index?ESCAMA.toNonIndexed():ESCAMA,pa=P.attributes.position.array,na=P.attributes.normal.array,nv=P.attributes.position.count;
const R=az0(41),sem=[];for(let i=0;i<N_PED;i++){const y=1-(i+.5)/N_PED*2,q=i*2.39996+R()*.5;sem.push(new T.Vector3(Math.sin(q)*Math.sqrt(1-y*y),y*1.02,Math.cos(q)*Math.sqrt(1-y*y)))}
const PED=sem.map(()=>({p:[],n:[],c:[],m:new T.Vector3,k:0})),F=11,m4=new T.Matrix4,v=new T.Vector3,w=new T.Vector3;
for(let j=0;j<=F;j++){const t=.12+j*(Math.PI-.3)/F,[r]=perfil(t),m=Math.max(5,Math.round(r*17));for(let i=0;i<m;i++){const q=(i+(j%2)*.5)/m*TAU,o=punto(t,q,.0),ar=punto(Math.max(.01,t-.05),q,0),n=new T.Vector3(Math.sin(q)*Math.sin(t),Math.cos(t)*.8,Math.cos(q)*Math.sin(t)).normalize();
const up=ar.sub(o);up.addScaledVector(n,-up.dot(n)).normalize();n.addScaledVector(up,.2).normalize();up.addScaledVector(n,-up.dot(n)).normalize();const de=new T.Vector3().crossVectors(up,n),an=Math.max(.2,r*TAU/m*1.12),al=.42;
m4.makeBasis(de,up,n);let b=0,bd=9;sem.forEach((x,k)=>{const d=x.distanceTo(w.set(o.x*1.2,o.y,o.z*1.2));if(d<bd){bd=d;b=k}});const ped=PED[b],to=R();
for(let e=0;e<nv;e++){v.set(pa[e*3]*an,pa[e*3+1]*al,pa[e*3+2]*.34);const punta=cla(.5-pa[e*3+1]*.9,0,1),cara=na[e*3+2]>.6?1:0;v.applyMatrix4(m4).add(o).addScaledVector(n,.02);ped.p.push(v.x,v.y,v.z);w.set(na[e*3],na[e*3+1],na[e*3+2]).applyMatrix4(m4).normalize();ped.n.push(w.x,w.y,w.z);ped.c.push(cla(.12+to*.42+punta*.62-(1-cara)*.35,0,1),cara*cla((punta-.74)*2.2,0,.55),to)}ped.m.add(o);ped.k++}}
const hace=L=>{const g=new T.BufferGeometry;for(const [k,a] of [['position','p'],['normal','n'],['color','c']])g.setAttribute(k,new T.Float32BufferAttribute([].concat(...L.map(x=>x[a])),3));return g};
const L=PED.filter(p=>p.k);return BASE={todo:hace(L),ped:L.map(p=>({geo:hace([p]),m:p.m.clone().multiplyScalar(1/p.k)}))}};
/* el borde de tinta: la misma pieza, un poco más grande y vista por dentro */
const tinta=g=>{const m=new T.MeshBasicMaterial({color:'#0b0a0d',side:T.BackSide});m.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',`vec3 transformed=position+normalize(position*vec3(1.,.72,1.))*${(g||.05).toFixed(3)};`)};m.customProgramCacheKey=()=>'ti'+(g||.05);return m};
/* el color sube por el huevo como si se llenara, con un filo de luz */
const matEsc=()=>{const u={a:{value:[]},b:{value:[]},k:{value:1},br:{value:0},bo:{value:new T.Color('#fff')},ca:{value:0},iri:{value:0}};const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.42,metalness:.1,envMap:Z.amb,envMapIntensity:.8});
m.onBeforeCompile=s=>{Object.assign(s.uniforms,{uA:u.a,uB:u.b,uK:u.k,uBr:u.br,uBo:u.bo,uCa:u.ca,uIri:u.iri});s.vertexShader='varying float vH;\n'+s.vertexShader.replace('#include <color_vertex>','#include <color_vertex>\nvH=position.y*.5+.5;');
s.fragmentShader='varying float vH;uniform vec3 uA[3];uniform vec3 uB[3];uniform float uK,uBr,uCa,uIri;uniform vec3 uBo;\n'+s.fragmentShader.replace('#include <color_fragment>',`float cT=vColor.r,cP=vColor.g;vec3 cA=mix(mix(uA[0],uA[1],cT),uA[2],cP),cB=mix(mix(uB[0],uB[1],cT),uB[2],cP);float fr=uK*1.7-.3,ll=smoothstep(fr,fr-.09,vH);diffuseColor.rgb*=mix(cA,cB,ll)*(1.-min(uBr,1.)*.42);float filo=smoothstep(.13,0.,abs(vH-fr))*step(.001,uK)*step(uK,.999);`).replace('#include <emissivemap_fragment>',`totalEmissiveRadiance+=uBo*(filo*1.6+uBr*(cP*.45))+vec3(1.,.32,.04)*uCa*(.18+.8*(1.-cT));if(uIri>0.){float d=dot(normalize(normal),normalize(vViewPosition));totalEmissiveRadiance+=uIri*(.5+.5*cos(6.283*(d*1.3+vH*.6+vec3(0.,.33,.67))))*.34;}`)};
m.u=u;return m};
const tri=r=>TON[r].map(c=>Z.lin(c));
const muelle=()=>({v:0,x:0,d:0,/* a pocos cuadros por segundo el paso es largo: se parte, o el resorte se dispara */paso(dt,k,am){for(let n=Math.max(1,Math.ceil(dt/.034)),q=dt/n;n>0;n--){const f=(this.d-this.x)*(k||320)-this.v*(am||17);this.v+=f*q;this.x+=this.v*q}return this.x}});
const comun=(o,luzC)=>{const g=new T.Group,cu=new T.Group;g.add(cu);const ap=muelle(),la=muelle();
const H={g,cu,luz:0,calor:0,tam:1.06,vivo:true,late(f){ap.v+=(f==null?1:f)*3.4},aplasta(f){ap.v-=(f==null?1:f)*5},...o};H.base=(dt)=>{const a=quieto?0:cla(ap.paso(dt,300,13),-.35,.4);cu.scale.set(H.tam*(1-a*.5),H.tam*(1+a),H.tam*(1-a*.5));cu.position.y=1.1*(H.tam*(1+a)-1)*(H.pie?1:0)};return H};
/* cada pedazo sale volando con su peso */
const vuela=(P,f,c0)=>{P.forEach(p=>{const d=p.m.clone().add(new T.Vector3(az(-.2,.2),.18,az(0,.35))).normalize();p.vel=d.multiplyScalar(az(3.6,7.2)*f);p.vel.y+=1.8*f;p.gir=new T.Vector3(az(-9,9),az(-9,9),az(-9,9));p.libre=0})};
const cae=(P,dt)=>{let hay=0;for(const p of P){if(p.libre==null)continue;p.libre+=dt;if(p.libre>1.7){p.o.visible=false;continue}hay=1;p.vel.y-=11*dt;p.o.position.addScaledVector(p.vel,dt);p.o.rotation.x+=p.gir.x*dt;p.o.rotation.y+=p.gir.y*dt;const s=p.libre>1.1?1-(p.libre-1.1)/.6:1;p.o.scale.setScalar(Math.max(.001,s))}return hay};
const prepara=E=>{T=E.T;Z=E.Z};
/* ---------------- de escamas ---------------- */
const escamas=(E,r)=>{prepara(E);const B=cascara(),m=matEsc(),t=tinta(.045),H=comun({r});m.u.a.value=tri(r);m.u.b.value=tri(r);const met=q=>[.05,.12,.16,.2,.72,.45][q];m.metalness=met(r);m.roughness=r==4?.3:.42;m.u.iri.value=r==5?1:0;
const ent=new T.Mesh(B.todo,m),bor=new T.Mesh(B.todo,t);ent.castShadow=ent.receiveShadow=true;H.cu.add(ent,bor);
const nuc=new T.Mesh(new T.SphereGeometry(1,24,18),new T.MeshBasicMaterial({color:Z.lin(TON[r][0]).multiplyScalar(.35),toneMapped:false}));nuc.scale.set(.76,1.0,.76);H.cu.add(nuc);
const hal=Z.M(Z.G.pl,Z.suma(Z.halo,COR[r],0),0,0,0,4.6,4.6,1);H.g.add(hal);H.hal=hal;
let P=null,roto=0,fa=1,meta=0,os=Z.lin(TON[r][0]).multiplyScalar(.35),cl=Z.lin(COR[r]);
const parte=()=>{if(P)return;P=B.ped.map((x,i)=>{const o=new T.Group,a=new T.Mesh(x.geo,m),b=new T.Mesh(x.geo,t);a.castShadow=true;/* gira sobre su centro */a.position.copy(x.m).negate();b.position.copy(a.position);o.add(a,b);o.position.copy(x.m);H.cu.add(o);return {o,m:x.m.clone(),s:muelle(),x:az(-1,1),z:az(-1,1),d:0}});ent.visible=bor.visible=false};
return Object.assign(H,{tipo:'escamas',get partes(){return P},
tinte(n,ms){if(n==H.r&&ms!=0)return Promise.resolve();m.u.a.value=tri(H.r);m.u.b.value=tri(n);m.u.bo.value.copy(Z.lin(COR[n]));const a=m.metalness,ro=m.roughness,i0=m.u.iri.value,o0=os.clone(),o1=Z.lin(TON[n][0]).multiplyScalar(.35);H.r=n;cl=Z.lin(COR[n]);hal.material.color.copy(cl);const f=k=>{m.u.k.value=k;m.metalness=mez(a,met(n),k);m.roughness=mez(ro,n==4?.3:.42,k);m.u.iri.value=mez(i0,n==5?1:0,k);os.copy(o0).lerp(o1,k)};if(!ms){f(1);return Promise.resolve()}f(0);return E.va(ms||620,f,sua)},
/* n de 0 a 1: se abre empezando por delante y arriba */
raja(n){parte();roto=n;const v=new T.Vector3(.25,.35,1).normalize();P.forEach(p=>{const k=p.m.clone().normalize().dot(v)*.5+.5,q=cla((n*1.5-(1-k))*1.6,0,1);p.s.d=q;if(q>p.d+.05)p.s.v+=5;p.d=q})},
estalla(f){parte();P.forEach(p=>{p.b0=p.o.position.clone()});nuc.visible=false;H.vivo=false;vuela(P,f||1)},
esconde(){H.cu.visible=false;hal.visible=false},
vive(dt,t){H.base(dt);m.u.br.value=H.luz;m.u.ca.value=H.calor;const l=cla(roto*.9+H.luz*.8,0,1.3);nuc.material.color.copy(os).lerp(cl,Math.min(1,l)).multiplyScalar(1+H.luz*.6);if(H.calor>0)nuc.material.color.lerp(new T.Color(1,.55,.12),H.calor*.7);hal.material.opacity=H.vivo?cla(roto*.35+H.luz*.6+H.calor*.4,0,.9):hal.material.opacity*Math.exp(-dt*5);if(H.calor>.05&&roto<.1)hal.material.color.set('#ff7a1a');else hal.material.color.copy(cl);hal.position.z=-.9;
if(P&&H.vivo)for(const p of P){const x=p.s.paso(dt,420,18);p.o.position.copy(p.m).addScaledVector(p.m.clone().normalize(),x*.2);p.o.rotation.set(p.x*x*.24,0,p.z*x*.24)}if(P&&!H.vivo)cae(P,dt)}})};
/* ---------------- de diamante ---------------- */
let FAC=null;
const facetas=()=>{if(FAC)return FAC;const V=[],A=[[.0,.0,1],[.42,.92,7],[.72,.52,9],[.86,.02,11],[.74,-.52,11],[.42,-.9,8],[0,-1.08,1]];A[0]=[0,1.12,1];const an=A.map(([r,y,n],i)=>Array.from({length:n},(_,k)=>{const q=(k+(i%2)*.5)/n*TAU;return new T.Vector3(Math.sin(q)*r,y,Math.cos(q)*r)}));const F=[];
for(let i=0;i<an.length-1;i++){const a=an[i],b=an[i+1];if(a.length==1)b.forEach((_,k)=>F.push([a[0],b[k],b[(k+1)%b.length]]));else if(b.length==1)a.forEach((_,k)=>F.push([a[k],b[0],a[(k+1)%a.length]]));else{let x=0,y=0;const pa=k=>((k+(i%2)*.5)/a.length),pb=k=>((k+((i+1)%2)*.5)/b.length);while(x<a.length||y<b.length){if(y>=b.length||(x<a.length&&pa(x+1)<pb(y+1))){F.push([a[x%a.length],b[y%b.length],a[(x+1)%a.length]]);x++}else{F.push([a[x%a.length],b[y%b.length],b[(y+1)%b.length]]);y++}}}}
/* cada cara mira hacia afuera y lleva una punta hacia adentro, para que al estallar sea un pedazo de verdad */
const cen=new T.Vector3;return FAC=F.map(f=>{const m=f[0].clone().add(f[1]).add(f[2]).multiplyScalar(1/3),n=new T.Vector3().crossVectors(f[1].clone().sub(f[0]),f[2].clone().sub(f[0]));if(n.dot(m)<0)f=[f[0],f[2],f[1]];return {f,m}})};
const geoDe=(L,hondo)=>{const p=[],c=[];const R=az0(9);for(const {f,m} of L){const to=R(),d=m.clone().multiplyScalar(hondo?.62:1),t=(a,b,e)=>{for(const v of [a,b,e]){p.push(v.x,v.y,v.z);c.push(to,to,to)}};t(f[0],f[1],f[2]);if(hondo){t(f[1],f[0],d);t(f[2],f[1],d);t(f[0],f[2],d)}}const g=new T.BufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.computeVertexNormals();return g};
const matDia=(lado,op)=>{const u={c:{value:0},b:{value:0},t:{value:0},r:{value:new T.Color('#fff')},k:{value:0}},m=new T.MeshStandardMaterial({color:'#dff3ff',vertexColors:true,roughness:.04,metalness:.25,envMap:Z.amb,envMapIntensity:1.9,transparent:true,opacity:op,side:lado,flatShading:true,depthWrite:lado==T.FrontSide});
m.onBeforeCompile=s=>{Object.assign(s.uniforms,{uC:u.c,uB:u.b,uT:u.t,uR:u.r,uK:u.k});s.fragmentShader='uniform float uC,uB,uT,uK;uniform vec3 uR;\n'+s.fragmentShader.replace('#include <color_fragment>','float to=vColor.r;diffuseColor.rgb*=mix(vec3(.62,.82,1.),vec3(1.),to);diffuseColor.rgb=mix(diffuseColor.rgb,uR,uK*.75);').replace('#include <emissivemap_fragment>',`float dd=dot(normalize(normal),normalize(vViewPosition));vec3 ar=.5+.5*cos(6.283*(dd*1.25+to*.9+uT*.05+vec3(0.,.33,.67)));totalEmissiveRadiance+=ar*(.2+.25*to)*(1.-uC*.7)+pow(max(0.,sin(uT*1.7+to*40.)),24.)*vec3(.9)+mix(vec3(1.,.25,.02),vec3(1.,.86,.5),uC)*uC*(.5+.8*to)+uR*uB*(.4+to);`).replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );','gl_FragColor = vec4( outgoingLight, clamp(diffuseColor.a+pow(1.-abs(dd),2.5)*.4+uC*.25,0.,1.) );')};m.u=u;return m};
const diamante=E=>{prepara(E);const L=facetas(),H=comun({r:-1}),mF=matDia(T.FrontSide,.5),mA=matDia(T.BackSide,.95),gT=geoDe(L);
const at=new T.Mesh(gT,mA),fr=new T.Mesh(gT,mF),bo=new T.Mesh(gT,tinta(.05));at.renderOrder=1;fr.renderOrder=3;bo.renderOrder=0;fr.castShadow=true;H.cu.add(bo,at,fr);
/* las aristas, en blanco: así se lee que es cristal tallado */
const ar=new T.LineSegments(new T.EdgesGeometry(gT,1),new T.LineBasicMaterial({color:'#ffffff',transparent:true,opacity:.75}));ar.renderOrder=4;ar.scale.setScalar(1.002);H.cu.add(ar);
/* la estrella que guarda */
const est=new T.Mesh(Z.G.est,new T.MeshStandardMaterial({color:'#ffd84d',emissive:'#ffb400',emissiveIntensity:.75,roughness:.3,metalness:.4,envMap:Z.amb}));est.scale.set(1.5,1.5,2.2);est.renderOrder=2;const eb=new T.Mesh(Z.G.est,new T.MeshBasicMaterial({color:'#5a2b00',side:T.BackSide}));eb.scale.setScalar(1.1);est.add(eb);H.cu.add(est);const he=Z.M(Z.G.pl,Z.suma(Z.halo,'#ffd84d',.55),0,0,-.1,2.6,2.6,1);he.renderOrder=2;H.cu.add(he);
const hal=Z.M(Z.G.pl,Z.suma(Z.halo,'#bfeaff',.28),0,0,-1.1,5,5,1);H.g.add(hal);H.hal=hal;H.est=est;
let P=null,roto=0;const parte=()=>{if(P)return;P=[];for(let i=0;i<L.length;i+=2){const Q=L.slice(i,i+2),m=Q.reduce((a,x)=>a.add(x.m),new T.Vector3).multiplyScalar(1/Q.length),g=geoDe(Q,1),o=new T.Group,a=new T.Mesh(g,mF),b=new T.Mesh(g,mA),l=new T.LineSegments(new T.EdgesGeometry(g,1),ar.material);[a,b,l].forEach(x=>x.position.copy(m).negate());a.renderOrder=3;b.renderOrder=1;l.renderOrder=4;o.add(b,a,l);o.position.copy(m);H.cu.add(o);P.push({o,m,s:muelle(),x:az(-1,1),z:az(-1,1)})}at.visible=fr.visible=ar.visible=bo.visible=false;for(const m of [mA,mF])m.depthWrite=false};
let kr=0,kb=0;return Object.assign(H,{tipo:'diamante',get partes(){return P},
tinte(n,ms){H.r=n;for(const m of [mA,mF])m.u.r.value.copy(Z.lin(RZ[n].c));hal.material.color.copy(Z.lin(RZ[n].c));he.material.color.copy(Z.lin(RZ[n].cl));const a=kr;return ms?E.va(ms,k=>{kr=mez(a,1,k);kb=Math.sin(k*3.14)*1.2},sua):(kr=1,Promise.resolve())},
raja(n){parte();roto=n;P.forEach((p,i)=>{p.s.d=n*(.45+.55*Math.abs(Math.sin(i*7.3)));p.s.v+=n*5})},
estalla(f){parte();H.vivo=false;vuela(P,(f||1)*1.15);he.visible=false},
esconde(){H.cu.visible=false;hal.visible=false},
vive(dt,t){H.base(dt);for(const m of [mA,mF]){m.u.c.value=H.calor;m.u.b.value=H.luz*.8+kb*.5;m.u.t.value=quieto?1:t;m.u.k.value=kr}est.rotation.y=quieto?.3:t*1.1;est.material.emissiveIntensity=.75+H.calor*1.4+H.luz;he.material.opacity=.4+H.luz*.5+H.calor*.4;const e=1+H.calor*.18+(quieto?0:Math.sin(t*3)*.03);est.scale.set(1.5*e,1.5*e,2.2*e);if(H.calor>.05){hal.material.color.setRGB(1,.42,.08);hal.material.opacity=.25+H.calor*.6}else hal.material.opacity=H.vivo?.28+kr*.15+H.luz*.4:hal.material.opacity*Math.exp(-dt*5);
if(P&&H.vivo)for(const p of P){const x=p.s.paso(dt,520,16);p.o.position.copy(p.m).addScaledVector(p.m.clone().normalize(),x*.16);p.o.rotation.set(p.x*x*.2,0,p.z*x*.2)}if(P&&!H.vivo){cae(P,dt);est.scale.multiplyScalar(1)}}})};
/* sombra en el papel: el piso no se ve, sólo la sombra */
const piso=(E,y,op)=>{const T=E.T,m=new T.Mesh(new T.PlaneGeometry(40,40),new T.ShadowMaterial({opacity:op==null?.42:op}));m.rotation.x=-Math.PI/2;m.position.y=y;m.receiveShadow=true;E.s.add(m);return m};
/* borde de tinta para cualquier pieza de dosMoles: la misma malla, empujada por su cara */
const borde=(E,g,w)=>{prepara(E);const L=[];g.traverse(o=>o.isMesh&&!o.material.transparent&&o.material.side!=T.BackSide&&L.push(o));for(const o of L){const m=new T.MeshBasicMaterial({color:'#0b0a0d',side:T.BackSide});m.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',`vec3 transformed=position+normal*${(w||.035).toFixed(3)};`)};m.customProgramCacheKey=()=>'bo'+(w||.035);const b=new T.Mesh(o.geometry,m);b.position.copy(o.position);b.rotation.copy(o.rotation);b.scale.copy(o.scale);o.parent.add(b)}return g};
return {escamas,diamante,piso,borde,TON,COR,muelle}})();

/* dragon.js */
/* EL DRAGÓN dibujado a tinta, el aprobado para DRA. Se usa con DRAGON.nuevo(E,{...}) */
const DRAGON=(()=>{
const P=TZ,p2=s=>new Path2D(s);
/* la cabeza aprobada para DRA, partida en dos para que abra la boca */
const SUP=p2('M477,197 Q560,165 630,198 Q668,220 697,249 Q703,225 703,188 Q750,240 757,300 Q758,322 764,331 Q815,376 880,404 Q868,440 854,480 Q770,462 722,424 L664,452 L625,440 Q604,428 585,380 Q582,330 582,285 Q596,254 565,200 Q520,192 477,197Z');
const MAN=p2('M612,400 L722,424 Q770,462 852,484 L845,507 Q780,492 719,474 Q690,462 664,470 Q625,462 604,428Z'),SOMB=p2('M604,428 Q625,462 664,470 Q690,462 719,474 L845,507 L848,496 Q770,480 716,452 Q660,446 612,414Z');
const MAG=p2(P.magenta),OB=p2(P.ojoB),OJ=p2(P.ojo),ESCA=p2([[640,250],[662,268],[640,284],[616,268],[684,290],[706,308],[728,330],[616,300],[700,276],[722,298],[740,352],[764,372],[612,332],[612,364],[632,388],[656,404]].map(([x,y])=>`M${x},${y} q-11,9 0,18`).join(''));
/* un punto cada seis píxeles y en listas que se reusan (antes, veintiséis por tramo midiera lo que midiera): el mismo dibujo con la tercera parte de trabajo */
const ONDA=[3,5].map(n=>Array.from({length:n+1},(_,t)=>[Math.sin(t*Math.PI/n),Math.cos(t*Math.PI/n)]));let cab_=0,PX,PY,PR,NX,NY,PL;
const cuerpo=(x,C,lado,fa,osc)=>{const m=C.length-1;if(m*26+2>cab_){cab_=m*26+64;[PX,PY,PR,NX,NY,PL]=Array.from({length:6},()=>new Float32Array(cab_))}
let n=0,R=0;for(let i=0;i<m;i++){const a=C[i?i-1:0],b=C[i],c=C[i+1],d=C[Math.min(m,i+2)],w=cla(Math.ceil(Math.hypot(c[0]-b[0],c[1]-b[1])/6),4,26);for(let j=0;j<w;j++,n++){const k=j/w,k2=k*k,k3=k2*k,e=q=>.5*(2*b[q]+(c[q]-a[q])*k+(2*a[q]-5*b[q]+4*c[q]-d[q])*k2+(3*b[q]-a[q]-3*c[q]+d[q])*k3);PX[n]=e(0);PY[n]=e(1);PR[n]=e(2)}}
PX[n]=C[m][0];PY[n]=C[m][1];PR[n]=C[m][2];for(const c of C)if(c[2]>R)R=c[2];
PL[0]=0;for(let i=0;i<=n;i++){const a=i?i-1:0,b=i<n?i+1:n,X=PX[b]-PX[a],Y=PY[b]-PY[a],l=Math.hypot(X,Y)||1;NX[i]=Y/l*lado;NY[i]=-X/l*lado;if(i)PL[i]=PL[i-1]+Math.hypot(PX[i]-PX[i-1],PY[i]-PY[i-1])}const TT=PL[n];
let z=1,ex=0,ey=0,er=0,nx=0,ny=0;const en=s=>{s=s<0?0:s>TT?TT:s;while(z<n&&PL[z]<s)z++;while(z>1&&PL[z-1]>s)z--;const j=z-1,k=(s-PL[j])/((PL[z]-PL[j])||1);ex=PX[j]+(PX[z]-PX[j])*k;ey=PY[j]+(PY[z]-PY[j])*k;er=PR[j]+(PR[z]-PR[j])*k;nx=NX[j]+(NX[z]-NX[j])*k;ny=NY[j]+(NY[z]-NY[j])*k;return er};
const va=(s,v)=>{en(s);x.lineTo(ex+nx*er*v,ey+ny*er*v)},ve=(s,v)=>{en(s);x.moveTo(ex+nx*er*v,ey+ny*er*v)},faja=(a,b)=>{x.beginPath();for(let i=0;i<=n;i++)x.lineTo(PX[i]+NX[i]*PR[i]*a,PY[i]+NY[i]*PR[i]*a);for(let i=n;i>=0;i--)x.lineTo(PX[i]+NX[i]*PR[i]*b,PY[i]+NY[i]*PR[i]*b);x.closePath()};
const lw=Math.max(3,R*.17);x.lineJoin='round';x.lineCap='round';
const pu=R*1.05,ar=((fa%pu)+pu)%pu;x.beginPath();for(let s=ar;s<TT-8;s+=pu){const r=en(s),a=r*.5;if(r<R*.12)continue;ve(s-a,.9);va(s-a*1.5,1.95);va(s+a,.9);x.closePath()}x.lineWidth=lw*.8;x.strokeStyle=INK;x.stroke();x.fillStyle='#E41373';x.fill();
faja(1,-1);x.lineWidth=lw*1.5;x.stroke();x.fillStyle='#29B298';x.fill();faja(-.05,-.42);x.fillStyle='#12806c';x.fill();faja(-.42,-1);x.fillStyle='#F2EEE6';x.fill();
/* en el dragón chico (la raya mide un píxel y medio) las puntas redondas y la quinta parte de la escama no se ven, y cuestan el triple */if(R<22){x.lineJoin='bevel';x.lineCap='butt'}const O=ONDA[R<22?0:1];
const pe=R*.34;x.beginPath();let f=Math.floor(-fa/pe);for(let s=((fa%pe)+pe)%pe;s<TT;s+=pe,f++){const r=en(s),p=r*.494;if(r<R*.2)continue;for(const v of (f&1)?[.72,.24]:[.95,.48,.02])for(let t=0;t<O.length;t++)(t?va:ve)(s-p*O[t][0],v+.25*O[t][1])}x.lineWidth=Math.max(1.4,R*.055);x.stroke();
const vi=R*.55;x.beginPath();for(let s=((fa%vi)+vi)%vi;s<TT;s+=vi){const r=en(s);ve(s,-.44);va(s+r*.12,-.72);va(s,-.98)}x.lineWidth=Math.max(1.4,R*.07);x.stroke();x.lineJoin='round';x.lineCap='round';
if(osc){faja(1.1,-1.1);x.fillStyle=`rgba(11,10,13,${osc})`;x.fill()}};
const cabeza=(x,X,Y,e,g,bo,bri,pa)=>{x.save();x.translate(X,Y);x.rotate(g);x.scale(e,e);x.rotate(-.1);x.translate(-596,-342);x.lineJoin='round';x.lineCap='round';
x.save();x.translate(664,430);x.rotate(bo*.62);x.translate(-664,-430);x.lineWidth=16;x.strokeStyle=INK;x.stroke(MAN);x.fillStyle='#29B298';x.fill(MAN);x.fillStyle='#12806c';x.fill(SOMB);if(bo>.08){x.beginPath();x.moveTo(690,430);x.quadraticCurveTo(765,440,838,478);x.quadraticCurveTo(770,466,700,446);x.closePath();x.fillStyle='#E41373';x.fill();x.lineWidth=5;x.stroke();x.beginPath();for(const [a,b] of [[770,456],[800,466],[828,474]]){x.moveTo(a-9,b+4);x.lineTo(a+2,b-24);x.lineTo(a+12,b+8)}x.fillStyle='#F2EEE6';x.fill();x.lineWidth=4;x.stroke()}x.restore();
if(bo>.08){x.beginPath();x.moveTo(690,428);x.quadraticCurveTo(770,462,846,478);x.lineTo(800,470+bo*70);x.lineTo(690,446+bo*20);x.closePath();x.fillStyle='#3d0522';x.fill();x.beginPath();for(const [a,b] of [[758,446],[788,460],[818,470],[842,476]]){x.moveTo(a-11,b-6);x.lineTo(a+1,b+24);x.lineTo(a+11,b-1)}x.fillStyle='#F2EEE6';x.fill();x.lineWidth=5;x.strokeStyle=INK;x.stroke()}
x.lineWidth=16;x.strokeStyle=INK;x.stroke(SUP);x.fillStyle='#29B298';x.fill(SUP);if(bo<=.08){x.lineWidth=6;x.stroke(p2('M848,478 Q770,462 722,424'))}x.fillStyle='#E41373';x.fill(MAG);x.lineWidth=2;x.stroke(MAG);x.fillStyle='#fff';x.fill(OB);x.lineWidth=5;x.stroke(OB);x.fillStyle=bri?mezcla(bri):'#E41373';x.fill(OJ);if(pa>.02){x.save();x.clip(OB);x.fillStyle='#29B298';x.fillRect(560,200,300,60+150*pa);x.restore();x.stroke(OB)}
x.globalAlpha=.8;x.lineWidth=3;x.stroke(ESCA);x.restore()};
const mezcla=k=>rgb(mc([228,19,115],[255,240,170],k));

/* de la pantalla al mundo, sobre el plano z: para que el huevo 3D siga a la boca dibujada */
const mundo=(E,X,Y,z)=>{const T=E.T,v=new T.Vector3(X/E.W*2-1,1-Y/E.H*2,.5).unproject(E.C),d=v.sub(E.C.position);return E.C.position.clone().addScaledVector(d,((z||0)-E.C.position.z)/d.z)};
/* fuego a tinta: borde negro, cuerpo de color, corazón claro */
const llamas=E=>{const F=[];return {F,echa(n,X,Y,A,v,ab,r,vi){if(quieto)return;for(let i=0;i<n;i++){const a=A+(Math.random()-.5)*ab,w=v*E.u*az(.7,1.3);F.push({x:X,y:Y,a:Math.cos(a)*w,b:Math.sin(a)*w,r:r*E.u*az(.6,1.3),t:0,z:Math.random(),v:vi*az(.7,1.2)})}},
pinta(x,dt,c){const u=E.u;for(let i=F.length-1;i>=0;i--){const p=F[i];p.t+=dt;if(p.t>p.v){F.splice(i,1);continue}p.x+=p.a*dt;p.y+=p.b*dt;p.a*=1-dt*1.6;p.b=p.b*(1-dt*1.6)-u*.9*dt}if(!F.length)return;
const pasa=(m,mas,col)=>{x.fillStyle=col;x.beginPath();for(const p of F){const k=p.t/p.v,r=p.r*(k<.3?.45+k*1.83:1-(k-.3)/.7)*m+mas*(1-k*k);if(r<=0)continue;x.moveTo(p.x+r,p.y);x.arc(p.x,p.y,r,0,TAU);const a=Math.atan2(p.b,p.a),l=r*(1.5+p.z*1.5);x.moveTo(p.x+Math.cos(a-1.15)*r,p.y+Math.sin(a-1.15)*r);x.lineTo(p.x+Math.cos(a)*l,p.y+Math.sin(a)*l);x.lineTo(p.x+Math.cos(a+1.15)*r,p.y+Math.sin(a+1.15)*r);x.closePath()}x.fill()};pasa(1,u*.012,INK);pasa(1,0,c?c.c:'#FF7A1A');pasa(.68,0,c?c.cl:'#FFD84D');pasa(.24,0,'#fff')}}};
/* el dragón de la Liga. Posición de la cabeza en puntos de pantalla; `g` es hacia dónde mira (0 = a la derecha).
   esp:true lo pone del otro lado. cierra: 1 = ojos cerrados. */
const nuevo=(E,o)=>{const d=Object.assign({x:-E.u,y:E.H*.3,g:.5,boca:0,cierra:0,bri:0,R:E.u*(E.pc?.105:.1),esp:false,ver:true,sale:null,respira:1,parpa:true,tiembla:0,vuelo:null,osc:0},o);
const lx=X=>d.esp?E.W-X:X;const F=llamas(E);d.fuegos=F;
d.ir=(q,ms,ez)=>{const a=[d.x,d.y,d.g],b=[q[0],q[1],q[2]==null?d.g:q[2]];return E.va(ms,k=>{d.x=mez(a[0],b[0],k);d.y=mez(a[1],b[1],k);d.g=mez(a[2],b[2],k)},ez||sua)};
d.abre=(b,ms)=>{const a=d.boca;return E.va(ms||160,k=>d.boca=mez(a,b,k),sal)};
d.punta=()=>{const e=d.R*.0155,a=d.g+.12,X=lx(d.x)+Math.cos(a+.32)*262*e;return [d.esp?E.W-X:X,d.yy+Math.sin(a+.32)*262*e]};d.yy=d.y;
/* echa fuego hacia un punto de la pantalla */
d.sopla=(X,Y,f)=>{const [a,b]=d.punta();const A=Math.atan2(Y-b,X-a);F.echa(Math.round(3+f*2),a,b,A,2.5,.26+f*.05,.06+f*.018,.4)};
/* pasa enorme por detrás: k de 0 (aún no entra) a 1 (ya salió) */
d.pinta=(x,dt,t)=>{const W=E.W,H=E.H,u=E.u,w=quieto?0:t;x.save();if(d.esp){x.translate(W,0);x.scale(-1,1)}
if(d.vuelo){const v=d.vuelo,k=mez(-.35,1.8,v.k),r=u*(v.r||.2),C=[],yy=v.y||.4;for(let i=0;i<9;i++){const q=k-i*.2;C.unshift([W*(1.15-q*1.25),H*(yy+Math.sin(q*5+.6)*(v.o||.2))+u*.04,r*(i<1?1:i>6?(9-i)*.28:1)])}cuerpo(x,C,-1,-w*u*.4,d.osc||.16);const a=C[8],b=C[7],an=Math.atan2(a[1]-b[1],b[0]-a[0]);x.save();x.translate(a[0],a[1]);x.scale(-1,1);cabeza(x,0,0,r*.0155,an,d.boca,1,0);x.restore();const X=a[0]-Math.cos(an+.44)*262*r*.0155,Y=a[1]+Math.sin(an+.44)*262*r*.0155;v.boca=[d.esp?W-X:X,Y];x.restore();return}
if(!d.ver){x.restore();return}
const R=d.R,X=lx(d.x)+(d.tiembla&&!quieto?az(-1,1)*d.tiembla*u*.012:0),Y=d.yy=d.y+(quieto?0:Math.sin(t*(d.cierra>.5?1.15:1.7))*u*(d.cierra>.5?.02:.014)*d.respira),on=quieto?0:Math.sin(t*1.2)*u*.03*d.respira,an=E.pc;
let C;if(d.cuello)C=d.cuello(X,Y,t);else{/* una sola curva, del cuerpo a la nuca: nunca dobla más cerrado que su grosor */const q=d.g+.1,co=Math.cos(q),se=Math.sin(q),A=an?[Math.min(-u*.06,X-u*.5),H*1.1]:[Math.min(-u*.34,X-u*.62),Y+u*.62],a0=an?-1.52:-1.35,l=Math.hypot(X-A[0],Y-A[1]),B=[A[0]+Math.cos(a0)*l*.62+on,A[1]+Math.sin(a0)*l*.62],G=[X-co*l*.44,Y-se*l*.44+on*.4];C=[];for(let i=0;i<=10;i++){const k=i/10,m=1-k,v=[0,1].map(n=>m*m*m*A[n]+3*m*m*k*B[n]+3*m*k*k*G[n]+k*k*k*(n?Y:X));C.push([...v,R*mez(1.28,.94,k)])}C.push([X+co*u*.05,Y+se*u*.05,R*.88])}
cuerpo(x,C,1,w*u*.03*(d.repta||1),d.osc);const pa=Math.max(d.cierra,quieto||!d.parpa?0:Math.max(0,1-Math.abs((t%4.2)-4)*9));cabeza(x,X,Y,R*.0155,d.g+(quieto?0:Math.sin(t*1.7+1)*.025*d.respira),d.boca,d.bri,pa);x.restore()};
d.pintaFuego=(x,dt,c)=>F.pinta(x,dt,c);
/* el lomo que pasa por arriba: da tamaño y no estorba */
d.lomo=(x,t,osc)=>{const W=E.W,H=E.H,u=E.u,w=quieto?0:t,an=E.pc,al=an?H*.1:H*.06,R=d.R,C=[];if(an)C.push([W*1.03,H*1.2,R*1.15],[W*(.975+Math.sin(w*.9)*.006),H*.78,R*1.1],[W*(.965+Math.sin(w*.9+1)*.006),H*.36,R*1.05]);for(let i=an?1.4:0;i<=6;i++)C.push([W*(1.15-i*.22),al+Math.sin(i*1.25+w*1.1)*u*.05+(an?0:u*.02),R*.92]);cuerpo(x,C,-1,-w*u*.12,osc==null?.34:osc)};
return d};
return {nuevo,cuerpo,cabeza,llamas,mundo}})();

/* dragon3.js */
/* EL DRAGÓN EN 3D: el mismo que se aprobó dibujado (cabeza de perfil, escamas verdes, vientre claro, púas magenta), con cuerpo de verdad.
   const d=DRA3.nuevo(E,{R,L}); en cada cuadro d.pon(s=>({p,arriba}),s) con s = dónde va la cabeza sobre su camino. Sin garras, nunca. */
const DRA3=(()=>{
const SUP='M477,197 Q560,165 630,198 Q668,220 697,249 Q703,225 703,188 Q750,240 757,300 Q758,322 764,331 Q815,376 880,404 Q868,440 854,480 Q770,462 722,424 L664,452 L625,440 Q604,428 585,380 Q582,330 582,285 Q596,254 565,200 Q520,192 477,197Z',
MAN='M612,400 L722,424 Q770,462 852,484 L845,507 Q780,492 719,474 Q690,462 664,470 Q625,462 604,428Z',U=64.5,OX=596,OY=342,X0=465,Y0=155,AN=430,AL=365;
let T,Z,pie=null;
const contorno=d=>{const e=document.createElementNS('http://www.w3.org/2000/svg','path');e.setAttribute('d',d);const l=e.getTotalLength(),n=Math.ceil(l/4);return Array.from({length:n},(_,i)=>{const p=e.getPointAtLength(i/n*l);return [p.x,p.y]})};
/* infla una silueta: cuanto más adentro, más gruesa. `abre` separa en dos lo de arriba (cuernos y orejas) */
const infla=(d,o)=>{const C=contorno(d),n=C.length,xs=C.map(c=>c[0]),ys=C.map(c=>c[1]),a=Math.min(...xs),b=Math.max(...xs),c=Math.min(...ys),e=Math.max(...ys),g=o.paso||7,w=Math.ceil((b-a)/g)+3,h=Math.ceil((e-c)/g)+3,V=[];
const den=(x,y)=>{let k=false;for(let i=0,j=n-1;i<n;j=i++){const [q,r]=C[i],[s,t]=C[j];if(r>y!=t>y&&x<(s-q)*(y-r)/(t-r)+q)k=!k}return k};
for(let j=0;j<h;j++)for(let i=0;i<w;i++){const x=a+(i-1)*g,y=c+(j-1)*g;let m=1e9,q=0;for(let k=0;k<n;k++){const l=(C[k][0]-x)**2+(C[k][1]-y)**2;if(l<m){m=l;q=k}}m=Math.sqrt(m);const k=den(x,y);V.push(k?(m<g*.45?[...C[q],0,1]:[x,y,m,1]):m<g*1.05?[...C[q],0,1]:[x,y,0,0])}
const P=[],I=[],G=o.ancho||75;for(const lado of o.abre?[1,-1]:[1])for(const s of [1,-1]){const b0=P.length/3;V.forEach(([x,y,m])=>{const f=Math.min(m,G),z=Math.min(.95*Math.sqrt(2*G*f-f*f),1.7*f)*(o.finura?o.finura(x,y):1),ab=o.abre?Math.max(0,o.abre-y)*.5*lado:0;P.push((x-OX)/U,-(y-OY)/U,(s*z+ab)/U)});
for(let j=0;j<h-1;j++)for(let i=0;i<w-1;i++){const p=j*w+i,L=[p,p+1,p+w+1,p+w];if(L.some(k=>!V[k][3]))continue;const [A,B,D,F]=L.map(k=>k+b0);s>0?I.push(A,F,D,A,D,B):I.push(A,D,F,A,B,D)}}
const geo=new T.BufferGeometry;geo.setAttribute('position',new T.Float32BufferAttribute(P,3));const uv=[];for(let i=0;i<P.length;i+=3)uv.push((P[i]*U+OX-X0)/AN,1-(OY-P[i+1]*U-Y0)/AL);geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(I);geo.computeVertexNormals();
/* las dos caras comparten el filo: se promedia para que el borde de tinta no se abra */const N=geo.attributes.normal,M={},cl=i=>[0,1,2].map(k=>Math.round(P[i*3+k]*2000)).join();for(let i=0;i<N.count;i++){const k=cl(i);(M[k]=M[k]||[0,0,0]);M[k][0]+=N.getX(i);M[k][1]+=N.getY(i);M[k][2]+=N.getZ(i)}for(let i=0;i<N.count;i++){const m=M[cl(i)],l=Math.hypot(...m)||1;N.setXYZ(i,m[0]/l,m[1]/l,m[2]/l)}return geo};
/* la piel de la cabeza: el dibujo aprobado, proyectado de lado */
const cara=cerrado=>Z.lona(1290,1095,(x,w)=>{const k=w/AN,p=s=>new Path2D(s);x.scale(k,k);x.translate(-X0,-Y0);const g=x.createLinearGradient(0,190,0,500);g.addColorStop(0,'#35c9ad');g.addColorStop(.55,'#29B298');g.addColorStop(1,'#178a75');x.fillStyle=g;x.fillRect(X0,Y0,AN,AL);x.lineJoin=x.lineCap='round';x.strokeStyle=INK;
x.fillStyle='#E41373';x.lineWidth=9;x.stroke(p(TZ.magenta));x.fill(p(TZ.magenta));x.lineWidth=3.4;x.globalAlpha=.75;for(const [a,b] of [[640,250],[662,268],[640,284],[616,268],[684,290],[706,308],[728,330],[616,300],[700,276],[722,298],[740,352],[764,372],[612,332],[612,364],[632,388],[656,404],[600,350],[604,390],[680,400],[704,392],[780,400],[810,420]])x.stroke(p(`M${a},${b} q-11,9 0,18`));x.globalAlpha=1;
if(cerrado){x.lineWidth=11;x.stroke(p('M626,318 Q660,372 726,366'))}else{x.lineWidth=12;x.stroke(p(TZ.ojoB));x.fillStyle='#fff';x.fill(p(TZ.ojoB));x.fillStyle='#E41373';x.fill(p(TZ.ojo));x.fillStyle='#ffd0e2';x.fill(p('M650,322 q10,-4 16,6 q-10,8 -16,-6Z'))}});
/* la piel del cuerpo: el alto es la vuelta (arriba el lomo, en el medio el vientre) y el ancho se repite a lo largo */
const piel=()=>Z.lona(512,1024,(x,w,h)=>{x.fillStyle='#29B298';x.fillRect(0,0,w,h);const f=(a,b,c)=>{x.fillStyle=c;x.fillRect(0,h*a,w,h*(b-a));x.fillRect(0,h*(1-b),w,h*(b-a))};f(0,.07,'#36cdb1');f(.25,.345,'#178a75');x.lineJoin=x.lineCap='round';x.strokeStyle=INK;x.lineWidth=9;
const fi=14,al=h*.69/fi;for(let j=0;j<=fi;j++)for(let i=-1;i<5;i++){const X=(i+(j&1)*.5)*w/4,Y=((j*al-h*.345)+h)%h;for(const q of [0,-h,h]){x.beginPath();x.moveTo(X+w*.17,Y+q-al*.98);x.quadraticCurveTo(X-w*.04,Y+q,X+w*.17,Y+q+al*.98);x.stroke()}}
x.fillStyle='#F2EEE6';x.fillRect(0,h*.345,w,h*.31);x.fillStyle='#d9d2c6';x.fillRect(0,h*.345,w,h*.03);x.fillRect(0,h*.625,w,h*.03);x.lineWidth=12;for(let i=0;i<3;i++){const X=(i+.5)*w/3;x.beginPath();x.moveTo(X,h*.345);x.lineTo(X+w*.07,h*.5);x.lineTo(X,h*.655);x.stroke()}x.lineWidth=10;for(const y of [.345,.655]){x.beginPath();x.moveTo(0,h*y);x.lineTo(w,h*y);x.stroke()}});
const tinta=g=>{const m=new T.MeshBasicMaterial({color:'#000',side:T.BackSide,fog:false,toneMapped:false});m.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',`vec3 transformed=position+normal*${g.toFixed(4)};`)};m.customProgramCacheKey=()=>'t3'+g.toFixed(4);return m};
const NS=230,NR=14;
const nuevo=(E,o)=>{T=E.T;Z=E.Z;const R=o.R||.42,L=o.L||30,ES=o.cabeza||1.18,g=new T.Group;if(!pie)pie={a:infla(SUP,{abre:262}),m:infla(MAN,{ancho:46,finura:x=>.95}),piel:piel(),ab:cara(0),ce:cara(1)};pie.piel.wrapS=T.RepeatWrapping;
const std=m=>new T.MeshStandardMaterial({map:m,color:'#b9b9b9',roughness:.72,metalness:0,envMap:Z.amb,envMapIntensity:.28,fog:false}),mC=std(pie.ab),mB=std(pie.piel),so=m=>{m.castShadow=m.receiveShadow=true;m.frustumCulled=false;return m};
/* cuerpo */
const n=(NS+1)*(NR+1),pos=new Float32Array(n*3),nor=new Float32Array(n*3),uv=new Float32Array(n*2),I=[];for(let i=0;i<=NS;i++)for(let j=0;j<=NR;j++){const k=i*(NR+1)+j;uv[k*2]=-i/NS*L/(R*3.1);uv[k*2+1]=1-j/NR;if(i<NS&&j<NR)I.push(k,k+NR+1,k+NR+2,k,k+NR+2,k+1)}
const geo=new T.BufferGeometry;geo.setAttribute('position',new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage));geo.setAttribute('normal',new T.BufferAttribute(nor,3).setUsage(T.DynamicDrawUsage));geo.setAttribute('uv',new T.BufferAttribute(uv,2));geo.setIndex(I);
g.add(so(new T.Mesh(geo,mB)));{const t=new T.Mesh(geo,tinta(R*.1));t.frustumCulled=false;g.add(t)}
/* púas */
const PS=R*1.5,NP=Math.floor(L*.97/PS),gp=new T.ConeGeometry(.5,1,4,1);gp.rotateY(Math.PI/4);gp.scale(1,1,.42);gp.translate(0,.5,0);const mp=new T.MeshStandardMaterial({color:Z.lin('#E41373'),roughness:.5,flatShading:true,emissive:Z.lin('#E41373'),emissiveIntensity:.1,envMap:Z.amb,envMapIntensity:.2,fog:false}),pu=so(new T.InstancedMesh(gp,mp,NP)),pt=new T.InstancedMesh(gp,new T.MeshBasicMaterial({color:'#000',side:T.BackSide,fog:false,toneMapped:false}),NP);pt.frustumCulled=false;g.add(pu,pt);
/* cabeza y quijada */
const ca=new T.Group,gi=new T.Group;gi.rotation.z=.1;ca.add(gi);gi.scale.setScalar(R*ES);const e0=R*.1/(R*ES),par=(q,m)=>{const a=so(new T.Mesh(q,m)),b=new T.Mesh(q,tinta(e0));b.frustumCulled=false;const x=new T.Group;x.add(a,b);return x};const sup=par(pie.a,mC),man=new T.Group,mm=par(pie.m,mC),PX=(664-OX)/U,PY=-(430-OY)/U;mm.position.set(-PX,-PY,0);man.position.set(PX,PY,0);man.add(mm);gi.add(sup,man);
const bl=Z.basi('#F2EEE6',{fog:false}),ne=new T.MeshBasicMaterial({color:'#000',side:T.BackSide,fog:false,toneMapped:false}),di=new T.ConeGeometry(.085,.36,5),D=(pa,x,y,z,s,q)=>{for(const l of [1,-1]){const a=new T.Mesh(di,bl),b=new T.Mesh(di,ne);b.scale.set(1.5,1.22,1.5);const G=new T.Group;G.add(a,b);G.position.set((x-OX)/U,-(y-OY)/U,l*z);G.rotation.z=q;G.scale.setScalar(s);pa.add(G)}};
for(const [x,y,z,s] of [[752,444,.4,.9],[784,457,.34,1.1],[816,467,.25,1],[840,474,.13,.8]])D(sup,x,y,z,s,Math.PI+.2);for(const [x,y,z,s] of [[766,452,.3,.8],[798,466,.24,.9],[828,476,.15,.8]])D(mm,x,y,z,s,.15);
{const pa=new T.MeshBasicMaterial({color:Z.lin('#4a0626'),fog:false,toneMapped:false}),w=new T.BoxGeometry(2.3,.07,.62),a=new T.Mesh(w,pa),b=new T.Mesh(w,pa);a.position.set((772-OX)/U,-(446-OY)/U,0);a.rotation.z=-.36;sup.add(a);b.position.set((766-OX)/U,-(464-OY)/U,0);b.rotation.z=-.3;mm.add(b)}
{const q=new T.Mesh(new T.SphereGeometry(1,14,8),Z.basi('#E41373',{fog:false}));q.scale.set(1.15,.09,.3);q.position.set((752-OX)/U,-(462-OY)/U,0);q.rotation.z=-.28;mm.add(q)}
E.s.add(g);g.add(ca);
const v=new T.Vector3,t=new T.Vector3,u=new T.Vector3,b=new T.Vector3,p=new T.Vector3,q=new T.Vector3,m4=new T.Matrix4,z3=new T.Vector3,tb=new T.Vector3;
/* grueso a lo largo: nuca, lomo y cola que termina en punta */const gr=k=>R*(k<.1?mez(.95,1.12,sua(k/.1)):k<.45?1.12:mez(1.12,.05,Math.pow((k-.45)/.55,1.25)));
const marco=(C,s)=>{const a=C(s),h=.12;q.copy(C(s-h).p);t.copy(C(s+h).p).sub(q).normalize();u.copy(a.arriba);u.addScaledVector(t,-u.dot(t)).normalize();b.crossVectors(t,u);p.copy(a.p)};
const d={g,ca,boca:0,cierra:0,cab:gi,pon(C,s){for(let i=0;i<=NS;i++){const k=i/NS;marco(C,s-k*L);const r=gr(k);for(let j=0;j<=NR;j++){const f=j/NR*TAU,c=Math.cos(f),e=Math.sin(f),w=(i*(NR+1)+j)*3;v.set(u.x*c+b.x*e,u.y*c+b.y*e,u.z*c+b.z*e);nor[w]=v.x;nor[w+1]=v.y;nor[w+2]=v.z;pos[w]=p.x+v.x*r;pos[w+1]=p.y+v.y*r;pos[w+2]=p.z+v.z*r}}geo.attributes.position.needsUpdate=geo.attributes.normal.needsUpdate=true;
for(let i=0;i<NP;i++){const x=(i+.6)*PS,k=x/L,r=gr(k);marco(C,s-x);tb.copy(u).addScaledVector(t,-.42).normalize();v.crossVectors(tb,b).normalize();m4.makeBasis(v,tb,b);const h=r*1.25;p.addScaledVector(u,r*.78);m4.scale(z3.set(r*1.15,h,r*1.5));m4.setPosition(p);pu.setMatrixAt(i,m4);m4.scale(z3.set(1.34,1.2,1.7));p.addScaledVector(tb,-h*.06);m4.setPosition(p);pt.setMatrixAt(i,m4)}pu.instanceMatrix.needsUpdate=pt.instanceMatrix.needsUpdate=true;
marco(C,s);m4.makeBasis(t,u,b);ca.quaternion.setFromRotationMatrix(m4);ca.position.copy(p);man.rotation.z=-d.boca*.62;sup.rotation.z=d.boca*.12;mC.map=d.cierra>.5?pie.ce:pie.ab},
/* la punta del hocico, para el fuego */hocico(){return ca.localToWorld(new T.Vector3(4*R*ES,-1.5*R*ES,0))}};return d};
return {nuevo}})();

/* drop.js */
/* DROP DE CADA DÍA. Tres guiones, los tres con beat: maquina (maq.js), torre (éste) y publico (drop2.js) */
ESC.drop={};
{
/* ventanas pintadas por cálculo: cada una se prende con la música y toma el color de la rareza hasta la altura del dragón */
const edificio=(E,cil)=>{const {T,Z}=E,u={uT:{value:0},uB:{value:0},uOn:{value:.3},uY:{value:-40},uC:{value:Z.lin('#ffcf6b')},uN:{value:Z.lin('#ffcf6b')}},m=new T.MeshLambertMaterial({color:'#fff'});
m.onBeforeCompile=s=>{Object.assign(s.uniforms,u);s.vertexShader='varying vec3 vW;varying vec2 vV;varying float vS,vA;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
vec4 wp=vec4(position,1.);vec2 es=vec2(${cil?'11.,1.':'1.,1.'});vS=0.;
#ifdef USE_INSTANCING
wp=instanceMatrix*wp;es=vec2(length(instanceMatrix[0].xyz),1.);vS=floor(fract(instanceMatrix[3].x*3.17+instanceMatrix[3].z*1.31)*64.)+.5;
#endif
vW=(modelMatrix*wp).xyz;vV=vec2(uv.x*es.x,vW.y);vA=abs(normal.y);`);
s.fragmentShader='varying vec3 vW;varying vec2 vV;varying float vS,vA;uniform float uT,uB,uOn,uY;uniform vec3 uC,uN;\nfloat ha(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',`if(vA<.5){vec2 g=vV*vec2(${cil?'2.':'2.4'},1.7),c=floor(g),f=fract(g);float w=step(.24,f.x)*step(f.x,.76)*step(.22,f.y)*step(f.y,.74),h=ha(c+floor(vS)*7.),on=step(h,uOn+uB*.35),k=smoothstep(uY+.6,uY-.6,vW.y);vec3 co=mix(uC*.75,uN*1.25,k);totalEmissiveRadiance+=w*mix(vec3(.012,.01,.03),co*(.55+.45*ha(c.yx+3.))*(1.+uB*.8),on);}`)};
m.customProgramCacheKey=()=>'edif'+(cil?1:0);return {m,u}};
const NC=150;
ESC.drop.torre=(E,o)=>{const r=o.r,{T,Z}=E,{G,M,rb,dosMoles,suma,halo,haz,basi,somb,lin}=Z,s=E.s,C=E.C,L=E.L,pc=E.pc,RT=1.7,RB=.4,RC=RT+RB*1.02,PA=2.15,Y1=-.95;
let gb=0,gol=0,capas=0,fin=false,solo=null,bt=null,apag=0,t0=0,fuego=0,rug=0,rug0=0,sH=0,cY=0,cZ=0,mY=0,gi=0,lunaR=0,niv=-1,hy=1.1;
s.fog=new T.Fog('#120d26',13,40);const cF=lin('#120d26'),fF=lin('#120d26');
/* la ciudad: edificios que laten como barras */
const eI=edificio(E),city=new T.InstancedMesh(new T.BoxGeometry(1,1,1),eI.m,NC),k3=new T.Color,m4=new T.Matrix4,p3=new T.Vector3,q4=new T.Quaternion,z3=new T.Vector3,e3=new T.Euler,BL=[];city.frustumCulled=false;
{let i=0,v=7;const az1=()=>{v=(v*16807)%2147483647;return v/2147483647};while(i<NC){const a=az1()*TAU,d=6.4+Math.pow(az1(),.8)*24;if(Math.cos(a)>.35&&d<20)continue;const w=1.3+az1()*2.1,x=Math.sin(a)*d,z=Math.cos(a)*d;if(BL.some(b=>Math.hypot(b.x-x,b.z-z)<(b.w+w)*.5))if(az1()<.93)continue;const y=-6.5+az1()*7.5+Math.max(0,d-14)*.13;BL.push({x,z,w,y,g:Math.floor(az1()*4)*.2,h:y,f:az1()});city.setColorAt(i,k3.copy(lin(['#2a2150','#33285f','#241d45','#3b2d66'][i%4])));i++}}s.add(city);
/* la torre y su azotea */
const eT=edificio(E,1),to=M(new T.CylinderGeometry(RT,RT,34,28,1),eT.m,0,-17.02,0);eT.m.color.copy(lin('#3a2f6b'));to.receiveShadow=true;s.add(to);
const az2=new T.Group;az2.add(somb(dosMoles((a,b)=>{b.pon(G.cil,0,-.12,0,{sx:RT*1.06,sy:.34,sz:RT*1.06,c:'#241f33'});b.pon(G.cil,0,.03,0,{sx:RT*.93,sy:.16,sz:RT*.93,c:'#17131f'});for(let i=0;i<4;i++)a.pon(G.bola,Math.sin(i/4*TAU+.78)*RT*.98,.1,Math.cos(i/4*TAU+.78)*RT*.98,{sx:.1,sy:.1,sz:.1,c:'#ffd84d'})})));const mR=basi('#e41373',{fog:false}),ari=M(G.fino,mR,0,.07,0,RT*1.0,RT*1.0,1.6);ari.rotation.x=Math.PI/2;az2.add(ari);const mR2=basi('#5a4a86',{fog:false}),ar2=M(G.fino,mR2,0,.13,0,1.05,1.05,1);ar2.rotation.x=Math.PI/2;az2.add(ar2);s.add(az2);
const foco=[-1,1].map(i=>{const m=suma(haz,'#8f7bff',.0),x=M(G.pl,m,i*5.5,5,-9,3.4,17,1);x.rotation.z=-i*.3;s.add(x);return {m,x,i}});
const h=E.mas(HUEVO.escamas(E,0));s.add(h.g);h.pie=true;h.g.position.y=hy;
/* el camino del dragón: sube enroscado por la torre y, arriba, se asoma al huevo */
const VU=9,TV=Math.hypot(TAU*RC,PA),LH=TV*VU,A1=4.45,d=DRA3.nuevo(E,{R:RB,L:27,cabeza:pc?1.25:1.12});
const heli=q=>{const k=(q-LH)/TV,a=A1+k*TAU;return {x:Math.sin(a)*RC,y:Y1+k*PA,z:Math.cos(a)*RC,a}};
const mira=pc?[[-2.72,.35,.55],[-3.05,1.75,.95],[-2.75,3.0,1.2],[-1.95,3.42,1.25]]:[[-2.35,.4,.7],[-2.5,2.0,1.05],[-2.2,3.35,1.2],[-1.35,3.85,1.2]],grita=pc?[[-2.72,.4,.5],[-3.2,1.8,.7],[-3.25,3.0,.8],[-2.65,3.95,.95]]:[[-2.35,.5,.6],[-2.6,2.1,.8],[-2.45,3.4,.9],[-1.75,4.3,1]];
const N=8,TB=[];let LE=0;const arma=()=>{const P=[];for(const q of [LH-1.3,LH-.45])P.push([heli(q).x,heli(q).y,heli(q).z]);const base=P.length-1;mira.forEach((a,i)=>P.push(a.map((v,j)=>mez(v,grita[i][j],rug))));const u=P[P.length-1],w=P[P.length-2];P.push(u.map((v,j)=>v+(v-w[j])*.6));TB.length=0;let l=0,an=null;for(let i=base;i<P.length-2;i++)for(let k=0;k<=N*2;k++){if(k==0&&i>base)continue;const f=k/(N*2),[a,b,c,e]=[P[i-1],P[i],P[i+1],P[i+2]],q=[0,1,2].map(j=>.5*(2*b[j]+(c[j]-a[j])*f+(2*a[j]-5*b[j]+4*c[j]-e[j])*f*f+(3*b[j]-a[j]-3*c[j]+e[j])*f*f*f));if(an)l+=Math.hypot(q[0]-an[0],q[1]-an[1],q[2]-an[2]);TB.push([l,q]);an=q}LE=l};arma();
const S0=LH-.45,O={p:new T.Vector3,arriba:new T.Vector3};
const cam=q=>{if(q<=S0){const e=heli(q),k=cla((q-S0+3)/3,0,1),ap=.16*Math.sin(q*1.7-t0*3)*(quieto?0:1)*(1-k);O.p.set(e.x*(1+ap*.12),e.y+ap*.35,e.z*(1+ap*.12));O.arriba.set(-Math.cos(e.a)*0+Math.sin(e.a)*.25*(1-k)-.55*k*k,1,Math.cos(e.a)*.25*(1-k));return O}
const l=Math.min(q-S0,LE+.4);let i=1;while(i<TB.length-1&&TB[i][0]<l)i++;const a=TB[i-1],b=TB[i],f=(l-a[0])/((b[0]-a[0])||1);O.p.set(...[0,1,2].map(j=>mez(a[1][j],b[1][j],f)));const k=cla(l/LE,0,1),bu=Math.sin(Math.PI*Math.min(1,k*1.05));O.arriba.set(-.55-bu*1.6,1-bu*.35,-bu*.25);if(k>.8)O.arriba.lerp(new T.Vector3(-.35,1,-.1),(k-.8)/.2);return O};
const TOP=()=>S0+LE;sH=LH-TV*3.6;
const pon=n=>{niv=n;for(const e of [eI,eT])e.u.uN.value.copy(lin(RZ[n].c));fF.copy(lin(RZ[n].os)).multiplyScalar(.7)};
const golpe=(q,f)=>{if(fin&&!f)return;if(q=='bombo'){gb=1;h.vivo&&h.late(.25+capas*.12)}else if(q=='caja')gol=1;else if(q=='bajo')gb=Math.max(gb,.5)};
/* lo que mira la cámara en cada momento */
let cam1={y:-.5,z:pc?12.6:17,a:0,m:pc?.35:.2,v:2.2};const vaCam=(y,z,m,a,v)=>{cam1={y,z,m,a:a||0,v:v||2.2}};cY=cam1.y-3.5;cZ=cam1.z+2;mY=cam1.m+2;
const FU=DRAGON.llamas(E),dir=new T.Vector3;
/* la luna, atrás de todo, toma el color */let lu=[58,45,102];
return {
atras(x,dt){const W=E.W,H=E.H,q=E.px(new T.Vector3(0,2.2,-14)),R=E.u*(pc?.47:.5)*(1+(quieto?0:gb*.02));lu=mc(lu,hx(apag?'#0d0a18':niv<0?'#3a2d66':RZ[niv].os),1-Math.exp(-dt*5));x.fillStyle=rgb(lu);x.beginPath();x.arc(q[0]+(pc?W*.0:0),q[1],R,0,TAU);x.fill();x.fillStyle=rgb(mc(lu,[255,255,255],.1));for(const [a,b,c] of [[-.4,-.3,.13],[.35,.1,.2],[-.1,.45,.1],[.15,-.55,.08]]){x.beginPath();x.arc(q[0]+a*R,q[1]+b*R,c*R,0,TAU);x.fill()}},
frente(x,dt){if(fuego>0&&!quieto){const p=d.hocico(),a=E.px(p),b=E.px(p.clone().add(dir.set(1,-.2,0).applyQuaternion(d.ca.quaternion)));FU.echa(5,a[0],a[1],Math.atan2(b[1]-a[1],b[0]-a[0]),3.1,.3,.085,.5)}FU.pinta(x,dt,RZ[Math.max(0,h.r)])},
cuadro(dt,t){t0=t;if(solo&&capas){solo.t+=dt;const p=60/solo.v;while(solo.t>=p){solo.t-=p;golpe(solo.n++%2?'caja':'bombo')}}gb*=Math.exp(-dt*7);gol*=Math.exp(-dt*8);if(quieto)gb=gol=0;
if(rug!=rug0){const e=LE;arma();sH+=(sH>S0+e*.6?LE-e:0);rug0=rug}d.pon(cam,sH);d.cab.rotation.z=.1+(quieto?0:Math.sin(t*1.8)*.03);
const hp=cam(sH).p,alt=sH>=S0?3:hp.y;for(const e of [eI,eT]){const u=e.u;u.uB.value=apag?0:gb;u.uOn.value+=((apag?0:.26+capas*.17+gol*.1)-u.uOn.value)*(1-Math.exp(-dt*(apag?30:6)));u.uY.value=niv<0?-40:alt}
cF.lerp(apag?lin('#030207'):fF,1-Math.exp(-dt*(apag?20:4)));s.fog.color.copy(cF);const q=apag?.12:1;L.h.intensity=.5*q;L.d.intensity=1.25*(apag?.1:1);L.r.intensity=.9*(apag?.35:1);mR.color.copy(lin(niv<0?'#e41373':RZ[niv].c)).multiplyScalar(apag?.12:1+gb*.6);ar2.scale.setScalar(1.05+gb*.12);foco.forEach(f=>{f.m.opacity=apag?0:.05+capas*.05+gb*.06;f.x.rotation.z=-f.i*(.3+(quieto?0:Math.sin(t*.7+f.i)*.16));if(niv>=0)f.m.color.copy(lin(RZ[niv].cl))});
const k=1-Math.exp(-dt*16),kb=1-Math.exp(-dt*5);BL.forEach((b,i)=>{const H=b.y+(quieto||apag?0:(gb*(.25+b.f)+gol*(1-b.f)*.8)*(.4+capas*.28));b.h+=(H-b.h)*(H>b.h?k:kb);p3.set(b.x,(b.h-26)/2,b.z);q4.setFromEuler(e3.set(0,b.g,0));z3.set(b.w,b.h+26,b.w);m4.compose(p3,q4,z3);city.setMatrixAt(i,m4)});city.instanceMatrix.needsUpdate=true;
if(h.vivo!==false)h.g.position.y=hy;
const e=1-Math.exp(-dt*cam1.v);cY+=(cam1.y-cY)*e;cZ+=(cam1.z-cZ)*e;mY+=(cam1.m-mY)*e;gi+=(cam1.a-gi)*e;const a=gi+(quieto?0:Math.sin(t*.4)*.07);C.position.set(Math.sin(a)*cZ,cY,Math.cos(a)*cZ);E.mira.set(0,mY,0);L.d.position.set(3.5,mY+8,7);L.d.target.position.set(0,mY-.5,0);L.d.target.parent||s.add(L.d.target);L.p.position.set(0,mY+1,3.4)},
async corre(){bt=SO.beat(null)||NADA;bt.alGolpe(e=>golpe(e&&e.tipo||e));solo=SON?null:{t:0,n:0,v:bt.bpm||92};await E.va(350,()=>0);let ant=0;
const T3=[['Hay un huevo en la azotea','Toca y sube a buscarlo','Subir'],['','Toca para que suba más','Sigue subiendo'],['','Toca, ya casi llega','Hasta arriba']];
for(let i=0;i<3;i++){await E.toca(i?(h.r>ant?`Subió a ${RZ[h.r].n}`:'Va subiendo'):T3[0][0],T3[i][1],T3[i][2]);ant=h.r;capas=i+1;bt.capa(i+1);SO.toca('escama');SO.toca(i==1?'grunido':'aleteo',{vol:.7});E.vibra(25+i*10);const a=sH,b=[LH-TV*2.62,LH-TV*.64,TOP()][i];
vaCam(...[[-6.2,pc?10.5:14.5,-6.3,.0,4.6],[-1.6,pc?10.6:14.6,-1.7,.0,2.4],[2.2,pc?13.6:17,pc?2.35:2.05,-.1,2.8]][i]);const du=[1050,1500,1300][i];E.va(du,k=>{sH=mez(a,b,k)},sua);await E.espera(du*.62);const n=i<2?VA[r][i]:h.r;if(niv<0||n>h.r){pon(n);if(n>h.r){E.subio(n);h.tinte(n,560)}}await E.espera(du*.42);if(i==1)vaCam(-.6,pc?11.6:15.6,-.5,-.04,2)}
SO.toca('respira',{vol:.6});d.boca=.12;await E.espera(260);
/* sube y se corta */
const n=r>2?4:2,P=Math.min(620,60000/(bt.bpm||92));bt.cuenta(n);vaCam(2,pc?13:15.4,pc?2.35:2.05,-.12,1.4);for(let i=n;i>0;i--){E.grande(i);h.luz=.2+(4-i)*.15;h.raja(.2+(4-i)*.12);gb=1;E.sac=.2+(4-i)*.1;await E.va(P,k=>d.boca=.12+Math.sin(k*Math.PI)*.14)}
bt.corta();fin=true;capas=0;apag=1;solo=null;h.luz=.9;d.boca=0;E.fondo('#07050d','#030207');E.papel=.1;await E.espera(r>2?620:380);await E.toca('Que ruja','','Soltar el rugido');
/* ruge al cielo, se prende la ciudad y el huevo nace */
E.va(260,k=>{rug=k;d.boca=k},sal);SO.toca('ruge');await E.espera(quieto?60:240);apag=0;fin=false;capas=3;pon(r);fuego=1;h.tinte(r,0);E.papel=1;E.fondo(RZ[r].os,'#0b0912');bt.suelta(r);gb=gol=1;E.sac=1.3;E.flash(RZ[r].cl,.7,420);E.vibra([80,40,140]);vaCam(2.3,pc?15.4:17,pc?2.75:2.5,-.14,6);for(let i=0;i<3;i++){h.raja([.6,.8,1][i]);h.aplasta(.9);SO.toca('cascara',{tono:i*2});gb=1;E.sac=Math.max(E.sac,.6);await E.espera(290)}
fuego=0;const c=E.px(new T.Vector3(0,1.3,0));h.estalla(1);h.luz=0;SO.toca('revienta');E.estalla(r,c);gb=gol=1;E.va(500,k=>{rug=1-k;d.boca=.55*(1-k)},sua);await E.espera(quieto?60:460);await E.premio(o.ps)}}};
}

/* maq.js */
/* DROP · LA MÁQUINA: la de 16 botones en su estadio de barras. Le metes el beat, se corta, sueltas el drop y el huevo sale de adentro */
{
const BC=['#E41373','#29B298','#ffd84d','#8F4FF5'],FI=4,NB=84,TB=FI*NB,CH=180;
ESC.drop.maquina=(E,o)=>{const r=o.r,{T,Z}=E,{G,M,rb,dosMoles,haz,halo,suma,basi,somb,lin,lona,LETRA,amb}=Z,s=E.s,C=E.C,L=E.L;
let niv=-1,capas=0,gb=0,gol=0,ten=0,sub=0,sac=0,apag=0,ruta=0,zoom=0,ruY=0,bt=null,fin=false,solo=null,oi=0,n16=0,lado=0;
s.background=lin('#07050d');s.fog=new T.Fog('#07050d',13,34);const fB=lin('#0b0716'),fM=lin('#0b0716');L.p.position.set(0,1.6,.6);L.d.position.set(3,9,5);
/* la máquina: 16 botones, pantalla y perillas */
const maq=new T.Group;maq.position.y=8;s.add(maq);maq.add(somb(dosMoles((a,b)=>{const q=(w,h,d,e,x,y,z,c)=>b.pon(rb(w,h,d,e),x,y,z,{c});q(4.3,.62,3.9,.12,0,-.33,0,'#24202f');q(4.42,.16,4.02,.06,0,-.6,0,'#E41373');q(3.06,.08,3.06,.03,-.48,0,.26,'#15121d');q(.82,.08,3.06,.03,1.55,0,.26,'#322c42');q(3.95,.09,.5,.03,-.03,0,-1.58,'#322c42');for(const z of [-.7,.02,.74]){a.pon(G.cil,1.55,.14,z,{sx:.24,sy:.24,sz:.24,c:'#c9ced8'});b.pon(G.caja,1.55,.28,z-.12,{sx:.05,sy:.03,sz:.2,c:'#E41373'})}q(.62,.12,.4,.04,1.55,.07,1.42,'#29B298')})));
const pan=lona(512,96,()=>0),cx=pan.image.getContext('2d');{const p=M(G.pl,basi('#ffffff',{map:pan}),-.03,.058,-1.58,3.7,.4,1);p.rotation.x=-Math.PI/2;maq.add(p)}
let ptx='';const pant=(a,c)=>{if(ptx==a+c)return;ptx=a+c;cx.fillStyle='#0d0a14';cx.fillRect(0,0,512,96);cx.fillStyle=c||'#ffd84d';cx.font=LETRA(82);cx.textAlign='center';cx.textBaseline='middle';cx.fillText(a,256,52,480);pan.needsUpdate=true};pant('DRAGÓN DROP');
const bot=[],gBo=rb(.66,.66,.22,.07);for(let i=0;i<16;i++){const m=new T.MeshStandardMaterial({color:lin('#4a4360'),roughness:.5,metalness:.05,envMap:amb,envMapIntensity:.6,emissive:lin(BC[(i+(i>>2))%4]),emissiveIntensity:0}),x=M(gBo,m,-1.6+(i%4)*.75,.12,1.38-(i>>2)*.75);x.rotation.x=-Math.PI/2;x.castShadow=x.receiveShadow=true;maq.add(x);bot.push({o:x,m,on:0,p:0,x:x.position.x,z:x.position.z,v:0})}
const pega=(i,f)=>{const b=bot[i&15];b.on=Math.max(b.on,f||1);b.p=1};
/* el estadio de barras que se mueve con el beat */
const bar=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshLambertMaterial({color:'#fff'}),TB),alt=new Float32Array(TB),k3=new T.Color,m4=new T.Matrix4,p3=new T.Vector3,q4=new T.Quaternion,e3=new T.Euler,z3=new T.Vector3;bar.frustumCulled=false;for(let i=0;i<TB;i++)bar.setColorAt(i,k3.set('#2a2340'));s.add(bar);
const piso=M(new T.CircleGeometry(40,48),new T.MeshStandardMaterial({color:lin('#120d1f'),roughness:.5,metalness:.3,envMap:amb,envMapIntensity:.35}),0,-.9,0);piso.rotation.x=-Math.PI/2;piso.receiveShadow=true;s.add(piso);
const gOn=new T.RingGeometry(.93,1,90),ond=[0,1,2].map(()=>{const m=basi('#ffffff',{transparent:true,opacity:0,side:T.DoubleSide,fog:false,depthWrite:false}),x=M(gOn,m,0,-.84,0);x.rotation.x=-Math.PI/2;s.add(x);return {o:x,m,k:1}}),onda=c=>{const x=ond[oi++%3];x.k=0;x.m.color.copy(lin(c))};
const luz=[-1,0,1].map(i=>{const m=suma(haz,'#ffffff',0),x=M(G.pl,m,i*1.9,5.4,-1.4,i?4.4:6,13,1);x.rotation.z=i*.24;s.add(x);return m}),nim=suma(halo,'#ffffff',0);s.add(M(G.pl,nim,0,2.2,-1.2,9,9,1));
/* tiras de papel que salen de la máquina */
const chi=new T.InstancedMesh(new T.BoxGeometry(.13,.2,.02),new T.MeshBasicMaterial({toneMapped:false,fog:false}),CH),vu=[];chi.frustumCulled=false;for(let i=0;i<CH;i++){vu.push({v:0});chi.setColorAt(i,k3.set('#fff'))}s.add(chi);
const tira=(n,cs)=>{if(quieto)return;for(let i=0;i<n;i++){const a=Math.random()*TAU,w=az(2,6.5);vu[i]={v:az(2,3.8),x:0,y:.6,z:0,a:Math.cos(a)*w,b:az(5,12),c:Math.sin(a)*w*.8,g:Math.random()*6,s:az(.7,1.6)};chi.setColorAt(i,lin(cs[i%cs.length]))}chi.instanceColor.needsUpdate=true};
/* el huevo espera adentro */
const h=E.mas(HUEVO.escamas(E,0));s.add(h.g);h.g.position.y=-30;let hy=-30;
const pal0=n=>(n<0?['#1d1733','#4b3d78','#7a68b5']:[RZ[n].os,RZ[n].c,RZ[n].cl]).map(lin);let pal=pal0(-1);
const pon=n=>{niv=n;pal=pal0(n);fM.copy(lin(RZ[n].os)).multiplyScalar(.5)};
/* cada golpe prende sus botones y levanta las barras */
const golpe=(q,f)=>{if(fin&&!f)return;if(q=='bombo'){gb=1;pega(0);pega(3,.7);if(ruta)h.vivo&&h.late(.5)}else if(q=='caja'){gol=1;pega(5);pega(6)}else if(q=='plato')pega(8+(lado=lado+1&3),.55);else if(q=='bajo'){pega(12+(n16++&3));gb=Math.max(gb,.6)}else return;if(capas>2)pega(n16*5+lado*3,.8)};
const cams=(dt,t)=>{const pc=E.pc,k=1-Math.exp(-dt*(ruta?6:2.6)),d=pc?.8:1.42,z=zoom+ten*.55,px=quieto?0:Math.sin(t*.35)*.7,X=ruta?[px*.8,2.3,pc?8.6:9.6]:[px,(6.9-z*1.5)*d,(6.6-z*1.3)*d];C.position.x+=(X[0]-C.position.x)*k;C.position.y+=(X[1]-C.position.y)*k;C.position.z+=(X[2]-C.position.z)*k;ruY+=((ruta?1.75:.05)-ruY)*k;E.mira.set(0,ruY,0);const fv=pc?40:52;if(C.fov!=fv){C.fov=fv;C.updateProjectionMatrix()}};
C.position.set(0,9,9);E.mira.set(0,0,0);
return {
cuadro(dt,t){if(solo&&capas){solo.t+=dt;const p=60/solo.v/2;while(solo.t>=p){solo.t-=p;solo.n++;golpe(solo.n%4==1?'bombo':solo.n%4==3?'caja':'plato');if(capas>1&&solo.n%4==2)golpe('bajo')}}
sac*=Math.exp(-dt*5);gb*=Math.exp(-dt*7);gol*=Math.exp(-dt*9);if(quieto)gb=gol=sac=0;E.sac=Math.max(E.sac,sac*.8);
fB.lerp(fM,1-Math.exp(-dt*3.4));s.background.copy(fB);if(apag)s.background.setScalar(.0006);s.fog.color.copy(s.background);
const q=apag?.05:1;L.h.intensity=.55*q;L.d.intensity=apag?0:1.1;L.r.intensity=.7*q;L.p.color.copy(pal[1]);L.p.intensity=apag?0:gb*2.4+ten*2+(ruta?1.2:.25);
bot.forEach((b,i)=>{b.on*=Math.exp(-dt*7);b.p*=Math.exp(-dt*12);const l=b.v&&(quieto?1:.55+.45*Math.sin(t*7));b.m.emissiveIntensity=Math.max(b.on*2.6,l?l*2.4:0,ten>0&&!quieto&&Math.sin(t*(10+ten*40)+i*2.4)>.35?2.6*ten:0);if(b.w){b.w.b-=dt*9;b.o.position.x+=b.w.a*dt;b.o.position.y+=b.w.b*dt;b.o.position.z+=b.w.c*dt;b.o.rotation.x+=b.w.r*dt;b.o.rotation.y+=b.w.q*dt;if(b.o.position.y<-3)b.o.visible=false;b.m.emissiveIntensity=.8}else b.o.position.y=.12-b.p*.07});
const ka=1-Math.exp(-dt*16),kb=1-Math.exp(-dt*4);for(let f=0;f<FI;f++)for(let i=0;i<NB;i++){const j=f*NB+i,a=i/NB*TAU+f*.037,w=Math.abs(((i/NB*2)%1)-.5)*2,on=quieto?.3:.5+.5*Math.sin(i*.7+f*1.9+t*(1.3+(i%5)*.35));let H=.12;if(!apag){H=.3+f*.55+(capas>0?gb*(1.7+f*.45)*(.35+.65*on)*(1.15-w*.5):0)+gol*(1.1+f*.3)*(1-on)*(.4+w)+(capas>1?on*.35:0)+sub*(2.1+f*1.3)*on*(ten>0?1:0);if(ruta){H+=(.7+f*.7)*on+(1-Math.min(1,ond[(oi+1)%3].k))*1.5;if(Math.cos(a)>.05)H=.12}}alt[j]+=(H-alt[j])*(H>alt[j]?ka:kb);const R=4.7+f*1.15;p3.set(Math.sin(a)*R,-.9+alt[j]/2,Math.cos(a)*R);q4.setFromEuler(e3.set(0,a,0));z3.set(.27+f*.05,Math.max(.02,alt[j]),.34);m4.compose(p3,q4,z3);bar.setMatrixAt(j,m4);const br=Math.min(1,alt[j]/(2.3+f*.9));k3.copy(pal[0]).lerp(pal[1],Math.min(1,br*1.2));if(br>.72)k3.lerp(pal[2],Math.min(1,(br-.72)*2.6));if(ruta&&Math.cos(a)<-.2)k3.multiplyScalar(r==0||r==5?.12:.3);if(apag)k3.multiplyScalar(.05);bar.setColorAt(j,k3)}bar.instanceMatrix.needsUpdate=true;bar.instanceColor.needsUpdate=true;
ond.forEach(x=>{if(x.k<1){x.k=Math.min(1,x.k+dt*1.5);const R=2+sal(x.k)*11;x.o.scale.set(R,R,1);x.m.opacity=(1-x.k)*.9}else x.m.opacity=0});
for(let i=0;i<CH;i++){const c=vu[i];if(c.v>0){c.v-=dt;c.b-=dt*7.5;const f=1-dt*.7;c.a*=f;c.b*=f;c.c*=f;c.x+=c.a*dt;c.y+=c.b*dt;c.z+=c.c*dt;c.g+=dt*7;p3.set(c.x,c.y,c.z);q4.setFromEuler(e3.set(c.g,c.g*.7,c.g*.4));z3.setScalar(c.s*Math.min(1,c.v*2))}else{p3.set(0,-50,0);z3.setScalar(.001)}m4.compose(p3,q4,z3);chi.setMatrixAt(i,m4)}chi.instanceMatrix.needsUpdate=true;
if(h.vivo!==false&&hy>-20){h.g.position.y=hy+(quieto?0:Math.sin(t*2.4)*.06);if(!quieto)h.g.rotation.y+=dt*(ruta?1.1:0)}
maq.scale.setScalar(1+gb*.025);cams(dt,t)},
async corre(){bt=SO.beat(null)||NADA;bt.alGolpe(e=>golpe(e&&e.tipo||e));solo=SON?null:{t:0,n:0,v:bt.bpm||92};
await E.va(560,k=>{maq.position.y=8*(1-k);maq.rotation.z=(1-k)*.25},ent);SO.toca('rebote',{tono:-5});sac=.8;onda('#ffffff');E.vibra(30);pant((bt.n||'Dragón Drop').toUpperCase());await E.espera(180);
let ant=-1;for(let i=0;i<3;i++){const q=['la batería','el bajo','la melodía'][i];bot[[0,12,9][i]].v=1;await E.toca(i?(niv>ant&&niv>0?`Subió a ${RZ[niv].n}`:'Sigue sumando'):bt.n||'Un beat',`Toca para meter ${q}`,`Meter ${q}`);ant=niv;bot.forEach(b=>b.v=0);capas=i+1;bt.capa(i+1);for(let j=0;j<4;j++)pega([0,12,8][i]+j);gb=1;sac=.5;const n=VA[r][i];
/* el último salto se guarda para el drop */
if(i==2){pal=['#2c2745','#b9b0e6','#ffffff'].map(lin);fM.copy(lin('#1a1530'));pant('¿?¿?¿?','#ffffff')}else if(n>niv){pon(n);pant(RZ[n].n.toUpperCase(),RZ[n].cl);E.subio(n)}onda(niv<0||i==2?'#ffffff':RZ[niv].c);E.vibra(25);zoom=(i+1)*.28;await E.espera(i==2?1300:800)}
/* sube, sube, y se corta */
const N=r>2?4:2,P=Math.min(620,60000/(bt.bpm||92));bt.cuenta(N);E.va(P*N,k=>{ten=k;sub=k});for(let i=N;i>0;i--){E.grande(i);pega(16-i*3);sac=.2+(4-i)*.12;await E.va(P)}
bt.corta();fin=true;capas=0;ten=0;apag=1;pant('',' ');await E.espera(r>2?620:380);for(const i of [5,6,9,10])bot[i].v=1;await E.toca('Suéltalo','','Soltar el drop');
/* el drop: saltan los botones y el huevo sale de adentro */
apag=0;fin=false;bot.forEach(b=>b.v=0);pon(r);ruta=1;const z=RZ[r];s.background.copy(lin(z.cl));fB.copy(lin(z.c));fM.copy(lin(z.os)).multiplyScalar(.75);bt.suelta(r);capas=3;h.tinte(r,0);E.estalla(r,E.px(new T.Vector3(0,.6,0)));sac=1.6;gb=gol=1;pant(z.n.toUpperCase(),z.cl);[z.cl,'#fff',z.c].forEach((c,i)=>E.va(1+i*110).then(()=>onda(c)));tira(r>2?CH:80,[z.c,z.cl,'#fff',r>3?'#E41373':'#FFD84D']);
if(!quieto)bot.forEach(b=>{b.w={a:(b.x+.48<0?-1:1)*az(3.4,6.8),b:az(4,9),c:-az(1,4),r:az(-7,7),q:az(-7,7)}});
E.va(500,k=>{luz.forEach(m=>{m.opacity=k*(r>2?.5:.28);m.color.copy(lin(z.cl))});nim.opacity=k*.55;nim.color.copy(lin(z.c))});
await E.va(760,k=>hy=mez(-1.6,2.15,k),reb);h.puesto=true;await E.espera(260);
for(let i=0;i<3;i++){h.raja([.35,.7,1][i]);h.luz=[.2,.5,1][i];h.aplasta(.6);SO.toca('cascara',{tono:i*2});gb=1;sac=.25+i*.15;onda(z.cl);await E.espera(250)}
const c=E.px(h.g.position.clone());h.estalla(1);h.luz=0;SO.toca('revienta');E.flash('#fff',.8,360);sac=1;gb=gol=1;onda('#ffffff');E.PA.tira(r>2?60:34,c[0],c[1],1.2,[z.c,z.cl,'#fff']);E.vibra(60);await E.espera(quieto?60:360);await E.premio(o.ps)}}};
}

/* drop2.js */
/* DROP DE CADA DÍA, el guion de la plaza (el público lo empuja a gritos) */
{
const sem=s=>()=>((s=Math.imul(s^s>>>15,1|s),s=s+Math.imul(s^s>>>7,61|s)^s,(s^s>>>14)>>>0)/4294967296);
const lo=new Image;lo.src='/ul-blanco.png';
/* color que se va moviendo solo hacia el que le pidan */
const tinte=()=>{const M={};return (k,d,dt)=>{const v=typeof d=='string'?hx(d):d;M[k]=M[k]?mc(M[k],v,1-Math.exp(-dt*6)):v;return rgb(M[k])}};
const cae=async(E,h,y1,f)=>{h.pie=true;h.g.position.y=9;await E.va(430,k=>h.g.position.y=mez(9,y1,k),ent);h.puesto=true;SO.toca('rebote');h.aplasta(1);E.sac=.7;E.gol=.8;E.vibra(35);f&&f();E.PA.tira(16,E.W/2,E.px(new E.T.Vector3(0,.2,1.2))[1],.7,['#d9cfee','#8d7fb5'],{z:.8});await E.espera(300)};
const nace=async(E,h,r,ps,y)=>{const c=E.px(new E.T.Vector3(0,y==null?1.3:y,0));h.estalla(1);E.estalla(r,c);h.luz=0;await E.espera(quieto?60:480);await E.premio(ps)};
/* ---------------- 3 · LA PLAZA ---------------- */
const letra=(x,s,X,Y,z,g,c)=>{x.save();x.translate(X,Y);x.rotate(g);x.font=E_f(z);x.textAlign='center';x.textBaseline='middle';x.lineJoin='round';x.strokeStyle=INK;x.lineWidth=z*.2;x.strokeText(s,0,0);x.fillStyle=c;x.fillText(s,0,0);x.restore()},E_f=z=>`900 ultra-condensed ${z}px Archivo, "Arial Narrow", sans-serif`;
/* la gente, de espaldas. Medidas: el cuello en (0,0), hombros a 100, todo hacia abajo */
const ROPA=['#33285a','#3d2350','#1f3f4a','#4a1f42','#2a2a55','#24453f','#50301f','#3a3a4c'],PIEL=['#a9705a','#7d4c3f','#c48c6c','#5d3833'],PELO=['#17121f','#2a1a1c','#3a2418'];
/* cada uno: cabeza, ropa, qué lleva, piel, manos */
const GEN=[['gorra','campera','ul',0,'abierta'],['capucha','capucha','',1,'puno'],['trenzas','remera','mochila',2,'abierta'],['gorra_atras','buzo','',3,'cuerno'],['afro','musculosa','07',1,'puno'],['gorro','campera','mochila',0,'abierta'],['piluso','buzo','',2,'telefono'],['auris','remera','ul',3,'abierta'],['largo','campera','',0,'puno'],['capucha','capucha','mochila',2,'abierta'],['corto','musculosa','22',1,'abierta'],['gorra','buzo','mochila',3,'puno'],['rodete','remera','',0,'telefono'],['gorra_atras','campera','ul',1,'abierta']];
const cuerpoG=(x,G,i,luz,osc)=>{const [ca,ro,ll,pi]=G,P=s=>new Path2D(s),T1=mc(hx(ROPA[i%8]),[9,7,16],osc),c1=rgb(T1),c0=rgb(mc(T1,[8,6,14],.45)),c2=rgb(mc(T1,[255,255,255],.13)),pe=mc(hx(PIEL[pi]),[24,14,40],.25+osc),ph=rgb(pe),pd=rgb(mc(pe,[12,8,20],.4)),pl=rgb(mc(hx(PELO[i%3]),[9,7,16],osc)),lz=rgb(luz);
x.lineJoin=x.lineCap='round';
/* volumen: tinta, filo de luz arriba, color, y sombra del lado de afuera */
const v=(p,c,s,fl)=>{const q=typeof p=='string'?P(p):p;x.strokeStyle=INK;x.lineWidth=14;x.stroke(q);x.fillStyle=lz;x.fill(q);x.save();x.clip(q);x.translate(0,fl==null?9:fl);x.fillStyle=c;x.fill(q);x.translate(0,-(fl==null?9:fl));if(s){x.fillStyle=s[0];x.fill(P(s[1]))}x.restore()},li=(s,w,c)=>{x.strokeStyle=c||INK;x.lineWidth=w||5;x.stroke(P(s))};
/* cuello */v('M-26,-40 L-28,14 L28,14 L26,-40Z',ph,[pd,'M4,-60 L60,-60 L60,40 L4,40Z'],0);
const ancho=ro=='musculosa'?90:ro=='campera'?116:108;const to=`M-30,-8 C-58,4 ${-ancho+14},10 ${-ancho},44 C${-ancho-14},90 ${-ancho-4},260 ${-ancho+6},640 L${ancho-6},640 C${ancho+4},260 ${ancho+14},90 ${ancho},44 C${ancho-14},10 58,4 30,-8 C16,6 -16,6 -30,-8Z`;
if(ro=='musculosa'){v(`M-34,-4 C-62,4 -92,16 -104,50 C-110,80 -104,130 -92,170 L92,170 C104,130 110,80 104,50 C92,16 62,4 34,-4Z`,ph,[pd,'M30,-10 C60,60 70,120 60,200 L140,200 L140,-10Z']);v('M-34,-6 L-62,6 C-66,50 -84,78 -96,96 C-100,220 -98,330 -96,640 L96,640 C98,330 100,220 96,96 C84,78 66,50 62,6 L34,-6 C20,26 -20,26 -34,-6Z',c1,[c0,'M36,0 C60,140 66,420 50,650 L140,650 L140,0Z']);li('M-62,8 C-64,52 -82,80 -94,98 M62,8 C64,52 82,80 94,98',7,lz);x.font='900 ultra-condensed 150px Archivo, "Arial Narrow", sans-serif';x.textAlign='center';x.textBaseline='middle';x.lineWidth=14;x.strokeStyle=INK;x.strokeText(ll,0,176);x.fillStyle=c2;x.fillText(ll,0,176)}
else{v(to,c1,[c0,`M44,-10 C70,120 72,420 58,650 L160,650 L160,-10Z`]);if(ro=='campera'){li(`M${-ancho+6},96 C-50,112 50,112 ${ancho-6},96`,5);x.save();x.clip(P(to));x.fillStyle=c2;x.fill(P(`M${-ancho-20},104 C-50,124 50,124 ${ancho+20},104 L${ancho+20},134 C50,154 -50,154 ${-ancho-20},134Z`));x.restore();li(`M${-ancho},104 C-50,124 50,124 ${ancho},104 M${-ancho},134 C-50,154 50,154 ${ancho},134`,4);v('M-40,-16 C-20,2 20,2 40,-16 L46,10 C20,28 -20,28 -46,10Z',c2)}
if(ro=='buzo'||ro=='capucha')li('M-70,150 C-60,200 -64,260 -76,300 M72,170 C62,220 66,270 78,310',5,c0);if(ro=='buzo'){/* la capucha caída */v('M-58,-14 C-86,18 -60,84 0,104 C60,84 86,18 58,-14 C40,24 -40,24 -58,-14Z',c2,[c1,'M0,30 C40,40 60,20 70,-20 L110,-20 L110,130 L0,130Z']);li('M-34,28 C-20,56 20,56 34,28',5)}
if(ll=='ul'&&lo.complete&&lo.naturalWidth){const w=104,h=w*lo.naturalHeight/lo.naturalWidth;x.globalAlpha=.75;x.drawImage(lo,-w/2,ro=='campera'?170:120,w,h);x.globalAlpha=1}}
if(ll=='mochila'){for(const s of [-1,1])li(`M${s*52},2 C${s*70},20 ${s*74},50 ${s*70},80`,26),li(`M${s*52},4 C${s*70},20 ${s*74},50 ${s*70},80`,13,c2);const mo=rgb(mc(hx(['#8a0e47','#0b5a4c','#8a5700'][i%3]),[9,7,16],osc*.9)),mk=rgb(mc(hx(['#5c0a30','#073d34','#5c3a00'][i%3]),[9,7,16],osc*.9));v('M-60,60 C-62,34 -40,26 0,26 C40,26 62,34 60,60 L72,250 C72,282 50,290 0,290 C-50,290 -72,282 -72,250Z',mo,[mk,'M26,20 L26,300 L100,300 L100,20Z']);li('M-14,26 C-14,2 14,2 14,26',9);li('M-58,96 C-30,104 30,104 58,96',5);v('M-46,170 C-20,162 20,162 46,170 L50,252 C20,262 -20,262 -50,252Z',mo,[mk,'M20,150 L20,270 L80,270 L80,150Z']);li('M0,96 L0,122',6,lz)}
/* cabeza */
const cr='M-46,-78 C-50,-126 -26,-146 0,-146 C26,-146 50,-126 46,-78 C44,-48 26,-26 0,-26 C-26,-26 -44,-48 -46,-78Z',or=()=>{for(const s of [-1,1])v(`M${s*44},-86 C${s*58},-94 ${s*60},-66 ${s*46},-60Z`,ph,null,4)};
if(ca=='capucha'){v('M-60,2 C-78,-50 -64,-132 -6,-164 C10,-166 66,-134 66,-60 C66,-30 62,-8 56,4 C30,26 -34,26 -60,2Z',c1,[c0,'M14,-170 C40,-100 40,-40 20,30 L100,30 L100,-170Z']);li('M-4,-160 C8,-110 8,-50 -2,14',5);li('M-54,-10 C-30,8 30,8 52,-8',5)}
else{or();const pel=()=>v(cr,pl,null,7);
if(ca=='gorra'||ca=='gorra_atras'){v(cr,pl,null,0);const go=rgb(mc(hx(['#e41373','#29b298','#ffd84d','#f6f6f6'][i%4]),[20,12,34],.35+osc*.8)),gd=rgb(mc(hx(['#8a0e47','#12806c','#a86f00','#8d87a8'][i%4]),[14,8,26],.35+osc*.8));v('M-54,-84 C-58,-140 -30,-162 0,-162 C30,-162 58,-140 54,-84 C30,-74 -30,-74 -54,-84Z',go,[gd,'M16,-170 C34,-140 34,-100 24,-70 L80,-70 L80,-170Z']);li('M0,-160 L0,-112 M-30,-154 C-40,-130 -42,-104 -40,-80 M30,-154 C40,-130 42,-104 40,-80',4);x.fillStyle=INK;x.beginPath();x.arc(0,-162,7,0,TAU);x.fill();if(ca=='gorra'){x.save();x.fillStyle=pl;x.strokeStyle=INK;x.lineWidth=6;const q=P('M-24,-80 C-24,-116 24,-116 24,-80 C10,-76 -10,-76 -24,-80Z');x.fill(q);x.stroke(q);x.restore();li('M-26,-86 C-8,-80 8,-80 26,-86',8,go)}else v('M-50,-88 C-30,-98 30,-98 50,-88 C66,-60 60,-40 46,-32 C20,-44 -20,-44 -46,-32 C-60,-40 -66,-60 -50,-88Z',go,[gd,'M10,-100 L10,-20 L80,-20 L80,-100Z'],5)}
else if(ca=='gorro'){v(cr,pl,null,0);const g1=rgb(mc(hx('#e41373'),[20,12,34],.4+osc*.8));v('M-50,-92 C-54,-150 -28,-172 0,-172 C28,-172 54,-150 50,-92Z',g1,[rgb(mc(hx('#8a0e47'),[14,8,26],.4+osc)),'M14,-180 L14,-80 L80,-80 L80,-180Z']);v('M-54,-104 C-30,-114 30,-114 54,-104 L54,-74 C30,-82 -30,-82 -54,-74Z',g1,null,5);li('M-36,-106 L-36,-80 M-18,-110 L-18,-84 M0,-111 L0,-85 M18,-110 L18,-84 M36,-106 L36,-80',4)}
else if(ca=='piluso'){v(cr,pl,null,0);const g1=rgb(mc(hx('#ffd84d'),[24,14,40],.42+osc*.8)),g2=rgb(mc(hx('#a86f00'),[14,8,26],.4+osc*.8));v('M-46,-104 C-46,-152 -30,-160 0,-160 C30,-160 46,-152 46,-104Z',g1,[g2,'M14,-170 L14,-90 L80,-90 L80,-170Z']);v('M-46,-112 C-20,-104 20,-104 46,-112 C62,-100 76,-84 80,-66 C40,-82 -40,-82 -80,-66 C-76,-84 -62,-100 -46,-112Z',g1,[g2,'M20,-120 L20,-60 L90,-60 L90,-120Z'],6)}
else if(ca=='afro'){const q=new Path2D;for(let k=0;k<11;k++){const a=k/11*TAU;q.moveTo(Math.cos(a)*48+30,-100+Math.sin(a)*46);q.arc(Math.cos(a)*48,-100+Math.sin(a)*46,30,0,TAU)}q.rect(-46,-144,92,90);x.strokeStyle=INK;x.lineWidth=14;x.stroke(q);x.fillStyle=lz;x.fill(q);x.save();x.translate(0,9);x.fillStyle=pl;x.save();x.beginPath();x.rect(-100,-200,200,200);x.clip();x.fill(q);x.restore();x.restore()}
else if(ca=='trenzas'){pel();li('M0,-144 L0,-34 M-22,-138 C-28,-100 -28,-70 -20,-34 M22,-138 C28,-100 28,-70 20,-34',4,c2);for(const X of [-34,-12,12,34]){for(let k=0;k<6;k++){const q=new Path2D;q.ellipse(X*(1+k*.05),-34+k*21,11-k*.6,13,0,0,TAU);x.strokeStyle=INK;x.lineWidth=8;x.stroke(q);x.fillStyle=k==5?lz:pl;x.fill(q)}}}
else if(ca=='largo'){v('M-52,-84 C-56,-134 -28,-152 0,-152 C28,-152 56,-134 52,-84 C58,-30 66,50 58,112 C30,128 -30,128 -58,112 C-66,50 -58,-30 -52,-84Z',pl,null,8);li('M-20,-140 C-32,-60 -30,40 -24,112 M10,-146 C16,-60 14,40 12,118 M34,-130 C42,-60 42,30 38,110',4,c2)}
else if(ca=='rodete'){pel();const q=new Path2D;q.arc(0,-164,30,0,TAU);v(q,pl,null,6);li('M-18,-140 C-6,-130 6,-130 18,-140',7,lz)}
else{pel();x.save();x.clip(P(cr));x.fillStyle=ph;x.fill(P('M-60,-72 C-30,-58 30,-58 60,-72 L60,0 L-60,0Z'));x.restore();li('M-44,-68 C-24,-58 24,-58 44,-68',4)}
if(ca=='auris'){li('M-52,-86 C-56,-160 56,-160 52,-86',22);li('M-52,-86 C-56,-160 56,-160 52,-86',10,rgb(mc(hx('#29b298'),[20,12,34],.25+osc)));for(const s of [-1,1])v(`M${s*44},-104 C${s*70},-106 ${s*72},-56 ${s*44},-56Z`,rgb(mc(hx('#e41373'),[20,12,34],.3+osc)),null,5)}}};
/* los brazos se mueven, así que se dibujan en vivo. `al` 0 abajo, 1 arriba */
const brazos=(x,G,i,al,on,luz,osc)=>{const [,ro,,pi,ma]=G,ropa=mc(hx(ROPA[i%8]),[9,7,16],osc),pe=mc(hx(PIEL[pi]),[24,14,40],.25+osc),ph=rgb(pe),ma0=ro=='musculosa'||ro=='remera';for(const s of [-1,1]){if(al<.04)continue;const q=on+(s>0?.5:0),S=[s*88,52],ea=mez(1.75,-1.02,al)+Math.sin(q)*.12,C=[S[0]+s*Math.cos(ea)*112,S[1]+Math.sin(ea)*112],ma1=mez(2.2,-1.78,al)+Math.sin(q+.7)*.24,M=[C[0]+s*Math.cos(ma1)*118,C[1]+Math.sin(ma1)*118];
const tr=(a,b,w,c)=>{x.strokeStyle=c;x.lineWidth=w;x.beginPath();x.moveTo(...a);x.lineTo(...b);x.stroke()};x.lineCap=x.lineJoin='round';const ta=ma0?ph:rgb(ropa),ou=(w,c,dx)=>{x.strokeStyle=c;x.lineWidth=w;x.beginPath();x.moveTo(S[0]+dx,S[1]);x.lineTo(C[0]+dx,C[1]);x.lineTo(M[0]+dx,M[1]);x.stroke()};ou(62,INK,0);ou(47,ta,0);ou(7,rgb(luz),-s*17);if(ma0&&ro=='remera'){const k=[mez(S[0],C[0],.55),mez(S[1],C[1],.55)];tr(S,k,74,INK);tr(S,k,60,rgb(ropa))}else if(!ma0){const k=[mez(C[0],M[0],.86),mez(C[1],M[1],.86)];tr(k,M,56,INK);tr(k,M,42,rgb(mc(ropa,[255,255,255],.14)))}
/* la mano */const g=Math.atan2(M[1]-C[1],M[0]-C[0])+Math.PI/2;x.save();x.translate(...M);x.rotate(g);x.translate(0,-22);const D=ma=='abierta'||ma=='telefono'&&s<0?[[-19,-10,-30,-52],[-7,-14,-11,-66],[7,-14,9,-64],[19,-8,27,-48],[-s*18,8,-s*42,-12]]:ma=='cuerno'?[[-19,-10,-26,-56],[19,-8,25,-52],[-s*18,8,-s*40,-8]]:[];const f=(w,c)=>{x.strokeStyle=c;x.lineWidth=w;x.beginPath();for(const [a,b,e,h] of D){x.moveTo(a,b);x.lineTo(e,h)}x.stroke()};f(26,INK);x.fillStyle=INK;const pa=(m)=>{x.beginPath();x.ellipse(0,0,27+m,29+m,0,0,TAU);x.fill()};pa(7);f(13,ph);x.fillStyle=ph;pa(0);if(!D.length||ma=='cuerno'){x.strokeStyle=INK;x.lineWidth=4;x.beginPath();for(const a of [-12,0,12]){x.moveTo(a,-24);x.lineTo(a,-8)}x.stroke()}
if(ma=='telefono'&&s>0){x.fillStyle=INK;x.fillRect(-32,-104,64,112);x.fillStyle=rgb(mc(luz,[255,255,255],.45));x.fillRect(-24,-95,48,90);x.fillStyle=ph;x.beginPath();x.ellipse(-26,-20,10,17,0,0,TAU);x.ellipse(26,-14,10,20,0,0,TAU);x.fill()}x.restore()}};
/* cada persona guarda su cuerpo ya dibujado y sólo se vuelve a dibujar cuando cambia la luz */
const gentio=(E,filas)=>{const L=[];for(const f of filas)for(const q of f.x)L.push({q,f,i:L.length*5%14,y:0,v:0,d:-1,fo:0,al:.9,g:Math.random()*6,z:1+((L.length*37)%9-4)*.018});let k='',lv=null,mv=0;const dib=(p,luz)=>{const s=E.u*p.f.s*p.z*E._d,c=p.c||(p.c=document.createElement('canvas')),w=Math.ceil(270*s),a=Math.ceil(790*s),x=c.getContext('2d');if(c.width!=w||c.height!=a){c.width=w;c.height=a}else{x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,w,a)}x.setTransform(s,0,0,s,0,0);x.translate(135,205);cuerpoG(x,GEN[p.i],p.i,luz,p.f.o)};
return {L,salta(f,o){for(const p of L){p.d=(o||0)+Math.abs(p.q-.5)*.22+Math.random()*.05;p.fo=f*az(.8,1.2)}},pinta(x,dt,t,luz,al,ag,solo){const nk=luz.map(v=>Math.round(v/6))+'_'+E.u+'_'+E._d+'_'+(lo.naturalWidth?1:0);if(!solo){const q=lv?Math.max(...luz.map((v,i)=>Math.abs(v-lv[i])))/Math.max(.008,dt):0;lv=luz.slice();mv=q>40?mv+dt:0}if(nk!=k&&(!k||!mv||mv>.24)){k=nk;mv=0;L.forEach(p=>p.su=1)}let n=0;for(const p of L){if(p.f.at!=solo)continue;if(p.su&&(n<2||!p.c)){dib(p,luz);p.su=0;n++}if(p.d>=0){p.d-=dt;if(p.d<0)p.v=-p.fo}if(p.v||p.y){p.v+=dt*7.4;p.y+=p.v*dt;if(p.y>0){p.y=0;p.v=0}}if(quieto)p.y=0;p.al+=(al-p.al)*(1-Math.exp(-dt*(al<.3?8:14)));const s=E.u*p.f.s*p.z,X=E.W*p.q,Y=p.f.y(p.q)+p.y*E.u+ag*E.u*.05*(p.f.s/.0011)+(quieto?0:Math.sin(t*6.2+p.g)*E.u*.004);x.save();x.translate(X,Y);x.scale(s,s);brazos(x,GEN[p.i],p.i,cla(p.al-(p.g%1)*.08-Math.min(0,p.y)*.6,0,1.08),quieto?p.g:t*5.4+p.g,luz,p.f.o);x.drawImage(p.c,-135,-205,270,790);x.restore()}}}};
/* la plaza: edificios, guirnalda de focos, faroles. Todo plano y con tinta. Lo quieto se dibuja una vez y se repite mientras no cambie de color */
const plaza=(E)=>{const R=sem(27),ED=[],lz=document.createElement('canvas');let kl='';let a=-.04;while(a<1.04){const w=.06+R()*.09,h=.2+R()*.24;ED.push({a,w,h,v:Array.from({length:40},()=>R()),t:Math.floor(R()*3)});a+=w+.004}return (y,dt,t,CO,z,r,yh,q)=>{const W=E.W,H=E.H,u=E.u,os=hx(z.os),c=hx(z.c),ap=v=>q?mc(typeof v=='string'?hx(v):v,[6,5,12],.72):v,c1=CO('ci',ap(r?mc(os,[8,7,20],.5):'#171538'),dt),c2=CO('ci2',ap(r?mc(os,[8,7,20],.15):'#2a2358'),dt),c3=CO('ci3',ap(r?mc(os,c,.35):'#463276'),dt),e1=CO('ed',ap(r?mc(os,[8,7,18],.72):'#151129'),dt),lu=CO('ve',ap(r?mc(hx(z.cl),[255,216,77],.35):'#ffd84d'),dt),k1=[c1,c2,c3,e1,lu,W,H,E._da,Math.round(yh)].join();
if(k1!=kl){kl=k1;const d=E._da;lz.width=(W+40)*d;lz.height=(H+40)*d;const x=lz.getContext('2d');x.setTransform(d,0,0,d,20*d,20*d);x.fillStyle=c1;x.fillRect(-20,-20,W+40,H+40);x.fillStyle=c2;x.beginPath();x.ellipse(W/2,yh,W*(E.pc?.62:1),yh*.86,0,0,TAU);x.fill();x.fillStyle=c3;x.beginPath();x.ellipse(W/2,yh,W*(E.pc?.42:.72),yh*.6,0,0,TAU);x.fill();
x.lineWidth=u*.008;x.strokeStyle=INK;for(const e of ED){const X=e.a*W,w=e.w*W,h=e.h*H*(E.pc?1:.72),y=yh-h;x.fillStyle=e1;x.beginPath();x.rect(X,y,w,h+u*.05);if(e.t==1)x.rect(X+w*.3,y-u*.035,w*.3,u*.04);if(e.t==2){x.moveTo(X+w*.7,y);x.lineTo(X+w*.7,y-u*.07)}x.stroke();x.fill();x.fillStyle=lu;const m=Math.max(2,Math.floor(w/(u*.045))),pw=w/m;let k=0;for(let j=0;j<Math.floor(h/(u*.06));j++)for(let i=0;i<m;i++)if(e.v[k++%40]>.68)x.fillRect(X+i*pw+pw*.28,y+u*.025+j*u*.06,pw*.44,u*.026)}}
const x=y;x.drawImage(lz,-20,-20,W+40,H+40);
/* guirnaldas */for(const [y0,y1,cu] of [[.1,.16,.13],[.2,.07,.16]]){const f=k=>[W*k,H*(mez(y0,y1,k)*(E.pc?1:.9)+cu*4*k*(1-k)*(E.pc?1:.55))+(quieto?0:Math.sin(t*1.3+k*7)*u*.004)];x.beginPath();for(let i=0;i<=24;i++){const p=f(i/24);i?x.lineTo(...p):x.moveTo(...p)}x.lineWidth=u*.006;x.strokeStyle=INK;x.stroke();const n=E.pc?15:8;for(let i=1;i<n;i++){const p=f(i/n);x.fillStyle=INK;x.beginPath();x.arc(p[0],p[1]+u*.016,u*.017,0,TAU);x.fill();x.fillStyle=q?'#3a3350':(i%3==0?z.cl:i%3==1?'#ffd84d':'#ff9ccb');x.beginPath();x.arc(p[0],p[1]+u*.016,u*.0115*(1+E.gol*.3),0,TAU);x.fill()}}}};
const VOZ=['¡EH!','¡OH!','¡ESO!','¡DALE!','¡FUEGO!','¡UUUH!'];
ESC.drop.publico=(E,o)=>{const r=o.r,{T}=E,h=E.mas(HUEVO.escamas(E,0)),CO=tinte(),pl=plaza(E),pc=E.pc,C=E.C,H0=E.H;E.s.add(h.g);h.g.position.y=20;HUEVO.piso(E,0,.5);C.position.set(0,pc?3.5:4.4,pc?9.9:12.4);E.mira.set(0,pc?.62:.3,0);C.lookAt(E.mira);C.updateMatrixWorld();
const y0=()=>E.H,G=gentio(E,[{at:1,s:.00036,o:.5,x:Array.from({length:pc?19:9},(_,i)=>(i+.5)/(pc?19:9)),y:q=>yh()+E.u*((pc?.012:-.035)+.02*Math.sin(q*40))},{at:0,s:.00078,o:.42,x:pc?[.03,.13,.23,.77,.87,.97]:[.04,.2,.8,.96],y:q=>E.H*(pc?.66:.69)-Math.pow(Math.abs(q-.5)*2,2)*E.H*(pc?.05:.02)+(pc?0:E.u*.05)},{at:0,s:.00112,o:.16,x:pc?[-.01,.1,.205,.32,.44,.56,.68,.795,.9,1.01]:[-.02,.2,.42,.62,.82,1.03],y:q=>E.H*(pc?.965:.83)-Math.pow(Math.abs(q-.5)*2,1.6)*E.H*(pc?.17:.06)}]);
const yh=()=>E.px(new T.Vector3(0,0,-5.2))[1],elip=(x,rr,fx)=>{x.beginPath();for(let i=0;i<=44;i++){const a=i/44*TAU,p=E.px(new T.Vector3(Math.cos(a)*rr,0,Math.sin(a)*rr*(fx||1)));i?x.lineTo(...p):x.moveTo(...p)}x.closePath()};
let gr=0,al=.9,ag=0,ON=[],LE=[],vy=0,py=0,ti=0,vt=0,bg=null,fin=false,loco=false,lt=0,luz=[174,150,230];const RD=sem(6);
const grito=(f,k)=>{gr++;G.salta(f);al=1;ON.push({t:0});SO.toca('publico',{vol:.6+f*.12,tono:k});E.vibra(30);const u=E.u,l=gr&1?-1:1;LE.push({s:VOZ[(gr-1)%6],t:0,x:E.W/2+l*u*(pc?az(.5,.72):az(.26,.32)),y:E.H*(pc?az(.24,.42):az(.2,.27)),z:u*(pc?.13:.12)*(1+f*.1),g:l*az(.05,.16),c:gr%3?'#fff':'#ffd84d'})};
/* cuando la onda llega, el huevo salta */
const golpe=f=>{vy=2.6+f*1.5;vt+=(gr&1?-1:1)*(1.6+f);h.late(.8);h.raja(cla(gr/6*.78,0,.78));SO.toca('cascara',{vol:.6+f*.15});E.sac=.25+f*.2;E.gol=.7;const c=E.px(new T.Vector3(0,1.2,.9));E.PA.tira(7+gr*3,c[0],c[1],.95,[RZ[h.r].c,RZ[h.r].cl,'#fff'],{z:.8})};
return {atras(x,dt,t){const u=E.u,z=RZ[h.r],R=h.r,q=fin,Y=yh(),os=hx(z.os),c=hx(z.c),ap=v=>q?mc(typeof v=='string'?hx(v):v,[6,5,12],.6):v;luz=mc(luz,q?[70,62,100]:R||loco?hx(z.cl):[190,168,250],1-Math.exp(-dt*7));pl(x,dt,t,CO,z,R,Y,q);
/* el piso: baldosas en círculo alrededor del huevo */x.fillStyle=CO('p0',ap(R?mc(os,[10,8,22],.5):'#221b42'),dt);x.fillRect(-20,Y,E.W+40,E.H);x.strokeStyle=INK;x.lineWidth=u*.008;x.beginPath();x.moveTo(-20,Y);x.lineTo(E.W+20,Y);x.stroke();G.pinta(x,dt,t,luz,al,ag,1);
const A=[[4.3,'p1',R?mc(os,[10,8,22],.2):'#33285c'],[3.1,'p2',R?mc(os,c,.12):'#43357a'],[1.75,'p3',R?mc(os,c,.4):'#5a48a0']];for(const [rr,k,co] of A){elip(x,rr);x.fillStyle=CO(k,ap(co),dt);x.fill();x.strokeStyle=INK;x.lineWidth=u*.008;x.stroke()}x.lineWidth=u*.0055;x.beginPath();for(let i=0;i<20;i++){const a=i/20*TAU,m=(i&1?1.75:3.1);const p=E.px(new T.Vector3(Math.cos(a)*m,0,Math.sin(a)*m)),q2=E.px(new T.Vector3(Math.cos(a)*4.3,0,Math.sin(a)*4.3));x.moveTo(...p);x.lineTo(...q2)}x.stroke();
/* la onda entra desde el público hasta el huevo */for(let i=ON.length-1;i>=0;i--){const e=ON[i];e.t+=dt/(e.v||.2);if(e.t>1){ON.splice(i,1);continue}if(e.t<0)continue;const rr=e.f?mez(.6,6,sal(e.t)):mez(4.6,.7,e.t);elip(x,rr);x.lineJoin='round';x.strokeStyle=INK;x.lineWidth=u*.032;x.stroke();x.strokeStyle=z.cl;x.lineWidth=u*.018;x.stroke()}},
frente(x,dt,t){for(let i=LE.length-1;i>=0;i--){const l=LE[i];l.t+=dt;const k=l.t/.62;if(k>=1){LE.splice(i,1);continue}x.globalAlpha=k>.7?(1-k)/.3:1;letra(x,l.s,l.x,l.y-k*E.u*.03,l.z*(quieto?1:.5+.5*reb(Math.min(1,k*4))),l.g,l.c);x.globalAlpha=1}G.pinta(x,dt,t,luz,al,ag,0)},
cuadro(dt,t){if(!h.puesto||!h.vivo)return void(loco&&(lt-=dt)<0&&(lt=.62,G.salta(1.05),al=1));if(!quieto){vy-=13*dt;py+=vy*dt;if(py<=0){if(vy<-1.6)h.aplasta(Math.min(.8,-vy*.16));py=0;vy=0}vt-=(ti*150+vt*9)*dt;ti+=vt*dt}h.g.position.y=1.1+py;h.g.rotation.z=ti*.8;h.g.rotation.y=Math.sin(gr*1.3)*.25;if(!fin&&!loco&&al>.9)al-=dt*.2},
async corre(){bg=E.bucle('gente');bg.vol(.35,.4);al=.9;await cae(E,h,1.1,()=>{G.salta(.7);ON.push({t:0,f:1,v:.5})});const N=quieto?3:6,V=VA[r];
for(let i=0;i<N;i++){const k=quieto?i*2+1:i;await E.toca(i==0?'Nace a gritos':h.r?`Subió a ${RZ[h.r].n}`:'Más fuerte',i==0?'Toca y grita con todos':k<4?'Otro grito':'Ya se abre',i==0?'Gritar':'Más fuerte');const f=.95+k*.13;if(quieto)gr=k;grito(f,k);bg.vol(.4+k*.1,.1);bg.tension(k/6);await E.espera(170);golpe(k/5);const n=k>=3?V[1]:k>=1?V[0]:0;if(n>h.r){E.subio(n);await h.tinte(n,360)}else await E.espera(230)}
await E.espera(260);/* se callan todos, se agachan */
fin=true;al=0;bg.vol(0,.08);E.fondo('#08060d','#050409');E.papel=.1;E.va(260,k=>ag=k,sal);h.luz=.85;h.raja(.9);SO.toca('aspira',{vol:.5});await E.espera(r>2?820:620);h.luz=1;h.raja(1);h.late(1);await E.espera(140);
fin=false;loco=true;ag=0;lt=.6;al=1;G.salta(1.35);ON.push({t:0,f:1,v:.55},{t:-.2,f:1,v:.55});bg.vol(1,.05);bg.tension(1);SO.toca('publico',{vol:1,tono:3});h.tinte(r,0);E.papel=1;await nace(E,h,r,o.ps,1.2);bg.vol(.35,1.5)}}};
}

/* nido.js */
/* NIDO: los huevos de dragón necesitan calor para nacer y ese calor lo das tú. Tres guiones: brasas, aleteo, lluvia */
ESC.nido={};
{
const sem=s=>()=>((s=Math.imul(s^s>>>15,1|s),s=s+Math.imul(s^s>>>7,61|s)^s,(s^s>>>14)>>>0)/4294967296);
const HO={};/* lo pesado se arma una vez */
/* ---- el huevo de escamas en una sola malla: se raja y vuela en la tarjeta gráfica, así 8 huevos pesan como 8 y no como 200.
   Es la misma cáscara de huevos.js (mismas escamas, mismos pedazos), con menos caras cuando los huevos son chicos ---- */
const mallaUna=(E,fino)=>{const kk='h'+fino;if(HO[kk])return HO[kk];const T=E.T,NP=24,pf=t=>[Math.sin(t)*(.86-.12*Math.cos(t)-.05*Math.cos(t)*Math.cos(t)),Math.cos(t)*1.1],pu=(t,q,m)=>{const [r,y]=pf(t);return new T.Vector3(Math.sin(q)*(r+m),y+Math.cos(t)*m,Math.cos(q)*(r+m))};
const s=new T.Shape;s.moveTo(0,.5);s.quadraticCurveTo(.5,.46,.5,.05);s.quadraticCurveTo(.46,-.28,0,-.62);s.quadraticCurveTo(-.46,-.28,-.5,.05);s.quadraticCurveTo(-.5,.46,0,.5);const G=new T.ExtrudeGeometry(s,{depth:.1,bevelEnabled:true,bevelSize:.05,bevelThickness:.06,bevelSegments:fino?2:1,curveSegments:fino?4:3});G.translate(0,0,-.05);const Q=G.index?G.toNonIndexed():G;let pa=[],na=[];{const P=Q.attributes.position.array,N=Q.attributes.normal.array;for(let i=0;i<P.length;i+=9){for(let j=0;j<9;j++){pa.push(P[i+j]);na.push(N[i+j])}}}const nv=pa.length/3;
const R=sem(41),se=[],p=[],n=[],c=[],m=[],a=[];for(let i=0;i<NP;i++){const y=1-(i+.5)/NP*2,q=i*2.39996+R()*.5;se.push(new T.Vector3(Math.sin(q)*Math.sqrt(1-y*y),y*1.02,Math.cos(q)*Math.sqrt(1-y*y)))}
const D=se.map(()=>({m:new T.Vector3,k:0,z:0,d:0})),V=[],m4=new T.Matrix4,v=new T.Vector3,w=new T.Vector3,F=11;for(let j=0;j<=F;j++){const t=.12+j*(Math.PI-.3)/F,[r]=pf(t),mm=Math.max(5,Math.round(r*17));for(let i=0;i<mm;i++){const q=(i+(j%2)*.5)/mm*TAU,o=pu(t,q,0),ar=pu(Math.max(.01,t-.05),q,0),nn=new T.Vector3(Math.sin(q)*Math.sin(t),Math.cos(t)*.8,Math.cos(q)*Math.sin(t)).normalize(),up=ar.sub(o);up.addScaledVector(nn,-up.dot(nn)).normalize();nn.addScaledVector(up,.2).normalize();up.addScaledVector(nn,-up.dot(nn)).normalize();const de=new T.Vector3().crossVectors(up,nn),an=Math.max(.2,r*TAU/mm*1.12);m4.makeBasis(de,up,nn);let b=0,bd=9;se.forEach((x,k)=>{const d=x.distanceTo(w.set(o.x*1.2,o.y,o.z*1.2));if(d<bd){bd=d;b=k}});const to=R();D[b].m.add(o);D[b].k++;V.push(b);
for(let e=0;e<nv;e++){v.set(pa[e*3]*an,pa[e*3+1]*.42,pa[e*3+2]*.34);const pt=cla(.5-pa[e*3+1]*.9,0,1),ca=na[e*3+2]>.6?1:0;v.applyMatrix4(m4).add(o).addScaledVector(nn,.02);p.push(v.x,v.y,v.z);w.set(na[e*3],na[e*3+1],na[e*3+2]).applyMatrix4(m4).normalize();n.push(w.x,w.y,w.z);c.push(cla(.12+to*.42+pt*.62-(1-ca)*.35,0,1),ca*cla((pt-.74)*2.2,0,.55),to)}}}
const R2=sem(77);D.forEach(d=>{d.k&&d.m.multiplyScalar(1/d.k);d.z=[0,0,0,0].map(()=>R2()*2-1)});for(const b of V)for(let e=0;e<nv;e++){m.push(D[b].m.x,D[b].m.y,D[b].m.z);a.push(...D[b].z)}
const g=new T.BufferGeometry;for(const [k,x,z] of [['position',p,3],['normal',n,3],['color',c,3],['aM',m,3],['aR',a,4]])g.setAttribute(k,new T.Float32BufferAttribute(x,z));return HO[kk]=g};
const GL=`attribute vec3 aM;attribute vec4 aR;uniform float uN,uF,uFz;uniform vec3 uV;
vec3 giP(vec3 v,vec3 a){float s=sin(a.x),c=cos(a.x);v.yz=vec2(c*v.y-s*v.z,s*v.y+c*v.z);s=sin(a.y);c=cos(a.y);v.xz=vec2(c*v.x+s*v.z,-s*v.x+c*v.z);s=sin(a.z);c=cos(a.z);v.xy=vec2(c*v.x-s*v.y,s*v.x+c*v.y);return v;}
void paP(out vec3 an,out vec3 of,out float es){vec3 d=normalize(aM);float k=clamp((uN*1.5-(1.-(dot(d,uV)*.5+.5)))*1.6,0.,1.7);an=vec3(aR.x,0.,aR.y)*k*.24;of=d*k*.2;es=1.;
if(uF>0.){vec3 v=normalize(aM+vec3(aR.z*.2,.18,aR.w*.17+.17));of+=(v*mix(3.4,7.4,aR.x*.5+.5)+vec3(0.,1.8,0.))*uFz*uF;of.y-=5.5*uF*uF;an+=aR.yzw*9.*uF;es=clamp((1.7-uF)/.6,0.,1.);}}
`;
const cria=(E,r,fino)=>{const h=HUEVO.escamas(E,r),[ent,bor,nuc]=h.cu.children,T=E.T,u={uN:{value:0},uF:{value:0},uFz:{value:1},uV:{value:new T.Vector3(.2,.45,1).normalize()}},g=mallaUna(E,fino?1:0);
const parche=(m,k)=>{const v=m.onBeforeCompile;m.onBeforeCompile=s=>{v(s);Object.assign(s.uniforms,u);let x=GL+s.vertexShader;const mio='\nvec3 pA,pO;float pE;paP(pA,pO,pE);transformed=giP(transformed-aM,pA)*pE+aM+pO;\n';
if(k=='e'){x=x.replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nvec3 nA,nO;float nE;paP(nA,nO,nE);objectNormal=giP(objectNormal,nA);').replace('#include <begin_vertex>','#include <begin_vertex>'+mio);/* el calor sube desde abajo */s.fragmentShader=s.fragmentShader.replace('*uCa*(','*uCa*clamp((uCa*1.9-vH)*1.6,0.,1.35)*(')}else x=x.replace('#include <project_vertex>',mio+'#include <project_vertex>');s.vertexShader=x};m.customProgramCacheKey=()=>'cria-'+k};
parche(ent.material,'e');parche(bor.material,'t');ent.geometry=bor.geometry=g;ent.frustumCulled=bor.frustumCulled=false;h.hal.visible=false;/* la sombra la hace el núcleo, que es una bola */ent.castShadow=false;nuc.castShadow=true;
const mu=HUEVO.muelle(),vi=h.vive;let t0=0;
return Object.assign(h,{nuc,raja(n){mu.d=n;mu.v+=1.1},estalla(f){h.vivo=false;nuc.visible=false;u.uFz.value=f||1;t0=.0001},
esconde(){h.cu.visible=false},
vive(dt,t){vi(dt,t);u.uN.value=Math.max(0,mu.paso(dt,420,16));if(t0){t0+=dt;u.uF.value=t0;if(t0>1.75)h.cu.visible=false}const c=new T.Color(HUEVO.COR[h.r]).convertSRGBToLinear();if(mu.x>.02)nuc.material.color.lerp(c,Math.min(1,mu.x*1.5)).lerp(new T.Color(1,.5,.08),h.calor*.45)}})};
/* ---- borde de tinta sin huecos: empuja por la normal promediada ---- */
const entinta=(E,o,w)=>{const T=E.T,g=o.geometry,p=g.attributes.position,n=g.attributes.normal,M=new Map,K=[];for(let i=0;i<p.count;i++){const k=Math.round(p.getX(i)*400)+'_'+Math.round(p.getY(i)*400)+'_'+Math.round(p.getZ(i)*400);let v=M.get(k);if(!v)M.set(k,v=[0,0,0]);v[0]+=n.getX(i);v[1]+=n.getY(i);v[2]+=n.getZ(i);K.push(v)}
const q=new Float32Array(p.count*3);K.forEach((v,i)=>{const l=Math.hypot(...v)||1;q[i*3]=v[0]/l;q[i*3+1]=v[1]/l;q[i*3+2]=v[2]/l});const b=new T.BufferGeometry;b.setAttribute('position',p);b.setAttribute('normal',new T.BufferAttribute(q,3));return b};
const tin=(E,w)=>{const m=new E.T.MeshBasicMaterial({color:'#0b0a0d',side:E.T.BackSide});m.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',`vec3 transformed=position+normal*${w.toFixed(3)};`)};m.customProgramCacheKey=()=>'tin'+w;return m};
/* una rama: tubo torcido, más grueso en el medio, con nudos y la punta cortada */
const rama=(T,l,r,cu,sb,R)=>{const n=11,m=8,p=[],ix=[];for(let i=0;i<=n;i++){const k=i/n,x=(k-.5)*l,z=-cu*x*x,y=sb*Math.sin(k*3.14+R())*.5+(R()-.5)*r*.5,e=r*(.62+.5*Math.sin(k*3.14))*(1+(R()-.5)*.34),tz=-2*cu*x,q=Math.hypot(1,tz);for(let j=0;j<m;j++){const a=j/m*TAU,c=Math.cos(a)*e,s=Math.sin(a)*e*(1+.12*Math.sin(a*3+k*5));p.push(x-s*tz/q,y+c,z+s/q)}}
for(let i=0;i<n;i++)for(let j=0;j<m;j++){const a=i*m+j,b=i*m+(j+1)%m,c=a+m,d=b+m;ix.push(a,b,c,b,d,c)}const A=p.length/3;p.push(-l/2,p[1],-cu*l*l/4);const B=A+1,o=n*m*3;p.push(l/2,0,-cu*l*l/4);let y0=0,y1=0,z0=0,z1=0;for(let j=0;j<m;j++){y0+=p[j*3+1]/m;z0+=p[j*3+2]/m;y1+=p[o+j*3+1]/m;z1+=p[o+j*3+2]/m}p[A*3+1]=y0;p[A*3+2]=z0;p[B*3+1]=y1;p[B*3+2]=z1;for(let j=0;j<m;j++){ix.push(A,(j+1)%m,j,B,n*m+j,n*m+(j+1)%m)}
const g=new T.BufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();return g};
/* una piedra: bola abollada, con caras planas */
const piedra=(T,R)=>{const g=new T.IcosahedronGeometry(1,1),p=g.attributes.position,M={};for(let i=0;i<p.count;i++){const k=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>v.toFixed(2))+'',f=M[k]=M[k]||.8+R()*.36;p.setXYZ(i,p.getX(i)*f,p.getY(i)*f*.8,p.getZ(i)*f)}g.computeVertexNormals();return g};
/* ---- el nido: ramas, piedras y monedas en dos mallas con su tinta ---- */
const armaNido=(E,Rn)=>{const k='n'+Rn;if(HO[k])return HO[k];const {T,Z}=E,{G,Mole}=Z,R=sem(Math.round(Rn*100)+5),b=new Mole,a=new Mole;
const CO=['#7a4a30','#935c39','#5f3626','#a86d43','#6d4030'],Ra=Array.from({length:9},(_,i)=>rama(T,Rn*(1.05+R()*.5),.13+R()*.055,.2/Rn+R()*.12/Rn,.12+R()*.16,R)),Pi=Array.from({length:5},()=>piedra(T,R));
const ca=Math.round(Rn*9);for(let j=0;j<4;j++)for(let i=0;i<ca;i++){const q=(i+j*.5+R()*.6)/ca*TAU,fr=Math.cos(q)>.2?1:0,al=[.12,.33,.55,.78][j];if(j==3&&(fr||i%2))continue;const rr=Rn+.02+j*.07+(R()-.5)*.2;b.pon(Ra[(i*3+j)%9],Math.sin(q)*rr,(fr?al*.72:al*(1+.25*-Math.cos(q)))+R()*.06,Math.cos(q)*rr,{ry:q+(R()-.5)*(j>1?.75:.4),rz:(R()-.5)*(j>1?.55:.3),c:CO[Math.floor(R()*5)]})}
/* palos que se escapan hacia afuera */
for(let i=0;i<11;i++){const q=i/11*TAU+.25+R()*.3;if(Math.cos(q)>.86)continue;const rr=Rn+.3;b.pon(Ra[i%9],Math.sin(q)*rr,.62+R()*.25,Math.cos(q)*rr,{ry:q+Math.PI/2+(R()-.5)*.7,rz:.42+R()*.3,sx:.62,sy:.62,sz:.62,c:CO[(i+3)%5]})}
/* piedras alrededor */
const np=Math.round(Rn*7);for(let i=0;i<np;i++){const q=(i+R()*.4)/np*TAU,s=.26+R()*.2,rr=Rn+.5+R()*.14;b.pon(Pi[i%5],Math.sin(q)*rr,s*.45,Math.cos(q)*rr,{s,sx:s*1.15,ry:R()*6,rz:R()*.5,c:['#6b6590','#575176','#7f79a6'][i%3]})}
/* unas monedas caídas */
for(let i=0;i<9;i++){const q=(i<5?-.95+i*.4:Math.PI*.62+i*.5)+R()*.2,rr=Rn+.86+R()*.4;a.pon(G.cil,Math.sin(q)*rr,.05+(i%3?0:.07),Math.cos(q)*rr,{sx:.2,sy:.045,sz:.2,rx:(R()-.5)*.3,rz:(R()-.5)*.3,c:'#e2a72c'});a.pon(G.fino,Math.sin(q)*rr,.1+(i%3?0:.07),Math.cos(q)*rr,{sx:.14,sy:.14,sz:.4,rx:Math.PI/2,c:'#ffe08a'})}
const gb=b.geo(),ga=a.geo();return HO[k]={gb,ga,tb:entinta(E,{geometry:gb}),ta:entinta(E,{geometry:ga})}};
/* ---- las brasas ---- */
const brasas=(E,Rn)=>{const {T,Z}=E,R=sem(31),N=Math.round(26+Rn*16),N2=N+Math.round(Rn*9),g0=HO.br=HO.br||(()=>{const g=piedra(T,sem(8)),p=g.attributes.position,n=g.attributes.normal,c=[];for(let i=0;i<p.count;i++){const k=.5+.5*cla(n.getY(i)*.8+n.getZ(i)*.4+.3,0,1);c.push(k,k,k)}g.setAttribute('color',new T.Float32BufferAttribute(c,3));return {g,t:entinta(E,{geometry:g})}})();
const m=new T.InstancedMesh(g0.g,new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),N2),b=new T.InstancedMesh(g0.t,tin(E,.11),N2),M=new T.Matrix4,q=new T.Quaternion,e=new T.Euler,az1=[];for(let i=0;i<N2;i++){const fu=i>=N,A=fu?(i-N+R()*.5)/(N2-N)*TAU:i*2.39996,rr=fu?Rn+.3+R()*.16:Math.sqrt((i+.5)/N)*Rn*.98,s=.17+R()*.13;/* unas pocas se escaparon entre las piedras */M.compose(new T.Vector3(Math.sin(A)*rr,fu?.12+R()*.12:.2+R()*.12+.1*(1-rr/Rn),Math.cos(A)*rr),q.setFromEuler(e.set(R()*6,R()*6,R()*6)),new T.Vector3(s,s,s));m.setMatrixAt(i,M);b.setMatrixAt(i,M);m.setColorAt(i,new T.Color(0,0,0));az1.push([R(),R()*6])}
const fr=Z.lin('#2a2233'),ro=Z.lin('#ff4a12'),am=Z.lin('#ffd23a'),c=new T.Color,g=new T.Group;g.add(b,m);m.frustumCulled=b.frustumCulled=false;m.instanceColor.setUsage(T.DynamicDrawUsage);return {g,tinte(x,y,k){ro.lerp(x,k);am.lerp(y,k)},vive(ca,t){for(let i=0;i<N2;i++){const [a,f]=az1[i],k=cla(ca*1.7-a*.75+(quieto?0:Math.sin(t*(2+a*3)+f)*.12*Math.min(1,ca*3)),0,1.25);c.copy(fr).lerp(ro,Math.min(1,k*1.7));if(k>.55)c.lerp(am,Math.min(1,(k-.55)*1.7));m.setColorAt(i,c)}m.instanceColor.needsUpdate=true}}};
/* ---- lenguas de fuego: planas, con tinta, entre los huevos y las ramas ---- */
const lenguas=(E,L)=>{const {T}=E;const fo=(e,af)=>{const s=new T.Shape,p=(x,y)=>[x*e,(y-.12)*e+.12];s.moveTo(...p(0,-.12));s.bezierCurveTo(...p(-.42,-.12),...p(-.56,.2),...p(-.4,.46));s.bezierCurveTo(...p(-.3,.64),...p(-.02,.74),...p(-.1,1.12));s.bezierCurveTo(...p(.2,.98),...p(.26,.74),...p(.2,.58));s.bezierCurveTo(...p(.3,.62),...p(.36,.72),...p(.36,.82));s.bezierCurveTo(...p(.56,.52),...p(.6,-.12),...p(0,-.12));if(!af)return new T.ShapeGeometry(s,7);/* la tinta: el mismo contorno, empujado parejo hacia afuera */const P=s.getPoints(7);if(P[0].distanceTo(P[P.length-1])<.001)P.pop();const N=P.length,cw=T.ShapeUtils.isClockWise(P)?1:-1;return new T.ShapeGeometry(new T.Shape(P.map((q,i)=>{const a=P[(i+N-1)%N],b=P[(i+1)%N],u=q.clone().sub(a).normalize(),v=b.clone().sub(q).normalize(),n=new T.Vector2(-(u.y+v.y),u.x+v.x).normalize().multiplyScalar(cw*af*Math.min(2.4,1/Math.max(.35,Math.sqrt((1+u.dot(v))/2))));return q.clone().add(n)})))};
const G=HO.le=HO.le||[1,1,.66,.36].map((e,i)=>{const g=fo(e,i?0:.075);g.translate(0,0,i*.012);return g}),u={uT:{value:0},uVi:{value:0}},C=['#0b0a0d','#ff7a1a','#ffd84d','#ffffff'].map(c=>E.Z.basi(c,{side:T.DoubleSide})),N=L.length,I=G.map((g,i)=>{const m=C[i];m.onBeforeCompile=s=>{Object.assign(s.uniforms,u);s.vertexShader='uniform float uT,uVi;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfloat fa=instanceMatrix[3].x*4.+instanceMatrix[3].z*7.,yy=max(0.,position.y);transformed.x+=(sin(uT*9.+fa+yy*3.4)*.15+uVi*.75)*yy*yy;transformed.y+=sin(uT*12.+fa)*.05*yy;')};m.customProgramCacheKey=()=>'lengua';const o=new T.InstancedMesh(g,m,N);o.frustumCulled=false;return o});
const M=new T.Matrix4,q=new T.Quaternion,ps=new T.Vector3,es=new T.Vector3,g=new T.Group;I.forEach(o=>g.add(o));I[0].instanceMatrix.setUsage(T.DynamicDrawUsage);for(let i=1;i<4;i++)I[i].instanceMatrix=I[0].instanceMatrix;
return {g,C,vive(ca,t,vi){const w=quieto?1:t;u.uT.value=w;u.uVi.value=vi||0;g.visible=ca>.06;L.forEach(([x,y,z,s,f],i)=>{const k=cla(ca*1.5-f*.35,0,1.25),a=s*k*(1+(quieto?0:.16*Math.sin(w*7+f*20)+.1*Math.sin(w*13+f*31)));ps.set(x,y,z);es.set(Math.max(.001,s*(.35+.65*k)*(k>0?1:0)*.95),Math.max(.001,a),1);M.compose(ps,q,es);I[0].setMatrixAt(i,M)});I[0].instanceMatrix.needsUpdate=true}}};
/* ---- dibujo en 2D ---- */
/* una cinta de aire o de fuego: gruesa en el medio, fina en las puntas */
const cinta=(x,P,a,b,w,col)=>{const n=16,I=[],D=[],pt=k=>{const m=1-k;return [0,1].map(i=>m*m*m*P[0][i]+3*m*m*k*P[1][i]+3*m*k*k*P[2][i]+k*k*k*P[3][i])};a=cla(a,0,1);b=cla(b,0,1);if(b-a<.02)return;for(let i=0;i<=n;i++){const k=a+(b-a)*i/n,p=pt(k),q=pt(Math.min(1,k+.01)),l=Math.hypot(q[0]-p[0],q[1]-p[1])||1,e=w*Math.sin(Math.pow(i/n,.75)*3.1416);I.push([p[0]-(q[1]-p[1])/l*e,p[1]+(q[0]-p[0])/l*e]);D.unshift([p[0]+(q[1]-p[1])/l*e,p[1]-(q[0]-p[0])/l*e])}x.beginPath();[...I,...D].forEach((p,i)=>i?x.lineTo(...p):x.moveTo(...p));x.closePath();x.lineJoin='round';x.strokeStyle=INK;x.lineWidth=Math.max(3,w*.7);x.stroke();x.fillStyle=col;x.fill()};
/* chispas que suben */
const chispas=E=>{const L=[];return {L,sale(n,x,y,an,c,f){if(quieto)return;for(let i=0;i<n&&L.length<110;i++)L.push({x:x+az(-an,an),y:y+az(-.02,.02)*E.u,v:az(.5,1.15)*(f||1),s:az(.004,.011)*E.u,t:0,z:az(.7,1.7),f:Math.random()*6,c:uno(c)})},pinta(x,dt,t,vi){for(let i=L.length-1;i>=0;i--){const p=L[i];p.t+=dt;if(p.t>p.z){L.splice(i,1);continue}p.y-=p.v*E.u*.55*dt;p.x+=(Math.sin(t*3+p.f)*.09+(vi||0)*1.4)*E.u*dt;const s=p.s*(1-Math.pow(p.t/p.z,3));x.fillStyle=INK;x.beginPath();x.arc(p.x,p.y,s*1.65,0,TAU);x.fill();x.fillStyle=p.c;x.beginPath();x.arc(p.x,p.y,s,0,TAU);x.fill()}}}};
/* la pieza que sale de cada huevo: una carta de espaldas que gira */
const lo=new Image;lo.src='/ul-blanco.png';
const reverso=(x,X,Y,s,gi,r,in_)=>{const z=RZ[r],w=s*.72,c=Math.cos(gi),e=Math.max(.06,Math.abs(c));x.save();x.translate(X,Y);x.rotate(in_||0);x.scale(e,1);x.lineJoin='round';x.fillStyle=INK;x.fillRect(-w-s*.12,-s-s*.12,w*2+s*.24,s*2+s*.24);x.fillStyle=z.c;x.fillRect(-w,-s,w*2,s*2);/* por los dos lados el mismo dibujo: el lado en blanco parecía una carta sin cargar */{x.save();x.beginPath();x.rect(-w,-s,w*2,s*2);x.clip();x.fillStyle=z.os;for(let i=0;i<6;i++)for(let j=0;j<4;j++){const a=(j+(i%2)*.5-1.7)*w*.62,b=(i-2.4)*s*.4;x.beginPath();x.moveTo(a,b-s*.2);x.quadraticCurveTo(a+w*.3,b-s*.12,a+w*.24,b+s*.05);x.quadraticCurveTo(a+w*.16,b+s*.18,a,b+s*.24);x.quadraticCurveTo(a-w*.16,b+s*.18,a-w*.24,b+s*.05);x.quadraticCurveTo(a-w*.3,b-s*.12,a,b-s*.2);x.globalAlpha=.5;x.fill()}x.globalAlpha=1;x.restore();x.fillStyle=INK;x.fillRect(-w*.7,-s*.38,w*1.4,s*.76);if(lo.complete&&lo.naturalWidth){const q=Math.min(w*1.15/lo.naturalWidth,s*.6/lo.naturalHeight);x.drawImage(lo,-lo.naturalWidth*q/2,-lo.naturalHeight*q/2,lo.naturalWidth*q,lo.naturalHeight*q)}}x.restore()};
/* estallido de historieta */
const pum=(x,X,Y,R0,k,c,cl,g)=>{const n=11,f=(e,col)=>{x.beginPath();for(let i=0;i<n*2;i++){const a=i/n*Math.PI+g,r=R0*e*(i%2?.56:1+.22*Math.sin(i*2.7+g*5));x.lineTo(X+Math.cos(a)*r,Y+Math.sin(a)*r)}x.closePath();x.fillStyle=col;x.fill()};x.globalAlpha=k>.65?1-(k-.65)/.35:1;const e=.35+.65*sal(Math.min(1,k*2.4));f(e*1.12,INK);f(e,c);f(e*.66,cl);x.globalAlpha=1};

/* dónde va cada huevo: [x, altura, z, tamaño, ladeo] */
const PUESTO={1:[[0,.1,.1,1.16,.03]],2:[[-.9,.12,.12,1,.13],[.92,.1,-.02,.94,-.15]],4:[[-1.28,.1,.3,.8,.16],[0,.1,.75,.82,-.05],[1.28,.1,.3,.8,-.17],[.05,.86,-.6,.86,.07]],8:[[-1.24,.06,.72,.62,.14],[0,.04,1,.64,-.06],[1.24,.06,.72,.62,-.15],[-.64,.56,-.02,.63,.06],[.64,.58,-.02,.64,-.09],[-1.36,1.02,-.85,.64,.17],[0,1.16,-.9,.68,-.03],[1.36,1.02,-.85,.63,-.16]]};
const RN={1:1.5,2:2.05,4:2.25,8:2.42};
/* ---------------- lo que comparten los tres guiones ---------------- */
const nidada=(E,o,c)=>{const {T,Z}=E,n=PUESTO[o.n]?o.n:o.n>4?8:o.n>2?4:o.n||1,r=o.r,Rn=RN[n],N=new T.Group;E.s.add(N);N.position.set(c.x||0,c.y||0,0);
const A=armaNido(E,Rn),mat=new T.MeshStandardMaterial({vertexColors:true,metalness:.04,roughness:.72,envMap:Z.amb,envMapIntensity:.45}),mo=new T.MeshStandardMaterial({vertexColors:true,metalness:1,roughness:.36,envMap:Z.amb});
const ra=new T.Mesh(A.gb,mat),mn=new T.Mesh(A.ga,mo);[ra,mn].forEach(m=>{m.castShadow=m.receiveShadow=true;N.add(m)});N.add(new T.Mesh(A.tb,tin(E,.036)),new T.Mesh(A.ta,tin(E,.03)));
const br=brasas(E,Rn);N.add(br.g);
const LL=[],R=sem(19);for(let i=0;i<9;i++){const q=(i/8-.5)*2.5;LL.push([Math.sin(q)*Rn*.86,.2,Math.cos(q)*Rn*.86,.34+R()*.2,R()])}const nb=n>2?9:7;for(let i=0;i<nb;i++){const q=Math.PI+(i/(nb-1)-.5)*2.7;LL.push([Math.sin(q)*Rn*.8,.25,Math.cos(q)*Rn*.8,(n==8?2.5:n==4?2.3:1.9)*(.72+.4*Math.cos(q-Math.PI))*(.85+R()*.3),R()*.8])}
const le=lenguas(E,LL);N.add(le.g);HUEVO.piso(E,(c.y||0)-.02,.5);
/* los huevos */
const H=PUESTO[n].slice(0,n).map(([x,y,z,s,g],i)=>{const h=E.mas(cria(E,0,n<3));h.tam=s*(c.tam||1);h.g.position.set(x,y+1.1*s,z);h.g.rotation.set(-.04,(i*1.7)%6,0);h.q=g;h.i=i;h.s=s;h.x0=x;h.y0=y+1.1*s;h.z0=z;h.pr=az(.5,1.3);h.k=HUEVO.muelle();h.te=0;N.add(h.g);return h});
const P0=E.L.p;P0.position.set(c.x||0,(c.y||0)+.7,1.9);P0.color.set('#ff8a3a');P0.distance=9;
const S={n,r,N,H,le,br,Rn,p:0,ca:.14,cm:.14,vi:0,cv:0,ap:false,quietos:false,rar:0,cartas:[],pums:[],toc:[],ch:chispas(E),
/* dónde cae en la pantalla */
en(h,dy){const v=new T.Vector3(0,dy||0,0);v.add(h.g.position).add(N.position);return E.px(v)},centro(){return E.px(new T.Vector3(N.position.x,N.position.y+(n==8?1.5:1.2),0))},
colores(){const z=RZ[S.rar];return S.rar?[z.c,z.cl,'#ffd84d']:['#ff7a1a','#ffd84d','#fff2b8']}};
let uS=0;
S.golpe=(h,f)=>{h.late(.25+f*.5);h.k.v+=(Math.random()<.5?-1:1)*(1.2+f*2.2);S.toc.push({h,t:0,a:az(-.9,.9),f});const a=performance.now();if(a-uS>65){uS=a;SO.toca('golpecito',{vol:.3+f*.55,tono:(h.i*3)%7+f*3,pan:cla(h.x0/2.4,-.7,.7)})}};
S.cuadro=(dt,t)=>{S.ca+=(S.cm-S.ca)*(1-Math.exp(-dt*(S.cm>S.ca?5:2.4)));S.vi+=(S.cv-S.vi)*(1-Math.exp(-dt*9));const ca=S.ca,fl=quieto?0:Math.sin(t*11)*.06+Math.sin(t*17+1)*.05;br.vive(ca,t);le.vive(ca,t,S.vi);P0.intensity=(ca*3.4)*(1+fl);
for(const h of H){if(!h.vivo)continue;h.pr-=dt;const p=S.p;if(!S.quietos&&!quieto&&h.pr<=0){h.pr=mez(1.25,.2,p)*az(.65,1.35)*(n==8?1.7:n==4?1.25:1);S.golpe(h,p)}
const k=h.k.paso(dt,260,9),tr=S.quietos||quieto?0:Math.pow(p,2.2)*.05;h.g.rotation.z=h.q+k*.09+az(-tr,tr)-S.vi*.1;h.g.position.set(h.x0+az(-tr,tr)*.5+S.vi*.05,h.y0+Math.abs(k)*.05,h.z0);/* en el silencio se ve el color limpio, sin naranja encima */h.calor=S.quietos?h.calor*Math.exp(-dt*7):quieto?ca*.3:cla(ca*.62*(c.cal||1),0,.75)}};
S.pinta=(x,dt,t)=>{const u=E.u;for(let i=S.toc.length-1;i>=0;i--){const q=S.toc[i];q.t+=dt;const k=q.t/.26;if(k>=1||!q.h.vivo){S.toc.splice(i,1);continue}const [X,Y]=S.en(q.h,.35*q.h.s),re=E.pc?.175:.2,R1=u*re*q.h.s*(1+k*.45)*(n==1?1.35:1),l=u*(.03+.03*q.f)*(1-k);for(const s of [-.34,0,.34]){const A=-Math.PI/2+q.a+s,c1=Math.cos(A),s1=Math.sin(A)*1.2;x.beginPath();x.moveTo(X+c1*R1,Y+s1*R1);x.lineTo(X+c1*(R1+l),Y+s1*(R1+l));x.lineCap='round';x.strokeStyle=INK;x.lineWidth=u*.018;x.stroke();x.strokeStyle='#fff';x.lineWidth=u*.008;x.stroke()}}
for(let i=S.pums.length-1;i>=0;i--){const q=S.pums[i];q.t+=dt;const k=q.t/.34;if(k>=1){S.pums.splice(i,1);continue}pum(x,q.x,q.y,q.R,k,RZ[q.r].c,q.r==5?'#fff':RZ[q.r].cl,q.g)}
for(const q of S.cartas){q.t+=dt;const k=Math.min(1,q.t/.62),e=sal(k),X=mez(q.x,q.X,e),Y=mez(q.y,q.Y,e)-Math.sin(k*3.14)*u*.16+(quieto?0:Math.sin(t*3+q.f)*u*.008);reverso(x,X,Y,q.s*(.35+.65*reb(k)),(1-e)*13+(k>=1&&!quieto?Math.sin(t*2.2+q.f)*.35:0),q.r,(1-e)*.7)}};
/* sube el color de todos, en ola */
S.sube=(k,ms)=>{if(k<=S.rar)return;S.rar=k;E.subio(k);const z=RZ[k];br.tinte(Z.lin(z.c),Z.lin(z.c).lerp(Z.lin(z.cl),.4),.9);le.C[1].color.copy(Z.lin(z.c));le.C[2].color.copy(Z.lin(z.cl));P0.color.copy(Z.lin('#ff8a3a')).lerp(Z.lin(z.c),.6);H.forEach((h,i)=>h.vivo&&E.va(quieto?1:i*45).then(()=>h.vivo&&h.tinte(k,ms||460)));E.sac=Math.max(E.sac,.45);E.vibra(35);const [X,Y]=S.centro();E.PA.tira(14+n*2,X,Y,1,[z.c,z.cl,'#fff'],{z:.8})};
/* el rato de apretar: de aquí sale la tensión */
S.calienta=async(ti,ex,bo,seg,cada)=>{const V=VA[r];let et=-1;const TX=[[ti,ex],['Se mueven',n>1?'Quieren salir. No lo sueltes':'Quiere salir. No lo sueltes'],['Ya casi','Un poco más']];if(n==1)TX[1][0]='Se mueve';let ul='';const dice=(a,b)=>{if(a!=ul){ul=a;E.dice(a,b,bo)}};ul=ti;let en=0,vio=false;
await E.manten(ti,ex,bo,quieto?1.4:seg,(p,ap,dt)=>{S.p=p;S.ap=ap;S.cm=.14+p*.62+(ap?.22:0);if(ap){vio=true;en=0}else en+=dt;const e=p>.72?2:p>.34?1:0;if(e>et){et=e;if(e)S.sube(V[e-1])}
if(vio&&!ap&&en>.35&&p<.95)dice('Se enfría','Vuelve a apretar');else dice(...TX[et]);
H.forEach((h,i)=>{const q=cla((p-.3-.05*((i*3)%n)/n)/.7,0,1)*.52,b=Math.floor(q*7);if(q>0&&b!==h.te&&b>(h.te||0)){h.te=b;h.raja(b/7);SO.toca('cascara',{vol:.35+p*.3,pan:cla(h.x0/2.4,-.7,.7)})}});if(!quieto&&ap)E.sac=Math.max(E.sac,p*p*.32);E.papel=.5+p*.4;cada&&cada(p,ap,dt)},.24);S.p=1};
/* silencio, y nacen uno tras otro con ritmo */
S.nacen=async(ps,al)=>{S.quietos=true;S.ap=false;S.cm=.07;S.cv=0;E.fondo('#0a0710','#050409');E.papel=.12;E.sac=0;S.calla&&S.calla();await E.espera(r>2?560:420);const u=E.u,W=E.W;
/* el primero avisa: toc, toc */
const or=n==1?[0]:n==2?[0,1]:n==4?[0,2,1,3]:[0,2,4,3,1,5,7,6];S.golpe(H[or[n-1]],1);E.sac=.12;await E.espera(230);S.golpe(H[or[n-1]],1);E.sac=.18;await E.espera(r>2?430:300);
S.cm=1.05;const cal=n==8?[250,220,190,165,145,130,120]:n==4?[330,290,250]:[430],ce=S.centro();al&&al();
const lado=E.pc?Math.min(W*.8,n*u*.2):W*.86,fi=n==8&&!E.pc?2:1,co=n/fi,sz=u*(E.pc?(n==8?.066:.085):(n==8?.085:n==4?.09:.12));
for(let i=0;i<n;i++){const h=H[or[i]],ul=i==n-1;if(n>1&&i==0&&S.rar<r)S.sube(r,240);if(ul&&n>1){S.golpe(h,1);h.luz=.7;await E.espera(n==8?470:380)}if(ul&&n==1){h.luz=1;h.raja(1);await E.espera(160)}
const [X,Y]=S.en(h,0);if(h.r!=r)h.tinte(r,0);h.luz=h.calor=0;h.estalla(n==1?1:.62/Math.sqrt(h.s));S.pums.push({x:X,y:Y,R:u*(n==1?.5:.36)*(ul?1.35:1)*(.6+h.s*.5),t:0,r,g:Math.random()*6});
if(n>1){const f=Math.floor(i/co),j=i%co;S.cartas.push({x:X,y:Y,X:W/2+(co>1?(j/(co-1)-.5)*lado*(1-1/co*.4):0),Y:E.H*(E.pc?.2:.17)+f*sz*2.5-Math.sin((co>1?j/(co-1):.5)*3.14)*u*(fi>1?0:.05),s:sz,t:0,r,f:i})}
if(ul){E.estalla(r,ce);S.ch.sale(30,ce[0],ce[1],u*.5,S.colores(),1.5);break}
SO.toca('revienta',{vol:.75,tono:i*(n==8?1.5:2.5),pan:cla(h.x0/2.4,-.7,.7)});E.sac=.34+i*.05;E.gol=.7;E.vibra(28);E.flash(RZ[r].c,.22,200);E.PA.tira(n==8?9:14,X,Y,1,[RZ[r].c,RZ[r].cl,'#fff'],{z:.8});H.forEach(q=>q.vivo&&q!=h&&(q.k.v+=az(-3,3),q.late(.4)));await E.espera(cal[i])}
await E.espera(quieto?80:n==1?460:760);S.cartas.length=0;S.cm=.6;await E.premio(ps)};
return S};
/* la cámara: más lejos cuantos más huevos */
const camara=(E,n,y,al,le)=>{const C=E.C,d=(le||1)*(E.pc?{1:8.8,2:8.9,4:9.4,8:9.9}:{1:10.6,2:12,4:13,8:13.6})[n]||9.4;C.position.set(0,al*d,d*Math.sqrt(1-al*al*.6));E.mira.set(0,y+(E.pc?0:.85),0);return d};

/* 1 · LAS BRASAS: una cueva a oscuras. Aprietas y el aire aviva el carbón; el calor sube por los huevos desde abajo */
ESC.nido.brasas=(E,o)=>{const S=nidada(E,o,{}),{n}=S;const Rr=sem(12),az2=(a,b)=>a+Rr()*(b-a),capa=(f,q,pu)=>{let a=0;const L=[];while(a<TAU-.05){const up=Math.max(0,-Math.sin(a)),w=up>.05?az2(.13,.27):az2(.3,.5);L.push([a,f*(1+(Rr()-.5)*q),a+w*az2(.35,.65),f*(1+(Rr()-.5)*q)-pu*Math.pow(up,.7)*az2(.25,1.3),up>.05]);a+=w}return L},CA=[capa(.62,.05,.14),capa(.8,.06,.2),capa(1,.07,.26)],AI=[];
let b1=null,b2=null,aire=0,cx=0,cd=null;const pc=E.pc,dr=DRAGON.nuevo(E,{x:pc?E.W/2-E.u*.83:E.W*.2,y:pc?E.H*.36:E.H*.22,g:pc?.32:.5,cierra:1,osc:.3,R:E.u*(pc?.105:.115)});/* la cola no cambia: se dibuja una vez y sólo respira */let cola=null;const pintaCola=(x,t)=>{const W=E.W,H=E.H,u=E.u,R=dr.R*1.15,k=W+'_'+H+'_'+E._da;if(!cola||cola.k!=k){const an=Math.ceil(pc?u*.62:u*.42),c=document.createElement('canvas');c.width=an*E._da;c.height=(H+80)*E._da;const y=c.getContext('2d');y.scale(E._da,E._da);y.translate(an-W-10,40);DRAGON.cuerpo(y,pc?[[W+u*.3,H*.5,R],[W-u*.02,H*.24,R],[W-u*.26,H*.3,R*1.02],[W-u*.3,H*.62,R*1.05],[W-u*.12,H*1.15,R*1.05]]:[[W+u*.4,H*.2,R],[W-u*.02,H*.24,R],[W-u*.06,H*.42,R],[W+u*.1,H*.62,R],[W+u*.3,H*.8,R]],1,0,.42);cola={k,c,an}}x.drawImage(cola.c,W+10-cola.an,(quieto?0:Math.sin(t*1.1)*u*.012)-40,cola.an,H+80)};E.L.h.intensity=.4;E.L.d.intensity=.85;E.L.r.intensity=.9;E.L.r.position.set(-4,3,-6);
const y0=n==1?1.12:n==2?1.05:n==4?1.28:1.42,d=camara(E,n,y0,.35),P1=E.C.position.clone();
return {atras(x,dt,t){const W=E.W,H=E.H,D=Math.hypot(W,H)*.5,X=W/2,Y=H*.44,z=RZ[S.rar],k=cla(S.ca,0,1.1),sx=E.pc?1:.62,sy=E.pc?.66:1;
/* la pared del fondo se enciende con el calor */
const tono=S.quietos&&S.cm<.2?0:k,ca=S.rar?hx(z.c):[255,122,26],pa=[mc([26,17,48],ca,tono*.62),mc([20,13,38],ca,tono*.3),mc([13,9,24],ca,tono*.1)];x.fillStyle=rgb(pa[0]);x.fillRect(-20,-20,W+40,H+40);
/* resplandor: anillos planos, recortados, que laten */
for(let i=3;i>0;i--){x.fillStyle=rgb(mc(pa[0],S.rar?hx(z.cl):[255,216,77],tono*(.5-i*.13)));x.beginPath();for(let j=0;j<=40;j++){const a=j/40*TAU,rr=D*(.17+i*.105)*(.45+tono*.72)*(1+Math.sin(a*9+i*2+(quieto?0:t*1.4*(i%2?1:-1)))*.045);x.lineTo(X+Math.cos(a)*rr*(E.pc?1.15:.85),Y+Math.sin(a)*rr)}x.fill()}
CA.forEach((L,i)=>{x.beginPath();x.rect(-30,-30,W+60,H+60);/* estalactitas: la roca cuelga en curva y termina en punta */const pt=(a,q)=>{const m=D*q*(1+cx*.05*(i+1));return [X+Math.cos(a)*m*sx*1.12,Y+(Math.sin(a)>0?Math.min(Math.sin(a)*m*sy*1.18,D*sy*(.5+i*.16)+Math.cos(a*5)*D*.012):Math.sin(a)*m*sy*1.18)]};L.forEach(([a,q,a2,q2,pu],j)=>{const s=L[(j+1)%L.length],A=pt(a,q),B=pt(a2,q2),C=pt(s[0],s[1]),m=(q+q2)/2;if(!j)x.moveTo(...A);if(!pu){x.lineTo(...pt(a2,q2*.985));x.lineTo(...C);return}x.quadraticCurveTo(...pt(a2-(a2-a)*.12,q*.98),...B);x.quadraticCurveTo(...pt(a2+((s[0]<a?s[0]+TAU:s[0])-a2)*.12,s[1]*.98),...C)});x.closePath();x.fillStyle=rgb(i<2?pa[i+1]:[9,6,16]);x.fill('evenodd');x.strokeStyle=INK;x.lineWidth=E.u*.012;x.stroke();if(i==1){/* la madre: enroscada alrededor del nido, dormida hasta que se mueven */pintaCola(x,t);dr.pinta(x,dt,t)}});S.ch.pinta(x,dt,t)},
frente(x,dt,t){const W=E.W,H=E.H,u=E.u,[X,Y]=E.px(new E.T.Vector3(0,.35,1));/* el soplo entra por los dos lados, por debajo */
if(S.ap&&!quieto){aire-=dt;if(aire<=0){aire=az(.09,.17);const s=Math.random()<.5?-1:1,h0=az(-.02,.16);AI.push({t:0,s,P:[[X+s*u*(E.pc?1.05:.66),Y+u*(h0+.12)],[X+s*u*(E.pc?.8:.5),Y+u*(h0-.12)],[X+s*u*.62,Y+u*(h0+.14)],[X+s*u*az(.12,.34),Y+u*az(-.04,.04)]],w:u*az(.006,.013)})}}
for(let i=AI.length-1;i>=0;i--){const a=AI[i];a.t+=dt*2.1;if(a.t>1.5){AI.splice(i,1);continue}cinta(x,a.P,a.t-.5,a.t,a.w,'#f6f0ff')}S.pinta(x,dt,t)},
cuadro(dt,t){S.cuadro(dt,t);const C=E.C;dr.cierra+=((S.p>.34||S.quietos?0:1)-dr.cierra)*(1-Math.exp(-dt*7));dr.boca+=((S.quietos&&S.cm>.5?.55:0)-dr.boca)*(1-Math.exp(-dt*8));/* al apretar, la cámara se mete un poco */cx+=((S.p*.8+(S.ap?.2:0))-cx)*(1-Math.exp(-dt*3));if(!cd)C.position.set(Math.sin(quieto?0:t*.4)*.12,P1.y-cx*.35,P1.z-cx*d*.09);const [X,Y]=E.px(new E.T.Vector3(0,.6,0));if(Math.random()<dt*(6+S.ca*46))S.ch.sale(1+(S.ap?1:0),X,Y,E.u*(.2+S.Rn*.13),S.colores(),.6+S.ca)},
async corre(){b1=E.bucle('brasas');b2=E.bucle('fuego');b1.vol(.5,.3);b2.vol(0,0);S.calla=()=>{b1.vol(.08,.12);b2.vol(0,.12)};cd=1;const a=P1.clone().add(new E.T.Vector3(0,-.9,2.6));SO.toca('gota');await E.va(quieto?1:950,k=>E.C.position.lerpVectors(a,P1,k),sal);cd=null;
await S.calienta(n==1?'Un huevo':n+' huevos',n==1?'Mantén apretado para darle calor':'Mantén apretado para darles calor','Avivar las brasas',4.3,(p,ap)=>{b1.tension(p);b2.vol((ap?.35:.08)+p*.45,.2);b2.tension(p)});
await S.nacen(o.ps,()=>{b2.vol(.8,.1)});b2.vol(.25,1);b1.vol(.3,1)}}};
/* ---- paisaje a tinta para los dos guiones al aire libre ---- */
const nube=(x,X,Y,s,col,cl)=>{const B=[[-1.05,.02,.34],[-.62,-.2,.44],[-.1,-.34,.56],[.46,-.18,.46],[.95,.02,.32]],f=(m,dy)=>{x.beginPath();for(const [a,b,r] of B){x.moveTo(X+a*s+r*s+m,Y+b*s+dy);x.arc(X+a*s,Y+b*s+dy,r*s+m,0,TAU)}x.rect(X-1.05*s-m,Y-m+dy,2*s+m*2,.34*s+m*2);x.fill()};x.fillStyle=INK;f(E_l(s),0);x.fillStyle=col;f(0,0);x.save();x.beginPath();for(const [a,b,r] of B){x.moveTo(X+a*s+r*s,Y+b*s);x.arc(X+a*s,Y+b*s,r*s,0,TAU)}x.clip();x.fillStyle=cl;f(-s*.05,-s*.2);x.restore()},E_l=s=>Math.max(2.5,s*.045);
const cerros=(x,W,H,y,al,n,sd,col,luz,u)=>{const R=sem(sd),P=[[-20,H+20],[-20,y]];for(let i=0;i<=n;i++){P.push([W*(i-.5)/n+R()*W/n*.4,y-al*(.45+R()*.55)]);P.push([W*i/n+R()*W/n*.4,y-al*R()*.3])}P.push([W+20,y],[W+20,H+20]);x.beginPath();P.forEach((p,i)=>i?x.lineTo(...p):x.moveTo(...p));x.closePath();x.fillStyle=col;x.fill();x.strokeStyle=INK;x.lineWidth=u*.01;x.lineJoin='round';x.stroke();/* la cara que mira a la luz */x.beginPath();for(let i=2;i<P.length-3;i+=2){const a=P[i],b=P[i+1],k=.5;x.moveTo(...a);x.lineTo(mez(a[0],b[0],.62),mez(a[1],b[1],.62));x.lineTo(a[0]+u*.012,mez(a[1],b[1],.42));x.lineTo(a[0]-u*.008,mez(a[1],b[1],.8));x.closePath()}x.fillStyle=luz;x.fill()};
/* la punta de roca donde está el nido: `X,Y` es el centro de abajo del nido en la pantalla */
const risco=(x,X,Y,an,H,u,col,luz,sd)=>{const R=sem(sd),A=[],n=7;for(let i=0;i<=n;i++){const k=i/n;A.push([X-an*(1+k*.55)-R()*u*.07,Y+k*(H-Y+40)+(i?R()*u*.05:0)])}const B=[];for(let i=0;i<=n;i++){const k=i/n;B.push([X+an*(1+k*.55)+R()*u*.07,Y+k*(H-Y+40)+(i?R()*u*.05:0)])}const P=[...A.reverse(),[X-an*.55,Y-u*.035],[X+an*.1,Y-u*.05],[X+an*.6,Y-u*.03],...B];x.beginPath();P.forEach((p,i)=>i?x.lineTo(...p):x.moveTo(...p));x.closePath();x.fillStyle=col;x.fill();x.strokeStyle=INK;x.lineWidth=u*.014;x.lineJoin='round';x.stroke();x.save();x.clip();x.fillStyle=luz;x.beginPath();/* caras de la roca: planos grandes, no rayas */for(let i=0;i<6;i++){const k=i/5-.5,a=X+k*an*2.1+(R()-.5)*u*.06,w=u*(.1+R()*.08),h=u*(.16+R()*.16),y=Y+u*(.05+R()*.1),b=k*u*.18;x.moveTo(a-w*.6,y+u*.03);x.lineTo(a+w*.3,y);x.lineTo(a+w*.7+b,y+h*.45);x.lineTo(a+w*.1+b,y+h);x.lineTo(a-w*.35+b*.4,y+h*.6);x.closePath()}x.globalAlpha=.45;x.fill();x.restore()};
/* color del paisaje: el de la noche o el atardecer, y a medida que sube se va al de la rareza */
const tinte=()=>{const M={};return (k,d,dt)=>{const v=typeof d=='string'?hx(d):d;M[k]=M[k]?mc(M[k],v,1-Math.exp(-dt*5)):v;return rgb(M[k])}};

/* 2 · EL ALETEO: el nido en la punta de un cerro. La madre abre las alas detrás y cada golpe de aire aviva el fuego */
/* un ala: brazo, muñeca y cuatro dedos con la membrana entre ellos. `f` va de -1 (arriba) a 1 (abajo), `g` son los dedos, que llegan tarde */
const ala=(x,X,Y,s,la,f,g,osc)=>{const m=(a,b,k)=>mez(a,b,(k+1)/2)*Math.PI/180,A=[],p=(o,a,l)=>[o[0]+Math.cos(a)*l*s*la,o[1]+Math.sin(a)*l*s],S=[X,Y],Co=p(S,m(-62,14,f),.3),Mu=p(Co,m(-58,-34,mez(f,g,.5)),.36);
const an=[[-78,-8,.6],[-44,20,.72],[-8,50,.66],[32,84,.5]].map(([a,b,l])=>p(Mu,m(a,b,g),l)),pie=[X+la*s*.04,Y+s*.3],T=[...an,pie];
/* cada dedo se curva hacia adelante */
const cu=(a,b,k)=>[(a[0]+b[0])/2+(b[1]-a[1])*k*la,(a[1]+b[1])/2-(b[0]-a[0])*k*la];const Q=an.map(q=>cu(Mu,q,.12));
const mem=()=>{x.beginPath();x.moveTo(...S);x.lineTo(...Co);x.lineTo(...Mu);x.quadraticCurveTo(...Q[0],...T[0]);for(let i=1;i<5;i++){const a=T[i-1],b=T[i],c=[mez((a[0]+b[0])/2,Mu[0],.34),mez((a[1]+b[1])/2,Mu[1],.34)];x.quadraticCurveTo(...c,...b)}x.closePath()};
x.lineJoin=x.lineCap='round';mem();x.strokeStyle=INK;x.lineWidth=s*.06;x.stroke();x.fillStyle='#E41373';x.fill();x.save();mem();x.clip();/* pliegues: media membrana de cada paño en sombra */x.fillStyle='#A80C53';for(let i=0;i<4;i++){const a=i?an[i-1]:null,b=i<4?(an[i]||pie):pie;if(!a)continue;x.beginPath();x.moveTo(...Mu);x.quadraticCurveTo(...Q[i-1],...a);x.lineTo(mez(a[0],b[0],.5),mez(a[1],b[1],.5));x.closePath();x.fill()}x.beginPath();x.moveTo(...Mu);x.quadraticCurveTo(...Q[3],...an[3]);x.lineTo(mez(an[3][0],pie[0],.45),mez(an[3][1],pie[1],.45));x.closePath();x.fill();x.strokeStyle='#7a0a3d';x.lineWidth=s*.008;x.beginPath();for(let i=0;i<4;i++)for(const k of [.4,.7]){const a=an[i],b=T[i+1];x.moveTo(mez(Mu[0],a[0],k),mez(Mu[1],a[1],k));x.quadraticCurveTo(mez(Mu[0],(a[0]+b[0])/2,k*.8),mez(Mu[1],(a[1]+b[1])/2,k*.8),mez(Mu[0],b[0],k),mez(Mu[1],b[1],k))}x.stroke();x.restore();
const hueso=(w,c)=>{x.strokeStyle=c;x.lineWidth=s*w;x.beginPath();for(let i=0;i<4;i++){x.moveTo(...Mu);x.quadraticCurveTo(...Q[i],...an[i])}x.stroke();x.lineWidth=s*w*2.5;x.beginPath();x.moveTo(...S);x.lineTo(...Co);x.lineTo(...Mu);x.stroke()};hueso(.034,INK);x.save();hueso(.016,'#29B298');x.restore();x.strokeStyle='#29B298';x.lineWidth=s*.062;x.beginPath();x.moveTo(...S);x.lineTo(...Co);x.lineTo(...Mu);x.stroke();x.strokeStyle='#7ff0d8';x.lineWidth=s*.012;x.beginPath();x.moveTo(mez(S[0],Co[0],.2),mez(S[1],Co[1],.2)-s*.014);x.lineTo(Co[0],Co[1]-s*.016);x.lineTo(mez(Co[0],Mu[0],.85),mez(Co[1],Mu[1],.85)-s*.016);x.stroke()};
ESC.nido.aleteo=(E,o)=>{const S=nidada(E,o,{}),{n}=S,pc=E.pc,ty={1:1.75,2:1.75,4:1.95,8:2.1}[n];E.L.h.intensity=.62;E.L.d.intensity=1.15;const d=camara(E,n,ty+(pc?.25:.1),.2,pc?1.3:1.12),P1=E.C.position.clone(),AI=[],CO=tinte();
let ph=.62,vel=.5,f=-.6,g=-.6,b1=null,b2=null,cor=0,dado=false,lad=1,intro=quieto?1:0,rug=0,b0=0;
const NU=[[.1,.2,.16],[.86,.14,.2],[.68,.42,.12],[.2,.5,.13],[1.12,.34,.16],[-.12,.36,.2]];
const cue=(X,Y,t)=>{const W=E.W,H=E.H,u=E.u,w=quieto?0:Math.sin(t*1.7)*u*.01,by=H*(pc?.62:.5),k=1-intro;return [[W/2+u*.02,by+u*.5,.17],[W/2-u*.02,by+u*.16,.165],[W/2-u*.12,by-u*.1,.135],[W/2-u*.245,mez(by-u*.16,Y+u*.17,.62)+w,.105],[X-u*.16,Y+u*.035+w*.5,.088],[X-u*.05,Y-u*.01,.082],[X+u*.02,Y+u*.015,.078]].map(([a,b,r])=>[a,b+k*u*.9,r*u])};
const dr=DRAGON.nuevo(E,{x:E.W/2-E.u*.13,y:E.H*(pc?.17:.185),g:.42,osc:0,R:E.u*.082,respira:.6,cuello:cue});const yB=dr.y;
const golpe=()=>{lad=-lad;S.cv=lad*.75;cor=1;S.ca=Math.min(1.2,S.ca+.16);E.sac=Math.max(E.sac,.16+S.p*.34);E.gol=Math.max(E.gol,.25);E.vibra(18);SO.toca('aleteo',{vol:.55+S.p*.45,tono:S.p*3});if(quieto)return;const [X,Y]=E.px(new E.T.Vector3(0,.5,.6)),u=E.u;for(const s of [-1,1])for(let i=0;i<3;i++){const h=-.26+i*.17+az(-.04,.04);AI.push({t:-i*.05,P:[[X+s*u*az(.72,.98),Y+u*(h-.36)],[X+s*u*.78,Y+u*(h*.3+.05)],[X+s*u*.5,Y+u*az(.02,.16)],[X+s*u*az(.1,.26),Y+u*az(-.08,.06)]],w:u*az(.013,.02)})}
S.ch.sale(10+S.p*16|0,X,Y,u*.34,S.colores(),1.5)};
return {atras(x,dt,t){const W=E.W,H=E.H,u=E.u,z=RZ[S.rar],os=S.rar?hx(z.os):null,c=S.rar?hx(z.c):null,cl=S.rar?hx(z.cl):null,q=S.quietos&&S.cm<.2,ap=(v)=>q?mc(typeof v=='string'?hx(v):v,[8,6,14],.72):v;
/* cielo en bandas planas y el sol detrás de la madre */
const B=S.rar?[mc(os,[10,8,18],.45),mc(os,[10,8,18],.12),mc(os,c,.3),mc(os,c,.55)]:['#2b1a4a','#4a2560','#7d3266','#b04a5c'].map(hx);x.fillStyle=CO('b0',ap(B[0]),dt);x.fillRect(-20,-20,W+40,H+40);for(let i=1;i<4;i++){x.fillStyle=CO('b'+i,ap(B[i]),dt);x.beginPath();x.moveTo(-20,H+20);for(let j=0;j<=12;j++)x.lineTo(W*j/12+(j==12?20:j?0:-20),H*(.12+i*.15)+Math.sin(j*1.3+i*2.1)*u*.02);x.lineTo(W+20,H+20);x.fill()}
const sr=u*(pc?.52:.62)*(1+S.ca*.08+E.gol*.04),sy=H*(pc?.44:.38);x.fillStyle=INK;x.beginPath();x.arc(W/2,sy,sr+u*.012,0,TAU);x.fill();x.fillStyle=CO('s',ap(S.rar?mc(c,cl,.45):[255,170,74]),dt);x.beginPath();x.arc(W/2,sy,sr,0,TAU);x.fill();x.fillStyle=CO('s2',ap(S.rar?cl:[255,222,130]),dt);x.beginPath();x.arc(W/2,sy,sr*.8,0,TAU);x.fill();
if(!quieto)b0+=dt*(.012+Math.abs(S.vi)*.1);for(const [a,b,s] of NU){const X=((a+b0*(1+s*3))%1.5+1.5)%1.5-.25;nube(x,X*W,H*b,u*s,CO('n1',ap(S.rar?mc(os,c,.35):[122,60,112]),dt/6),CO('n2',ap(S.rar?mc(c,cl,.3):[238,136,116]),dt/6))}
cerros(x,W,H,H*(pc?.86:.7),u*.3,pc?9:5,21,CO('c',ap(S.rar?mc(os,[14,10,26],.35):[62,34,84]),dt),CO('c2',ap(S.rar?mc(os,c,.4):[128,66,120]),dt),u);
const [X,Y]=E.px(new E.T.Vector3(0,0,-.2)),xe=E.px(new E.T.Vector3(S.Rn+.9,0,0))[0]-X;
/* las alas: salen de los hombros, detrás del nido */
const k=1-intro,s=u*(pc?.82:.62),hy=H*(pc?.56:.46)+k*u*.9-Math.max(0,f)*u*.035,ff=mez(1,f,intro),gg=mez(1,g,intro);for(const l of [-1,1])ala(x,W/2-u*.03+l*u*.09,hy,s,l,ff,gg);dr.y=yB+k*u*.8-f*u*.02;dr.pinta(x,dt,t);
risco(x,X,Y,xe,H,u,CO('r',ap(S.rar?mc(os,[24,18,40],.5):[70,44,84]),dt),CO('r2',ap(S.rar?mc(os,c,.35):[134,88,132]),dt),5);S.ch.pinta(x,dt,t,S.vi*.5)},
frente(x,dt,t){for(let i=AI.length-1;i>=0;i--){const a=AI[i];a.t+=dt*2.5;if(a.t>1.62){AI.splice(i,1);continue}cinta(x,a.P,a.t-.62,a.t,a.w,'#fff')}S.pinta(x,dt,t)},
cuadro(dt,t){S.cuadro(dt,t);cor=Math.max(0,cor-dt*3.2);if(!cor)S.cv=0;const an=S.ap?1.35+S.p*1.25:S.quietos?0:.42;vel+=(an-vel)*(1-Math.exp(-dt*5));if(!quieto)ph=(ph+dt*vel)%1;/* baja rápido, sube despacio */const ob=S.quietos?(rug?-1:-.35):quieto?-.5:ph<.34?mez(-1,1,sua(ph/.34)):mez(1,-1,sua((ph-.34)/.66));f+=(ob-f)*(1-Math.exp(-dt*(S.quietos?7:26)));g+=(f-g)*(1-Math.exp(-dt*11));if(ph>.24&&ph<.6){if(!dado&&S.ap){dado=true;golpe()}else dado=dado||!S.ap}else dado=false;
dr.boca+=((rug?1:cor*.35)-dr.boca)*(1-Math.exp(-dt*12));if(Math.random()<dt*(4+S.ca*26)){const [X,Y]=E.px(new E.T.Vector3(0,.6,0));S.ch.sale(1,X,Y,E.u*.26,S.colores(),.7+S.ca)}
const c=1-intro;E.C.position.set(quieto?0:Math.sin(t*.5)*.1,P1.y-c*.6,P1.z-c*1.4-S.p*.5)},
async corre(){b1=E.bucle('brasas');b2=E.bucle('fuego');b1.vol(.4,.3);b2.vol(0,0);S.calla=()=>{b1.vol(.06,.12);b2.vol(0,.12)};SO.carga('aleteo');SO.carga('ruge');await E.espera(260);SO.toca('aleteo',{vol:.9});await E.va(850,k=>intro=k,sal);intro=1;E.sac=.4;
await S.calienta(n==1?'Un huevo':n+' huevos','Mantén apretado para que aletee','Avivar con las alas',4.4,(p,ap)=>{b1.tension(p);b2.vol((ap?.25:.06)+p*.45,.2);b2.tension(p)});
await S.nacen(o.ps,()=>{rug=1;SO.toca('ruge',{vol:.8});b2.vol(.8,.1)});b2.vol(.25,1);b1.vol(.3,1);rug=0}}};

/* 3 · LA LLUVIA DE FUEGO: de noche. La madre cruza lejos, delante de la luna, y suelta estrellas de fuego que caen en el nido mientras aprietas */
const estre=(x,X,Y,r,g,c,cl)=>{const f=(e,col)=>{x.beginPath();for(let i=0;i<10;i++){const a=g+i*Math.PI/5,q=r*e*(i%2?.48:1);x.lineTo(X+Math.cos(a)*q,Y+Math.sin(a)*q)}x.closePath();x.fillStyle=col;x.fill()};f(1.42,INK);f(1,c);f(.52,cl)};
ESC.nido.lluvia=(E,o)=>{const S=nidada(E,o,{cal:.8}),{n,H:Hu}=S,pc=E.pc,ty={1:2,2:2,4:2.2,8:2.35}[n];E.L.h.intensity=.45;E.L.h.color.set('#aebcff');E.L.d.intensity=.95;E.L.d.color.set('#c9d6ff');E.L.d.position.set(5,8,4);const d=camara(E,n,ty+(pc?.35:.2),.24,pc?1.32:1.14),P1=E.C.position.clone(),CO=tinte(),CA=[],IM=[];
const R=sem(44),ES=Array.from({length:70},()=>[R(),R()*.72,R(),R()*6]);let vk=-.12,vd=1,ca=0,b1=null,b2=null,vy=.2,boca=[0,0],vis=false,fin=0,cx=1;
const suelta=(x0,y0,l)=>{const v=Hu.filter(h=>h.vivo),h=uno(v);if(!h)return;const p=new E.T.Vector3(h.x0+az(-.5,.5)*h.s,h.y0+h.s*az(-.2,.7),h.z0+.3),[X,Y]=E.px(p);CA.push({x:x0,y:y0,X,Y,h,t:0,z:az(.55,.8)*(l||1),g:az(0,6),r:E.u*az(.02,.034),c:az(-.12,.12)*E.u})};
const cae=q=>{S.golpe(q.h,.35+S.p*.6);IM.push({x:q.X,y:q.Y,t:0,r:q.r*4.2,g:q.g});S.ch.sale(4,q.X,q.Y,E.u*.02,S.colores(),1.1);S.ca=Math.min(1.15,S.ca+.05);E.sac=Math.max(E.sac,.1+S.p*.16);const a=performance.now();if(a-ca>90){ca=a;SO.toca('chispa',{vol:.5+S.p*.4,tono:az(0,7),pan:cla((q.X/E.W-.5)*1.4,-.7,.7)})}};
let ac=0;
return {atras(x,dt,t){const W=E.W,H=E.H,u=E.u,z=RZ[S.rar],os=S.rar?hx(z.os):null,c=S.rar?hx(z.c):null,cl=S.rar?hx(z.cl):null,q=S.quietos&&S.cm<.2,ap=v=>q?mc(v,[6,5,14],.68):v;
const B=S.rar?[mc(os,[6,6,18],.62),mc(os,[6,6,18],.42),mc(os,[6,6,18],.18),mc(os,c,.18)]:[[11,13,38],[17,20,58],[26,29,82],[38,40,106]];x.fillStyle=CO('b0',ap(B[0]),dt);x.fillRect(-20,-20,W+40,H+40);for(let i=1;i<4;i++){x.fillStyle=CO('b'+i,ap(B[i]),dt);x.beginPath();x.moveTo(-20,H+20);for(let j=0;j<=12;j++)x.lineTo(W*j/12+(j==12?20:j?0:-20),H*(.1+i*.17)+Math.sin(j*.9+i*2.4)*u*.03);x.lineTo(W+20,H+20);x.fill()}
x.fillStyle='#fff';for(const [a,b,s,f] of ES){const r=u*(.0016+s*.003)*(quieto?1:.7+.4*Math.sin(t*2.2+f));x.beginPath();x.moveTo(a*W,b*H-r*2);x.lineTo(a*W+r*.7,b*H);x.lineTo(a*W,b*H+r*2);x.lineTo(a*W-r*.7,b*H);x.fill()}
/* la luna */const mx=W*(pc?.7:.68),my=H*(pc?.27:.235),mr=u*(pc?.2:.23);x.fillStyle=CO('h',ap(S.rar?mc(os,c,.3):[52,56,138]),dt);x.beginPath();x.arc(mx,my,mr*1.32,0,TAU);x.fill();x.fillStyle=INK;x.beginPath();x.arc(mx,my,mr+u*.01,0,TAU);x.fill();x.fillStyle=CO('l',ap(S.rar?mc(cl,[255,255,255],.3):[244,238,214]),dt);x.beginPath();x.arc(mx,my,mr,0,TAU);x.fill();x.save();x.clip();x.fillStyle=CO('l2',ap(S.rar?mc(cl,c,.35):[205,196,178]),dt);x.beginPath();for(const [a,b,r] of [[-.4,-.3,.2],[.3,.1,.27],[-.2,.45,.16],[.5,-.45,.12],[-.62,.2,.1]]){x.moveTo(mx+(a+r)*mr,my+b*mr);x.arc(mx+a*mr,my+b*mr,r*mr,0,TAU)}x.fill();x.fillStyle='rgba(11,10,30,.22)';x.beginPath();x.arc(mx,my,mr,0,TAU);x.arc(mx-mr*.28,my-mr*.2,mr,0,TAU,true);x.fill();x.restore();
/* la madre pasa lejos, de un lado al otro */
{const L=u*1.25,R0=u*(pc?.036:.04),X=mez(-u*.25,W+L+u*.1,vk),C=[],w=quieto?0:t;for(let i=0;i<=11;i++){const s=(11-i)/11;C.push([X-s*L,H*vy+Math.sin(s*8.5+w*2.6)*u*.055*(.35+s*.8)+Math.sin(vk*5)*u*.03,R0*(i<4?.25+i*.2:1)])}const a=C[11],b=C[10],g=Math.atan2(a[1]-b[1],a[0]-b[0])*.6;vis=X>u*.05&&X<W-u*.05;x.save();if(vd<0){x.translate(W,0);x.scale(-1,1)}DRAGON.cuerpo(x,C,1,w*u*.12,.12);DRAGON.cabeza(x,a[0],a[1],R0*.0175,g,S.ap?.9:.12,S.ap?1:0,0);x.restore();const e=R0*.0175,bx=a[0]+Math.cos(g+.44)*262*e,by=a[1]+Math.sin(g+.44)*262*e;boca=[vd<0?W-bx:bx,by]}
cerros(x,W,H,H*(pc?.82:.68),u*.34,pc?8:4,33,CO('c',ap(S.rar?mc(os,[8,8,20],.55):[22,22,62]),dt),CO('c2',ap(S.rar?mc(os,c,.22):[58,62,132]),dt),u);cerros(x,W,H,H*(pc?.95:.76),u*.26,pc?11:6,71,CO('d',ap(S.rar?mc(os,[8,8,20],.75):[14,14,42]),dt),CO('d2',ap(S.rar?mc(os,[8,8,20],.3):[38,40,96]),dt),u);
const [X,Y]=E.px(new E.T.Vector3(0,0,-.2)),xe=E.px(new E.T.Vector3(S.Rn+.9,0,0))[0]-X;risco(x,X,Y,xe,H,u,CO('r',ap(S.rar?mc(os,[16,14,34],.55):[44,42,88]),dt),CO('r2',ap(S.rar?mc(os,c,.3):[92,96,168]),dt),9);S.ch.pinta(x,dt,t)},
frente(x,dt,t){const u=E.u,[c,cl]=S.colores();
for(let i=CA.length-1;i>=0;i--){const q=CA[i];q.t+=dt/q.z;const k=q.t,e=Math.pow(Math.min(1,k),1.6),pt=k=>[mez(q.x,q.X,k)+Math.sin(k*3.14)*q.c,mez(q.y,q.Y,k)];if(k>=1){CA.splice(i,1);cae(q);continue}const N=6,P=[];for(let j=0;j<=N;j++)P.push(pt(Math.max(0,e-.2*j/N*Math.min(1,k*3))));/* la cola: ancha en la cabeza y en punta atrás */for(const [m,col] of [[1.5,INK],[1,c],[.5,cl]]){x.beginPath();const L=[],D=[];P.forEach((p,j)=>{const n1=P[Math.min(N,j+1)],n0=P[Math.max(0,j-1)],l=Math.hypot(n1[0]-n0[0],n1[1]-n0[1])||1,w=q.r*.8*m*(1-j/N);L.push([p[0]-(n1[1]-n0[1])/l*w,p[1]+(n1[0]-n0[0])/l*w]);D.unshift([p[0]+(n1[1]-n0[1])/l*w,p[1]-(n1[0]-n0[0])/l*w])});[...L,...D].forEach((p,j)=>j?x.lineTo(...p):x.moveTo(...p));x.fillStyle=col;x.fill()}estre(x,...P[0],q.r*1.25,q.g+t*7,c,cl)}
for(let i=IM.length-1;i>=0;i--){const q=IM[i];q.t+=dt;const k=q.t/.24;if(k>=1){IM.splice(i,1);continue}pum(x,q.x,q.y,q.r,k,c,cl,q.g)}S.pinta(x,dt,t)},
cuadro(dt,t){S.cuadro(dt,t);const v=S.quietos?.5:S.ap?.3+S.p*.12:.13;if(!quieto){vk+=dt*v;if(vk>1.04){vk=-.02;vd=-vd;vy=az(.12,pc?.3:.24)}}else vk=(E.W*.9+E.u*.25)/(E.W+E.u*1.6);
if(!S.quietos&&!quieto){ac+=dt*(S.ap?5+S.p*13:.7);while(ac>1){ac--;if(vis&&Math.random()<.45)suelta(...boca);else suelta(E.W*az(.08,.92),-E.u*.08,1.05)}}
if(Math.random()<dt*(3+S.ca*20)){const [X,Y]=E.px(new E.T.Vector3(0,.6,0));S.ch.sale(1,X,Y,E.u*.24,S.colores(),.5+S.ca)}
E.C.position.set(quieto?0:Math.sin(t*.35)*.14,P1.y+cx*1.1,P1.z+cx*1.6-S.p*.5)},
async corre(){b1=E.bucle('brasas');b2=E.bucle('fuego');b1.vol(.25,.3);b2.vol(0,0);S.calla=()=>{b1.vol(.05,.12);b2.vol(0,.12);CA.length=0};SO.carga('ruge');vk=.02;await E.va(1000,k=>cx=1-k,sal);
await S.calienta(n==1?'Un huevo':n+' huevos','Mantén apretado y llueve fuego','Hacer llover fuego',4.5,(p,ap)=>{b1.vol(.25+p*.4,.2);b1.tension(p);b2.vol((ap?.2:0)+p*.4,.2);b2.tension(p)});
await S.nacen(o.ps,()=>{SO.toca('ruge',{vol:.45});b2.vol(.7,.1)});b2.vol(.25,1);b1.vol(.3,1)}}};
}

/* star.js */
/* STAR DRAGON: el huevo es de diamante. Nada lo raja, salvo el fuego del dragón.
   Tres guiones: vuela, enrosca, sostiene.
   OBRA son las herramientas que comparten star.js y cofre.js (por eso star.js va antes). */
ESC.star={};
const OBRA=(()=>{
/* si cierran a la mitad, lo que faltaba no sigue: ni suena ni se mueve */
/* suelta de la gráfica lo de la apertura anterior: cada escena nueva dejaba sus formas y su sombra guardadas */
let previa=null;const libera=()=>{if(previa)previa.traverse(o=>{o.geometry&&o.geometry.dispose();o.isInstancedMesh&&o.dispose();if(o.shadow&&o.shadow.map){o.shadow.map.dispose();o.shadow.map=null}})};
const toma=E=>{if(previa!=E.s){libera();previa=E.s}const v=E.vivo,g=async p=>{const r=await p;return v()?r:new Promise(()=>{})};return {vivo:v,va:(...a)=>g(E.va(...a)),espera:ms=>g(E.va(ms)),toca:(...a)=>g(E.toca(...a)),manten:(...a)=>g(E.manten(...a)),de:g}};
/* borde de tinta con el grosor como dato: así cada pieza lleva el suyo */
const tinta=(E,w,c)=>{const m=new E.T.MeshBasicMaterial({color:c||'#0b0a0d',side:E.T.BackSide});m.u={value:w};m.onBeforeCompile=s=>{s.uniforms.uGr=m.u;s.vertexShader='uniform float uGr;\n'+s.vertexShader.replace('#include <begin_vertex>','vec3 transformed=position+normal*uGr;')};m.customProgramCacheKey=()=>'obra-tinta';return m};
const borde=(E,g,w)=>{const L=[],m=tinta(E,w||.035);g.traverse(o=>o.isMesh&&!o.isInstancedMesh&&!o.material.transparent&&!o.userData.sin&&o.material.side!=E.T.BackSide&&L.push(o));for(const o of L){const b=new E.T.Mesh(o.geometry,m);b.userData.sin=1;b.position.copy(o.position);b.quaternion.copy(o.quaternion);b.scale.copy(o.scale);o.parent.add(b)}return g};
/* ---- dibujo a tinta ---- */
const nube=(x,X,Y,s,c,so)=>{const B=[[-1.5,.12,.5],[-.85,-.2,.72],[0,-.42,.95],[.9,-.16,.7],[1.55,.14,.46]],f=(m,dy)=>{x.beginPath();for(const [a,b,r] of B){x.moveTo(X+a*s+r*s+m,Y+b*s+dy);x.arc(X+a*s,Y+b*s+dy,r*s+m,0,TAU)}x.rect(X-1.5*s,Y+.05*s-m+dy,3.05*s,.55*s+m*2)};const l=Math.max(3,s*.07);x.fillStyle=INK;f(l,0);x.fill();x.fillStyle=so;f(0,0);x.fill();x.save();f(0,0);x.clip();x.fillStyle=c;f(0,-s*.24);x.fill();x.restore()};
const brillo=(x,X,Y,s,g,c)=>{if(s<=.5)return;x.save();x.translate(X,Y);x.rotate(g||0);x.beginPath();for(let i=0;i<8;i++){const a=i*Math.PI/4,r=i%2?s*.16:s;x[i?'lineTo':'moveTo'](Math.cos(a)*r,Math.sin(a)*r)}x.closePath();x.lineJoin='round';x.lineWidth=Math.max(3,s*.12);x.strokeStyle=INK;x.stroke();x.fillStyle=c||'#fff';x.fill();x.restore()};
/* humo y polvo a tinta: bolas que se inflan y se achican */
const humo=E=>{const L=[];return {L,tira(n,X,Y,f,o={}){if(quieto)return;for(let i=0;i<n;i++){const a=o.a==null?i/n*TAU+az(-.3,.3):o.a+az(-.5,.5)*(o.ab||1),v=f*E.u*az(.6,1.15);L.push({x:X,y:Y,a:Math.cos(a)*v,b:Math.sin(a)*v*(o.pl||1),r:E.u*(o.r||.05)*az(.6,1.25),t:-(o.d||0)*Math.random(),v:(o.v||.8)*az(.75,1.2),s:o.s==null?.3:o.s,c:o.c||'#8d86b5',l:o.cl||'#cfc9ea'})}},
pinta(x,dt){for(let i=L.length-1;i>=0;i--){const p=L[i];p.t+=dt;if(p.t>p.v){L.splice(i,1);continue}if(p.t<0)continue;p.x+=p.a*dt;p.y+=p.b*dt;p.a*=1-dt*3.2;p.b=p.b*(1-dt*3.2)-E.u*p.s*dt}if(!L.length)return;const f=(m,ex,k,q)=>{x.beginPath();for(const p of L){if(p.t<0)continue;const z=p.t/p.v,r=p.r*(z<.25?.4+z*2.4:1-Math.pow((z-.25)/.75,2))*m+ex*Math.min(1,(1-z)*3);if(r<=0)continue;const ox=q*p.r;x.moveTo(p.x-ox+r,p.y-ox);x.arc(p.x-ox,p.y-ox,r,0,TAU)}x.fillStyle=k;x.fill()};f(1,E.u*.008,INK,0);f(1,0,L[0].c,0);f(.62,0,L[0].l,.18)}}};
/* cerros a lo lejos: puntas de tinta */
const cerros=(x,W,Y,al,n,se,c,l)=>{x.beginPath();x.moveTo(-20,Y+al*3);for(let i=0;i<=n;i++){const h=.35+.65*Math.abs(Math.sin(i*2.3+se));x.lineTo((i-.5)/(n-1)*W,Y-(i%2?h*al:h*al*.32))}x.lineTo(W+20,Y+al*3);x.closePath();x.lineJoin='round';x.lineWidth=l||6;x.strokeStyle=INK;x.stroke();x.fillStyle=c;x.fill()};
/* rayos planos que salen de un punto */
const rayos=(x,E,X,Y,n,a0,ab,gi,c,op)=>{if(op<=.01)return;const R=Math.hypot(E.W,E.H);x.globalAlpha=op;x.fillStyle=c;x.beginPath();for(let i=0;i<n;i++){const a=a0-ab/2+(i+.5)/n*ab+Math.sin(gi+i*1.7)*.05,w=ab/n*(.22+.12*Math.sin(gi*1.3+i*2.1));x.moveTo(X,Y);x.lineTo(X+Math.cos(a-w)*R,Y+Math.sin(a-w)*R);x.lineTo(X+Math.cos(a+w)*R,Y+Math.sin(a+w)*R)}x.fill();x.globalAlpha=1};
/* ---- el cuerpo del dragón en 3D: el mismo dibujo (escamas, panza, aletas, tinta), pero que puede dar la vuelta a las cosas ---- */
let PIEL=null;const piel=(T,Z)=>{if(PIEL)return PIEL;const W=340,H=1024,r=H/TAU;/* a lo largo 2,04 radios; alrededor, de la cresta (0) a la panza (H/2) */
const t=Z.lona(W,H,x=>{x.fillStyle='#29B298';x.fillRect(0,0,W,H);x.fillStyle='#12806c';x.fillRect(0,H*.255,W,H*.49);x.fillStyle='#F2EEE6';x.fillRect(0,H*.35,W,H*.3);x.strokeStyle=INK;x.lineCap='round';x.lineWidth=r*.06;for(const y of [.35,.65]){x.beginPath();x.moveTo(-9,H*y);x.lineTo(W+9,H*y);x.stroke()}
for(let i=-1;i<5;i++){const X=i*W/4;x.beginPath();x.moveTo(X,H*.355);x.quadraticCurveTo(X+W*.1,H*.5,X,H*.645);x.lineWidth=r*.075;x.stroke()}
x.lineWidth=r*.06;const F=6,pe=W/F;for(let f=-1;f<=F;f++)for(let j=0;j<13;j++){const y=(j+((f&1)?.5:0))*H*.68/13-H*.34,X=f*pe;for(const Y of [y,y+H]){x.beginPath();x.ellipse(X,Y,pe*.86,H*.023,0,Math.PI*.5,Math.PI*1.5);x.stroke()}}});
t.wrapS=t.wrapT=T.RepeatWrapping;return PIEL=t};
const serpiente=(E,o)=>{const {T,Z}=E,N=o.n||150,M=14,R=o.R,NF=60,nv=(N+1)*(M+1),P=new Float32Array(nv*3),Q=new Float32Array(nv*3),U=new Float32Array(nv*2),I=[];for(let i=0;i<N;i++)for(let j=0;j<M;j++){const a=i*(M+1)+j,b=a+M+1;I.push(a,a+1,b,b,a+1,b+1)}
const ge=new T.BufferGeometry,aP=new T.BufferAttribute(P,3),aN=new T.BufferAttribute(Q,3),aU=new T.BufferAttribute(U,2);ge.setAttribute('position',aP);ge.setAttribute('normal',aN);ge.setAttribute('uv',aU);ge.setIndex(I);
const fP=new Float32Array(NF*36),fN=new Float32Array(NF*36),gf=new T.BufferGeometry,aF=new T.BufferAttribute(fP,3),aG=new T.BufferAttribute(fN,3);gf.setAttribute('position',aF);gf.setAttribute('normal',aG);
const foco={value:new T.Vector4(0,0,0,0)},osc={value:0},luz=m=>{m.onBeforeCompile=s=>{s.uniforms.uFo=foco;s.uniforms.uOs=osc;s.vertexShader='varying vec3 vNo,vMu;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvNo=mat3(modelMatrix)*normal;vMu=(modelMatrix*vec4(position,1.)).xyz;');s.fragmentShader='varying vec3 vNo,vMu;uniform vec4 uFo;uniform float uOs;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
vec3 nn=normalize(vNo);float so=smoothstep(-.34,-.26,dot(nn,normalize(vec3(-.3,.9,.45))));diffuseColor.rgb*=mix(.52,1.,so)*(1.-uOs);vec3 dl=uFo.xyz-vMu;float ce=uFo.w*smoothstep(.05,.2,dot(nn,normalize(dl)))/(.6+dot(dl,dl)*.35);diffuseColor.rgb+=vec3(1.,.42,.08)*ce*.55;`)};m.customProgramCacheKey=()=>'obra-piel'+(m.map?1:0);return m};
const m1=luz(new T.MeshBasicMaterial({map:piel(T,Z),toneMapped:false})),m2=luz(new T.MeshBasicMaterial({color:Z.lin('#E41373'),toneMapped:false,side:T.DoubleSide})),mt=tinta(E,o.tinta||R*.12);
const g=new T.Group,cu=new T.Mesh(ge,m1),al=new T.Mesh(gf,m2),b1=new T.Mesh(ge,mt),b2=new T.Mesh(gf,mt);for(const m of [cu,al,b1,b2]){m.frustumCulled=false;g.add(m)}cu.castShadow=al.castShadow=true;E.s.add(g);
const L=new Float32Array(N+1),CE=[],AR=[],LA=[],RA=new Float32Array(N+1),TG=[];for(let i=0;i<=N;i++){CE.push(new T.Vector3);AR.push(new T.Vector3);LA.push(new T.Vector3);TG.push(new T.Vector3)}const v=new T.Vector3,w=new T.Vector3;
const S={g,R,fa:0,foco,osc,vis:1,fin:{p:CE[N],t:TG[N],a:AR[N],r:1},CE,RA,
/* C: puntos [x,y,z,radio, sx,sy,sz] de la cola a la nuca; s es hacia dónde mira la cresta */
pon(C){const n=C.length-1;for(let i=0;i<=N;i++){const t=i/N*n,q=Math.min(n-1,Math.floor(t)),k=t-q,a=C[Math.max(0,q-1)],b=C[q],c=C[q+1],d=C[Math.min(n,q+2)],f=j=>.5*(2*b[j]+(c[j]-a[j])*k+(2*a[j]-5*b[j]+4*c[j]-d[j])*k*k+(3*b[j]-a[j]-3*c[j]+d[j])*k*k*k);CE[i].set(f(0),f(1),f(2));RA[i]=Math.max(.004,f(3));AR[i].set(mez(b[4],c[4],k),mez(b[5],c[5],k),mez(b[6],c[6],k))}
for(let i=0;i<4;i++)RA[N-i]*=[.12,.55,.8,.95][i];L[0]=0;for(let i=1;i<=N;i++)L[i]=L[i-1]+CE[i].distanceTo(CE[i-1]);S.largo=L[N];const TX=2.04*R;
for(let i=0;i<=N;i++){const tg=TG[i].subVectors(CE[Math.min(N,i+1)],CE[Math.max(0,i-1)]).normalize(),a=AR[i];a.addScaledVector(tg,-a.dot(tg)).normalize();const l=LA[i].crossVectors(tg,a);for(let j=0;j<=M;j++){const q=j/M*TAU,c=Math.cos(q),s=Math.sin(q),k=(i*(M+1)+j)*3,X=a.x*c+l.x*s,Y=a.y*c+l.y*s,Zz=a.z*c+l.z*s;P[k]=CE[i].x+X*RA[i];P[k+1]=CE[i].y+Y*RA[i];P[k+2]=CE[i].z+Zz*RA[i];Q[k]=X;Q[k+1]=Y;Q[k+2]=Zz;const u=(i*(M+1)+j)*2;U[u]=(L[i]-S.fa)/TX;U[u+1]=1-j/M}}
/* las aletas van montadas en la cresta y corren con las escamas */
const pu=R*1.05;let s=((S.fa%pu)+pu)%pu,z=1;for(let e=0;e<NF;e++,s+=pu){const o0=e*36;if(s>=L[N]-pu*.4){fP.fill(0,o0);break}while(z<N&&L[z]<s)z++;const r=RA[z];if(r<R*.16){for(let i=0;i<36;i++)fP[o0+i]=CE[z].getComponent(i%3);continue}const k=(s-L[z-1])/((L[z]-L[z-1])||1);v.lerpVectors(CE[z-1],CE[z],k);const t=TG[z],a=AR[z],l=LA[z],b=(m,h,d)=>[v.x+t.x*m*r+a.x*h*r+l.x*d*r,v.y+t.y*m*r+a.y*h*r+l.y*d*r,v.z+t.z*m*r+a.z*h*r+l.z*d*r],A=b(-.5,.86,0),D=b(.5,.86,0),I1=b(0,.86,.17),I2=b(0,.86,-.17),B=b(-.78,1.95,0),me=b(-.1,1.0,0);let c=o0;for(const f of [[A,I1,B],[I1,D,B],[D,I2,B],[I2,A,B]])for(const p of f){w.set(p[0]-me[0],p[1]-me[1],p[2]-me[2]).normalize();fP[c]=p[0];fP[c+1]=p[1];fP[c+2]=p[2];fN[c]=w.x;fN[c+1]=w.y;fN[c+2]=w.z;c+=3}}
aP.needsUpdate=aN.needsUpdate=aU.needsUpdate=aF.needsUpdate=aG.needsUpdate=true;let c=N;while(c>1&&L[N]-L[c]<R*.75)c--;S.fin.p=CE[c];S.fin.t=TG[c];S.fin.a=AR[c];S.fin.r=RA[c]},
/* para medir: cuántas veces su propio radio mide la curva más cerrada (menos de 2 es un cuello roto) */
curva(){let m=99,fi=N-1,d=0;while(fi>6&&d<RA[N-1]*2.2){d+=CE[fi].distanceTo(CE[fi-1]);fi--}for(let i=6;i<fi-4;i++){const a=v.subVectors(CE[i],CE[i-5]),l1=a.length();w.subVectors(CE[i+5],CE[i]);const an=a.angleTo(w);if(an>.01){const q=(l1+w.length())/2/an/RA[i];if(q<m){m=q;S.peor=i}}}return m},
/* la cabeza aprobada, dibujada donde termina el cuello */
cab:{boca:0,bri:0,cierra:0,g:0,x:0,y:0,parpa:true,tiembla:0},
donde(){const p=S.fin.p,A=E.px(p),B=E.px(w.copy(p).addScaledVector(S.fin.t,-S.R*.6)),U1=E.px(w.copy(p).add(v.set(0,S.fin.r,0)));const lado=A[0]-B[0]<0?-1:1,r=Math.hypot(A[0]-U1[0],A[1]-U1[1])/.9;return {X:A[0],Y:A[1],r,lado:S.lado||lado,g:Math.atan2(A[1]-B[1],Math.abs(A[0]-B[0])*((S.lado||lado)==lado?1:-1))-.1}},
pinta(x,t){const c=S.cab,q=S.donde(),e=q.r*.0155,g=q.g+c.g+(quieto?0:Math.sin(t*1.7+1)*.02),b=c.tiembla&&!quieto?c.tiembla*E.u*.012:0,pa=Math.max(c.cierra,quieto||!c.parpa?0:Math.max(0,1-Math.abs((t%4.2)-4)*9));x.save();x.translate(q.X+az(-b,b),q.Y+az(-b,b));x.scale(q.lado,1);DRAGON.cabeza(x,0,0,e,g,c.boca,c.bri,pa);x.restore();const a=g+.12+.32;S.punta=[q.X+q.lado*Math.cos(a)*262*e,q.Y+Math.sin(a)*262*e];S.esc=e;OBRA.ult=S;S.nariz=[q.X+q.lado*Math.cos(g+.1)*250*e,q.Y+Math.sin(g+.1)*250*e]}};
return S};
/* un camino por donde repta: el cuerpo es un tramo de `la` de largo que termina en `s`. Cada punto: x,y,z y hacia dónde mira la cresta */
const camino=(K,n)=>{const m=K.length-1,Q=[],L=[0];n=n||260;for(let i=0;i<=n;i++){const t=i/n*m,q=Math.min(m-1,Math.floor(t)),k=t-q,a=K[Math.max(0,q-1)],b=K[q],c=K[q+1],d=K[Math.min(m,q+2)];Q.push(b.map((_,j)=>.5*(2*b[j]+(c[j]-a[j])*k+(2*a[j]-5*b[j]+4*c[j]-d[j])*k*k+(3*b[j]-a[j]-3*c[j]+d[j])*k*k*k)));if(i)L.push(L[i-1]+Math.hypot(Q[i][0]-Q[i-1][0],Q[i][1]-Q[i-1][1],Q[i][2]-Q[i-1][2]))}
const TT=L[n],en=s=>{if(s<0){const a=Q[0],b=Q[1],k=s/L[1];return a.map((v,j)=>j<3?v+(b[j]-v)*k:v)}let lo=0,hi=n;s=Math.min(s,TT);while(hi-lo>1){const q=(lo+hi)>>1;L[q]<=s?lo=q:hi=q}const k=(s-L[lo])/((L[hi]-L[lo])||1);return Q[lo].map((v,j)=>mez(v,Q[hi][j],k))};
return {TT,en,cuerpo(s,la,R,o={}){const C=[],m=o.m||30;for(let i=0;i<=m;i++){const u=i/m,p=en(s-la*(1-u)),r=R*Math.min(1,Math.pow(u*(o.cola||4),.7)+.04)*(o.f?o.f(u):1)*(u>.9?1-(u-.9)*.8:1);C.push([p[0],p[1],p[2],r,p[3],p[4],p[5]])}return C}}};
/* una losa de piedra: entera, y después partida en pedazos */
const losa=(E,ra,hondo,c1,c2,se)=>{const {T,Z}=E,R=(s=>()=>((s=Math.imul(s^s>>>15,1|s),s=s+Math.imul(s^s>>>7,61|s)^s,(s^s>>>14)>>>0)/4294967296))(se||7),n=7,M1=[0,1].map(k=>new T.MeshStandardMaterial({color:Z.lin(k?c2:c1),roughness:.9,metalness:0,flatShading:true,envMap:Z.amb,envMapIntensity:.35})),t=tinta(E,.045);
const po=(a,r)=>[Math.cos(a)*r,Math.sin(a)*r],An=Array.from({length:n},(_,i)=>(i+R()*.62)/n*TAU),ce=[.16,-.1],me=An.map(a=>po(a+az(-.0,.0)+(R()-.5)*.42,ra*(.34+R()*.16))),fu=An.map(a=>po(a,ra*(.84+R()*.2))),en=An.map((a,i)=>{const b=An[(i+1)%n]+(i==n-1?TAU:0);return po(mez(a,b,.35+R()*.3),ra*(.92+R()*.14))});
const hace=(P,bi)=>{const s=new T.Shape;P.forEach((p,i)=>s[i?'lineTo':'moveTo'](p[0],p[1]));s.closePath();const g=new T.ExtrudeGeometry(s,{depth:hondo-.1,bevelEnabled:true,bevelSize:bi,bevelThickness:.05,bevelSegments:1,curveSegments:1});g.rotateX(-Math.PI/2);g.translate(0,-hondo+.05,0);const o=new T.Group,m=new T.Mesh(g,M1);m.castShadow=m.receiveShadow=true;o.add(m,new T.Mesh(g,t));return o};
const g=new T.Group,todo=hace(fu.flatMap((f,i)=>[f,en[i]]),.04),pe=new T.Group,L=[];g.add(todo,pe);pe.visible=false;const mete=P=>{const p=hace(P,.01),x=P.reduce((a,q)=>a+q[0],0)/P.length,y=P.reduce((a,q)=>a+q[1],0)/P.length,l=Math.hypot(x,y);L.push({o:p,x:x/l,z:-y/l,k:R(),q:R()-.5,c:[x,-y],le:l/ra});pe.add(p)};
for(let i=0;i<n;i++){const j=(i+1)%n;if(i%3==1)mete([ce,me[i],fu[i],en[i],fu[j],me[j]]);else{mete([ce,me[i],me[j]]);mete([me[i],fu[i],en[i],fu[j],me[j]])}}
return {g,L,parte(k){todo.visible=false;pe.visible=true;for(const p of L){const d=k*(.03+p.le*(.1+p.k*.2)),t=k*p.le*(.06+p.k*.13);p.o.position.set(p.x*d,-k*(.02+(1-p.le)*.1+p.k*.07),p.z*d);p.o.rotation.set(-p.z*t,p.q*k*.12,p.x*t)}}}};
/* el diamante, con más contraste entre caras y un calor que se lee: rojo, naranja, blanco. `nivel` (0..1) dice hasta qué altura subió el calor */
const cristal=h=>{const n={value:1},V=new Set;h.cu.traverse(o=>o.isMesh&&o.material.u&&o.material.u.c&&V.add(o.material));for(const m of V){const f=m.onBeforeCompile,fr=m.side==0;m.envMapIntensity=fr?1.15:.8;m.opacity=fr?.4:.96;m.onBeforeCompile=s=>{f(s);s.uniforms.uNi=n;s.vertexShader='varying float vAl;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvAl=position.y*.45+.5;');
s.fragmentShader='varying float vAl;uniform float uNi;\n'+s.fragmentShader.replace('mix(vec3(.62,.82,1.),vec3(1.),to)','mix(vec3(.1,.36,.78),vec3(.72,.93,1.),to*to)').replace('ar*(.2+.25*to)','ar*(.05+.16*to)').replace('mix(vec3(1.,.25,.02),vec3(1.,.86,.5),uC)*uC*(.5+.8*to)','vec3(0.)').replace('#include <dithering_fragment>',`float co=uNi*1.3-.12+.035*sin(vAl*11.+uT*3.)+.05*(to-.5),cC=uC*(uNi>.995?1.:smoothstep(co+.05,co-.12,vAl));
vec3 bra=cC<.5?mix(vec3(.55,.02,.03),vec3(1.,.27,.03),cC*2.):mix(vec3(1.,.27,.03),vec3(1.,.93,.66),cC*2.-1.);gl_FragColor.rgb=mix(gl_FragColor.rgb,bra*mix(.72+.5*to,.93+.12*to,smoothstep(.6,1.,cC)),smoothstep(0.,.3,cC)*.92);
float fi=smoothstep(.05,0.,abs(vAl-co))*step(.01,uNi)*step(uNi,.99);gl_FragColor.rgb+=vec3(1.,.72,.25)*fi;gl_FragColor.a=clamp(gl_FragColor.a+fi+cC*.12,0.,1.);
#include <dithering_fragment>`)};m.customProgramCacheKey=()=>'obra-dia'+m.side;m.needsUpdate=true}
/* la estrella: gira mientras está frío; cuando arde se pone de frente, blanca, y late. Las aristas se oscurecen para que se vea el tallado */
let ar=null,gi=.3,pu=0,fre=0;h.cu.children.forEach(o=>o.isLineSegments&&(ar=o.material));const c0=ar.color.clone(),c1=c0.clone().setRGB(.75,.12,.01),v0=h.vive,bo=h.est.children[0].material,b0=bo.color.clone(),b1=b0.clone().setRGB(.62,.06,.0);h.pulso=f=>pu=f;h.vive=(dt,t)=>{v0(dt,t);const q=h.calor*(n.value>.6?1:n.value);fre+=((q>.3?1:0)-fre)*Math.min(1,dt*4);gi+=dt*1.1*(1-fre);const v=Math.atan2(Math.sin(gi*1),Math.cos(gi));h.est.rotation.y=quieto?.2:mez(v,Math.sin(t*1.3)*.22,fre);if(fre>.98)gi=0;pu*=Math.exp(-dt*5);const e=mez(1.18,1.02,q)+pu*.26;h.est.scale.set(e,e,e*1.3);h.est.material.emissive.setRGB(1,mez(.45,.95,q),mez(0,.75,q));h.est.material.emissiveIntensity=.75+q*1.6+pu*1.5;bo.color.copy(b0).lerp(b1,q);ar.color.copy(c0).lerp(c1,sua(cla(h.calor*1.4-.4,0,1)));ar.opacity=h.partes?mez(.6,.22,q):.6;const enc=q>.3;if(enc!=h.est.material.transparent){for(const m of [h.est.material,bo]){m.transparent=enc;m.needsUpdate=true}for(const m of V)if(m.side==0)m.depthWrite=!enc;h.est.renderOrder=enc?6:2;h.est.children[0].renderOrder=enc?5:0}};
h.nivel=n;return h};
/* el chorro de fuego: por delante llega hasta el huevo y choca; por detrás lo rodea. El huevo siempre se ve */
const chorro=E=>{const A=DRAGON.llamas(E),B=DRAGON.llamas(E);return {echa([X,Y],[a,b],ra,f){if(quieto)return;const u=E.u,D=Math.atan2(b-Y,a-X),di=Math.max(.05,(Math.hypot(a-X,b-Y)-ra*.72)/u);A.echa(Math.round(2+f*2),X,Y,D,di*4.6+.4,.2+f*.05,.05+f*.02,.26);const hx=a-Math.cos(D)*ra*.8,hy=b-Math.sin(D)*ra*.8;for(const s of [-1,1])A.echa(1,hx,hy,D+s*1.75,1.15,.8,.03+f*.008,.24);
for(let i=0;i<3;i++){const q=D+az(-1.5,1.5);B.echa(1,a+Math.cos(q)*ra*.75,b+Math.sin(q)*ra*.95,D*.6+Math.sin(q-D)*.5-.25,1.5+f*.3,.7,.055+f*.025,.42)}},
atras(x,dt,c){B.pinta(x,dt,c)},frente(x,dt,c){A.pinta(x,dt,c)},A,B}};
return {toma,tinta,borde,nube,brillo,humo,cerros,rayos,serpiente,camino,losa,cristal,chorro}})();

{
const FU=r=>r>0?{c:RZ[r].c,cl:RZ[r].cl}:null;
/* al rojo, después al blanco, la estrella late y recién ahí estalla. Es el final de los tres */
const cede=async(E,Q,h,r,o,ca,fin)=>{const X=h.g.position;const c=()=>E.px(X.clone().add(new E.T.Vector3(0,.15,0)));
E.fondo('#2a0a06','#050308');E.papel=.15;ca.tension(1);
for(let i=0;i<2;i++){SO.toca('late',{vol:1,tono:i*2});h.late(.5+i*.3);h.pulso(1+i*.5);E.sac=.35+i*.25;E.vibra(30);h.luz=.55+i*.25;h.raja(.1+i*.22);SO.toca('raja_cristal',{tono:i*2,vol:.8});await Q.espera(i?330:400)}
/* un silencio corto, y revienta */
ca.para(.05);h.luz=1.2;await Q.espera(r>2?420:260);
h.tinte(r,0);fin();h.calor=0;h.luz=.5;SO.toca('estalla_cristal');h.estalla(1.1);E.papel=1;E.estalla(r,c());E.PA.tira(26,...c(),1.1,['#ffffff','#DFF3FF',RZ[r].cl],{z:1.3});h.est.visible=false;await Q.espera(430);await E.premio(o.ps)};
const cielo=(E)=>{const L=Array.from({length:46},(_,i)=>[(i*.618)%1,((i*.377)%1),.4+((i*7)%5)/5,i]);return (x,t,al)=>{const {W,H,u}=E;x.fillStyle='#fff';for(const [a,b,s,i] of L){const X=a*W,Y=((b+al*.5)%1)*H*.72,z=u*.0045*s*(quieto?1:.7+.5*Math.sin(t*2.2+i));if(i%7==0)OBRA.brillo(x,X,Y,z*3.4,0,'#BFE9FF');else{x.beginPath();x.arc(X,Y,z,0,TAU);x.fill()}}}};

/* 1 · VUELA: lo suelta desde lo más alto. Se parte la piedra, no el huevo. Vuelve y le echa fuego */
ESC.star.vuela=(E,o)=>{const {T}=E,Q=OBRA.toma(E),r=o.r,h=OBRA.cristal(E.mas(HUEVO.diamante(E))),fg=OBRA.chorro(E),C=E.C,V3=(x,y,z)=>new T.Vector3(x,y,z);E.s.add(h.g);h.pie=false;
const pc=()=>E.pc;C.position.set(0,2.7,pc()?9.2:11.6);E.mira.set(0,pc()?1.05:1.5,0);E.fondo('#1c3f86','#0a0f2c');E._fa=E.fondoA;E._fb=E.fondoB;E.papel=.35;
const pi=OBRA.losa(E,2.15,.8,'#574c8c','#2e2654');E.s.add(pi.g);pi.g.position.y=-30;const som=HUEVO.piso(E,-30,.4);
const d=DRAGON.nuevo(E,{ver:false}),es=cielo(E),hu=OBRA.humo(E);d.vuelo={k:0,y:pc()?.36:.3,r:pc()?.19:.17,o:.13};d.boca=.42;
let at_r=0,al=1,vel=0,lleva=true,gi=0,br=0,sopla=0,at=0,cal=0;
/* nubes: tres pasan por detrás del dragón y tres por delante */
const N=[[.1,.3,1,2],[.32,.12,.75,1],[.62,.06,.7,1],[1.02,.5,1.2,3],[.9,.74,.95,2],[.06,.72,1.25,3]],nubes=(x,t,a0,b0)=>{for(const [a,b,s,q] of N.slice(a0,b0)){const X=((a+(quieto?0:t*.007*q)+.15)%1.3)-.15,Y=((b+.3-(1-al)*1.6*q+16)%1.6)-.3;OBRA.nube(x,X*E.W,Y*E.H,E.u*.1*s,al<.5?'#7f9be0':'#e8f0ff',al<.5?'#5c78c4':'#a9c0ee')}};
return {
atras(x,dt,t){const {W,H,u}=E;es(x,t,al);
/* la luna, y los cerros que suben cuando cae */
const lx=W*(pc()?.8:.82),ly=H*(pc()?.2:.17)+al*H*.12,lr=u*.11;x.beginPath();x.arc(lx,ly,lr+u*.008,0,TAU);x.fillStyle=INK;x.fill();x.beginPath();x.arc(lx,ly,lr,0,TAU);x.fillStyle='#FFF0B0';x.fill();x.save();x.clip();x.beginPath();x.arc(lx+lr*.45,ly+lr*.3,lr,0,TAU);x.fillStyle='#F5CF6A';x.fill();x.restore();
nubes(x,t,0,3);if(d.vuelo)d.pinta(x,dt,t);
const ce=pc()?0:-.1;OBRA.cerros(x,W,H*(.72+ce+al*1.1),H*.24,pc()?13:7,1.2,'#22306f',u*.011);OBRA.cerros(x,W,H*(.8+ce+al*1.6),H*.17,pc()?17:9,4,'#161c49',u*.011);
nubes(x,t,3,6);
if(vel>.02){x.fillStyle='#fff';x.globalAlpha=.75*vel;for(let i=0;i<26;i++){const X=(i*.618%1)*W,L=H*(.12+(i%5)*.06),Y=((i*.37+al*7*(1+i%3*.3))%1.3-.15)*H;x.fillRect(X,Y,u*.006*(1+i%3),L)}x.globalAlpha=1}
if(d.ver&&!d.vuelo)d.pinta(x,dt,t);fg.atras(x,dt,FU(at_r))},
cuadro(dt,t){pi.g.position.y=-al*17;som.position.y=pi.g.position.y-.8;
if(lleva&&d.vuelo&&d.vuelo.boca){const [X,Y]=d.vuelo.boca,p=DRAGON.mundo(E,X,Y+E.u*.02,.6);h.g.position.copy(p);h.g.rotation.set(0,t*.6,.35);h.tam=.62}
if(!lleva&&!vel&&!quieto){gi+=dt*.35;h.g.rotation.y=at+Math.sin(gi)*.4}
h.calor+=(cal-h.calor)*Math.min(1,dt*5);},
frente(x,dt,t){const {u}=E;hu.pinta(x,dt);if(sopla){const c=E.px(h.g.position),ra=c[1]-E.px(h.g.position.clone().add(V3(0,1,0)))[1];fg.echa(d.punta(),c,ra,sopla)}fg.frente(x,dt,FU(at_r));
if(br>0){br=Math.max(0,br-dt*1.5);const k=Math.sin(Math.min(1,br)*Math.PI),p=E.px(h.g.position.clone().add(V3(.5,.75,.6)));OBRA.brillo(x,p[0],p[1],u*.13*k,br*2)}},
async corre(){at=0;const c1=E.bucle('fuego'),ca=E.bucle('diamante');c1.vol(0,0);ca.vol(0,0);SO.toca('aleteo');SO.toca('pasada',{pan:[.8,-.8]});E.R.compile(E.s,E.C);
/* cruza el cielo con el huevo en la boca */
const kE=X=>((1.15-X-262*E.u*d.vuelo.r*.0155*.92/E.W)/1.25+.35)/2.15,k0=kE(1.04),k1=kE(.47);E.va(860/(k1-k0)*(1-k0),k=>{if(d.vuelo)d.vuelo.k=mez(k0,1,k)});await Q.va(860,()=>0);SO.toca('escama');d.abre(1,160);
/* cae: el cielo se va para arriba */
const p0=h.g.position.clone(),z0=h.g.rotation.z;lleva=false;E.sac=.25;const y0=d.vuelo.y;
await Q.va(300,k=>{h.g.position.set(p0.x*(1-k*.6),p0.y+Math.sin(k*3.14)*.25,p0.z*(1-k));h.tam=mez(.62,.8,k)});
vel=1;const p1=h.g.position.clone();await Q.va(820,(k,q=1)=>{al=1-q*q*.6-q*.4;if(d.vuelo)d.vuelo.y=y0-k*1.4;h.tam=mez(.8,1.06,q);h.g.position.set(p1.x*(1-q),mez(p1.y,2.6,Math.min(1,q*1.3)),0);if(q>.78)h.g.position.y=mez(2.6,1.166,(q-.78)/.22);h.g.rotation.set(q*TAU*2,0,z0*(1-q))},ent);
/* se parte la piedra. El huevo, ni un rasguño */
vel=0;al=0;d.vuelo=null;h.g.rotation.set(0,0,0);h.g.position.set(0,1.166,0);const P=E.px(V3(0,.1,.9));SO.toca('rebote');SO.toca('cae_cristal');E.sac=1.35;E.gol=1;E.vibra([70,30,40]);E.flash('#fff',.8,260);E.PA.tira(30,...P,1.25,['#6c62a0','#4b4180','#9d93d0'],{z:1.5});hu.tira(18,...P,.95,{pl:.3,r:.075,v:.9,c:'#6f66a6',cl:'#b9b1e4'});
E.va(260,k=>pi.parte(k*1.15-.15*k*k),sal);await Q.va(520,(k)=>h.g.position.y=1.166+Math.abs(Math.sin(Math.min(1,k*1.0)*Math.PI))*.62*(1-k*.2));SO.toca('cristal',{vol:.5,tono:5});E.sac=.25;E.va(260,k=>h.g.position.y=1.166+Math.sin(k*Math.PI)*.13);br=1;await Q.espera(420);
/* vuelve y asoma la cabeza */
const en=()=>E.pc?[E.W/2-E.u*.8,E.H*.225,.2]:[E.u*.1,E.H*.155,.72];Object.assign(d,{x:-E.u*.6,y:E.H*.1,g:.1,ver:true,boca:0});SO.toca('grunido',{vol:.7});d.ir(en(),780,sal);await Q.espera(500);
const TX=[['Ni un rasguño','Es de diamante. Sólo lo abre el fuego del dragón','Echar fuego'],['Está al rojo','Aguanta. Dale otra bocanada','Más fuego'],['Está cantando','Una bocanada más y cede','La última']];
for(let i=0;i<3;i++){await Q.toca(...TX[i]);const a=en();SO.toca('aspira');d.abre(.25,120);await d.ir([a[0]-E.u*.09,a[1]-E.u*.05,a[2]-.12],200,sal);d.ir([a[0]+E.u*.03,a[1]+E.u*.015,a[2]+.03],140,sal);d.abre(1,110);d.bri=1;
at_r=i<2?VA[r][i]:VA[r][1];c1.vol(.55+i*.2,.08);c1.tono&&c1.tono(i*2,.1);sopla=.8+i*.5;E.sac=.5+i*.2;E.vibra(40+i*20);ca.vol(.25+i*.3,.4);ca.tension((i+1)/3);if(i<2&&at_r>(i?VA[r][0]:0))E.subio(at_r);else if(i==0)E.fondo('#5a2413','#0d0714');cal=[.38,.68,1][i];
await Q.va([700,760,1050][i],()=>{E.sac=Math.max(E.sac,.2+i*.12)});if(i==2)E.va(260,k=>h.luz=.45*k);sopla=0;c1.vol(0,.2);d.bri=0;d.abre(i==2?.1:.12,200);d.ir(a,300);await Q.espera(i==2?120:260)}
/* se echa atrás: sabe lo que viene */
d.ir(E.pc?[E.W/2-E.u*.98,E.H*.2,.05]:[-E.u*.05,E.H*.1,.5],420,sua);await cede(E,Q,h,r,o,ca,()=>cal=0)}}};

/* cristales de la cueva, a tinta: una punta con su cara clara y su cara oscura */
const punta=(x,X,Y,w,h,g,c,cl,os)=>{x.save();x.translate(X,Y);x.rotate(g);x.lineJoin='round';const f=(P,k)=>{x.beginPath();P.forEach((p,i)=>x[i?'lineTo':'moveTo'](p[0]*w,-p[1]*h));x.closePath();if(k){x.fillStyle=k;x.fill()}else{x.lineWidth=Math.max(6,w*.14);x.strokeStyle=INK;x.stroke()}};f([[-.5,-.1],[-.5,.78],[-.05,1],[.5,.7],[.5,-.1]]);f([[-.5,-.1],[-.5,.78],[-.05,1],[.5,.7],[.5,-.1]],c);f([[-.5,-.1],[-.5,.78],[-.05,1],[-.18,.72],[-.18,-.1]],cl);f([[.2,-.1],[.2,.66],[-.05,1],[.5,.7],[.5,-.1]],os);x.restore()};

/* 2 · ENROSCA: le pegas y rebota. El dragón lo rodea, lo aprieta y le echa fuego de cerca */
ESC.star.enrosca=(E,o)=>{const {T}=E,Q=OBRA.toma(E),r=o.r,h=OBRA.cristal(E.mas(HUEVO.diamante(E))),fg=OBRA.chorro(E),C=E.C,V3=(x,y,z)=>new T.Vector3(x,y,z),pc=()=>E.pc;E.s.add(h.g);h.pie=true;h.g.position.y=1.1;
C.position.set(0,pc()?4.1:4.7,pc()?8.9:11.2);E.mira.set(0,pc()?1.7:1.8,0);E.fondo('#3a1f6e','#0d0820');E._fa=E.fondoA;E._fb=E.fondoB;E.papel=.35;
const pi=OBRA.losa(E,pc()?3.1:2.6,.55,'#2d2462','#1a1440',12);E.s.add(pi.g);{const a=E.Z.dosMoles((a,b)=>{const z=pc()?2.72:2.28;a.pon(E.Z.G.fino,0,.03,0,{sx:z,sy:z,sz:.7,rx:Math.PI/2,c:'#E3A92C'});for(let i=0;i<10;i++){const q=(i+.5)/10*TAU;b.pon(E.Z.G.kite,Math.sin(q)*z,.05,Math.cos(q)*z,{sx:.16,sy:.2,sz:.5,rx:-Math.PI/2,rz:q,c:'#E41373'})}});a.traverse(o=>o.receiveShadow=true);E.s.add(a)}const Rr=pc()?.37:.31,S=OBRA.serpiente(E,{R:Rr,n:190});S.g.visible=false;
let at=0,ap=0,s=-1,LL=1,sopla=0,cal=0,ti=0,go=0,gx=0,gy=0,va=0,ec=0,te=0;const PU=pc()?[[-.6,.2,1,.34,-.2,1],[-.3,.24,1,.42,.08,1],[.02,.2,1,.36,-.06,1],[.34,.25,1,.46,.1,1],[.62,.2,1,.34,.22,1],[-.96,.33,1,.34,-.1],[-.78,.2,1,.62,.12],[-.56,.12,1,.34,.3],[.97,.36,1,.38,.12],[.8,.21,1,.66,-.1],[.58,.13,1,.34,-.3]]:[[-.45,.17,1,.3,-.14,1],[.1,.2,1,.34,.06,1],[.62,.17,1,.3,.14,1],[-.92,.22,1,.34,-.1],[-.62,.13,1,.24,.16],[.94,.24,1,.36,.12],[.62,.14,1,.25,-.18]];
const atr=()=>S.fin.p.z<-.4&&S.fin.p.x>-1.5&&S.fin.p.x<1.2;
/* el camino: entra por la derecha y por detrás, da la vuelta por delante, vuelve a pasar por detrás, sube y mira al huevo */
const cam=()=>{const ra=mez(pc()?1.95:1.62,.93+Rr*.92,ap),K=[],alt=q=>Rr*(1+2.05*q);K.push([pc()?9:6,Rr,-2.6,0,1,-.3],[pc()?5:3.6,Rr,-2.4,0,1,-.3],[2.6,Rr,-ra-.35,0,1,-.4]);for(let g=-68;g>=-485;g-=32){const a=g*Math.PI/180,q=(-68-g)/360;K.push([Math.cos(a)*ra,alt(Math.max(0,q)),-Math.abs(0)+Math.sin(a)*ra,Math.cos(a)*.85,.75,Math.sin(a)*.85])}
const b=te&&!quieto?az(-.03,.03)*te:0,X=-ec*.75,Y=ec*.3;
if(pc())K.push([-2.55,1.5,-.75,-.8,.6,0],[-3.42+X*.5,2.12,-.25,-1,.2,0],[-3.5+X*.8,2.95+Y,.15,-1,.35,0],[-2.95+X+b,3.4+Y,.45,-.35,1,0],[-2.3+X+b,3.12+Y+b,.65,.3,1,0],[-1.95+X+b,2.82+Y+b,.75,.4,1,0]);
else K.push([-1.75,1.75,-.75,-.8,.6,0],[-2.3+X*.4,2.5,-.3,-1,.2,0],[-2.2+X*.7,3.4+Y,.1,-1,.4,0],[-1.7+X+b,3.95+Y,.35,-.3,1,0],[-1.15+X+b,3.72+Y+b,.5,.5,.9,0],[-.92+X+b,3.42+Y+b,.55,.7,.7,0]);
return OBRA.camino(K)};
return {
atras(x,dt,t){const {W,H,u}=E,su=RZ[at];const Yb=H*(pc()?.62:.54);for(const [a,b,al,w,g,le] of PU)punta(x,W/2+a*W*.5,Yb+(le?0:H*.06),u*w*.5,H*b*(pc()?1.5:1.35),g,...(le?['#33207a','#432b98','#241560']:[at?mezcla('#6b3fd0',su.c):'#6b3fd0',at?su.cl:'#b79bff','#3a1f86']));x.beginPath();x.moveTo(-20,H+20);x.lineTo(-20,Yb);for(let i=0;i<=12;i++)x.lineTo(i/12*W,Yb+H*.035*Math.sin(i*2.1)+H*.02);x.lineTo(W+20,Yb);x.lineTo(W+20,H+20);x.closePath();x.lineWidth=u*.012;x.strokeStyle=INK;x.stroke();x.fillStyle='#150d33';x.fill();if(S.g.visible&&atr())S.pinta(x,t);fg.atras(x,dt,FU(at))},
cuadro(dt,t){if(S.g.visible){if(!quieto)S.fa+=dt*.12;const K=cam();LL=K.TT;const la=pc()?17:14.2;S.pon(K.cuerpo(s<0?LL*va:LL,la,Rr,{m:46,cola:5,f:u=>1+(quieto?0:Math.sin(t*2-u*9)*.025)}))}
h.calor+=(cal-h.calor)*Math.min(1,dt*5);S.foco.value.set(h.g.position.x,1.2,h.g.position.z,h.calor*1.5);ti*=Math.exp(-dt*7);h.g.position.x=quieto?0:Math.sin(t*70)*ti*.07;h.g.rotation.z=quieto?0:Math.sin(t*58)*ti*.05},
frente(x,dt,t){const {u}=E;if(S.g.visible&&!atr()){S.pinta(x,t);if(sopla){const c=E.px(h.g.position.clone().add(V3(0,.05,0))),ra=c[1]-E.px(h.g.position.clone().add(V3(0,1,0)))[1];fg.echa(S.punta,c,ra,sopla)}}fg.frente(x,dt,FU(at));
if(go>0){go=Math.max(0,go-dt*2.6);const k=1-go;OBRA.brillo(x,gx,gy,u*.3*Math.sin(Math.min(1,k*1.25+.12)*Math.PI),k*.7);x.globalAlpha=go;x.lineWidth=u*.02*go;x.strokeStyle='#fff';x.beginPath();x.arc(gx,gy,u*(.1+k*.34),0,TAU);x.stroke();x.globalAlpha=1}},
baja(e){gx=e.clientX;gy=e.clientY},
async corre(){const c1=E.bucle('fuego'),ca=E.bucle('diamante');c1.vol(0,0);ca.vol(.12,.6);S.g.visible=true;S.pon(cam().cuerpo(0,17,Rr,{m:46}));E.R.compile(E.s,E.C);S.g.visible=false;SO.toca('cristal',{vol:.4,tono:7});
h.g.position.y=7;await Q.va(420,k=>h.g.position.y=mez(7,1.1,k),ent);SO.toca('cristal',{vol:.9});SO.toca('rebote',{vol:.6});E.sac=.5;ti=.5;E.PA.tira(12,...E.px(V3(0,.05,.9)),.7,['#5a4aa5','#8f7fe0'],{});await Q.espera(260);
/* le pegas: rebota */
const c=()=>E.px(h.g.position.clone().add(V3(-.2,.25,.8))),R0=u=>{const p=c();if(!gx||Math.hypot(gx-p[0],gy-p[1])>E.u*.24){gx=p[0];gy=p[1]}};gx=0;
await Q.toca('Rómpelo','Toca el huevo con toda tu fuerza','Golpear');R0();go=1;ti=1.3;SO.toca('cristal',{vol:1,tono:-3});SO.toca('rebote');E.sac=.7;E.gol=.7;E.vibra([20,30,20]);E.flash('#dff3ff',.5,220);E.PA.tira(26,gx,gy,1.5,['#FFD84D','#fff','#8DE6FF'],{z:.7});E.dice('Ni una marca','Es de diamante');await Q.espera(620);E.dice('','');
/* entra el dragón y lo rodea */
S.g.visible=true;SO.toca('escama');SO.toca('grunido',{vol:.6});await Q.va(1500,k=>{va=k;if(k>.97)s=0},k=>1-Math.pow(1-k,1.7));s=0;va=1;SO.toca('grunido');
const TX=[['Él sí puede','Toca para que apriete y sople','Apretar'],['Está al rojo','No lo sueltes','Más fuerte'],['Está cantando','Aprieta con todo','Con todo']];
for(let i=0;i<3;i++){await Q.toca(...TX[i]);SO.toca('escama',{tono:i*2});SO.toca('aspira',{vol:.7});const a0=ap,a1=[.45,.78,1][i];S.cab.bri=1;await Q.va(230,k=>{ec=Math.sin(k*1.57)*.45;S.cab.boca=.2*k},sal);E.va(150,k=>{ec=.45*(1-k);S.cab.boca=mez(.2,1,k)},ent);
at=Math.max(at,i<2?VA[r][i]:VA[r][1]);if(i<2&&at>(i?VA[r][0]:0))E.subio(at);else if(!i)E.fondo('#5a2413','#0d0714');E.va(420,k=>ap=mez(a0,a1,k),reb);c1.vol(.6+i*.2,.08);sopla=.8+i*.5;cal=[.38,.68,1][i];ca.vol(.3+i*.3,.3);ca.tension((i+1)/3);E.sac=.5+i*.25;E.vibra(40+i*20);S.cab.tiembla=.4+i*.3;te=i*.4;
await Q.va([680,740,1050][i],()=>{E.sac=Math.max(E.sac,.18+i*.12);h.aplasta(-.02-i*.02)});if(i==2)E.va(260,k=>h.luz=.45*k);sopla=0;c1.vol(0,.2);S.cab.bri=0;S.cab.tiembla=0;E.va(200,k=>S.cab.boca=mez(1,.1,k));await Q.espera(i==2?120:240)}
te=1;E.va(400,k=>ec=k*.8,sua);await cede(E,Q,h,r,o,ca,()=>{cal=0;te=0;SO.toca('grunido',{vol:.5});E.va(420,k=>{ap=mez(1,.12,k);ec=mez(.8,1.25,k)},sal)})}}};
const mezcla=(a,b)=>rgb(mc(hx(a),hx(b),.55));

/* 3 · SOSTIENE: mantienes apretado y el fuego es tuyo. El rojo sube de abajo hacia arriba; si sueltas, se enfría */
const fragua=E=>{const {T,Z}=E,{G,rb,dosMoles,somb,M,basi}=Z,g=new T.Group,la=new T.LatheGeometry([[0,-.62],[.5,-.6],[1.0,-.4],[1.36,-.02],[1.46,.26],[1.34,.28],[1.2,.05],[.8,-.22],[0,-.3]].map(p=>new T.Vector2(...p)),36);
const cu=somb(dosMoles((a,b)=>{b.pon(la,0,0,0,{c:'#2c2540'});a.pon(G.aro,0,.27,0,{sx:1.42,sy:1.42,sz:1.0,rx:Math.PI/2,c:'#E3A92C'});a.pon(G.aro,0,-.42,0,{sx:1.02,sy:1.02,sz:.8,rx:Math.PI/2,c:'#E3A92C'});
/* escamas del dragón alrededor del cuenco */
for(let i=0;i<20;i++){const q=(i+.5)/20*TAU;b.pon(G.kite,Math.sin(q)*1.3,-.1,Math.cos(q)*1.3,{sx:.6,sy:.4,sz:.7,ry:q,rx:-.55,c:i%2?'#29B298':'#1b8a76'})}
b.pon(G.cil,0,-.95,0,{sx:.42,sy:.75,sz:.42,c:'#2c2540'});a.pon(G.aro,0,-.72,0,{sx:.44,sy:.44,sz:.9,rx:Math.PI/2,c:'#E3A92C'});b.pon(G.cil,0,-1.36,0,{sx:.95,sy:.2,sz:.95,c:'#3a3158'});a.pon(G.aro,0,-1.26,0,{sx:.93,sy:.93,sz:.7,rx:Math.PI/2,c:'#E3A92C'})}));OBRA.borde(E,cu,.045);g.add(cu);
const mb=basi('#3a0d08'),br=M(G.cil,mb,0,.02,0,1.2,.06,1.2);g.add(br);const pi=[];for(let i=0;i<11;i++){const q=i*2.4,d=.35+.75*((i*.37)%1),m=basi('#5a140a'),p=M(G.ico1,m,Math.cos(q)*d,.1,Math.sin(q)*d,.2);p.rotation.set(i,i*2,0);pi.push(p);g.add(p)}
return {g,prende(k,t){mb.color.setRGB(.05+k*.95,.004+k*.13,.003);pi.forEach((p,i)=>{const f=cla(k*1.2-(i%4)*.08,0,1)*(quieto?1:.8+.2*Math.sin(t*9+i*2));p.material.color.setRGB(.05+f,.01+f*f*.42,.004+f*f*.05)})}}};
ESC.star.sostiene=(E,o)=>{const {T}=E,Q=OBRA.toma(E),r=o.r,h=OBRA.cristal(E.mas(HUEVO.diamante(E))),C=E.C,V3=(x,y,z)=>new T.Vector3(x,y,z),pc=()=>E.pc;E.s.add(h.g);h.pie=true;const Y0=1.1;h.g.position.y=Y0+.05;
C.position.set(0,pc()?1.9:2.6,pc()?9.4:11.8);E.mira.set(0,pc()?1.0:1.35,0);E.fondo('#33305c','#0b0a18');E._fa=E.fondoA;E._fb=E.fondoB;E.papel=.35;
const fr=fragua(E);E.s.add(fr.g);const pi=OBRA.losa(E,pc()?2.5:2.1,.5,'#4a4378','#282148',21);pi.g.position.y=-1.46;E.s.add(pi.g);const d=DRAGON.nuevo(E,{ver:false,R:E.u*(E.pc?.105:.105)}),A=DRAGON.llamas(E),B=DRAGON.llamas(E),hu=OBRA.humo(E);
let at=0,p=0,ap=false,ra=0,rx=null,fin=false,fu=0,vis=0,hum=0,cal=0,br=0;
const rayo=()=>{const W=E.W,q=E.px(V3(.05,2.35,0)),P=[[Math.min(W*.97,q[0]+E.u*.62),-20]],n=7;for(let i=1;i<n;i++){const k=i/n;P.push([mez(P[0][0],q[0],k)+(i%2?-1:1)*E.u*.085,mez(-20,q[1],k)+(i%2?E.u*.03:-E.u*.03)])}P.push(q);return P};
return {
atras(x,dt,t){const {W,H,u}=E,osc=1-ra*.0;
/* techo de nubes de tormenta y cerros con lava */
OBRA.cerros(x,W,H*(pc()?.78:.66),H*.3,pc()?9:5,2.6,ra>.4?'#5b56a0':'#262148',u*.011);OBRA.cerros(x,W,H*(pc()?.88:.74),H*.2,pc()?13:7,.7,ra>.4?'#3b3672':'#17142f',u*.011);
for(const [a,s,y] of pc()?[[-.02,1.6,0],[.2,1.25,-.03],[.42,1.5,-.045],[.63,1.3,-.03],[.84,1.6,-.02],[1.02,1.4,.01]]:[[-.02,1.7,-.0],[.3,1.4,-.025],[.62,1.6,-.02],[.98,1.7,.0]]){x.save();x.scale(1,-1);OBRA.nube(x,W*a+(quieto?0:Math.sin(t*.3+a*9)*u*.02),-H*(.0+y)+u*.02,u*.115*s,ra>.4?'#8f88d6':'#2f2b58',ra>.4?'#c9c4f5':'#4a4580');x.restore()}
if(rx&&ra>.02){x.lineJoin='miter';x.lineCap='butt';const tz=(w,c)=>{x.beginPath();rx.forEach((q,i)=>x[i?'lineTo':'moveTo'](...q));x.lineWidth=w;x.strokeStyle=c;x.stroke()};x.globalAlpha=Math.min(1,ra*2);tz(u*.085,INK);tz(u*.058,'#FFD84D');tz(u*.024,'#fff');x.globalAlpha=1}
if(d.ver)d.pinta(x,dt,t);B.pinta(x,dt,FU(at))},
cuadro(dt,t){h.nivel.value=fin?1:cla(p,0,.99);h.calor+=(cal-h.calor)*Math.min(1,dt*6);fr.prende(Math.min(1,p*1.1+(ap?.25:0)),t);const k=(ap||fin)&&!quieto?p:0;h.g.position.x=Math.sin(t*61)*k*k*.022;h.g.rotation.y=quieto?0:Math.sin(t*.7)*.3},
frente(x,dt,t){const {u,W,H}=E;hu.pinta(x,dt);if(ap&&!quieto){const q=d.punta(),c=E.px(V3(-1.25,.2,.6)),D=Math.atan2(c[1]-q[1],c[0]-q[0]),di=Math.hypot(c[0]-q[0],c[1]-q[1])/u;A.echa(3,q[0],q[1],D,di*4.4+.5,.22,.052,.27);
/* el cuenco reparte el fuego: por detrás alto, por delante bajito para no tapar */
const n=1+p*2.2;for(let i=0;i<n;i++){const g=az(-1,1),z=E.px(V3(g*1.25,.25,-.3));B.echa(1,z[0],z[1],-1.57+g*.35,1.2+p*1.5,.4,.05+p*.03,.5)}for(const s of [-1,1]){if(Math.random()<.75){const z=E.px(V3(s*az(.85,1.3),.3,.55));A.echa(1,z[0],z[1],-1.57+s*.25,.8+p*.5,.4,.028+p*.014,.34)}}}
A.pinta(x,dt,FU(at));if(br>0){br=Math.max(0,br-dt*1.5);const k=Math.sin(Math.min(1,br)*Math.PI),z=E.px(h.g.position.clone().add(V3(.5,.75,.6)));OBRA.brillo(x,z[0],z[1],u*.13*k,br*2)}},
async corre(){const c1=E.bucle('fuego'),ca=E.bucle('diamante');c1.vol(0,0);ca.vol(0,0);E.R.compile(E.s,E.C);await Q.espera(420);
/* ni un rayo lo raja */
rx=rayo();SO.toca('revienta',{vol:.9});SO.toca('cristal',{vol:1,en:.05});E.flash('#fff',.95,300);E.gol=1;E.sac=1.1;E.vibra([60,30,30]);h.luz=1;h.late(.3);const q=E.px(V3(0,2.3,.4));E.PA.tira(26,...q,1.5,['#FFD84D','#fff','#8DE6FF'],{z:.8});E.va(620,k=>{ra=1-k;h.luz=1-k});E.dice('Ni un rayo','Es de diamante');await Q.espera(700);br=1;SO.toca('cristal',{vol:.4,tono:7});
const en=()=>E.pc?[E.W/2-E.u*.86,E.H*.52,.06]:[E.u*.2,E.H*.2,.78];Object.assign(d,{x:-E.u*.7,y:E.H*(E.pc?.7:.12),g:E.pc?-.3:.6,ver:true});SO.toca('grunido',{vol:.7});d.ir(en(),760,sal);await Q.espera(620);
let sub=0;const LI=[.34,.68],cu=[VA[r][0],VA[r][1]];if(cu[0]){at=cu[0]}let ant=false,ult=0;
await Q.manten('El fuego es tuyo','Mantén apretado. Si sueltas, se enfría','Mantén apretado',3.3,(k,a,dt)=>{p=k;cal=k>0?mez(.34,1,k*k*.6+k*.4):0;if(a!=ant){ant=a;ap=a;if(a){SO.toca('aspira',{vol:.5});E.dice(k<.05?'Sostenlo':'No sueltes','');E.fondo(at?RZ[at].os:'#5a2413','#0d0714')}else{E.dice('Se enfría','Mantén apretado','Mantén apretado');const z=d.punta();hu.tira(5,z[0],z[1],.35,{a:-1.2,ab:.8,r:.03,s:.7,c:'#5d5877',cl:'#a9a4c4'});SO.toca('gota',{vol:.3})}d.abre(a?1:.05,130);d.bri=a?1:0;d.tiembla=0;c1.vol(a?.6+k*.4:0,a?.1:.25)}
if(a){E.sac=Math.max(E.sac,.08+k*.34);d.tiembla=k*.7;c1.vol(.6+k*.4,.1)}ca.vol(k*.95,.1);ca.tension(k);if(sub<2&&k>LI[sub]){const v=cu[sub];sub++;SO.toca('cristal',{vol:.35,tono:sub*3});h.late(.4);if(v>0&&(sub==1?v>0:v>cu[0])){at=v;E.subio(v)}E.dice(sub==1?'Está al rojo':'Está cantando','');E.vibra(40)}},.3);
fin=true;ap=true;p=1;cal=1;E.va(260,k=>h.luz=.45*k);await Q.espera(380);ap=false;c1.vol(0,.2);d.tiembla=0;d.bri=0;d.abre(.08,200);d.ir(E.pc?[E.W/2-E.u*1.05,E.H*.5,-.12]:[E.u*.1,E.H*.165,.55],420,sua);
await cede(E,Q,h,r,o,ca,()=>{cal=0;p=.6})}}};
}

/* cofre.js */
/* COFRE: el tesoro que el dragón cuida. Trae huevos adentro.
   Tres guiones: sigilo, derrite, monedas. Usa OBRA, que está en star.js. */
ESC.cofre={};
{
const ORO='#E3A92C',ORO2='#F6D27A',azr=s=>()=>((s=Math.imul(s^s>>>15,1|s),s=s+Math.imul(s^s>>>7,61|s)^s,(s^s>>>14)>>>0)/4294967296);
/* el perfil aprobado del dragón, hecho escudo */
const trazo=(T,txt,esc,cx,cy)=>{const s=new T.Shape,n=txt.match(/[MQLZ]|-?\d+/g);let i=0,c='';const p=()=>[(+n[i++]-cx)*esc,-(+n[i++]-cy)*esc];while(i<n.length){if(/[MQLZ]/.test(n[i]))c=n[i++];if(c=='Z')break;if(c=='M')s.moveTo(...p());else if(c=='L')s.lineTo(...p());else{const a=p(),b=p();s.quadraticCurveTo(...a,...b)}}return s};
const PSUP='M477,197 Q560,165 630,198 Q668,220 697,249 Q703,225 703,188 Q750,240 757,300 Q758,322 764,331 Q815,376 880,404 Q868,440 854,480 Q770,462 722,424 L664,452 L625,440 Q604,428 585,380 Q582,330 582,285 Q596,254 565,200 Q520,192 477,197Z',PMAN='M612,412 L716,436 Q770,470 848,492 L843,512 Q780,500 719,484 Q690,472 664,480 Q625,472 604,440Z';
let GE=null;const geos=E=>{if(GE)return GE;const {T}=E,ext=(s,d,b,c)=>new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:b>0,bevelSize:b,bevelThickness:b,bevelSegments:2,curveSegments:c||8});
const t=new T.Shape;t.moveTo(0,.5);t.quadraticCurveTo(.5,.46,.5,.05);t.quadraticCurveTo(.46,-.28,0,-.62);t.quadraticCurveTo(-.46,-.28,-.5,.05);t.quadraticCurveTo(-.5,.46,0,.5);
const medio=(a,b,g,w,bi)=>{const s=new T.Shape;s.absellipse(0,0,a,b,0,Math.PI,false);if(g)s.absellipse(0,0,a-g,b-g,Math.PI,0,true);s.closePath();const q=ext(s,w-2*bi,bi,16);q.translate(0,0,-(w-2*bi)/2);q.rotateY(Math.PI/2);return q};
const cab=ext(trazo(T,PSUP,.00205,690,345),.05,.018,8),man=ext(trazo(T,PMAN,.00205,690,345),.05,.018,6);
const mo=new T.LatheGeometry([[0,.032],[.105,.032],[.118,.05],[.155,.05],[.17,.034],[.17,-.034],[.155,-.05],[0,-.05]].map(p=>new T.Vector2(...p)),16);
return GE={teja:ext(t,.1,.05,5),medio,cab,man,mo,moT:new T.CylinderGeometry(.19,.19,.12,14)}};

/* ---- el cofre: madera oscura, herrajes de oro, la tapa con escamas y cresta de dragón ---- */
const AN=3,PR=1.9,AL=1.3;
const cofre=(E,o={})=>{const {T,Z}=E,{G,rb,dosMoles,somb,M,basi}=Z,g=new T.Group,Q=geos(E),R=azr(5),mad=['#4a2230','#582a38','#411d2b','#51263a'];
const cu=somb(dosMoles((a,b)=>{for(let i=0;i<4;i++){const y=.26+i*.285;for(const s of [1,-1])b.pon(rb(2.86,.275,.16,.035),0,y,s*.84,{c:mad[(i+(s>0?0:2))%4]});for(const s of [1,-1])b.pon(rb(.16,.275,1.6,.035),s*1.37,y,0,{c:mad[(i+1)%4]})}
b.pon(G.caja,0,.12,0,{sx:2.7,sy:.1,sz:1.6,c:'#1d0d14'});
/* marcos, esquineros y bandas */
for(const [y,h,q] of [[.11,.22,.06],[1.24,.17,.04]]){for(const s of [1,-1]){a.pon(rb(AN+q*2,h,.2,.045),0,y,s*(.88+q*.5),{c:ORO});a.pon(rb(.2,h,PR,.045),s*(1.42+q*.5),y,0,{c:ORO})}}
for(const x of [-1,1])for(const z of [-1,1]){a.pon(rb(.3,1.22,.3,.06),x*1.38,.68,z*.83,{c:ORO});for(let i=0;i<3;i++)a.pon(G.bol,x*1.4,.4+i*.29,z*1.0,{s:.05,c:ORO2});b.pon(G.bola,x*1.36,.02,z*.8,{sx:.2,sy:.14,sz:.2,c:'#2a141c'})}
for(const x of [-.88,.88]){a.pon(rb(.26,1.14,.09,.03),x,.68,.94,{c:ORO});for(const y of [.36,.62,.86])a.pon(G.bol,x,y,.99,{s:.045,c:ORO2})}
/* escudos de escama a los lados del candado y las manijas */
for(const s of [1,-1]){a.pon(G.aro,s*1.56,.66,0,{sx:.27,sy:.27,sz:1.1,ry:Math.PI/2,c:ORO2});a.pon(rb(.14,.2,.34,.04),s*1.5,.92,0,{c:ORO})}}));OBRA.borde(E,cu,.034);g.add(cu);
/* lo de adentro: monedas y luz */
const den=somb(dosMoles((a,b)=>{b.pon(G.caja,0,.62,0,{sx:2.62,sy:.9,sz:1.52,c:'#7a4c08'});for(let i=0;i<86;i++){const x=(R()-.5)*2.4,z=(R()-.5)*1.34,h=1.06+.2*Math.cos(x*1.1)*Math.cos(z*1.6);a.pon(G.cil8,x,h+R()*.07,z,{sx:.17,sy:.045,sz:.17,rx:(R()-.5)*1.3,rz:(R()-.5)*1.3,c:i%3?ORO:ORO2})}}));g.add(den);den.visible=false;
const mL=basi('#ffcf4a',{transparent:true,opacity:0,fog:false,side:T.DoubleSide}),luz=M(G.caja,mL,0,1.0,0,2.62,.5,1.52);g.add(luz);luz.visible=false;
/* la tapa, colgada de su bisagra de atrás */
const ta=new T.Group;ta.position.set(0,AL+.03,-.95);g.add(ta);const cas=Q.medio(.93,.76,.12,2.86,.02),ba=Q.medio(1.0,.84,.16,.27,.03),ca=Q.medio(1.0,.84,.17,.2,.03),pu=Q.medio(.9,.73,0,.1,.01);
const tm=somb(dosMoles((a,b)=>{b.pon(cas,0,0,.95,{c:'#0c4438'});for(const s of [1,-1]){b.pon(pu,s*1.36,0,.95,{c:mad[1]});a.pon(ca,s*1.44,0,.95,{c:ORO});a.pon(ba,s*.88,0,.95,{c:ORO});for(const f of [.35,.8,1.25,1.7])a.pon(G.bol,s*.88,Math.sin(f)*.86,.95+Math.cos(f)*1.02,{s:.05,c:ORO2})}
/* escamas como tejas, del filo a la cresta */
for(let j=0;j<6;j++){const f=.13+j*.3,y=Math.sin(f)*.78,z=.95+Math.cos(f)*.95,fi=Math.atan2(Math.sin(f)/.78,Math.cos(f)/.95);for(let i=0;i<9;i++){const x=-1.36+(i+(j%2?.5:0))*.34;if(x>1.4)continue;b.pon(Q.teja,x,y,z,{sx:.37,sy:.44,sz:.55,rx:-fi+.16,c:['#07463a','#05352c','#0a5145','#063d33'][(i*3+j)%4]})}}
/* la cresta */
for(let i=0;i<7;i++){const x=(i-3)*.4;b.pon(G.kite,x,.97,.88,{sx:.34,sy:.36,sz:.9,rz:Math.PI+.0,rx:.12,c:'#E41373'})}
a.pon(rb(AN+.1,.16,.2,.045),0,.05,1.86,{c:ORO});for(const s of [1,-1])a.pon(rb(.2,.16,PR,.045),s*1.45,.05,.95,{c:ORO});a.pon(rb(.46,.42,.1,.03),0,.2,1.93,{c:ORO2})}));OBRA.borde(E,tm,.034);ta.add(tm);
/* los dos seguros de los lados: placa de oro con una gema que se prende */
const gema=(P,x,y,z,s)=>{const m=new T.MeshStandardMaterial({color:Z.lin('#4b4560'),roughness:.15,metalness:.2,envMap:Z.amb,emissive:'#000000'}),q=M(G.ico1,m,x,y,z,s,s*1.15,s*.7);const t=new T.Mesh(G.ico1,OBRA.tinta(E,.2));q.add(t);P.add(q);return {m,q,prende(c){m.color.copy(Z.lin(c));m.emissive.copy(Z.lin(c)).multiplyScalar(.6)}}};
const seg=[-.88,.88].map(x=>{const p=new T.Group;p.position.set(x,1.0,1.03);const q=somb(dosMoles((a,b)=>{a.pon(rb(.42,.74,.12,.05),0,.27,0,{c:ORO2});a.pon(rb(.52,.2,.17,.05),0,-.06,0,{c:ORO});a.pon(rb(.3,.16,.17,.04),0,.6,.02,{c:ORO});b.pon(rb(.32,.6,.05,.02),0,.27,-.06,{c:'#5a2a10'})}));OBRA.borde(E,q,.03);p.add(q);const ge=gema(g,x,1.25,1.03,.12);g.add(p);return {p,ge,abre:ms=>E.va(ms||320,k=>p.rotation.x=k*2.98,bota)}});
/* el candado: escudo con el perfil del dragón */
const can=new T.Group;can.position.set(0,.93,1.17);const cm=somb(dosMoles((a,b)=>{a.pon(G.aro,0,.52,-.06,{sx:.33,sy:.36,sz:1.5,c:'#c9d2e0'});a.pon(G.esc,0,0,0,{sx:.72,sy:.66,sz:1.1,c:ORO});b.pon(G.escF,0,0,0,{sx:.74,sy:.68,sz:1,c:'#0f4a3f'});a.pon(Q.cab,-.03,.03,.07,{c:ORO2});a.pon(Q.man,-.03,.03,.07,{c:ORO2})}));can.add(cm);OBRA.borde(E,cm,.034);const ojo=gema(can,-.05,.08,.17,.055);ojo.prende('#E41373');g.add(can);
E.s.add(g);let ap=0;const H={g,ta,seg,can,cm,ojo,den,luz,mL,cu,sac:0,ap:0,
/* se abre de golpe: la tapa rebota atrás */
abre(ms){den.visible=luz.visible=true;SO.toca('tapa');return E.va(ms||520,k=>{H.ap=k},reb)},
vive(dt,t){ta.rotation.x=-H.ap*1.95;H.sac*=Math.exp(-dt*6);const q=quieto?0:H.sac;g.rotation.z=Math.sin(t*46)*q*.035;g.rotation.x=(H.incl||0)+Math.sin(t*39)*q*.012;mL.opacity=Math.min(.92,H.ap*.75);mL.color.copy(Z.lin(H.col||'#ffcf4a')).multiplyScalar(1.1);E.L.p.color.copy(mL.color);E.L.p.intensity=H.ap*1.1},
boca:()=>new T.Vector3(g.position.x,g.position.y+1.35,g.position.z)};E.mas(H);return H};
/* metal que se derrite: se pone al rojo, se estira y gotea */
const fundible=(E,g)=>{const u={ca:{value:0},me:{value:0}},T=E.T,cl=new Map;g.traverse(o=>{if(!o.isMesh)return;const ti=o.material.side==T.BackSide;let m=cl.get(o.material);if(!m){m=ti?OBRA.tinta(E,.034):o.material.clone();const f=ti?m.onBeforeCompile:null;m.onBeforeCompile=s=>{f&&f(s);s.uniforms.uCa=u.ca;s.uniforms.uMe=u.me;s.vertexShader='uniform float uMe;varying float vYy;\n'+s.vertexShader.replace('#include <project_vertex>','float ba=smoothstep(.75,-.75,transformed.y);transformed.y-=uMe*ba*(.16+.36*pow(.5+.5*sin(transformed.x*8.5+1.),2.));transformed.x*=1.+uMe*ba*.16;transformed.z*=1.-uMe*.25;vYy=transformed.y;\n#include <project_vertex>');if(!ti)s.fragmentShader='uniform float uCa;varying float vYy;\n'+s.fragmentShader.replace('#include <dithering_fragment>','float ll=dot(gl_FragColor.rgb,vec3(.33));vec3 bra=uCa<.5?mix(vec3(.6,.03,.02),vec3(1.,.3,.03),uCa*2.):mix(vec3(1.,.3,.03),vec3(1.,.92,.55),uCa*2.-1.);gl_FragColor.rgb=mix(gl_FragColor.rgb,min(vec3(1.),bra*(.8+ll*.5)),smoothstep(0.,.35,uCa)*.9);\n#include <dithering_fragment>')};m.customProgramCacheKey=()=>'obra-funde'+ti;cl.set(o.material,m)}o.material=m});return u};

/* ---- monedas: muchas en una sola llamada, con tinta ---- */
const tapaSuelo=E=>{const m=new E.T.Mesh(new E.T.PlaneGeometry(60,40),new E.T.MeshBasicMaterial({colorWrite:false}));m.rotation.x=-Math.PI/2;m.position.set(0,-.05,0);m.renderOrder=-5;E.s.add(m)};
const oro=(E,n)=>{const {T,Z}=E,Q=geos(E),m=new T.MeshStandardMaterial({color:'#ffffff',metalness:1,roughness:.34,envMap:Z.amb,envMapIntensity:1.05,emissive:Z.lin('#7a4a00'),emissiveIntensity:.35}),a=new T.InstancedMesh(Q.mo,m,n),b=new T.InstancedMesh(Q.moT,new T.MeshBasicMaterial({color:'#0b0a0d',side:T.BackSide}),n),g=new T.Group,M4=new T.Matrix4,q=new T.Quaternion,e=new T.Euler,p=new T.Vector3,s=new T.Vector3,D=Array.from({length:n},()=>({x:0,y:-50,z:0,a:0,b:0,c:0,s:0}));a.castShadow=a.receiveShadow=true;a.frustumCulled=b.frustumCulled=false;for(let i=0;i<n;i++){a.setColorAt(i,Z.lin(['#F2B52E','#E39A1C','#FFD766','#EDB03A'][i%4]));M4.makeScale(0,0,0);a.setMatrixAt(i,M4);b.setMatrixAt(i,M4)}g.add(b,a);E.s.add(g);
const O={g,D,n,sig:0,vu:[],toca:true,suelo:()=>0,pone(i,x,y,z,rx,ry,rz,s){Object.assign(D[i],{x,y,z,a:rx,b:ry,c:rz,s:s==null?1:s});O.toca=true},
/* saltan desde un punto y vuelven a caer; las últimas `libres` se reciclan */
libres:n,salta(k,x,y,z,f,o={}){if(quieto)return;for(let j=0;j<k;j++){const i=n-1-(O.sig++%O.libres),w=az(0,TAU),r=az(.35,1)*f*(o.ab||.55);const d=D[i];Object.assign(d,{x:x+az(-1,1)*(o.an||.4),y:y+az(-.1,.2),z:z+az(-.4,.4),a:az(0,6),b:az(0,6),c:az(0,6),s:az(.85,1.1)});O.vu=O.vu.filter(v=>v.i!=i);O.vu.push({i,vx:Math.cos(w)*r+(o.vx||0),vy:f*az(.75,1.35),vz:Math.sin(w)*r*.6+(o.vz||.4),w1:az(-9,9),w2:az(-9,9),n:0})}O.toca=true},
vive(dt){for(let j=O.vu.length-1;j>=0;j--){const v=O.vu[j],d=D[v.i];v.vy-=12*dt;d.x+=v.vx*dt;d.y+=v.vy*dt;d.z+=v.vz*dt;d.a+=v.w1*dt;d.c+=v.w2*dt;const s=O.suelo(d.x,d.z)+.06;if(d.y<s&&v.vy<0){d.y=s;if(v.n++>1){d.a=az(-.25,.25);d.c=az(-.25,.25);O.vu.splice(j,1);continue}v.vy*=-.34;v.vx*=.55;v.vz*=.55;v.w1*=.4;v.w2*=.4}O.toca=true}
if(!O.toca)return;O.toca=false;for(let i=0;i<n;i++){const d=D[i];M4.compose(p.set(d.x,d.y,d.z),q.setFromEuler(e.set(d.a,d.b,d.c)),s.set(d.s,d.s,d.s));a.setMatrixAt(i,M4);b.setMatrixAt(i,M4)}a.instanceMatrix.needsUpdate=b.instanceMatrix.needsUpdate=true}};return E.mas(O)};
/* monedas tiradas alrededor del cofre */
const riega=(O,k,R,rx0,rz0,rx1,rz1,y)=>{for(let i=0;i<k;i++){const a=R()*TAU,r=Math.pow(R(),.7),x=Math.cos(a)*mez(rx0,rx1,r),z=Math.sin(a)*mez(rz0,rz1,r),pi=R()<.4?R()*.16:0;O.pone(i,x,(y||0)+.05+pi,z,(R()-.5)*(pi?1.1:.12),R()*6,(R()-.5)*(pi?1.1:.12),.9+R()*.25)}};

/* cerros de oro al fondo, con destellos */
const tesoro=(x,E,t,Y,c1,c2,se)=>{const {W,H,u}=E,lo=(y,al,n,s,c)=>{x.beginPath();x.moveTo(-20,H+20);x.lineTo(-20,y);for(let i=0;i<n;i++){const w=W*1.1/n,X=-W*.05+i*w,h=al*(.55+.45*Math.abs(Math.sin(i*2.1+s)));x.quadraticCurveTo(X+w/2,y-h*2,X+w,y)}x.lineTo(W+20,H+20);x.closePath();x.lineWidth=u*.012;x.strokeStyle=INK;x.lineJoin='round';x.stroke();x.fillStyle=c;x.fill()};lo(Y-H*.05,H*.13,E.pc?5:3,se,c1);lo(Y+H*.03,H*.09,E.pc?7:4,se+2,c2);for(let i=0;i<9;i++){const k=quieto?.5:Math.max(0,Math.sin(t*1.3+i*2.4));OBRA.brillo(x,((i*.618+.07)%1)*W,Y-H*(.02+.07*((i*.37)%1)),u*.022*k*k,t*.2,'#FFE9A0')}};

/* ---- el final de los tres: saltan los huevos, se abren en cadena del peor al mejor, y el mejor se lleva las chispas ---- */
const preparaH=(E,o)=>{const ps=[...o.ps].sort((a,b)=>a.r-b.r),L=ps.map(p=>{const h=E.mas(HUEVO.escamas(E,p.r));h.g.visible=false;h.g.position.set(0,-20,0);E.s.add(h.g);return {h,p,gi:az(0,6),fl:0}});return {L,ps}};
const reparte=async(E,Q,o,K,co,P,X={})=>{const T=E.T,V=(x,y,z)=>new T.Vector3(x,y,z),{L,ps}=P,m=L.length-1,pc=E.pc,b0=co.boca(),es=pc?.52:.4,Yb=X.y||(pc?3.4:4.3);
/* las chispas que deja cada huevo: ESC las dibuja con P.pinta */
P.ch=[];P.vivos=1;const lugar=i=>{const q=m>1?i/(m-1)*2-1:0,an=pc?(m>3?2.55:2.0):(m>3?1.8:1.45);return V(b0.x+(pc?X.x||0:Math.sign(X.x||0)*.2)+q*an,Yb-Math.abs(q)*(pc?.42:.6),1.0)};
for(let i=0;i<m;i++){const e=L[i],h=e.h,z=lugar(i);h.g.visible=true;h.g.scale.setScalar(.1);SO.toca('rebote',{vol:.6,tono:i*2});if(X.salta)X.salta(i,m);E.va(560,k=>{const s=sal(k);h.g.position.set(mez(b0.x,z.x,s),mez(b0.y,z.y,s)+Math.sin(k*Math.PI)*.7,mez(b0.z,z.z,s));h.g.scale.setScalar(mez(.16,es,Math.min(1,k*1.6)));h.g.rotation.z=(1-k)*(i%2?3:-3);if(X.calor){h.calor=1-k*.55;h.luz=.5}if(k>=1)e.fl=1});await Q.espera(130)}
await Q.espera(X.pausa||520);if(X.dice){E.dice(...X.dice);await Q.va(700,k=>{for(const e of L)if(e.fl){e.h.calor=.45*(1-k);e.h.luz=.5*(1-k)}});E.dice('','')}
for(let i=0;i<m;i++){const e=L[i],h=e.h,z=RZ[e.p.r];SO.toca('cascara',{tono:i*2});h.raja(.85);h.luz=.8;await Q.espera(150);const c=E.px(h.g.position);h.estalla(.75);SO.toca('revienta',{tono:i*2,vol:.8});E.sac=.3+i*.08;E.gol=.5;E.vibra(25);E.flash(z.c,.28,240);E.PA.tira(24,...c,1.0,[z.c,z.cl,'#fff'],{});P.ch.push({v:h.g.position.clone(),c:z.c,cl:z.cl,t:0,k:0});E.va(900,()=>0).then(()=>{if(Q.vivo())E.fuera(h)});await Q.espera(i==m-1?320:200)}
/* falta uno: silencio, tiembla el cofre, y sale el mejor */
const e=L[m],h=e.h,z=RZ[o.r];E.fondo('#0b0812','#050409');E.papel=.12;await Q.espera(quieto?0:260);co.sac=1;SO.toca('late');E.sac=.3;await Q.espera(300);co.sac=1.4;SO.toca('late',{tono:3});E.sac=.45;co.col=z.c;E.fondo(z.os,'#08060d');await Q.espera(260);
h.g.visible=true;if(X.aparta)X.aparta();const es2=pc?.92:.85,y2=X.y2||(pc?2.95:3.35),_=0;SO.toca('aspira',{v:2});h.luz=.35;E.PA.tira(18,...E.px(b0),1.1,[z.c,z.cl,'#FFD84D'],{a:-1.57,ab:1.1});
await Q.va(820,k=>{h.g.position.set(b0.x+(pc?X.x2||0:0)*k,mez(b0.y-.4,y2,k),mez(0,1.5,k));h.g.scale.setScalar(mez(.3,es2,k));h.g.rotation.y=(1-k)*7;for(const c of P.ch)c.k=k*k},sal);P.ch=[];P.meta=null;SO.toca('sube',{tono:o.r*2});h.late(1);h.raja(.4);h.luz=.6;E.sac=.4;E.flash(z.c,.3,240);await Q.espera(300);SO.toca('late',{tono:5});h.late(1.2);h.raja(.8);h.luz=1;E.sac=.5;await Q.espera(o.r>2?430:280);
h.estalla(1);E.papel=1;E.estalla(o.r,E.px(h.g.position));if(X.fin)X.fin();await Q.espera(430);await E.premio(ps)};
/* mueve los huevos que esperan en el aire y dibuja sus chispas */
const vuelan=(E,P,dt,t)=>{for(const e of P.L){if(e.fl&&e.h.vivo&&!quieto){e.h.g.rotation.y=Math.sin(t*1.4+e.gi)*.4;e.h.g.rotation.z=Math.sin(t*2.1+e.gi)*.05}}};
const chispas=(E,P,x,t)=>{if(!P.ch||!P.ch.length)return;const m=E.px(P.L[P.L.length-1].h.g.position);for(const c of P.ch){const a=E.px(c.v),k=c.k,w=quieto?0:Math.sin(t*3+a[0])*E.u*.008,X=mez(a[0],m[0],k),Y=mez(a[1]+w,m[1],k)-Math.sin(k*3.14)*E.u*.12;OBRA.brillo(x,X,Y,E.u*.055*(1-k*.6),t*1.2,c.cl);x.fillStyle=c.c;x.beginPath();x.arc(X,Y,E.u*.013*(1-k*.6),0,TAU);x.fill()}};
/* la luz que sale del cofre abierto: rayos planos, nada de neblina */
const luzCofre=(E,co,x,t,c)=>{if(co.ap<.05)return;const p=E.px(co.boca());OBRA.rayos(x,E,p[0],p[1]-E.u*.02,9,-1.57,2.5,quieto?0:t*.8,c||'#FFD84D',.32*Math.min(1,co.ap))};

/* 1 · SIGILO: duerme encima. Tres seguros, uno por toque, y en el tercero se despierta */
ESC.cofre.sigilo=(E,o)=>{const {T}=E,Q=OBRA.toma(E),r=o.r,C=E.C,pc=()=>E.pc,V3=(x,y,z)=>new T.Vector3(x,y,z);C.position.set(0,pc()?3.7:4.6,pc()?10:14.2);E.mira.set(0,pc()?1.95:2.35,0);E.fondo('#173a55','#080d18');E._fa=E.fondoA;E._fb=E.fondoB;E.papel=.35;
const co=cofre(E),P=preparaH(E,o),O=oro(E,170);O.libres=60;riega(O,110,azr(3),1.9,1.35,pc()?4.6:3.0,2.5);HUEVO.piso(E,0,.5);
const Rr=pc()?.42:.4,S=OBRA.serpiente(E,{R:Rr,n:190}),hu=OBRA.humo(E);S.cab.cierra=1;S.cab.parpa=false;S.lado=-1;let al=0,re=0,rt=0,mu=0,zz=0,ru=0;
const HY=pc()?0:.35,cam=()=>{const m=(a,b)=>a.map((v,i)=>mez(v,b[i],al)),R1=Rr*.96,w=mu*.12;return OBRA.camino([[-.35,.16,2.45,0,1,.2],[-1.2,.26,2.35,0,1,.2],[-2.15-w,R1,1.75,-.5,1,.2],[-2.55-w,R1,.5,-.8,.8,0],[-2.35,R1,-1.0,-.7,.8,-.4],[-1.1,R1,-1.85,0,1,-.6],[.6,R1,-1.95,0,1,-.6],
m([2.0,R1+.1,-1.6,.5,.9,-.5],[2.1,R1,-1.55,.5,.9,-.5]),m([2.62+w,1.05,-.85,1,.4,-.2],[2.95,1.05,-.75,1,.2,0]),m([2.5+w,1.92,-.25,.8,.8,0],[3.2+rt*(HY?0:.1),2.1,-.1,1,.2,0]),m([1.75,2.47+re*.6,.15,.2,1,0],[3.05+rt*(HY?-.1:.4),3.0+HY*.6+rt*HY*4,.3,.9,.6,0]),m([.95,2.44+re,.4,0,1,0],[2.45+rt*(HY?-.2:.8),3.42+HY+rt*HY*5.2,.5,.2,1,0]),m([.45,2.38+re,.45,0,1,0],[1.8+rt*(HY?-.1:.8),3.22+HY+re+rt*HY*4.8,.6,-.3,1,0])])};
const cu=[VA[r][0],VA[r][1]];
return {
atras(x,dt,t){tesoro(x,E,t,E.H*(pc()?.56:.52),'#5c4210','#3a2a0c',1);luzCofre(E,co,x,t,co.col)},
cuadro(dt,t){const v=quieto?0:Math.sin(t*(al>.5?2.2:1.25));re=v*.035;const K=cam();S.pon(K.cuerpo(K.TT,K.TT,Rr,{m:44,cola:4,f:u=>1+v*.045*Math.sin(u*5)}));if(!quieto&&mu)S.fa+=dt*mu*.5;S.cab.g=al<.5?-.08+v*.03:0;vuelan(E,P,dt,t);
/* resopla dormido */
if(!quieto&&al<.1&&S.nariz){zz+=dt;if(zz>2.5&&v>.6){zz=0;hu.tira(4,S.nariz[0],S.nariz[1],.16,{a:Math.PI+.5,ab:.7,r:.02,s:.35,v:1.1,c:'#6f8ba0',cl:'#c4d6e2'})}}},
frente(x,dt,t){S.pinta(x,t);hu.pinta(x,dt);chispas(E,P,x,t);if(ru>0){ru-=dt;const [a,b]=S.punta,u=E.u;x.strokeStyle=INK;x.lineCap='round';for(let i=0;i<3;i++){const k=((t*2.2+i/3)%1),q=u*(.08+k*.34);x.globalAlpha=(1-k)*Math.min(1,ru*3);for(const [w,c] of [[u*.03*(1-k)+4,INK],[u*.018*(1-k)+1,'#fff']]){x.lineWidth=w;x.strokeStyle=c;x.beginPath();x.arc(a+u*.05,b-u*.02,q,Math.PI-.62,Math.PI+.62);x.stroke()}}x.globalAlpha=1}},
async corre(){E.R.compile(E.s,E.C);const rp=E.bucle('respira');rp.vol(.7,.4);
co.g.scale.setScalar(1);C.position.z+=2.4;const cz=C.position.z;await Q.va(900,k=>C.position.z=cz-2.4*k,sua);
const TX=[['Está dormido','Suelta los tres seguros sin despertarlo','Soltar el primero'],['Sigue dormido','Despacio. Faltan dos','Soltar el segundo'],['Casi','Queda el candado','Soltar el candado']];
await Q.toca(...TX[0]);co.seg[0].ge.prende(RZ[cu[0]].c);SO.toca('seguro1');E.vibra(18);co.sac=.35;await co.seg[0].abre(340);O.salta(3,-1.4,.9,1.2,1.8);SO.toca('moneda',{vol:.6});
/* se acomoda y gruñe */
if(cu[0])E.subio(cu[0]);SO.toca('grunido',{vol:.45});await Q.va(720,k=>{mu=Math.sin(k*Math.PI)},sua);mu=0;await Q.espera(120);
await Q.toca(...TX[1]);co.seg[1].ge.prende(RZ[cu[1]].c);SO.toca('seguro2');E.vibra(18);co.sac=.4;await co.seg[1].abre(340);O.salta(5,1.4,.9,1.2,2);SO.toca('monedas',{vol:.4});
/* entreabre un ojo: todo se queda quieto */
rp.vol(0,.05);E.fondo('#0a1420','#04060b');E.papel=.05;await Q.va(260,k=>S.cab.cierra=1-k*.45);SO.toca('late',{vol:.7});await Q.espera(430);S.cab.bri=.15;SO.toca('late',{vol:.7});await Q.espera(430);await Q.va(420,k=>S.cab.cierra=.55+k*.45,sua);S.cab.bri=0;rp.vol(.7,.3);if(cu[1]>cu[0])E.subio(cu[1]);else E.fondo(cu[1]?RZ[cu[1]].os:'#173a55','#080d18');E.papel=.35;await Q.espera(160);
await Q.toca(...TX[2]);SO.toca('seguro3');E.vibra(30);co.sac=.5;const y0=co.can.position.y;await Q.va(420,k=>{co.can.position.y=mez(y0,.36,bota(k));co.can.position.z=1.17+k*.75;co.can.rotation.x=-k*1.25;co.can.rotation.z=k*.25});SO.toca('candado');O.salta(6,.1,.3,1.9,2.2);
/* silencio… y despierta */
rp.para(.05);E.fondo('#05080d','#030407');E.papel=0;await Q.espera(quieto?0:480);S.cab.cierra=0;S.cab.bri=1;SO.toca('late',{vol:1});await Q.espera(330);
E.papel=.6;E.fondo(cu[1]?RZ[cu[1]].os:'#7a1840','#120610');E.va(420,k=>al=k,reb);E.va(140,k=>S.cab.boca=k);await Q.espera(170);SO.toca('ruge');ru=.95;E.sac=1.3;E.vibra([120,40,90]);S.cab.tiembla=.7;E.flash('#fff',.35,260);await Q.va(420,()=>{E.sac=Math.max(E.sac,.7)});
co.abre(560);E.sac=1.1;E.gol=.8;O.salta(34,0,1.5,.2,5.2,{an:1});SO.toca('monedas');await Q.espera(260);S.cab.tiembla=0;S.cab.bri=0;E.va(420,k=>{S.cab.boca=1-k*.92;rt=k},sua);
await reparte(E,Q,o,null,co,P,{x:-1.1,x2:-.5})}}};

/* 2 · DERRITE: lo despiertas tú, y él mismo se come el candado con su fuego. A sus huevos no les pasa nada */
ESC.cofre.derrite=(E,o)=>{const {T}=E,Q=OBRA.toma(E),r=o.r,C=E.C,pc=()=>E.pc,V3=(x,y,z)=>new T.Vector3(x,y,z);C.position.set(0,pc()?3.5:4.6,pc()?9.6:14);E.mira.set(0,pc()?1.85:2.3,0);E.fondo('#4a1622','#10060b');E._fa=E.fondoA;E._fb=E.fondoB;E.papel=.35;
const co=cofre(E),P=preparaH(E,o),O=oro(E,160);O.libres=60;riega(O,100,azr(9),1.9,1.35,pc()?4.6:3.0,2.4);HUEVO.piso(E,0,.5);for(const q of co.seg)q.p.visible=false;const fu=fundible(E,co.cm);
const Rr=pc()?.42:.38,S=OBRA.serpiente(E,{R:Rr,n:190}),hu=OBRA.humo(E),fg=OBRA.chorro(E),LL=DRAGON.llamas(E);S.cab.cierra=1;S.cab.parpa=false;S.lado=1;let al=0,ec=0,rt=0,re=0,sopla=0,den=0,at=0,cae=0,zz=0,gt=0,te=0,toc=0;const cu=[VA[r][0],VA[r][1]],go=[];
const PZ=pc()?[[[-3.35,.5,-.35,-.6,.9,0],[-3.35,.95,-.6,-.8,.7,0]],[[-3.78,.5,.75,-.7,.9,.2],[-3.9,1.95,-.05,-1,.35,0]],[[-3.7,.56,1.6,-.2,1,.2],[-3.65,2.9,.4,-.8,.8,0]],[[-3.12,.6,1.82,0,1,0],[-2.95,3.2,.75,0,1,0]],[[-2.6,.6,1.87,0,1,0],[-2.35,2.92,.9,.5,1,0]]]
:[[[-2.55,.45,-.35,-.6,.9,0],[-2.45,1.2,-.7,-.8,.7,0]],[[-2.95,.45,.7,-.7,.9,.2],[-2.95,2.5,-.1,-1,.35,0]],[[-2.65,.48,1.6,-.2,1,.2],[-2.75,3.55,.4,-.8,.8,0]],[[-2.1,.48,2.0,0,1,0],[-2.12,3.95,.7,0,1,0]],[[-1.65,.44,2.1,0,1,0],[-1.6,3.62,.85,.6,.9,0]]];
const cam=()=>{const xb=pc()?2.6:2.35,b=te&&!quieto?az(-.025,.025)*te:0;return OBRA.camino([[1.2,.16,2.3,0,1,.2],[1.95,.26,2.05,.3,1,.2],[xb,Rr,1.1,.8,.8,.2],[xb+.05,Rr,-.4,.8,.8,0],[1.8,Rr,-1.6,.4,.9,-.5],[.2,Rr,-1.98,0,1,-.6],[-1.3,Rr,-1.8,-.2,1,-.6],[pc()?-2.5:-2.0,Rr*mez(1,1.25,al),-1.2,-.5,.9,-.4],...PZ.map(([a,q],i)=>{const k=i/4;return a.map((v,j)=>mez(v,q[j],al)+(j==0?(-ec*.35-rt*(pc()?1.05:.3))*k*al+(i>2?b:0):j==1?(re*k+ec*.12*k*al+(pc()?0:rt*1.65*Math.min(1,k*1.35))):0))})])};
const pc1=()=>E.px(co.can.getWorldPosition(V3(0,0,0)).add(V3(0,-.05,.25)));
return {
atras(x,dt,t){tesoro(x,E,t,E.H*(pc()?.56:.52),'#6b3a12','#451f0c',3);luzCofre(E,co,x,t,co.col||'#FF9A3C');fg.atras(x,dt,at?{c:RZ[at].c,cl:RZ[at].cl}:null)},
cuadro(dt,t){const v=quieto?0:Math.sin(t*(al>.5?2:1.25));re=v*.03;const K=cam();S.pon(K.cuerpo(K.TT,K.TT,Rr,{m:44,cola:4,f:u=>1+v*.04*Math.sin(u*5)}));S.foco.value.set(0,1,1.4,fu.ca.value*1.1*(cae<1?1:.3));vuelan(E,P,dt,t);
if(!quieto&&al<.1&&S.nariz){zz+=dt;if(zz>2.2&&v>.5){zz=0;hu.tira(4,S.nariz[0],S.nariz[1],.16,{a:-.5,ab:.7,r:.02,s:.35,v:1.1,c:'#7d5a63',cl:'#d8bcc3'})}}
/* gotas de metal */
if(fu.me.value>.12&&cae<1&&!quieto){gt+=dt*(3+fu.me.value*13);while(gt>1){gt--;go.push({x:az(-.42,.42),y:.45-fu.me.value*.3,z:1.4,v:0,s:az(.7,1.25)});if(Math.random()<.4)SO.toca('gota',{vol:.35,tono:az(-3,3)})}}for(let i=go.length-1;i>=0;i--){const q=go[i];q.v+=9*dt;q.y-=q.v*dt;if(q.y<.06){const c=E.px(V3(q.x,.06,q.z));E.PA.tira(2,c[0],c[1],.35,['#FFD84D','#FF7A1A'],{z:.5,a:-1.57,ab:1.6,k:1});go.splice(i,1)}}},
frente(x,dt,t){const {u}=E;for(const q of go){const c=E.px(V3(q.x,q.y,q.z)),s=u*.016*q.s,g=(m,k)=>{x.beginPath();x.moveTo(c[0],c[1]-s*2.6-m);x.quadraticCurveTo(c[0]+s*1.3+m,c[1],c[0],c[1]+s*1.2+m);x.quadraticCurveTo(c[0]-s*1.3-m,c[1],c[0],c[1]-s*2.6-m);x.fillStyle=k;x.fill()};g(u*.006,INK);g(0,'#FF8A1F');g(-s*.35,'#FFE58A')}
S.pinta(x,t);if(sopla){const ra=E.u*.09;fg.echa(S.punta,den?E.px(co.boca().add(V3(-.3,.1,.5))):pc1(),ra,sopla)}if(den&&!quieto){for(let i=0;i<3;i++){const c=E.px(co.boca().add(V3(az(-1.2,1.2),-.1,.4)));LL.echa(1,c[0],c[1],-1.57+az(-.25,.25),1.3+den*.5,.3,.05,.42)}}const cc=at?{c:RZ[at].c,cl:RZ[at].cl}:null;fg.frente(x,dt,cc);LL.pinta(x,dt,cc);hu.pinta(x,dt);chispas(E,P,x,t);
if(toc>0){toc=Math.max(0,toc-dt*2.4);const c=E.px(V3(.1,1.75,1)),k=1-toc;x.globalAlpha=toc;for(let i=0;i<2;i++){x.beginPath();x.arc(c[0],c[1],u*(.06+k*.2+i*.07),0,TAU);x.lineWidth=u*.014;x.strokeStyle='#fff';x.stroke()}x.globalAlpha=1}},
async corre(){E.R.compile(E.s,E.C);const rp=E.bucle('respira'),c1=E.bucle('fuego');rp.vol(.7,.4);c1.vol(0,0);const z1=C.position.z;await Q.va(800,k=>C.position.z=z1+1.6*(1-k),sal);
await Q.toca('Está dormido','Sólo él derrite el candado','Despertarlo');
for(let i=0;i<2;i++){SO.toca('golpecito',{tono:-4+i*2});co.sac=1;toc=1;E.sac=.25;E.vibra(25);O.salta(3,0,1.9,.6,1.6);await Q.espera(190)}rp.para(.1);await Q.espera(260);await Q.va(160,k=>S.cab.cierra=1-k*.5);await Q.espera(260);S.cab.cierra=0;S.cab.parpa=true;SO.toca('grunido');
await Q.va(760,k=>al=k,reb);E.sac=.3;hu.tira(8,...S.nariz,.3,{a:.4,ab:.9,r:.03,s:.4,c:'#7d5a63',cl:'#e8cfd5'});
const TX=[['Míralo','Sus huevos están ahí adentro','Echar fuego'],['Está al rojo','Una bocanada más y se derrite','Más fuego']];
for(let i=0;i<2;i++){await Q.toca(...TX[i]);SO.toca('aspira');await Q.va(230,k=>{ec=Math.sin(k*1.57);S.cab.boca=.2*k},sal);S.cab.bri=1;E.va(130,k=>{ec=1-k;S.cab.boca=mez(.2,1,k)},ent);
at=cu[i];if(at>(i?cu[0]:0))E.subio(at);else if(!i)E.fondo(at?RZ[at].os:'#6b2410','#12070a');for(const q of co.seg)q.ge.prende(RZ[at].c);sopla=1.1+i*.4;c1.vol(.7+i*.3,.08);SO.toca('derrite',{vol:.7});E.sac=.45+i*.2;E.vibra(50);S.cab.tiembla=.5;te=1;const a0=fu.ca.value,m0=fu.me.value;
await Q.va(i?1000:720,k=>{E.sac=Math.max(E.sac,.16+i*.1);fu.ca.value=mez(a0,i?1:.52,sal(k));fu.me.value=mez(m0,i?1:.2,k)});sopla=0;te=0;c1.vol(0,.2);S.cab.bri=0;S.cab.tiembla=0;E.va(200,k=>S.cab.boca=1-k*.9);if(!i)await Q.espera(260)}
/* se suelta, cae y queda un charco */
co.ojo.m.visible=true;const y0=co.can.position.y;SO.toca('candado');await Q.va(340,k=>{co.can.position.y=mez(y0,.5,k);co.can.position.z=1.17+k*.45},ent);cae=1;SO.toca('gota');E.sac=.55;E.vibra(40);const cp=E.px(V3(0,.1,1.7));E.PA.tira(20,...cp,.9,['#FFD84D','#FF7A1A','#fff'],{k:1,z:.8});await Q.va(200,k=>{co.can.scale.set(1+k*.45,1-k*.78,1+k*.5);co.can.position.y=mez(.5,.13,k)},sal);E.va(1600,k=>fu.ca.value=1-k*.62);
/* adentro hay presión: silencio, y la tapa salta con el fuego */
E.fondo('#120508','#050203');E.papel=.1;await Q.espera(quieto?0:260);co.sac=1.2;SO.toca('late');await Q.espera(280);S.cab.bri=1;S.cab.boca=1;SO.toca('ruge');sopla=1.6;den=1;c1.vol(1,.05);E.papel=.6;E.fondo(at?RZ[at].os:'#7a2a10','#14070a');E.sac=1.1;E.gol=.8;E.flash('#FFB347',.5,300);E.vibra([80,30,60]);co.abre(520);O.salta(28,0,1.5,.2,4.8,{an:1});SO.toca('monedas');await Q.espera(330);
E.va(520,k=>{if(k>=1){sopla=0;den=0;c1.vol(0,.3);S.cab.bri=0;E.va(300,k=>{S.cab.boca=1-k*.92;rt=k},sua)}});
await reparte(E,Q,o,null,co,P,{x:1.15,x2:.45,calor:1,pausa:380,dice:['Ni se queman','Nacieron en este fuego']})}}};

/* 3 · MONEDAS: está enterrado en una montaña de oro. El dragón se zambulle y lo empuja desde abajo con cada toque tuyo */
ESC.cofre.monedas=(E,o)=>{const {T}=E,Q=OBRA.toma(E),r=o.r,C=E.C,pc=()=>E.pc,V3=(x,y,z)=>new T.Vector3(x,y,z);C.position.set(0,pc()?3.9:4.8,pc()?10.2:14.4);E.mira.set(0,pc()?1.9:2.35,0);E.fondo('#6a3a0c','#150a05');E._fa=E.fondoA;E._fb=E.fondoB;E.papel=.35;
const co=cofre(E),P=preparaH(E,o),nM=pc()?430:340,O=oro(E,nM+90);O.libres=90;HUEVO.piso(E,0,.4);tapaSuelo(E);
/* la montaña: una campana que se aplasta a medida que el cofre sale */
let ke=0,brin=0;const RM=pc()?4.6:3.1,am=()=>mez(2.75,.4,ke),sg=()=>mez(pc()?1.62:1.35,pc()?2.6:2.2,ke),alto=(x,z)=>{const s=sg(),d=(x*x+z*z*1.5)/(2*s*s);return am()*Math.exp(-d)};O.suelo=alto;
const pe=Array.from({length:22},(_,i)=>{const q=i/21*2.3;return new T.Vector2(q,Math.exp(-q*q/2)-.075)}).reverse(),gm=new T.LatheGeometry(pe,40),mm=new T.Mesh(gm,new T.MeshStandardMaterial({color:E.Z.lin('#3a2000'),roughness:.8,metalness:0,envMap:E.Z.amb,envMapIntensity:.25,side:T.DoubleSide}));mm.receiveShadow=true;E.s.add(mm);
const Ra=azr(21),B=Array.from({length:nM},()=>{const a=Ra()*TAU,d=Math.pow(Ra(),.62)*RM;return {x:Math.cos(a)*d,z:Math.sin(a)*d*.72,a:(Ra()-.5)*.9,b:Ra()*6,c:(Ra()-.5)*.9,s:.95+Ra()*.35,q:Ra()}});
const acomoda=()=>{mm.scale.set(sg(),am(),sg()*.816);mm.position.y=.0;for(let i=0;i<nM;i++){const b=B[i],e=1+ke*.12*b.q,x=b.x*e,z=b.z*e,h=alto(x,z),s=sg(),nx=x/(s*s)*h,nz=z*1.5/(s*s)*h;O.pone(i,x,h+.035+b.q*.05,z,b.a*.6+Math.atan(nz)+ke*b.q*2,b.b,b.c*.6-Math.atan(nx),b.s)}};
const Rr=pc()?.42:.36,S=OBRA.serpiente(E,{R:Rr,n:190}),hu=OBRA.humo(E);S.cab.parpa=true;let s=-99,on=0,rt=0,ru=0,te=0,av=0,fue=0;const cu=[VA[r][0],VA[r][1]],LA=pc()?14:12.5;
const cam=()=>{const h=on*.45,b=te&&!quieto?az(-.025,.025)*te:0;return OBRA.camino(pc()?[[9.5,-.6,-3.2,0,1,0],[7.6,1.7,-2.8,.5,1,0],[5.9,3.1+h,-2.3,0,1,0],[4.3,2.5+h,-1.9,-.6,1,0],[3.35,.6+h*.5,-1.6,-1,.5,0],[2.5,-1.1,-1.3,-.9,.7,0],[1.0,-1.95,-1.0,0,1,0],[-1.0,-2.0,-.7,0,1,0],[-2.6,-1.35,-.4,.0,1,0],[-3.65,.1,-.1,-.6,.6,0],[-4.05-rt*.4,1.6,.15,-1,.2,0],[-3.75-rt*.7,2.75,.45,-.8,.8,0],[-3.0-rt+b,3.1,.7,0,1,0],[-2.35-rt+b,2.8+b,.85,.5,1,0]]
:[[6.3,-.6,-2.8,0,1,0],[5.0,1.6,-2.5,.5,1,0],[3.7,2.9+h,-2.2,0,1,0],[2.65,2.2+h,-1.9,-.6,1,0],[2.05,.4+h*.5,-1.6,-1,.5,0],[1.3,-1.2,-1.3,-.9,.7,0],[.2,-1.95,-1.0,0,1,0],[-1.2,-1.75,-.7,0,1,0],[-2.25,-.7,-.4,-.4,.9,0],[-2.8,.8,-.1,-1,.3,0],[-2.95,2.4+rt*.6,.15,-1,.2,0],[-2.72,3.5+rt*1.2,.45,-.8,.8,0],[-2.1-rt*.3+b,3.95+rt*1.65,.7,0,1,0],[-1.55-rt*.3+b,3.62+b+rt*1.65,.85,.6,.9,0]])};
/* de los puntos del camino a la distancia recorrida */
let TT=1,sB=0,sF=0;const mide=()=>{const K=cam();TT=K.TT;let m=0;for(let q=0;q<TT;q+=.1){const p=K.en(q);if(!sB&&q>4&&p[1]<-.9)sB=q}};
const salpica=(X,Z,n,f)=>{O.salta(n,X,alto(X,Z)+.1,Z,f,{an:.6});const c=E.px(V3(X,alto(X,Z),Z));E.PA.tira(Math.round(n*.5),c[0],c[1],f*.22,['#F5B81F','#FFF0B0','#E3A92C'],{a:-1.57,ab:1.5,z:.9})};
acomoda();
return {
atras(x,dt,t){tesoro(x,E,t,E.H*(pc()?.54:.5),'#8a5a12','#5a3608',5);luzCofre(E,co,x,t,co.col)},
cuadro(dt,t){co.g.position.y=mez(-2.45,.02,1-Math.pow(Math.max(0,1-ke),1.7))+brin+(quieto?0:Math.sin(t*30)*te*.02);if(av){acomoda();av=0}const v=quieto?0:Math.sin(t*2);if(s>-50){const K=cam();if(fue)s=K.TT;S.g.visible=true;S.pon(K.cuerpo(s,LA,Rr,{m:46,cola:4,f:u=>1+v*.03*Math.sin(u*6)}))}else S.g.visible=false;if(quieto)O.toca=true;vuelan(E,P,dt,t)},
frente(x,dt,t){if(S.g.visible&&S.fin.p.y>Math.max(0,alto(S.fin.p.x,S.fin.p.z))-.75){const p=S.fin.p,h=Math.max(0,alto(p.x,p.z)),yG=E.px(V3(p.x,h,p.z+.3))[1];x.save();x.beginPath();x.rect(-60,-200,E.W+120,yG+200);x.clip();S.pinta(x,t);x.restore()}hu.pinta(x,dt);chispas(E,P,x,t);
if(ru>0&&S.punta){ru-=dt;const [a,b]=S.punta,u=E.u;x.lineCap='round';for(let i=0;i<3;i++){const k=((t*2.2+i/3)%1),q=u*(.08+k*.34);x.globalAlpha=(1-k)*Math.min(1,ru*3);for(const [w,c] of [[u*.03*(1-k)+4,INK],[u*.018*(1-k)+1,'#fff']]){x.lineWidth=w;x.strokeStyle=c;x.beginPath();x.arc(a-u*.05,b-u*.02,q,-.5,.75);x.stroke()}}x.globalAlpha=1}},
async corre(){mide();S.g.visible=false;E.R.compile(E.s,E.C);await Q.espera(260);
/* salta por la derecha y se zambulle en el oro */
SO.toca('grunido',{vol:.6});SO.toca('viento',{vol:.8});s=.6;const XD=pc()?3.15:1.9;let yo=0;await Q.va(1050,k=>{s=mez(.6,sB,k);if(!yo&&k>.8){yo=1;salpica(XD,-1.4,26,4.6);SO.toca('monedas');E.sac=.7;E.vibra(45)}},k=>k*k*.35+k*.65);await Q.espera(160);
const TX=[['Hay un cofre','Toca y el dragón lo empuja','Empujar'],['Ya se asoma','Otro empujón','Empujar'],['Casi afuera','El último, con todo','Con todo']],KE=[.5,.76,1];
for(let i=0;i<3;i++){await Q.toca(...TX[i]);const k0=ke,s0=s;SO.toca('monedas',{vol:.7+i*.15});E.sac=.55+i*.2;E.vibra(40+i*25);te=1;if(cu[i]!=null&&i<2){if(cu[i]>(i?cu[0]:0))E.subio(cu[i]);for(const q of co.seg)q.ge.prende(RZ[cu[i]].c)}
salpica(az(-.4,.4),.7,18+i*9,3.6+i*.7);
if(i<2){await Q.va(620,k=>{ke=mez(k0,KE[i],k);on=Math.sin(Math.min(1,k)*3.14);s=s0+Math.sin(Math.min(1,k)*1.57)*.55;av=1},reb);te=0;co.sac=.4;SO.toca('moneda');await Q.espera(240)}}
/* sale entero, y él también */
let h2=0;SO.toca('aspira',{vol:.7});E.va(760,k=>{const q=reb(k);s=mez(sB+1.1,TT,Math.min(1,sal(k)));if(k>=1)fue=1;if(!h2&&k>.32){h2=1;salpica(pc()?-3.6:-2.4,-.1,30,5);SO.toca('ruge');ru=.9;E.sac=1.2;E.vibra([90,30,60]);E.va(160,k=>S.cab.boca=k);S.cab.bri=1}});await Q.va(620,k=>{ke=mez(.76,1,k);brin=quieto?0:Math.sin(Math.min(1,k)*3.14)*.75;co.incl=-Math.sin(Math.min(1,k)*3.14)*.3;av=1},reb);te=0;E.sac=.8;await Q.espera(420);
/* le da con la cabeza y se abre */
const y0=co.can.position.y;for(const q of co.seg)q.abre(300);SO.toca('seguro3');await Q.va(330,k=>{co.can.position.y=mez(y0,.42,bota(k));co.can.position.z=1.17+k*.85;co.can.rotation.x=-k*1.2;co.can.rotation.z=-k*.3});SO.toca('candado');E.fondo('#140a05','#060302');E.papel=.1;S.cab.bri=0;E.va(260,k=>S.cab.boca=1-k*.9);await Q.espera(quieto?0:330);
E.papel=.6;E.fondo(cu[1]?RZ[cu[1]].os:'#7a4a0c','#150a05');co.abre(540);E.sac=1;E.gol=.8;O.salta(34,0,1.5,.2,5.2,{an:1});SO.toca('monedas');E.va(520,k=>rt=k*(pc()?.95:1.15),sua);await Q.espera(240);await reparte(E,Q,o,null,co,P,{x:1.15,x2:.45})}}};
}
return {Ab,RZ,SON};
}
