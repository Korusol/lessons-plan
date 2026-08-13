import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { formatMinutes, formatSeconds, plural } from '../lib/format'

const RANGES = [
  { id: 'week', label: '7 дней', days: 7 },
  { id: 'month', label: '30 дней', days: 30 },
  { id: 'all', label: 'Все время', days: null },
]

function Bar({ label, value, max, sub, planned }) {
  const width = max > 0 ? Math.max(3, (value / max) * 100) : 0
  return (
    <div className="bar-row">
      <div className="bar-label">
        <span className="bar-name">{label}</span>
        <span className="bar-value">{sub || formatSeconds(value)}</span>
      </div>
      <div className="bar-track">
        <div className="bar-fill" style={{ width: `${width}%` }} />
      </div>
      {planned != null && (
        <div className="bar-compare">
          запланировано: {formatMinutes(planned)}
        </div>
      )}
    </div>
  )
}

export default function StatsPage() {
  const { user } = useAuth()
  const [range, setRange] = useState('month')
  const [data, setData] = useState({ categories: [], tasks: [], plans: [], entries: [] })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function load() {
    const [catRes, taskRes, planRes] = await Promise.all([
      supabase.from('categories').select('*').eq('user_id', user.id),
      supabase.from('tasks').select('*'),
      supabase.from('plans').select('*').eq('user_id', user.id),
    ])
    if (catRes.error) setError(catRes.error.message)
    setData({
      categories: catRes.data || [],
      tasks: taskRes.data || [],
      plans: planRes.data || [],
      entries: [],
    })
    setLoading(false)
  }

  async function loadEntries() {
    const { days } = RANGES.find((r) => r.id === range)
    let q = supabase
      .from('time_entries')
      .select('task_id, started_at, duration_sec')
      .eq('user_id', user.id)
      .not('ended_at', 'is', null)
    if (days) {
      const from = new Date(Date.now() - days * 86400000).toISOString()
      q = q.gte('started_at', from)
    }
    const { data } = await q.order('started_at', { ascending: false })
    setData((prev) => ({ ...prev, entries: data || [] }))
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [])

  useEffect(() => {
    if (!user) return
    setLoading(true)
    loadEntries()
  }, [range])

  const stats = useMemo(() => {
    const catById = new Map(data.categories.map((c) => [c.id, c]))
    const planById = new Map(data.plans.map((p) => [p.id, p]))
    const taskById = new Map(data.tasks.map((t) => [t.id, t]))

    const byCat = new Map() // catId -> {name, actual, planned, sessions}
    const byPlan = new Map()
    let totalActual = 0
    let sessions = 0

    for (const e of data.entries) {
      const task = taskById.get(e.task_id)
      if (!task) continue
      totalActual += e.duration_sec || 0
      sessions += 1

      const catId = task.category_id
      const cat = catById.get(catId)
      if (cat) {
        if (!byCat.has(catId)) byCat.set(catId, { name: cat.name, actual: 0, planned: 0, sessions: 0 })
        const s = byCat.get(catId)
        s.actual += e.duration_sec || 0
        s.sessions += 1
      }

      const plan = planById.get(task.plan_id)
      if (plan) {
        if (!byPlan.has(plan.id)) byPlan.set(plan.id, { name: plan.title, actual: 0 })
        byPlan.get(plan.id).actual += e.duration_sec || 0
      }
    }

    for (const t of data.tasks) {
      const cat = catById.get(t.category_id)
      if (cat) {
        if (!byCat.has(cat.id)) byCat.set(cat.id, { name: cat.name, actual: 0, planned: 0, sessions: 0 })
        byCat.get(cat.id).planned += t.planned_minutes || 0
      }
    }

    const catRows = [...byCat.values()].sort((a, b) => b.actual - a.actual)
    const planRows = [...byPlan.values()].sort((a, b) => b.actual - a.actual)
    const maxCat = Math.max(1, ...catRows.map((c) => c.actual))
    const maxPlan = Math.max(1, ...planRows.map((p) => p.actual))

    return { totalActual, sessions, catRows, planRows, maxCat, maxPlan }
  }, [data])

  if (loading) return <div className="page-loading">Загрузка…</div>

  return (
    <div className="page">
      <div className="page-head">
        <h1>Статистика</h1>
        <div className="range-tabs">
          {RANGES.map((r) => (
            <button
              key={r.id}
              className={range === r.id ? 'range-tab active' : 'range-tab'}
              onClick={() => setRange(r.id)}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="stats-cards">
        <div className="stat-card">
          <div className="stat-value">{formatSeconds(stats.totalActual)}</div>
          <div className="stat-label">фактически потрачено</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{stats.sessions}</div>
          <div className="stat-label">
            {plural(stats.sessions, 'сессия', 'сессии', 'сессий')} таймера
          </div>
        </div>
      </div>

      <section className="stats-section">
        <h2>По категориям</h2>
        {stats.catRows.length === 0 ? (
          <div className="empty small">
            <p>Пока нет данных за выбранный период.</p>
          </div>
        ) : (
          stats.catRows.map((c) => (
            <Bar
              key={c.name}
              label={`${c.name} · ${c.sessions} ${plural(c.sessions, 'замер', 'замера', 'замеров')}`}
              value={c.actual}
              max={stats.maxCat}
              planned={c.planned}
            />
          ))
        )}
      </section>

      <section className="stats-section">
        <h2>По планам</h2>
        {stats.planRows.length === 0 ? (
          <div className="empty small">
            <p>Пока нет данных за выбранный период.</p>
          </div>
        ) : (
          stats.planRows.map((p) => (
            <Bar key={p.name} label={p.name} value={p.actual} max={stats.maxPlan} />
          ))
        )}
      </section>
    </div>
  )
}
