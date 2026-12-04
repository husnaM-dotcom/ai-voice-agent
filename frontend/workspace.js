/**
 * Car Rental AI Voice Agent - Workspace page logic
 * Plain vanilla JavaScript.
 *
 * Exposes window.CarRentalAgent so a real backend (FastAPI / Pipecat)
 * can push call state, transcript lines, activity events and booking details.
 */
(function () {
  'use strict';

  // ---------- State ----------
  const emptyBooking = () => ({
    customerName: null,
    carCategory: null,
    pickupDate: null,
    returnDate: null,
    rentalDuration: null,
    estimatedPrice: null,
    status: 'pending' // 'pending' | 'in-progress' | 'confirmed'
  });

  const state = {
    callState: 'ready', // 'disconnected' | 'ready' | 'connecting' | 'live' | 'ended'
    agentMode: 'standby', // 'standby' | 'listening' | 'thinking' | 'speaking'
    callDurationSeconds: 0,
    timerInterval: null,
    transcriptItems: [],
    activityItems: [],
    toolExecutionCount: 0,
    isMuted: false,
    isOnHold: false,
    booking: emptyBooking()
  };

  // ---------- Page elements ----------
  const $ = id => document.getElementById(id);

  const dom = {
    statConversationTurns: $('statConversationTurns'),
    statToolExecutions: $('statToolExecutions'),
    statCallDuration: $('statCallDuration'),
    statCallStatusPill: $('statCallStatusPill'),
    statResponseLatency: $('statResponseLatency'),

    voiceStageCard: document.querySelector('.voice-stage-card'),
    preCallView: $('voicePreCallView'),
    activeCallView: $('voiceActiveCallView'),
    callStatusBadge: $('callStatusBadge'),
    callStatusText: $('callStatusText'),
    agentModeBadge: $('agentModeBadge'),
    agentModeText: $('agentModeText'),
    voiceStageNotice: $('voiceStageNotice'),
    bannerCallClock: $('bannerCallClock'),
    liveAudioPill: $('liveAudioPill'),

    btnStartCall: $('btnStartCall'),
    btnEndCall: $('btnEndCall'),
    btnToggleMute: $('btnToggleMute'),
    btnToggleHold: $('btnToggleHold'),
    btnClearTranscript: $('btnClearTranscript'),

    transcriptList: $('transcriptList'),
    activityFeedList: $('activityFeedList'),
    feedPulseIndicator: $('feedPulseIndicator'),

    bookingStatusBadge: $('bookingStatusBadge'),
    bookingStatusLabel: $('bookingStatusLabel'),
    bookingFields: {
      customerName: $('valCustomerName'),
      carCategory: $('valCarCategory'),
      pickupDate: $('valPickupDate'),
      returnDate: $('valReturnDate'),
      rentalDuration: $('valRentalDuration'),
      estimatedPrice: $('valEstimatedPrice')
    }
  };

  // ---------- Small helpers ----------
  function formatTime() {
    return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }

  function formatShortTime() {
    return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  function formatDuration(totalSeconds) {
    const mins = Math.floor(totalSeconds / 60).toString().padStart(2, '0');
    const secs = (totalSeconds % 60).toString().padStart(2, '0');
    return `${mins}:${secs}`;
  }

  function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  // Show the "ready to call" view (true) or the "call in progress" view (false)
  function showPreCallView(show) {
    dom.preCallView.hidden = !show;
    dom.activeCallView.hidden = show;
  }

  // ---------- Call state ----------
  function setCallState(newState) {
    state.callState = newState;

    dom.voiceStageCard.classList.remove(
      'state-ready', 'state-connecting', 'state-listening',
      'state-thinking', 'state-speaking', 'state-ended'
    );
    dom.callStatusBadge.className = 'badge-status';

    if (newState === 'ready' || newState === 'disconnected') {
      showPreCallView(true);
      dom.callStatusBadge.classList.add('status-ready');
      dom.callStatusText.textContent = 'Ready';
      dom.voiceStageCard.classList.add('state-ready');
      dom.btnStartCall.disabled = false;
      dom.btnEndCall.disabled = true;
      dom.bannerCallClock.textContent = '00:00';
      dom.liveAudioPill.style.display = 'none';
      dom.feedPulseIndicator.classList.remove('active');
      setAgentMode('standby');
      dom.voiceStageNotice.innerHTML = 'Press <strong>Start Call</strong> to initiate an AI voice session';
      stopDurationTimer();

    } else if (newState === 'connecting') {
      showPreCallView(false);
      dom.callStatusBadge.classList.add('status-connecting');
      dom.callStatusText.textContent = 'Connecting';
      dom.voiceStageCard.classList.add('state-connecting');
      dom.btnStartCall.disabled = true;
      dom.btnEndCall.disabled = false;
      setAgentMode('standby');
      dom.voiceStageNotice.textContent = 'Establishing secure WebRTC audio connection...';

    } else if (newState === 'live') {
      showPreCallView(false);
      dom.callStatusBadge.classList.add('status-live');
      dom.callStatusText.textContent = 'Live';
      dom.btnStartCall.disabled = true;
      dom.btnEndCall.disabled = false;
      dom.liveAudioPill.style.display = 'inline-flex';
      dom.feedPulseIndicator.classList.add('active');
      startDurationTimer();
      setAgentMode('listening');

    } else if (newState === 'ended') {
      showPreCallView(true);
      dom.callStatusBadge.classList.add('status-ended');
      dom.callStatusText.textContent = 'Ended';
      dom.voiceStageCard.classList.add('state-ended');
      dom.btnStartCall.disabled = false;
      dom.btnEndCall.disabled = true;
      dom.liveAudioPill.style.display = 'none';
      dom.feedPulseIndicator.classList.remove('active');
      setAgentMode('standby');
      dom.voiceStageNotice.innerHTML = 'Call ended. Session summary recorded.';
      stopDurationTimer();
    }
  }

  // ---------- Agent mode (what the AI is doing during a live call) ----------
  const agentModes = {
    listening: { label: 'Listening', notice: 'Agent listening...' },
    thinking: { label: 'Thinking', notice: 'Processing request & querying fleet database...' },
    speaking: { label: 'Speaking', notice: 'Agent responding...' },
    standby: { label: 'Standby', notice: 'Call active' }
  };

  function setAgentMode(mode) {
    state.agentMode = mode;

    dom.voiceStageCard.classList.remove('state-listening', 'state-thinking', 'state-speaking');
    dom.agentModeBadge.className = 'agent-mode-badge';

    // Outside a live call the agent is always on standby
    if (state.callState !== 'live') {
      dom.agentModeText.textContent = 'Standby';
      return;
    }

    const info = agentModes[mode] || agentModes.standby;
    if (info !== agentModes.standby) {
      dom.voiceStageCard.classList.add('state-' + mode);
      dom.agentModeBadge.classList.add('mode-' + mode);
    }
    dom.agentModeText.textContent = info.label;
    dom.voiceStageNotice.textContent = info.notice;
  }

  // ---------- Call timer ----------
  function startDurationTimer() {
    stopDurationTimer();
    state.callDurationSeconds = 0;
    dom.bannerCallClock.textContent = '00:00';
    dom.statCallDuration.textContent = '00:00';
    dom.statCallStatusPill.textContent = 'Live';

    state.timerInterval = setInterval(() => {
      state.callDurationSeconds += 1;
      const formatted = formatDuration(state.callDurationSeconds);
      dom.bannerCallClock.textContent = formatted;
      dom.statCallDuration.textContent = formatted;
    }, 1000);
  }

  function stopDurationTimer() {
    clearInterval(state.timerInterval);
    state.timerInterval = null;
    dom.statCallStatusPill.textContent = 'Ready';
  }

  // ---------- Transcript ----------
  function addTranscriptMessage({ sender, text, timestamp }) {
    if (!text) return;

    // Prevent duplicate consecutive messages
    const lastMessage = state.transcriptItems.at(-1);

    if (
      lastMessage &&
      lastMessage.sender === sender &&
      lastMessage.text.trim() === text.trim() &&
      Date.now() - lastMessage.receivedAt < 3000
    ) {
      return;
    }

    // First message replaces the "No conversation active" placeholder
    const placeholder = $('transcriptEmptyState');
    if (placeholder) placeholder.remove();
    dom.btnClearTranscript.style.display = 'inline-flex';

    const time = timestamp || formatShortTime();
    const isCustomer = sender === 'customer';

    const entry = document.createElement('div');
    entry.className = `transcript-entry ${isCustomer ? 'customer' : 'agent'}`;
    entry.innerHTML = `
      <div class="entry-meta">
        <span class="entry-sender">${isCustomer ? 'Customer' : 'Agent'}</span>
        <span class="entry-timestamp">${escapeHtml(time)}</span>
      </div>
      <div class="entry-bubble">${escapeHtml(text)}</div>
    `;

    dom.transcriptList.appendChild(entry);
    state.transcriptItems.push({ sender, text, timestamp: time, receivedAt: Date.now() });
    dom.statConversationTurns.textContent = state.transcriptItems.length.toString();
    dom.transcriptList.scrollTop = dom.transcriptList.scrollHeight; // keep newest line visible
  }


  

  function appendAgentTranscriptChunk(chunk) {
    if (!chunk) return;

    const lastMessage = state.transcriptItems.at(-1);

    if (!lastMessage || lastMessage.sender !== 'agent') {
      addTranscriptMessage({
        sender: 'agent',
        text: chunk
      });
      return;
    }

    lastMessage.text += chunk;
    lastMessage.receivedAt = Date.now();

    const bubble = dom.transcriptList.lastElementChild
      ?.querySelector('.entry-bubble');

    if (bubble) {
      bubble.textContent = lastMessage.text;
    }
  }

  function clearTranscript() {
    state.transcriptItems = [];
    dom.transcriptList.innerHTML = `
      <div class="transcript-empty-state" id="transcriptEmptyState">
        <div class="empty-icon-circle">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
          </svg>
        </div>
        <div class="empty-state-title">No conversation active</div>
        <div class="empty-state-text">Customer and agent spoken dialogue will stream here in real time once a call connects.</div>
      </div>
    `;
    dom.statConversationTurns.textContent = '0';
    dom.btnClearTranscript.style.display = 'none';
  }

  // ---------- Live activity feed ----------
  // Inner shapes of the little icon shown next to each event
  const activityIcons = {
    normal: '<circle cx="12" cy="12" r="9"></circle>',
    success: '<polyline points="20 6 9 17 4 12"></polyline>',
    working: `
          <line x1="12" y1="2" x2="12" y2="6"></line>
          <line x1="12" y1="18" x2="12" y2="22"></line>
          <line x1="4.93" y1="4.93" x2="7.76" y2="7.76"></line>
          <line x1="16.24" y1="16.24" x2="19.07" y2="19.07"></line>
        `
  };

  function addActivityEvent({ title, detail = '', status = 'normal', timestamp }) {
    if (!title) return;

    const placeholder = $('activityEmptyState');
    if (placeholder) placeholder.remove();

    const time = timestamp || formatTime();

    const toolLabels = {
      availability_tool: 'Checking vehicle availability',
      pricing_tool: 'Calculating rental price',
      save_booking_details: 'Updating booking details',
      confirm_booking: 'Confirming booking',
      booking_tool: 'Creating booking'
    };

    if (detail.startsWith('Backend tool execution:')) {
      const toolName = detail.replace('Backend tool execution: ', '').trim();
      title = toolLabels[toolName] || title;
    }
    const icon = activityIcons[status] || activityIcons.normal;

    const item = document.createElement('div');
    item.className = 'activity-item';
    item.innerHTML = `
      <div class="activity-icon status-${status}">
        <svg viewBox="0 0 24 24" fill="none" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">${icon}</svg>
      </div>
      <div class="activity-content">
        <div class="activity-title">${escapeHtml(title)}</div>
        ${detail ? `<div class="activity-detail">${escapeHtml(detail)}</div>` : ''}
        <div class="activity-time">${escapeHtml(time)}</div>
      </div>
    `;

    dom.activityFeedList.appendChild(item);
    state.activityItems.push({ title, detail, status, timestamp: time });

    if (detail.startsWith('Backend tool execution:') || title.includes('tool')) {
      state.toolExecutionCount++;
      dom.statToolExecutions.textContent = state.toolExecutionCount.toString();
    }
    dom.activityFeedList.scrollTop = dom.activityFeedList.scrollHeight;
  }

  function clearActivityFeed() {
    state.activityItems = [];
    dom.activityFeedList.innerHTML = `
      <div class="activity-empty-state" id="activityEmptyState">
        <div class="empty-icon-circle small">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
            <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline>
          </svg>
        </div>
        <div class="empty-state-title">No events recorded</div>
        <div class="empty-state-text">Agent action log and tool execution timestamps will display here.</div>
      </div>
    `;
    state.toolExecutionCount = 0;
    dom.statToolExecutions.textContent = '0';
  }

  function updateResponseLatency(latency) {
    if (dom.statResponseLatency) {
      dom.statResponseLatency.innerHTML =
        `${latency}<span class="metric-unit">ms</span>`;
    }
  }

  // ---------- Booking details ----------
  const bookingStatuses = {
    confirmed: { cssClass: 'confirmed', label: 'Confirmed' },
    'in-progress': { cssClass: 'in-progress', label: 'In Progress' }
  };

  function renderField(element, value) {
    const hasValue = value !== null && value !== undefined && value !== '';
    element.classList.toggle('empty', !hasValue);
    if (hasValue) {
      element.textContent = value;
    } else {
      element.innerHTML = '<span class="placeholder-text">—</span>';
    }
  }

  function updateBookingDetails(changes = {}) {
    Object.assign(state.booking, changes);

    for (const name in dom.bookingFields) {
      renderField(dom.bookingFields[name], state.booking[name]);
    }

    const status = bookingStatuses[state.booking.status];
    dom.bookingStatusBadge.className = 'booking-status-badge';
    if (status) dom.bookingStatusBadge.classList.add(status.cssClass);
    dom.bookingStatusLabel.textContent = status ? status.label : 'Pending';
  }

  function resetBookingDetails() {
    state.booking = emptyBooking();
    updateBookingDetails();
  }

  // ---------- Live voice call ----------

  async function handleStartCall() {
    clearTranscript();
    clearActivityFeed();
    resetBookingDetails();

    setCallState('connecting');

    addActivityEvent({
      title: 'Connecting to voice gateway',
      detail: 'Opening WebSocket connection to the Pipecat backend',
      status: 'working'
    });

    try {
      await window.VoiceClient.connect();
    } catch (error) {
      console.error('Voice connection failed:', error);

      addActivityEvent({
        title: 'Connection failed',
        detail: error.message || 'Could not connect to the voice backend',
        status: 'error'
      });

      setCallState('ready');
    }
  }

  async function handleEndCall() {
    try {
      await window.VoiceClient.disconnect();
    } catch (error) {
      console.error('Error disconnecting:', error);
    }

    setCallState('ended');
  }

  // ---------- Buttons ----------
  // Mute / Hold: dark button while switched on, label changes
  function setUpToggleButton(button, stateKey, labelOn, labelOff) {
    button.addEventListener('click', () => {
      state[stateKey] = !state[stateKey];
      button.style.backgroundColor = state[stateKey] ? '#18181b' : '';
      button.style.color = state[stateKey] ? '#ffffff' : '';
      button.querySelector('span').textContent = state[stateKey] ? labelOn : labelOff;
    });
  }

  function setUpButtons() {
    dom.btnStartCall.addEventListener('click', handleStartCall);
    dom.btnEndCall.addEventListener('click', handleEndCall);
    dom.btnClearTranscript.addEventListener('click', clearTranscript);
    setUpToggleButton(dom.btnToggleMute, 'isMuted', 'Muted', 'Mute');
    setUpToggleButton(dom.btnToggleHold, 'isOnHold', 'On Hold', 'Hold');
  }

  // ---------- Public API for a real backend ----------
  window.CarRentalAgent = {
    setCallState,
    setAgentMode,
    addTranscriptMessage,
    addActivityEvent,
    updateResponseLatency,
    updateBookingDetails,
    resetBookingDetails,
    clearTranscript,
    clearActivityFeed,
    appendAgentTranscriptChunk,
    getState: () => ({ ...state })
  };

  document.addEventListener('DOMContentLoaded', () => {
    setUpButtons();
    setCallState('ready');
    updateBookingDetails();
  });
})();
