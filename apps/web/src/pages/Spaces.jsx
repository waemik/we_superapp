import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSpace } from '../context/SpaceContext';
import { useAuth } from '../context/AuthContext';
import { getInitials, getAvatarColorClass } from '../utils';

export function Spaces() {
  const { user, logout } = useAuth();
  const { spaces, createSpace, joinSpace, selectSpace, isLoadingSpaces, spaceError } = useSpace();
  const navigate = useNavigate();

  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState('couple');
  const [joinId, setJoinId] = useState('');
  const [error, setError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSelectSpace = async (spaceId) => {
    await selectSpace(spaceId);
    navigate(`/spaces/${spaceId}`);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setError(null);
    if (!newName.trim()) {
      setError('Введите название пространства');
      return;
    }
    setIsSubmitting(true);
    try {
      const space = await createSpace(newName.trim(), newType);
      setNewName('');
      handleSelectSpace(space.id);
    } catch (err) {
      setError(err.message || 'Ошибка создания пространства');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleJoin = async (e) => {
    e.preventDefault();
    setError(null);
    if (!joinId.trim()) {
      setError('Введите ID пространства');
      return;
    }
    setIsSubmitting(true);
    try {
      await joinSpace(joinId.trim());
      const selectedId = joinId.trim();
      setJoinId('');
      handleSelectSpace(selectedId);
    } catch (err) {
      setError(err.message || 'Ошибка подключения к пространству');
    } finally {
      setIsSubmitting(false);
    }
  };

  const spaceTypesRu = {
    couple: 'Пара',
    family: 'Семья',
    friends: 'Друзья',
    flat: 'Сожители',
  };

  const spaceEmojis = {
    couple: '❤️',
    family: '🏡',
    friends: '🍻',
    flat: '🔑',
  };

  const currentError = error || spaceError;

  return (
    <div className="spaces-page mobile-container">
      {/* Header */}
      <header className="spaces-header">
        <div className="user-profile">
          <div className={`avatar initials-avatar ${getAvatarColorClass(user?.name)}`}>
            {getInitials(user?.name)}
          </div>
          <div className="user-info">
            <h4>Привет, {user?.name || 'Пользователь'}!</h4>
            <span className="text-secondary">{user?.email || 'Telegram Mini App'}</span>
          </div>
        </div>
        <button onClick={logout} className="btn-icon-only" title="Выйти">
          🚪 Выйти
        </button>
      </header>

      {currentError && (
        <div className="error-message animate-fade spaces-error-banner">
          {currentError}
        </div>
      )}

      {/* Spaces List */}
      <main className="spaces-content">
        <section className="card spaces-list-card">
          <h3>Мои пространства</h3>
          {isLoadingSpaces ? (
            <p className="loading-state">Загрузка...</p>
          ) : spaces.length === 0 ? (
            <p className="empty-state">
              У вас пока нет пространств. Создайте своё или вступите по ID партнера! 🔑
            </p>
          ) : (
            <div className="spaces-grid">
              {spaces.map((space) => (
                <button
                  key={space.id}
                  className="space-btn animate-pop"
                  onClick={() => handleSelectSpace(space.id)}
                >
                  <span className="space-emoji">{spaceEmojis[space.type] || '✨'}</span>
                  <div className="space-info">
                    <span className="space-name">{space.name}</span>
                    <span className="space-type">{spaceTypesRu[space.type] || space.type}</span>
                  </div>
                  <span className="space-arrow">➔</span>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Join Space Form */}
        <section className="card form-card">
          <h3>Вступить по ID</h3>
          <form onSubmit={handleJoin} className="tab-form inline-form">
            <input
              type="text"
              placeholder="Вставьте UUID пространства"
              value={joinId}
              onChange={(e) => setJoinId(e.target.value)}
              disabled={isSubmitting}
            />
            <button type="submit" className="btn btn-primary" disabled={isSubmitting || !joinId.trim()}>
              {isSubmitting ? '...' : 'Войти'}
            </button>
          </form>
        </section>

        {/* Create Space Form */}
        <section className="card form-card">
          <h3>Создать пространство</h3>
          <form onSubmit={handleCreate} className="tab-form">
            <div className="form-group">
              <label htmlFor="space-name">Название</label>
              <input
                id="space-name"
                type="text"
                placeholder="Наша квартира, Семья Ивановых..."
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                disabled={isSubmitting}
              />
            </div>

            <div className="form-group">
              <label>Тип пространства</label>
              <div className="type-selector">
                {Object.entries(spaceTypesRu).map(([type, label]) => (
                  <label key={type} className={`type-option ${newType === type ? 'selected' : ''}`}>
                    <input
                      type="radio"
                      name="space-type"
                      value={type}
                      checked={newType === type}
                      onChange={() => setNewType(type)}
                      disabled={isSubmitting}
                    />
                    <span className="type-emoji">{spaceEmojis[type]}</span>
                    <span className="type-label">{label}</span>
                  </label>
                ))}
              </div>
            </div>

            <button type="submit" className="btn btn-primary" disabled={isSubmitting || !newName.trim()}>
              {isSubmitting ? 'Создание...' : 'Создать'}
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}
