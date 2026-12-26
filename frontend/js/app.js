const state = {
  user: null,
  categories: [],
  services: [],
  selectedCategory: '',
  searchQuery: '',
  customerTab: 'active', // 'active' | 'past'
  providerTab: 'jobs',   // 'jobs' | 'services'
  currentView: 'explore'
};

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function showToast(message, type = 'info') {
  const container = $('#toastContainer');
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

function openModal(id) {
  $(`#${id}`).classList.remove('hidden');
}

function closeModal(id) {
  $(`#${id}`).classList.add('hidden');
}

function formatStatus(status = '') {
  return status.replace('_', ' ');
}

function formatTimeLabel(hhmm = '') {
  const [hStr, mStr = '00'] = String(hhmm).split(':');
  const h = Number(hStr);
  if (!Number.isFinite(h)) return hhmm;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${String(h12).padStart(2, '0')}:${mStr} ${suffix}`;
}

function renderStars(rating) {
  const full = Math.max(0, Math.min(5, Math.round(Number(rating) || 0)));
  return '★'.repeat(full) + '☆'.repeat(5 - full);
}

function getTodayDateStr(offsetDays = 0) {
  const d = new Date(Date.now() + offsetDays * 86400000);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0')
  ].join('-');
}

// Theme
function initTheme() {
  applyTheme(localStorage.getItem('homecare_theme') || 'light');
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('homecare_theme', theme);
  const btn = $('#btnThemeToggle');
  if (btn) btn.textContent = theme === 'dark' ? '☀️' : '🌙';
}

// Auth UI (Customer Portal & Tradesperson Portal stay visible in navbar!)
function updateAuthUI() {
  const user = state.user;
  $('#navUser').classList.toggle('hidden', !user);
  $('#notifWrapper').classList.toggle('hidden', !user);
  $('#navAdmin').classList.toggle('hidden', !user || user.role !== 'admin');

  if (user) {
    $('#userName').textContent = user.specialty ? `${user.name} (${user.specialty})` : user.name;
    $('#userAvatar').textContent = user.name.charAt(0).toUpperCase();
    loadNotifications();
  }
}

async function switchView(viewName) {
  state.currentView = viewName;
  if (window.location.hash !== `#${viewName}`) {
    history.replaceState(null, '', `#${viewName}`);
  }
  $$('.view').forEach((v) => v.classList.remove('active'));
  $(`#view-${viewName}`).classList.add('active');
  $$('.nav-btn').forEach((b) => b.classList.toggle('active', b.dataset.view === viewName));

  if (viewName === 'explore') await loadServices();
  if (viewName === 'bookings') await renderCustomerPortal();
  if (viewName === 'provider') await renderProviderPortal();
  if (viewName === 'admin') await loadAdminDashboard();
}

// Notifications
async function loadNotifications() {
  if (!state.user) return;
  try {
    const { notifications, unreadCount } = await api.getNotifications();
    const badge = $('#notifBadge');
    badge.textContent = unreadCount > 9 ? '9+' : String(unreadCount);
    badge.classList.toggle('hidden', unreadCount === 0);

    const list = $('#notifList');
    if (!notifications.length) {
      list.innerHTML = '<div style="padding:16px;text-align:center" class="muted">No updates yet.</div>';
      return;
    }

    list.innerHTML = notifications
      .slice(0, 12)
      .map(
        (n) => `
        <div class="notif-item ${n.is_read ? '' : 'unread'}" data-notif-id="${n.id}" data-notif-view="${escapeHtml(
          n.link_view || ''
        )}" data-notif-booking="${n.booking_id || ''}">
          <strong>${escapeHtml(n.title)}</strong>
          <div class="muted">${escapeHtml(n.message)}</div>
        </div>`
      )
      .join('');

    list.querySelectorAll('[data-notif-id]').forEach((el) => {
      el.addEventListener('click', async () => {
        $('#notifDropdown').classList.add('hidden');
        await api.markNotificationRead(Number(el.dataset.notifId)).catch(() => {});
        loadNotifications();
        if (el.dataset.notifView) await switchView(el.dataset.notifView);
        if (Number(el.dataset.notifBooking)) openBookingChatModal(Number(el.dataset.notifBooking));
      });
    });
  } catch {
    // ignore background error
  }
}

// Categories & Minimal Catalog
async function loadCategories() {
  const { categories } = await api.getCategories();
  state.categories = categories;
  renderCategoryTabs();

  $('#serviceCategorySelect').innerHTML = categories
    .map((c) => `<option value="${c.id}">${escapeHtml(c.name)}</option>`)
    .join('');
}

