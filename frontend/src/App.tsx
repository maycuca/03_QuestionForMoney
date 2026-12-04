import { useCallback, useEffect, useState } from 'react'
import { HomePage } from './pages/HomePage'
import { HostJoinPage } from './pages/HostJoinPage'
import { HostRoomPage } from './pages/HostRoomPage'
import { JoinPage } from './pages/JoinPage'
import { PlayerRoomPage } from './pages/PlayerRoomPage'
import { TvRoomPage } from './pages/TvRoomPage'
import { stripBase, withBase } from './utils/basePath'

function readLocation(): string {
  return window.location.pathname + window.location.search
}

export default function App() {
  const [location, setLocation] = useState<string>(readLocation)

  useEffect(() => {
    const onPopState = () => setLocation(readLocation())
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  const navigate = useCallback((path: string) => {
    window.history.pushState({}, '', withBase(path))
    setLocation(readLocation())
  }, [])

  const url = new URL(location, window.location.origin)
  const pathname = stripBase(url.pathname)

  if (pathname === '/join/host') {
    const initialCode = url.searchParams.get('code') ?? url.searchParams.get('pin') ?? ''
    return <HostJoinPage initialCode={initialCode} onNavigate={navigate} />
  }

  if (pathname === '/join') {
    const initialPin = url.searchParams.get('pin') ?? url.searchParams.get('code') ?? ''
    return <JoinPage initialPin={initialPin} onNavigate={navigate} />
  }

  const tvMatch = /^\/tv\/([A-Za-z0-9]+)\/?$/.exec(pathname)
  if (tvMatch) {
    return <TvRoomPage pin={tvMatch[1].toUpperCase()} onNavigate={navigate} />
  }

  const hostMatch = /^\/host\/([A-Za-z0-9]+)\/?$/.exec(pathname)
  if (hostMatch) {
    return <HostRoomPage pin={hostMatch[1].toUpperCase()} onNavigate={navigate} />
  }

  const playMatch = /^\/play\/([A-Za-z0-9]+)\/?$/.exec(pathname)
  if (playMatch) {
    return <PlayerRoomPage pin={playMatch[1].toUpperCase()} onNavigate={navigate} />
  }

  return <HomePage onNavigate={navigate} />
}
