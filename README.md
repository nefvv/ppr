# ppr

ppr visualizes the time remaining in the current year. It is a local web application for a user located in Bavaria, Germany.

## Product Goal

At a glance, show how much of the year has passed and how much time remains, using clear numbers and visual progress charts. Make the user's remaining working time more accurate by accounting for Bavarian public holidays and personally entered days off.

## Core Requirements

### Current-year countdown

- Determine the current local date and the current calendar year automatically.
- Use the `Europe/Berlin` local date for all calculations; the calendar day changes at local midnight.
- Count the current date as remaining. Calendar days remaining is the inclusive interval from today through December 31; elapsed calendar days are the interval from January 1 through yesterday.
- Enforce the invariant `elapsed calendar days + remaining calendar days = days in year` (365 or 366), and derive the chart values and percentages from these same counts.
- Display the number of calendar days remaining, elapsed, and total days in the year.
- Calculate and display the percentage of the year elapsed and remaining.
- Define "days until a holiday" as the difference between its local date and today: a holiday occurring today is 0 days away.
- Refresh calculations after local midnight, on application activation, and when the operating-system clock or time zone changes.

### Workday countdown

- Treat Monday through Friday as standard workdays.
- Exclude weekends.
- Exclude statutory public holidays observed in Bavaria, Germany.
- Count a qualifying workday in the inclusive interval from today through December 31. A personal day entered for today is therefore valid and affects today's total when today is otherwise a qualifying workday.
- Let the user add, edit, and remove individual personal days and inclusive date ranges, each with an optional label.
- Let the user add, edit, and remove company-wide holidays as individual dates or inclusive date ranges, each with an optional label.
- Immediately recalculate the remaining workday count after a personal day off changes.
- Keep company-wide holidays separate from personal days in storage and in the dashboard. When exclusions overlap, apply public holidays first, company-wide holidays second, and personal days last so no date is subtracted twice.
- Do not double-subtract a personal day that is already a weekend or public holiday.
- Preserve all valid, overlapping leave records and their labels. Calculations use a de-duplicated set of excluded dates, so an overlap never reduces the total twice.
- Reject invalid dates and ranges before saving. Retain entries for past and future years. Treat overlapping or duplicate personal-day dates as one exclusion rather than subtracting them repeatedly.
- Show a clear breakdown: weekdays remaining, public holidays excluded, company-wide holidays excluded, personal days off excluded, and net workdays remaining.

### Next holiday

- Show the next upcoming Bavarian public holiday, including its date and the number of calendar days until it.
- If there are no remaining public holidays in the current year, indicate the first relevant holiday in the next year.
- Label holidays whose observance differs by Bavarian region or municipality rather than silently treating them as universal.

### Visualizations

- Display the annual progress as a pie or doughnut chart showing elapsed versus remaining calendar days.
- Include an accessible textual equivalent for every chart: counts, labels, and percentages.
- Use consistent color meanings throughout the application, especially for elapsed, remaining, non-working, and personal leave days.

## Bavarian Holiday Rules

- Include Bavaria-wide German public holidays, including movable feasts calculated from Easter.
- The first-release ruleset includes New Year's Day, Epiphany, Good Friday, Easter Monday, Labour Day, Ascension Day, Whit Monday, Corpus Christi, German Unity Day, All Saints' Day, Christmas Day, and Boxing Day.
- The first release uses Bavaria-wide holidays only. It does not subtract Assumption Day or Augsburg's Peace Festival because their observance is municipality-specific.
- Do not show municipality-specific holidays as an applicable next holiday in the first release.
- Municipality selection and regional holiday support are deferred. When introduced, an official municipality list must map a confidently matched municipality to Assumption Day eligibility and identify Augsburg for Peace Festival; an unknown match must fall back to Bavaria-wide holidays only and notify the user.
- Keep holiday definitions and regional applicability in a testable data module, separate from UI code.
- Calculate holiday dates rather than relying solely on a static list, so future years remain correct.
- Maintain a bundled, versioned holiday-rules dataset verified against the Bavarian Public Holidays Act (`Feiertagsgesetz`) and official Bavarian government holiday publications. Record the source URL, verification date, and dataset version in the release materials.
- Deliver rule corrections in application updates. Historic views use the rules bundled with their installed application version, with the dataset version displayed in diagnostics/export metadata for reproducibility.

## User Experience Requirements

- Provide a single, focused dashboard as the first screen with calendar days remaining, workdays remaining, next holiday, and yearly progress.
- Make personal day management fast: date picker, optional label, list of saved entries, edit/delete actions, and confirmation before deletion.
- Keep the interface sleek, modern, responsive, and optimized for repeated daily use rather than as a marketing page.
- Support keyboard navigation, visible focus states, semantic labels, and sufficient color contrast.
- Never rely on color alone to distinguish a status. Give charts textual labels and values, and announce meaningful refreshed dashboard values to screen readers without interrupting ongoing interaction.
- Return focus to the invoking control when a delete-confirmation dialog closes, and move focus into that dialog when it opens.
- Provide German and English UI. Use the German locale and `Europe/Berlin` time zone by default, with German date formatting.
- Persist the selected UI language in local settings. The first launch always starts in German; English is selected explicitly in Settings.
- Ensure values remain legible at browser zoom levels of at least 125% and 200%.

