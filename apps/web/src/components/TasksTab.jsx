import { useState } from 'react';
import { useSpace } from '../context/SpaceContext';
import { useAuth } from '../context/AuthContext';
import { getInitials, getAvatarColorClass, formatDueDate } from '../utils';

export function TasksTab() {
  const { user } = useAuth();
  const { members, tasks, createTask, updateTask } = useSpace();

  const [title, setTitle] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [nowMs] = useState(() => Date.now());

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    if (!title.trim()) {
      setError('Введите название задачи');
      return;
    }

    setIsSubmitting(true);

    try {
      const dueAt = dueDate ? new Date(dueDate).getTime() : null;
      const payload = {
        title: title.trim(),
        assignee_id: assigneeId || null,
        due_at: dueAt,
      };

      await createTask(payload);

      setTitle('');
      setAssigneeId('');
      setDueDate('');
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err) {
      setError(err.message || 'Не удалось создать задачу');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggle = async (task) => {
    try {
      await updateTask(task.id, {
        done: task.done === 1 ? 0 : 1,
      });
    } catch (err) {
      console.error('Failed to toggle task:', err);
    }
  };

  // Split tasks into active and completed
  const activeTasks = tasks.filter((t) => t.done === 0);
  const completedTasks = tasks.filter((t) => t.done === 1);



  const getAssigneeName = (id) => {
    if (!id) return null;
    const m = members.find((member) => member.id === id);
    return m ? m.name : 'Неизвестно';
  };

  return (
    <div className="tasks-tab tab-content">
      {/* Create Task Form */}
      <section className="card form-card">
        <h3>Новая задача</h3>
        <form onSubmit={handleSubmit} className="tab-form">
          <div className="form-group">
            <label htmlFor="task-title">Что нужно сделать?</label>
            <input
              id="task-title"
              type="text"
              placeholder="Помыть посуду, купить молока, вынести мусор..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={isSubmitting}
            />
          </div>

          <div className="form-row">
            <div className="form-group flex-1">
              <label htmlFor="task-assignee">Исполнитель</label>
              <select
                id="task-assignee"
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
                disabled={isSubmitting}
              >
                <option value="">Без исполнителя</option>
                {members.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.name} {member.id === user?.id && '(Вы)'}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group flex-1">
              <label htmlFor="task-due">Срок</label>
              <input
                id="task-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                disabled={isSubmitting}
              />
            </div>
          </div>

          {error && <div className="error-message animate-fade">{error}</div>}
          {success && <div className="success-message animate-fade">Задача создана!</div>}

          <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
            {isSubmitting ? 'Создание...' : 'Добавить задачу'}
          </button>
        </form>
      </section>

      {/* Active Tasks */}
      <section className="card list-card">
        <h3>Активные задачи ({activeTasks.length})</h3>
        {activeTasks.length === 0 ? (
          <p className="empty-state">Все дела сделаны! Красавчики! 😎</p>
        ) : (
          <div className="tasks-list">
            {activeTasks.map((task) => {
              const assigneeName = getAssigneeName(task.assignee_id);
              const dueText = formatDueDate(task.due_at);
              
              // Check if task is overdue
              const isOverdue = task.due_at && task.due_at < nowMs && task.done === 0;

              return (
                <div key={task.id} className="task-item animate-pop">
                  <label className="checkbox-label flex-1">
                    <input
                      type="checkbox"
                      checked={task.done === 1}
                      onChange={() => handleToggle(task)}
                    />
                    <span className="checkbox-custom"></span>
                    <div className="task-text-container">
                      <span className="task-title">{task.title}</span>
                      <div className="task-meta">
                        {assigneeName && (
                          <span className="task-assignee-badge">
                            <span className={`avatar-micro initials-avatar ${getAvatarColorClass(assigneeName)}`}>
                              {getInitials(assigneeName)}
                            </span>
                            {assigneeName}
                          </span>
                        )}
                        {dueText && (
                          <span className={`task-due ${isOverdue ? 'overdue' : ''}`}>
                            📅 {dueText}
                          </span>
                        )}
                      </div>
                    </div>
                  </label>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Completed Tasks */}
      {completedTasks.length > 0 && (
        <section className="card list-card completed-tasks-card">
          <h3>Выполненные ({completedTasks.length})</h3>
          <div className="tasks-list">
            {completedTasks.map((task) => {
              const assigneeName = getAssigneeName(task.assignee_id);
              return (
                <div key={task.id} className="task-item completed animate-pop">
                  <label className="checkbox-label flex-1">
                    <input
                      type="checkbox"
                      checked={task.done === 1}
                      onChange={() => handleToggle(task)}
                    />
                    <span className="checkbox-custom"></span>
                    <div className="task-text-container">
                      <span className="task-title">{task.title}</span>
                      {assigneeName && (
                        <div className="task-meta">
                          <span className="task-assignee-badge">
                            <span className={`avatar-micro initials-avatar ${getAvatarColorClass(assigneeName)}`}>
                              {getInitials(assigneeName)}
                            </span>
                            {assigneeName}
                          </span>
                        </div>
                      )}
                    </div>
                  </label>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
