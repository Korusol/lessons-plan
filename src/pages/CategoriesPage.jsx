import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import Modal from '../components/Modal'

export default function CategoriesPage() {
  const { user } = useAuth()
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [addOpen, setAddOpen] = useState(false)
  const [newName, setNewName] = useState('')

  const [editTarget, setEditTarget] = useState(null)
  const [editName, setEditName] = useState('')

  const [confirmDelete, setConfirmDelete] = useState(null)

  async function load() {
    const { data, error } = await supabase
      .from('categories')
      .select('*')
      .eq('user_id', user.id)
      .order('sort_order')
    if (error) setError(error.message)
    setCategories(data || [])
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [])

  async function add(e) {
    e.preventDefault()
    if (!newName.trim()) return
    const { error } = await supabase
      .from('categories')
      .insert({ name: newName.trim(), sort_order: categories.length })
    if (error) setError(error.message)
    setNewName('')
    setAddOpen(false)
    await load()
  }

  async function rename(e) {
    e.preventDefault()
    if (!editName.trim()) return
    const { error } = await supabase
      .from('categories')
      .update({ name: editName.trim() })
      .eq('id', editTarget.id)
    if (error) setError(error.message)
    setEditTarget(null)
    await load()
  }

  async function remove() {
    await supabase.from('categories').delete().eq('id', confirmDelete.id)
    setConfirmDelete(null)
    await load()
  }

  async function move(index, dir) {
    const nextIndex = index + dir
    if (nextIndex < 0 || nextIndex >= categories.length) return
    const next = [...categories]
    ;[next[index], next[nextIndex]] = [next[nextIndex], next[index]]
    setCategories(next)
    for (let i = 0; i < next.length; i++) {
      await supabase.from('categories').update({ sort_order: i }).eq('id', next[i].id)
    }
  }

  if (loading) return <div className="page-loading">Загрузка…</div>

  return (
    <div className="page">
      <div className="page-head">
        <h1>Категории</h1>
        <button className="btn btn-primary" onClick={() => setAddOpen(true)}>
          + Категория
        </button>
      </div>

      <p className="muted">
        Категории общие для всех планов. В них группируются задачи, по ним считается
        статистика.
      </p>

      {error && <div className="alert alert-error">{error}</div>}

      {categories.length === 0 ? (
        <div className="empty">
          <p>Категорий пока нет. Создай первую, например «Распевка».</p>
        </div>
      ) : (
        <div className="category-list">
          {categories.map((c, i) => (
            <div className="category-row" key={c.id}>
              <div className="category-name">{c.name}</div>
              <div className="category-actions">
                <button
                  className="btn btn-ghost btn-sm"
                  disabled={i === 0}
                  onClick={() => move(i, -1)}
                  title="Выше"
                >
                  ↑
                </button>
                <button
                  className="btn btn-ghost btn-sm"
                  disabled={i === categories.length - 1}
                  onClick={() => move(i, 1)}
                  title="Ниже"
                >
                  ↓
                </button>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setEditTarget(c)
                    setEditName(c.name)
                  }}
                >
                  ✎
                </button>
                <button
                  className="btn btn-ghost btn-sm btn-danger"
                  onClick={() => setConfirmDelete(c)}
                >
                  ×
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={addOpen} title="Новая категория" onClose={() => setAddOpen(false)}>
        <form onSubmit={add}>
          <label>
            Название
            <input
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Например: Распевка"
            />
          </label>
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setAddOpen(false)}>
              Отмена
            </button>
            <button className="btn btn-primary">Создать</button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(editTarget)} title="Переименовать" onClose={() => setEditTarget(null)}>
        <form onSubmit={rename}>
          <label>
            Название
            <input required value={editName} onChange={(e) => setEditName(e.target.value)} />
          </label>
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setEditTarget(null)}>
              Отмена
            </button>
            <button className="btn btn-primary">Сохранить</button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(confirmDelete)} title="Удалить категорию?" onClose={() => setConfirmDelete(null)}>
        <p>
          Категория «{confirmDelete?.name}» будет удалена. Задачи в ней станут без
          категории.
        </p>
        <div className="modal-actions">
          <button className="btn btn-ghost" onClick={() => setConfirmDelete(null)}>
            Отмена
          </button>
          <button className="btn btn-danger" onClick={remove}>
            Удалить
          </button>
        </div>
      </Modal>
    </div>
  )
}
