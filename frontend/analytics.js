/**
 * Analytics page logic: fills the dashboard numbers and the busy-hours heatmap
 * for the selected time range.
 */
(function () {
  'use strict';

  const $ = id => document.getElementById(id);

  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const hours = ['6a', '7a', '8a', '9a', '10a', '11a', '12p', '1p', '2p', '3p', '4p', '5p', '6p', '7p', '8p', '9p'];

  // ---------- Data for each time range ----------
  // heatmap: one row per day (Mon-Sun), one number (0-4) per hour (6a-9p); higher = busier
  // outcomes: how many calls ended in each result
  // tools: tool-call statistics
  const datasets = {
    '7d': {
      totalCalls: '128',
      completedTasks: '96',
      avgResponse: '1.4s',
      successRate: '87%',
      trendSub: 'Calls over time · busiest Thu 9–10 AM (8 calls)',
      heatmap: [
        [0, 1, 2, 4, 4, 2, 2, 3, 2, 2, 2, 2, 2, 1, 0, 0],
        [0, 1, 2, 4, 4, 2, 2, 3, 2, 2, 2, 2, 2, 1, 0, 0],
        [0, 1, 2, 4, 4, 2, 2, 3, 2, 2, 2, 2, 2, 1, 0, 0],
        [0, 1, 2, 4, 4, 2, 2, 3, 2, 2, 2, 2, 2, 1, 0, 0],
        [0, 1, 2, 4, 4, 2, 2, 3, 2, 2, 2, 2, 2, 1, 0, 0],
        [0, 0, 1, 3, 3, 2, 2, 2, 0, 0, 0, 0, 0, 0, 0, 0],
        [0, 0, 0, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0]
      ],
      outcomes: { bookings: 32, avail: 41, policy: 23, incomplete: 14 },
      tools: { calls: '214', rate: '96.7%', failed: '7', avgExec: '240ms' }
    },
    'today': {
      totalCalls: '22',
      completedTasks: '18',
      avgResponse: '1.2s',
      successRate: '91%',
      trendSub: 'Calls over time · busiest 11 AM–12 PM (4 calls)',
      heatmap: [
        [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        [0, 1, 2, 3, 3, 4, 2, 2, 1, 2, 1, 1, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
      ],
      outcomes: { bookings: 6, avail: 8, policy: 5, incomplete: 2 },
      tools: { calls: '39', rate: '97.4%', failed: '1', avgExec: '210ms' }
    },
    '30d': {
      totalCalls: '512',
      completedTasks: '394',
      avgResponse: '1.5s',
      successRate: '86%',
      trendSub: 'Calls over time · busiest Mon–Fri 9–11 AM',
      heatmap: [
        [1, 2, 3, 4, 4, 3, 2, 3, 3, 2, 2, 2, 1, 1, 0, 0],
        [1, 2, 3, 4, 4, 3, 3, 4, 3, 2, 2, 2, 2, 1, 0, 0],
        [1, 2, 3, 4, 4, 3, 2, 3, 2, 2, 2, 2, 1, 1, 0, 0],
        [1, 2, 3, 4, 4, 3, 3, 4, 3, 3, 2, 2, 2, 1, 0, 0],
        [1, 2, 2, 4, 4, 3, 2, 3, 2, 2, 2, 1, 1, 1, 0, 0],
        [0, 1, 2, 3, 3, 2, 2, 2, 1, 1, 0, 0, 0, 0, 0, 0],
        [0, 0, 1, 2, 2, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0]
      ],
      outcomes: { bookings: 134, avail: 162, policy: 98, incomplete: 54 },
      tools: { calls: '864', rate: '96.2%', failed: '33', avgExec: '252ms' }
    },
    'quarter': {
      totalCalls: '1,480',
      completedTasks: '1,154',
      avgResponse: '1.4s',
      successRate: '88%',
      trendSub: 'Calls over time · quarterly peak Mon–Thu mornings',
      heatmap: [
        [1, 2, 3, 4, 4, 3, 3, 4, 3, 3, 2, 2, 2, 1, 1, 0],
        [1, 2, 3, 4, 4, 4, 3, 4, 3, 3, 3, 2, 2, 1, 0, 0],
        [1, 2, 3, 4, 4, 3, 3, 3, 3, 2, 2, 2, 2, 1, 0, 0],
        [1, 2, 3, 4, 4, 4, 3, 4, 3, 3, 2, 2, 2, 1, 1, 0],
        [1, 2, 3, 4, 4, 3, 2, 3, 2, 2, 2, 2, 1, 1, 0, 0],
        [0, 1, 2, 3, 3, 2, 2, 2, 1, 1, 1, 0, 0, 0, 0, 0],
        [0, 0, 1, 2, 2, 2, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0]
      ],
      outcomes: { bookings: 392, avail: 474, policy: 288, incomplete: 142 },
      tools: { calls: '2,510', rate: '96.9%', failed: '78', avgExec: '238ms' }
    }
  };

  // ---------- Heatmap ----------
  function renderHeatmap(matrix) {
    $('callsHeatmapGrid').innerHTML = days.map((day, dayIndex) => {
      const row = matrix[dayIndex] || [];
      const cells = hours.map((hour, hourIndex) => {
        const level = row[hourIndex] ?? 0;
        const calls = level * 2;
        return `<div class="heatmap-cell lvl-${level}" title="${day} ${hour} · ${calls} call${calls === 1 ? '' : 's'}"></div>`;
      }).join('');
      return `
        <div class="heatmap-row">
          <span class="heatmap-day">${day}</span>
          <div class="heatmap-cells">${cells}</div>
        </div>
      `;
    }).join('');
  }

  // ---------- Call outcomes (bar list) ----------
  // data key -> element id prefix, e.g. bookings -> outBookingsCount / outBookingsPct / outBookingsBar
  const outcomeRows = {
    bookings: 'outBookings',
    avail: 'outAvail',
    policy: 'outPolicy',
    incomplete: 'outIncomplete'
  };

  function renderOutcomes(outcomes) {
    const counts = Object.values(outcomes);
    const total = counts.reduce((sum, n) => sum + n, 0);
    const biggest = Math.max(...counts);

    for (const key in outcomeRows) {
      const prefix = outcomeRows[key];
      $(prefix + 'Count').textContent = outcomes[key];
      $(prefix + 'Pct').textContent = `${Math.round((outcomes[key] / total) * 100)}%`;
      $(prefix + 'Bar').style.width = `${Math.round((outcomes[key] / biggest) * 100)}%`;
    }
  }

  // ---------- Whole dashboard ----------
  function renderRange(range) {
    const d = datasets[range] || datasets['7d'];

    $('valTotalCalls').textContent = d.totalCalls;
    $('valCompletedTasks').textContent = d.completedTasks;
    $('valAvgResponse').textContent = d.avgResponse;
    $('valSuccessRate').textContent = d.successRate;
    $('trendSubtitle').textContent = d.trendSub;

    renderHeatmap(d.heatmap);
    renderOutcomes(d.outcomes);

    $('toolCallsVal').textContent = d.tools.calls;
    $('toolSuccessRateVal').textContent = d.tools.rate;
    $('toolFailedVal').textContent = d.tools.failed;
    $('toolAvgExecVal').textContent = d.tools.avgExec;
  }

  // The page starts with only the heatmap drawn; everything else is already in the HTML.
  renderHeatmap(datasets['7d'].heatmap);

  $('timeframeSelect').addEventListener('change', event => renderRange(event.target.value));
})();
