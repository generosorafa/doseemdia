"use client";

import {
  Bell,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronRight,
  CircleHelp,
  Cloud,
  Clock3,
  Download,
  History,
  Home,
  Info,
  LayoutList,
  LockKeyhole,
  LogOut,
  Menu,
  Moon,
  MoreHorizontal,
  Pill,
  Plus,
  RefreshCw,
  RotateCcw,
  Settings,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
  Trash2,
  X,
} from "lucide-react";
import {
  createCalendarFile,
  formatDate,
  formatDateLong,
  formatTime,
  generateDoses,
  includesNightDose,
  isSameLocalDay,
  makeId,
  type Dose,
  type Medication,
  type ScheduleMode,
} from "./schedule";
import {
  nextThemeTransition,
  resolveTheme,
  THEME_STORAGE_KEY,
  type Theme,
} from "./theme";
import {
  firebaseAppCheckConfigured,
  firebaseConfigured,
} from "./firebase-config";
import type { FirebaseAccount } from "./firebase-client";
import { useEffect, useMemo, useState } from "react";

const STORAGE_KEY = "dose-em-dia:v1";
const UNITS = ["comprimido", "cápsula", "mL", "gota", "aplicação", "dose"];
type View = "today" | "routine" | "history" | "settings";

function applyDocumentTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", theme === "dark" ? "#0e1715" : "#173e38");
}

type MedicationForm = {
  name: string;
  amount: string;
  unit: string;
  mode: ScheduleMode;
  intervalHours: string;
  times: string;
  startDate: string;
  startTime: string;
  durationDays: string;
  notes: string;
  privateNotifications: boolean;
};

function localDateInput(date = new Date()) {
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}

function localTimeInput(date = new Date()) {
  const rounded = new Date(date);
  rounded.setMinutes(Math.ceil(rounded.getMinutes() / 5) * 5, 0, 0);
  return `${String(rounded.getHours()).padStart(2, "0")}:${String(
    rounded.getMinutes(),
  ).padStart(2, "0")}`;
}

function initialForm(): MedicationForm {
  const now = new Date();
  return {
    name: "",
    amount: "1",
    unit: "comprimido",
    mode: "interval",
    intervalHours: "8",
    times: "08:00, 20:00",
    startDate: localDateInput(now),
    startTime: localTimeInput(now),
    durationDays: "5",
    notes: "",
    privateNotifications: true,
  };
}

function parseTimes(value: string) {
  return value
    .split(",")
    .map((time) => time.trim())
    .filter(Boolean);
}

function buildPreview(form: MedicationForm) {
  const startsAt = new Date(`${form.startDate}T${form.startTime}`).toISOString();
  return generateDoses({
    name: form.name,
    amount: Number(form.amount),
    unit: form.unit,
    mode: form.mode,
    intervalHours:
      form.mode === "interval" ? Number(form.intervalHours) : undefined,
    times: form.mode === "times" ? parseTimes(form.times) : undefined,
    startsAt,
    durationDays: Number(form.durationDays),
  });
}

function Logo() {
  return (
    <div className="brand" aria-label="Dose em Dia">
      <span className="brand-mark" aria-hidden="true">
        <Pill size={22} strokeWidth={2.2} />
      </span>
      <span className="brand-name">
        dose<span>emdia</span>
      </span>
    </div>
  );
}