## Data, Privacy, and Reliability

- Store personal days and application settings in browser-local storage on the device.
- Do not require an account, network connection, or cloud synchronization for core use.
- Make saved data resilient to invalid, overlapping, and duplicate dates.
- Export user-entered days, company-wide holidays, and settings as a documented, versioned JSON schema. Dates use the time-zone-independent `YYYY-MM-DD` format. The schema includes a version, settings, leave ranges, company-holiday ranges, labels, and holiday-rules version.
- On import, validate the full file before changing local data. Offer Merge and Replace modes; Merge de-duplicates date exclusions, and Replace makes an automatic local backup before replacing data. Report invalid fields and leave existing data unchanged when validation fails.
- Before a Replace import, download a timestamped JSON backup to the user's chosen download location. Retain the ten newest browser-managed backups when storage capacity permits, and restore a backup through the normal Import flow.
- Use a controllable clock or current-date parameter in all calculation code so automated tests never depend on machine time.
- Apply a Content Security Policy, bundle core resources, validate all imported data, and load no remote content or CDN assets. The app must operate without an account or network service after it is served locally.

## Technical Direction

- Build as a browser application served locally during development and deployable as a static website.
- Use TypeScript, React, and Vite. Run the development server with `npm run dev`, then open the localhost URL shown in the terminal.
- Keep calculation logic framework-independent to allow comprehensive unit testing.
- Use the bundled in-project holiday ruleset described above; third-party date libraries may support date arithmetic but may not replace the verified holiday data.
- Add automated unit tests for date calculations, inclusive current-day behavior, weekends, applicable public holidays, personal days and ranges, year boundaries, leap years, and duplicate/overlapping exclusions.
- Include deterministic tests for Europe/Berlin local midnight, New Year's rollover, leap day, DST changes, application activation, and operating-system clock changes while the application is running.
- Add end-to-end UI tests for adding, editing, and deleting a personal day and seeing the dashboard update.
- Support current Chrome, Microsoft Edge, and Firefox browsers. Offline installation as a Progressive Web App and production hosting policy are deferred release decisions.

## Docker

Build and run the application as a local container. The image contains the built app and a small Node server (`server/index.ts`) that replaces what Vercel provides: HTTP Basic Auth in front of everything (as in `middleware.ts`), static hosting, and `/api/data`. It runs as the unprivileged `node` user on port 3000 and refuses to start without credentials.

```sh
printf 'BASIC_AUTH_USER=me\nBASIC_AUTH_PASS=change-me\n' > ppr.env && chmod 600 ppr.env
docker build --tag ppr:local .
docker run --detach --name ppr-web --read-only --cap-drop ALL --security-opt no-new-privileges:true \
  --tmpfs /tmp --env-file ppr.env --volume ppr-data:/data --publish 127.0.0.1:6789:3000 ppr:local
```

Open `http://localhost:6789/`. Stop the container with `docker stop ppr-web`.

Sync storage is chosen at runtime by `api/_storage.ts`: with `BLOB_READ_WRITE_TOKEN` set it uses Vercel Blob (as on Vercel), otherwise it stores `ppr-data.json` under `STORAGE_DIR` (default `/data`), written atomically via a temp file and rename. Other variables: `STATIC_DIR` (default `/app/dist`) and `PORT` (default `3000`). `GET /healthz` returns `ok` without authentication for container health checks.

## Suggested Enhancements

- Monthly and quarterly progress views alongside the annual view.
- Optional custom working week, for example a four-day week or part-time schedule.
- Configurable recurring personal days off and company shutdown periods.
- A compact tray mode that keeps the countdown available without an open window.
- Windows notifications for the next holiday and monthly milestones, with explicit opt-in.
- A history view comparing remaining workdays at the same point across years.
- Optional ICS calendar import to avoid entering leave manually; it must remain opt-in and local.
- A configurable fiscal-year or custom-countdown mode, kept separate from the default calendar-year experience.

## Decisions Needed Before Implementation

- Decide whether half-days, part-time schedules, and company-specific holidays belong in the first release.
- Decide whether a future release needs Progressive Web App installation, a hosted deployment, browser sync, or a companion desktop package.
- Decide when municipality-specific holidays should be implemented after the Bavaria-wide first release.

## Acceptance Criteria for the First Release

- On any date, the dashboard shows correct calendar days remaining through the next New Year's Day.
- Today is included in the remaining calendar and workday intervals; elapsed plus remaining calendar days always equals the length of the year, and chart values use those exact counts.
- The workday total correctly excludes weekends, applicable Bavarian public holidays, valid company-wide holidays, and personal days off without double counting.
- Changing a personal day updates the displayed workday total without restarting the app.
- The next upcoming applicable holiday and its countdown are correct across the end of a year.
- The chart totals and percentages match the displayed day counts.
- Imports are validated, preserve existing data on failure, and handle Merge/Replace and backup behavior as specified.
- Screen readers can distinguish all displayed statuses and use the personal-day delete dialog with correct focus behavior.
- The application runs locally in a supported web browser at `localhost`, with all core behavior working without a backend service.