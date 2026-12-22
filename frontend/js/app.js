const state = {
  user: null,
  categories: [],
  services: [],
  selectedCategory: '',
  searchQuery: '',
  maxPrice: '',
  customerBookingStatus: 'all',
  currentView: 'explore'
};

// Utility helpers
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showToast(message, type = 'info') {
  const container = $('#toastContainer');
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3400);
}

function openModal(id) {
  $(`#${id}`).classList.remove('hidden');
}

function closeModal(id) {
  $(`#${id}`).classList.add('hidden');
}

function formatStatus(status) {
  return status.replace('_', ' ');
}

function renderStars(rating) {
  const full = Math.round(Number(rating) || 0);
  return '★'.repeat(full) + '☆'.repeat(5 - full);
}

// Navigation & Auth UI
function updateAuthUI() {
  const user = state.user;
  $('#navAuth').classList.toggle('hidden', !!user);
  $('#navUser').classList.toggle('hidden', !user);
  $('#demoQuickLogin').classList.toggle('hidden', !!user);

  $('#navBookings').classList.toggle('hidden', !user || user.role !== 'customer');
  $('#navProvider').classList.toggle('hidden', !user || user.role !== 'provider');
  $('#navAdmin').classList.toggle('hidden', !user || user.role !== 'admin');

  if (user) {
    $('#userName').textContent = user.name;
    $('#userRole').textContent = user.role;
    $('#userAvatar').textContent = user.name.charAt(0).toUpperCase();
  }
}

async function switchView(viewName) {
  state.currentView = viewName;
  $$('.view').forEach((v) => v.classList.remove('active'));
  $(`#view-${viewName}`).classList.add('active');

  $$('.nav-btn').forEach((b) => b.classList.toggle('active', b.dataset.view === viewName));

  if (viewName === 'explore') await loadServices();
  if (viewName === 'bookings') await loadCustomerBookings();
  if (viewName === 'provider') await loadProviderDashboard();
  if (viewName === 'admin') await loadAdminDashboard();
}

// Categories & Explore Services
async function loadCategories() {
  const { categories } = await api.getCategories();
  state.categories = categories;

  const pills = $('#categoryPills');
  pills.innerHTML =
    `<button class="cat-pill ${state.selectedCategory === '' ? 'active' : ''}" data-slug="">🌟 All Services</button>` +
    categories
      .map(
        (c) =>
          `<button class="cat-pill ${state.selectedCategory === c.slug ? 'active' : ''}" data-slug="${c.slug}">
            ${escapeHtml(c.icon)} ${escapeHtml(c.name)} (${c.service_count})
          </button>`
      )
      .join('');

  pills.querySelectorAll('.cat-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.selectedCategory = btn.dataset.slug;
      pills.querySelectorAll('.cat-pill').forEach((b) => b.classList.toggle('active', b === btn));
      loadServices();
    });
  });

  // Populate category select in provider modal
  const catSelect = $('#serviceCategorySelect');
  catSelect.innerHTML = categories
    .map((c) => `<option value="${c.id}">${escapeHtml(c.icon)} ${escapeHtml(c.name)}</option>`)
    .join('');
}

async function loadServices() {
  const grid = $('#servicesGrid');
  grid.innerHTML = '<div class="loading-state">Loading services...</div>';

  try {
    const { services } = await api.getServices({
      search: state.searchQuery,
      category: state.selectedCategory,
      maxPrice: state.maxPrice
    });
    state.services = services;
    $('#heroServiceCount').textContent = `${services.length}+`;

    if (!services.length) {
      grid.innerHTML = '<div class="empty-state">No services match your current filters. Try clearing your search.</div>';
      return;
    }

    grid.innerHTML = services.map((s) => renderServiceCard(s, false)).join('');
    grid.querySelectorAll('[data-open-service]').forEach((btn) => {
      btn.addEventListener('click', () => openServiceDetail(Number(btn.dataset.openService)));
    });
  } catch (err) {
    grid.innerHTML = `<div class="empty-state">${escapeHtml(err.message)}</div>`;
  }
}

