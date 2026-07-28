"use client";

import {
  Bell,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronRight,
  CircleHelp,
  Clock3,
  Download,
  History,
  Home,
  Info,
  LayoutList,
  LockKeyhole,
  Menu,
  Moon,
  MoreHorizontal,
  Pill,
  Plus,
  RotateCcw,
  Settings,
  ShieldCheck,
  Sparkles,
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
  firebaseConfigured,
  observeFirebaseAccount,
  signInWithGoogle,
  signOutFirebase,
  type FirebaseAccount,
} from "./firebase-client";
import { useEffect, useMemo, useState } from "react";

const STORAGE_KEY = "dose-em-dia:v1";
const UNITS = ["comprimido", "cápsula", "mL", "gota", "aplicação", "dose"];
type View = "today" | "routine" | "history" | "settings";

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

function EmptyToday({ onAdd }: { onAdd: () => void }) {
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
        Nesta versão, seus dados ficam somente neste dispositivo.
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
  onSave: (medication: Medication) => void;
}) {
  const [form, setForm] = useState<MedicationForm>(() => initialForm());
  const [step, setStep] = useState<"form" | "preview">("form");
  const [error, setError] = useState("");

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

  function save() {
    const startsAt = new Date(
      `${form.startDate}T${form.startTime}`,
    ).toISOString();
    onSave({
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

            <div className="modal-actions">
              <button
                type="button"
                className="text-button"
                onClick={() => setStep("form")}
              >
                Voltar e editar
              </button>
              <button type="button" className="primary-button" onClick={save}>
                <Check size={18} />
                Confirmar e salvar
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
  const [account, setAccount] = useState<FirebaseAccount | null>(null);
  const [authReady, setAuthReady] = useState(!firebaseConfigured);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState("");

  useEffect(() => {
    if (!firebaseConfigured) return;
    return observeFirebaseAccount((currentAccount) => {
      setAccount(currentAccount);
      setAuthReady(true);
    });
  }, []);

  useEffect(() => {
    let savedMedications: Medication[] = [];
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) savedMedications = JSON.parse(saved);
    } catch {
      localStorage.removeItem(STORAGE_KEY);
    }

    const frame = requestAnimationFrame(() => {
      setMedications(savedMedications);
      setHydrated(true);
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (
      "serviceWorker" in navigator &&
      (window.location.protocol === "https:" ||
        window.location.hostname === "localhost")
    ) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // O modo online continua funcionando se o navegador bloquear o registro.
      });
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(medications));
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

  function saveMedication(medication: Medication) {
    setMedications((current) => [...current, medication]);
    setShowAdd(false);
    setView("today");
  }

  function updateDose(
    medicationId: string,
    doseId: string,
    status: Dose["status"],
  ) {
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

  function removeMedication(id: string) {
    if (
      window.confirm(
        "Remover este medicamento e todo o seu histórico deste dispositivo?",
      )
    ) {
      setMedications((current) =>
        current.filter((medication) => medication.id !== id),
      );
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

  function eraseEverything() {
    if (
      window.confirm(
        "Apagar definitivamente todos os tratamentos e registros deste dispositivo?",
      )
    ) {
      setMedications([]);
      localStorage.removeItem(STORAGE_KEY);
    }
  }

  function changeView(next: View) {
    setView(next);
    setMobileMenu(false);
  }

  async function connectGoogleAccount() {
    setAuthBusy(true);
    setAuthError("");
    try {
      await signInWithGoogle();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Não foi possível entrar.";
      setAuthError(
        message.includes("popup-closed-by-user")
          ? "A entrada foi cancelada antes da conclusão."
          : "Não foi possível conectar a conta Google. Tente novamente.",
      );
    } finally {
      setAuthBusy(false);
    }
  }

  async function disconnectGoogleAccount() {
    setAuthBusy(true);
    setAuthError("");
    try {
      await signOutFirebase();
    } catch {
      setAuthError("Não foi possível sair da conta. Tente novamente.");
    } finally {
      setAuthBusy(false);
    }
  }

  const accountInitials =
    account?.displayName
      ?.split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() ?? "RA";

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
            <strong>Modo local ativo</strong>
            Seus dados não saem deste dispositivo.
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
            <span className="local-chip">
              <LockKeyhole size={14} />
              {account ? "Conta conectada · dados locais" : "Privado neste aparelho"}
            </span>
            <button
              className="notification-button"
              aria-label="Notificações"
            >
              <Bell size={19} />
              <span />
            </button>
            <button
              className="profile-button"
              aria-label={account ? "Conta Google conectada" : "Perfil local"}
            >
              {accountInitials}
            </button>
          </div>
        </header>

        <div className="content">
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
                    <EmptyToday onAdd={() => setShowAdd(true)} />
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
                        Nada é enviado para nuvem ou usado em anúncios nesta
                        versão.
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
                <EmptyToday onAdd={() => setShowAdd(true)} />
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
                      <h2>Armazenamento local</h2>
                      <p>Ativo nesta versão de testes</p>
                    </div>
                  </div>
                  <ul className="privacy-list">
                    <li>
                      <Check size={16} /> Sem conta ou login
                    </li>
                    <li>
                      <Check size={16} /> Sem banco de dados na nuvem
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
                      <LockKeyhole size={21} />
                    </span>
                    <div>
                      <h2>Conta e sincronização</h2>
                      <p>
                        {firebaseConfigured
                          ? "Login Google disponível no ambiente de testes."
                          : "Aguardando o projeto Firebase de testes."}
                      </p>
                    </div>
                  </div>
                  {!firebaseConfigured ? (
                    <div className="future-row configuration-row">
                      <div className="google-g" aria-hidden="true">
                        G
                      </div>
                      <span>
                        <strong>Configuração protegida</strong>
                        <small>
                          O botão será liberado após conectarmos o projeto de
                          homologação.
                        </small>
                      </span>
                      <span className="soon-label">Preparando</span>
                    </div>
                  ) : !authReady ? (
                    <div className="future-row configuration-row">
                      <div className="google-g" aria-hidden="true">
                        G
                      </div>
                      <span>
                        <strong>Verificando sessão</strong>
                        <small>Conferindo sua conta com segurança.</small>
                      </span>
                    </div>
                  ) : account ? (
                    <div className="future-row connected">
                      <div className="google-g" aria-hidden="true">
                        G
                      </div>
                      <span>
                        <strong>{account.displayName ?? "Conta Google"}</strong>
                        <small>
                          {account.email ??
                            "Autenticada no ambiente de testes"}
                        </small>
                      </span>
                      <button
                        type="button"
                        onClick={disconnectGoogleAccount}
                        disabled={authBusy}
                      >
                        Sair
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="future-row account-button"
                      onClick={connectGoogleAccount}
                      disabled={authBusy}
                    >
                      <div className="google-g" aria-hidden="true">
                        G
                      </div>
                      <span>
                        <strong>
                          {authBusy ? "Conectando…" : "Continuar com Google"}
                        </strong>
                        <small>
                          Use apenas uma conta de testes nesta etapa.
                        </small>
                      </span>
                      <ChevronRight size={16} aria-hidden="true" />
                    </button>
                  )}
                  <p className="sync-safety-note">
                    O login não envia seus medicamentos: eles continuam
                    somente neste aparelho até a sincronização passar pelos
                    testes de isolamento.
                  </p>
                  {authError && (
                    <p className="form-error auth-error" role="alert">
                      {authError}
                    </p>
                  )}
                </section>

                <section className="settings-card danger-card">
                  <div className="settings-card-heading">
                    <span>
                      <Trash2 size={21} />
                    </span>
                    <div>
                      <h2>Apagar dados deste aparelho</h2>
                      <p>A exclusão não poderá ser desfeita sem um backup.</p>
                    </div>
                  </div>
                  <button
                    className="danger-button"
                    onClick={eraseEverything}
                    disabled={medications.length === 0}
                  >
                    Apagar todos os dados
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
    </div>
  );
}
