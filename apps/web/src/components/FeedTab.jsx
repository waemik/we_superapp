import { useState } from 'react';
import { useSpace } from '../context/SpaceContext';
import { useAuth } from '../context/AuthContext';
import { getInitials, getAvatarColorClass } from '../utils';

export function FeedTab() {
  const { user } = useAuth();
  const { members, posts, createPost } = useSpace();

  const [text, setText] = useState('');
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    if (!text.trim()) {
      setError('Введите текст поста');
      return;
    }

    setIsSubmitting(true);

    try {
      await createPost({ text: text.trim() });
      setText('');
      setSuccess(true);
      setTimeout(() => setSuccess(false), 2000);
    } catch (err) {
      setError(err.message || 'Не удалось отправить пост');
    } finally {
      setIsSubmitting(false);
    }
  };

  const getAuthorName = (authorId) => {
    const m = members.find((member) => member.id === authorId);
    return m ? m.name : 'Неизвестный пользователь';
  };

  return (
    <div className="feed-tab tab-content">
      {/* Create Post Card */}
      <section className="card form-card">
        <h3>Новый пост</h3>
        <form onSubmit={handleSubmit} className="tab-form">
          <div className="form-group">
            <textarea
              placeholder="Поделитесь новостью, фото-ссылкой или мыслями..."
              value={text}
              onChange={(e) => setText(e.target.value)}
              disabled={isSubmitting}
              rows="3"
              maxLength="1000"
            />
          </div>

          <div className="form-actions">
            <span className="text-secondary char-counter">
              {text.length}/1000
            </span>
            {error && <span className="error-message animate-fade inline-error">{error}</span>}
            {success && <span className="success-message animate-fade inline-success">Опубликовано!</span>}
            
            <button type="submit" className="btn btn-primary btn-sm" disabled={isSubmitting || !text.trim()}>
              {isSubmitting ? 'Отправка...' : 'Опубликовать'}
            </button>
          </div>
        </form>
      </section>

      {/* Posts List */}
      <section className="card list-card feed-list-card">
        <h3>Общая лента</h3>
        {posts.length === 0 ? (
          <p className="empty-state">В ленте пока пусто. Расскажите, как дела! 📣</p>
        ) : (
          <div className="posts-list">
            {posts.map((post) => {
              const authorName = getAuthorName(post.author_id);
              const date = new Date(post.created_at).toLocaleString('ru-RU', {
                day: '2-digit',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
              });

              const isOwnPost = post.author_id === user?.id;

              return (
                <div key={post.id} className={`post-item animate-pop ${isOwnPost ? 'own-post' : ''}`}>
                  <div className="post-header">
                    <div className="post-author-info">
                      <div className={`avatar-mini initials-avatar ${getAvatarColorClass(authorName)}`}>
                        {getInitials(authorName)}
                      </div>
                      <span className="post-author">{authorName}</span>
                    </div>
                    <span className="post-date">{date}</span>
                  </div>
                  <div className="post-body">
                    {post.text.split('\n').map((paragraph, index) => (
                      <p key={index}>{paragraph}</p>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
