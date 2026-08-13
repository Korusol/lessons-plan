import { useEffect, useMemo, useState } from 'react'
import { Link, useParams, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
  arrayMove,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { formatMinutes } from '../lib/format'
import Modal from '../components/Modal'
import TaskTimer from '../components/TaskTimer'
import { useAuth } from '../context/AuthContext'

function SortableTask({ task, categoryName, timeToday, onEdit, onDelete }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: task.id })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`task-card ${isDragging ? 'dragging' : ''}`}
    >
      <div className="task-drag" {...attributes} {...listeners} title="Перетащить">
        ⋮⋮
      </div>
      <div className="task-body">
        <div className="task-title-row">
          <strong>{task.title}</strong>
          <span className="task-category">{categoryName}</span>
        </div>
        {task.description && <p className="task-desc">{task.description}</p>}
        <div className="task-meta">
          <span>план: {formatMinutes(task.planned_minutes)}</span>
        </div>
        <TaskTimer task={task} todayTotal={timeToday[task.id] || 0} />
      </div>
      <div className="task-actions">
        <button className="btn btn-ghost btn-sm" onClick={() => onEdit(task)}>
          ✎
        </button>
        <button
          className="btn btn-ghost btn-sm btn-danger"
          onClick={() => onDelete(task)}
          title="Удалить задачу"
        >
          ×
        </button>
      </div>
    </div>
  )
}

