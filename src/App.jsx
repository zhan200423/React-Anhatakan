import React, { createContext, useContext, useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { BrowserRouter, Routes, Route, NavLink, useParams, useNavigate } from 'react-router-dom';
import './App.css';

// --- 1. Հաստատուններ (Constants) ---
const API_URL = 'http://localhost:3000/applications';
const APPLICATION_STATUSES = ['Ուղարկված', 'Հարցազրույց', 'Առաջարկ', 'Մերժում'];
const RESPONDED_STATUSES = ['Հարցազրույց', 'Առաջարկ', 'Մերժում'];

// --- 2. Ընդհանուր վիճակ (Context) API-ով ---
const ApplicationsContext = createContext();

function ApplicationsProvider({ children }) {
  const [applications, setApplications] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch(API_URL);
      if (!response.ok) {
        throw new Error('Չհաջողվեց ստանալ տվյալները սերվերից։');
      }
      const data = await response.json();
      setApplications(data);
    } catch (err) {
      setError(err.message || 'Սխալ՝ API-ին միանալիս։ Ստուգիր, որ json-server-ը միացված է։');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const addApplication = useCallback(async (newApp) => {
    try {
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newApp),
      });
      if (!response.ok) throw new Error('Չհաջողվեց ավելացնել դիմումը։');
      const createdItem = await response.json();
      setApplications((prev) => [createdItem, ...prev]);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  const updateApplication = useCallback(async (id, updatedFields) => {
    try {
      const response = await fetch(`${API_URL}/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedFields),
      });
      if (!response.ok) throw new Error('Չհաջողվեց թարմացնել տվյալները։');
      const updatedItem = await response.json();
      setApplications((prev) =>
        prev.map((app) => (app.id === id ? updatedItem : app))
      );
    } catch (err) {
      setError(err.message);
    }
  }, []);

  const deleteApplication = useCallback(async (id) => {
    try {
      const response = await fetch(`${API_URL}/${id}`, {
        method: 'DELETE',
      });
      if (!response.ok) throw new Error('Չհաջողվեց ջնջել դիմումը։');
      setApplications((prev) => prev.filter((app) => app.id !== id));
    } catch (err) {
      setError(err.message);
    }
  }, []);

  const stats = useMemo(() => {
    const total = applications.length;
    const respondedCount = applications.filter((a) =>
      RESPONDED_STATUSES.includes(a.status)
    ).length;
    const responseRate = total > 0 ? Math.round((respondedCount / total) * 100) : 0;

    const byStatus = APPLICATION_STATUSES.reduce((acc, status) => {
      acc[status] = applications.filter((a) => a.status === status).length;
      return acc;
    }, {});

    return { total, respondedCount, responseRate, byStatus };
  }, [applications]);

  return (
    <ApplicationsContext.Provider
      value={{
        applications,
        isLoading,
        error,
        stats,
        loadData,
        addApplication,
        updateApplication,
        deleteApplication,
      }}
    >
      {children}
    </ApplicationsContext.Provider>
  );
}

// --- 3. Սեփական հուկ՝ ձևի կառավարման համար (Custom Hook) ---
function useApplicationForm(initialValues) {
  const [values, setValues] = useState(
    initialValues || {
      company: '',
      position: '',
      appliedDate: new Date().toISOString().split('T')[0],
      status: 'Ուղարկված',
      salary: '',
      notes: '',
    }
  );
  const [errors, setErrors] = useState({});

  const handleChange = (e) => {
    const { name, value } = e.target;
    setValues((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const validate = () => {
    const newErrors = {};
    if (!values.company.trim()) newErrors.company = 'Ընկերության անվանումը պարտադիր է։';
    if (!values.position.trim()) newErrors.position = 'Հաստիքը պարտադիր է։';
    if (!values.appliedDate) newErrors.appliedDate = 'Դիմելու ամսաթիվը պարտադիր է։';
    if (values.salary !== '' && (isNaN(Number(values.salary)) || Number(values.salary) < 0)) {
      newErrors.salary = 'Աշխատավարձը պետք է լինի դրական թիվ։';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  return { values, errors, handleChange, validate, setValues };
}

// --- 4. Կոմպոնենտներ ---
const statusClassMap = {
  'Ուղարկված': 'status-sent',
  'Հարցազրույց': 'status-interview',
  'Առաջարկ': 'status-offer',
  'Մերժում': 'status-rejected',
};

function StatusBadge({ status }) {
  const statusClass = statusClassMap[status] || 'status-sent';
  return <span className={`status-badge ${statusClass}`}>{status}</span>;
}

function ApplicationForm({ initialValues, onSubmit, onCancel }) {
  const { values, errors, handleChange, validate } = useApplicationForm(initialValues);
  const companyRef = useRef(null);

  useEffect(() => {
    companyRef.current?.focus();
  }, []);

  const handleFormSubmit = (e) => {
    e.preventDefault();
    if (validate()) {
      onSubmit({
        ...values,
        salary: values.salary === '' ? 0 : Number(values.salary),
      });
    }
  };

  return (
    <form onSubmit={handleFormSubmit} className="form">
      <div className="field">
        <label htmlFor="company">Ընկերություն *</label>
        <input
          id="company"
          ref={companyRef}
          name="company"
          value={values.company}
          onChange={handleChange}
          className="input"
          placeholder="Օրինակ՝ Picsart"
        />
        {errors.company && <span className="error-text">{errors.company}</span>}
      </div>

      <div className="field">
        <label htmlFor="position">Հաստիք *</label>
        <input
          id="position"
          name="position"
          value={values.position}
          onChange={handleChange}
          className="input"
          placeholder="Օրինակ՝ Frontend Developer"
        />
        {errors.position && <span className="error-text">{errors.position}</span>}
      </div>

      <div className="field">
        <label htmlFor="appliedDate">Դիմելու ամսաթիվ *</label>
        <input
          id="appliedDate"
          type="date"
          name="appliedDate"
          value={values.appliedDate}
          onChange={handleChange}
          className="input"
        />
        {errors.appliedDate && <span className="error-text">{errors.appliedDate}</span>}
      </div>

      <div className="field">
        <label htmlFor="status">Փուլ</label>
        <select id="status" name="status" value={values.status} onChange={handleChange} className="input">
          {APPLICATION_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <label htmlFor="salary">Ակնկալվող աշխատավարձ (Դրամ)</label>
        <input
          id="salary"
          type="number"
          name="salary"
          value={values.salary}
          onChange={handleChange}
          className="input"
          placeholder="Օրինակ՝ 450000"
        />
        {errors.salary && <span className="error-text">{errors.salary}</span>}
      </div>

      <div className="field">
        <label htmlFor="notes">Նշումներ</label>
        <textarea
          id="notes"
          name="notes"
          value={values.notes}
          onChange={handleChange}
          className="input textarea"
          placeholder="Լրացուցիչ տեղեկություններ..."
        />
      </div>

      <div className="btn-group">
        <button type="submit" className="btn-primary">
          Պահպանել
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="btn-secondary">
            Չեղարկել
          </button>
        )}
      </div>
    </form>
  );
}

// --- 5. Էջեր (Pages) ---
function ListPage() {
  const { applications, isLoading, error, loadData, addApplication } = useContext(ApplicationsContext);
  const [filterStatus, setFilterStatus] = useState('Բոլորը');
  const [sortOrder, setSortOrder] = useState('desc');
  const [showForm, setShowForm] = useState(false);
  const navigate = useNavigate();

  const filteredAndSorted = useMemo(() => {
    return applications
      .filter((app) => (filterStatus === 'Բոլորը' ? true : app.status === filterStatus))
      .sort((a, b) => {
        const dateA = new Date(a.appliedDate);
        const dateB = new Date(b.appliedDate);
        return sortOrder === 'desc' ? dateB - dateA : dateA - dateB;
      });
  }, [applications, filterStatus, sortOrder]);

  if (isLoading) return <p className="loading-text">Բեռնվում է...</p>;
  if (error) {
    return (
      <div className="error-box">
        <p>{error}</p>
        <button onClick={loadData} className="btn-secondary">Կրկին փորձել</button>
      </div>
    );
  }

  return (
    <div>
      <div className="toolbar">
        <button onClick={() => setShowForm(!showForm)} className="btn-primary">
          {showForm ? 'Փակել ձևը' : '+ Նոր դիմում'}
        </button>

        <div className="toolbar-controls">
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="input"
          >
            <option value="Բոլորը">Բոլոր փուլերը</option>
            {APPLICATION_STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>

          <select
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
            className="input"
          >
            <option value="desc">Նորերը սկզբում</option>
            <option value="asc">Հները սկզբում</option>
          </select>
        </div>
      </div>

      {showForm && (
        <div className="card">
          <h3>Ավելացնել նոր դիմում</h3>
          <ApplicationForm
            onSubmit={async (data) => {
              await addApplication(data);
              setShowForm(false);
            }}
            onCancel={() => setShowForm(false)}
          />
        </div>
      )}

      {filteredAndSorted.length === 0 ? (
        <p className="empty-text">Դիմումներ չեն գտնվել։</p>
      ) : (
        <div className="grid">
          {filteredAndSorted.map((app) => (
            <div
              key={app.id}
              onClick={() => navigate(`/applications/${app.id}`)}
              className="card card-clickable"
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  navigate(`/applications/${app.id}`);
                }
              }}
            >
              <div className="card-header">
                <h3 className="card-title">{app.company}</h3>
                <StatusBadge status={app.status} />
              </div>
              <p className="card-position">{app.position}</p>
              <small className="card-date">Ամսաթիվ՝ {app.appliedDate}</small>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function DetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { applications, updateApplication, deleteApplication, isLoading } = useContext(ApplicationsContext);
  const [isEditing, setIsEditing] = useState(false);

  if (isLoading) return <p className="loading-text">Բեռնվում է...</p>;

  const app = applications.find((a) => String(a.id) === String(id));
  if (!app) {
    return (
      <div>
        <p>Դիմումը չի գտնվել։</p>
        <button onClick={() => navigate('/')} className="btn-secondary">Վերադառնալ ցանկին</button>
      </div>
    );
  }

  return (
    <div className="card">
      <button onClick={() => navigate('/')} className="btn-secondary btn-back">
        ← Վերադառնալ ցանկին
      </button>

      {isEditing ? (
        <ApplicationForm
          initialValues={app}
          onSubmit={async (updated) => {
            await updateApplication(app.id, updated);
            setIsEditing(false);
          }}
          onCancel={() => setIsEditing(false)}
        />
      ) : (
        <div>
          <div className="card-header">
            <h2 className="card-title">{app.company}</h2>
            <StatusBadge status={app.status} />
          </div>
          <p><strong>Հաստիք՝</strong> {app.position}</p>
          <p><strong>Դիմելու ամսաթիվ՝</strong> {app.appliedDate}</p>
          <p><strong>Աշխատավարձ՝</strong> {app.salary ? `${app.salary.toLocaleString()} դրամ` : 'Նշված չէ'}</p>
          <p><strong>Նշումներ՝</strong> {app.notes || 'Չկան նշումներ'}</p>

          <div className="status-changer">
            <label htmlFor="quick-status"><strong>Արագ փոխել փուլը. </strong></label>
            <select
              id="quick-status"
              value={app.status}
              onChange={(e) => updateApplication(app.id, { status: e.target.value })}
              className="input"
            >
              {APPLICATION_STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          <div className="btn-group-lg">
            <button onClick={() => setIsEditing(true)} className="btn-primary">
              Խմբագրել
            </button>
            <button
              onClick={async () => {
                await deleteApplication(app.id);
                navigate('/');
              }}
              className="btn-danger"
            >
              Ջնջել
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function SummaryPage() {
  const { stats } = useContext(ApplicationsContext);

  return (
    <div>
      <div className="grid">
        <div className="card">
          <h3>Ընդհանուր դիմումներ</h3>
          <p className="big-number">{stats.total}</p>
        </div>
        <div className="card">
          <h3>Պատասխան ստացած</h3>
          <p className="big-number">{stats.respondedCount}</p>
        </div>
        <div className="card">
          <h3>Պատասխանի տոկոս</h3>
          <p className="big-number">{stats.responseRate}%</p>
        </div>
      </div>

      <div className="card summary-card">
        <h3>Բաշխում ըստ փուլերի</h3>
        <ul className="summary-list">
          {APPLICATION_STATUSES.map((status) => (
            <li key={status} className="summary-item">
              <StatusBadge status={status} />
              <strong>{stats.byStatus[status] || 0} դիմում</strong>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

// --- 6. Հիմնական հավելված (App) ---
export default function App() {
  return (
    <ApplicationsProvider>
      <BrowserRouter>
        <div className="app-container">
          <header className="app-header">
            <h1 className="app-title">Աշխատանքի դիմումների հետևում</h1>
            <nav className="app-nav">
              <NavLink
                to="/"
                end
                className={({ isActive }) => (isActive ? 'btn-nav-active' : 'btn-nav')}
                style={{ textDecoration: 'none' }}
              >
                Դիմումներ
              </NavLink>
              <NavLink
                to="/summary"
                className={({ isActive }) => (isActive ? 'btn-nav-active' : 'btn-nav')}
                style={{ textDecoration: 'none' }}
              >
                Ամփոփում
              </NavLink>
            </nav>
          </header>

          <main className="app-main">
            <Routes>
              <Route path="/" element={<ListPage />} />
              <Route path="/applications/:id" element={<DetailPage />} />
              <Route path="/summary" element={<SummaryPage />} />
            </Routes>
          </main>
        </div>
      </BrowserRouter>
    </ApplicationsProvider>
  );
}