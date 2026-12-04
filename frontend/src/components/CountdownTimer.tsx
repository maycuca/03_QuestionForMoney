import { useEffect, useRef, useState } from 'react'
import { Timer } from 'lucide-react'
import { playCountdownTick } from '../utils/sound'

interface CountdownTimerProps {
  deadlineEpochMs: number
  totalSeconds: number
  clockOffsetMs: number
  large?: boolean
  soundEnabled?: boolean
}

export function CountdownTimer({
  deadlineEpochMs,
  totalSeconds,
  clockOffsetMs,
  large = false,
  soundEnabled = false,
}: CountdownTimerProps) {
  const computeRemainingMs = () => Math.max(0, deadlineEpochMs - (Date.now() + clockOffsetMs))
  const [remainingMs, setRemainingMs] = useState<number>(computeRemainingMs)
  const lastTickedSecondRef = useRef<number | null>(null)

  useEffect(() => {
    lastTickedSecondRef.current = null
    setRemainingMs(computeRemainingMs())
    const interval = window.setInterval(() => {
      setRemainingMs(computeRemainingMs())
    }, 100)
    return () => window.clearInterval(interval)
  }, [deadlineEpochMs, clockOffsetMs])

  const totalMs = Math.max(1000, totalSeconds * 1000)
  const secondsLeft = Math.ceil(remainingMs / 1000)
  const percentage = Math.max(0, Math.min(100, (remainingMs / totalMs) * 100))
  const isUrgent = secondsLeft <= 3

  useEffect(() => {
    if (!soundEnabled) return
    if (secondsLeft > 0 && secondsLeft <= 3 && lastTickedSecondRef.current !== secondsLeft) {
      lastTickedSecondRef.current = secondsLeft
      playCountdownTick(true, secondsLeft)
    }
  }, [secondsLeft, soundEnabled])

  return (
    <div
      data-testid="countdown-timer"
      className={`w-full p-3.5 sm:p-4 ${
        isUrgent ? 'pixel-panel-pink bg-[#3b0c22]' : 'pixel-panel-gold bg-[#14082b]'
      }`}
    >
      <div className="mb-2 flex items-center justify-between">
        <span className="flex items-center gap-2 font-arcade text-xs font-bold uppercase text-white sm:text-sm">
          <Timer className={`h-5 w-5 ${isUrgent ? 'animate-pixel-blink text-[#ff4757]' : 'text-[#ffd93d]'}`} />
          TIEMPO
        </span>
        <span
          data-testid="countdown-seconds"
          className={`font-pixel tabular-nums ${
            large ? 'text-2xl sm:text-3xl' : 'text-xl'
          } ${isUrgent ? 'text-[#ff4757]' : 'text-[#ffd93d]'}`}
        >
          {secondsLeft}s
        </span>
      </div>
      <div className="h-5 w-full border-2 border-[#090315] bg-[#090315] p-0.5">
        <div
          className={`h-full transition-all duration-100 ${
            isUrgent ? 'bg-[#ff4757]' : 'bg-[#39ff88]'
          }`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  )
}
