import { useFotoRecorder } from './lib/valuation'
import { useApp } from './lib/store'
import { useHistoryRecorder } from './lib/history'
import { Shell } from './components/shell'
import Home from './screens/Home'
import Wallets from './screens/Wallets'
import WalletDetail from './screens/WalletDetail'
import Movements from './screens/Movements'
import Export from './screens/Export'
import Settings from './screens/Settings'
import Tutorial from './screens/Tutorial'

export default function App() {
  const { route, shared } = useApp()
  useHistoryRecorder()
  useFotoRecorder()
  const p = route.path
  let s
  if (p.startsWith('/wallets/')) s = <WalletDetail id={p.split('/')[2]} />
  else if (p === '/wallets') s = <Wallets />
  else if (p === '/movimientos') s = <Movements />
  else if (p === '/exportar') s = <Export />
  else if (p === '/configuracion' && !shared) s = <Settings />
  else if (p === '/tutorial') s = <Tutorial />
  else s = <Home />
  return <Shell>{s}</Shell>
}
