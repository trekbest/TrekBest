import React, { useState } from 'react';
import { Lock, LogIn, Eye, EyeOff } from 'lucide-react';
import { api } from '../services/api';

export default function LoginScreen({ onLoggedIn, notice }) {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!password || loading) return;
    setError('');
    setLoading(true);
    try {
      await api.login(password);
      setPassword('');
      onLoggedIn();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="tb-login-page">
      <form className="tb-login-card" onSubmit={handleSubmit}>
        <img
          src="/trekbest-logo.png"
          alt="TrekBest"
          className="tb-login-logo"
          onError={(e) => { e.target.src = '/assets/trekbest-logo.png'; }}
        />
        <div className="brand-name tb-login-brand">trek<span>best</span></div>
        <div className="tb-login-sub">Invoice &amp; Voucher Suite · Admin Login</div>

        {notice && !error && <div className="tb-login-notice">{notice}</div>}

        <label className="tb-login-label" htmlFor="tb-admin-password">
          <Lock size={14} /> Admin password
        </label>
        <div className="tb-login-input-wrap">
          <input
            id="tb-admin-password"
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            autoFocus
            placeholder="Enter password"
          />
          <button
            type="button"
            className="tb-login-eye"
            onClick={() => setShowPassword(v => !v)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
          >
            {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>

        {error && <div className="tb-login-error" role="alert">{error}</div>}

        <button type="submit" className="btn btn-primary btn-block" disabled={!password || loading}>
          <LogIn size={16} style={{ marginRight: 8 }} />
          {loading ? 'Checking…' : 'Login'}
        </button>
      </form>
    </div>
  );
}
