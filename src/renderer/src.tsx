import { ChangeEvent, FormEvent, startTransition, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BriefcaseBusiness, CalendarDays, ChevronRight, Download, Globe2, Info, Palmtree, Plus, Trash2, Umbrella, Upload } from 'lucide-react';
import {
  BERLIN_TIME_ZONE,
  getBerlinDate,
  getDaysUntil,
  getUpcomingHoliday,
  getSubtractedPublicHolidays,
  getUpcomingLeave,
  getWorkdaySummary,
  getWorkdayYearSummary,
  getYearSummary,
} from '../shared/calendar';
import type { IsoDate, LeaveRecord as CalendarLeaveRecord } from '../shared/calendar';
import { addCompanyHoliday, addLeave, deleteCompanyHoliday, deleteLeave, loadData, parseAppData, saveLocal, setLanguage } from './storage';
import type { AppData, Language } from './storage';
import { fetchRemote, pushRemote } from './sync';
import './styles.css';

const text = {
  de: {
    title: 'Zeit, die noch da ist.',
    subtitle: 'Dein Jahr in Tagen, Arbeitstagen und kleinen Atempausen.',
    calendarDays: 'Kalendertage verbleibend',
    workdays: 'Arbeitstage verbleibend',
    annualProgress: 'Jahresfortschritt',
    workdayProgress: 'Arbeitsfortschritt',
    elapsed: 'Vergangen',
    remaining: 'Verbleibend',
    nextHoliday: 'Nächster Feiertag',
    nextVacation: 'Nächster Urlaub',
    noUpcomingVacation: 'Kein zukünftiger Urlaub eingetragen',
    daysAway: 'Tage entfernt',
    today: 'Heute',
    breakdown: 'Berechnung',
    weekdays: 'Wochentage',
    holidays: 'Feiertage',
    companyHolidays: 'Firmenfeiertage',
    subtractedHolidays: 'Abgezogene Feiertage',
    noSubtractedHolidays: 'Keine verbleibenden Feiertage fallen auf einen Wochentag.',
    leaveDays: 'Freie Tage',
    netWorkdays: 'Netto-Arbeitstage',
    leaveTitle: 'Meine freien Tage',
    leaveHint: 'Private Termine bleiben nur auf diesem Gerät.',
    start: 'Von',
    end: 'Bis',
    label: 'Bezeichnung',
    labelPlaceholder: 'z. B. Urlaub',
    addLeave: 'Freie Tage eintragen',
    noLeave: 'Noch keine freien Tage eingetragen.',
    remove: 'Entfernen',
    confirmTitle: 'Eintrag entfernen?',
    confirmText: 'Dieser persönliche Eintrag wird von diesem Gerät gelöscht.',
    cancel: 'Abbrechen',
    confirm: 'Entfernen',
    invalidRange: 'Das Enddatum muss am oder nach dem Startdatum liegen.',
    companyHolidayTitle: 'Firmenweite Feiertage',
    companyHolidayHint: 'Gelten fuer alle Mitarbeitenden deines Unternehmens.',
    companyHolidayLabel: 'Bezeichnung',
    companyHolidayPlaceholder: 'z. B. Betriebsurlaub',
    addCompanyHoliday: 'Firmenfeiertag eintragen',
    noCompanyHolidays: 'Noch keine Firmenfeiertage eingetragen.',
    exportData: 'Exportieren',
    importData: 'Importieren',
    importError: 'Die Datei konnte nicht gelesen werden.',
  },
  en: {
    title: 'Time still on your side.',
    subtitle: 'Your year in days, workdays, and small breathing spaces.',
    calendarDays: 'Calendar days remaining',
    workdays: 'Workdays remaining',
    annualProgress: 'Year progress',
    workdayProgress: 'Workday progress',
    elapsed: 'Elapsed',
    remaining: 'Remaining',
    nextHoliday: 'Next public holiday',
    nextVacation: 'Next vacation',
    noUpcomingVacation: 'No upcoming vacation added',
    daysAway: 'days away',
    today: 'Today',
    breakdown: 'Calculation',
    weekdays: 'Weekdays',
    holidays: 'Public holidays',
    companyHolidays: 'Company holidays',
    subtractedHolidays: 'Subtracted public holidays',
    noSubtractedHolidays: 'No remaining public holidays fall on a weekday.',
    leaveDays: 'Days off',
    netWorkdays: 'Net workdays',
    leaveTitle: 'My days off',
    leaveHint: 'Personal entries stay on this device.',
    start: 'From',
    end: 'To',
    label: 'Label',
    labelPlaceholder: 'e.g. Summer leave',
    addLeave: 'Add days off',
    noLeave: 'No days off added yet.',
    remove: 'Remove',
    confirmTitle: 'Remove entry?',
    confirmText: 'This personal entry will be removed from this device.',
    cancel: 'Cancel',
    confirm: 'Remove',
    invalidRange: 'The end date must be on or after the start date.',
    companyHolidayTitle: 'Company-wide holidays',
    companyHolidayHint: 'Apply to everyone at your company.',
    companyHolidayLabel: 'Label',
    companyHolidayPlaceholder: 'e.g. Company closure',
    addCompanyHoliday: 'Add company holiday',
    noCompanyHolidays: 'No company holidays added yet.',
    exportData: 'Export',
    importData: 'Import',
    importError: 'The file could not be read.',
  },
  ja: {
    title: 'まだ残っている時間。',
    subtitle: '今年を日数、勤務日数、そして小さな余白で見渡します。',
    calendarDays: '残り日数',
    workdays: '残り勤務日数',
    annualProgress: '年間の進捗',
    workdayProgress: '勤務日の進捗',
    elapsed: '経過',
    remaining: '残り',
    nextHoliday: '次の祝日',
    nextVacation: '次の休暇',
    noUpcomingVacation: '今後の休暇は未登録です',
    daysAway: '日後',
    today: '今日',
    breakdown: '内訳',
    weekdays: '平日',
    holidays: '祝日',
    companyHolidays: '会社休日',
    subtractedHolidays: '差し引かれる祝日',
    noSubtractedHolidays: '残りの祝日に平日はありません。',
    leaveDays: '個人休暇',
    netWorkdays: '勤務日数',
    leaveTitle: '個人の休暇',
    leaveHint: '個人の予定はこの端末にのみ保存されます。',
    start: '開始日',
    end: '終了日',
    label: '名称',
    labelPlaceholder: '例: 夏季休暇',
    addLeave: '休暇を追加',
    noLeave: '休暇はまだ登録されていません。',
    remove: '削除',
    confirmTitle: 'この項目を削除しますか？',
    confirmText: 'この個人の項目はこの端末から削除されます。',
    cancel: 'キャンセル',
    confirm: '削除',
    invalidRange: '終了日は開始日以降にしてください。',
    companyHolidayTitle: '全社休日',
    companyHolidayHint: 'あなたの会社の全従業員に適用されます。',
    companyHolidayLabel: '名称',
    companyHolidayPlaceholder: '例: 会社休業日',
    addCompanyHoliday: '会社休日を追加',
    noCompanyHolidays: '会社休日はまだ登録されていません。',
    exportData: 'エクスポート',
    importData: 'インポート',
    importError: 'ファイルを読み込めませんでした。',
  },
} as const;