function LoginScreen({
  busy,
  error,
  theme,
  onSignIn,
  onToggleTheme,
}: {
  busy: boolean;
  error: string;
  theme: Theme;
  onSignIn: () => void;
  onToggleTheme: () => void;
}) {
  return (
    <div className="login-shell">
      <header className="login-topbar">
        <Logo />
        <button
          className="theme-button"
          onClick={onToggleTheme}
          aria-label={
            theme === "dark" ? "Ativar tema claro" : "Ativar tema escuro"
          }
        >
          {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
          <span>{theme === "dark" ? "Claro" : "Escuro"}</span>
        </button>
      </header>

      <main className="login-content">
        <section className="login-card" aria-labelledby="login-title">
          <span className="login-cloud-icon" aria-hidden="true">
            <Cloud size={27} />
          </span>
          <p className="eyebrow">CONTA INDIVIDUAL E PROTEGIDA</p>
          <h1 id="login-title">Sua rotina disponível em seus aparelhos.</h1>
          <p className="login-copy">
            Entre com sua conta Google para manter medicamentos, horários e
            registros sincronizados com segurança.
          </p>

          <button
            type="button"
            className="google-login-button"
            onClick={onSignIn}
            disabled={busy}
          >
            <span className="google-g" aria-hidden="true">
              G
            </span>
            <span>{busy ? "Conectando com segurança…" : "Continuar com Google"}</span>
            {busy ? (
              <RefreshCw className="spin" size={18} />
            ) : (
              <ChevronRight size={18} />
            )}
          </button>

          {error && (
            <p className="form-error login-error" role="alert">
              {error}
            </p>
          )}

          <div className="login-assurances">
            <article>
              <ShieldCheck size={18} />
              <span>
                <strong>Acesso individual</strong>
                Uma conta nunca pode acessar os dados de outra.
              </span>
            </article>
            <article>
              <Smartphone size={18} />
              <span>
                <strong>Sincronização privada</strong>
                Seus registros acompanham sua própria conta Google.
              </span>
            </article>
          </div>

          <p className="login-footnote">
            O login não concede acesso ao Google Agenda, contatos ou arquivos.
            Essas integrações exigirão uma autorização separada.
          </p>
        </section>
      </main>
    </div>
  );
}

function CloudLoadingScreen({
  message,
  theme,
  onToggleTheme,
}: {
  message: string;
  theme: Theme;
  onToggleTheme: () => void;
}) {
  return (
    <div className="login-shell">
      <header className="login-topbar">
        <Logo />
        <button
          className="theme-button"
          onClick={onToggleTheme}
          aria-label={
            theme === "dark" ? "Ativar tema claro" : "Ativar tema escuro"
          }
        >
          {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
        </button>
      </header>
      <main className="login-content">
        <section className="cloud-loading-card" aria-live="polite">
          <span>
            <RefreshCw className="spin" size={24} />
          </span>
          <h1>Protegendo sua rotina</h1>
          <p>{message}</p>
        </section>
      </main>
    </div>
  );
}

function CloudErrorScreen({
  message,
  theme,
  busy,
  onRetry,
  onSignOut,
  onToggleTheme,
}: {
  message: string;
  theme: Theme;
  busy: boolean;
  onRetry: () => void;
  onSignOut: () => void;
  onToggleTheme: () => void;
}) {
  return (
    <div className="login-shell">
      <header className="login-topbar">
        <Logo />
        <button
          className="theme-button"
          onClick={onToggleTheme}
          aria-label={
            theme === "dark" ? "Ativar tema claro" : "Ativar tema escuro"
          }
        >
          {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
        </button>
      </header>
      <main className="login-content">
        <section className="cloud-loading-card cloud-error-card" role="alert">
          <span>
            <ShieldCheck size={24} />
          </span>
          <h1>Não exibimos dados incompletos</h1>
          <p>{message}</p>
          <div className="cloud-error-actions">
            <button className="primary-button" onClick={onRetry}>
              <RefreshCw size={17} />
              Tentar novamente
            </button>
            <button className="text-button" onClick={onSignOut} disabled={busy}>
              <LogOut size={17} />
              Sair desta conta
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}

function MigrationDialog({
  count,
  busy,
  error,
  onImport,
  onLater,
}: {
  count: number;
  busy: boolean;
  error: string;
  onImport: () => void;
  onLater: () => void;
}) {
  return (
    <div className="modal-backdrop migration-backdrop" role="presentation">
      <section
        className="modal migration-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="migration-title"
      >
        <span className="migration-icon" aria-hidden="true">
          <Cloud size={24} />
        </span>
        <p className="modal-step">MIGRAÇÃO CONFIRMADA PELO USUÁRIO</p>
        <h2 id="migration-title">Encontramos dados neste aparelho.</h2>
        <p>
          {count === 1
            ? "Existe 1 tratamento salvo somente neste navegador."
            : `Existem ${count} tratamentos salvos somente neste navegador.`}{" "}
          Podemos copiá-los para sua conta sem sobrescrever tratamentos que já
          estejam na nuvem.
        </p>

        <div className="migration-safety">
          <ShieldCheck size={18} />
          <span>
            Só continue se estes tratamentos pertencerem à pessoa conectada.
            A versão local só será removida depois que o envio terminar com
            sucesso.
          </span>
        </div>

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        <div className="modal-actions">
          <button
            type="button"
            className="text-button"
            onClick={onLater}
            disabled={busy}
          >
            Agora não
          </button>
          <button
            type="button"
            className="primary-button"
            onClick={onImport}
            disabled={busy}
          >
            {busy ? <RefreshCw className="spin" size={18} /> : <Cloud size={18} />}
            {busy ? "Transferindo…" : "Transferir para minha conta"}
          </button>
        </div>
      </section>
    </div>
  );
}

function NavButton({
  active,
  icon,
  label,
  onClick,
}: {
  active: boolean;
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      className={`nav-button${active ? " active" : ""}`}
      onClick={onClick}
      aria-current={active ? "page" : undefined}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

function EmptyToday({
  onAdd,
  cloud,
}: {
  onAdd: () => void;
  cloud?: boolean;
}) {
  return (
    <section className="empty-state">
      <div className="empty-visual" aria-hidden="true">
        <span className="orbit orbit-one" />
        <span className="orbit orbit-two" />
        <span className="empty-pill">
          <Pill size={35} />
        </span>
        <span className="floating-check">
          <Check size={17} />
        </span>
      </div>
      <p className="eyebrow">Sua rotina começa aqui</p>
      <h2>Nenhum horário para hoje</h2>
      <p className="empty-copy">
        Adicione as informações exatamente como aparecem na sua prescrição.
        Antes de salvar, você poderá revisar todos os horários.
      </p>
      <button className="primary-button" onClick={onAdd}>
        <Plus size={18} />
        Adicionar medicamento
      </button>
      <p className="safety-caption">
        <ShieldCheck size={15} />
        {cloud
          ? "Seus dados ficam vinculados somente à sua conta."
          : "Nesta versão, seus dados ficam somente neste dispositivo."}
      </p>
    </section>
  );
}

function DoseCard({
  medication,
  dose,
  onStatus,
}: {
  medication: Medication;
  dose: Dose;
  onStatus: (status: Dose["status"]) => void;
}) {
  const stateLabel =
    dose.status === "taken"
      ? "Registrado como tomado"
      : dose.status === "skipped"
        ? "Registrado como pulado"
        : "Aguardando registro";

  return (
    <article className={`dose-card ${dose.status}`}>
      <div className="dose-time">
        <span>{formatTime(dose.scheduledAt)}</span>
        <small>{stateLabel}</small>
      </div>
      <div className="dose-icon" aria-hidden="true">
        <Pill size={21} />
      </div>
      <div className="dose-copy">
        <h3>{medication.name}</h3>
        <p>
          {medication.amount} {medication.unit}
        </p>
      </div>
      <div className="dose-actions">
        {dose.status === "pending" ? (
          <>
            <button
              className="taken-button"
              onClick={() => onStatus("taken")}
              aria-label={`Registrar ${medication.name} como tomado`}
            >
              <Check size={18} />
              Tomei
            </button>
            <button
              className="skip-button"
              onClick={() => onStatus("skipped")}
              aria-label={`Registrar ${medication.name} como pulado`}
            >
              Pular
            </button>
          </>
        ) : (
          <button
            className="undo-button"
            onClick={() => onStatus("pending")}
            aria-label={`Desfazer registro de ${medication.name}`}
          >
            <RotateCcw size={16} />
            Desfazer
          </button>
        )}
      </div>
    </article>
  );
}

function AddMedicationModal({
  onClose,
  onSave,
}: {
  onClose: () => void;
  onSave: (medication: Medication) => void | Promise<void>;
}) {
  const [form, setForm] = useState<MedicationForm>(() => initialForm());
  const [step, setStep] = useState<"form" | "preview">("form");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const preview = useMemo(() => {
    try {
      return buildPreview(form);
    } catch {
      return [];
    }
  }, [form]);

  const nightWarning = includesNightDose(preview);

  function update<K extends keyof MedicationForm>(
    key: K,
    value: MedicationForm[K],
  ) {
    setForm((current) => ({ ...current, [key]: value }));
    setError("");
  }

  function goToPreview(event: React.FormEvent) {
    event.preventDefault();
    if (!form.name.trim()) {
      setError("Informe o nome que aparece na prescrição.");
      return;
    }
    if (!Number.isFinite(Number(form.amount)) || Number(form.amount) <= 0) {
      setError("Informe uma quantidade válida por dose.");
      return;
    }
    if (form.mode === "interval" && Number(form.intervalHours) <= 0) {
      setError("Informe um intervalo válido em horas.");
      return;
    }
    if (form.mode === "times" && preview.length === 0) {
      setError("Informe os horários no formato 08:00, 20:00.");
      return;
    }
    if (preview.length === 0) {
      setError("Não foi possível gerar os horários. Revise os campos.");
      return;
    }
    setStep("preview");
  }

  async function save() {
    const startsAt = new Date(
      `${form.startDate}T${form.startTime}`,
    ).toISOString();
    setSaving(true);
    setError("");
    try {
      await onSave({
        id: makeId("med"),
        name: form.name.trim(),
        amount: Number(form.amount),
        unit: form.unit,
        mode: form.mode,
        intervalHours:
          form.mode === "interval" ? Number(form.intervalHours) : undefined,
        times: form.mode === "times" ? parseTimes(form.times) : undefined,
        startsAt,
        durationDays: Number(form.durationDays),
        notes: form.notes.trim() || undefined,
        privateNotifications: form.privateNotifications,
        createdAt: new Date().toISOString(),
        doses: preview,
      });
    } catch {
      setError(
        "Não foi possível salvar com segurança. Confira sua conexão e tente novamente.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" role="presentation">
      <section
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
      >
        <header className="modal-header">
          <div>
            <span className="modal-step">
              {step === "form" ? "Etapa 1 de 2" : "Etapa 2 de 2"}
            </span>
            <h2 id="modal-title">
              {step === "form"
                ? "Adicionar medicamento"
                : "Confira antes de salvar"}
            </h2>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Fechar">
            <X size={20} />
          </button>
        </header>

        {step === "form" ? (
          <form onSubmit={goToPreview}>
            <div className="form-grid">
              <label className="field field-wide">
                <span>Nome na prescrição</span>
                <input
                  value={form.name}
                  onChange={(event) => update("name", event.target.value)}
                  placeholder="Ex.: nome do medicamento"
                  autoFocus
                />
              </label>

              <label className="field">
                <span>Quantidade por dose</span>
                <input
                  type="number"
                  min="0.1"
                  step="0.1"
                  value={form.amount}
                  onChange={(event) => update("amount", event.target.value)}
                />
              </label>

              <label className="field">
                <span>Unidade</span>
                <select
                  value={form.unit}
                  onChange={(event) => update("unit", event.target.value)}
                >
                  {UNITS.map((unit) => (
                    <option key={unit} value={unit}>
                      {unit}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <fieldset className="schedule-choice">
              <legend>Como está escrito na prescrição?</legend>
              <label className={form.mode === "interval" ? "selected" : ""}>
                <input
                  type="radio"
                  name="mode"
                  value="interval"
                  checked={form.mode === "interval"}
                  onChange={() => update("mode", "interval")}
                />
                <Clock3 size={19} />
                <span>
                  <strong>A cada X horas</strong>
                  <small>Ex.: a cada 8 horas</small>
                </span>
              </label>
              <label className={form.mode === "times" ? "selected" : ""}>
                <input
                  type="radio"
                  name="mode"
                  value="times"
                  checked={form.mode === "times"}
                  onChange={() => update("mode", "times")}
                />
                <CalendarDays size={19} />
                <span>
                  <strong>Horários determinados</strong>
                  <small>Ex.: às 08:00 e às 20:00</small>
                </span>
              </label>
            </fieldset>

            <div className="form-grid">
              {form.mode === "interval" ? (
                <label className="field field-wide">
                  <span>Intervalo informado</span>
                  <div className="input-suffix">
                    <input
                      type="number"
                      min="1"
                      max="168"
                      value={form.intervalHours}
                      onChange={(event) =>
                        update("intervalHours", event.target.value)
                      }
                    />
                    <span>horas</span>
                  </div>
                </label>
              ) : (
                <label className="field field-wide">
                  <span>Horários informados</span>
                  <input
                    value={form.times}
                    onChange={(event) => update("times", event.target.value)}
                    placeholder="08:00, 14:00, 20:00"
                  />
                  <small>Separe os horários por vírgula.</small>
                </label>
              )}

              <label className="field">
                <span>Data de início</span>
                <input
                  type="date"
                  value={form.startDate}
                  onChange={(event) => update("startDate", event.target.value)}
                />
              </label>

              <label className="field">
                <span>Primeiro horário</span>
                <input
                  type="time"
                  value={form.startTime}
                  onChange={(event) => update("startTime", event.target.value)}
                />
              </label>

              <label className="field">
                <span>Duração informada</span>
                <div className="input-suffix">
                  <input
                    type="number"
                    min="1"
                    max="365"
                    value={form.durationDays}
                    onChange={(event) =>
                      update("durationDays", event.target.value)
                    }
                  />
                  <span>dias</span>
                </div>
              </label>

              <label className="field">
                <span>Observação opcional</span>
                <input
                  value={form.notes}
                  onChange={(event) => update("notes", event.target.value)}
                  placeholder="Copie apenas o que foi orientado"
                />
              </label>
            </div>

            <label className="privacy-toggle">
              <input
                type="checkbox"
                checked={form.privateNotifications}
                onChange={(event) =>
                  update("privateNotifications", event.target.checked)
                }
              />
              <span className="toggle-track" aria-hidden="true">
                <span />
              </span>
              <LockKeyhole size={18} />
              <span>
                <strong>Notificação privada</strong>
                <small>Oculta o nome do medicamento na tela bloqueada.</small>
              </span>
            </label>

            {error && <p className="form-error">{error}</p>}

            <div className="modal-actions">
              <button type="button" className="text-button" onClick={onClose}>
                Cancelar
              </button>
              <button type="submit" className="primary-button">
                Revisar horários
                <ChevronRight size={18} />
              </button>
            </div>
          </form>
        ) : (
          <div className="preview-step">
            <div className="review-summary">
              <span className="review-icon">
                <Pill size={24} />
              </span>
              <div>
                <h3>{form.name}</h3>
                <p>
                  {form.amount} {form.unit} · {preview.length} ocorrências
                </p>
              </div>
              <span className="review-period">
                {formatDate(preview[0].scheduledAt)}
                <small>até {formatDate(preview.at(-1)!.scheduledAt)}</small>
              </span>
            </div>

            {nightWarning && (
              <div className="warning-box" role="status">
                <Moon size={20} />
                <div>
                  <strong>Este plano contém horários de madrugada</strong>
                  <p>
                    O Dose em Dia não altera o tratamento. Se o resultado não
                    corresponde à orientação recebida, confirme com o médico ou
                    farmacêutico antes de mudar o primeiro horário.
                  </p>
                </div>
              </div>
            )}

            <div className="preview-list" aria-label="Horários gerados">
              {preview.slice(0, 12).map((dose, index) => (
                <div key={dose.id} className="preview-row">
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  <strong>{formatTime(dose.scheduledAt)}</strong>
                  <p>{formatDate(dose.scheduledAt)}</p>
                  {new Date(dose.scheduledAt).getHours() < 6 && (
                    <Moon size={15} aria-label="Horário de madrugada" />
                  )}
                </div>
              ))}
              {preview.length > 12 && (
                <p className="preview-more">
                  + {preview.length - 12} horários na programação completa
                </p>
              )}
            </div>

            <div className="confirmation-note">
              <Info size={18} />
              <p>
                Confirme se nome, quantidade, intervalo e duração reproduzem a
                prescrição. Este aplicativo organiza os dados fornecidos, mas
                não verifica se o tratamento é adequado.
              </p>
            </div>

            {error && <p className="form-error">{error}</p>}

            <div className="modal-actions">
              <button
                type="button"
                className="text-button"
                onClick={() => setStep("form")}
                disabled={saving}
              >
                Voltar e editar
              </button>
              <button
                type="button"
                className="primary-button"
                onClick={save}
                disabled={saving}
              >
                {saving ? <RefreshCw size={18} /> : <Check size={18} />}
                {saving ? "Salvando com segurança…" : "Confirmar e salvar"}
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

export default function DoseApp() {
  const [view, setView] = useState<View>("today");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [medications, setMedications] = useState<Medication[]>([]);
  const [theme, setTheme] = useState<Theme>("light");
  const [account, setAccount] = useState<FirebaseAccount | null>(null);
  const [authReady, setAuthReady] = useState(!firebaseConfigured);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState("");
  const [cloudReady, setCloudReady] = useState(!firebaseConfigured);
  const [cloudError, setCloudError] = useState("");
  const [operationError, setOperationError] = useState("");
  const [syncNotice, setSyncNotice] = useState("");
  const [pendingLocalMedications, setPendingLocalMedications] = useState<
    Medication[]
  >([]);
  const [migrationDismissed, setMigrationDismissed] = useState(false);
  const [migrationBusy, setMigrationBusy] = useState(false);
  const [migrationError, setMigrationError] = useState("");

  useEffect(() => {
    let themeTimer: ReturnType<typeof setTimeout>;

    const syncTheme = () => {
      const now = new Date();
      let storedOverride: string | null = null;
      try {
        storedOverride = localStorage.getItem(THEME_STORAGE_KEY);
      } catch {
        // O tema automático continua disponível se o armazenamento for bloqueado.
      }
      const nextTheme = resolveTheme(now, storedOverride);

      if (storedOverride) {
        try {
          const parsed = JSON.parse(storedOverride) as { expiresAt?: number };
          if (
            !Number.isFinite(parsed.expiresAt) ||
            Number(parsed.expiresAt) <= now.getTime()
          ) {
            localStorage.removeItem(THEME_STORAGE_KEY);
          }
        } catch {
          // O navegador pode bloquear o armazenamento em modo privado.
        }
      }

      applyDocumentTheme(nextTheme);
      setTheme(nextTheme);

      clearTimeout(themeTimer);
      const delay = Math.max(
        1000,
        nextThemeTransition(now).getTime() - now.getTime() + 1000,
      );
      themeTimer = setTimeout(syncTheme, delay);
    };

    const syncWhenVisible = () => {
      if (document.visibilityState === "visible") syncTheme();
    };

    syncTheme();
    document.addEventListener("visibilitychange", syncWhenVisible);

    return () => {
      clearTimeout(themeTimer);
      document.removeEventListener("visibilitychange", syncWhenVisible);
    };
  }, []);

  useEffect(() => {
    let savedMedications: Medication[] = [];
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) savedMedications = JSON.parse(saved);
    } catch {
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {
        // O navegador pode bloquear o armazenamento local.
      }
    }

    const frame = requestAnimationFrame(() => {
      setPendingLocalMedications(savedMedications);
      if (!firebaseConfigured) setMedications(savedMedications);
      setHydrated(true);
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!firebaseConfigured) return;

    let active = true;
    let unsubscribe = () => undefined;

    void import("./firebase-client")
      .then(({ observeFirebaseAccount }) => {
        if (!active) return;
        unsubscribe = observeFirebaseAccount(
          (currentAccount) => {
            setAccount(currentAccount);
            setAuthReady(true);
            setAuthError("");
            setCloudReady(!currentAccount);
            setCloudError("");
            setMedications([]);
            if (!currentAccount) setSyncNotice("");
          },
          (error) => {
            setAuthReady(true);
            setAuthError(
              error.message.includes("popup-closed-by-user")
                ? "A entrada foi cancelada antes da conclusão."
                : "Não foi possível confirmar sua conta Google. Tente novamente.",
            );
          },
        );
      })
      .catch(() => {
        if (!active) return;
        setAuthReady(true);
        setAuthError(
          "Não foi possível carregar a conexão segura. Atualize a página e tente novamente.",
        );
      });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!firebaseConfigured || !account) return;

    let active = true;
    let unsubscribe = () => undefined;

    void import("./firebase-client")
      .then(({ observeUserMedications }) => {
        if (!active) return;
        unsubscribe = observeUserMedications(
          account.uid,
          (cloudMedications) => {
            setMedications(cloudMedications);
            setCloudReady(true);
            setCloudError("");
          },
          () => {
            setCloudReady(true);
            setCloudError(
              "Não foi possível sincronizar sua rotina. Nenhuma alteração local foi enviada.",
            );
          },
        );
      })
      .catch(() => {
        if (!active) return;
        setCloudReady(true);
        setCloudError(
          "A conexão segura não carregou. Nenhum dado foi exibido ou alterado.",
        );
      });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [account]);

  function toggleTheme() {
    const nextTheme: Theme = theme === "dark" ? "light" : "dark";
    const now = new Date();

    try {
      localStorage.setItem(
        THEME_STORAGE_KEY,
        JSON.stringify({
          theme: nextTheme,
          expiresAt: nextThemeTransition(now).getTime(),
        }),
      );
    } catch {
      // Ainda permite alternar o tema durante a sessão atual.
    }
    applyDocumentTheme(nextTheme);
    setTheme(nextTheme);
  }

  async function connectGoogleAccount() {
    setAuthBusy(true);
    setAuthError("");
    try {
      const { signInWithGoogle } = await import("./firebase-client");
      await signInWithGoogle();
    } catch (error) {
      const code =
        typeof error === "object" && error !== null && "code" in error
          ? String(error.code)
          : "";
      setAuthError(
        code.includes("popup-closed-by-user")
          ? "A entrada foi cancelada antes da conclusão."
          : code.includes("popup-blocked")
            ? "O navegador bloqueou a janela do Google. Libere pop-ups e tente novamente."
            : "Não foi possível conectar sua conta Google. Tente novamente.",
      );
    } finally {
      setAuthBusy(false);
    }
  }

  async function disconnectGoogleAccount() {
    setAuthBusy(true);
    setOperationError("");
    try {
      const { signOutFirebase } = await import("./firebase-client");
      await signOutFirebase();
    } catch {
      setOperationError("Não foi possível sair da conta. Tente novamente.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function migrateLocalData() {
    if (!account || pendingLocalMedications.length === 0) return;

    setMigrationBusy(true);
    setMigrationError("");
    try {
      const { importLocalMedications } = await import("./firebase-client");
      const result = await importLocalMedications(
        account.uid,
        pendingLocalMedications,
      );
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {
        // A cópia na nuvem já foi confirmada; seguimos mesmo se o navegador
        // bloquear a limpeza do armazenamento local.
      }
      setPendingLocalMedications([]);
      setMigrationDismissed(false);
      setSyncNotice(
        result.renamed > 0
          ? `${result.imported} tratamentos transferidos. ${result.renamed} receberam um novo identificador para não sobrescrever dados da nuvem.`
          : `${result.imported} tratamentos transferidos com segurança para sua conta.`,
      );
    } catch {
      setMigrationError(
        "A transferência não terminou. Os dados originais continuam neste aparelho; confira a conexão e tente novamente.",
      );
    } finally {
      setMigrationBusy(false);
    }
  }

  useEffect(() => {
    if (
      "serviceWorker" in navigator &&
      (window.location.protocol === "https:" ||
        window.location.hostname === "localhost")
    ) {
      const workerPath = new URL("sw.js", document.baseURI).pathname;
      navigator.serviceWorker.register(workerPath).catch(() => {
        // O modo online continua funcionando se o navegador bloquear o registro.
      });
    }
  }, []);

  useEffect(() => {
    if (!hydrated || firebaseConfigured) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(medications));
    } catch {
      queueMicrotask(() =>
        setOperationError(
          "O navegador bloqueou o salvamento local. Exporte um backup antes de fechar.",
        ),
      );
    }
  }, [hydrated, medications]);

  const todayDoses = useMemo(() => {
    const today = new Date();
    return medications
      .flatMap((medication) =>
        medication.doses
          .filter((dose) => isSameLocalDay(dose.scheduledAt, today))
          .map((dose) => ({ medication, dose })),
      )
      .sort(
        (a, b) =>
          new Date(a.dose.scheduledAt).getTime() -
          new Date(b.dose.scheduledAt).getTime(),
      );
  }, [medications]);

  const historyItems = useMemo(
    () =>
      medications
        .flatMap((medication) =>
          medication.doses
            .filter((dose) => dose.status !== "pending")
            .map((dose) => ({ medication, dose })),
        )
        .sort(
          (a, b) =>
            new Date(b.dose.recordedAt ?? b.dose.scheduledAt).getTime() -
            new Date(a.dose.recordedAt ?? a.dose.scheduledAt).getTime(),
        ),
    [medications],
  );

  const resolvedToday = todayDoses.filter(
    ({ dose }) => dose.status !== "pending",
  ).length;
  const completion =
    todayDoses.length > 0
      ? Math.round((resolvedToday / todayDoses.length) * 100)
      : 0;

  async function saveMedication(medication: Medication) {
    setOperationError("");
    if (account) {
      const { createCloudMedication } = await import("./firebase-client");
      await createCloudMedication(account.uid, medication);
    } else {
      setMedications((current) => [...current, medication]);
    }
    setShowAdd(false);
    setView("today");
  }

  async function updateDose(
    medicationId: string,
    doseId: string,
    status: Dose["status"],
  ) {
    setOperationError("");
    if (account) {
      try {
        const { updateCloudDose } = await import("./firebase-client");
        await updateCloudDose(account.uid, medicationId, doseId, status);
      } catch {
        setOperationError(
          "A marcação não foi sincronizada. Confira sua conexão e tente novamente.",
        );
      }
      return;
    }

    setMedications((current) =>
      current.map((medication) =>
        medication.id !== medicationId
          ? medication
          : {
              ...medication,
              doses: medication.doses.map((dose) =>
                dose.id !== doseId
                  ? dose
                  : {
                      ...dose,
                      status,
                      recordedAt:
                        status === "pending"
                          ? undefined
                          : new Date().toISOString(),
                    },
              ),
            },
      ),
    );
  }

  async function removeMedication(id: string) {
    if (
      window.confirm(
        account
          ? "Remover este medicamento e todo o histórico da sua conta?"
          : "Remover este medicamento e todo o seu histórico deste dispositivo?",
      )
    ) {
      setOperationError("");
      if (account) {
        try {
          const { removeCloudMedication } = await import("./firebase-client");
          await removeCloudMedication(account.uid, id);
        } catch {
          setOperationError(
            "Não foi possível remover o tratamento da nuvem. Tente novamente.",
          );
        }
      } else {
        setMedications((current) =>
          current.filter((medication) => medication.id !== id),
        );
      }
    }
  }

  function downloadCalendar() {
    const content = createCalendarFile(medications);
    const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "dose-em-dia.ics";
    link.click();
    URL.revokeObjectURL(url);
  }

  function exportBackup() {
    const blob = new Blob([JSON.stringify(medications, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `dose-em-dia-backup-${localDateInput()}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function eraseEverything() {
    if (
      window.confirm(
        account
          ? "Apagar definitivamente todos os tratamentos e registros da sua conta em todos os aparelhos?"
          : "Apagar definitivamente todos os tratamentos e registros deste dispositivo?",
      )
    ) {
      setOperationError("");
      if (account) {
        try {
          const { deleteAllCloudData } = await import("./firebase-client");
          await deleteAllCloudData(account.uid);
          setSyncNotice("Todos os dados da conta foram apagados.");
        } catch {
          setOperationError(
            "A exclusão não terminou. Confira a conexão antes de tentar novamente.",
          );
        }
      } else {
        setMedications([]);
        localStorage.removeItem(STORAGE_KEY);
      }
    }
  }

  function changeView(next: View) {
    setView(next);
    setMobileMenu(false);
  }

  if (firebaseConfigured && !authReady) {
    return (
      <CloudLoadingScreen
        message="Verificando sua sessão antes de carregar qualquer dado."
        theme={theme}
        onToggleTheme={toggleTheme}
      />
    );
  }

  if (firebaseConfigured && !account) {
    return (
      <LoginScreen
        busy={authBusy}
        error={authError}
        theme={theme}
        onSignIn={connectGoogleAccount}
        onToggleTheme={toggleTheme}
      />
    );
  }

  if (firebaseConfigured && account && !cloudReady) {
    return (
      <CloudLoadingScreen
        message="Carregando somente os tratamentos autorizados para esta conta."
        theme={theme}
        onToggleTheme={toggleTheme}
      />
    );
  }

  if (firebaseConfigured && account && cloudError) {
    return (
      <CloudErrorScreen
        message={cloudError}
        theme={theme}
        busy={authBusy}
        onRetry={() => window.location.reload()}
        onSignOut={disconnectGoogleAccount}
        onToggleTheme={toggleTheme}
      />
    );
  }

  const accountInitials = account
    ? (account.displayName ?? account.email ?? "Conta")
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase())
        .join("")
    : "RA";

  const nav = (
    <>
      <NavButton
        active={view === "today"}
        icon={<Home size={20} />}
        label="Hoje"
        onClick={() => changeView("today")}
      />
      <NavButton
        active={view === "routine"}
        icon={<LayoutList size={20} />}
        label="Minha rotina"
        onClick={() => changeView("routine")}
      />
      <NavButton
        active={view === "history"}
        icon={<History size={20} />}
        label="Histórico"
        onClick={() => changeView("history")}
      />
      <NavButton
        active={view === "settings"}
        icon={<Settings size={20} />}
        label="Ajustes"
        onClick={() => changeView("settings")}
      />
    </>
  );

  return (
    <div className="app-shell">
      <aside className={`sidebar${mobileMenu ? " open" : ""}`}>
        <div className="sidebar-top">
          <Logo />
          <button
            className="mobile-close"
            onClick={() => setMobileMenu(false)}
            aria-label="Fechar menu"
          >
            <X size={20} />
          </button>
        </div>
        <nav aria-label="Navegação principal">{nav}</nav>
        <div className="sidebar-safety">
          <span>
            <ShieldCheck size={17} />
          </span>
          <p>
            <strong>
              {account ? "Nuvem privada ativa" : "Modo local ativo"}
            </strong>
            {account
              ? "Dados vinculados somente à sua conta."
              : "Seus dados não saem deste dispositivo."}
          </p>
        </div>
        <button className="help-link">
          <CircleHelp size={18} />
          Ajuda e segurança
        </button>
      </aside>

      {mobileMenu && (
        <button
          className="menu-backdrop"
          onClick={() => setMobileMenu(false)}
          aria-label="Fechar menu"
        />
      )}

      <main>
        <header className="topbar">
          <div className="mobile-brand-row">
            <button
              className="icon-button mobile-menu-button"
              onClick={() => setMobileMenu(true)}
              aria-label="Abrir menu"
            >
              <Menu size={21} />
            </button>
            <div className="mobile-logo">
              <Logo />
            </div>
          </div>
          <div className="topbar-actions">
            <span className={`local-chip${account ? " connected" : ""}`}>
              {account ? <Cloud size={14} /> : <LockKeyhole size={14} />}
              {account ? "Sincronizado com Google" : "Privado neste aparelho"}
            </span>
            <button
              className="theme-button"
              onClick={toggleTheme}
              aria-label={
                theme === "dark" ? "Ativar tema claro" : "Ativar tema escuro"
              }
              title={
                theme === "dark" ? "Ativar tema claro" : "Ativar tema escuro"
              }
            >
              {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
              <span>{theme === "dark" ? "Claro" : "Escuro"}</span>
            </button>
            <button
              className="notification-button"
              aria-label="Notificações"
            >
              <Bell size={19} />
              <span />
            </button>
            <button
              className="profile-button"
              aria-label={account ? "Abrir ajustes da conta" : "Perfil local"}
              onClick={() => account && setView("settings")}
            >
              {accountInitials}
            </button>
          </div>
        </header>

        <div className="content">
          {operationError && (
            <div className="sync-banner error" role="alert">
              <ShieldCheck size={17} />
              <span>{operationError}</span>
              <button onClick={() => setOperationError("")} aria-label="Fechar">
                <X size={16} />
              </button>
            </div>
          )}
          {syncNotice && (
            <div className="sync-banner success" role="status">
              <CheckCircle2 size={17} />
              <span>{syncNotice}</span>
              <button onClick={() => setSyncNotice("")} aria-label="Fechar">
                <X size={16} />
              </button>
            </div>
          )}
          {view === "today" && (
            <>
              <section className="page-heading">
                <div>
                  <p className="date-label">{formatDateLong(new Date())}</p>
                  <h1>
                    <span className="desktop-heading">
                      Olá, <em>vamos cuidar da sua rotina?</em>
                    </span>
                    <span className="mobile-heading">Hoje</span>
                  </h1>
                  <p className="heading-support">
                    Confira os horários e registre apenas o que realmente
                    aconteceu.
                  </p>
                </div>
                <button
                  className="primary-button heading-action"
                  onClick={() => setShowAdd(true)}
                >
                  <Plus size={18} />
                  Adicionar medicamento
                </button>
              </section>

              <section className="today-grid">
                <div className="main-panel">
                  <div className="panel-heading">
                    <div>
                      <span className="section-kicker">
                        <Sparkles size={15} />
                        Hoje
                      </span>
                      <h2>Seus próximos horários</h2>
                    </div>
                    {todayDoses.length > 0 && (
                      <button className="icon-button" aria-label="Mais opções">
                        <MoreHorizontal size={20} />
                      </button>
                    )}
                  </div>

                  {!hydrated ? (
                    <div className="loading-state" aria-label="Carregando" />
                  ) : todayDoses.length === 0 ? (
                    <EmptyToday
                      onAdd={() => setShowAdd(true)}
                      cloud={Boolean(account)}
                    />
                  ) : (
                    <div className="dose-list">
                      {todayDoses.map(({ medication, dose }) => (
                        <DoseCard
                          key={dose.id}
                          medication={medication}
                          dose={dose}
                          onStatus={(status) =>
                            updateDose(medication.id, dose.id, status)
                          }
                        />
                      ))}
                    </div>
                  )}
                </div>

                <aside className="right-column">
                  {todayDoses.length > 0 && (
                    <section className="progress-card">
                      <div className="progress-top">
                        <div>
                          <span>Registros de hoje</span>
                          <strong>
                            {resolvedToday}
                            <small>/{todayDoses.length}</small>
                          </strong>
                        </div>
                        <div
                          className="progress-ring"
                          style={
                            {
                              "--progress": `${completion * 3.6}deg`,
                            } as React.CSSProperties
                          }
                        >
                          <span>{completion}%</span>
                        </div>
                      </div>
                      <div className="progress-track">
                        <span style={{ width: `${completion}%` }} />
                      </div>
                      <p>
                        Este número representa registros, não uma avaliação
                        médica.
                      </p>
                    </section>
                  )}

                  <section className="privacy-card secondary-today-card">
                    <span className="privacy-card-icon">
                      <LockKeyhole size={21} />
                    </span>
                    <div>
                      <h3>Seus dados, suas regras</h3>
                      <p>
                        {account
                          ? "A nuvem privada está vinculada à sua conta. Não usamos conteúdo de saúde em anúncios."
                          : "Nada é enviado para nuvem ou usado em anúncios nesta versão."}
                      </p>
                    </div>
                    <button onClick={() => setView("settings")}>
                      Ver privacidade <ChevronRight size={16} />
                    </button>
                  </section>

                  <section className="calendar-card secondary-today-card">
                    <div>
                      <span className="calendar-icon">
                        <CalendarDays size={19} />
                      </span>
                      <span>
                        <strong>Levar para a agenda</strong>
                        <small>Google, Apple ou Outlook</small>
                      </span>
                    </div>
                    <button
                      onClick={downloadCalendar}
                      disabled={medications.length === 0}
                    >
                      Exportar <Download size={15} />
                    </button>
                  </section>
                </aside>
              </section>
            </>
          )}

          {view === "routine" && (
            <section className="standard-page">
              <div className="page-heading compact">
                <div>
                  <p className="date-label">Seus planos</p>
                  <h1>Minha rotina</h1>
                  <p>
                    Reveja o que foi informado e encerre planos que não usa
                    mais.
                  </p>
                </div>
                <button
                  className="primary-button"
                  onClick={() => setShowAdd(true)}
                >
                  <Plus size={18} />
                  Adicionar
                </button>
              </div>

              {medications.length === 0 ? (
                <EmptyToday
                  onAdd={() => setShowAdd(true)}
                  cloud={Boolean(account)}
                />
              ) : (
                <div className="medication-grid">
                  {medications.map((medication) => {
                    const pending = medication.doses.filter(
                      (dose) => dose.status === "pending",
                    ).length;
                    return (
                      <article className="medication-card" key={medication.id}>
                        <div className="medication-card-top">
                          <span className="medication-symbol">
                            <Pill size={22} />
                          </span>
                          <button
                            className="icon-button"
                            onClick={() => removeMedication(medication.id)}
                            aria-label={`Remover ${medication.name}`}
                          >
                            <Trash2 size={18} />
                          </button>
                        </div>
                        <h2>{medication.name}</h2>
                        <p>
                          {medication.amount} {medication.unit}
                        </p>
                        <dl>
                          <div>
                            <dt>Início</dt>
                            <dd>{formatDate(medication.startsAt)}</dd>
                          </div>
                          <div>
                            <dt>Rotina</dt>
                            <dd>
                              {medication.mode === "interval"
                                ? `A cada ${medication.intervalHours}h`
                                : medication.times?.join(" · ")}
                            </dd>
                          </div>
                          <div>
                            <dt>Restantes</dt>
                            <dd>{pending} registros</dd>
                          </div>
                        </dl>
                        <div className="card-security-row">
                          <LockKeyhole size={14} />
                          {medication.privateNotifications
                            ? "Notificação privada"
                            : "Nome visível na notificação"}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {view === "history" && (
            <section className="standard-page">
              <div className="page-heading compact">
                <div>
                  <p className="date-label">Registros locais</p>
                  <h1>Histórico</h1>
                  <p>
                    Um registro do que você marcou — não uma comprovação de uso.
                  </p>
                </div>
              </div>

              {historyItems.length === 0 ? (
                <section className="simple-empty">
                  <span>
                    <History size={28} />
                  </span>
                  <h2>Nenhum registro por enquanto</h2>
                  <p>
                    Ao marcar uma dose como tomada ou pulada, ela aparecerá
                    aqui.
                  </p>
                </section>
              ) : (
                <div className="history-list">
                  {historyItems.map(({ medication, dose }) => (
                    <article key={dose.id}>
                      <span
                        className={`history-status ${dose.status}`}
                        aria-hidden="true"
                      >
                        {dose.status === "taken" ? (
                          <CheckCircle2 size={18} />
                        ) : (
                          <X size={18} />
                        )}
                      </span>
                      <div>
                        <h3>{medication.name}</h3>
                        <p>
                          {medication.amount} {medication.unit}
                        </p>
                      </div>
                      <span className="history-date">
                        {formatDate(dose.scheduledAt)}
                        <small>{formatTime(dose.scheduledAt)}</small>
                      </span>
                      <strong>
                        {dose.status === "taken" ? "Tomado" : "Pulado"}
                      </strong>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}

          {view === "settings" && (
            <section className="standard-page settings-page">
              <div className="page-heading compact">
                <div>
                  <p className="date-label">Controle e transparência</p>
                  <h1>Ajustes e privacidade</h1>
                  <p>
                    Você controla o que fica salvo e quando os dados saem deste
                    aparelho.
                  </p>
                </div>
              </div>

              <div className="settings-grid">
                <section className="settings-card featured">
                  <div className="settings-card-heading">
                    <span>
                      <ShieldCheck size={22} />
                    </span>
                    <div>
                      <h2>
                        {account ? "Nuvem privada" : "Armazenamento local"}
                      </h2>
                      <p>
                        {account
                          ? "Ativa e isolada por conta"
                          : "Ativo nesta versão de testes"}
                      </p>
                    </div>
                  </div>
                  <ul className="privacy-list">
                    <li>
                      <Check size={16} />{" "}
                      {account
                        ? "Regras impedem acesso entre contas"
                        : "Sem conta ou login"}
                    </li>
                    <li>
                      <Check size={16} />{" "}
                      {account
                        ? "Cache do Firestore somente em memória"
                        : "Sem banco de dados na nuvem"}
                    </li>
                    <li>
                      <Check size={16} /> Sem publicidade comportamental
                    </li>
                    <li>
                      <Check size={16} /> Sem conteúdo de saúde no analytics
                    </li>
                  </ul>
                </section>

                <section className="settings-card">
                  <div className="settings-card-heading">
                    <span className="soft">
                      <Download size={21} />
                    </span>
                    <div>
                      <h2>Seus arquivos</h2>
                      <p>Exporte antes de limpar o navegador.</p>
                    </div>
                  </div>
                  <div className="settings-actions">
                    <button
                      onClick={exportBackup}
                      disabled={medications.length === 0}
                    >
                      Exportar backup <Download size={16} />
                    </button>
                    <button
                      onClick={downloadCalendar}
                      disabled={medications.length === 0}
                    >
                      Exportar calendário <CalendarDays size={16} />
                    </button>
                  </div>
                </section>

                <section className="settings-card sync-card">
                  <div className="settings-card-heading">
                    <span className="soft">
                      {account ? <Cloud size={21} /> : <LockKeyhole size={21} />}
                    </span>
                    <div>
                      <h2>Conta e sincronização</h2>
                      <p>
                        {account
                          ? "Sua sessão individual está ativa."
                          : firebaseConfigured
                            ? "Entre para usar a nuvem privada."
                            : "Aguardando a configuração segura do Firebase."}
                      </p>
                    </div>
                  </div>
                  <div className={`future-row${account ? " account-row" : ""}`}>
                    <div className="google-g" aria-hidden="true">
                      G
                    </div>
                    <span>
                      <strong>
                        {account?.displayName ??
                          account?.email ??
                          "Continuar com Google"}
                      </strong>
                      <small>
                        {account?.email ??
                          "Será ativado após a publicação das regras de acesso."}
                      </small>
                    </span>
                    <span className="soon-label">
                      {account ? "Conectado" : "Configuração"}
                    </span>
                  </div>
                  {account && (
                    <div className="account-security-details">
                      <p>
                        <ShieldCheck size={15} />
                        App Check:{" "}
                        {firebaseAppCheckConfigured
                          ? "configurado neste ambiente"
                          : "ainda não configurado"}
                      </p>
                      <p>
                        <LockKeyhole size={15} />
                        O login não autoriza Agenda, Drive ou contatos.
                      </p>
                    </div>
                  )}
                  {account && pendingLocalMedications.length > 0 && (
                    <button
                      className="settings-secondary-button"
                      onClick={() => {
                        setMigrationDismissed(false);
                      }}
                    >
                      <Smartphone size={16} />
                      Transferir {pendingLocalMedications.length} tratamento
                      {pendingLocalMedications.length === 1 ? "" : "s"} deste
                      aparelho
                    </button>
                  )}
                  {account && (
                    <button
                      className="settings-secondary-button"
                      onClick={disconnectGoogleAccount}
                      disabled={authBusy}
                    >
                      <LogOut size={16} />
                      Sair desta conta
                    </button>
                  )}
                </section>

                <section className="settings-card danger-card">
                  <div className="settings-card-heading">
                    <span>
                      <Trash2 size={21} />
                    </span>
                    <div>
                      <h2>
                        {account
                          ? "Apagar dados desta conta"
                          : "Apagar dados deste aparelho"}
                      </h2>
                      <p>A exclusão não poderá ser desfeita sem um backup.</p>
                    </div>
                  </div>
                  <button
                    className="danger-button"
                    onClick={eraseEverything}
                    disabled={medications.length === 0}
                  >
                    {account
                      ? "Apagar dados da nuvem"
                      : "Apagar todos os dados"}
                  </button>
                </section>
              </div>

              <div className="medical-disclaimer">
                <Info size={19} />
                <p>
                  <strong>Importante:</strong> o Dose em Dia organiza as
                  informações fornecidas pelo usuário. Não prescreve, não
                  ajusta horários clinicamente e não orienta o que fazer em
                  caso de dose esquecida.
                </p>
              </div>
            </section>
          )}
        </div>

        <nav className="bottom-nav" aria-label="Navegação móvel">
          {nav}
        </nav>
      </main>

      {showAdd && (
        <AddMedicationModal
          onClose={() => setShowAdd(false)}
          onSave={saveMedication}
        />
      )}

      {account &&
        cloudReady &&
        pendingLocalMedications.length > 0 &&
        !migrationDismissed && (
        <MigrationDialog
          count={pendingLocalMedications.length}
          busy={migrationBusy}
          error={migrationError}
          onImport={migrateLocalData}
          onLater={() => {
            setMigrationDismissed(true);
            setMigrationError("");
          }}
        />
        )}
    </div>
  );
}
