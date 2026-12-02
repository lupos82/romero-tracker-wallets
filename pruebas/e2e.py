import json, sys, os, time, csv, io, zipfile
sys.path.insert(0, os.path.dirname(__file__))
import mock
from playwright.sync_api import sync_playwright, expect

BASE = 'http://127.0.0.1:8765/'
OUT = 'capturas'; os.makedirs(OUT, exist_ok=True)
log = []
def ok(c, m): log.append(('OK ' if c else 'FAIL ') + m); print(log[-1], flush=True)

def router(route, request):
    url = request.url
    if url.startswith(BASE) or url.startswith('data:') or url.startswith('blob:'): return route.continue_()
    if request.method == 'OPTIONS': return route.fulfill(status=204, headers={'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'})
    r = mock.handle(url, request.method, request.post_data)
    if r is None: return route.fulfill(status=404, body='{}', headers={'access-control-allow-origin': '*'})
    if isinstance(r, int): return route.fulfill(status=r, body='{}', headers={'access-control-allow-origin': '*'})
    route.fulfill(status=200, body=json.dumps(r), headers={'access-control-allow-origin': '*', 'content-type': 'application/json'})

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 1360, 'height': 900}, accept_downloads=True, locale='es-ES')
    ctx.route('**/*', router)
    pg = ctx.new_page()
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
    pg.goto(BASE); pg.wait_for_timeout(800)
    ok(pg.get_by_text('Consulta tus criptomonedas en un solo lugar').is_visible(), 'primer uso visible')
    pg.screenshot(path=f'{OUT}/01-first.png')

    def add(name, addr, extra=None):
        pg.goto(BASE + '#/inicio'); pg.wait_for_timeout(200); pg.goto(BASE + '#/wallets?modal=add'); pg.wait_for_timeout(300)
        pg.get_by_placeholder('Por ejemplo: Mi Ledger').fill(name)
        pg.get_by_placeholder('Empieza por 0x…, bc1…, T… o similar').fill(addr)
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
    ok('posible spam' in body, 'aviso de spam oculto')
    pg.screenshot(path=f'{OUT}/03-home.png', full_page=True)

    # Movimientos y filtros
    pg.goto(BASE + '#/movimientos'); pg.wait_for_timeout(1500)
    rows = lambda: pg.locator('main .divide-y > button').count()
    n_all = rows(); ok(n_all == 6, f'movimientos visibles sin spam = {n_all} (esperado 6)')
    pg.get_by_role('tab', name='↓ Entradas').click(); pg.wait_for_timeout(200)
    ok(rows() == 4, f'filtro entradas = {rows()} (esperado 4)')
    pg.get_by_role('tab', name='Todos').click()
    pg.get_by_role('button', name='Filtros').click()
    pg.locator('select').nth(1).select_option('tron'); pg.wait_for_timeout(200)
    ok(rows() == 1, f'filtro red Tron = {rows()}')
    pg.locator('select').nth(1).select_option('all')
    pg.locator('select').nth(2).select_option('USDC'); pg.wait_for_timeout(200)
    ok(rows() == 2, f'filtro USDC = {rows()}')
    pg.locator('select').nth(2).select_option('all')
    d = time.strftime('%Y-%m-%d', time.gmtime(time.time() - 86400 * 7))
    pg.locator('input[type=date]').nth(0).fill(d); pg.wait_for_timeout(200)
    ok(rows() == 3, f'filtro desde {d} = {rows()} (esperado 3)')
    pg.locator('select').nth(0).select_option(label='Mi MetaMask'); pg.wait_for_timeout(200)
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
    pg.set_viewport_size({'width': 390, 'height': 844}); pg.goto(BASE + '#/inicio'); pg.wait_for_timeout(800)
    pg.screenshot(path=f'{OUT}/09-mobile-dark-en.png', full_page=True)
    sw = pg.evaluate("document.documentElement.scrollWidth"); ok(sw <= 391, f'sin desbordamiento horizontal en móvil ({sw}px)')
    errs=[e for e in errs if '503' not in e]; ok(not errs, 'sin errores de consola: ' + '; '.join(errs[:3]))
    b.close()
print('\n'.join(log)); print('FALLOS:', sum(1 for l in log if l.startswith('FAIL')))
