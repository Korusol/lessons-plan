import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { formatMinutes, formatDate } from '../lib/format'
import Modal from '../components/Modal'

export default function PlansPage() {
  const navigate = useNavigate()
  const [plans, setPlans] = useState([])
  const [tasks, setTasks] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [saving, setSaving] = useState(false)
  const [confirm, setConfirm] = useState(null)

  async function load() {
    setLoading(true)
    const { data, error } = await supabase
      .from('plans')
      .select('*')
      .order('updated_at', { ascending: false })
    if (error) {
      setError(error.message)
      setLoading(false)
      return
    }
    setPlans(data || [])

    const { data: t } = await supabase.from('tasks').select('id, plan_id, planned_minutes')
    setTasks(t || [])
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [])

  const totalByPlan = useMemo(() => {
    const map = {}
    for (const t of tasks) {
      map[t.plan_id] = (map[t.plan_id] || 0) + (t.planned_minutes || 0)
    }
    return map
  }, [tasks])

  const taskCountByPlan = useMemo(() => {
    const map = {}
    for (const t of tasks) map[t.plan_id] = (map[t.plan_id] || 0) + 1
    return map
  }, [tasks])

  async function handleCreate(e) {
    e.preventDefault()
    if (!title.trim()) return
    setSaving(true)
    const { data, error } = await supabase
      .from('plans')
      .insert({ title: title.trim(), description: description.trim() })
      .select()
      .single()
    setSaving(false)
    if (error) {
      setError(error.message)
      return
    }
    setModalOpen(false)
    setTitle('')
    setDescription('')
    navigate(`/plan/${data.id}`)
  }

  async function handleDuplicate(plan) {
    const { data: tasks } = await supabase
      .from('tasks')
      .select('*')
      .eq('plan_id', plan.id)
      .order('sort_order')

    const { data: copy, error } = await supabase
      .from('plans')
      .insert({ title: `${plan.title} (копия)`, description: plan.description })
      .select()
      .single()

    if (error || !copy) return setError(error?.message || 'Ошибка копирования')

    if (tasks && tasks.length) {
      await supabase.from('tasks').insert(
        tasks.map((t) => ({
          plan_id: copy.id,
          category_id: t.category_id,
          title: t.title,
          description: t.description,
          planned_minutes: t.planned_minutes,
          sort_order: t.sort_order,
        })),
      )
    }
    await load()
  }

  async function handleDelete(plan) {
    await supabase.from('plans').delete().eq('id', plan.id)
    setConfirm(null)
    await load()
  }

  if (loading) return <div className="page-loading">Загрузка…</div>

  return (
    <div className="page">
      <div className="page-head">
        <h1>Мои планы</h1>
        <button className="btn btn-primary" onClick={() => setModalOpen(true)}>
          + Новый план
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {plans.length === 0 ? (
        <div className="empty">
          <p>Пока нет ни одного плана.</p>
          <button className="btn btn-primary" onClick={() => setModalOpen(true)}>
            Создать первый план
          </button>
        </div>
      ) : (
        <div className="plan-grid">
          {plans.map((p) => (
            <div className="plan-card" key={p.id}>
              <Link to={`/plan/${p.id}`} className="plan-card-main">
                <h2>{p.title}</h2>
                {p.description && <p className="plan-desc">{p.description}</p>}
                <div className="plan-meta">
                  <span>{taskCountByPlan[p.id] || 0} задач</span>
                  <span>{formatMinutes(totalByPlan[p.id] || 0)}</span>
                </div>
                <div className="plan-date">изменён {formatDate(p.updated_at)}</div>
              </Link>
              <div className="plan-actions">
                <button className="btn btn-ghost btn-sm" onClick={() => handleDuplicate(p)}>
                  Дублировать
                </button>
                <button
                  className="btn btn-ghost btn-sm btn-danger"
                  onClick={() => setConfirm(p)}
                >
                  Удалить
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} title="Новый план" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleCreate}>
          <label>
            Название
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Например: Разминка на скрипке"
            />
          </label>
          <label>
            Описание
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              placeholder="Необязательно"
            />
          </label>
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setModalOpen(false)}>
              Отмена
            </button>
            <button className="btn btn-primary" disabled={saving}>
              {saving ? 'Создание…' : 'Создать'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(confirm)}
        title="Удалить план?"
        onClose={() => setConfirm(null)}
      >
        <p>
          План «{confirm?.title}» и все его задачи будут удалены безвозвратно.
        </p>
        <div className="modal-actions">
          <button className="btn btn-ghost" onClick={() => setConfirm(null)}>
            Отмена
          </button>
          <button className="btn btn-danger" onClick={() => confirm && handleDelete(confirm)}>
            Удалить
          </button>
        </div>
      </Modal>
    </div>
  )
}
