import { useState, useEffect } from 'react';
import {
  DEFAULT_DUE_TIME,
  parseDueTime,
  toStoredDueTime,
} from '../utils/taskTime.js';

function formatBudgetAmount(value) {
  const amount = value.replace(/,/g, '').trim();

  if (!amount) {
    return '';
  }

  if (!/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(amount)) {
    return value;
  }

  const [wholeAmount, decimalAmount = ''] = amount.split('.');
  const normalizedWholeAmount =
    wholeAmount.replace(/^0+(?=\d)/, '') || '0';
  const groupedWholeAmount = normalizedWholeAmount.replace(
    /\B(?=(\d{3})+(?!\d))/g,
    ','
  );

  return `${groupedWholeAmount}.${decimalAmount.padEnd(2, '0')}`;
}

function TaskForm({ onSubmit, editingTask, onCancel }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [dueHour, setDueHour] = useState('12');
  const [dueMinute, setDueMinute] = useState('00');
  const [duePeriod, setDuePeriod] = useState('AM');
  const [priority, setPriority] = useState('medium');
  const [contactEnabled, setContactEnabled] = useState(false);
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactAddress, setContactAddress] = useState('');
  const [budgetEnabled, setBudgetEnabled] = useState(false);
  const [budgetAmount, setBudgetAmount] = useState('');
  const [errors, setErrors] = useState({});

  function resetForm() {
    setTitle('');
    setDescription('');
    setDueDate('');
    setDueHour('12');
    setDueMinute('00');
    setDuePeriod('AM');
    setPriority('medium');
    setContactEnabled(false);
    setContactPhone('');
    setContactEmail('');
    setContactAddress('');
    setBudgetEnabled(false);
    setBudgetAmount('');
    setErrors({});
  }

  useEffect(() => {
    if (editingTask) {
      setTitle(editingTask.title);
      setDescription(editingTask.description);
      setDueDate(editingTask.dueDate);
      const timeParts = parseDueTime(
        editingTask.dueTime ?? DEFAULT_DUE_TIME
      );
      setDueHour(timeParts?.hour ?? '12');
      setDueMinute(timeParts?.minute ?? '00');
      setDuePeriod(timeParts?.period ?? 'AM');
      setPriority(editingTask.priority);
      setContactEnabled(Boolean(editingTask.contactEnabled));
      setContactPhone(editingTask.contactPhone || '');
      setContactEmail(editingTask.contactEmail || '');
      setContactAddress(editingTask.contactAddress || '');
      setBudgetEnabled(Boolean(editingTask.budgetEnabled));
      setBudgetAmount(formatBudgetAmount(editingTask.budgetAmount || ''));
      setErrors({});
    } else {
      setTitle('');
      setDescription('');
      setDueDate('');
      setDueHour('12');
      setDueMinute('00');
      setDuePeriod('AM');
      setPriority('medium');
      setContactEnabled(false);
      setContactPhone('');
      setContactEmail('');
      setContactAddress('');
      setBudgetEnabled(false);
      setBudgetAmount('');
      setErrors({});
    }
  }, [editingTask]);

  async function handleSubmit(event) {
    event.preventDefault();

    const trimmedTitle = title.trim();
    const formattedBudgetAmount = formatBudgetAmount(budgetAmount);
    const normalizedBudgetAmount = formattedBudgetAmount
      .replace(/,/g, '')
      .trim();
    const dueTime = toStoredDueTime(dueHour, dueMinute, duePeriod);

    const nextErrors = {};

    if (!trimmedTitle) {
      nextErrors.title = 'Title is required.';
    }

    if (!dueDate) {
      nextErrors.dueDate = 'Due date is required.';
    }

    if (!dueTime) {
      nextErrors.dueTime = 'Enter a valid due time.';
    }

    if (budgetEnabled && !normalizedBudgetAmount) {
      nextErrors.budgetAmount = 'Budget amount is required.';
    } else if (
      budgetEnabled &&
      !/^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/.test(
        normalizedBudgetAmount
      )
    ) {
      nextErrors.budgetAmount =
        'Budget must be a non-negative USD amount with up to two decimal places.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});

    const saved = await onSubmit({
      title: trimmedTitle,
      description: description.trim(),
      dueDate,
      dueTime,
      priority,
      contactEnabled:
        contactEnabled &&
        Boolean(
          contactPhone.trim() ||
          contactEmail.trim() ||
          contactAddress.trim()
        ),
      contactPhone: contactEnabled ? contactPhone.trim() : '',
      contactEmail: contactEnabled ? contactEmail.trim() : '',
      contactAddress: contactEnabled ? contactAddress.trim() : '',
      budgetEnabled,
      budgetAmount: budgetEnabled ? normalizedBudgetAmount : '',
    });

    if (saved === false) {
      return;
    }

    resetForm();
  }

  function handleCancel() {
    resetForm();
    onCancel();
  }

  return (
    <form className="task-form" onSubmit={handleSubmit}>
      <h2 id="task-form-heading">{editingTask ? 'Edit Task' : 'Add Task'}</h2>

      <div className="form-field">
        <label htmlFor="title">Title</label>
        <input
          id="title"
          type="text"
          placeholder="Task title"
          aria-required="true"
          aria-invalid={Boolean(errors.title)}
          aria-describedby={errors.title ? 'title-error' : undefined}
          value={title}
          onChange={(event) => {
            setTitle(event.target.value);
            setErrors((currentErrors) => ({
              ...currentErrors,
              title: '',
            }));
          }}
        />
        {errors.title && (
          <p id="title-error" className="field-error" role="alert">
            {errors.title}
          </p>
        )}
      </div>

      <div className="form-field">
        <label htmlFor="description">Description</label>
        <textarea
          id="description"
          rows="3"
          placeholder="Add details about this task"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
      </div>

      <div className="form-field">
        <label htmlFor="dueDate">Due Date</label>
        <input
          id="dueDate"
          type="date"
          aria-required="true"
          aria-invalid={Boolean(errors.dueDate)}
          aria-describedby={errors.dueDate ? 'dueDate-error' : undefined}
          value={dueDate}
          onChange={(event) => {
            setDueDate(event.target.value);
            setErrors((currentErrors) => ({
              ...currentErrors,
              dueDate: '',
            }));
          }}
        />
        {errors.dueDate && (
          <p id="dueDate-error" className="field-error" role="alert">
            {errors.dueDate}
          </p>
        )}
      </div>

      <div className="form-field">
        <label htmlFor="dueTimeHour">Time Due</label>
        <div
          className="due-time-control"
          role="group"
          aria-label="Time due"
          aria-describedby={errors.dueTime ? 'dueTime-error' : undefined}
        >
          <input
            id="dueTimeHour"
            className="due-time-input"
            type="text"
            inputMode="numeric"
            maxLength="2"
            aria-label="Due time hour"
            aria-invalid={Boolean(errors.dueTime)}
            aria-describedby={errors.dueTime ? 'dueTime-error' : undefined}
            value={dueHour}
            onChange={(event) => {
              setDueHour(event.target.value.replace(/\D/g, '').slice(0, 2));
              setErrors((currentErrors) => ({
                ...currentErrors,
                dueTime: '',
              }));
            }}
            onBlur={(event) => {
              const value = Number(event.target.value);
              if (value >= 1 && value <= 12) {
                setDueHour(String(value).padStart(2, '0'));
              }
            }}
          />
          <span className="due-time-separator" aria-hidden="true">
            :
          </span>
          <input
            id="dueTimeMinute"
            className="due-time-input"
            type="text"
            inputMode="numeric"
            maxLength="2"
            aria-label="Due time minute"
            aria-invalid={Boolean(errors.dueTime)}
            aria-describedby={errors.dueTime ? 'dueTime-error' : undefined}
            value={dueMinute}
            onChange={(event) => {
              setDueMinute(event.target.value.replace(/\D/g, '').slice(0, 2));
              setErrors((currentErrors) => ({
                ...currentErrors,
                dueTime: '',
              }));
            }}
            onBlur={(event) => {
              const value = Number(event.target.value);
              if (value >= 0 && value <= 59) {
                setDueMinute(String(value).padStart(2, '0'));
              }
            }}
          />
          <div
            className="due-time-period"
            role="group"
            aria-label="AM or PM"
          >
            {['AM', 'PM'].map((period) => (
              <button
                key={period}
                type="button"
                className={
                  duePeriod === period ? 'is-selected' : undefined
                }
                aria-pressed={duePeriod === period}
                onClick={() => setDuePeriod(period)}
              >
                {period}
              </button>
            ))}
          </div>
        </div>
        {errors.dueTime && (
          <p id="dueTime-error" className="field-error" role="alert">
            {errors.dueTime}
          </p>
        )}
      </div>

      <div className="form-field">
        <label htmlFor="priority">Priority</label>
        <select
          id="priority"
          value={priority}
          onChange={(event) => setPriority(event.target.value)}
        >
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
        </select>
      </div>

      <div className="form-field optional-section">
        <label className="optional-checkbox" htmlFor="contactEnabled">
          <input
            id="contactEnabled"
            type="checkbox"
            checked={contactEnabled}
            onChange={(event) => {
              const isEnabled = event.target.checked;
              setContactEnabled(isEnabled);

              if (!isEnabled) {
                setContactPhone('');
                setContactEmail('');
                setContactAddress('');
              }
            }}
          />
          Contact
        </label>

        {contactEnabled && (
          <div className="optional-fields">
            <div className="form-field">
              <label htmlFor="contactPhone">Phone Number</label>
              <input
                id="contactPhone"
                type="text"
                placeholder="Phone number"
                value={contactPhone}
                onChange={(event) => setContactPhone(event.target.value)}
              />
            </div>

            <div className="form-field">
              <label htmlFor="contactEmail">Email</label>
              <input
                id="contactEmail"
                type="text"
                placeholder="Email address"
                value={contactEmail}
                onChange={(event) => setContactEmail(event.target.value)}
              />
            </div>

            <div className="form-field">
              <label htmlFor="contactAddress">Address</label>
              <input
                id="contactAddress"
                type="text"
                placeholder="Street address"
                value={contactAddress}
                onChange={(event) => setContactAddress(event.target.value)}
              />
            </div>
          </div>
        )}
      </div>

      <div className="form-field optional-section">
        <div className="budget-field-row">
          <label className="optional-checkbox" htmlFor="budgetEnabled">
            <input
              id="budgetEnabled"
              type="checkbox"
              checked={budgetEnabled}
              onChange={(event) => {
                const isEnabled = event.target.checked;
                setBudgetEnabled(isEnabled);

                if (!isEnabled) {
                  setBudgetAmount('');
                  setErrors((currentErrors) => ({
                    ...currentErrors,
                    budgetAmount: '',
                  }));
                }
              }}
            />
            Budget
          </label>

          {budgetEnabled && (
            <div className="budget-input-group">
              <div className="budget-amount">
                <span aria-hidden="true">$</span>
                <input
                  id="budgetAmount"
                  type="text"
                  inputMode="decimal"
                  aria-label="Budget amount in USD"
                  aria-required="true"
                  aria-invalid={Boolean(errors.budgetAmount)}
                  aria-describedby={
                    errors.budgetAmount ? 'budgetAmount-error' : undefined
                  }
                  placeholder="00.00"
                  value={budgetAmount}
                  onChange={(event) => {
                    setBudgetAmount(event.target.value);
                    setErrors((currentErrors) => ({
                      ...currentErrors,
                      budgetAmount: '',
                    }));
                  }}
                  onBlur={(event) =>
                    setBudgetAmount(formatBudgetAmount(event.target.value))
                  }
                />
              </div>
              {errors.budgetAmount && (
                <p
                  id="budgetAmount-error"
                  className="field-error"
                  role="alert"
                >
                  {errors.budgetAmount}
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="form-actions">
        <button type="submit">{editingTask ? 'Update Task' : 'Add Task'}</button>
        <button type="button" onClick={handleCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

export default TaskForm;
