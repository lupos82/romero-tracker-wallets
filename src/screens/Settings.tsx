import { DatabaseBackup, Download, Eye, Languages, Moon, Sun, Trash2, Upload } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import { download } from '../lib/exporters'
import { ymd } from '../lib/format'
import { PROVIDERS } from '../lib/providers'
import { CurrencySelect } from '../components/shell'
import { useApp } from '../lib/store'
import { PageTitle, WatchOnlyNote } from '../components/brand'
import { Button, Card, Modal, Segmented, Switch } from '../components/ui'

function Row({ title, desc, children }: { title: string; desc?: string; children: ReactNode }) {
  return <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4 last:border-0"><div className="min-w-[200px] flex-1"><div className="text-[15px] font-medium">{title}</div>{desc && <div className="text-[13px] text-muted">{desc}</div>}</div>{children}</div>
}

export default function Settings() {
  const { theme, setTheme, currency, setCurrency, lang, setLang, hideSmall, setHideSmall, hideSpam, setHideSpam, toast, wallets, exportBackup, importBackup, wipe, L } = useApp()
  const [confirmWipe, setConfirmWipe] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const onFile = async (fl: FileList | null) => {
    const f = fl?.[0]; if (!f) return
    try {
      const n = importBackup(await f.text())
      toast(n ? { title: L(`${n} wallet(s) importada(s)`, `${n} wallet(s) imported`), body: L('Consultando sus saldos…', 'Reading their balances…'), kind: 'ok' } : { title: L('No había wallets nuevas en la copia', 'No new wallets in the backup'), kind: 'info' })
    } catch { toast({ title: L('Este archivo no es una copia válida de Romero’s Tracker Wallets', 'This file is not a valid Romero’s Tracker Wallets backup'), kind: 'error' }) }
    if (file.current) file.current.value = ''
  }
  return (
    <div className="animate-fade-in space-y-5">
      <PageTitle title={L('Configuración', 'Settings')} />
      <Card className="rounded-2xl">
        <Row title={L('Moneda principal', 'Main currency')} desc={L('Debajo del total se muestra también en dólares (o en euros, si eliges dólares). Tipo de cambio de mercado en vivo (Coinbase); si no responde, el del Banco Central Europeo.', 'The total is also shown below in dollars (or in euros if you pick dollars). Live market exchange rate (Coinbase); if unavailable, the European Central Bank rate.')}><CurrencySelect value={currency} onChange={setCurrency} /></Row>
        <Row title={L('Idioma', 'Language')}><Segmented value={lang} onChange={setLang} options={[{ id: 'es', label: <><Languages className="h-3.5 w-3.5" />Español</> }, { id: 'en', label: 'English' }]} /></Row>
        <Row title={L('Apariencia', 'Appearance')}><Segmented value={theme} onChange={setTheme} options={[{ id: 'light', label: <><Sun className="h-3.5 w-3.5" />{L('Claro', 'Light')}</> }, { id: 'dark', label: <><Moon className="h-3.5 w-3.5" />{L('Oscuro', 'Dark')}</> }]} /></Row>
        <Row title={L('Ocultar saldos y movimientos muy pequeños', 'Hide very small balances and movements')} desc={L('Valor inferior a 1 € (o 1 $) y envíos de 0. Así se ocultan los envíos trampa para envenenar tu historial.', 'Worth less than €1 (or $1) and zero transfers. This hides address-poisoning tricks.')}><Switch checked={hideSmall} onChange={setHideSmall} label={L('Ocultar saldos pequeños', 'Hide small balances')} /></Row>
        <Row title={L('Ocultar tokens falsos o no fiables', 'Hide fake or untrusted tokens')} desc={L('Imitaciones de USDT, USDC, etc. desde contratos no oficiales y tokens sin precio fiable. Nunca cuentan en el total.', 'Imitations of USDT, USDC, etc. from unofficial contracts and tokens with no reliable price. Never counted in the total.')}><Switch checked={hideSpam} onChange={setHideSpam} label={L('Ocultar spam', 'Hide spam')} /></Row>
      </Card>

      <Card className="rounded-2xl">
        <div className="flex items-start gap-3 px-5 pt-5"><DatabaseBackup className="mt-0.5 h-5 w-5 text-primary" /><div><div className="text-[17px] font-semibold">{L('Tus datos y copia de seguridad', 'Your data and backup')}</div><p className="mt-1 text-[13.5px] text-muted">{L('En modo invitado, tus wallets se guardan en este navegador. Con una cuenta (Google o correo) se sincronizan sus nombres, direcciones públicas y preferencias con Firebase. Conserva una copia de seguridad; las wallets de invitado y de cuenta están separadas.', 'In guest mode, wallets are saved in this browser. With an account (Google or email), wallet names, public addresses and preferences sync to Firebase. Keep a backup; guest and account wallets are separate.')}</p></div></div>
        <div className="flex flex-wrap gap-2 p-5">
          <Button variant="primary" size="lg" disabled={!wallets.length} onClick={() => { download(new Blob([exportBackup()], { type: 'application/json' }), `romero-tracker-wallets-${L('copia', 'backup')}-${ymd(Date.now())}.json`); toast({ title: L('Copia descargada', 'Backup downloaded'), body: L('Contiene los nombres y direcciones públicas de tus wallets, nunca claves.', 'It contains your wallet names and public addresses, never keys.'), kind: 'ok' }) }}><Download className="h-4 w-4" />{L('Descargar copia de seguridad', 'Download backup')}</Button>
          <Button variant="outline" size="lg" onClick={() => file.current?.click()}><Upload className="h-4 w-4" />{L('Importar copia', 'Import backup')}</Button>
          <input ref={file} type="file" accept="application/json,.json" className="hidden" onChange={e => onFile(e.target.files)} />
          <Button variant="danger" size="lg" disabled={!wallets.length} onClick={() => setConfirmWipe(true)}><Trash2 className="h-4 w-4" />{L('Borrar todo', 'Delete everything')}</Button>
        </div>
      </Card>

      <Card className="rounded-2xl p-5">
        <div className="flex items-start gap-3"><Eye className="mt-0.5 h-5 w-5 text-primary" /><div className="text-[17px] font-semibold">{L('Privacidad', 'Privacy')}</div></div>
        <div className="mt-3"><WatchOnlyNote /></div>
        <ul className="mt-4 space-y-2 text-[13.5px] text-muted">
          <li>• {L('El modo invitado no requiere registro. Si inicias sesión (con Google o con correo y contraseña), Firebase identifica tu cuenta y guarda tu lista privada de wallets. No pedimos datos bancarios.', 'Guest mode needs no registration. If you sign in (with Google or email and password), Firebase identifies your account and stores your private wallet list. We never ask for bank details.')}</li>
          <li>• {L('Para consultar tus saldos, tu navegador envía las direcciones públicas directamente a estos servicios gratuitos de datos de blockchain. No enviamos los nombres que pones a tus wallets:', 'To read your balances, your browser sends the public addresses directly to these free blockchain data services. Wallet names are never sent:')}
            <ul className="mt-1.5 space-y-0.5 pl-4">{PROVIDERS.map(p => <li key={p.name}><b className="font-medium text-fg/80">{p.name}</b> — {p.what}</li>)}</ul>
          </li>
          <li>• {L('Sin publicidad, sin cookies de seguimiento, sin rastreadores y sin analítica.', 'No ads, no tracking cookies, no trackers and no analytics.')}</li>
        </ul>
      </Card>
      <p className="text-center text-[12px] text-faint">Romero’s Tracker Wallets · {L('gratuito y de código abierto', 'free and open source')} · v1.6</p>
      <Modal open={confirmWipe} onClose={() => setConfirmWipe(false)} title={L('¿Borrar todas las wallets del modo o cuenta actual?', 'Delete all wallets from the current mode or account?')} subtitle={L('Tus criptomonedas no se ven afectadas. Si has iniciado sesión, se borrará la lista guardada en la nube y el cambio afectará a tus otros dispositivos al sincronizar.', 'Your crypto is not affected. If signed in, the saved cloud list will be cleared and the change will affect your other devices when synced.')} footer={<><Button variant="ghost" size="lg" onClick={() => setConfirmWipe(false)}>{L('Cancelar', 'Cancel')}</Button><Button variant="danger" size="lg" onClick={() => { setConfirmWipe(false); wipe(); toast({ title: L('Lista borrada. Si estás conectado, comprueba el estado de sincronización.', 'List cleared. If signed in, check the sync status.'), kind: 'info' }) }}>{L('Borrar todo', 'Delete everything')}</Button></>}>
        <p className="text-[14px]">{L('Te recomendamos descargar antes una copia de seguridad.', 'We recommend downloading a backup first.')}</p>
      </Modal>
    </div>
  )
}
