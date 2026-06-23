import { useState } from 'react';
import { useSpace } from '../context/SpaceContext';
import { useAuth } from '../context/AuthContext';
import { getInitials, getAvatarColorClass } from '../utils';

export function FinanceTab() {
  const { user } = useAuth();
  const { members, transactions, balances, createTransaction } = useSpace();

  const [title, setTitle] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [paidBy, setPaidBy] = useState(user?.id || '');
  const [selectedSplitMembers, setSelectedSplitMembers] = useState(members.map((m) => m.id));
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Sync paidBy when user is loaded
  useState(() => {
    if (user?.id && !paidBy) {
      setPaidBy(user.id);
    }
  }, [user]);

  // Sync split members if space members change
  useState(() => {
    setSelectedSplitMembers(members.map((m) => m.id));
  }, [members]);

  const handleMemberToggle = (memberId) => {
    setSelectedSplitMembers((prev) =>
      prev.includes(memberId)
        ? prev.filter((id) => id !== memberId)
        : [...prev, memberId]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    if (!title.trim()) {
      setError('Введите название траты');
      return;
    }

    const rubles = parseFloat(amountStr);
    if (isNaN(rubles) || rubles <= 0) {
      setError('Введите корректную сумму больше нуля');
      return;
    }

    if (selectedSplitMembers.length === 0) {
      setError('Выберите хотя бы одного участника для разделения счета');
      return;
    }

    setIsSubmitting(true);

    try {
      const amountCents = Math.round(rubles * 100);

      // Distribute split percentages equally
      const split = {};
      const share = Math.floor((100 / selectedSplitMembers.length) * 100) / 100;
      let sum = 0;

      selectedSplitMembers.forEach((id, idx) => {
        if (idx === selectedSplitMembers.length - 1) {
          split[id] = Math.round((100 - sum) * 100) / 100;
        } else {
          split[id] = share;
          sum += share;
        }
      });

      await createTransaction({
        title: title.trim(),
        amount: amountCents,
        paid_by: paidBy,
        split,
      });

      setTitle('');
      setAmountStr('');
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err) {
      setError(err.message || 'Не удалось добавить транзакцию');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Greedy debt simplifier
  const calculateDebts = () => {
    const creditors = [];
    const debtors = [];

    for (const [memberId, amount] of Object.entries(balances)) {
      const member = members.find((m) => m.id === memberId);
      const name = member ? member.name : 'Неизвестный';
      if (amount > 0) {
        creditors.push({ id: memberId, name, amount });
      } else if (amount < 0) {
        debtors.push({ id: memberId, name, amount: -amount });
      }
    }

    creditors.sort((a, b) => b.amount - a.amount);
    debtors.sort((a, b) => b.amount - a.amount);

    const creds = creditors.map((c) => ({ ...c }));
    const debts = debtors.map((d) => ({ ...d }));

    const result = [];
    let cIdx = 0;
    let dIdx = 0;

    while (cIdx < creds.length && dIdx < debts.length) {
      const creditor = creds[cIdx];
      const debtor = debts[dIdx];
      const settleAmount = Math.min(creditor.amount, debtor.amount);

      if (settleAmount > 0) {
        result.push({
          from: debtor.name,
          to: creditor.name,
          amount: settleAmount / 100,
        });
      }

      creditor.amount -= settleAmount;
      debtor.amount -= settleAmount;

      if (creditor.amount < 1) cIdx++;
      if (debtor.amount < 1) dIdx++;
    }

    return result;
  };

  const debtsList = calculateDebts();

  return (
    <div className="finance-tab tab-content">
      {/* Balance Section */}
      <section className="card balance-card">
        <h3>Взаиморасчёты</h3>
        {debtsList.length === 0 ? (
          <p className="no-debts">Все расчеты закрыты, никто никому не должен! 🎉</p>
        ) : (
          <div className="debts-list">
            {debtsList.map((debt, index) => (
              <div key={index} className="debt-item animate-pop">
                <span className="debt-text">
                  <strong>{debt.from}</strong> должен <strong>{debt.to}</strong>
                </span>
                <span className="debt-amount font-mono">
                  {debt.amount.toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₽
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="member-net-balances">
          <h4>Текущие балансы:</h4>
          {members.map((member) => {
            const bal = balances[member.id] || 0;
            const balClass = bal > 0 ? 'positive' : bal < 0 ? 'negative' : 'neutral';
            const balSign = bal > 0 ? '+' : '';
            return (
              <div key={member.id} className="net-balance-item">
                <div className="balance-member-info">
                  <div className={`avatar-mini initials-avatar ${getAvatarColorClass(member.name)}`}>
                    {getInitials(member.name)}
                  </div>
                  <span>{member.name} {member.id === user?.id && <small className="text-secondary">(Вы)</small>}</span>
                </div>
                <span className={`net-balance-value font-mono ${balClass}`}>
                  {balSign}
                  {(bal / 100).toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₽
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Add Transaction Form */}
      <section className="card form-card">
        <h3>Новая трата</h3>
        <form onSubmit={handleSubmit} className="tab-form">
          <div className="form-group">
            <label htmlFor="tx-title">Название</label>
            <input
              id="tx-title"
              type="text"
              placeholder="Продукты, коммуналка, такси..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={isSubmitting}
            />
          </div>

          <div className="form-row">
            <div className="form-group flex-1">
              <label htmlFor="tx-amount">Сумма (₽)</label>
              <input
                id="tx-amount"
                type="number"
                step="0.01"
                min="0.01"
                placeholder="0.00"
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                disabled={isSubmitting}
              />
            </div>

            <div className="form-group flex-1">
              <label htmlFor="tx-paid-by">Кто оплатил</label>
              <select
                id="tx-paid-by"
                value={paidBy}
                onChange={(e) => setPaidBy(e.target.value)}
                disabled={isSubmitting}
              >
                {members.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-group">
            <label>Разделить между:</label>
            <div className="split-checkboxes">
              {members.map((member) => (
                <label key={member.id} className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={selectedSplitMembers.includes(member.id)}
                    onChange={() => handleMemberToggle(member.id)}
                    disabled={isSubmitting}
                  />
                  <span className="checkbox-custom"></span>
                  <span className="checkbox-text">{member.name}</span>
                </label>
              ))}
            </div>
          </div>

          {error && <div className="error-message animate-fade">{error}</div>}
          {success && <div className="success-message animate-fade">Трата успешно добавлена!</div>}

          <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
            {isSubmitting ? 'Сохранение...' : 'Записать'}
          </button>
        </form>
      </section>

      {/* Transactions List */}
      <section className="card list-card">
        <h3>История трат</h3>
        {transactions.length === 0 ? (
          <p className="empty-state">Пока нет трат — добавьте первую! 💸</p>
        ) : (
          <div className="transactions-list">
            {transactions.map((tx) => {
              const paidMember = members.find((m) => m.id === tx.paid_by);
              const paidName = paidMember ? paidMember.name : 'Неизвестный';
              const date = new Date(tx.created_at).toLocaleDateString('ru-RU', {
                day: '2-digit',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
              });

              // Format split description
              const splitNames = Object.keys(tx.split)
                .map((id) => members.find((m) => m.id === id)?.name || 'Неизвестный')
                .join(', ');

              return (
                 <div key={tx.id} className="transaction-item animate-pop">
                   <div className="tx-left">
                     <div className={`avatar-mini initials-avatar ${getAvatarColorClass(paidName)}`}>
                       {getInitials(paidName)}
                     </div>
                     <div className="tx-details">
                       <span className="tx-title">{tx.title}</span>
                       <span className="tx-meta">
                         Оплатил: {paidName} • Разделено на: {splitNames}
                       </span>
                       <span className="tx-date">{date}</span>
                     </div>
                   </div>
                   <div className="tx-amount font-mono">
                     {(tx.amount / 100).toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₽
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