function renderCategoryTabs() {
  const wrap = $('#categoryPills');
  wrap.innerHTML =
    `<button class="cat-tab ${state.selectedCategory === '' ? 'active' : ''}" data-slug="">All</button>` +
    state.categories
      .map(
        (c) =>
          `<button class="cat-tab ${state.selectedCategory === c.slug ? 'active' : ''}" data-slug="${escapeHtml(
            c.slug
          )}">${escapeHtml(c.name)}</button>`
      )
      .join('');

  wrap.querySelectorAll('.cat-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.selectedCategory = btn.dataset.slug;
      renderCategoryTabs();
      loadServices();
    });
  });
}

async function loadServices() {
  const grid = $('#servicesGrid');
  grid.innerHTML = '<div class="loading-state">Loading services...</div>';

  try {
    const { services } = await api.getServices({
      search: state.searchQuery,
      category: state.selectedCategory
    });
    state.services = services;
    $('#resultsSummaryText').textContent = `${services.length} available`;

    if (!services.length) {
      grid.innerHTML = '<div class="empty-state">No matching services found.</div>';
      return;
    }

    grid.innerHTML = services.map((s) => renderServiceCard(s, false)).join('');
    if (typeof uiEffects !== 'undefined') uiEffects.observeReveals(grid);

    grid.querySelectorAll('[data-open-service]').forEach((btn) => {
      btn.addEventListener('click', () => openServiceDetail(Number(btn.dataset.openService)));
    });
  } catch (err) {
    grid.innerHTML = `<div class="empty-state">${escapeHtml(err.message)}</div>`;
  }
}

function renderServiceCard(s, isOwner = false) {
  const fallbackImg =
    'https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=800&q=80';
  const ratingStr = s.rating_count > 0 ? `★ ${s.rating_avg}` : 'New';

  return `
    <article class="service-card">
      <div class="service-img-wrap">
        <img src="${escapeHtml(s.image_url || fallbackImg)}" alt="${escapeHtml(s.title)}" loading="lazy" />
        <span class="service-trade-tag">${escapeHtml(s.category_name)}</span>
      </div>
      <div class="service-body">
        <h3 class="service-title">${escapeHtml(s.title)}</h3>
        <p class="service-sub">${escapeHtml(s.provider_name)} • ${ratingStr} • ${escapeHtml(s.location)}</p>
        <div class="service-footer">
          <span class="price-tag">${s.price} EGP</span>
          ${
            isOwner
              ? `<div class="booking-actions">
                  <button class="text-action" data-toggle-service="${s.id}" data-avail="${s.is_available}">
                    ${s.is_available ? 'Pause' : 'Activate'}
                  </button>
                  <button class="btn btn-ghost btn-sm" data-edit-service="${s.id}">Edit</button>
                </div>`
              : `<button class="btn btn-primary btn-sm" data-open-service="${s.id}">Book</button>`
          }
        </div>
      </div>
    </article>
  `;
}

// Live Time Slots Helper
async function loadLiveSlots(serviceId, dateStr, gridEl, hiddenInput) {
  gridEl.innerHTML = '<span class="muted">Checking schedule...</span>';
  hiddenInput.value = '';
  try {
    const { slots } = await api.getServiceAvailability(serviceId, dateStr);
    const first = slots.find((s) => s.available);
    if (first) hiddenInput.value = first.time;

    gridEl.innerHTML = slots
      .map(
        (slot) => `
        <button type="button" class="slot-chip ${first && first.time === slot.time ? 'selected' : ''}" data-time="${escapeHtml(
          slot.time
        )}" ${slot.available ? '' : 'disabled'}>
          ${escapeHtml(formatTimeLabel(slot.time))}
        </button>`
      )
      .join('');

    gridEl.querySelectorAll('.slot-chip:not(:disabled)').forEach((chip) => {
      chip.addEventListener('click', () => {
        hiddenInput.value = chip.dataset.time;
        gridEl.querySelectorAll('.slot-chip').forEach((c) => c.classList.toggle('selected', c === chip));
      });
    });
  } catch (err) {
    gridEl.innerHTML = `<span class="muted">${escapeHtml(err.message)}</span>`;
  }
}