function renderServiceCard(s, isProviderOwner = false) {
  const fallbackImg =
    'https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=800&q=80';
  const ratingText = s.rating_count > 0 ? `★ ${s.rating_avg} (${s.rating_count})` : 'New';

  return `
    <article class="service-card">
      <div class="service-img-wrap">
        <img src="${escapeHtml(s.image_url || fallbackImg)}" alt="${escapeHtml(s.title)}" loading="lazy" />
        <span class="service-cat-badge">${escapeHtml(s.category_icon)} ${escapeHtml(s.category_name)}</span>
        <span class="service-rating-badge">${ratingText}</span>
      </div>
      <div class="service-body">
        <h3 class="service-title">${escapeHtml(s.title)}</h3>
        <p class="service-desc">${escapeHtml(s.description)}</p>
        <div class="service-meta">
          <span>👤 ${escapeHtml(s.provider_name)}</span>
          <span>⏱️ ${s.duration_minutes} mins</span>
          <span>📍 ${escapeHtml(s.location)}</span>
        </div>
        <div class="service-footer">
          <div class="price-tag">${s.price} <small>EGP</small></div>
          ${
            isProviderOwner
              ? `<div class="booking-actions">
                  <button class="btn btn-ghost btn-sm" data-toggle-service="${s.id}" data-avail="${s.is_available}">
                    ${s.is_available ? 'Pause' : 'Activate'}
                  </button>
                  <button class="btn btn-ghost btn-sm" data-edit-service="${s.id}">Edit</button>
                  <button class="btn btn-danger btn-sm" data-delete-service="${s.id}">Delete</button>
                </div>`
              : `<button class="btn btn-primary btn-sm" data-open-service="${s.id}">Book Now</button>`
          }
        </div>
      </div>
    </article>
  `;
}

// Service Detail & Booking Modal
async function openServiceDetail(serviceId) {
  openModal('serviceModal');
  const container = $('#serviceModalContent');
  container.innerHTML = '<div class="loading-state">Loading service details...</div>';

  try {
    const { service, reviews } = await api.getServiceById(serviceId);
    const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];

    const reviewsHtml = reviews.length
      ? reviews
          .map(
            (r) => `
            <div class="review-item">
              <div class="review-header">
                <span>${escapeHtml(r.customer_name)}</span>
                <span style="color:#f59e0b">${renderStars(r.rating)}</span>
              </div>
              <p class="muted">${escapeHtml(r.comment || 'Great service!')}</p>
            </div>`
          )
          .join('')
      : '<p class="muted" style="margin-top:8px">No reviews yet. Be the first to book and review!</p>';

    const canBook = state.user && state.user.id !== service.provider_id;

    container.innerHTML = `
      <span class="badge badge-confirmed">${escapeHtml(service.category_icon)} ${escapeHtml(service.category_name)}</span>
      <h2 style="margin-top:8px">${escapeHtml(service.title)}</h2>
      <p class="muted" style="margin:6px 0 12px">${escapeHtml(service.description)}</p>
      <div class="service-meta" style="margin-bottom:16px">
        <span><strong>Provider:</strong> ${escapeHtml(service.provider_name)}</span>
        <span><strong>Duration:</strong> ${service.duration_minutes} mins</span>
        <span><strong>Location:</strong> ${escapeHtml(service.location)}</span>
        <span><strong>Price:</strong> <strong style="color:var(--primary)">${service.price} EGP</strong></span>
      </div>

      ${
        !state.user
          ? `<div class="panel" style="background:var(--primary-soft);border-color:#bfdbfe">
              <p style="margin-bottom:10px;font-weight:600">Sign in to book this service instantly.</p>
              <button class="btn btn-primary btn-sm" id="btnLoginToBook">Sign In / Register</button>
            </div>`
          : canBook
          ? `<form id="bookingForm" class="form" style="padding:16px;background:var(--surface-alt);border-radius:12px">
              <h4>Schedule Appointment</h4>
              <div class="form-row">
                <div class="form-group">
                  <label>Preferred Date</label>
                  <input type="date" name="scheduled_date" required min="${tomorrow}" value="${tomorrow}" />
                </div>
                <div class="form-group">
                  <label>Preferred Time</label>
                  <select name="scheduled_time" required>
                    <option value="09:00">09:00 AM</option>
                    <option value="11:00">11:00 AM</option>
                    <option value="14:00" selected>02:00 PM</option>
                    <option value="16:00">04:00 PM</option>
                    <option value="18:00">06:00 PM</option>
                  </select>
                </div>
              </div>
              <div class="form-group">
                <label>Service Address</label>
                <input type="text" name="address" required value="${escapeHtml(state.user.address || '')}" placeholder="Apartment, street, district..." />
              </div>
              <div class="form-group">
                <label>Notes for Provider (optional)</label>
                <textarea name="notes" rows="2" placeholder="Any access details or problem description..."></textarea>
              </div>
              <button type="submit" class="btn btn-primary btn-block">Confirm Booking (${service.price} EGP)</button>
            </form>`
          : '<p class="muted">You are the provider of this service.</p>'
      }

      <div style="margin-top:20px">
        <h4>Customer Reviews (${reviews.length})</h4>
        ${reviewsHtml}
      </div>
    `;

    const loginBtn = $('#btnLoginToBook');
    if (loginBtn) {
      loginBtn.addEventListener('click', () => {
        closeModal('serviceModal');
        openModal('authModal');
      });
    }

    const bookingForm = $('#bookingForm');
    if (bookingForm) {
      bookingForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(bookingForm);
        try {
          await api.createBooking({
            service_id: service.id,
            scheduled_date: fd.get('scheduled_date'),
            scheduled_time: fd.get('scheduled_time'),
            address: fd.get('address'),
            notes: fd.get('notes')
          });
          closeModal('serviceModal');
          showToast('Booking confirmed! Track it in My Bookings.', 'success');
          if (state.user.role === 'customer') switchView('bookings');
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }
  } catch (err) {
    container.innerHTML = `<div class="empty-state">${escapeHtml(err.message)}</div>`;
  }
}

