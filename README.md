# Romero’s Tracker Wallets

Visor gratuito de criptomonedas **solo de consulta**: pegas la dirección pública de una wallet y ves sus saldos, su valor en euros y dólares y sus movimientos.

- Web: **https://romerowallets.web.app**
- Modo invitado (todo en el navegador) o cuenta opcional con **Google** o **correo y contraseña** para sincronizar la lista de wallets entre dispositivos.
- Nunca pide claves privadas, frases semilla, contraseñas de wallets ni firmas. Sin anuncios ni rastreadores.
- Coste: 0 €. Los datos salen de servicios públicos gratuitos que no piden clave.

Redes: Ethereum, Polygon, BNB Chain, Arbitrum, Optimism, Base, Avalanche, Hyperliquid, XDC, Bitcoin, Tron, Solana, XRP Ledger, Stellar, Internet Computer (ICP), XPR Network y Qubic.

## Funciones

- Saldos por wallet y totales a precio de mercado en **15 monedas** (euro, dólar, libra, franco suizo, yen, peso mexicano, real…). Tipo de cambio actual en vivo (Coinbase, público y sin clave) con el del BCE (Frankfurter) como respaldo; los valores en la fecha de cada movimiento usan el tipo del BCE de ese día; distribución por activo.
- **Grupos de wallets** («Personal», «Empresa»…) con total por grupo y filtro en movimientos y exportaciones.
- Movimientos con filtros (fecha, red, activo, wallet, grupo, tipo, etiqueta), **comentarios** (p. ej. «Pago de factura 2026-118») y **etiquetas** (Pago, Cobro, Compra, Venta, Traspaso, Comisión, Otro). Los traspasos entre wallets propias se etiquetan solos.
- Exportación a Excel y CSV (incluye comentarios, etiquetas y grupo; columna extra si la moneda principal no es EUR/USD).
- **Funciona sin conexión**: un *service worker* (`public/sw.js`) guarda la app; se ven los últimos datos guardados. Con cuenta, se abre la última copia en modo lectura.
- **Evolución del patrimonio**: un punto por día en que se abre la app (se guarda solo en ese dispositivo).
- **Tutorial** con 10 temas en subpestañas para aprender a usar todas las funciones.
- **Enlace de solo lectura** para enseñar saldos a otra persona sin darle acceso a tu cuenta (los comentarios no se incluyen).
- Filtro de tokens falsos y envíos trampa (contratos oficiales + precio fiable; importes de 0 o menos de 1).
- Instalable en el móvil: en Chrome (Android) «Instalar app»; en iPhone, Safari → Compartir → «Añadir a pantalla de inicio».

## Cómo se publica

Todo es automático con GitHub Actions (`.github/workflows/publicar-firebase.yml`):

1. En cada solicitud de cambios (pull request) se compila la app y se pasan las **pruebas automáticas** (`pruebas/e2e.py`, con las APIs y Firebase simulados).
2. Al aprobar cambios en `main`, se repiten las pruebas y, **solo si pasan**, se publica en Firebase Hosting (`romerowallets.web.app`).

GitHub se identifica ante Google sin claves (*Workload Identity Federation*). La configuración ya está hecha; si hubiera que repetirla, está en `pruebas/configurar-publicacion.sh` (se pega en Google Cloud Shell).

La dirección antigua de GitHub Pages (`lupos82.github.io/romero-tracker-wallets`) muestra un aviso de mudanza y permite descargar la copia de las wallets guardadas allí para importarlas en la nueva web.

## Para modificar el código

