import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSpace } from '../context/SpaceContext';
import { useAuth } from '../context/AuthContext';
import { getInitials, getAvatarColorClass } from '../utils';
import { FinanceTab } from '../components/FinanceTab';
import { TasksTab } from '../components/TasksTab';
import { FeedTab } from '../components/FeedTab';
import { CalendarTab } from '../components/CalendarTab';

export function SpaceDashboard() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  
  const {
    activeSpace,
    members,
    onlineUsers,
    isLoadingActiveSpace,
    spaceError,
    selectSpace,
  } = useSpace();

  const [activeTab, setActiveTab] = useState('finance');
  const [copied, setCopied] = useState(false);

  // Load space details on mount or ID change
  useEffect(() => {
    if (id) {
      selectSpace(id);
    }
  }, [id, selectSpace]);

  const handleCopyId = () => {
    if (!activeSpace) return;
    navigator.clipboard.writeText(activeSpace.id);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (isLoadingActiveSpace) {
    return (
      <div className="space-dashboard mobile-container loading-container">
        <div className="spinner"></div>
        <p className="text-secondary">Загрузка пространства...</p>
      </div>
    );
  }

  if (spaceError || !activeSpace) {
    return (
      <div className="space-dashboard mobile-container error-container card">
        <div className="error-emoji">⚠️</div>
        <h3>Ошибка загрузки</h3>
        <p className="text-secondary">{spaceError || 'Пространство не найдено'}</p>
        <button onClick={() => navigate('/spaces')} className="btn btn-primary">
          Назад к списку
        </button>
      </div>
    );
  }

  const onlineMembers = members.filter(
    (m) => onlineUsers.includes(m.id) || m.id === user?.id
  );

  const getOnlineMembersText = () => {
    if (onlineMembers.length <= 1) {
      return 'В сети: только вы';
    }
    
    const names = onlineMembers.map((m) => (m.id === user?.id ? 'Вы' : m.name)).join(', ');
    return `В сети: ${names}`;
  };

  const renderActiveTabContent = () => {
    switch (activeTab) {
      case 'finance':
        return <FinanceTab />;
      case 'tasks':
        return <TasksTab />;
      case 'feed':
        return <FeedTab />;
      case 'calendar':
        return <CalendarTab />;
      default:
        return <FinanceTab />;
    }
  };

  return (
    <div className="space-dashboard mobile-container" data-space-type={activeSpace.type}>
      {/* Space Header */}
      <header className="dashboard-header card">
        <div className="header-top-row">
          <button onClick={() => navigate('/spaces')} className="btn-back">
            ← Выйти
          </button>
          
          <div className="space-title-container">
            <h2 className="space-name-title">{activeSpace.name}</h2>
            <div className="online-presence">
              <span className="pulse-indicator"></span>
              <span className="presence-text text-secondary">{getOnlineMembersText()}</span>
              <div className="facepile">
                {onlineMembers.map((m) => (
                  <div
                    key={m.id}
                    className={`facepile-avatar initials-avatar ${getAvatarColorClass(m.name)}`}
                    title={m.name}
                  >
                    {getInitials(m.name)}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="header-id-row">
          <span className="space-id-label text-secondary font-mono">
            ID: {activeSpace.id.substring(0, 8)}...
          </span>
          <button onClick={handleCopyId} className="btn-copy">
            {copied ? 'Скопировано! ✓' : 'Скопировать ID 📋'}
          </button>
        </div>
      </header>

      {/* Main Tab Content */}
      <main className="dashboard-content">
        {renderActiveTabContent()}
      </main>

      {/* Bottom Navigation Tab Bar */}
      <nav className="tab-navigation">
        <button
          className={`nav-tab-btn ${activeTab === 'finance' ? 'active' : ''}`}
          onClick={() => setActiveTab('finance')}
        >
          <span className="tab-icon">💰</span>
          <span className="tab-label">Финансы</span>
        </button>
        <button
          className={`nav-tab-btn ${activeTab === 'tasks' ? 'active' : ''}`}
          onClick={() => setActiveTab('tasks')}
        >
          <span className="tab-icon">✅</span>
          <span className="tab-label">Задачи</span>
        </button>
        <button
          className={`nav-tab-btn ${activeTab === 'feed' ? 'active' : ''}`}
          onClick={() => setActiveTab('feed')}
        >
          <span className="tab-icon">💬</span>
          <span className="tab-label">Лента</span>
        </button>
        <button
          className={`nav-tab-btn ${activeTab === 'calendar' ? 'active' : ''}`}
          onClick={() => setActiveTab('calendar')}
        >
          <span className="tab-icon">📅</span>
          <span className="tab-label">События</span>
        </button>
      </nav>
    </div>
  );
}
