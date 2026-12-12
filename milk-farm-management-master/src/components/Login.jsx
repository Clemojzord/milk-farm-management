import React, { useEffect, useState } from 'react'
import { login, register } from '../api/client'

export default function Login({ onAuthenticated, message }) {
  const [mode, setMode] = useState('signin')
  const [username, setUsername] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const isRegister = mode === 'register'

  useEffect(() => {
    setError(message || '')
  }, [message])

  function switchMode(next) {
    setMode(next)
    setError('')
    setPassword('')
    setConfirmPassword('')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const cleanUser = username.trim().toLowerCase()

    if (!cleanUser || !password) {
      setError('Enter both username and password.')
      return
    }

    if (isRegister) {
      if (password.length < 8) {
        setError('Password must be at least 8 characters.')
        return
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.')
        return
      }
    }

    setLoading(true)
    setError('')

    try {
      const user = isRegister
        ? await register(cleanUser, password, displayName.trim())
        : await login(cleanUser, password)
      onAuthenticated(user)
    } catch (e) {
      setError(e.message || (isRegister ? 'Could not create account' : 'Login failed'))
    } finally {
      setLoading(false)
    }
  }

  const linkButtonStyle = {
    background: 'none',
    border: 'none',
    padding: 0,
    color: 'inherit',
    textDecoration: 'underline',
    cursor: 'pointer',
    font: 'inherit',
  }

  return (
    <div className="auth-shell">
      <div className="auth-card">
        <div className="auth-brand">Milk Farm Management</div>
        <h2>{isRegister ? 'Create Account' : 'Sign In'}</h2>
        <div className="muted">
          {isRegister
            ? 'Choose a username and password. Customer accounts can view information only.'
            : 'Use your account to continue.'}
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          <input
            className="input"
            placeholder="Username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
          />
          {isRegister ? (
            <input
              className="input"
              placeholder="Your name (optional)"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              autoComplete="name"
            />
          ) : null}
          <input
            className="input"
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={isRegister ? 'new-password' : 'current-password'}
          />
          {isRegister ? (
            <input
              className="input"
              type="password"
              placeholder="Confirm password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
            />
          ) : null}
          {error ? <div className="auth-error">{error}</div> : null}
          <button className="btn" type="submit" disabled={loading}>
            {loading
              ? isRegister ? 'Creating account...' : 'Signing in...'
              : isRegister ? 'Create Account' : 'Sign In'}
          </button>
        </form>

        <div className="auth-help muted">
          {isRegister ? (
            <div>
              Already have an account?{' '}
              <button type="button" style={linkButtonStyle} onClick={() => switchMode('signin')}>
                Sign in
              </button>
            </div>
          ) : (
            <div>
              New customer?{' '}
              <button type="button" style={linkButtonStyle} onClick={() => switchMode('register')}>
                Create an account
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