// Customer Bookings View
async function loadCustomerBookings() {
  const list = $('#customerBookingsList');
  list.innerHTML = '<div class="loading-state">Loading your bookings...</div>';

  try {
    const { bookings } = await api.getBookings(state.customerBookingStatus);
    if (!bookings.length) {
      list.innerHTML = '<div class="empty-state">No bookings found for this filter.</div>';
      return;
    }

    list.innerHTML = bookings
      .map(
        (b) => `
      <div class="booking-card">
        <div class="booking-info">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <h4>${escapeHtml(b.category_icon)} ${escapeHtml(b.service_title)}</h4>
            <span class="badge badge-${b.status}">${formatStatus(b.status)}</span>
            <span class="badge badge-${b.payment_status}">${b.payment_status}</span>
          </div>
          <div class="booking-meta">
            <span>📅 ${escapeHtml(b.scheduled_date)} at ${escapeHtml(b.scheduled_time)}</span>
            <span>🛠️ Provider: ${escapeHtml(b.provider_name)}</span>
            <span>📍 ${escapeHtml(b.address)}</span>
            <span><strong>${b.total_price} EGP</strong></span>
          </div>
          ${b.notes ? `<p class="muted" style="margin-top:6px">Note: ${escapeHtml(b.notes)}</p>` : ''}
          ${
            b.review_id
              ? `<p style="margin-top:6px;font-size:0.84rem;color:#059669">Your Rating: ${renderStars(b.review_rating)} — "${escapeHtml(b.review_comment)}"</p>`
              : ''
          }
        </div>
        <div class="booking-actions">
          ${
            b.payment_status === 'unpaid' && b.status !== 'cancelled'
              ? `<button class="btn btn-success btn-sm" data-pay-booking="${b.id}">Pay ${b.total_price} EGP</button>`
              : ''
          }
          ${
            ['pending', 'confirmed'].includes(b.status)
              ? `<button class="btn btn-danger btn-sm" data-cancel-booking="${b.id}">Cancel</button>`
              : ''
          }
          ${
            b.status === 'completed' && !b.review_id
              ? `<button class="btn btn-primary btn-sm" data-review-booking="${b.id}" data-review-title="${escapeHtml(b.service_title)}">Leave Review</button>`
              : ''
          }
        </div>
      </div>`
      )
      .join('');

    list.querySelectorAll('[data-pay-booking]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          await api.payBooking(Number(btn.dataset.payBooking));
          showToast('Payment completed!', 'success');
          loadCustomerBookings();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });

    list.querySelectorAll('[data-cancel-booking]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          await api.updateBookingStatus(Number(btn.dataset.cancelBooking), 'cancelled');
          showToast('Booking cancelled.', 'info');
          loadCustomerBookings();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });

    list.querySelectorAll('[data-review-booking]').forEach((btn) => {
      btn.addEventListener('click', () => {
        $('#reviewForm').reset();
        $('#reviewForm [name="booking_id"]').value = btn.dataset.reviewBooking;
        $('#reviewServiceLabel').textContent = btn.dataset.reviewTitle;
        openModal('reviewModal');
      });
    });
  } catch (err) {
    list.innerHTML = `<div class="empty-state">${escapeHtml(err.message)}</div>`;
  }
}

