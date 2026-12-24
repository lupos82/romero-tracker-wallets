import { AlertTriangle, ArrowLeftRight, BookOpen, ChevronLeft, ChevronRight, Download, HelpCircle, Home, Lightbulb, Lock, Share2, ShieldCheck, Smartphone, UserRound, Wallet } from 'lucide-react'
import { useEffect, type ComponentType, type ReactNode } from 'react'
import { PageTitle } from '../components/brand'
import { Button, Card, cn } from '../components/ui'
import { useApp } from '../lib/store'

type L = (es: string, en: string) => string
type Block =
  | { kind: 'p'; text: string }
  | { kind: 'steps'; title?: string; items: string[] }
  | { kind: 'list'; title?: string; items: string[] }
  | { kind: 'tip'; text: string }
  | { kind: 'warn'; text: string }
  | { kind: 'go'; label: string; to: string }
interface Topic { id: string; icon: ComponentType<{ className?: string }>; title: string; intro: string; blocks: Block[] }

/** Contenido del tutorial (español e inglés). Cada tema es una subpestaña. */
function topics(L: L): Topic[] {
  return [
    {
      id: 'inicio', icon: BookOpen, title: L('Primeros pasos', 'Getting started'),
      intro: L('Romero’s Tracker Wallets te enseña en un solo sitio cuánto tienes en criptomonedas, en todas tus wallets y redes, en euros y en dólares.', 'Romero’s Tracker Wallets shows in one place how much crypto you hold across all your wallets and networks, in euros and dollars.'),
      blocks: [
        { kind: 'list', title: L('Qué puedes hacer', 'What you can do'), items: [
          L('Ver el valor total de tus criptomonedas y cómo se reparte.', 'See the total value of your crypto and how it is split.'),
          L('Consultar los movimientos (entradas y salidas) y ponerles comentarios.', 'Check your activity (incoming and outgoing) and add comments.'),
          L('Exportar saldos y movimientos a Excel o CSV.', 'Export balances and activity to Excel or CSV.'),
          L('Seguir la evolución de tu patrimonio día a día.', 'Follow how your portfolio evolves day by day.'),
          L('Ver de un vistazo los cobros nuevos desde tu última visita (marcados como «Nuevo»).', 'See at a glance the new incoming transfers since your last visit (marked "New").'),
          L('Sacar una valoración de lo que tenías en una fecha, por ejemplo a 31 de diciembre.', 'Get a valuation of what you held on a date, e.g. 31 December.'),
          L('Compartir un enlace de solo lectura con quien quieras.', 'Share a read-only link with anyone you choose.'),
        ] },
        { kind: 'tip', text: L('La aplicación es solo de consulta: lee información pública de la blockchain. Nunca puede mover tus fondos y nunca te pedirá claves privadas, frases semilla (12 o 24 palabras) ni firmas.', 'The app is read-only: it reads public blockchain information. It can never move your funds and will never ask for private keys, seed phrases (12 or 24 words) or signatures.') },
        { kind: 'steps', title: L('Empieza en 3 pasos', 'Start in 3 steps'), items: [
          L('Pulsa «Añadir wallet».', 'Press "Add wallet".'),
          L('Ponle un nombre (por ejemplo, «Mi Ledger») y pega su dirección pública.', 'Give it a name (e.g. "My Ledger") and paste its public address.'),
          L('Pulsa «Guardar». En unos segundos verás tus saldos en Inicio.', 'Press "Save". In a few seconds you will see your balances on Home.'),
        ] },
        { kind: 'go', label: L('Añadir mi primera wallet', 'Add my first wallet'), to: '/wallets?modal=add' },
      ],
    },
    {
      id: 'wallets', icon: Wallet, title: L('Añadir y gestionar wallets', 'Adding and managing wallets'),
      intro: L('Una wallet es un nombre que eliges y una o varias direcciones públicas. La app reconoce sola de qué red es cada dirección.', 'A wallet is a name you choose plus one or more public addresses. The app recognises each address network automatically.'),
      blocks: [
        { kind: 'list', title: L('Qué dirección pegar', 'Which address to paste'), items: [
          L('Empieza por 0x… → Ethereum y redes compatibles (Polygon, BNB Chain, Arbitrum, Optimism, Base, Avalanche). La misma dirección sirve para todas.', 'Starts with 0x… → Ethereum and compatible networks (Polygon, BNB Chain, Arbitrum, Optimism, Base, Avalanche). The same address works for all.'),
          L('Empieza por bc1…, 1… o 3… → Bitcoin.', 'Starts with bc1…, 1… or 3… → Bitcoin.'),
          L('Empieza por T… → Tron (por ejemplo, USDT en Tron).', 'Starts with T… → Tron (e.g. USDT on Tron).'),
          L('Letras y números sin prefijo (32-44 caracteres) → Solana.', 'Letters and numbers with no prefix (32-44 characters) → Solana.'),
          L('Empieza por r… → XRP Ledger (XRP y tokens como RLUSD).', 'Starts with r… → XRP Ledger (XRP and tokens such as RLUSD).'),
          L('Empieza por G… (56 caracteres) → Stellar (XLM, USDC, EURC, SHX…).', 'Starts with G… (56 characters) → Stellar (XLM, USDC, EURC, SHX…).'),
          L('64 letras y números, o grupos de 5 letras con guiones → Internet Computer (ICP).', '64 letters and numbers, or groups of 5 letters with dashes → Internet Computer (ICP).'),
          L('60 letras mayúsculas → Qubic.', '60 uppercase letters → Qubic.'),
          L('Un nombre corto en minúsculas (hasta 12 caracteres, p. ej. «vicente») → XPR Network.', 'A short lowercase name (up to 12 characters, e.g. "vicente") → XPR Network.'),
          L('Empieza por xdc… → XDC Network (también vale con 0x…).', 'Starts with xdc… → XDC Network (0x… works too).'),
          L('Hyperliquid usa tu dirección 0x…: verás tu HYPE y USDC de contado, el HYPE en staking y tu cuenta de futuros.', 'Hyperliquid uses your 0x… address: you will see spot HYPE and USDC, staked HYPE and your perps account.'),
        ] },
        { kind: 'steps', title: L('Dónde encontrar tu dirección', 'Where to find your address'), items: [
          L('Abre tu wallet (MetaMask, Ledger Live, Trust Wallet, Phantom…).', 'Open your wallet (MetaMask, Ledger Live, Trust Wallet, Phantom…).'),
          L('Pulsa «Recibir» o el nombre de la cuenta.', 'Tap "Receive" or the account name.'),
          L('Copia la dirección y pégala en la app. En la ventana de añadir tienes una ayuda paso a paso para cada wallet («¿Dónde encuentro mi dirección?»).', 'Copy the address and paste it into the app. The add window has step-by-step help for each wallet ("Where do I find my address?").'),
        ] },
        { kind: 'list', title: L('Redes compatibles con Ethereum: elige cómo buscar', 'Ethereum-compatible networks: choose how to search'), items: [
          L('«En todas (recomendado)»: busca en las 9 redes compatibles (incluidas Hyperliquid y XDC) y muestra las que tienen saldo.', '"All of them (recommended)": checks the 9 compatible networks (including Hyperliquid and XDC) and shows those with a balance.'),
          L('«Elegir yo»: solo si sabes exactamente en qué redes tienes fondos.', '"Let me choose": only if you know exactly which networks hold your funds.'),
        ] },
        { kind: 'warn', text: L('Bitcoin: una wallet suele usar varias direcciones. Si el saldo no cuadra, añade las demás direcciones a la misma wallet (Mis wallets → ⋯ → Añadir dirección).', 'Bitcoin: a wallet usually uses several addresses. If the balance does not match, add the other addresses to the same wallet (My wallets → ⋯ → Add address).') },
        { kind: 'list', title: L('Gestionar tus wallets (Mis wallets → ⋯)', 'Manage your wallets (My wallets → ⋯)'), items: [
          L('Actualizar: vuelve a consultar solo esa wallet.', 'Refresh: reads only that wallet again.'),
          L('Cambiar nombre: también con el lápiz junto al nombre.', 'Rename: also with the pencil next to the name.'),
          L('Añadir dirección: suma otra dirección a la misma wallet.', 'Add address: adds another address to the same wallet.'),
          L('Poner en un grupo / Cambiar de grupo: por ejemplo «Personal», «Empresa» o «Ahorro».', 'Add to a group / Change group: for example "Personal", "Business" or "Savings".'),
          L('Eliminar: la quita de la app. Tus criptomonedas no se ven afectadas.', 'Delete: removes it from the app. Your crypto is not affected.'),
        ] },
        { kind: 'steps', title: L('Agrupar wallets (por ejemplo, lo personal y lo de la empresa)', 'Grouping wallets (e.g. personal and business)'), items: [
          L('Al añadir una wallet, escribe un grupo en «Grupo (opcional)» o toca uno de los propuestos. Para una wallet que ya tienes: Mis wallets → ⋯ → «Poner en un grupo».', 'When adding a wallet, type a group in "Group (optional)" or tap a suggested one. For an existing wallet: My wallets → ⋯ → "Add to a group".'),
          L('En Mis wallets aparecen separadas por grupo, cada una con su total, y arriba puedes elegir ver solo un grupo.', 'In My wallets they appear by group, each with its total, and at the top you can choose to see a single group.'),
          L('En Inicio, la tarjeta «Por grupo» te dice cuánto hay en cada uno. En Movimientos y Exportar puedes filtrar por grupo.', 'On Home, the "By group" card shows how much is in each one. In Activity and Export you can filter by group.'),
        ] },
        { kind: 'go', label: L('Ir a Mis wallets', 'Go to My wallets'), to: '/wallets' },
      ],
    },
    {
      id: 'saldos', icon: Home, title: L('Inicio y saldos', 'Home and balances'),
      intro: L('La pantalla de Inicio resume todo tu patrimonio.', 'The Home screen summarises your whole portfolio.'),
      blocks: [
        { kind: 'list', items: [
          L('Valor total: arriba, en tu moneda principal; debajo, en dólares (o en euros, si tu moneda principal es el dólar). Cambia la moneda con el selector de arriba (€ EUR): hay euros, dólares, libras, francos suizos, yenes, pesos mexicanos, reales y más.', 'Total value: at the top, in your main currency; below, in dollars (or in euros if your main currency is the dollar). Change the currency with the selector at the top (€ EUR): euros, dollars, pounds, Swiss francs, yen, Mexican pesos, reais and more.'),
          L('Tus criptomonedas: toca una para verla desglosada por red y por wallet.', 'Your crypto: tap one to see it split by network and wallet.'),
          L('Distribución: qué porcentaje es cada criptomoneda.', 'Breakdown: what percentage each asset represents.'),
          L('Evolución de tu patrimonio: un punto por cada día que abres la app (7 días, 1 mes, 3 meses, 1 año o todo).', 'Portfolio over time: one point for each day you open the app (7 days, 1 month, 3 months, 1 year or all).'),
          L('Últimos movimientos: las entradas y salidas más recientes.', 'Latest activity: the most recent incoming and outgoing transfers.'),
        ] },
        { kind: 'steps', title: L('Actualizar los datos', 'Refreshing the data'), items: [
          L('Al abrir la app se actualiza sola si los datos tienen más de 10 minutos.', 'When you open the app it refreshes on its own if data is older than 10 minutes.'),
          L('Para forzarlo, pulsa «Actualizar» (como mucho una vez por minuto, para no saturar los servicios gratuitos).', 'To force it, press "Refresh" (at most once a minute, so as not to overload the free services).'),
        ] },
        { kind: 'tip', text: L('Los precios son de mercado (fuente: DefiLlama) y el tipo de cambio es el de mercado en vivo (Coinbase). Por eso 1 USDT puede valer 0,999 $ y 1 EURC 0,999 €, y no 1 exacto. Para movimientos pasados se usa el tipo oficial del Banco Central Europeo de ese día.', 'Prices are market prices (source: DefiLlama) and the exchange rate is the live market one (Coinbase). That is why 1 USDT may be worth $0.999 and 1 EURC €0.999 rather than exactly 1. Past movements use the official European Central Bank rate of that day.') },
        { kind: 'warn', text: L('Si una red no responde, la app no la cuenta como cero: muestra los últimos datos guardados o avisa de que el total está incompleto. Prueba a actualizar en unos minutos.', 'If a network does not respond, the app does not count it as zero: it shows the last saved data or warns that the total is incomplete. Try refreshing in a few minutes.') },
        { kind: 'go', label: L('Ir a Inicio', 'Go to Home'), to: '/inicio' },
      ],
    },
    {
      id: 'movimientos', icon: ArrowLeftRight, title: L('Movimientos, etiquetas y comentarios', 'Activity, tags and comments'),
      intro: L('Aquí ves todo lo que has recibido y enviado, agrupado por días.', 'Here you see everything you received and sent, grouped by day.'),
      blocks: [
        { kind: 'list', title: L('Filtrar y buscar', 'Filter and search'), items: [
          L('Todos / ↓ Entradas / ↑ Salidas: elige qué tipo ver.', 'All / ↓ In / ↑ Out: choose which type to see.'),
          L('Filtros: por wallet, grupo, red, criptomoneda, etiqueta y fechas (desde / hasta).', 'Filters: by wallet, group, network, asset, tag and dates (from / to).'),
          L('Buscador: encuentra un movimiento por su comentario, su identificador (hash) o una dirección.', 'Search: find a movement by its comment, its ID (hash) or an address.'),
        ] },
        { kind: 'steps', title: L('Poner un comentario a un movimiento', 'Adding a comment to a movement'), items: [
          L('Toca el movimiento para abrir su detalle.', 'Tap the movement to open its details.'),
          L('Escribe en «Comentario», por ejemplo «Pago de factura 2026-118».', 'Type in "Comment", for example "Invoice 2026-118 payment".'),
          L('Pulsa «Guardar». El comentario aparecerá en la lista, en el buscador y en las exportaciones.', 'Press "Save". The comment will appear in the list, in search and in exports.'),
        ] },
        { kind: 'steps', title: L('Etiquetar un movimiento (Pago, Cobro, Compra…)', 'Tagging a movement (Payment, Income, Buy…)'), items: [
          L('Toca el movimiento para abrir su detalle.', 'Tap the movement to open its details.'),
          L('En «Etiqueta», toca una: Pago, Cobro, Compra, Venta, Traspaso entre mis wallets, Comisión u Otro. Se guarda al momento; tócala otra vez para quitarla.', 'Under "Tag", tap one: Payment, Income, Buy, Sell, Transfer between my wallets, Fee or Other. It is saved at once; tap it again to remove it.'),
          L('La etiqueta aparece en la lista, se puede filtrar y sale en la columna «Etiqueta» al exportar.', 'The tag appears in the list, can be filtered and is included in the "Tag" column when exporting.'),
        ] },
        { kind: 'tip', text: L('Si envías algo de una wallet tuya a otra que también tienes en la app, lo marcamos solos como «Traspaso» (con «·A» de automático). Con el filtro «Todas menos traspasos entre mis wallets» ves solo las entradas y salidas reales.', 'If you send something from one of your wallets to another one you also have in the app, we tag it "Transfer" automatically (with "·A" for automatic). With the filter "All except transfers between my wallets" you only see real incoming and outgoing transfers.') },
        { kind: 'list', title: L('En el detalle de cada movimiento', 'In each movement’s details'), items: [
          L('Valor en el momento del movimiento (con el precio y el cambio de ese día).', 'Value at the time of the movement (with that day’s price and rate).'),
          L('Desde / hacia, cantidad exacta e identificador, con botón para copiarlos.', 'From / to, exact amount and ID, with a copy button.'),
          L('Botón para verlo en el explorador de bloques oficial de la red.', 'Button to view it on the network’s official block explorer.'),
        ] },
        { kind: 'tip', text: L('Los movimientos se cargan poco a poco. Si buscas algo antiguo, pulsa «Cargar movimientos anteriores» al final de la lista.', 'Activity loads gradually. If you are looking for something old, press "Load older activity" at the end of the list.') },
        { kind: 'warn', text: L('Por seguridad se ocultan los envíos de 0, los de menos de 1 € y los de tokens falsos o sin precio fiable (suelen ser estafas). Puedes verlos con «mostrar» en el aviso de arriba.', 'For safety, zero transfers, those under €1 and those of fake or unpriced tokens are hidden (they are usually scams). You can see them with "show" in the notice at the top.') },
        { kind: 'go', label: L('Ir a Movimientos', 'Go to Activity'), to: '/movimientos' },
      ],
    },
    {
      id: 'exportar', icon: Download, title: L('Exportar a Excel o CSV', 'Export to Excel or CSV'),
      intro: L('Descarga tus datos para tu contabilidad o tu gestor. El archivo se crea en tu propio navegador.', 'Download your data for your accounting or your advisor. The file is created in your own browser.'),
      blocks: [
        { kind: 'steps', items: [
          L('Entra en «Exportar».', 'Go to "Export".'),
          L('Elige «Saldos actuales» o «Movimientos».', 'Choose "Current balances" or "Activity".'),
          L('Elige la wallet y, para movimientos, la red, la criptomoneda, el tipo y las fechas.', 'Choose the wallet and, for activity, the network, asset, type and dates.'),
          L('Elige el formato: Excel (.xlsx) o CSV.', 'Choose the format: Excel (.xlsx) or CSV.'),
          L('Pulsa «Descargar».', 'Press "Download".'),
        ] },
        { kind: 'steps', title: L('Valoración a fecha (por ejemplo, a 31 de diciembre)', 'Valuation on a date (e.g. 31 December)'), items: [
          L('En «Exportar», elige «Valoración a fecha».', 'In "Export", choose "Valuation on a date".'),
          L('Elige la fecha (por defecto, el último 31 de diciembre) y, si quieres, una wallet o un grupo.', 'Pick the date (by default, the last 31 December) and, if you like, a wallet or a group.'),
          L('Pulsa «Calcular valoración». Verás el total en euros y en dólares y el detalle por criptomoneda.', 'Press "Compute valuation". You will see the total in euros and dollars and the breakdown by asset.'),
          L('Pulsa «Descargar» para el Excel o el CSV, con una fila TOTAL al final.', 'Press "Download" for the Excel or CSV file, with a TOTAL row at the end.'),
        ] },
        { kind: 'tip', text: L('Para que el 31 de diciembre sea exacto, abre la app ese día con internet: guarda una «foto» de tus saldos. Si no, la app los reconstruye con tus movimientos e indica en cada fila cómo se ha obtenido el dato. Revisa el informe con tu asesor fiscal.', 'For an exact 31 December, open the app that day with internet: it saves a snapshot of your balances. Otherwise the app rebuilds them from your activity and each row says how the figure was obtained. Review the report with your tax adviser.') },
        { kind: 'tip', text: L('Para exportar todo el historial, pulsa antes «Cargar todo el histórico disponible». Desde Movimientos, el botón «Exportar filtrados» lleva los mismos filtros que tengas puestos.', 'To export the full history, first press "Load all available history". From Activity, the "Export filtered" button carries the filters you have set.') },
        { kind: 'list', title: L('Qué incluye', 'What it includes'), items: [
          L('Saldos: wallet, dirección, red, criptomoneda, contrato, cantidad exacta, precio y valor en USD y EUR.', 'Balances: wallet, address, network, asset, contract, exact amount, price and value in USD and EUR.'),
          L('Movimientos: fecha, tipo, cantidad, valor en su fecha, comentario, direcciones, identificador y enlace al explorador.', 'Activity: date, type, amount, value at the time, comment, addresses, ID and explorer link.'),
        ] },
        { kind: 'go', label: L('Ir a Exportar', 'Go to Export'), to: '/exportar' },
      ],
    },
    {
      id: 'cuenta', icon: UserRound, title: L('Cuenta, sincronización y copias', 'Account, sync and backups'),
      intro: L('Puedes usar la app sin registrarte (modo invitado) o crear una cuenta para ver tus wallets en todos tus dispositivos.', 'You can use the app without signing up (guest mode) or create an account to see your wallets on all your devices.'),
      blocks: [
        { kind: 'list', items: [
          L('Modo invitado: tus wallets se guardan solo en este navegador.', 'Guest mode: your wallets are saved only in this browser.'),
          L('Con cuenta: se sincronizan los nombres y direcciones públicas de tus wallets, tus preferencias y tus comentarios. Nunca claves.', 'With an account: your wallet names and public addresses, preferences and comments sync. Never keys.'),
        ] },
        { kind: 'steps', title: L('Crear una cuenta o entrar', 'Create an account or sign in'), items: [
          L('Pulsa «Acceder o crear cuenta» (arriba del todo).', 'Press "Sign in or sign up" (at the very top).'),
          L('Elige «Continuar con Google», o usa tu correo: pestaña «Crear cuenta» la primera vez y «Entrar» las siguientes.', 'Choose "Continue with Google", or use your email: "Create account" tab the first time and "Sign in" afterwards.'),
          L('La contraseña debe tener al menos 8 caracteres, con mayúsculas, minúsculas y números. Verás cada requisito marcarse en verde.', 'The password needs at least 8 characters with uppercase, lowercase and numbers. Each requirement turns green as you type.'),
          L('Si la olvidas, pulsa «¿Has olvidado tu contraseña?» y te llegará un correo para cambiarla.', 'If you forget it, press "Forgot your password?" and you will get an email to reset it.'),
        ] },
        { kind: 'steps', title: L('Varias cuentas en el mismo dispositivo', 'Several accounts on the same device'), items: [
          L('Con una cuenta abierta, pulsa «Cambiar cuenta» (arriba del todo) y luego «+ Añadir otra cuenta». Entra con la otra cuenta.', 'With an account open, press "Switch account" (at the very top) and then "+ Add another account". Sign in with the other account.'),
          L('Puedes tener hasta 5 cuentas abiertas a la vez. Cada una tiene sus propias wallets.', 'You can have up to 5 accounts open at once. Each one has its own wallets.'),
          L('Para cambiar, pulsa «Cambiar cuenta» y elige la cuenta que quieres ver. También puedes elegir «Modo invitado» sin cerrar ninguna.', 'To switch, press "Switch account" and pick the account you want to see. You can also choose "Guest mode" without signing out of any.'),
          L('«Cerrar sesión» solo cierra la cuenta que estás viendo; las demás siguen abiertas.', '"Sign out" only closes the account you are viewing; the others stay open.'),
        ] },
        { kind: 'warn', text: L('Las wallets del modo invitado y las de tu cuenta están separadas. Para pasar las de invitado a tu cuenta: Configuración → «Descargar copia de seguridad» en modo invitado, inicia sesión y después «Importar copia».', 'Guest wallets and account wallets are separate. To move guest wallets to your account: Settings → "Download backup" in guest mode, sign in, then "Import backup".') },
        { kind: 'list', title: L('Copia de seguridad (Configuración)', 'Backup (Settings)'), items: [
          L('Descargar copia: un archivo con los nombres y direcciones públicas de tus wallets.', 'Download backup: a file with your wallets’ names and public addresses.'),
          L('Importar copia: añade las wallets de un archivo (las que ya tienes no se duplican).', 'Import backup: adds the wallets from a file (existing ones are not duplicated).'),
          L('Borrar todo: elimina la lista del modo o cuenta actual. Descarga antes una copia.', 'Delete everything: removes the list of the current mode or account. Download a backup first.'),
        ] },
        { kind: 'go', label: L('Ir a Configuración', 'Go to Settings'), to: '/configuracion' },
      ],
    },
    {
      id: 'compartir', icon: Share2, title: L('Compartir en solo lectura', 'Read-only sharing'),
      intro: L('Enseña tus saldos a otra persona (tu gestor, un familiar) sin darle acceso a tu cuenta.', 'Show your balances to someone else (your advisor, a relative) without giving them access to your account.'),
      blocks: [
        { kind: 'steps', items: [
          L('Ve a «Mis wallets» y pulsa «Compartir» (todas) o, en una wallet, ⋯ → «Compartir (solo lectura)».', 'Go to "My wallets" and press "Share" (all) or, on a wallet, ⋯ → "Share (read-only)".'),
          L('Decide si incluir los nombres de las wallets.', 'Decide whether to include wallet names.'),
          L('Pulsa «Copiar enlace» y envíalo por donde quieras.', 'Press "Copy link" and send it however you like.'),
        ] },
        { kind: 'list', items: [
          L('Quien lo abre ve saldos y movimientos, pero no puede cambiar nada.', 'Whoever opens it sees balances and activity, but cannot change anything.'),
          L('En su dispositivo no se guarda nada, y tus comentarios no se incluyen.', 'Nothing is saved on their device, and your comments are not included.'),
        ] },
        { kind: 'warn', text: L('El enlace contiene tus direcciones públicas: cualquiera que lo tenga podrá ver esos saldos. Compártelo solo con personas de confianza.', 'The link contains your public addresses: anyone who has it can see those balances. Only share it with people you trust.') },
        { kind: 'go', label: L('Ir a Mis wallets', 'Go to My wallets'), to: '/wallets' },
      ],
    },
    {
      id: 'movil', icon: Smartphone, title: L('Móvil y sin conexión', 'Phone and offline'),
      intro: L('Puedes tener la app como un icono más en tu móvil, sin pasar por la tienda de aplicaciones.', 'You can have the app as an icon on your phone, without going through the app store.'),
      blocks: [
        { kind: 'steps', title: 'Android (Chrome)', items: [
          L('Abre la web en Chrome.', 'Open the website in Chrome.'),
          L('Pulsa el menú ⋮ (arriba a la derecha).', 'Tap the ⋮ menu (top right).'),
          L('Pulsa «Instalar aplicación» o «Añadir a pantalla de inicio».', 'Tap "Install app" or "Add to Home screen".'),
        ] },
        { kind: 'steps', title: 'iPhone (Safari)', items: [
          L('Abre la web en Safari.', 'Open the website in Safari.'),
          L('Pulsa el botón Compartir (el cuadrado con la flecha hacia arriba).', 'Tap the Share button (the square with the up arrow).'),
          L('Pulsa «Añadir a pantalla de inicio» y luego «Añadir».', 'Tap "Add to Home Screen" and then "Add".'),
        ] },
        { kind: 'list', title: L('Sin conexión', 'Offline'), items: [
          L('Si no tienes internet (en el avión, con poca cobertura…), la app se abre igualmente y te enseña los últimos datos guardados, con un aviso arriba.', 'If you have no internet (on a plane, poor coverage…), the app still opens and shows the last saved data, with a notice at the top.'),
          L('Con cuenta, se abre la última copia de tus wallets en modo lectura: no puedes cambiar nada hasta volver a tener internet.', 'With an account, the last copy of your wallets opens read-only: you cannot change anything until you are back online.'),
          L('Al volver la conexión, los datos se actualizan solos.', 'When the connection returns, data updates on its own.'),
          L('Funciona después de haber abierto la app al menos una vez con internet en ese dispositivo.', 'It works after you have opened the app at least once with internet on that device.'),
        ] },
        { kind: 'tip', text: L('Se abre a pantalla completa, como una app normal. Si inicias sesión, verás las mismas wallets que en el ordenador.', 'It opens full screen, like a normal app. If you sign in, you will see the same wallets as on your computer.') },
      ],
    },
    {
      id: 'seguridad', icon: ShieldCheck, title: L('Seguridad y estafas', 'Security and scams'),
      intro: L('Consejos para proteger tus criptomonedas mientras usas esta y cualquier otra app.', 'Tips to protect your crypto while using this or any other app.'),
      blocks: [
        { kind: 'warn', text: L('Nunca escribas tus 12 o 24 palabras secretas en ninguna web ni app. Esta aplicación nunca te las pedirá. Si alguien te las pide, es una estafa.', 'Never type your 12 or 24 secret words on any website or app. This app will never ask for them. If anyone asks for them, it is a scam.') },
        { kind: 'list', title: L('Trucos habituales que la app filtra', 'Common tricks the app filters'), items: [
          L('Tokens falsos: se llaman «USDT» o «USDC» pero no son los oficiales. La app solo cuenta los contratos oficiales y los marca como «No fiable».', 'Fake tokens: called "USDT" or "USDC" but not the official ones. The app only counts official contracts and labels the rest "Untrusted".'),
          L('Envenenamiento de direcciones: te envían 0 o casi 0 desde una dirección parecida a una tuya, para que la copies por error del historial.', 'Address poisoning: someone sends you 0 or almost 0 from an address that looks like one of yours, so you copy it from your history by mistake.'),
          L('Tokens regalo con webs («claim», «reward», «visit…»): nunca entres ni interactúes con ellos.', 'Gift tokens with websites ("claim", "reward", "visit…"): never visit or interact with them.'),
        ] },
        { kind: 'tip', text: L('Antes de enviar fondos, comprueba la dirección completa, no solo el principio y el final, y cópiala de la fuente original, nunca del historial.', 'Before sending funds, check the full address, not just the start and end, and copy it from the original source, never from your history.') },
        { kind: 'list', title: L('Privacidad', 'Privacy'), items: [
          L('Para consultar los saldos, tu navegador envía las direcciones públicas a servicios gratuitos de datos de blockchain (la lista está en Configuración).', 'To read balances, your browser sends public addresses to free blockchain data services (the list is in Settings).'),
          L('Sin publicidad, sin cookies de seguimiento y sin rastreadores.', 'No ads, no tracking cookies and no trackers.'),
        ] },
      ],
    },
    {
      id: 'faq', icon: HelpCircle, title: L('Preguntas frecuentes', 'FAQ'),
      intro: L('Respuestas a las dudas más comunes y limitaciones de los servicios gratuitos.', 'Answers to common questions and limits of the free services.'),
      blocks: [
        { kind: 'list', title: L('¿Por qué no veo…?', 'Why can’t I see…?'), items: [
          L('Movimientos en XDC: no hay un servicio gratuito que los ofrezca; solo se ve la moneda principal. En BNB Chain se ven los movimientos, pero el saldo solo incluye la moneda principal y los tokens más habituales.', 'Activity on XDC: no free service offers it; only the main coin is shown. On BNB Chain activity is shown, but the balance only includes the main coin and the most common tokens.'),
          L('XRP: el saldo incluye la reserva mínima que exige la red (unos pocos XRP que no se pueden enviar).', 'XRP: the balance includes the minimum reserve required by the network (a few XRP that cannot be sent).'),
          L('Movimientos antiguos de Solana: el servicio gratuito solo guarda los últimos 2-3 días. Los saldos sí son completos.', 'Older Solana activity: the free service only keeps the last 2-3 days. Balances are complete.'),
          L('Todo mi Bitcoin: añade todas las direcciones de tu wallet a la misma wallet.', 'All my Bitcoin: add all your wallet’s addresses to the same wallet.'),
          L('Un token que tengo: puede estar oculto por no tener precio fiable o por ser un saldo menor de 1. Desactiva los filtros en Configuración para verlo.', 'A token I hold: it may be hidden for having no reliable price or being under 1. Turn off the filters in Settings to see it.'),
        ] },
        { kind: 'list', title: L('Otras dudas', 'Other questions'), items: [
          L('«Valor histórico no disponible»: no hay precio de ese día para ese activo. Nunca usamos el precio de hoy en su lugar.', '"Historical value unavailable": there is no price for that day for that asset. We never use today’s price instead.'),
          L('«No se pudo actualizar»: el servicio gratuito está saturado. Se muestran los últimos datos guardados; prueba en unos minutos.', '"Could not refresh": the free service is busy. The last saved data is shown; try again in a few minutes.'),
          L('No veo los últimos cambios de la app: recarga con Ctrl + Shift + R (en Mac, Cmd + Shift + R).', 'I can’t see the latest app changes: reload with Ctrl + Shift + R (Mac: Cmd + Shift + R).'),
          L('¿Cuesta algo? No. La app es gratuita y no tiene suscripciones.', 'Does it cost anything? No. The app is free and has no subscriptions.'),
        ] },
      ],
    },
  ]
}

