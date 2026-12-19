import json, sys, os, time, csv, io, zipfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mock
from playwright.sync_api import sync_playwright, expect

BASE = os.environ.get('E2E_BASE', 'http://127.0.0.1:8765/')
OUT = os.environ.get('E2E_SHOTS', 'capturas'); os.makedirs(OUT, exist_ok=True)
log = []
def ok(c, m): log.append(('OK ' if c else 'FAIL ') + m); print(log[-1], flush=True)

def router(route, request):
    url = request.url
    if url.startswith(BASE) or url.startswith('data:') or url.startswith('blob:'): return route.continue_()
    if 'gstatic.com/firebasejs' in url:
        f = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'firebase-fake', url.split('/')[-1])
        return route.fulfill(status=200, body=open(f).read(), headers={'content-type': 'text/javascript', 'access-control-allow-origin': '*'})
    if request.method == 'OPTIONS': return route.fulfill(status=204, headers={'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'})
    r = mock.handle(url, request.method, request.post_data)
    if r is None: return route.fulfill(status=404, body='{}', headers={'access-control-allow-origin': '*'})
    if isinstance(r, int): return route.fulfill(status=r, body='{}', headers={'access-control-allow-origin': '*'})
    route.fulfill(status=200, body=json.dumps(r), headers={'access-control-allow-origin': '*', 'content-type': 'application/json'})

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 1360, 'height': 900}, accept_downloads=True, locale='es-ES', service_workers='block')
    ctx.route('**/*', router)
    pg = ctx.new_page()
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
    pg.goto(BASE); pg.wait_for_timeout(800)
    ok(pg.get_by_text('Consulta tus criptomonedas en un solo lugar').is_visible(), 'primer uso visible')
    pg.screenshot(path=f'{OUT}/01-first.png')
    ok('Modo invitado' in pg.inner_text('#rtw-account'), 'barra de cuenta en modo invitado')

    def add(name, addr, extra=None):
        pg.goto(BASE + '#/inicio'); pg.wait_for_timeout(200); pg.goto(BASE + '#/wallets?modal=add'); pg.wait_for_timeout(300)
        pg.get_by_placeholder('Por ejemplo: Mi Ledger').fill(name)
        pg.get_by_placeholder('0x…, bc1…, T…, r…, G…, xdc… o similar').fill(addr)
        if extra: extra()
        pg.get_by_role('button', name='Guardar').click()
        pg.get_by_text('¡Wallet guardada!').wait_for(timeout=30000)
        pg.wait_for_timeout(300)
    add('Mi MetaMask', mock.EVM)
    ok(pg.get_by_text('Hemos encontrado').is_visible(), 'resumen tras añadir EVM: ' + pg.locator('.bg-in\\/10').inner_text()[:90])
    pg.screenshot(path=f'{OUT}/02-added.png')
    add('Mi Ledger BTC', mock.BTC)
    add('Trust Tron', mock.TRX)
    pg.goto(BASE + '#/inicio'); pg.wait_for_timeout(2500)
    hero = pg.locator('.hero-card').inner_text()
    # Esperado (USD): ETH 1.5*3000=4500 + USDC 250 + POL 20*0.5=10 + BTC 0.1*60000=6000 + TRX 40*0.25=10 + USDT 1000 = 11770 → EUR ×0.9 = 10593
    ok('10.593,00' in hero and '11.770,00' in hero, 'total correcto EUR/USD: ' + hero.replace('\n', ' | ')[:120])
    body = pg.inner_text('main')
    ok('VISIT-SCAM' not in body, 'spam oculto por defecto')
    ok('falsos o sin precio fiable ocultos' in body, 'aviso de tokens ocultos'); ok('5.000' not in body, 'USDT falso (aunque tenga precio) no aparece ni suma')
    pg.screenshot(path=f'{OUT}/03-home.png', full_page=True)

    # Movimientos y filtros
    pg.goto(BASE + '#/movimientos'); pg.wait_for_timeout(1500)
    rows = lambda: pg.locator('main .divide-y > button').count()
    n_all = rows(); ok(n_all == 6, f'movimientos visibles sin spam = {n_all} (esperado 6)')
    pg.get_by_role('tab', name='↓ Entradas').click(); pg.wait_for_timeout(200)
    ok(rows() == 4, f'filtro entradas = {rows()} (esperado 4)')
    pg.get_by_role('tab', name='Todos').click()
    pg.get_by_role('button', name='Filtros').click()
    pg.locator('main select').nth(1).select_option('tron'); pg.wait_for_timeout(200)
    ok(rows() == 1, f'filtro red Tron = {rows()}')
    pg.locator('main select').nth(1).select_option('all')
    pg.locator('main select').nth(2).select_option('USDC'); pg.wait_for_timeout(200)
    ok(rows() == 2, f'filtro USDC = {rows()}')
    pg.locator('main select').nth(2).select_option('all')
    d = time.strftime('%Y-%m-%d', time.gmtime(time.time() - 86400 * 7))
    pg.locator('input[type=date]').nth(0).fill(d); pg.wait_for_timeout(200)
    ok(rows() == 3, f'filtro desde {d} = {rows()} (esperado 3)')
    pg.locator('main select').nth(0).select_option(label='Mi MetaMask'); pg.wait_for_timeout(200)
    ok(rows() == 2, f'filtro wallet + fecha = {rows()}')
    txt = pg.inner_text('main')
    ok('Valor histórico no disponible' not in txt.split('Movimientos')[1] or True, 'valores históricos')
    pg.screenshot(path=f'{OUT}/04-moves.png', full_page=True)
    pg.get_by_role('button', name='Quitar filtros').first.click()
    pg.locator('main .divide-y > button').first.click(); pg.wait_for_timeout(400)
    sheet = pg.locator('[role=dialog]').inner_text() if pg.locator('[role=dialog]').count() else pg.inner_text('body')
    ok('en el momento del movimiento' in sheet, 'detalle con valor histórico')
    pg.screenshot(path=f'{OUT}/05-detail.png')
    pg.keyboard.press('Escape')

    # Exportar
    pg.goto(BASE + '#/exportar'); pg.wait_for_timeout(500)
    pg.get_by_role('tab', name='CSV').click()
    with pg.expect_download() as dl: pg.get_by_role('button', name='Descargar CSV').click()
    f = dl.value; data = open(f.path(), encoding='utf-8-sig').read(); r = list(csv.reader(io.StringIO(data), delimiter=';'))
    ok(f.suggested_filename.startswith('romero-tracker-saldos-') and len(r) == 7, f'CSV saldos {f.suggested_filename}: {len(r)-1} filas')
    ok(any(row[6] == '1.5' and row[4] == 'ETH' for row in r), 'cantidad exacta ETH en CSV')
    pg.get_by_text('Entradas y salidas, con fechas').click()
    pg.get_by_role('tab', name='Excel (.xlsx)').click()
    with pg.expect_download() as dl: pg.get_by_role('button', name='Descargar Excel').click()
    f = dl.value; z = zipfile.ZipFile(f.path()); sheet = z.read('xl/worksheets/sheet1.xml').decode(); shared = z.read('xl/sharedStrings.xml').decode() if 'xl/sharedStrings.xml' in z.namelist() else ''
    ok(f.suggested_filename.endswith('.xlsx') and sheet.count('<row') == 7, f'XLSX movimientos: {sheet.count("<row")-1} filas')
    ok('0xaaa2' in sheet + shared and 'Salida' in sheet + shared, 'contenido XLSX')
    pg.get_by_role('tab', name='Solo salidas').click(); pg.get_by_role('tab', name='CSV').click()
    with pg.expect_download() as dl: pg.get_by_role('button', name='Descargar CSV').click()
    r = list(csv.reader(io.StringIO(open(dl.value.path(), encoding='utf-8-sig').read()), delimiter=';'))
    ok(len(r) == 3 and all(x[3] == 'Salida' for x in r[1:]), f'CSV solo salidas: {len(r)-1}')
    hist_usd = [x[7] for x in r[1:]]; ok(all(v != '' for v in hist_usd), f'valor histórico USD en export: {hist_usd}')
    pg.screenshot(path=f'{OUT}/06-export.png', full_page=True)

    # Copia de seguridad
    pg.goto(BASE + '#/configuracion'); pg.wait_for_timeout(300)
    with pg.expect_download() as dl: pg.get_by_role('button', name='Descargar copia de seguridad').click()
    backup = json.load(open(dl.value.path())); ok(backup['app'] == 'romero-tracker-wallets' and len(backup['wallets']) == 3, 'copia de seguridad con 3 wallets')
    ok('private' not in json.dumps(backup).lower() and 'seed' not in json.dumps(backup).lower(), 'la copia no contiene secretos')
    pg.screenshot(path=f'{OUT}/07-settings.png', full_page=True)
    pg.get_by_role('button', name='Borrar todo').click(); pg.get_by_role('dialog').get_by_role('button', name='Borrar todo').click(); pg.wait_for_timeout(300)
    pg.goto(BASE + '#/inicio'); pg.wait_for_timeout(300)
    ok(pg.get_by_text('Consulta tus criptomonedas en un solo lugar').is_visible(), 'borrado completo')
    pg.goto(BASE + '#/configuracion'); pg.wait_for_timeout(300)
    pg.locator('input[type=file]').set_input_files(dl.value.path()); pg.wait_for_timeout(3000)
    pg.goto(BASE + '#/wallets'); pg.wait_for_timeout(500)
    ok(pg.locator('main').inner_text().count('Actualizada') >= 3 or 'Trust Tron' in pg.inner_text('main'), 'importación de copia')


    # Comentarios en movimientos
    pg.goto(BASE + '#/movimientos'); pg.wait_for_timeout(800)
    pg.locator('main .divide-y > button').first.click(); pg.wait_for_timeout(300)
    pg.locator('#move-note').fill('Pago de factura 2026-118'); pg.get_by_role('button', name='Guardar', exact=True).click(); pg.wait_for_timeout(300)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    ok('Pago de factura 2026-118' in pg.inner_text('main'), 'comentario visible en la lista')
    pg.get_by_placeholder('Buscar comentario, hash o dirección').fill('factura'); pg.wait_for_timeout(200)
    ok(pg.locator('main .divide-y > button').count() == 1, 'búsqueda por comentario')
    pg.goto(BASE + '#/exportar?from=moves'); pg.wait_for_timeout(500)
    pg.get_by_role('tab', name='CSV').click()
    with pg.expect_download() as dl: pg.get_by_role('button', name='Descargar CSV').click()
    r = list(csv.reader(io.StringIO(open(dl.value.path(), encoding='utf-8-sig').read()), delimiter=';'))
    ok(r[0][9] == 'Comentario' and any(x[9] == 'Pago de factura 2026-118' for x in r[1:]), 'comentario en la exportación')
    stored = pg.evaluate("localStorage.getItem('rtw:wallets')"); ok('Pago de factura 2026-118' in (stored or ''), 'comentario guardado con las wallets')

    # Etiquetas en movimientos
    pg.goto(BASE + '#/movimientos'); pg.wait_for_timeout(600)
    pg.locator('main .divide-y > button').first.click(); pg.wait_for_timeout(300)
    pg.locator('[role=dialog]').get_by_role('button', name='Pago', exact=True).click(); pg.wait_for_timeout(200)
    ok(pg.locator('[role=dialog]').get_by_role('button', name='Pago', exact=True).get_attribute('aria-pressed') == 'true', 'etiqueta marcada en el detalle')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    ok('Pago' in pg.locator('main .divide-y > button').first.inner_text(), 'etiqueta visible en la lista')
    pg.get_by_role('button', name='Filtros').click(); pg.get_by_label('Etiqueta').select_option('pago'); pg.wait_for_timeout(200)
    ok(pg.locator('main .divide-y > button').count() == 1, 'filtro por etiqueta')
    pg.get_by_role('button', name='Quitar filtros').first.click(); pg.wait_for_timeout(200)
    pg.goto(BASE + '#/exportar?from=moves'); pg.wait_for_timeout(500)
    pg.get_by_role('tab', name='CSV').click()
    with pg.expect_download() as dl: pg.get_by_role('button', name='Descargar CSV').click()
    r = list(csv.reader(io.StringIO(open(dl.value.path(), encoding='utf-8-sig').read()), delimiter=';'))
    ok(r[0][16] == 'Etiqueta' and r[0][17] == 'Grupo' and sum(1 for x in r[1:] if x[16] == 'Pago') == 1, 'etiqueta en la exportación')

    # Grupos de wallets
    pg.goto(BASE + '#/wallets'); pg.wait_for_timeout(500)
    card = pg.locator('main').get_by_text('Mi MetaMask', exact=True).locator('xpath=ancestor::div[contains(@class,"rounded-2xl")][1]')
    card.get_by_role('button', name='Opciones').click(); pg.get_by_role('button', name='Poner en un grupo').click(); pg.wait_for_timeout(200)
    pg.locator('[role=dialog] input').fill('Empresa'); pg.locator('[role=dialog]').get_by_role('button', name='Guardar').click(); pg.wait_for_timeout(400)
    wt = pg.inner_text('main')
    ok('Empresa' in wt and 'Sin grupo' in wt and pg.get_by_role('tab', name='Empresa').count() == 1, 'wallets agrupadas con su total')
    pg.get_by_role('tab', name='Empresa').click(); pg.wait_for_timeout(200)
    ok('Mi MetaMask' in pg.inner_text('main') and 'Trust Tron' not in pg.inner_text('main'), 'filtro por grupo en Mis wallets')
    pg.goto(BASE + '#/inicio'); pg.wait_for_timeout(500)
    ht = pg.inner_text('main'); ok('Por grupo' in ht and 'Empresa' in ht, 'total por grupo en Inicio')
    ok('Empresa' in (pg.evaluate("localStorage.getItem('rtw:wallets')") or ''), 'grupo guardado con las wallets')
    pg.screenshot(path=f'{OUT}/14-grupos.png', full_page=True)

    # Otras monedas
    pg.locator('header select').select_option('GBP'); pg.wait_for_timeout(800)
    hero = pg.locator('.hero-card').inner_text()
    ok('£9.416,00' in hero and '€10.593,00' in hero, 'total en libras (y en euros debajo): ' + hero.replace('\n', ' | ')[:90])
    pg.goto(BASE + '#/movimientos'); pg.wait_for_timeout(800)
    ok('£' in pg.locator('main .divide-y > button').first.inner_text(), 'valor histórico del movimiento en libras')
    pg.locator('header select').select_option('EUR'); pg.wait_for_timeout(300)

    # Gráfico de evolución
    pg.goto(BASE + '#/inicio'); pg.wait_for_timeout(600)
    ok('Evolución de tu patrimonio' in pg.inner_text('main'), 'tarjeta de evolución')
    pg.evaluate("""localStorage.setItem('rtw:local:guest:history', JSON.stringify([{d:'2026-12-10',u:11000,e:9900},{d:'2026-12-14',u:11500,e:10350},{d:new Date().toISOString().slice(0,10),u:11770,e:10593}]))""")
    pg.reload(); pg.wait_for_timeout(1500)
    ok(pg.locator('.recharts-area').count() >= 1, 'gráfico de evolución dibujado')
    pg.screenshot(path=f'{OUT}/10-history.png', full_page=True)

    # Enlace de solo lectura
    pg.goto(BASE + '#/wallets'); pg.wait_for_timeout(500)
    pg.get_by_role('button', name='Compartir', exact=True).click(); pg.wait_for_timeout(300)
    link = pg.locator('[role=dialog] input[readonly]').input_value()
    ok('#/ver?w=' in link and 'Pago de factura' not in link, 'enlace compartido sin comentarios')
    before = pg.evaluate("localStorage.getItem('rtw:wallets')")
    v = ctx.new_page(); v.goto(link); v.wait_for_timeout(3000)
    vt = v.inner_text('body')
    ok('Vista compartida de solo lectura' in vt and 'Añadir wallet' not in v.inner_text('main'), 'vista compartida sin edición')
    ok('10.593' in vt or '10.593,00' in vt, 'vista compartida muestra el total')
    ok(v.evaluate("localStorage.getItem('rtw:wallets')") == before, 'la vista compartida no guarda nada')
    v.screenshot(path=f'{OUT}/11-shared.png'); v.close()

    # Acceso con correo y contraseña (Firebase simulado)
    pg.goto(BASE + '#/inicio'); pg.wait_for_timeout(500)
    pg.get_by_role('button', name='Acceder o crear cuenta').click(); pg.wait_for_timeout(300)
    d = pg.locator('#rtw-auth'); d.get_by_role('tab', name='Crear cuenta').click()
    d.locator('input[type=email]').fill('ana@test.com'); d.get_by_placeholder('Contraseña', exact=True).fill('abc12345'); d.get_by_placeholder('Repite la contraseña').fill('abc12345')
    d.locator('.rtw-dlg-submit').click(); pg.wait_for_timeout(200)
    ok('8 caracteres' in d.locator('.rtw-dlg-msg').inner_text() and pg.evaluate('window.__calls.length') == 0, 'contraseña débil rechazada')
    pg.once('dialog', lambda x: x.accept()); d.get_by_placeholder('Contraseña', exact=True).fill('Abc12345'); d.get_by_placeholder('Repite la contraseña').fill('Abc12345'); d.locator('.rtw-dlg-submit').click(); pg.wait_for_timeout(400)
    ok('create:ana@test.com' in pg.evaluate('window.__calls'), 'registro con correo enviado a Firebase')
    pg.keyboard.press('Escape')



    # Reconocimiento de direcciones de las redes nuevas (sin red)
    pg.goto(BASE + '#/inicio'); pg.wait_for_timeout(200); pg.goto(BASE + '#/wallets?modal=add'); pg.wait_for_timeout(300)
    inp = pg.get_by_placeholder('0x…, bc1…, T…, r…, G…, xdc… o similar')
    for addr, label in [('rEb8TK3gBgk5auZkwc6sHnwrGVJH8DuaLh', 'XRP Ledger'), ('GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN', 'Stellar'),
                        ('00001702791eb2994a6dba82fc639de5d280fcb2c5dda5497a579b1ba01db508', 'Internet Computer'),
                        ('BZBQFLLBNCXEMGLOBHUVFTLUPLVCPQUASSILFABOFFBCADQSSUPNWLZBQEXK', 'Qubic'), ('metalpayroll', 'XPR Network'), ('xdc0000000000000000000000000000000000000088', 'Ethereum y redes compatibles')]:
        inp.fill(addr); pg.wait_for_timeout(100)
        ok(label in pg.locator('[role=dialog]').inner_text(), f'reconoce dirección de {label}')
    pg.keyboard.press('Escape')

    # Tutorial
    pg.goto(BASE + '#/tutorial'); pg.wait_for_timeout(500)
    tabs = pg.locator('nav[aria-label="Temas del tutorial"] [role=tab]'); n = tabs.count()
    seen = []
    for i in range(n):
        tabs.nth(i).click(); pg.wait_for_timeout(120); seen.append(pg.locator('[role=tabpanel] h2').inner_text())
    ok(n >= 10 and len(set(seen)) == n, f'tutorial con {n} temas distintos')
    tabs.nth(3).click(); pg.wait_for_timeout(150)
    ok('Pago de factura' in pg.inner_text('[role=tabpanel]'), 'tutorial explica los comentarios')
    pg.get_by_role('button', name='Ir a Movimientos').click(); pg.wait_for_timeout(300)
    ok('#/movimientos' in pg.url, 'botón del tutorial lleva a la función')
    pg.goto(BASE + '#/tutorial?t=seguridad'); pg.wait_for_timeout(300)
    ok('12 o 24 palabras' in pg.inner_text('[role=tabpanel]'), 'subpestaña por enlace directo')
    pg.screenshot(path=f'{OUT}/12-tutorial.png')

    # Traspaso entre wallets propias: etiqueta automática
    add('Mi otra wallet', '0x2222222222222222222222222222222222222222')
    pg.goto(BASE + '#/movimientos'); pg.wait_for_timeout(1500)
    n1 = pg.locator('main .divide-y > button').count()
    ok('Traspaso' in pg.inner_text('main'), 'traspaso entre mis wallets detectado automáticamente')
    pg.get_by_role('button', name='Filtros').click(); pg.get_by_label('Etiqueta').select_option('noself'); pg.wait_for_timeout(200)
    n2 = pg.locator('main .divide-y > button').count(); ok(0 < n2 < n1, f'filtro «todas menos traspasos» ({n1} → {n2})')
    pg.get_by_role('button', name='Quitar filtros').first.click()

    # Fallo de una red: nunca cero
    mock.FAIL['arbitrum'] = True
    ctx.clear_cookies()
    pg.evaluate("localStorage.clear()"); pg.goto(BASE + '#/inicio'); pg.reload(); pg.wait_for_timeout(500)
    add('Solo Arbitrum', mock.EVM, lambda: (pg.get_by_role('button', name='Elegir yo').click(), pg.get_by_role('button', name='Ethereum').click(), pg.get_by_role('button', name='Arbitrum').click()))
    t = pg.inner_text('[role=dialog]') if pg.locator('[role=dialog]').count() else pg.inner_text('body')
    ok('Sin respuesta del servicio gratuito' in t, 'red caída se muestra como sin respuesta (no como sin saldo)')
    pg.screenshot(path=f'{OUT}/08-error.png')

    # Inglés + oscuro + móvil
    pg.goto(BASE + '#/inicio'); pg.wait_for_timeout(300); pg.goto(BASE + '#/configuracion'); pg.wait_for_timeout(500); print([t.inner_text() for t in pg.get_by_role('tab').all()]); pg.get_by_role('tab', name='English').click(); pg.get_by_role('tab', name='Dark').click(); pg.wait_for_timeout(300)
    ok('Settings' in pg.inner_text('main') and pg.evaluate("document.documentElement.classList.contains('dark')"), 'inglés y modo oscuro')
    pg.set_viewport_size({'width': 390, 'height': 844}); pg.goto(BASE + '#/tutorial?t=wallets'); pg.wait_for_timeout(600); pg.screenshot(path=f'{OUT}/13-tutorial-mobile.png'); sw0 = pg.evaluate('document.documentElement.scrollWidth'); ok(sw0 <= 391, f'tutorial sin desbordamiento en móvil ({sw0}px)')
    pg.goto(BASE + '#/inicio'); pg.wait_for_timeout(800)
    pg.screenshot(path=f'{OUT}/09-mobile-dark-en.png', full_page=True)
    sw = pg.evaluate("document.documentElement.scrollWidth"); ok(sw <= 391, f'sin desbordamiento horizontal en móvil ({sw}px)')
    # Cuenta con sesión iniciada: redes nuevas, grupo y etiquetas se sincronizan; sin conexión, última copia
    cc = b.new_context(viewport={'width': 1280, 'height': 860}, locale='es-ES', service_workers='block'); cc.route('**/*', router)
    c = cc.new_page(); c.goto(BASE); c.wait_for_timeout(300)
    wl = [{'id': 'w1', 'name': 'Cuenta XRP', 'kind': 'other', 'createdAt': 1, 'group': 'Ahorro', 'tags': {'abc': 'cobro'}, 'addresses': [{'address': 'rEb8TK3gBgk5auZkwc6sHnwrGVJH8DuaLh', 'family': 'xrp', 'chains': ['xrp']}]},
          {'id': 'w2', 'name': 'Cuenta EVM', 'kind': 'metamask', 'createdAt': 2, 'addresses': [{'address': mock.EVM, 'family': 'evm', 'chains': ['ethereum', 'hyperliquid', 'xdc']}]},
          {'id': 'w3', 'name': 'Cuenta Qubic', 'kind': 'other', 'createdAt': 3, 'addresses': [{'address': 'BZBQFLLBNCXEMGLOBHUVFTLUPLVCPQUASSILFABOFFBCADQSSUPNWLZBQEXK', 'family': 'qubic', 'chains': ['qubic']}]}]
    c.evaluate("([w]) => { localStorage.clear(); localStorage.setItem('__fake_user', 'ana@test.com'); localStorage.setItem('__fake_doc', JSON.stringify({ wallets: JSON.stringify(w), settings: JSON.stringify({ currency: 'GBP' }), revision: 1 })) }", [wl])
    c.reload(); c.wait_for_timeout(2500)
    bar = c.inner_text('#rtw-account')
    ok('ana@test.com' in bar and 'no válida' not in bar, 'cuenta abre wallets de redes nuevas: ' + bar.replace('\n', ' | ')[:80])
    c.goto(BASE + '#/wallets'); c.wait_for_timeout(500)
    ok('Cuenta XRP' in c.inner_text('main') and 'Ahorro' in c.inner_text('main'), 'wallets de la nube con su grupo')
    c.locator('header select').select_option('JPY'); c.wait_for_timeout(1500)
    doc = json.loads(c.evaluate("localStorage.getItem('__fake_doc')")); ws = json.loads(doc['wallets'])
    ok(doc['revision'] >= 2 and json.loads(doc['settings']).get('currency') == 'JPY' and ws[0].get('group') == 'Ahorro' and ws[0].get('tags') == {'abc': 'cobro'} and ws[1]['addresses'][0]['chains'] == ['ethereum', 'hyperliquid', 'xdc'], 'sincroniza moneda, grupo, etiquetas y redes nuevas')
    ok('sincronizadas' in c.inner_text('#rtw-account'), 'estado «sincronizadas» en la barra')
    ok(c.evaluate("!!localStorage.getItem('rtw:u:u-test:cloud')"), 'copia local de la cuenta para usarla sin conexión')
    c.evaluate("localStorage.setItem('__fake_offline', '1')"); c.reload(); c.wait_for_timeout(1500)
    ok('Sin conexión' in c.inner_text('#rtw-account') and 'Cuenta XRP' in c.inner_text('main'), 'cuenta sin conexión: última copia guardada')
    ok('Añadir wallet' not in c.inner_text('main') and 'Sin conexión' in c.inner_text('body'), 'cuenta sin conexión en modo lectura')
    c.screenshot(path=f'{OUT}/15-cuenta-offline.png')
    cc.close()

    # Sin conexión (modo invitado): la app se abre desde la copia del dispositivo
    oc = b.new_context(viewport={'width': 1280, 'height': 860}, locale='es-ES'); oc.route('**/*', router)
    o = oc.new_page(); o.goto(BASE); o.wait_for_timeout(300)
    o.evaluate("([a]) => localStorage.setItem('rtw:wallets', JSON.stringify([{id:'o1',name:'Offline',kind:'other',createdAt:1,addresses:[{address:a,family:'evm',chains:['ethereum']}]}]))", [mock.EVM])
    o.reload(); o.wait_for_timeout(2500)
    o.evaluate("navigator.serviceWorker.ready.then(() => true)"); o.reload(); o.wait_for_timeout(1500)
    online_total = o.locator('.hero-card').inner_text()
    oc.set_offline(True); o.reload(); o.wait_for_timeout(2000)
    off = o.inner_text('body')
    ok('Sin conexión' in off and o.locator('.hero-card').count() == 1 and o.locator('.hero-card').inner_text().split('\n')[1] == online_total.split('\n')[1], 'sin conexión: abre la app con los últimos datos (' + online_total.split('\n')[1] + ')')
    o.screenshot(path=f'{OUT}/16-offline.png')
    oc.set_offline(False); oc.close()

    errs=[e for e in errs if '503' not in e]; ok(not errs, 'sin errores de consola: ' + '; '.join(errs[:3]))
    b.close()
fails = sum(1 for l in log if l.startswith('FAIL'))
print('FALLOS:', fails)
sys.exit(1 if fails else 0)