// Provider Dashboard
async function loadProviderDashboard() {
  const [{ bookings }, { services }] = await Promise.all([
    api.getBookings('all'),
    api.getServices({ providerId: state.user.id, includeUnavailable: 'true' })
  ]);

  const completed = bookings.filter((b) => b.status === 'completed');
  const revenue = bookings
    .filter((b) => b.status !== 'cancelled' && b.payment_status === 'paid')
    .reduce((sum, b) => sum + Number(b.total_price), 0);

  $('#providerKpis').innerHTML = `
    <div class="kpi-card"><div class="kpi-label">Active Services</div><div class="kpi-value">${services.filter((s) => s.is_available).length}</div></div>
    <div class="kpi-card"><div class="kpi-label">Total Bookings</div><div class="kpi-value">${bookings.length}</div></div>
    <div class="kpi-card"><div class="kpi-label">Completed Jobs</div><div class="kpi-value">${completed.length}</div></div>
    <div class="kpi-card"><div class="kpi-label">Paid Revenue</div><div class="kpi-value">${revenue} EGP</div></div>
  `;

  const bookingsList = $('#providerBookingsList');
  if (!bookings.length) {
    bookingsList.innerHTML = '<div class="empty-state">No booking requests yet.</div>';
  } else {
    bookingsList.innerHTML = bookings
      .map(
        (b) => `
      <div class="booking-card">
        <div class="booking-info">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <h4>${escapeHtml(b.service_title)}</h4>
            <span class="badge badge-${b.status}">${formatStatus(b.status)}</span>
            <span class="badge badge-${b.payment_status}">${b.payment_status}</span>
          </div>
          <div class="booking-meta">
            <span>👤 ${escapeHtml(b.customer_name)} (${escapeHtml(b.customer_phone || b.customer_email)})</span>
            <span>📅 ${escapeHtml(b.scheduled_date)} at ${escapeHtml(b.scheduled_time)}</span>
            <span>📍 ${escapeHtml(b.address)}</span>
            <span><strong>${b.total_price} EGP</strong></span>
          </div>
          ${b.notes ? `<p class="muted" style="margin-top:6px">Customer note: ${escapeHtml(b.notes)}</p>` : ''}
        </div>
        <div class="booking-actions">
          ${b.status === 'pending' ? `<button class="btn btn-primary btn-sm" data-set-status="${b.id}" data-status="confirmed">Confirm</button>` : ''}
          ${b.status === 'confirmed' ? `<button class="btn btn-primary btn-sm" data-set-status="${b.id}" data-status="in_progress">Start Job</button>` : ''}
          ${['confirmed', 'in_progress'].includes(b.status) ? `<button class="btn btn-success btn-sm" data-set-status="${b.id}" data-status="completed">Mark Completed</button>` : ''}
          ${['pending', 'confirmed'].includes(b.status) ? `<button class="btn btn-danger btn-sm" data-set-status="${b.id}" data-status="cancelled">Cancel</button>` : ''}
        </div>
      </div>`
      )
      .join('');

    bookingsList.querySelectorAll('[data-set-status]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          await api.updateBookingStatus(Number(btn.dataset.setStatus), btn.dataset.status);
          showToast(`Booking marked as ${formatStatus(btn.dataset.status)}`, 'success');
          loadProviderDashboard();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });
  }

  const servicesGrid = $('#providerServicesGrid');
  if (!services.length) {
    servicesGrid.innerHTML = '<div class="empty-state">You have not added any services yet. Click "+ Add New Service" above.</div>';
  } else {
    servicesGrid.innerHTML = services.map((s) => renderServiceCard(s, true)).join('');

    servicesGrid.querySelectorAll('[data-toggle-service]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const nextAvail = btn.dataset.avail === '1' ? 0 : 1;
        await api.updateService(Number(btn.dataset.toggleService), { is_available: nextAvail });
        showToast(nextAvail ? 'Service activated.' : 'Service paused.', 'info');
        loadProviderDashboard();
      });
    });

    servicesGrid.querySelectorAll('[data-edit-service]').forEach((btn) => {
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
        form.elements.image_url.value = svc.image_url || '';
        form.elements.description.value = svc.description;
        openModal('providerServiceModal');
      });
    });

    servicesGrid.querySelectorAll('[data-delete-service]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('Delete this service permanently?')) return;
        await api.deleteService(Number(btn.dataset.deleteService));
        showToast('Service deleted.', 'info');
        loadProviderDashboard();
      });
    });
  }
}

