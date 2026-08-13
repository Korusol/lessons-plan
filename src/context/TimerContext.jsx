import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from './AuthContext'

const TimerContext = createContext(null)

export function TimerProvider({ children }) {
  const { user } = useAuth()
  const [active, setActive] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user) {
      setActive(null)
      setLoading(false)
      return
    }
    let cancelled = false
    supabase
      .from('time_entries')
      .select('id, task_id, started_at')
      .eq('user_id', user.id)
      .is('ended_at', null)
      .order('started_at', { ascending: false })
      .limit(1)
      .then(({ data }) => {
        if (!cancelled) {
          setActive(data?.[0] || null)
          setLoading(false)
        }
      })
    return () => {
      cancelled = true
    }
  }, [user])

  async function closeEntry(id, endedAt = new Date().toISOString()) {
    if (!id) return
    const started = new Date(active?.started_at || Date.now())
    const ended = new Date(endedAt)
    const durationSec = Math.max(0, Math.round((ended - started) / 1000))
    await supabase
      .from('time_entries')
      .update({ ended_at: endedAt, duration_sec: durationSec })
      .eq('id', id)
  }

  async function start(taskId) {
    if (active) await closeEntry(active.id)
    const { data, error } = await supabase
      .from('time_entries')
      .insert({ task_id: taskId })
      .select('id, task_id, started_at')
      .single()
    if (error) return { error }
    setActive(data)
    return { data }
  }

  async function stop() {
    if (!active) return
    await closeEntry(active.id)
    setActive(null)
  }

  return (
    <TimerContext.Provider value={{ active, loading, start, stop }}>
      {children}
    </TimerContext.Provider>
  )
}

export function useTimer() {
  return useContext(TimerContext)
}
