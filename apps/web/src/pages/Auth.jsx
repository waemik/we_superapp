import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function Auth() {
  const { user, login, register, error: authError, isLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [localError, setLocalError] = useState(null);

  // If user is authenticated, redirect to spaces
  useEffect(() => {
    if (user) {
      const origin = location.state?.from?.pathname || '/spaces';
      navigate(origin, { replace: true });
    }
  }, [user, navigate, location]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLocalError(null);

    if (!email || !password) {
      setLocalError('Заполните обязательные поля');
      return;
    }

    if (isRegister && !name) {
      setLocalError('Введите ваше имя');
      return;
    }

    try {
      if (isRegister) {
        await register(email, password, name);
      } else {
        await login(email, password);
      }
    } catch {
      // AuthContext sets error, we can also handle it locally if needed
    }
  };

  const currentError = localError || authError;

  return (
    <div className="auth-page mobile-container">
      <div className="auth-card card animate-pop">
        <div className="logo-section">
          <div className="logo-emoji">🤝</div>
          <h2>Супер-апп «МЫ»</h2>
          <p className="text-secondary">
            {isRegister ? 'Создайте аккаунт для совместной жизни' : 'Войдите в своё пространство'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="auth-form">
          {isRegister && (
            <div className="form-group">
              <label htmlFor="auth-name">Имя</label>
              <input
                id="auth-name"
                type="text"
                placeholder="Как вас зовут?"
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={isLoading}
              />
            </div>
          )}

          <div className="form-group">
            <label htmlFor="auth-email">Email</label>
            <input
              id="auth-email"
              type="email"
              placeholder="example@mail.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={isLoading}
            />
          </div>

          <div className="form-group">
            <label htmlFor="auth-password">Пароль</label>
            <input
              id="auth-password"
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={isLoading}
            />
          </div>

          {currentError && (
            <div className="error-message animate-fade">
              {currentError}
            </div>
          )}

          <button type="submit" className="btn btn-primary" disabled={isLoading}>
            {isLoading ? 'Загрузка...' : isRegister ? 'Зарегистрироваться' : 'Войти'}
          </button>
        </form>

        <div className="auth-toggle">
          <button
            type="button"
            className="btn-link"
            onClick={() => {
              setIsRegister(!isRegister);
              setLocalError(null);
            }}
            disabled={isLoading}
          >
            {isRegister ? 'Уже есть аккаунт? Войти' : 'Нет аккаунта? Зарегистрироваться'}
          </button>
        </div>
      </div>
    </div>
  );
}
