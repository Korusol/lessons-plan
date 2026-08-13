import { useEffect } from 'react'
import { supabase, isConfigured } from '../lib/supabase'
import { useState } from 'react'

export default function SetupPage() {
  const [saved, setSaved] = useState(false)
  const [url, setUrl] = useState('')
  const [key, setKey] = useState('')

  useEffect(() => {
    if (isConfigured) window.location.reload()
  }, [saved])

  async function handleSave() {
    localStorage.setItem('supabase_env', JSON.stringify({ url, key }))
    setSaved(true)
    window.location.reload()
  }

  return (
    <div className="setup">
      <h1>Настройка подключения к Supabase</h1>
      <p>
        Не найдены переменные окружения <code>VITE_SUPABASE_URL</code> и{' '}
        <code>VITE_SUPABASE_ANON_KEY</code>.
      </p>
      <ol className="setup-steps">
        <li>Создай проект на <a href="https://supabase.com" target="_blank" rel="noreferrer">supabase.com</a></li>
        <li>
          В <b>SQL Editor</b> выполни скрипт <code>supabase/schema.sql</code> из проекта
          (создаст таблицы и правила доступа)
        </li>
        <li>
          В <b>Authentication → Settings</b> отключи <b>Confirm email</b>, чтобы регистрация
          работала сразу
        </li>
        <li>Открой <b>Project Settings → API</b></li>
        <li>Скопируй Project URL и anon public key сюда:</li>
      </ol>
      <label>
        Project URL
        <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://xxx.supabase.co" />
      </label>
      <label>
        Anon public key
        <input value={key} onChange={(e) => setKey(e.target.value)} placeholder="eyJ..." />
      </label>
      <button className="btn btn-primary" onClick={handleSave}>
        Сохранить и войти
      </button>
      <p className="muted">
        Сохранённые в браузере ключи пригодны только для локальной разработки. Для деплоя
        на Vercel добавь их в переменные окружения проекта.
      </p>
    </div>
  )
}
