import { useEffect } from 'react'
import TopBar from './components/TopBar'
import BottomNav from './components/BottomNav'
import RateScreen from './screens/RateScreen'
import TopScreen from './screens/TopScreen'
import ProfileScreen from './screens/ProfileScreen'
import ArcadeScreen from './screens/ArcadeScreen'
import UploadSheet from './components/UploadSheet'
import WalletSheet from './components/WalletSheet'
import ResultSheet from './components/ResultSheet'
import CaseSheet from './components/CaseSheet'
import AdOverlay from './components/AdOverlay'
import AuthErrorScreen from './components/AuthErrorScreen'
import WelcomeScreen from './components/WelcomeScreen'
import { useStore } from './store'
import { initPlatform } from './platform'

export default function App() {
  const { ready, tab, init, toasts, dropToast, authError } = useStore()

  useEffect(() => {
    initPlatform()
    void init()
  }, [init])

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [tab])

  return (
    <div className="app">
      <TopBar />

      <main className="content">
        {!ready ? (
          <div className="empty">Загрузка…</div>
        ) : authError ? (
          <AuthErrorScreen />
        ) : tab === 'rate' ? (
          <RateScreen />
        ) : tab === 'top' ? (
          <TopScreen />
        ) : tab === 'profile' ? (
          <ProfileScreen />
        ) : (
          <ArcadeScreen />
        )}
      </main>

      <BottomNav />

      <UploadSheet />
      <WalletSheet />
      <ResultSheet />
      <CaseSheet />
      <AdOverlay />
      <WelcomeScreen />

      <div className="toasts">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.tone}`} onClick={() => dropToast(t.id)}>
            {t.text}
          </div>
        ))}
      </div>
    </div>
  )
}
