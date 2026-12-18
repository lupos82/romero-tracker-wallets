# Romero Tracker Wallets

Visor gratuito de criptomonedas **solo de consulta**. Pegas la dirección pública de una wallet y ves sus saldos, su valor en euros y dólares, y sus movimientos.

- Sin registro, sin servidor propio, sin claves privadas y sin rastreadores.
- Las wallets se guardan solo en el navegador de cada persona.
- Coste: 0 €. Todos los datos salen de servicios públicos gratuitos que no piden clave.

Redes: Ethereum, Polygon, BNB Chain, Arbitrum, Optimism, Base, Avalanche, Bitcoin, Tron y Solana.

---

## Opción 1 · Publicarla en internet gratis con GitHub Pages (sin instalar nada)

Solo necesitas el archivo **`dist/index.html`**, que ya contiene la aplicación completa.

1. Entra en https://github.com e inicia sesión.
2. Arriba a la derecha pulsa **+** → **New repository**.
3. En **Repository name** escribe: `romero-tracker-wallets`
4. Marca **Public**. GitHub Pages es gratis solo en repositorios públicos. El repositorio no contiene ningún dato tuyo, solo la aplicación.
5. Pulsa **Create repository**.
6. En la página que aparece, pulsa el enlace **uploading an existing file**.
7. Arrastra el archivo `index.html` (el de la carpeta `dist`) y pulsa **Commit changes**.
8. Ve a **Settings** → **Pages** (en el menú de la izquierda).
9. En **Branch** elige `main` y la carpeta `/ (root)`. Pulsa **Save**.
10. Espera uno o dos minutos y recarga esa misma página. Arriba aparecerá tu enlace, por ejemplo:
    `https://TU-USUARIO.github.io/romero-tracker-wallets/`

Ese es el enlace que puedes enviar a tus amigos. Cada uno verá solo las wallets que añada él mismo en su navegador.

**Para actualizar la aplicación más adelante:** en el repositorio, sube el nuevo `index.html` (Add file → Upload files) y confirma. GitHub sustituye el anterior.

## Opción 2 · Usarla en tu ordenador, sin internet de por medio para la app

Haz doble clic en `dist/index.html`. Se abre en tu navegador y funciona igual: las consultas a la blockchain se hacen desde tu propio navegador.

> Nota: las wallets guardadas en este modo quedan asociadas a ese archivo en ese navegador. Si lo cambias de carpeta, usa la copia de seguridad (Configuración → Descargar copia / Importar copia).

## Opción 3 · Para quien quiera modificar el código

Necesitas tener instalado Node.js 18 o superior (https://nodejs.org).

```bash
npm install        # instala las dependencias (solo la primera vez)
npm run dev        # abre la app en http://localhost:5173 para probar cambios
npm run build      # genera dist/index.html (un único archivo con todo)
```

---

## De dónde salen los datos

Todos son públicos, gratuitos y sin clave. Las consultas salen del navegador de cada persona y solo se hacen al abrir la app (si los datos tienen más de 10 minutos) o al pulsar **Actualizar** (como mucho una vez por minuto). Las respuestas se guardan en el navegador.

| Qué | Servicio |
|---|---|
| Ethereum y Avalanche | Routescan |
| Polygon, Arbitrum y Optimism | Blockscout |
| BNB Chain y Base | Nodos públicos de PublicNode |
| Bitcoin | mempool.space (de respaldo, blockstream.info) |
| Tron | TronGrid |
| Solana (saldos) | Jupiter |
| Solana (movimientos) | PublicNode |
| Precios actuales e históricos | DefiLlama |
| Cambio EUR/USD | Frankfurter, con datos del Banco Central Europeo |

## Limitaciones conocidas (de las fuentes gratuitas)

- **BNB Chain y Base:** solo se ve la moneda principal (BNB o ETH) y los tokens más habituales (USDT, USDC, WETH, etc.). No hay historial de movimientos, porque no existe una fuente gratuita y sin registro que lo ofrezca. La app enlaza a bscscan.com y basescan.org.
- **Solana:** los saldos son completos, pero el servicio gratuito solo conserva los movimientos de los últimos 2-3 días. La app muestra la fecha exacta desde la que hay datos.
- **Bitcoin:** una wallet suele usar varias direcciones. Hay que añadirlas todas a la misma wallet para ver el saldo completo.
- **Tron:** TronGrid limita mucho el número de consultas sin clave. Si está saturado, la app lo indica y muestra los últimos datos guardados.
- **Tokens sin precio fiable** en DefiLlama: se tratan como posible spam y se ocultan por defecto. Se pueden mostrar.
- **Valor histórico:** cada movimiento se valora con el precio y el tipo de cambio de su fecha. Si no existen, se indica «Valor histórico no disponible»; nunca se usa el precio de hoy.
- **Si una red no responde,** la app no muestra cero: enseña los últimos datos guardados o avisa de que el total está incompleto.

## Seguridad y privacidad

- La aplicación es exclusivamente de consulta. Nunca pide claves privadas, frases semilla, contraseñas, firmas ni permisos.
- No hay cuentas de usuario, ni base de datos externa, ni analítica, ni cookies de seguimiento.
- Las direcciones públicas se envían a los servicios de la tabla para poder consultarlas. Los nombres que pones a tus wallets nunca salen del navegador.

---

## Publicación automática en Firebase (romerowallets.web.app)

Cada vez que se aprueba un cambio en la rama `main` que toque `docs/prueba-v1.1`, GitHub publica la app en Firebase él solo (pestaña **Actions** del repositorio). También se puede lanzar a mano: **Actions** → **Publicar en Firebase** → **Run workflow**.

Solo hace falta configurarlo una vez:

1. Entra en https://console.firebase.google.com y abre el proyecto **romero-tracker-wallets**.
2. Pulsa el engranaje ⚙️ (arriba a la izquierda) → **Configuración del proyecto** → pestaña **Cuentas de servicio**.
3. Pulsa **Generar nueva clave privada** → **Generar clave**. Se descarga un archivo `.json`.
4. En GitHub, en este repositorio: **Settings** → **Secrets and variables** → **Actions** → **New repository secret**.
5. En **Name** escribe `FIREBASE_SERVICE_ACCOUNT` y en **Secret** pega todo el contenido del archivo `.json`. Pulsa **Add secret**.
6. Borra el archivo `.json` de tu ordenador: es una clave de acceso a tu proyecto y no debe compartirse.