// Clean Booking Modal
async function openServiceDetail(serviceId) {
  openModal('serviceModal');
  const container = $('#serviceModalContent');
  container.innerHTML = '<div class="loading-state">Loading...</div>';

  try {
    const { service, reviews } = await api.getServiceById(serviceId);
    const today = getTodayDateStr(0);
    const tomorrow = getTodayDateStr(1);
    const canBook = state.user && state.user.id !== service.provider_id;

    container.innerHTML = `
      <span class="portal-kicker">${escapeHtml(service.category_name)} • ${service.duration_minutes} mins</span>
      <h2>${escapeHtml(service.title)}</h2>
      <p class="muted" style="margin:6px 0 14px">${escapeHtml(service.description)}</p>
      <p style="font-size:0.88rem;margin-bottom:16px">
        <strong>Specialist:</strong> ${escapeHtml(service.provider_name)} &nbsp;•&nbsp;
        <strong>Area:</strong> ${escapeHtml(service.location)} &nbsp;•&nbsp;
        <strong>Fixed Rate:</strong> <span class="price-tag">${service.price} EGP</span>
      </p>

      ${
        !state.user
          ? `<div class="panel" style="background:var(--surface-alt);margin-bottom:0">
              <p style="margin-bottom:10px;font-weight:600">Sign in to Customer Portal to book this specialist.</p>
              <button class="btn btn-primary btn-sm" id="btnJumpCustomerGate">Go to Customer Sign In</button>
            </div>`
          : canBook
          ? `<form id="bookingForm" class="form" style="background:var(--surface-alt);padding:16px;border-radius:10px">
              <div class="form-group">
                <label>Date</label>
                <input type="date" name="scheduled_date" id="bookingDateInput" required min="${today}" value="${tomorrow}" />
              </div>
              <div class="form-group">
                <label>Available Time</label>
                <input type="hidden" name="scheduled_time" id="bookingTimeInput" required />
                <div class="slot-grid" id="bookingSlotGrid"></div>
              </div>
              <div class="form-group">
                <label>Your Address</label>
                <input type="text" name="address" required value="${escapeHtml(
                  state.user.address || ''
                )}" placeholder="Street, building, apartment..." />
              </div>
              <div class="form-group">
                <label>Problem Notes (optional)</label>
                <input type="text" name="notes" placeholder="Briefly describe what needs attention..." />
              </div>
              <button type="submit" class="btn btn-primary btn-block">Confirm Booking — ${service.price} EGP</button>
            </form>`
          : '<p class="muted">This is one of your own trade listings.</p>'
      }

      ${
        reviews.length
          ? `<div style="margin-top:18px">
              <strong style="font-size:0.88rem">Recent Reviews (${reviews.length})</strong>
              ${reviews
                .slice(0, 4)
                .map(
                  (r) => `
                <div class="review-item">
                  <div style="display:flex;justify-content:space-between;font-size:0.84rem">
                    <strong>${escapeHtml(r.customer_name)}</strong>
                    <span>${renderStars(r.rating)}</span>
                  </div>
                  <p class="muted" style="font-size:0.84rem">${escapeHtml(r.comment || '')}</p>
                </div>`
                )
                .join('')}
            </div>`
          : ''
      }
    `;

    $('#btnJumpCustomerGate')?.addEventListener('click', () => {
      closeModal('serviceModal');
      switchView('bookings');
    });

    const form = $('#bookingForm');
    if (form) {
      const dateInput = $('#bookingDateInput');
      const timeInput = $('#bookingTimeInput');
      const slotGrid = $('#bookingSlotGrid');
      await loadLiveSlots(service.id, dateInput.value, slotGrid, timeInput);

      dateInput.addEventListener('change', () => {
        if (dateInput.value) loadLiveSlots(service.id, dateInput.value, slotGrid, timeInput);
      });

      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        if (!fd.get('scheduled_time')) {
          showToast('Please select an available time.', 'error');
          return;
        }
        try {
          await api.createBooking({
            service_id: service.id,
            scheduled_date: fd.get('scheduled_date'),
            scheduled_time: fd.get('scheduled_time'),
            address: fd.get('address'),
            notes: fd.get('notes')
          });
          closeModal('serviceModal');
          showToast('Appointment booked!', 'success');
          switchView('bookings');
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }
  } catch (err) {
    container.innerHTML = `<div class="empty-state">${escapeHtml(err.message)}</div>`;
  }
}