function TaskGroup({ group, tasks, timeToday, onEdit, onDelete, onReorder, onOpenAdd }) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }))

  const total = useMemo(
    () => tasks.reduce((s, t) => s + (t.planned_minutes || 0), 0),
    [tasks],
  )

  function handleDragEnd({ active, over }) {
    if (!over || active.id === over.id) return
    const oldIndex = tasks.findIndex((t) => t.id === active.id)
    const newIndex = tasks.findIndex((t) => t.id === over.id)
    const next = arrayMove(tasks, oldIndex, newIndex)
    onReorder(next)
  }

  return (
    <section className="group">
      <div className="group-head">
        <h3>{group}</h3>
        <span className="group-total">{formatMinutes(total)}</span>
      </div>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
          <div className="group-tasks">
            {tasks.map((t) => (
              <SortableTask
                key={t.id}
                task={t}
                categoryName={group === 'Без категории' ? '' : group}
                timeToday={timeToday}
                onEdit={onEdit}
                onDelete={onDelete}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>
      <button className="btn btn-ghost btn-sm add-task" onClick={() => onOpenAdd(group)}>
        + Задача
      </button>
    </section>
  )
}

export default function PlanEditorPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()

  const [plan, setPlan] = useState(null)
  const [categories, setCategories] = useState([])
  const [tasks, setTasks] = useState([])
  const [timeToday, setTimeToday] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [editOpen, setEditOpen] = useState(false)
  const [editingTask, setEditingTask] = useState(null)
  const [form, setForm] = useState({ title: '', category_id: '', planned_minutes: '', description: '' })

  const [confirmDelete, setConfirmDelete] = useState(null)
  const [catOpen, setCatOpen] = useState(false)
  const [newCat, setNewCat] = useState('')
  const [titleOpen, setTitleOpen] = useState(false)

  async function load() {
    const [planRes, catRes, taskRes] = await Promise.all([
      supabase.from('plans').select('*').eq('id', id).single(),
      supabase.from('categories').select('*').eq('user_id', user.id).order('sort_order'),
      supabase.from('tasks').select('*').eq('plan_id', id).order('sort_order'),
    ])

    if (planRes.error) {
      setError(planRes.error.message)
      setLoading(false)
      return
    }
    setPlan(planRes.data)
    setCategories(catRes.data || [])
    setTasks(taskRes.data || [])

    const taskIds = (taskRes.data || []).map((t) => t.id)
    let today = {}
    if (taskIds.length) {
      const startOfDay = new Date()
      startOfDay.setHours(0, 0, 0, 0)
      const { data: entries } = await supabase
        .from('time_entries')
        .select('task_id, duration_sec')
        .eq('user_id', user.id)
        .gte('started_at', startOfDay.toISOString())
        .in('task_id', taskIds)
      for (const e of entries || []) {
        today[e.task_id] = (today[e.task_id] || 0) + (e.duration_sec || 0)
      }
    }
    setTimeToday(today)
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [id])

  const grouped = useMemo(() => {
    const sorted = [...categories]
    const groups = {}
    for (const c of sorted) groups[c.name] = []
    groups['Без категории'] = []
    for (const t of tasks) {
      const cat = categories.find((c) => c.id === t.category_id)
      groups[cat ? cat.name : 'Без категории'].push(t)
    }
    return Object.entries(groups).filter(([, list]) => list.length)
  }, [tasks, categories])

  const totalPlanned = useMemo(() => tasks.reduce((s, t) => s + (t.planned_minutes || 0), 0), [tasks])

  function openAdd(groupName) {
    const cat = categories.find((c) => c.name === groupName)
    setEditingTask(null)
    setForm({ title: '', category_id: cat?.id || '', planned_minutes: '', description: '' })
    setEditOpen(true)
  }

  function openEdit(task) {
    setEditingTask(task)
    setForm({
      title: task.title,
      category_id: task.category_id || '',
      planned_minutes: task.planned_minutes ?? '',
      description: task.description || '',
    })
    setEditOpen(true)
  }

  async function saveTask(e) {
    e.preventDefault()
    if (!form.title.trim()) return
    const payload = {
      title: form.title.trim(),
      category_id: form.category_id || null,
      planned_minutes: Math.max(0, parseInt(form.planned_minutes || '0', 10) || 0),
      description: form.description.trim(),
    }

    if (editingTask) {
      await supabase.from('tasks').update(payload).eq('id', editingTask.id)
    } else {
      await supabase.from('tasks').insert({ ...payload, plan_id: id, sort_order: tasks.length })
    }
    setEditOpen(false)
    await load()
  }

  async function deleteTask(task) {
    await supabase.from('tasks').delete().eq('id', task.id)
    setConfirmDelete(null)
    await load()
  }

  async function reorder(next) {
    setTasks((prev) => {
      const others = prev.filter((t) => !next.some((n) => n.id === t.id))
      return [...others, ...next]
    })
    const updates = next.map((t, i) =>
      supabase.from('tasks').update({ sort_order: i }).eq('id', t.id),
    )
    await Promise.all(updates)
  }

  async function addCategory(e) {
    e.preventDefault()
    if (!newCat.trim()) return
    await supabase
      .from('categories')
      .insert({ name: newCat.trim(), sort_order: categories.length })
    setNewCat('')
    setCatOpen(false)
    await load()
  }

  async function saveTitle(e) {
    e.preventDefault()
    if (!plan?.title.trim()) return
    await supabase.from('plans').update({ title: plan.title.trim() }).eq('id', id)
    setTitleOpen(false)
  }

  function openTitleEdit() {
    setTitleOpen(true)
  }

  if (loading) return <div className="page-loading">Загрузка…</div>

  if (!plan) {
    return (
      <div className="page">
        <div className="alert alert-error">{error || 'План не найден'}</div>
        <Link to="/">← К списку планов</Link>
      </div>
    )
  }

  return (
    <div className="page">
      <div className="page-head editor-head">
        <Link to="/" className="back-link">← Планы</Link>
        <h1>{plan.title}</h1>
        <div className="editor-summary">
          <span>Всего задач: {tasks.length}</span>
          <strong>Итого по плану: {formatMinutes(totalPlanned)}</strong>
        </div>
        <div className="editor-actions">
          <button className="btn btn-ghost btn-sm" onClick={() => openTitleEdit()}>
            Переименовать
          </button>
          <button className="btn btn-ghost btn-sm" onClick={() => setCatOpen(true)}>
            + Категория
          </button>
        </div>
      </div>

      {tasks.length === 0 ? (
        <div className="empty">
          <p>В плане пока нет задач.</p>
          <button className="btn btn-primary" onClick={() => openAdd('Без категории')}>
            Добавить первую задачу
          </button>
        </div>
      ) : (
        grouped.map(([name, list]) => (
          <TaskGroup
            key={name}
            group={name}
            tasks={list}
            timeToday={timeToday}
            onEdit={openEdit}
            onDelete={(t) => setConfirmDelete(t)}
            onReorder={reorder}
            onOpenAdd={openAdd}
          />
        ))
      )}

      <Modal
        open={editOpen}
        title={editingTask ? 'Редактировать задачу' : 'Новая задача'}
        onClose={() => setEditOpen(false)}
      >
        <form onSubmit={saveTask}>
          <label>
            Название
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Например: Гамма до мажор"
            />
          </label>
          <label>
            Категория
            <select
              value={form.category_id}
              onChange={(e) => setForm({ ...form, category_id: e.target.value })}
            >
              <option value="">Без категории</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </label>
          <label>
            Длительность (минут)
            <input
              type="number"
              min="0"
              value={form.planned_minutes}
              onChange={(e) => setForm({ ...form, planned_minutes: e.target.value })}
              placeholder="15"
            />
          </label>
          <label>
            Описание
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Необязательно"
            />
          </label>
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setEditOpen(false)}>
              Отмена
            </button>
            <button className="btn btn-primary">Сохранить</button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(confirmDelete)}
        title="Удалить задачу?"
        onClose={() => setConfirmDelete(null)}
      >
        <p>Задача «{confirmDelete?.title}» и все её замеры времени будут удалены.</p>
        <div className="modal-actions">
          <button className="btn btn-ghost" onClick={() => setConfirmDelete(null)}>
            Отмена
          </button>
          <button className="btn btn-danger" onClick={() => confirmDelete && deleteTask(confirmDelete)}>
            Удалить
          </button>
        </div>
      </Modal>

      <Modal open={catOpen} title="Новая категория" onClose={() => setCatOpen(false)}>
        <form onSubmit={addCategory}>
          <label>
            Название категории
            <input
              required
              value={newCat}
              onChange={(e) => setNewCat(e.target.value)}
              placeholder="Например: Распевка"
            />
          </label>
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setCatOpen(false)}>
              Отмена
            </button>
            <button className="btn btn-primary">Создать</button>
          </div>
        </form>
      </Modal>

      <Modal open={titleOpen} title="Переименовать план" onClose={() => setTitleOpen(false)}>
        <form onSubmit={saveTitle}>
          <label>
            Название
            <input
              required
              value={plan.title}
              onChange={(e) => setPlan({ ...plan, title: e.target.value })}
            />
          </label>
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setTitleOpen(false)}>
              Отмена
            </button>
            <button className="btn btn-primary">Сохранить</button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