// Admin Dashboard
async function loadAdminDashboard() {
  const [{ stats }, { users }, { bookings }] = await Promise.all([
    api.getAdminStats(),
    api.getAdminUsers(),
    api.getBookings('all')
  ]);

  $('#adminKpis').innerHTML = `
    <div class="kpi-card"><div class="kpi-label">Total Users</div><div class="kpi-value">${stats.totalUsers}</div></div>
    <div class="kpi-card"><div class="kpi-label">Providers</div><div class="kpi-value">${stats.totalProviders}</div></div>
    <div class="kpi-card"><div class="kpi-label">Listed Services</div><div class="kpi-value">${stats.totalServices}</div></div>
    <div class="kpi-card"><div class="kpi-label">Total Bookings</div><div class="kpi-value">${stats.totalBookings}</div></div>
    <div class="kpi-card"><div class="kpi-label">Paid Revenue</div><div class="kpi-value">${stats.totalRevenue} EGP</div></div>
  `;

  $('#adminUsersTable').innerHTML = users
    .map(
      (u) => `
    <tr>
      <td><strong>${escapeHtml(u.name)}</strong></td>
      <td>${escapeHtml(u.email)}</td>
      <td><span class="badge badge-confirmed">${escapeHtml(u.role)}</span></td>
      <td>${escapeHtml(u.phone || '—')}</td>
      <td><span class="badge ${u.is_active ? 'badge-completed' : 'badge-cancelled'}">${u.is_active ? 'Active' : 'Disabled'}</span></td>
      <td>
        ${
          u.id !== state.user.id
            ? `<button class="btn btn-ghost btn-sm" data-toggle-user="${u.id}">${u.is_active ? 'Disable' : 'Enable'}</button>`
            : '<span class="muted">You</span>'
        }
      </td>
    </tr>`
    )
    .join('');

  $$('[data-toggle-user]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await api.toggleAdminUser(Number(btn.dataset.toggleUser));
        showToast('User status updated.', 'success');
        loadAdminDashboard();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  $('#adminBookingsList').innerHTML = bookings
    .map(
      (b) => `
    <div class="booking-card">
      <div class="booking-info">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <h4>#${b.id} — ${escapeHtml(b.service_title)}</h4>
          <span class="badge badge-${b.status}">${formatStatus(b.status)}</span>
          <span class="badge badge-${b.payment_status}">${b.payment_status}</span>
        </div>
        <div class="booking-meta">
          <span>Customer: ${escapeHtml(b.customer_name)}</span>
          <span>Provider: ${escapeHtml(b.provider_name)}</span>
          <span>📅 ${escapeHtml(b.scheduled_date)} ${escapeHtml(b.scheduled_time)}</span>
          <span><strong>${b.total_price} EGP</strong></span>
        </div>
      </div>
    </div>`
    )
    .join('');
}

// Event Listeners Setup
function bindEvents() {
  $('#brandHome').addEventListener('click', (e) => {
    e.preventDefault();
    switchView('explore');
  });

  $$('.nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });

  // Search & filters
  $('#btnSearch').addEventListener('click', () => {
    state.searchQuery = $('#searchInput').value.trim();
    loadServices();
  });
  $('#searchInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      state.searchQuery = $('#searchInput').value.trim();
      loadServices();
    }
  });
  $('#maxPriceFilter').addEventListener('change', (e) => {
    state.maxPrice = e.target.value;
    loadServices();
  });
  $('#btnClearFilters').addEventListener('click', () => {
    state.searchQuery = '';
    state.selectedCategory = '';
    state.maxPrice = '';
    $('#searchInput').value = '';
    $('#maxPriceFilter').value = '';
    loadCategories();
    loadServices();
  });

  // Customer status tabs
  $$('#customerStatusTabs .tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.customerBookingStatus = btn.dataset.status;
      $$('#customerStatusTabs .tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
      loadCustomerBookings();
    });
  });

  // Auth modals
  $('#btnOpenLogin').addEventListener('click', () => {
    $('#tabLogin').click();
    openModal('authModal');
  });
  $('#btnOpenRegister').addEventListener('click', () => {
    $('#tabRegister').click();
    openModal('authModal');
  });
  $('#tabLogin').addEventListener('click', () => {
    $('#tabLogin').classList.add('active');
    $('#tabRegister').classList.remove('active');
    $('#loginForm').classList.remove('hidden');
    $('#registerForm').classList.add('hidden');
  });
  $('#tabRegister').addEventListener('click', () => {
    $('#tabRegister').classList.add('active');
    $('#tabLogin').classList.remove('active');
    $('#registerForm').classList.remove('hidden');
    $('#loginForm').classList.add('hidden');
  });

  $('#loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      const { token, user } = await api.login({ email: fd.get('email'), password: fd.get('password') });
      api.setToken(token);
      state.user = user;
      updateAuthUI();
      closeModal('authModal');
      showToast(`Welcome back, ${user.name}!`, 'success');
      if (user.role === 'provider') switchView('provider');
      else if (user.role === 'admin') switchView('admin');
      else switchView('explore');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  $('#registerForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      const { token, user } = await api.register({
        name: fd.get('name'),
        email: fd.get('email'),
        password: fd.get('password'),
        role: fd.get('role'),
        phone: fd.get('phone'),
        address: fd.get('address')
      });
      api.setToken(token);
      state.user = user;
      updateAuthUI();
      closeModal('authModal');
      showToast(`Account created! Welcome, ${user.name}.`, 'success');
      if (user.role === 'provider') switchView('provider');
      else switchView('explore');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  // Quick demo logins
  $$('[data-demo]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const creds = {
        customer: ['customer@homecare.com', 'customer123'],
        provider: ['provider@homecare.com', 'provider123'],
        admin: ['admin@homecare.com', 'admin123']
      }[btn.dataset.demo];
      try {
        const { token, user } = await api.login({ email: creds[0], password: creds[1] });
        api.setToken(token);
        state.user = user;
        updateAuthUI();
        showToast(`Logged in as demo ${user.role}: ${user.name}`, 'success');
        if (user.role === 'provider') switchView('provider');
        else if (user.role === 'admin') switchView('admin');
        else switchView('explore');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  $('#btnLogout').addEventListener('click', () => {
    api.setToken(null);
    state.user = null;
    updateAuthUI();
    switchView('explore');
    showToast('Logged out successfully.', 'info');
  });

  // Provider add/edit service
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
      image_url: fd.get('image_url'),
      description: fd.get('description')
    };
    try {
      if (id) {
        await api.updateService(Number(id), payload);
        showToast('Service updated!', 'success');
      } else {
        await api.createService(payload);
        showToast('New service published!', 'success');
      }
      closeModal('providerServiceModal');
      loadCategories();
      loadProviderDashboard();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  // Review submit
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
      showToast('Thank you for your review!', 'success');
      loadCustomerBookings();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  // Close modals
  $$('[data-close]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(btn.dataset.close));
  });
  $$('.modal-backdrop').forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) backdrop.classList.add('hidden');
    });
  });
}

// Bootstrap
async function init() {
  bindEvents();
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
  await loadServices();
}

init();
