export const APP_STYLES = `
:root {
  color-scheme: light dark;
  --bg: #f4f6fa;
  --surface: #ffffff;
  --surface-muted: #f8fafc;
  --text: #0f172a;
  --text-muted: #475569;
  --text-subtle: #64748b;
  --border: #e2e8f0;
  --border-strong: #cbd5e1;
  --primary: #1d4ed8;
  --primary-hover: #1e40af;
  --primary-soft: #eff6ff;
  --primary-ring: rgba(29, 78, 216, 0.2);
  --danger-bg: #fef2f2;
  --danger-border: #fecaca;
  --danger-text: #991b1b;
  --danger-badge: #dc2626;
  --warn-bg: #fffbeb;
  --warn-border: #fde68a;
  --warn-text: #92400e;
  --warn-badge: #d97706;
  --info-bg: #f0f9ff;
  --info-border: #bae6fd;
  --info-text: #0c4a6e;
  --neutral-bg: #f8fafc;
  --neutral-border: #cbd5e1;
  --neutral-text: #334155;
  --low-bg: #f0fdfa;
  --low-border: #99f6e4;
  --low-text: #115e59;
  --radius-sm: 8px;
  --radius-md: 12px;
  --radius-lg: 16px;
  --shadow-sm: 0 1px 2px rgba(15, 23, 42, 0.05);
  --shadow-md: 0 8px 24px -8px rgba(15, 23, 42, 0.1), 0 2px 6px rgba(15, 23, 42, 0.04);
}

@media (prefers-color-scheme: dark) {
  :root {
    --bg: #0b1120;
    --surface: #111827;
    --surface-muted: #172033;
    --text: #f1f5f9;
    --text-muted: #cbd5e1;
    --text-subtle: #94a3b8;
    --border: #243044;
    --border-strong: #334155;
    --primary: #3b82f6;
    --primary-hover: #2563eb;
    --primary-soft: rgba(59, 130, 246, 0.14);
    --primary-ring: rgba(59, 130, 246, 0.35);
    --danger-bg: rgba(220, 38, 38, 0.12);
    --danger-border: rgba(248, 113, 113, 0.35);
    --danger-text: #fca5a5;
    --warn-bg: rgba(217, 119, 6, 0.12);
    --warn-border: rgba(251, 191, 36, 0.35);
    --warn-text: #fcd34d;
    --info-bg: rgba(14, 165, 233, 0.12);
    --info-border: rgba(56, 189, 248, 0.3);
    --info-text: #bae6fd;
    --neutral-bg: #172033;
    --neutral-border: #334155;
    --neutral-text: #e2e8f0;
    --low-bg: rgba(20, 184, 166, 0.12);
    --low-border: rgba(45, 212, 191, 0.32);
    --low-text: #99f6e4;
    --shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.3);
    --shadow-md: 0 12px 32px -12px rgba(0, 0, 0, 0.55);
  }
}

*,
*::before,
*::after {
  box-sizing: border-box;
}

html {
  font-family: system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  font-size: 16px;
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
}

body {
  margin: 0;
  min-height: 100vh;
  background: radial-gradient(circle at top center, var(--primary-soft) 0%, transparent 45%), var(--bg);
  color: var(--text);
}

.page {
  width: 100%;
  max-width: 740px;
  margin: 0 auto;
  padding: 24px 16px 56px;
}

.page-narrow {
  max-width: 440px;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 24px 16px;
}

.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 24px;
}

.brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-weight: 700;
  font-size: 0.95rem;
  letter-spacing: -0.01em;
  color: var(--text);
  text-decoration: none;
}

.brand-mark {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: var(--primary);
  color: #ffffff;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-shadow: var(--shadow-sm);
  flex-shrink: 0;
}

.pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: 600;
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text-muted);
  white-space: nowrap;
}

.pill-accent {
  background: var(--primary-soft);
  border-color: transparent;
  color: var(--primary);
}

.hero {
  margin-bottom: 20px;
}

.hero h1 {
  margin: 0 0 8px;
  font-size: clamp(1.6rem, 3.5vw, 2.05rem);
  font-weight: 750;
  line-height: 1.2;
  letter-spacing: -0.025em;
}

.hero p {
  margin: 0;
  color: var(--text-muted);
  font-size: 1rem;
  max-width: 60ch;
}

.card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  padding: 24px;
  box-shadow: var(--shadow-md);
  margin-bottom: 18px;
}

.card-subtle {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  padding: 20px 24px;
  box-shadow: var(--shadow-sm);
  margin-bottom: 18px;
}

.card-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
}

.card-title {
  margin: 0 0 4px;
  font-size: 1.05rem;
  font-weight: 650;
  letter-spacing: -0.01em;
}

.card-subtitle {
  margin: 0;
  color: var(--text-subtle);
  font-size: 0.875rem;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 16px;
}

label {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--text);
}

.optional-tag {
  font-weight: 400;
  color: var(--text-subtle);
  font-size: 0.8rem;
  margin-left: 4px;
}

input[type="url"],
input[type="password"],
textarea {
  width: 100%;
  padding: 12px 14px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-strong);
  background: var(--surface);
  color: var(--text);
  font-family: inherit;
  font-size: 0.975rem;
  transition: border-color 140ms ease, box-shadow 140ms ease;
}

input[type="url"]::placeholder,
input[type="password"]::placeholder,
textarea::placeholder {
  color: var(--text-subtle);
}

input[type="url"]:focus-visible,
input[type="password"]:focus-visible,
textarea:focus-visible,
button:focus-visible,
.file-drop:focus-within {
  outline: none;
  border-color: var(--primary);
  box-shadow: 0 0 0 4px var(--primary-ring);
}

textarea {
  min-height: 92px;
  resize: vertical;
}

.file-drop {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  padding: 12px 14px;
  border: 1.5px dashed var(--border-strong);
  border-radius: var(--radius-sm);
  background: var(--surface-muted);
  transition: border-color 140ms ease, background-color 140ms ease;
}

.file-drop:hover {
  border-color: var(--primary);
  background: var(--primary-soft);
}

.file-drop input[type="file"] {
  width: 100%;
  font-family: inherit;
  font-size: 0.875rem;
  color: var(--text-muted);
  cursor: pointer;
}

.file-drop input[type="file"]::file-selector-button {
  margin-right: 12px;
  padding: 7px 12px;
  border-radius: 6px;
  border: 1px solid var(--border-strong);
  background: var(--surface);
  color: var(--text);
  font-family: inherit;
  font-size: 0.825rem;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 140ms ease, border-color 140ms ease;
}

.file-drop input[type="file"]::file-selector-button:hover {
  border-color: var(--primary);
  color: var(--primary);
}

.file-hint {
  font-size: 0.78rem;
  color: var(--text-subtle);
}

.notice {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 12px 14px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--info-border);
  background: var(--info-bg);
  color: var(--info-text);
  font-size: 0.85rem;
  line-height: 1.45;
  margin: 0 0 18px;
}

.notice svg {
  flex-shrink: 0;
  margin-top: 2px;
}

.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  padding: 12px 18px;
  border-radius: var(--radius-sm);
  border: 1px solid transparent;
  font-family: inherit;
  font-size: 0.95rem;
  font-weight: 650;
  cursor: pointer;
  transition: background-color 140ms ease, border-color 140ms ease, transform 80ms ease;
}

.btn-primary {
  background: var(--primary);
  color: #ffffff;
}

.btn-primary:hover:not(:disabled) {
  background: var(--primary-hover);
}

.btn-primary:active:not(:disabled) {
  transform: translateY(1px);
}

.btn-primary:disabled {
  opacity: 0.65;
  cursor: wait;
}

.btn-secondary {
  width: auto;
  background: var(--surface-muted);
  border-color: var(--border-strong);
  color: var(--text);
  padding: 9px 16px;
  font-size: 0.875rem;
}

.btn-secondary:hover {
  border-color: var(--primary);
  color: var(--primary);
}

.status-msg:empty,
.error-msg:empty {
  display: none;
}

.status-msg {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 12px 0 0;
  padding: 10px 12px;
  border-radius: var(--radius-sm);
  background: var(--primary-soft);
  color: var(--primary);
  font-size: 0.875rem;
  font-weight: 500;
}

.status-msg::before {
  content: "";
  width: 14px;
  height: 14px;
  border-radius: 999px;
  border: 2px solid currentColor;
  border-top-color: transparent;
  animation: spin 0.75s linear infinite;
  flex-shrink: 0;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .status-msg::before {
    animation: none;
  }
  .btn,
  input,
  textarea,
  .file-drop {
    transition: none;
  }
}

.error-msg {
  margin: 12px 0 0;
  padding: 10px 12px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--danger-border);
  background: var(--danger-bg);
  color: var(--danger-text);
  font-size: 0.875rem;
  font-weight: 500;
}

.result-card {
  border-radius: var(--radius-lg);
  padding: 24px;
  border: 1px solid var(--neutral-border);
  background: var(--neutral-bg);
  color: var(--text);
  box-shadow: var(--shadow-md);
  margin-bottom: 18px;
}

.result-card h1 {
  margin: 6px 0 8px;
  font-size: 1.45rem;
  font-weight: 750;
  letter-spacing: -0.02em;
}

.result-card h2 {
  margin: 18px 0 8px;
  font-size: 0.9rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--text-subtle);
}

.result-card p {
  margin: 0 0 10px;
  color: var(--text-muted);
}

.result-card ul {
  margin: 0;
  padding-left: 20px;
  color: var(--text);
}

.result-card li {
  margin-bottom: 6px;
}

.result-badge {
  display: inline-flex;
  align-items: center;
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  background: var(--surface);
  border: 1px solid currentColor;
}

.result-disclaimer {
  margin: 18px 0 0 !important;
  padding-top: 12px;
  border-top: 1px solid var(--border);
  font-size: 0.83rem;
  color: var(--text-subtle) !important;
}

.result-high-risk {
  background: var(--danger-bg);
  border-color: var(--danger-border);
}

.result-high-risk h1,
.result-high-risk .result-badge {
  color: var(--danger-text);
}

.result-suspicious {
  background: var(--warn-bg);
  border-color: var(--warn-border);
}

.result-suspicious h1,
.result-suspicious .result-badge {
  color: var(--warn-text);
}

.result-no-strong-indicators {
  background: var(--low-bg);
  border-color: var(--low-border);
}

.result-no-strong-indicators h1,
.result-no-strong-indicators .result-badge {
  color: var(--low-text);
}

.result-unknown {
  background: var(--neutral-bg);
  border-color: var(--neutral-border);
}

.result-unknown h1,
.result-unknown .result-badge {
  color: var(--neutral-text);
}

.meta-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 14px;
  margin-top: 4px;
}

.meta-item {
  padding: 12px 14px;
  border-radius: var(--radius-sm);
  background: var(--surface-muted);
  border: 1px solid var(--border);
}

.meta-item h3 {
  margin: 0 0 6px;
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--text);
}

.meta-item p {
  margin: 0;
  font-size: 0.82rem;
  color: var(--text-muted);
  line-height: 1.45;
}

.brand-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 6px;
}

.footer-note {
  text-align: center;
  color: var(--text-subtle);
  font-size: 0.8rem;
  margin: 8px 0 0;
}

.invite-footer {
  margin-top: 14px;
  font-size: 0.8rem;
  color: var(--text-subtle);
  text-align: center;
}

.invite-error {
  margin: 0 0 16px;
}
`;
