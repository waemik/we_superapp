import { useState } from 'react';
import { useSpace } from '../context/SpaceContext';

export function CalendarTab() {
  const { events, createEvent } = useSpace();

  const [title, setTitle] = useState('');
  const [eventDateTime, setEventDateTime] = useState('');
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    if (!title.trim()) {
      setError('Введите название события');
      return;
    }

    if (!eventDateTime) {
      setError('Выберите дату и время события');
      return;
    }

    setIsSubmitting(true);

    try {
      const startAt = new Date(eventDateTime).getTime();
      if (isNaN(startAt)) {
        setError('Некорректный формат даты и времени');
        setIsSubmitting(false);
        return;
      }

      await createEvent({
        title: title.trim(),
        start_at: startAt,
      });

      setTitle('');
      setEventDateTime('');
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err) {
      setError(err.message || 'Не удалось создать событие');
    } finally {
      setIsSubmitting(false);
    }
  };

  const getRelativeDateInfo = (timestamp) => {
    const date = new Date(timestamp);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const checkDate = new Date(date);
    checkDate.setHours(0, 0, 0, 0);

    const timeString = date.toLocaleTimeString('ru-RU', {
      hour: '2-digit',
      minute: '2-digit',
    });

    if (checkDate.getTime() === today.getTime()) {
      return `Сегодня в ${timeString}`;
    } else if (checkDate.getTime() === tomorrow.getTime()) {
      return `Завтра в ${timeString}`;
    }

    return (
      date.toLocaleDateString('ru-RU', {
        day: 'numeric',
        month: 'short',
        weekday: 'short',
      }) + ` в ${timeString}`
    );
  };

  // Group events into upcoming and past
  const [nowMs] = useState(() => Date.now());
  const upcomingEvents = events.filter((e) => e.start_at >= nowMs);
  const pastEvents = events.filter((e) => e.start_at < nowMs).reverse(); // Reverse to show recent past first

  return (
    <div className="calendar-tab tab-content">
      {/* Create Event Form */}
      <section className="card form-card">
        <h3>Новое событие</h3>
        <form onSubmit={handleSubmit} className="tab-form">
          <div className="form-group">
            <label htmlFor="event-title">Что произойдет?</label>
            <input
              id="event-title"
              type="text"
              placeholder="Гости, уборка, поездка, день рождения..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={isSubmitting}
            />
          </div>

          <div className="form-group">
            <label htmlFor="event-date">Когда?</label>
            <input
              id="event-date"
              type="datetime-local"
              value={eventDateTime}
              onChange={(e) => setEventDateTime(e.target.value)}
              disabled={isSubmitting}
            />
          </div>

          {error && <div className="error-message animate-fade">{error}</div>}
          {success && <div className="success-message animate-fade">Событие добавлено!</div>}

          <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
            {isSubmitting ? 'Создание...' : 'Добавить событие'}
          </button>
        </form>
      </section>

      {/* Upcoming Events */}
      <section className="card list-card">
        <h3>Предстоящие события ({upcomingEvents.length})</h3>
        {upcomingEvents.length === 0 ? (
          <p className="empty-state">Нет запланированных событий. Придумайте что-нибудь веселое! 🎉</p>
        ) : (
          <div className="events-list">
            {upcomingEvents.map((event) => {
              const evDate = new Date(event.start_at);
              const evDay = evDate.getDate();
              const evMonth = evDate.toLocaleDateString('ru-RU', { month: 'short' }).slice(0, 3).toUpperCase();
              const evTime = evDate.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
              const dateText = getRelativeDateInfo(event.start_at);
              return (
                <div key={event.id} className="event-item animate-pop">
                  <div className="event-date-badge">
                    <span className="event-badge-month">{evMonth}</span>
                    <span className="event-badge-day">{evDay}</span>
                  </div>
                  <div className="event-details">
                    <span className="event-title">{event.title}</span>
                    <span className="event-time">⏰ {evTime} • {dateText}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Past Events */}
      {pastEvents.length > 0 && (
        <section className="card list-card past-events-card">
          <h3>Прошедшие события</h3>
          <div className="events-list">
            {pastEvents.map((event) => {
              const evDate = new Date(event.start_at);
              const evDay = evDate.getDate();
              const evMonth = evDate.toLocaleDateString('ru-RU', { month: 'short' }).slice(0, 3).toUpperCase();
              const evTime = evDate.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
              return (
                <div key={event.id} className="event-item completed animate-pop">
                  <div className="event-date-badge">
                    <span className="event-badge-month">{evMonth}</span>
                    <span className="event-badge-day">{evDay}</span>
                  </div>
                  <div className="event-details">
                    <span className="event-title">{event.title}</span>
                    <span className="event-time">⏰ {evTime}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