function BlockView({ b }: { b: Block }) {
  const { go } = useApp()
  const H = ({ children }: { children: ReactNode }) => <h3 className="mb-2 text-[15px] font-semibold">{children}</h3>
  switch (b.kind) {
    case 'p': return <p className="text-[14.5px] leading-relaxed">{b.text}</p>
    case 'steps': return (
      <div>{b.title && <H>{b.title}</H>}
        <ol className="space-y-2">{b.items.map((t, i) => <li key={i} className="flex gap-3 text-[14.5px] leading-relaxed"><span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary text-[12px] font-semibold text-white">{i + 1}</span><span>{t}</span></li>)}</ol>
      </div>
    )
    case 'list': return (
      <div>{b.title && <H>{b.title}</H>}
        <ul className="space-y-1.5">{b.items.map((t, i) => <li key={i} className="flex gap-2.5 text-[14.5px] leading-relaxed"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" /><span>{t}</span></li>)}</ul>
      </div>
    )
    case 'tip': return <div className="flex gap-3 rounded-xl border border-primary/20 bg-primary/[.06] p-4 text-[14px] leading-relaxed"><Lightbulb className="mt-0.5 h-5 w-5 shrink-0 text-primary" /><span>{b.text}</span></div>
    case 'warn': return <div className="flex gap-3 rounded-xl border border-pending/30 bg-pending/10 p-4 text-[14px] leading-relaxed"><AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-pending" /><span>{b.text}</span></div>
    case 'go': return <div><Button variant="primary" size="lg" onClick={() => go(b.to)}>{b.label}<ChevronRight className="h-4 w-4" /></Button></div>
  }
}

export default function Tutorial() {
  const { L, route, setParam, shared } = useApp()
  const list = topics(L).filter(t => !(shared && (t.id === 'cuenta')))
  const current = list.find(t => t.id === route.params.get('t')) ?? list[0]
  const i = list.indexOf(current)
  // En el móvil, la subpestaña activa se desplaza a la vista.
  useEffect(() => { document.getElementById('tut-' + current.id)?.scrollIntoView({ inline: 'center', block: 'nearest' }) }, [current.id])
  const open = (id: string) => { setParam('t', id); document.getElementById('main')?.scrollTo({ top: 0 }) }
  return (
    <div className="animate-fade-in">
      <PageTitle title={L('Tutorial', 'Tutorial')} subtitle={L('Todo lo que puedes hacer con la app, explicado paso a paso.', 'Everything you can do with the app, explained step by step.')} />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
        <nav aria-label={L('Temas del tutorial', 'Tutorial topics')} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-col lg:gap-1 lg:overflow-visible lg:px-0" role="tablist">
          {list.map(t => {
            const Icon = t.icon, on = t.id === current.id
            return (
              <button key={t.id} id={'tut-' + t.id} role="tab" aria-selected={on} onClick={() => open(t.id)} className={cn('focus-ring flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-xl px-3.5 py-2.5 text-left text-[14px] font-medium transition-colors lg:whitespace-normal', on ? 'bg-primary text-white lg:bg-primary/10 lg:text-primary' : 'bg-surface text-muted ring-1 ring-line hover:text-fg lg:bg-transparent lg:ring-0 lg:hover:bg-raised')}>
                <Icon className="h-[18px] w-[18px] shrink-0" />{t.title}
              </button>
            )
          })}
        </nav>
        <Card className="rounded-2xl p-5 md:p-7" role="tabpanel">
          <div className="flex items-start gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><current.icon className="h-5 w-5" /></span>
            <div><div className="text-[12px] font-medium uppercase tracking-wide text-muted">{L(`Tema ${i + 1} de ${list.length}`, `Topic ${i + 1} of ${list.length}`)}</div><h2 className="text-[22px] font-semibold tracking-tight">{current.title}</h2></div>
          </div>
          <p className="mt-3 text-[15px] leading-relaxed text-muted">{current.intro}</p>
          <div className="mt-5 space-y-5">{current.blocks.map((b, k) => <BlockView key={k} b={b} />)}</div>
          <div className="mt-8 flex items-center justify-between gap-3 border-t border-line pt-5">
            {i > 0 ? <Button variant="ghost" size="md" onClick={() => open(list[i - 1].id)}><ChevronLeft className="h-4 w-4" />{list[i - 1].title}</Button> : <span />}
            {i < list.length - 1 && <Button variant="outline" size="md" onClick={() => open(list[i + 1].id)}>{list[i + 1].title}<ChevronRight className="h-4 w-4" /></Button>}
          </div>
        </Card>
      </div>
      <p className="mt-4 flex items-center justify-center gap-1.5 text-center text-[12px] text-faint"><Lock className="h-3.5 w-3.5" />{L('Solo consulta: la app nunca te pedirá claves, frases semilla ni firmas.', 'Read-only: the app will never ask for keys, seed phrases or signatures.')}</p>
    </div>
  )
}
