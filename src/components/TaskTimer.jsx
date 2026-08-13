import { useEffect, useState } from 'react'
import { useTimer } from '../context/TimerContext'
import { formatClock } from '../lib/format'

function elapsedSince(iso, nowIso) {
  const start = new Date(iso).getTime()
  const now = new Date(nowIso).getTime()
  return Math.max(0, Math.floor((now - start) / 1000))
}

export default function TaskTimer({ task, todayTotal }) {
  const { active, start, stop } = useTimer()
  const [now, setNow] = useState(Date.now())

  const isRunning = active?.task_id === task.id

  useEffect(() => {
    if (!isRunning) return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [isRunning])

  const sessionSec = isRunning ? elapsedSince(active.started_at, new Date(now).toISOString()) : 0

  return (
    <div className={`task-timer ${isRunning ? 'running' : ''}`}>
      <div className="timer-stats">
        <span className="timer-today">сегодня: {formatClock(todayTotal || 0)}</span>
        {isRunning && <span className="timer-session">сейчас: {formatClock(sessionSec)}</span>}
      </div>
      {isRunning ? (
        <button
          className="btn btn-stop"
          onClick={() => stop()}
          title="Остановить таймер"
        >
          ■ Стоп
        </button>
      ) : (
        <button
          className="btn btn-play"
          onClick={() => start(task.id)}
          title="Запустить таймер"
        >
          ▶ Старт
        </button>
      )}
    </div>
  )
}
