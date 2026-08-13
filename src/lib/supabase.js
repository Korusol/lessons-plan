import { createClient } from '@supabase/supabase-js'

function readEnv() {
  let stored = null
  try {
    const raw = localStorage.getItem('supabase_env')
    if (raw) stored = JSON.parse(raw)
  } catch {
    stored = null
  }

  return {
    url: import.meta.env.VITE_SUPABASE_URL || stored?.url || '',
    anonKey: import.meta.env.VITE_SUPABASE_ANON_KEY || stored?.anonKey || stored?.key || '',
  }
}

const { url, anonKey } = readEnv()

export const isConfigured = Boolean(
  url && anonKey && !url.includes('your-project.supabase.co'),
)

export const supabase = createClient(
  url || 'https://placeholder.supabase.co',
  anonKey || 'placeholder',
)
