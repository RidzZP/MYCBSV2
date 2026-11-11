import { useState } from 'react'
import { UserAuthForm } from './components/user-auth-form'
import './login.css'

const BRAND = 'My Indo Airlines'

export function SignIn() {
  const [logoOk, setLogoOk] = useState(true)

  return (
    <div className='mi-login'>
      <main className='mi-card'>
        <section className='mi-left'>
          <a className='mi-brand' href='/'>
            {logoOk ? (
              <img
                className='mi-brand-logo'
                src='/images/MYINDOlogo.jpg'
                alt={BRAND}
                onError={() => setLogoOk(false)}
              />
            ) : (
              <>
                <span className='mi-brand-mark'>
                  <svg viewBox='0 0 24 24' aria-hidden='true'>
                    <path d='M21 15.5v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V8.5l-8 5v2l8-2.5V18l-2 1.5V21l3.5-1 3.5 1v-1.5L13 18v-5l8 2.5Z' />
                  </svg>
                </span>
                <span>{BRAND}</span>
              </>
            )}
          </a>

          <div className='mi-form-wrap'>
            <UserAuthForm />
          </div>

          <p className='mi-foot'>
            © {new Date().getFullYear()} {BRAND} · <a href='#'>Privasi</a> ·{' '}
            <a href='#'>Ketentuan</a>
          </p>
        </section>

        <aside className='mi-right' aria-hidden='true'>
          <div className='mi-collage'>
            <div className='mi-shot mi-shot-1' />
            <div className='mi-shot mi-shot-2' />
            <div className='mi-seam' />
          </div>
        </aside>
      </main>
    </div>
  )
}
