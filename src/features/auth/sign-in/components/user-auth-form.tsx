import { useRef, useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { toast } from 'sonner'
import { useAuthStore } from '@/stores/auth-store'
import { sleep, cn } from '@/lib/utils'
import { DEMO_ACCOUNT, useAccessStore } from '@/features/access/data/store'
import '../login.css'

const expiresIn24h = () => Date.now() + 24 * 60 * 60 * 1000

const errorText: Record<string, string> = {
  'Invalid username or password.': 'Username atau kata sandi salah.',
  'This account is inactive.': 'Akun ini tidak aktif.',
}

type UserAuthFormProps = React.HTMLAttributes<HTMLFormElement>

export function UserAuthForm({ className, ...props }: UserAuthFormProps) {
  const navigate = useNavigate()
  const { auth } = useAuthStore()
  const login = useAccessStore((s) => s.login)

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
  const [showPw, setShowPw] = useState(false)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const userRef = useRef<HTMLInputElement>(null)
  const pwRef = useRef<HTMLInputElement>(null)

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setMsg('')
    const name = username.trim()
    if (!name) {
      setMsg('Masukkan username.')
      userRef.current?.focus()
      return
    }
    if (!password) {
      setMsg('Masukkan kata sandi.')
      pwRef.current?.focus()
      return
    }

    setBusy(true)
    await sleep(600)
    const result = login(name, password, remember)
    setBusy(false)
    if (!result.ok) {
      setMsg(errorText[result.error] ?? result.error)
      return
    }

    const user = useAccessStore
      .getState()
      .users.find((u) => u.username.toLowerCase() === name.toLowerCase())
    auth.setUser({
      accountNo: user?.id ?? '',
      email: user?.email ?? '',
      role: user?.isMaster ? ['master'] : ['user'],
      exp: expiresIn24h(),
    })
    auth.setAccessToken('mock-access-token')
    toast.success(`Selamat datang kembali, ${user?.name ?? name}!`)
    navigate({ to: '/workspaces', replace: true })
  }

  return (
    <form
      noValidate
      onSubmit={onSubmit}
      className={cn('mi-login-form', className)}
      {...props}
    >
      <h1>Selamat datang kembali</h1>
      <p className='mi-lead'>Masuk dengan username dan kata sandi.</p>

      <label htmlFor='username'>Username</label>
      <div className='mi-field'>
        <input
          ref={userRef}
          id='username'
          name='username'
          type='text'
          className='mi-input'
          autoComplete='username'
          autoCapitalize='none'
          spellCheck={false}
          placeholder='Masukkan username'
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoFocus
        />
      </div>

      <div className='mi-row'>
        <label htmlFor='password'>Kata sandi</label>
        <Link to='/forgot-password'>Lupa kata sandi?</Link>
      </div>
      <div className='mi-field'>
        <input
          ref={pwRef}
          id='password'
          name='password'
          type={showPw ? 'text' : 'password'}
          className='mi-input mi-has-toggle'
          autoComplete='current-password'
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <button
          type='button'
          className='mi-toggle-pw'
          aria-label={
            showPw ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'
          }
          aria-pressed={showPw}
          onClick={() => setShowPw((v) => !v)}
        >
          <svg
            width='18'
            height='18'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2'
            aria-hidden='true'
          >
            <path d='M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z' />
            <circle cx='12' cy='12' r='3' />
            {showPw && <path d='M3 3l18 18' />}
          </svg>
        </button>
      </div>

      <label className='mi-check'>
        <input
          type='checkbox'
          name='remember'
          checked={remember}
          onChange={(e) => setRemember(e.target.checked)}
        />
        Tetap masuk di perangkat ini
      </label>

      <button className='mi-btn' type='submit' disabled={busy}>
        {busy ? 'Memproses…' : 'Masuk'}
      </button>
      <p className='mi-msg' role='alert'>
        {msg}
      </p>
      <p className='mi-demo'>
        Akun demo: <b>{DEMO_ACCOUNT.username}</b> /{' '}
        <b>{DEMO_ACCOUNT.password}</b>
      </p>
    </form>
  )
}