Necesitas Node.js 20.19 o superior.

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # genera dist/ (lo que se publica)
```

Pruebas automáticas (necesitan Python con `pip install playwright` y Google Chrome):

```bash
npm run build
(cd dist && python3 -m http.server 8765 &)
python3 pruebas/e2e.py
```

Estructura: `src/` (app React + TypeScript + Tailwind), `public/` (cuenta opcional con Firebase: `account-sync.js`, `firebase-config.js`; iconos y manifest), `pruebas/` (pruebas y simuladores).

## De dónde salen los datos

| Qué | Servicio |
|---|---|
| Ethereum y Avalanche | Routescan |
| Polygon, Arbitrum y Optimism | Blockscout |
| Base | Blockscout (base.blockscout.com); respaldo de saldos: PublicNode |
| BNB Chain | Saldos: nodos públicos de PublicNode. Movimientos: NodeReal (plan gratuito) a través del intermediario `workers/bsc` en Cloudflare Workers (guarda la clave; la app no la ve) |
| Bitcoin | mempool.space (respaldo: blockstream.info) |
| Tron | TronGrid (respaldo de saldos: PublicNode) |
| Solana (saldos / movimientos) | Jupiter / PublicNode |
| XRP Ledger | xrplcluster.com |
| Stellar | Horizon (Stellar Development Foundation) |
| Internet Computer | ledger-api.internetcomputer.org (DFINITY) |
| Hyperliquid | api.hyperliquid.xyz (HyperCore) y rpc.hyperliquid.xyz (HyperEVM) |
| XPR Network | proton.eosusa.io (nodo e historial Hyperion) |
| XDC Network | rpc.xinfin.network (solo saldo) |
| Qubic | rpc.qubic.org |
| Precios actuales e históricos | DefiLlama |
| Tipo de cambio | Coinbase (en vivo, sin clave); respaldo e históricos: Frankfurter (Banco Central Europeo) |

## Limitaciones conocidas

- **BNB Chain:** el saldo incluye solo la moneda principal y los tokens más habituales. El historial depende del intermediario de Cloudflare y de la cuota gratuita de NodeReal (100 M de unidades al mes).
- **Solana:** saldos completos; movimientos solo de los últimos 2-3 días.
- **Bitcoin:** si la wallet usa varias direcciones, hay que añadirlas todas.
- **XDC:** solo saldo de XDC, sin historial (no hay fuente gratuita sin clave).
- **Hyperliquid:** saldo de contado (HYPE, USDC…), HYPE en staking, valor de la cuenta de futuros y HYPE en HyperEVM; el historial muestra depósitos, retiradas y envíos.
- **Tron:** si TronGrid está saturado se usa PublicNode para los saldos (TRX y tokens oficiales o ya vistos); el historial depende de TronGrid.
- Si una red no responde, la app no muestra cero: enseña los últimos datos guardados o avisa de que el total está incompleto.

## Seguridad y privacidad

- `public/firebase-config.js` contiene la configuración **pública** del SDK web de Firebase. No es un secreto: la seguridad depende de las reglas de Firestore (cada usuario solo puede leer y escribir su propio documento) y de Firebase Authentication.
- **Varias cuentas en el mismo dispositivo** (hasta 5): botón «Cambiar cuenta» en la barra superior. Cada cuenta usa su propia instancia de Firebase en el navegador (sesiones separadas); cambiar de cuenta recarga la app con las wallets de la elegida. «Cerrar sesión» solo cierra la cuenta activa.
- Con cuenta, se sincronizan solo los nombres y direcciones públicas de las wallets, su grupo, las preferencias y los comentarios y etiquetas de los movimientos. En el propio dispositivo se guarda una copia (saldos ya consultados y la última copia de la nube) para usar la app sin conexión; se borra al cerrar sesión.

### Reglas de Firestore

El archivo `firestore.rules` contiene las reglas recomendadas: cada usuario solo puede leer y escribir
su documento `portfolios/{uid}`, con los campos y tamaños que usa la app; el resto está cerrado.
Se copian a mano en Firebase → Firestore Database → Reglas → Publicar (la publicación automática solo
despliega Hosting). Comprobado (24-12-2026): sin sesión, listar, leer o consultar `portfolios` devuelve
PERMISSION_DENIED.