// Two-Way Booking Messages Modal
async function openBookingChatModal(bookingId) {
  openModal('bookingDetailModal');
  const container = $('#bookingDetailContent');
  container.innerHTML = '<div class="loading-state">Loading messages...</div>';

  try {
    const [{ booking }, { messages }] = await Promise.all([
      api.getBookingById(bookingId),
      api.getBookingMessages(bookingId)
    ]);

    const drawMsgs = (list) =>
      list.length
        ? list
            .map(
              (m) => `
            <div class="chat-msg ${m.sender_id === state.user.id ? 'mine' : ''}">
              <div class="chat-meta">${escapeHtml(m.sender_name)}</div>
              <div>${escapeHtml(m.message)}</div>
            </div>`
            )
            .join('')
        : '<p class="muted" style="text-align:center;padding:12px">No messages yet.</p>';

    container.innerHTML = `
      <h3>${escapeHtml(booking.service_title)}</h3>
      <p class="muted" style="font-size:0.84rem">${escapeHtml(booking.scheduled_date)} at ${escapeHtml(
        formatTimeLabel(booking.scheduled_time)
      )} • ${escapeHtml(booking.address)}</p>
      <div class="chat-box" id="chatThread">${drawMsgs(messages)}</div>
      <form id="chatForm" style="display:flex;gap:8px">
        <input type="text" name="message" required placeholder="Type a message..." style="flex:1;padding:9px 11px;border:1px solid var(--border-strong);border-radius:8px;background:var(--surface);color:var(--text)" />
        <button type="submit" class="btn btn-primary btn-sm">Send</button>
      </form>
    `;

    const thread = $('#chatThread');
    thread.scrollTop = thread.scrollHeight;

    $('#chatForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = e.target.elements.message;
      if (!input.value.trim()) return;
      try {
        await api.sendBookingMessage(bookingId, input.value.trim());
        input.value = '';
        const { messages: next } = await api.getBookingMessages(bookingId);
        thread.innerHTML = drawMsgs(next);
        thread.scrollTop = thread.scrollHeight;
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  } catch (err) {
    container.innerHTML = `<div class="empty-state">${escapeHtml(err.message)}</div>`;
  }
}

// ==========================================
// PORTAL 1: CUSTOMER PORTAL
// ==========================================
async function renderCustomerPortal() {
  const isCustomer = state.user && state.user.role === 'customer';
  $('#customerGate').classList.toggle('hidden', isCustomer);
  $('#customerWorkspace').classList.toggle('hidden', !isCustomer);
  if (!isCustomer) return;

  $('#customerWelcomeTitle').textContent = `Hello, ${state.user.name}`;
  const list = $('#customerBookingsList');
  list.innerHTML = '<div class="loading-state">Loading appointments...</div>';

  try {
    const { bookings } = await api.getBookings({ status: 'all' });
    const activeList = bookings.filter((b) => ['pending', 'confirmed', 'in_progress'].includes(b.status));
    const pastList = bookings.filter((b) => ['completed', 'cancelled'].includes(b.status));
    const totalSpent = bookings
      .filter((b) => b.payment_status === 'paid' && b.status !== 'cancelled')
      .reduce((sum, b) => sum + Number(b.total_price), 0);

    $('#customerKpis').innerHTML = `
      <div class="kpi-card is-visible"><div class="kpi-label">Active Visits</div><div class="kpi-value" id="cKpiActive">0</div></div>
      <div class="kpi-card is-visible"><div class="kpi-label">Completed</div><div class="kpi-value" id="cKpiDone">0</div></div>
      <div class="kpi-card is-visible"><div class="kpi-label">Total Paid</div><div class="kpi-value" id="cKpiSpent">0 EGP</div></div>
    `;
    if (typeof uiEffects !== 'undefined') {
      uiEffects.animateNumber($('#cKpiActive'), activeList.length);
      uiEffects.animateNumber($('#cKpiDone'), bookings.filter((b) => b.status === 'completed').length);
      uiEffects.animateNumber($('#cKpiSpent'), totalSpent, { suffix: ' EGP' });
    }

    const shown = state.customerTab === 'active' ? activeList : pastList;
    if (!shown.length) {
      list.innerHTML = `<div class="empty-state">${
        state.customerTab === 'active'
          ? 'You have no upcoming visits scheduled.'
          : 'No past appointments yet.'
      }</div>`;
      return;
    }

    list.innerHTML = shown
      .map(
        (b) => `
      <div class="booking-card is-visible">
        <div class="booking-info">
          <div style="display:flex;align-items:center;gap:8px">
            <h4>${escapeHtml(b.service_title)}</h4>
            <span class="badge badge-${b.status}">${formatStatus(b.status)}</span>
            <span class="badge badge-${b.payment_status}">${b.payment_status}</span>
          </div>
          <div class="booking-meta">
            <span>${escapeHtml(b.scheduled_date)} at ${escapeHtml(formatTimeLabel(b.scheduled_time))}</span>
            <span>Pro: ${escapeHtml(b.provider_name)}</span>
            <span>${escapeHtml(b.address)}</span>
            <strong>${b.total_price} EGP</strong>
          </div>
        </div>
        <div class="booking-actions">
          <button class="text-action" data-chat-id="${b.id}">Messages${b.message_count ? ` (${b.message_count})` : ''}</button>
          ${
            ['pending', 'confirmed'].includes(b.status)
              ? `<button class="text-action danger" data-cancel-id="${b.id}">Cancel</button>`
              : ''
          }
          ${
            b.payment_status === 'unpaid' && b.status !== 'cancelled'
              ? `<button class="btn btn-primary btn-sm" data-pay-id="${b.id}">Pay ${b.total_price} EGP</button>`
              : b.status === 'completed' && !b.review_id
              ? `<button class="btn btn-primary btn-sm" data-review-id="${b.id}" data-review-title="${escapeHtml(
                  b.service_title
                )}">Rate Service</button>`
              : ''
          }
        </div>
      </div>`
      )
      .join('');

    list.querySelectorAll('[data-chat-id]').forEach((btn) => {
      btn.addEventListener('click', () => openBookingChatModal(Number(btn.dataset.chatId)));
    });
    list.querySelectorAll('[data-pay-id]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          await api.payBooking(Number(btn.dataset.payId), 'card');
          showToast('Payment completed!', 'success');
          renderCustomerPortal();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });
    list.querySelectorAll('[data-cancel-id]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          await api.updateBookingStatus(Number(btn.dataset.cancelId), 'cancelled');
          showToast('Appointment cancelled.', 'info');
          renderCustomerPortal();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });
    list.querySelectorAll('[data-review-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        $('#reviewForm').reset();
        $('#reviewForm [name="booking_id"]').value = btn.dataset.reviewId;
        $('#reviewServiceLabel').textContent = btn.dataset.reviewTitle;
        openModal('reviewModal');
      });
    });
  } catch (err) {
    list.innerHTML = `<div class="empty-state">${escapeHtml(err.message)}</div>`;
  }
}

// ==========================================
// PORTAL 2: TRADESPERSON PORTAL (PLUMBER / ELECTRICIAN / TECH)
// ==========================================
async function renderProviderPortal() {
  const isProvider = state.user && state.user.role === 'provider';
  $('#providerGate').classList.toggle('hidden', isProvider);
  $('#providerWorkspace').classList.toggle('hidden', !isProvider);
  if (!isProvider) return;

  $('#providerTradeBadge').textContent = state.user.specialty
    ? `${state.user.specialty} Portal`
    : 'Tradesperson Portal';
  $('#providerWelcomeTitle').textContent = state.user.name;

  $('#providerJobsPane').classList.toggle('hidden', state.providerTab !== 'jobs');
  $('#providerServicesPane').classList.toggle('hidden', state.providerTab !== 'services');

  const [{ bookings }, { services }] = await Promise.all([
    api.getBookings({ status: 'all' }),
    api.getServices({ providerId: state.user.id, includeUnavailable: 'true' })
  ]);

  const openJobs = bookings.filter((b) => ['pending', 'confirmed', 'in_progress'].includes(b.status));
  const completedJobs = bookings.filter((b) => b.status === 'completed');
  const earnings = bookings
    .filter((b) => b.status !== 'cancelled' && b.payment_status === 'paid')
    .reduce((sum, b) => sum + Number(b.total_price), 0);

  $('#providerKpis').innerHTML = `
    <div class="kpi-card is-visible"><div class="kpi-label">Open Jobs</div><div class="kpi-value" id="pKpiOpen">0</div></div>
    <div class="kpi-card is-visible"><div class="kpi-label">Completed Jobs</div><div class="kpi-value" id="pKpiDone">0</div></div>
    <div class="kpi-card is-visible"><div class="kpi-label">Paid Earnings</div><div class="kpi-value" id="pKpiEarn">0 EGP</div></div>
  `;
  if (typeof uiEffects !== 'undefined') {
    uiEffects.animateNumber($('#pKpiOpen'), openJobs.length);
    uiEffects.animateNumber($('#pKpiDone'), completedJobs.length);
    uiEffects.animateNumber($('#pKpiEarn'), earnings, { suffix: ' EGP' });
  }

  // Jobs List — ONE clear primary next-step button per job
  const jobsList = $('#providerBookingsList');
  if (!bookings.length) {
    jobsList.innerHTML = '<div class="empty-state">No customer job requests yet.</div>';
  } else {
    jobsList.innerHTML = bookings
      .map((b) => {
        let primaryBtn = '';
        if (b.status === 'pending') {
          primaryBtn = `<button class="btn btn-primary btn-sm" data-next-status="confirmed" data-job-id="${b.id}">Accept Job</button>`;
        } else if (b.status === 'confirmed') {
          primaryBtn = `<button class="btn btn-primary btn-sm" data-next-status="in_progress" data-job-id="${b.id}">Start Work</button>`;
        } else if (b.status === 'in_progress') {
          primaryBtn = `<button class="btn btn-primary btn-sm" data-next-status="completed" data-job-id="${b.id}">Mark Completed</button>`;
        }

        return `
        <div class="booking-card is-visible">
          <div class="booking-info">
            <div style="display:flex;align-items:center;gap:8px">
              <h4>${escapeHtml(b.service_title)}</h4>
              <span class="badge badge-${b.status}">${formatStatus(b.status)}</span>
              <span class="badge badge-${b.payment_status}">${b.payment_status}</span>
            </div>
            <div class="booking-meta">
              <span>Customer: <strong>${escapeHtml(b.customer_name)}</strong> (${escapeHtml(
                b.customer_phone || b.customer_email
              )})</span>
              <span>${escapeHtml(b.scheduled_date)} at ${escapeHtml(formatTimeLabel(b.scheduled_time))}</span>
              <span>${escapeHtml(b.address)}</span>
              <strong>${b.total_price} EGP</strong>
            </div>
            ${b.notes ? `<p class="muted" style="margin-top:4px;font-size:0.83rem">Note: ${escapeHtml(b.notes)}</p>` : ''}
          </div>
          <div class="booking-actions">
            <button class="text-action" data-pchat-id="${b.id}">Messages${
              b.message_count ? ` (${b.message_count})` : ''
            }</button>
            ${
              b.status === 'pending'
                ? `<button class="text-action danger" data-next-status="cancelled" data-job-id="${b.id}">Decline</button>`
                : ''
            }
            ${primaryBtn}
          </div>
        </div>`;
      })
      .join('');

    jobsList.querySelectorAll('[data-pchat-id]').forEach((btn) => {
      btn.addEventListener('click', () => openBookingChatModal(Number(btn.dataset.pchatId)));
    });
    jobsList.querySelectorAll('[data-job-id]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          await api.updateBookingStatus(Number(btn.dataset.jobId), btn.dataset.nextStatus);
          showToast(`Job updated to ${formatStatus(btn.dataset.nextStatus)}.`, 'success');
          renderProviderPortal();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });
  }

  // Provider's Own Listed Services
  const sGrid = $('#providerServicesGrid');
  if (!services.length) {
    sGrid.innerHTML = '<div class="empty-state">No services listed yet. Click "+ Add Service" above.</div>';
  } else {
    sGrid.innerHTML = services.map((s) => renderServiceCard(s, true)).join('');
    if (typeof uiEffects !== 'undefined') uiEffects.observeReveals(sGrid);

    sGrid.querySelectorAll('[data-toggle-service]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const next = btn.dataset.avail === '1' ? 0 : 1;
        await api.updateService(Number(btn.dataset.toggleService), { is_available: next });
        showToast(next ? 'Service active.' : 'Service paused.', 'info');
        renderProviderPortal();
      });
    });

    sGrid.querySelectorAll('[data-edit-service]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const svc = services.find((x) => x.id === Number(btn.dataset.editService));
        if (!svc) return;
        const form = $('#providerServiceForm');
        $('#providerServiceModalTitle').textContent = 'Edit Service';
        form.elements.id.value = svc.id;
        form.elements.title.value = svc.title;
        form.elements.category_id.value = svc.category_id;
        form.elements.price.value = svc.price;
        form.elements.duration_minutes.value = svc.duration_minutes;
        form.elements.location.value = svc.location;
        form.elements.description.value = svc.description;
        openModal('providerServiceModal');
      });
    });
  }
}

// Admin Dashboard
async function loadAdminDashboard() {
  if (!state.user || state.user.role !== 'admin') return;
  const [{ stats }, { users }] = await Promise.all([api.getAdminStats(), api.getAdminUsers()]);

  $('#adminKpis').innerHTML = `
    <div class="kpi-card is-visible"><div class="kpi-label">Users</div><div class="kpi-value">${stats.totalUsers}</div></div>
    <div class="kpi-card is-visible"><div class="kpi-label">Tradespeople</div><div class="kpi-value">${stats.totalProviders}</div></div>
    <div class="kpi-card is-visible"><div class="kpi-label">Bookings</div><div class="kpi-value">${stats.totalBookings}</div></div>
    <div class="kpi-card is-visible"><div class="kpi-label">Paid Revenue</div><div class="kpi-value">${stats.totalRevenue} EGP</div></div>
  `;

  $('#adminUsersTable').innerHTML = users
    .map(
      (u) => `
    <tr>
      <td><strong>${escapeHtml(u.name)}</strong></td>
      <td>${escapeHtml(u.email)}</td>
      <td>${escapeHtml(u.role)}</td>
      <td><span class="badge ${u.is_active ? 'badge-completed' : 'badge-cancelled'}">${
        u.is_active ? 'Active' : 'Disabled'
      }</span></td>
      <td>
        ${
          u.id !== state.user.id
            ? `<button class="text-action" data-toggle-user="${u.id}">${u.is_active ? 'Disable' : 'Enable'}</button>`
            : ''
        }
      </td>
    </tr>`
    )
    .join('');

  $$('[data-toggle-user]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await api.toggleAdminUser(Number(btn.dataset.toggleUser));
      loadAdminDashboard();
    });
  });
}

// Auth Helper
async function signInWithCredentials(email, password, targetView) {
  try {
    const { token, user } = await api.login({ email, password });
    api.setToken(token);
    state.user = user;
    updateAuthUI();
    showToast(`Signed in as ${user.name}`, 'success');
    if (targetView) await switchView(targetView);
    else if (user.role === 'provider') await switchView('provider');
    else if (user.role === 'admin') await switchView('admin');
    else await switchView('bookings');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// Bind Events
function bindEvents() {
  $('#brandHome').addEventListener('click', (e) => {
    e.preventDefault();
    switchView('explore');
  });

  $$('.nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });

  $('#cardGoCustomer').addEventListener('click', () => switchView('bookings'));
  $('#cardGoProvider').addEventListener('click', () => switchView('provider'));
  $('#btnCustomerBrowse').addEventListener('click', () => switchView('explore'));

  // Theme
  $('#btnThemeToggle').addEventListener('click', () => {
    const cur = document.documentElement.getAttribute('data-theme') || 'light';
    applyTheme(cur === 'dark' ? 'light' : 'dark');
  });

  // Live Search (debounced — no extra search button needed!)
  let timer = null;
  $('#searchInput').addEventListener('input', (e) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      state.searchQuery = e.target.value.trim();
      loadServices();
    }, 220);
  });

  // Customer Portal Logins & Tabs
  $('#btnDemoCustomer').addEventListener('click', () =>
    signInWithCredentials('customer@homecare.com', 'customer123', 'bookings')
  );
  $('#customerLoginForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    signInWithCredentials(fd.get('email'), fd.get('password'), 'bookings');
  });
  $('#btnOpenCustomerRegister').addEventListener('click', () => {
    $('#registerForm').reset();
    $('#registerRoleInput').value = 'customer';
    $('#registerModalTitle').textContent = 'Create Customer Account';
    $('#specialtyGroup').classList.add('hidden');
    openModal('registerModal');
  });

  $$('#customerFilterTabs .clean-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      state.customerTab = tab.dataset.cfilter;
      $$('#customerFilterTabs .clean-tab').forEach((t) => t.classList.toggle('active', t === tab));
      renderCustomerPortal();
    });
  });

  // Tradesperson Portal Logins & Tabs
  $$('[data-pro-email]').forEach((btn) => {
    btn.addEventListener('click', () =>
      signInWithCredentials(btn.dataset.proEmail, 'provider123', 'provider')
    );
  });
  $('#providerLoginForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    signInWithCredentials(fd.get('email'), fd.get('password'), 'provider');
  });
  $('#btnOpenProRegister').addEventListener('click', () => {
    $('#registerForm').reset();
    $('#registerRoleInput').value = 'provider';
    $('#registerModalTitle').textContent = 'Register as a Tradesperson';
    $('#specialtyGroup').classList.remove('hidden');
    openModal('registerModal');
  });

  $$('#providerSectionTabs .clean-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      state.providerTab = tab.dataset.ptab;
      $$('#providerSectionTabs .clean-tab').forEach((t) => t.classList.toggle('active', t === tab));
      renderProviderPortal();
    });
  });

  // Admin Footer Demo
  $('#btnDemoAdmin').addEventListener('click', () =>
    signInWithCredentials('admin@homecare.com', 'admin123', 'admin')
  );

  // Unified Register Submit
  $('#registerForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const role = fd.get('role');
    try {
      const { token, user } = await api.register({
        name: fd.get('name'),
        email: fd.get('email'),
        password: fd.get('password'),
        role,
        specialty: role === 'provider' ? fd.get('specialty') : '',
        phone: fd.get('phone'),
        address: fd.get('address')
      });
      api.setToken(token);
      state.user = user;
      updateAuthUI();
      closeModal('registerModal');
      showToast(`Welcome, ${user.name}!`, 'success');
      switchView(user.role === 'provider' ? 'provider' : 'bookings');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  // Sign out
  $('#btnLogout').addEventListener('click', () => {
    api.setToken(null);
    state.user = null;
    updateAuthUI();
    switchView('explore');
    showToast('Signed out.', 'info');
  });

  // Profile Modal
  $('#btnOpenProfile').addEventListener('click', () => {
    if (!state.user) return;
    const form = $('#profileForm');
    form.elements.name.value = state.user.name || '';
    form.elements.phone.value = state.user.phone || '';
    form.elements.address.value = state.user.address || '';
    form.elements.specialty.value = state.user.specialty || '';
    form.elements.bio.value = state.user.bio || '';
    $('#profileSpecialtyGroup').classList.toggle('hidden', state.user.role !== 'provider');
    openModal('profileModal');
  });

  $('#profileForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      const { user } = await api.updateProfile({
        name: fd.get('name'),
        phone: fd.get('phone'),
        address: fd.get('address'),
        specialty: fd.get('specialty'),
        bio: fd.get('bio')
      });
      state.user = user;
      updateAuthUI();
      closeModal('profileModal');
      showToast('Profile saved.', 'success');
      if (state.currentView === 'provider') renderProviderPortal();
      if (state.currentView === 'bookings') renderCustomerPortal();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  // Notifications Dropdown
  $('#btnNotifications').addEventListener('click', (e) => {
    e.stopPropagation();
    $('#notifDropdown').classList.toggle('hidden');
  });
  $('#btnMarkAllRead').addEventListener('click', async (e) => {
    e.stopPropagation();
    await api.markAllNotificationsRead().catch(() => {});
    loadNotifications();
  });
  document.addEventListener('click', (e) => {
    if (!$('#notifWrapper')?.contains(e.target)) $('#notifDropdown')?.classList.add('hidden');
  });

  // Provider Add / Edit Service
  $('#btnOpenAddService').addEventListener('click', () => {
    const form = $('#providerServiceForm');
    form.reset();
    form.elements.id.value = '';
    $('#providerServiceModalTitle').textContent = 'Add New Service';
    openModal('providerServiceModal');
  });

  $('#providerServiceForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const id = fd.get('id');
    const payload = {
      title: fd.get('title'),
      category_id: Number(fd.get('category_id')),
      price: Number(fd.get('price')),
      duration_minutes: Number(fd.get('duration_minutes')),
      location: fd.get('location'),
      description: fd.get('description')
    };
    try {
      if (id) await api.updateService(Number(id), payload);
      else await api.createService(payload);
      closeModal('providerServiceModal');
      showToast('Service saved.', 'success');
      state.providerTab = 'services';
      $$('#providerSectionTabs .clean-tab').forEach((t) =>
        t.classList.toggle('active', t.dataset.ptab === 'services')
      );
      renderProviderPortal();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  // Review Submit
  $('#reviewForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await api.createReview({
        booking_id: Number(fd.get('booking_id')),
        rating: Number(fd.get('rating')),
        comment: fd.get('comment')
      });
      closeModal('reviewModal');
      showToast('Review submitted!', 'success');
      renderCustomerPortal();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  // Close Modals
  $$('[data-close]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(btn.dataset.close));
  });
  $$('.modal-backdrop').forEach((el) => {
    el.addEventListener('click', (e) => {
      if (e.target === el) el.classList.add('hidden');
    });
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') $$('.modal-backdrop:not(.hidden)').forEach((m) => m.classList.add('hidden'));
  });
}

// Bootstrap
async function init() {
  initTheme();
  bindEvents();
  if (typeof uiEffects !== 'undefined') uiEffects.init();

  if (api.getToken()) {
    try {
      const { user } = await api.me();
      state.user = user;
    } catch {
      api.setToken(null);
    }
  }
  updateAuthUI();
  await loadCategories();

  const hash = window.location.hash.replace('#', '');
  if (['explore', 'bookings', 'provider', 'admin'].includes(hash)) {
    await switchView(hash);
  } else {
    await loadServices();
  }

  setInterval(() => {
    if (state.user && document.visibilityState === 'visible') loadNotifications();
  }, 25000);
}

init();
