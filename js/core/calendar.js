// 1F. DAILY CALENDAR — the best score of every daily challenge so far.
    // ----------------------------------------------------------------------------
    // Any past day can be played again: same route, same effect. Only scores set on
    // the day itself are saved (progress.js), so replaying never changes the calendar.
    const FIRST_DAILY_DAY = Date.UTC(2026, 11, 20); // the first daily challenge

    let calendarMonthStart = 0; // the month on screen, as the UTC time it begins
    let calendarSeed = '';      // the picked day, DD/MM/YYYY

    function isCalendarOpen() {
      return !document.getElementById('calendarOverlay').classList.contains('hidden');
    }

    function calendarDateText(time, options) {
      return new Date(time).toLocaleDateString(isFrench() ? 'fr-FR' : 'en-GB', { ...options, timeZone: 'UTC' });
    }

    // The start of the month `offset` months away from the one that contains `time`.
    function monthStart(time, offset = 0) {
      const date = new Date(time);
      return Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + offset, 1);
    }

    function openCalendar() {
      calendarSeed = getDailyChallengeSeed();
      calendarMonthStart = monthStart(Date.now());
      renderCalendar();
      showMenuScreen('calendarOverlay', 'calendarHint', 'calendarTitle');
    }

    function closeCalendar() {
      hideMenuScreen('calendarOverlay', 'calendarBtn');
    }

    function showCalendarMonth(offset) {
      calendarMonthStart = monthStart(calendarMonthStart, offset);
      renderCalendar();
    }

    function renderCalendar() {
      const now = Date.now();
      document.getElementById('calendarMonth').textContent =
        calendarDateText(calendarMonthStart, { month: 'long', year: 'numeric' });
      document.getElementById('calendarPrevBtn').disabled = calendarMonthStart <= FIRST_DAILY_DAY;
      document.getElementById('calendarNextBtn').disabled = monthStart(calendarMonthStart, 1) > now;
      for (let i = 0; i < 7; i++) {
        // 1 January 2024 was a Monday.
        document.getElementById(`calendarWeekday${i}`).textContent =
          calendarDateText(Date.UTC(2024, 0, 1 + i), { weekday: 'short' });
      }

      const daysInMonth = new Date(monthStart(calendarMonthStart, 1) - 1).getUTCDate();
      for (let day = 1; day <= 31; day++) {
        const button = document.getElementById(`calendarDay${day}`);
        button.classList.toggle('hidden', day > daysInMonth);
        if (day > daysInMonth) continue;
        const time = calendarMonthStart + (day - 1) * 24 * 60 * 60 * 1000;
        const playable = time >= FIRST_DAILY_DAY && time <= now;
        renderCalendarCell(button, getDailyChallengeSeed(new Date(time)), day, playable);
        // Weeks start on Monday; the first day pushes the rest into place.
        if (day === 1) button.style.gridColumnStart = String((new Date(time).getUTCDay() + 6) % 7 + 1);
      }

      const allTime = document.getElementById('calendarAllTime');
      allTime.classList.toggle('hidden', !bestScores.daily);
      allTime.textContent = tr('calendar.allTime', { score: formatScore(bestScores.daily) });
      renderCalendarDay();
    }

    // Days still to come show only their number, so their effect stays a surprise.
    function renderCalendarCell(button, seed, day, playable) {
      const effect = playable && dailyEffectId(seed);
      const best = playable && getDailyBest(seed);
      button.disabled = !playable;
      button.textContent = [
        day,
        effect ? RUN_EFFECT_BY_ID[effect].icon : '',
        best ? Number(best.score).toLocaleString(isFrench() ? 'fr-FR' : 'en-US', { notation: 'compact', maximumSignificantDigits: 3 }) : ''
      ].join('\n');
      const label = [
        seed,
        effect && effectLabel(effect),
        best && tr('victory.statBest.daily') + ' ' + formatScore(best.score)
      ];
      button.ariaLabel = label.filter(Boolean).join(', ');
      button.ariaPressed = String(seed === calendarSeed);
      button.classList.toggle('is-today', seed === getDailyChallengeSeed());
      button.classList.toggle('is-played', Boolean(best));
      button.classList.toggle('is-selected', seed === calendarSeed);
    }

    // The picked day in words. Also called when the difficulty changes, because
    // Midnight cancels some effects.
    function renderCalendarDay() {
      const isToday = calendarSeed === getDailyChallengeSeed();
      const effect = dailyEffectId(calendarSeed);
      const best = getDailyBest(calendarSeed);
      document.getElementById('calendarDate').textContent =
        tr(isToday ? 'calendar.today' : 'calendar.day', { date: calendarSeed });
      renderEffectList('calendarEffect', effect ? [effect] : [], false);
      document.getElementById('calendarScore').textContent = best
        ? tr('calendar.best', {
          score: formatScore(best.score),
          difficulty: getDifficultyName(gameLogic.getDifficulty(best.difficulty))
        })
        : tr('calendar.noBest');
      document.getElementById('calendarPastHint').classList.toggle('hidden', isToday);
    }

    function pickCalendarDay(day) {
      calendarSeed = getDailyChallengeSeed(new Date(calendarMonthStart + (day - 1) * 24 * 60 * 60 * 1000));
      renderCalendar();
    }

    function playCalendarDay() {
      closeCalendar();
      startRun({ mode: 'seeded', seed: calendarSeed, daily: true });
    }

    document.getElementById('calendarBtn').addEventListener('click', openCalendar);
    document.getElementById('calendarCloseBtn').addEventListener('click', closeCalendar);
    document.getElementById('calendarPlayBtn').addEventListener('click', playCalendarDay);
    document.getElementById('calendarPrevBtn').addEventListener('click', () => showCalendarMonth(-1));
    document.getElementById('calendarNextBtn').addEventListener('click', () => showCalendarMonth(1));
    for (let day = 1; day <= 31; day++) {
      document.getElementById(`calendarDay${day}`).addEventListener('click', () => pickCalendarDay(day));
    }