function formatDate(date: string, language: Language): string {
  const locale = language === 'de' ? 'de-DE' : language === 'ja' ? 'ja-JP' : 'en-GB';
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: BERLIN_TIME_ZONE,
  }).format(new Date(`${date}T12:00:00Z`));
}

function formatRemainingWeeks(days: number, language: Language): string {
  const weeks = Math.floor(days / 7);
  const remainingDays = days % 7;
  if (language === 'ja') {
    return remainingDays === 0 ? `${weeks}週間` : `${weeks}週間 + ${remainingDays}日`;
  }

  const weekLabel = language === 'de' ? (weeks === 1 ? 'Woche' : 'Wochen') : (weeks === 1 ? 'week' : 'weeks');
  const dayLabel = language === 'de' ? (remainingDays === 1 ? 'Tag' : 'Tage') : (remainingDays === 1 ? 'day' : 'days');

  return remainingDays === 0
    ? `${weeks} ${weekLabel}`
    : `${weeks} ${weekLabel} + ${remainingDays} ${dayLabel}`;
}

function App() {
  const [data, setData] = useState<AppData>(loadData);
  const [today, setToday] = useState(() => getBerlinDate());
  const [start, setStart] = useState(today);
  const [end, setEnd] = useState(today);
  const [label, setLabel] = useState('');
  const [formError, setFormError] = useState('');
  const [companyStart, setCompanyStart] = useState(today);
  const [companyEnd, setCompanyEnd] = useState(today);
  const [companyLabel, setCompanyLabel] = useState('');
  const [companyFormError, setCompanyFormError] = useState('');
  const [pendingDelete, setPendingDelete] = useState<{ record: CalendarLeaveRecord; type: 'company' | 'leave' } | null>(null);
  const [importError, setImportError] = useState('');
  const deleteButton = useRef<HTMLButtonElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const importInput = useRef<HTMLInputElement>(null);
  const language = data.language;
  const labels = text[language];
  const year = getYearSummary(today);
  const workdays = getWorkdaySummary(today, data.leaveRecords, data.companyHolidayRecords);
  const workdayYear = getWorkdayYearSummary(today, data.leaveRecords, data.companyHolidayRecords);
  const subtractedHolidays = getSubtractedPublicHolidays(today);
  const upcomingHoliday = getUpcomingHoliday(today);
  const daysUntilHoliday = getDaysUntil(today, upcomingHoliday.date);
  const upcomingLeave = getUpcomingLeave(today, data.leaveRecords);
  const vacationStart = upcomingLeave && (upcomingLeave.start < today ? today : upcomingLeave.start);
  const daysUntilVacation = vacationStart ? getDaysUntil(today, vacationStart) : undefined;

  useEffect(() => {
    const refreshToday = () => setToday(getBerlinDate());
    window.addEventListener('focus', refreshToday);
    const timer = window.setInterval(refreshToday, 60_000);
    return () => {
      window.removeEventListener('focus', refreshToday);
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (pendingDelete) {
      deleteButton.current?.focus();
    } else {
      previousFocus.current?.focus();
    }
  }, [pendingDelete]);

  useEffect(() => {
    let cancelled = false;
    const syncFromRemote = () => {
      fetchRemote().then((remote) => {
        if (!cancelled && remote) {
          saveLocal(remote);
          setData(remote);
        }
      });
    };

    syncFromRemote();
    window.addEventListener('focus', syncFromRemote);
    return () => {
      cancelled = true;
      window.removeEventListener('focus', syncFromRemote);
    };
  }, []);

  function updateData(nextData: AppData): void {
    startTransition(() => setData(nextData));
    void pushRemote(nextData);
  }

  function handleExport(): void {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ppr-${today}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function handleImport(event: ChangeEvent<HTMLInputElement>): void {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) {
      return;
    }

    file
      .text()
      .then((text) => {
        const imported = parseAppData(JSON.parse(text));
        setImportError('');
        updateData(saveLocal(imported));
      })
      .catch(() => setImportError(labels.importError));
  }

  function handleAddLeave(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (end < start) {
      setFormError(labels.invalidRange);
      return;
    }

    setFormError('');
    updateData(addLeave(data, { start, end, ...(label.trim() ? { label: label.trim() } : {}) }));
    setLabel('');
  }

  function handleAddCompanyHoliday(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (companyEnd < companyStart) {
      setCompanyFormError(labels.invalidRange);
      return;
    }

    setCompanyFormError('');
    updateData(addCompanyHoliday(data, { start: companyStart, end: companyEnd, ...(companyLabel.trim() ? { label: companyLabel.trim() } : {}) }));
    setCompanyLabel('');
  }

  function requestDelete(record: CalendarLeaveRecord, type: 'company' | 'leave'): void {
    previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setPendingDelete({ record, type });
  }

  function confirmDelete(): void {
    if (!pendingDelete) {
      return;
    }

    updateData(
      pendingDelete.type === 'company'
        ? deleteCompanyHoliday(data, pendingDelete.record.id)
        : deleteLeave(data, pendingDelete.record.id),
    );
    setPendingDelete(null);
  }

  return (
    <main className="app-shell">
      <header className="masthead">
        <div className="brand" aria-label="ppr">
          <span className="brand-mark" aria-hidden="true">p</span>
          <span>ppr</span>
        </div>
        <div className="masthead-actions">
          <div className="language-switcher" aria-label="Language">
            <Globe2 size={16} aria-hidden="true" />
            <button className={language === 'de' ? 'selected' : ''} onClick={() => updateData(setLanguage(data, 'de'))}>DE</button>
            <button className={language === 'en' ? 'selected' : ''} onClick={() => updateData(setLanguage(data, 'en'))}>EN</button>
            <button className={language === 'ja' ? 'selected' : ''} onClick={() => updateData(setLanguage(data, 'ja'))}>JP</button>
          </div>
          <div className="data-actions" aria-label="Data">
            <button type="button" onClick={handleExport} title={labels.exportData}><Download size={16} aria-hidden="true" />{labels.exportData}</button>
            <button type="button" onClick={() => importInput.current?.click()} title={labels.importData}><Upload size={16} aria-hidden="true" />{labels.importData}</button>
            <input ref={importInput} type="file" accept="application/json" hidden onChange={handleImport} />
          </div>
        </div>
      </header>
      {importError && <p className="form-error" role="alert">{importError}</p>}

      <section className="intro" aria-labelledby="page-title">
        <p>{formatDate(today, language)} · {BERLIN_TIME_ZONE}</p>
        <h1 id="page-title">{labels.title}</h1>
        <span>{labels.subtitle}</span>
      </section>

      <section className="metrics" aria-label="Yearly countdown">
        <article className="metric feature">
          <CalendarDays size={22} aria-hidden="true" />
          <p>{labels.calendarDays}</p>
          <strong>{year.remainingDays}</strong>
          <span>{formatRemainingWeeks(year.remainingDays, language)} · {year.elapsedDays} {labels.elapsed.toLowerCase()} · {year.daysInYear} total</span>
        </article>
        <article className="metric workday">
          <BriefcaseBusiness size={22} aria-hidden="true" />
          <p>{labels.workdays}</p>
          <strong>{workdays.workdaysRemaining}</strong>
          <span>{workdays.weekdaysRemaining} {labels.weekdays.toLowerCase()}</span>
        </article>
        <article className="metric holiday">
          <Umbrella size={22} aria-hidden="true" />
          <p>{labels.nextHoliday}</p>
          <strong>{daysUntilHoliday === 0 ? labels.today : daysUntilHoliday}</strong>
          <span>{language === 'de' ? upcomingHoliday.nameDe : upcomingHoliday.nameEn} · {formatDate(upcomingHoliday.date, language)}</span>
        </article>
        <article className="metric vacation">
          <Palmtree size={22} aria-hidden="true" />
          <p>{labels.nextVacation}</p>
          <strong>{daysUntilVacation === undefined ? '–' : daysUntilVacation === 0 ? labels.today : daysUntilVacation}</strong>
          <span>{upcomingLeave ? `${upcomingLeave.label || labels.leaveTitle} · ${formatDate(upcomingLeave.start, language)}` : labels.noUpcomingVacation}</span>
        </article>
      </section>

      <section className="dashboard-grid">
        <article className="progress-panel" aria-labelledby="progress-title">
          <div>
            <p className="eyebrow">{year.year}</p>
            <h2 id="progress-title">{labels.annualProgress}</h2>
          </div>
          <div className="ring-wrap">
            <div className="year-ring" style={{ '--progress': `${year.elapsedPercentage}%` } as React.CSSProperties} aria-label={`${labels.elapsed}: ${year.elapsedDays}; ${labels.remaining}: ${year.remainingDays}`}>
              <div><strong>{Math.round(year.elapsedPercentage)}%</strong><span>{labels.elapsed}</span></div>
            </div>
            <div className="legend" aria-hidden="true">
              <span><i className="elapsed-dot" />{labels.elapsed} <b>{year.elapsedDays}</b></span>
              <span><i className="remaining-dot" />{labels.remaining} <b>{year.remainingDays}</b></span>
            </div>
          </div>
        </article>

        <article className="progress-panel" aria-labelledby="workday-progress-title">
          <div>
            <p className="eyebrow">{workdayYear.year}</p>
            <h2 id="workday-progress-title">{labels.workdayProgress}</h2>
          </div>
          <div className="ring-wrap">
            <div className="year-ring workday-ring" style={{ '--progress': `${workdayYear.elapsedPercentage}%` } as React.CSSProperties} aria-label={`${labels.elapsed}: ${workdayYear.elapsedWorkdays}; ${labels.remaining}: ${workdayYear.remainingWorkdays}`}>
              <div><strong>{Math.round(workdayYear.elapsedPercentage)}%</strong><span>{labels.elapsed}</span></div>
            </div>
            <div className="legend" aria-hidden="true">
              <span><i className="elapsed-dot" />{labels.elapsed} <b>{workdayYear.elapsedWorkdays}</b></span>
              <span><i className="remaining-dot" />{labels.remaining} <b>{workdayYear.remainingWorkdays}</b></span>
            </div>
          </div>
        </article>

        <article className="calculation-panel calculation-wide" aria-labelledby="calculation-title">
          <div>
            <p className="eyebrow">{labels.workdays}</p>
            <h2 id="calculation-title">{labels.breakdown}</h2>
          </div>
          <dl>
            <div><dt>{labels.weekdays}</dt><dd>{workdays.weekdaysRemaining}</dd></div>
            <div>
              <dt>
                <span className="holiday-detail">
                  <button className="holiday-trigger" type="button" aria-describedby="holiday-tooltip">
                    {labels.holidays}<Info size={14} aria-hidden="true" />
                  </button>
                  <span className="holiday-tooltip" id="holiday-tooltip" role="tooltip">
                    <strong>{labels.subtractedHolidays}</strong>
                    {subtractedHolidays.length === 0 ? <span>{labels.noSubtractedHolidays}</span> : subtractedHolidays.map((holiday) => (
                      <span key={holiday.id}>{language === 'de' ? holiday.nameDe : holiday.nameEn} · {formatDate(holiday.date, language)}</span>
                    ))}
                  </span>
                </span>
              </dt>
              <dd>-{workdays.publicHolidaysExcluded}</dd>
            </div>
            <div><dt>{labels.companyHolidays}</dt><dd>-{workdays.companyHolidaysExcluded}</dd></div>
            <div><dt>{labels.leaveDays}</dt><dd>-{workdays.personalDaysExcluded}</dd></div>
            <div className="net"><dt>{labels.netWorkdays}</dt><dd>{workdays.workdaysRemaining}</dd></div>
          </dl>
        </article>
      </section>

      <section className="leave-section" aria-labelledby="leave-title">
        <div className="section-heading">
          <div><p className="eyebrow">{labels.leaveHint}</p><h2 id="leave-title">{labels.leaveTitle}</h2></div>
        </div>
        <form className="leave-form" onSubmit={handleAddLeave}>
          <label>{labels.start}<input type="date" value={start} onChange={(event) => setStart(event.target.value as IsoDate)} required /></label>
          <label>{labels.end}<input type="date" value={end} onChange={(event) => setEnd(event.target.value as IsoDate)} required /></label>
          <label className="label-field">{labels.label}<input type="text" value={label} maxLength={80} placeholder={labels.labelPlaceholder} onChange={(event) => setLabel(event.target.value)} /></label>
          <button className="add-button" type="submit"><Plus size={18} aria-hidden="true" />{labels.addLeave}</button>
          {formError && <p className="form-error" role="alert">{formError}</p>}
        </form>
        <div className="leave-list">
          {data.leaveRecords.length === 0 ? <p className="empty-state">{labels.noLeave}</p> : data.leaveRecords.map((leave) => (
            <article className="leave-entry" key={leave.id}>
              <div><strong>{leave.label || labels.leaveTitle}</strong><span>{formatDate(leave.start, language)} <ChevronRight size={14} aria-hidden="true" /> {formatDate(leave.end, language)}</span></div>
              <button className="icon-button" type="button" onClick={() => requestDelete(leave, 'leave')} aria-label={`${labels.remove}: ${leave.label || leave.start}`} title={labels.remove}><Trash2 size={18} aria-hidden="true" /></button>
            </article>
          ))}
        </div>
      </section>

      <section className="leave-section" aria-labelledby="company-holiday-title">
        <div className="section-heading">
          <div><p className="eyebrow">{labels.companyHolidayHint}</p><h2 id="company-holiday-title">{labels.companyHolidayTitle}</h2></div>
        </div>
        <form className="leave-form" onSubmit={handleAddCompanyHoliday}>
          <label>{labels.start}<input type="date" value={companyStart} onChange={(event) => setCompanyStart(event.target.value as IsoDate)} required /></label>
          <label>{labels.end}<input type="date" value={companyEnd} onChange={(event) => setCompanyEnd(event.target.value as IsoDate)} required /></label>
          <label className="label-field">{labels.companyHolidayLabel}<input type="text" value={companyLabel} maxLength={80} placeholder={labels.companyHolidayPlaceholder} onChange={(event) => setCompanyLabel(event.target.value)} /></label>
          <button className="add-button" type="submit"><Plus size={18} aria-hidden="true" />{labels.addCompanyHoliday}</button>
          {companyFormError && <p className="form-error" role="alert">{companyFormError}</p>}
        </form>
        <div className="leave-list">
          {data.companyHolidayRecords.length === 0 ? <p className="empty-state">{labels.noCompanyHolidays}</p> : data.companyHolidayRecords.map((holiday) => (
            <article className="leave-entry" key={holiday.id}>
              <div><strong>{holiday.label || labels.companyHolidayTitle}</strong><span>{formatDate(holiday.start, language)} <ChevronRight size={14} aria-hidden="true" /> {formatDate(holiday.end, language)}</span></div>
              <button className="icon-button" type="button" onClick={() => requestDelete(holiday, 'company')} aria-label={`${labels.remove}: ${holiday.label || holiday.start}`} title={labels.remove}><Trash2 size={18} aria-hidden="true" /></button>
            </article>
          ))}
        </div>
      </section>

      <p className="screen-reader-only" aria-live="polite">{labels.workdays}: {workdays.workdaysRemaining}. {labels.calendarDays}: {year.remainingDays}.</p>

      {pendingDelete && (
        <div className="dialog-backdrop" role="presentation">
          <section className="confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-text">
            <h2 id="confirm-title">{labels.confirmTitle}</h2>
            <p id="confirm-text">{labels.confirmText}</p>
            <div><button type="button" onClick={() => setPendingDelete(null)}>{labels.cancel}</button><button type="button" className="danger-button" ref={deleteButton} onClick={confirmDelete}>{labels.confirm}</button></div>
          </section>
        </div>
      )}
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<App />);