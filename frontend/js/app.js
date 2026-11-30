// Main Application Logic
// College Event Registration & Participation Analytics System

class App {
    constructor() {
        this.currentPage = 'dashboard';
        this.api = window.ApiClient;
        this.dbAvailable = false;
        this.lastFocusedElement = null;
        this.data = {
            students: [],
            events: [],
            venues: [],
            departments: [],
            tickets: [],
            registrations: [],
            attendance: [],
            payments: []
        };
        this.pagination = {
            events: { page: 1, limit: 10, total: 0 },
            tickets: { page: 1, limit: 10, total: 0 },
            venues: { page: 1, limit: 10, total: 0 },
            departments: { page: 1, limit: 10, total: 0 },
            students: { page: 1, limit: 10, total: 0 },
            registrations: { page: 1, limit: 10, total: 0 },
            attendance: { page: 1, limit: 10, total: 0 },
            payments: { page: 1, limit: 10, total: 0 }
        };
        this.filters = {
            events: { search: '', status: '' },
            tickets: { search: '', event: '' },
            venues: { search: '' },
            departments: { search: '' },
            students: { search: '', department: '' },
            registrations: { search: '', event: '', status: '' },
            attendance: { search: '', event: '' },
            payments: { search: '', status: '' }
        };
        this.modals = {
            event: { mode: 'add', id: null },
            ticket: { mode: 'add', id: null },
            venue: { mode: 'add', id: null },
            department: { mode: 'add', id: null },
            student: { mode: 'add', id: null },
            registration: { mode: 'add', id: null },
            attendance: { mode: 'add', id: null },
            payment: { mode: 'add', id: null },
            confirm: { callback: null }
        };
        this.init();
    }

    async init() {
        this.bindEvents();
        this.updateDate();
        setInterval(() => this.updateDate(), 60000);
        await this.checkBackendHealth();
        this.loadPage('dashboard');
    }

    bindEvents() {
        // Sidebar navigation and dashboard "View All" links
        document.querySelectorAll('.nav-link, .view-all').forEach((link) => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const page = link.dataset.page;
                if (page) {
                    this.loadPage(page);
                    document.getElementById('sidebar')?.classList.remove('open');
                }
            });
        });

        // Sidebar toggle
        const sidebarToggle = document.getElementById('sidebarToggle');
        const sidebar = document.getElementById('sidebar');
        if (sidebarToggle && sidebar) {
            sidebarToggle.addEventListener('click', () => {
                sidebar.classList.toggle('open');
            });
        }

        // Close sidebar on outside click (mobile)
        document.addEventListener('click', (e) => {
            if (window.innerWidth <= 768 && sidebar && sidebar.classList.contains('open')) {
                if (!sidebar.contains(e.target) && sidebarToggle && !sidebarToggle.contains(e.target)) {
                    sidebar.classList.remove('open');
                }
            }
        });

        // Modal close buttons
        document.querySelectorAll('.modal-close, [id$="ModalCancel"]').forEach((btn) => {
            btn.addEventListener('click', (e) => {
                const modal = e.target.closest('.modal');
                if (modal) this.closeModal(modal.id);
            });
        });

        // Modal overlay click to close
        document.getElementById('modalOverlay')?.addEventListener('click', () => this.closeAllModals());

        // Form submissions
        this.bindForm('eventForm', (data, form) => this.handleEventSubmit(data, form));
        this.bindForm('ticketForm', (data, form) => this.handleTicketSubmit(data, form));
        this.bindForm('venueForm', (data, form) => this.handleVenueSubmit(data, form));
        this.bindForm('departmentForm', (data, form) => this.handleDepartmentSubmit(data, form));
        this.bindForm('studentForm', (data, form) => this.handleStudentSubmit(data, form));
        this.bindForm('registrationForm', (data, form) => this.handleRegistrationSubmit(data, form));
        this.bindForm('attendanceForm', (data, form) => this.handleAttendanceSubmit(data, form));
        this.bindForm('paymentForm', (data, form) => this.handlePaymentSubmit(data, form));

        // Add buttons
        document.getElementById('addEventBtn')?.addEventListener('click', () => this.openEventModal());
        document.getElementById('addTicketBtn')?.addEventListener('click', () => this.openTicketModal());
        document.getElementById('addVenueBtn')?.addEventListener('click', () => this.openVenueModal());
        document.getElementById('addDepartmentBtn')?.addEventListener('click', () => this.openDepartmentModal());
        document.getElementById('addStudentBtn')?.addEventListener('click', () => this.openStudentModal());
        document.getElementById('addRegistrationBtn')?.addEventListener('click', () => this.openRegistrationModal());
        document.getElementById('addAttendanceBtn')?.addEventListener('click', () => this.openAttendanceModal());
        document.getElementById('addPaymentBtn')?.addEventListener('click', () => this.openPaymentModal());

        // Search and filter listeners (filter cached data without redundant API calls)
        this.bindSearch('eventsSearch', () => this.renderFilteredEvents());
        this.bindFilter('eventsStatusFilter', () => this.renderFilteredEvents());

        this.bindSearch('ticketsSearch', () => this.renderFilteredTickets());
        this.bindFilter('ticketsEventFilter', () => this.renderFilteredTickets());

        this.bindSearch('venuesSearch', () => this.renderFilteredVenues());
        this.bindSearch('departmentsSearch', () => this.renderFilteredDepartments());

        this.bindSearch('studentsSearch', () => this.renderFilteredStudents());
        this.bindFilter('studentsDeptFilter', () => this.renderFilteredStudents());

        this.bindSearch('registrationsSearch', () => this.renderFilteredRegistrations());
        this.bindFilter('registrationsEventFilter', () => this.renderFilteredRegistrations());
        this.bindFilter('registrationsStatusFilter', () => this.renderFilteredRegistrations());

        this.bindSearch('attendanceSearch', () => this.renderFilteredAttendance());
        this.bindFilter('attendanceEventFilter', () => this.renderFilteredAttendance());

        this.bindSearch('paymentsSearch', () => this.renderFilteredPayments());
        this.bindFilter('paymentsStatusFilter', () => this.renderFilteredPayments());

        // Confirm modal
        document.getElementById('confirmModalConfirm')?.addEventListener('click', () => {
            const cb = this.modals.confirm.callback;
            this.closeModal('confirmModal');
            if (cb) cb();
        });

        // Check DB button
        document.getElementById('checkDbBtn')?.addEventListener('click', async () => {
            const wasAvailable = this.dbAvailable;
            await this.checkBackendHealth(true);
            if (!wasAvailable && this.dbAvailable) {
                this.loadPage(this.currentPage);
            }
        });

        // Keyboard accessibility: Escape closes modal, Tab stays trapped inside open modal
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                this.closeAllModals();
            } else if (e.key === 'Tab') {
                this.trapModalFocus(e);
            }
        });
    }

    bindForm(formId, handler) {
        const form = document.getElementById(formId);
        if (form) {
            form.addEventListener('submit', (e) => {
                e.preventDefault();
                const formData = new FormData(form);
                const data = Object.fromEntries(formData.entries());
                handler(data, form);
            });
        }
    }

    bindSearch(inputId, handler) {
        const input = document.getElementById(inputId);
        if (input) {
            let timeout;
            input.addEventListener('input', (e) => {
                clearTimeout(timeout);
                timeout = setTimeout(() => {
                    const key = inputId.replace('Search', '');
                    this.filters[key] = this.filters[key] || {};
                    this.filters[key].search = e.target.value;
                    if (this.pagination[key]) {
                        this.pagination[key].page = 1;
                    }
                    handler();
                }, 250);
            });
        }
    }

    bindFilter(selectId, handler) {
        const select = document.getElementById(selectId);
        if (select) {
            select.addEventListener('change', (e) => {
                if (selectId === 'eventsStatusFilter') {
                    this.filters.events.status = e.target.value;
                    this.pagination.events.page = 1;
                } else if (selectId === 'ticketsEventFilter') {
                    this.filters.tickets.event = e.target.value;
                    this.pagination.tickets.page = 1;
                } else if (selectId === 'studentsDeptFilter') {
                    this.filters.students.department = e.target.value;
                    this.pagination.students.page = 1;
                } else if (selectId === 'registrationsEventFilter') {
                    this.filters.registrations.event = e.target.value;
                    this.pagination.registrations.page = 1;
                } else if (selectId === 'registrationsStatusFilter') {
                    this.filters.registrations.status = e.target.value;
                    this.pagination.registrations.page = 1;
                } else if (selectId === 'attendanceEventFilter') {
                    this.filters.attendance.event = e.target.value;
                    this.pagination.attendance.page = 1;
                } else if (selectId === 'paymentsStatusFilter') {
                    this.filters.payments.status = e.target.value;
                    this.pagination.payments.page = 1;
                }
                handler();
            });
        }
    }

    setDbStatusUI(available) {
        this.dbAvailable = Boolean(available);
        const dbStatusEl = document.getElementById('dbStatus');
        if (dbStatusEl) {
            const indicator = dbStatusEl.querySelector('.status-indicator');
            const text = dbStatusEl.querySelector('.status-text');
            if (indicator) {
                indicator.classList.toggle('online', this.dbAvailable);
                indicator.classList.toggle('offline', !this.dbAvailable);
            }
            if (text) {
                text.textContent = this.dbAvailable ? 'Database Online' : 'Database Offline';
            }
        }
        const notice = document.getElementById('offlineNotice');
        if (notice) {
            notice.classList.toggle('hidden', this.dbAvailable);
        }
    }

    async checkBackendHealth(showToast = false) {
        try {
            await this.api.checkHealth();
            const dbHealth = await this.api.checkDbHealth();
            const available = Boolean(dbHealth.data?.available);
            this.setDbStatusUI(available);

            if (showToast) {
                this.showToast(
                    available ? 'success' : 'warning',
                    available ? 'Database connection is active' : 'Database connection unavailable'
                );
            }
        } catch (err) {
            console.error('Health check failed:', err);
            this.setDbStatusUI(false);
            if (showToast) {
                this.showToast('error', 'Failed to reach backend health endpoint');
            }
        }
    }

    loadPage(page) {
        document.querySelectorAll('.nav-link').forEach((link) => {
            link.classList.toggle('active', link.dataset.page === page);
        });

        document.querySelectorAll('.page').forEach((p) => p.classList.add('hidden'));
        document.getElementById(`page-${page}`)?.classList.remove('hidden');

        const titles = {
            dashboard: { title: 'Dashboard', subtitle: 'Overview of college events and registrations' },
            events: { title: 'Events Management', subtitle: 'Manage college events, organizers, and venues' },
            tickets: { title: 'Ticket Categories', subtitle: 'Manage event ticket tiers, pricing, and inventory' },
            venues: { title: 'Venues Management', subtitle: 'Manage campus and external event locations' },
            departments: { title: 'Departments Management', subtitle: 'Manage academic departments and codes' },
            students: { title: 'Student Management', subtitle: 'Manage student profiles and department assignments' },
            registrations: { title: 'Registration Management', subtitle: 'View and manage student event registrations' },
            attendance: { title: 'Attendance Management', subtitle: 'Record and manage event check-ins' },
            payments: { title: 'Payments Management', subtitle: 'Track and record registration payment transactions' },
            analytics: { title: 'Analytics & Reports', subtitle: 'Insights on participation, attendance, and revenue' }
        };

        const titleData = titles[page] || { title: page, subtitle: '' };
        document.getElementById('pageTitle').textContent = titleData.title;
        document.getElementById('pageSubtitle').textContent = titleData.subtitle;

        this.currentPage = page;

        switch (page) {
            case 'dashboard': this.loadDashboard(); break;
            case 'events': this.loadEventsPage(); break;
            case 'tickets': this.loadTicketsPage(); break;
            case 'venues': this.loadVenuesPage(); break;
            case 'departments': this.loadDepartmentsPage(); break;
            case 'students': this.loadStudentsPage(); break;
            case 'registrations': this.loadRegistrationsPage(); break;
            case 'attendance': this.loadAttendancePage(); break;
            case 'payments': this.loadPaymentsPage(); break;
            case 'analytics': this.loadAnalyticsPage(); break;
        }
    }

    // Loading state helpers
    showLoading(containerId) {
        const container = document.getElementById(containerId);
        if (!container || container.querySelector('.loading-overlay')) return;
        const overlay = document.createElement('div');
        overlay.className = 'loading-overlay';
        overlay.innerHTML = '<div class="spinner" aria-label="Loading"></div>';
        container.appendChild(overlay);
    }

    hideLoading(containerId) {
        document.getElementById(containerId)?.querySelector('.loading-overlay')?.remove();
    }

    // Dashboard
    async loadDashboard() {
        if (!this.api.isLiveMode() || !this.dbAvailable) {
            this.setOfflineStats();
            return;
        }

        const requests = [
            ['summary', this.api.getSummary()],
            ['events', this.api.getEvents()],
            ['popularity', this.api.getEventPopularity()],
            ['participation', this.api.getParticipation()]
        ];
        const results = await Promise.allSettled(requests.map(([, promise]) => promise));

        const [summary, events, popularity, participation] = results;
        const failures = results
            .map((result, index) => ({ label: requests[index][0], result }))
            .filter(({ result }) => result.status === 'rejected');

        if (summary.status === 'fulfilled' && summary.value.success) {
            const data = summary.value.data || {};
            document.getElementById('statStudents').textContent = (data.total_students ?? 0).toLocaleString();
            document.getElementById('statEvents').textContent = (data.total_events ?? 0).toLocaleString();
            document.getElementById('statRegistrations').textContent = (data.total_registrations ?? 0).toLocaleString();
            document.getElementById('statAttendance').textContent = (data.total_attendance_records ?? 0).toLocaleString();
            document.getElementById('statRevenue').textContent = this.formatCurrency(data.total_revenue);
        } else {
            this.setOfflineStats();
        }

        if (events.status === 'fulfilled' && events.value.success) {
            this.renderRecentEvents(events.value.data.slice(0, 5));
        } else {
            this.renderEmptyTable('recentEventsBody', 4, 'Unable to load recent events.');
        }

        if (popularity.status === 'fulfilled' && popularity.value.success) {
            this.renderPopularEvents(popularity.value.data.slice(0, 5));
        } else {
            this.renderEmptyTable('popularEventsBody', 3, 'Unable to load popular events.');
        }

        if (participation.status === 'fulfilled' && participation.value.success) {
            this.renderDeptParticipation(participation.value.data);
        } else {
            this.renderEmptyTable('deptParticipationBody', 4, 'Unable to load department participation.');
        }

        if (failures.length > 0) {
            const failedLabels = failures.map(({ label }) => label).join(', ');
            const message = failures[0].result.reason?.message || 'Unknown error';
            if (failures.length === results.length) {
                console.error('Failed to load dashboard:', failures.map(({ result }) => result.reason));
                this.showToast('error', `Failed to load dashboard (${failedLabels}): ${message}`);
            } else {
                console.warn('Some dashboard sections failed to load:', failures.map(({ label, result }) => ({ label, reason: result.reason })));
                this.showToast('warning', `Some dashboard data could not load (${failedLabels}): ${message}`);
            }
        }
    }

    setOfflineStats() {
        document.getElementById('statStudents').textContent = '—';
        document.getElementById('statEvents').textContent = '—';
        document.getElementById('statRegistrations').textContent = '—';
        document.getElementById('statAttendance').textContent = '—';
        document.getElementById('statRevenue').textContent = '—';
        this.renderEmptyTable('recentEventsBody', 4);
        this.renderEmptyTable('popularEventsBody', 3);
        this.renderEmptyTable('deptParticipationBody', 4);
    }

    renderRecentEvents(events) {
        if (!events || events.length === 0) {
            this.renderEmptyTable('recentEventsBody', 4, 'No events recorded yet.');
            return;
        }
        document.getElementById('recentEventsBody').innerHTML = events.map((e) => `
            <tr>
                <td>${this.escapeHtml(e.title)}</td>
                <td>${this.escapeHtml(e.venue_name || '—')}</td>
                <td>${this.formatDateTime(e.start_time)}</td>
                <td>${this.renderStatusBadge(e.status)}</td>
            </tr>
        `).join('');
    }

    renderPopularEvents(events) {
        if (!events || events.length === 0) {
            this.renderEmptyTable('popularEventsBody', 3, 'No events recorded yet.');
            return;
        }
        document.getElementById('popularEventsBody').innerHTML = events.map((e) => `
            <tr>
                <td>${this.escapeHtml(e.title)}</td>
                <td>${(e.registration_count ?? 0).toLocaleString()}</td>
                <td>${this.escapeHtml(e.venue_name || '—')}</td>
            </tr>
        `).join('');
    }

    renderDeptParticipation(departments) {
        if (!departments || departments.length === 0) {
            this.renderEmptyTable('deptParticipationBody', 4, 'No department participation data available.');
            return;
        }
        document.getElementById('deptParticipationBody').innerHTML = departments.map((d) => `
            <tr>
                <td>${this.escapeHtml(d.department_name)} (${this.escapeHtml(d.department_code)})</td>
                <td>${(d.total_students ?? 0).toLocaleString()}</td>
                <td>${(d.total_registrations ?? 0).toLocaleString()}</td>
                <td>${(d.participating_students ?? 0).toLocaleString()}</td>
            </tr>
        `).join('');
    }

    // Events Page
    async loadEventsPage() {
        await Promise.all([this.loadVenuesForSelect(), this.loadOrganizersForSelect()]);
        await this.loadEventsData();
    }

    async loadEventsData() {
        if (!this.api.isLiveMode() || !this.dbAvailable) {
            this.data.events = [];
            this.renderEmptyTable('eventsTableBody', 8);
            this.renderPagination('eventsPagination', 0);
            return;
        }

        this.showLoading('eventsTableContainer');
        try {
            const res = await this.api.getEvents();
            this.data.events = res.success ? res.data : [];
            this.renderFilteredEvents();
        } catch (err) {
            console.error('Failed to load events:', err);
            this.showToast('error', `Failed to load events: ${err.message}`);
            this.renderEmptyTable('eventsTableBody', 8, err.message);
            this.renderPagination('eventsPagination', 0);
        } finally {
            this.hideLoading('eventsTableContainer');
        }
    }

    renderFilteredEvents() {
        let events = this.data.events || [];
        if (this.filters.events.search) {
            const search = this.filters.events.search.toLowerCase();
            events = events.filter((e) =>
                (e.title || '').toLowerCase().includes(search) ||
                (e.venue_name || '').toLowerCase().includes(search) ||
                this.formatFullName(e.organizer_first_name, e.organizer_last_name).toLowerCase().includes(search)
            );
        }
        if (this.filters.events.status) {
            const target = this.filters.events.status.toLowerCase();
            events = events.filter((e) => String(e.status || '').toLowerCase().trim() === target);
        }

        const { page, paginated, total } = this.paginateList('events', events);
        this.pagination.events.page = page;
        this.renderEventsTable(paginated, total);
        this.renderPagination('eventsPagination', total);
    }

    renderEventsTable(events) {
        const tbody = document.getElementById('eventsTableBody');
        if (!events || events.length === 0) {
            const msg = this.filters.events.search || this.filters.events.status
                ? 'No events match your search or filter.'
                : 'No events found.';
            this.renderEmptyTable('eventsTableBody', 8, msg);
            return;
        }
        tbody.innerHTML = events.map((e) => `
            <tr>
                <td>${e.event_id}</td>
                <td>${this.escapeHtml(e.title)}</td>
                <td>${this.escapeHtml(e.venue_name || '—')}</td>
                <td>${this.escapeHtml(this.formatFullName(e.organizer_first_name, e.organizer_last_name))}</td>
                <td>${this.formatDateTime(e.start_time)}</td>
                <td>${this.formatDateTime(e.end_time)}</td>
                <td>${this.renderStatusBadge(e.status)}</td>
                <td>
                    <div class="action-buttons">
                        <button type="button" class="btn-action edit" data-id="${e.event_id}" title="Edit" aria-label="Edit event ${e.event_id}">✏️</button>
                        <button type="button" class="btn-action delete" data-id="${e.event_id}" title="Delete" aria-label="Delete event ${e.event_id}">🗑️</button>
                    </div>
                </td>
            </tr>
        `).join('');

        tbody.querySelectorAll('.btn-action.edit').forEach((btn) => {
            btn.addEventListener('click', () => this.openEventModal(btn.dataset.id));
        });
        tbody.querySelectorAll('.btn-action.delete').forEach((btn) => {
            btn.addEventListener('click', () => this.confirmDelete('event', btn.dataset.id));
        });
    }

    // Tickets Page
    async loadTicketsPage() {
        await this.loadEventsForFilter(['ticketsEventFilter', 'ticketEvent']);
        await this.loadTicketsData();
    }

    async loadTicketsData() {
        if (!this.api.isLiveMode() || !this.dbAvailable) {
            this.data.tickets = [];
            this.renderEmptyTable('ticketsTableBody', 7);
            this.renderPagination('ticketsPagination', 0);
            return;
        }

        this.showLoading('ticketsTableContainer');
        try {
            const res = await this.api.getTickets();
            this.data.tickets = res.success ? res.data : [];
            this.renderFilteredTickets();
        } catch (err) {
            console.error('Failed to load tickets:', err);
            this.showToast('error', `Failed to load tickets: ${err.message}`);
            this.renderEmptyTable('ticketsTableBody', 7, err.message);
            this.renderPagination('ticketsPagination', 0);
        } finally {
            this.hideLoading('ticketsTableContainer');
        }
    }

    renderFilteredTickets() {
        let tickets = this.data.tickets || [];
        if (this.filters.tickets.search) {
            const search = this.filters.tickets.search.toLowerCase();
            tickets = tickets.filter((t) =>
                (t.name || '').toLowerCase().includes(search) ||
                (t.event_title || '').toLowerCase().includes(search)
            );
        }
        if (this.filters.tickets.event) {
            tickets = tickets.filter((t) => String(t.event_id) === String(this.filters.tickets.event));
        }

        const { page, paginated, total } = this.paginateList('tickets', tickets);
        this.pagination.tickets.page = page;
        this.renderTicketsTable(paginated);
        this.renderPagination('ticketsPagination', total);
    }

    renderTicketsTable(tickets) {
        const tbody = document.getElementById('ticketsTableBody');
        if (!tickets || tickets.length === 0) {
            const msg = this.filters.tickets.search || this.filters.tickets.event
                ? 'No tickets match your filter.'
                : 'No tickets found.';
            this.renderEmptyTable('ticketsTableBody', 7, msg);
            return;
        }
        tbody.innerHTML = tickets.map((t) => {
            const saleWindow = (t.sale_start || t.sale_end)
                ? `${this.formatDateTime(t.sale_start)} — ${this.formatDateTime(t.sale_end)}`
                : 'Always open';
            return `
                <tr>
                    <td>${t.ticket_id}</td>
                    <td>${this.escapeHtml(t.event_title || `Event #${t.event_id}`)}</td>
                    <td>${this.escapeHtml(t.name)}</td>
                    <td>${this.formatCurrency(t.price)}</td>
                    <td>${(t.quantity_available ?? 0).toLocaleString()}</td>
                    <td>${saleWindow}</td>
                    <td>
                        <div class="action-buttons">
                            <button type="button" class="btn-action edit" data-id="${t.ticket_id}" title="Edit" aria-label="Edit ticket ${t.ticket_id}">✏️</button>
                            <button type="button" class="btn-action delete" data-id="${t.ticket_id}" title="Delete" aria-label="Delete ticket ${t.ticket_id}">🗑️</button>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');

        tbody.querySelectorAll('.btn-action.edit').forEach((btn) => {
            btn.addEventListener('click', () => this.openTicketModal(btn.dataset.id));
        });
        tbody.querySelectorAll('.btn-action.delete').forEach((btn) => {
            btn.addEventListener('click', () => this.confirmDelete('ticket', btn.dataset.id));
        });
    }

    // Venues Page
    async loadVenuesPage() {
        await this.loadVenuesData();
    }

    async loadVenuesData() {
        if (!this.api.isLiveMode() || !this.dbAvailable) {
            this.data.venues = [];
            this.renderEmptyTable('venuesTableBody', 6);
            this.renderPagination('venuesPagination', 0);
            return;
        }

        this.showLoading('venuesTableContainer');
        try {
            const res = await this.api.getVenues();
            this.data.venues = res.success ? res.data : [];
            this.renderFilteredVenues();
        } catch (err) {
            console.error('Failed to load venues:', err);
            this.showToast('error', `Failed to load venues: ${err.message}`);
            this.renderEmptyTable('venuesTableBody', 6, err.message);
            this.renderPagination('venuesPagination', 0);
        } finally {
            this.hideLoading('venuesTableContainer');
        }
    }

    renderFilteredVenues() {
        let venues = this.data.venues || [];
        if (this.filters.venues.search) {
            const search = this.filters.venues.search.toLowerCase();
            venues = venues.filter((v) =>
                (v.name || '').toLowerCase().includes(search) ||
                (v.city || '').toLowerCase().includes(search) ||
                (v.address || '').toLowerCase().includes(search)
            );
        }

        const { page, paginated, total } = this.paginateList('venues', venues);
        this.pagination.venues.page = page;
        this.renderVenuesTable(paginated);
        this.renderPagination('venuesPagination', total);
    }

    renderVenuesTable(venues) {
        const tbody = document.getElementById('venuesTableBody');
        if (!venues || venues.length === 0) {
            this.renderEmptyTable('venuesTableBody', 6, this.filters.venues.search ? 'No venues match your search.' : 'No venues found.');
            return;
        }
        tbody.innerHTML = venues.map((v) => `
            <tr>
                <td>${v.venue_id}</td>
                <td>${this.escapeHtml(v.name)}</td>
                <td>${this.escapeHtml(v.city || '—')}</td>
                <td>${this.escapeHtml(v.address || '—')}</td>
                <td>${(v.capacity ?? 0).toLocaleString()}</td>
                <td>
                    <div class="action-buttons">
                        <button type="button" class="btn-action edit" data-id="${v.venue_id}" title="Edit" aria-label="Edit venue ${v.venue_id}">✏️</button>
                        <button type="button" class="btn-action delete" data-id="${v.venue_id}" title="Delete" aria-label="Delete venue ${v.venue_id}">🗑️</button>
                    </div>
                </td>
            </tr>
        `).join('');

        tbody.querySelectorAll('.btn-action.edit').forEach((btn) => {
            btn.addEventListener('click', () => this.openVenueModal(btn.dataset.id));
        });
        tbody.querySelectorAll('.btn-action.delete').forEach((btn) => {
            btn.addEventListener('click', () => this.confirmDelete('venue', btn.dataset.id));
        });
    }

    // Departments Page
    async loadDepartmentsPage() {
        await this.loadDepartmentsData();
    }

    async loadDepartmentsData() {
        if (!this.api.isLiveMode() || !this.dbAvailable) {
            this.data.departments = [];
            this.renderEmptyTable('departmentsTableBody', 4);
            this.renderPagination('departmentsPagination', 0);
            return;
        }

        this.showLoading('departmentsTableContainer');
        try {
            const res = await this.api.getDepartments();
            this.data.departments = res.success ? res.data : [];
            this.renderFilteredDepartments();
        } catch (err) {
            console.error('Failed to load departments:', err);
            this.showToast('error', `Failed to load departments: ${err.message}`);
            this.renderEmptyTable('departmentsTableBody', 4, err.message);
            this.renderPagination('departmentsPagination', 0);
        } finally {
            this.hideLoading('departmentsTableContainer');
        }
    }

    renderFilteredDepartments() {
        let depts = this.data.departments || [];
        if (this.filters.departments.search) {
            const search = this.filters.departments.search.toLowerCase();
            depts = depts.filter((d) =>
                (d.department_name || '').toLowerCase().includes(search) ||
                (d.department_code || '').toLowerCase().includes(search)
            );
        }

        const { page, paginated, total } = this.paginateList('departments', depts);
        this.pagination.departments.page = page;
        this.renderDepartmentsTable(paginated);
        this.renderPagination('departmentsPagination', total);
    }

    renderDepartmentsTable(departments) {
        const tbody = document.getElementById('departmentsTableBody');
        if (!departments || departments.length === 0) {
            this.renderEmptyTable('departmentsTableBody', 4, this.filters.departments.search ? 'No departments match your search.' : 'No departments found.');
            return;
        }
        tbody.innerHTML = departments.map((d) => `
            <tr>
                <td>${d.department_id}</td>
                <td>${this.escapeHtml(d.department_name)}</td>
                <td>${this.escapeHtml(d.department_code)}</td>
                <td>
                    <div class="action-buttons">
                        <button type="button" class="btn-action edit" data-id="${d.department_id}" title="Edit" aria-label="Edit department ${d.department_id}">✏️</button>
                        <button type="button" class="btn-action delete" data-id="${d.department_id}" title="Delete" aria-label="Delete department ${d.department_id}">🗑️</button>
                    </div>
                </td>
            </tr>
        `).join('');

        tbody.querySelectorAll('.btn-action.edit').forEach((btn) => {
            btn.addEventListener('click', () => this.openDepartmentModal(btn.dataset.id));
        });
        tbody.querySelectorAll('.btn-action.delete').forEach((btn) => {
            btn.addEventListener('click', () => this.confirmDelete('department', btn.dataset.id));
        });
    }

    // Students Page
    async loadStudentsPage() {
        await this.loadDepartmentsForSelect();
        await this.loadStudentsData();
    }

    async loadStudentsData() {
        if (!this.api.isLiveMode() || !this.dbAvailable) {
            this.data.students = [];
            this.renderEmptyTable('studentsTableBody', 7);
            this.renderPagination('studentsPagination', 0);
            return;
        }

        this.showLoading('studentsTableContainer');
        try {
            const res = await this.api.getStudents();
            this.data.students = res.success ? res.data : [];
            this.renderFilteredStudents();
        } catch (err) {
            console.error('Failed to load students:', err);
            this.showToast('error', `Failed to load students: ${err.message}`);
            this.renderEmptyTable('studentsTableBody', 7, err.message);
            this.renderPagination('studentsPagination', 0);
        } finally {
            this.hideLoading('studentsTableContainer');
        }
    }

    renderFilteredStudents() {
        let students = this.data.students || [];
        if (this.filters.students.search) {
            const search = this.filters.students.search.toLowerCase();
            students = students.filter((s) =>
                (s.first_name || '').toLowerCase().includes(search) ||
                (s.last_name || '').toLowerCase().includes(search) ||
                (s.email || '').toLowerCase().includes(search)
            );
        }
        if (this.filters.students.department) {
            students = students.filter((s) => String(s.department_id) === String(this.filters.students.department));
        }

        const { page, paginated, total } = this.paginateList('students', students);
        this.pagination.students.page = page;
        this.renderStudentsTable(paginated);
        this.renderPagination('studentsPagination', total);
    }

    renderStudentsTable(students) {
        const tbody = document.getElementById('studentsTableBody');
        if (!students || students.length === 0) {
            const msg = this.filters.students.search || this.filters.students.department
                ? 'No students match your search or filter.'
                : 'No students found.';
            this.renderEmptyTable('studentsTableBody', 7, msg);
            return;
        }
        tbody.innerHTML = students.map((s) => `
            <tr>
                <td>${s.student_id}</td>
                <td>${this.escapeHtml(this.formatFullName(s.first_name, s.last_name))}</td>
                <td>${this.escapeHtml(s.email)}</td>
                <td>${this.escapeHtml(s.phone || '—')}</td>
                <td>${this.escapeHtml(s.department_name || '—')}</td>
                <td>${s.year_of_study ?? '—'}</td>
                <td>
                    <div class="action-buttons">
                        <button type="button" class="btn-action edit" data-id="${s.student_id}" title="Edit" aria-label="Edit student ${s.student_id}">✏️</button>
                        <button type="button" class="btn-action delete" data-id="${s.student_id}" title="Delete" aria-label="Delete student ${s.student_id}">🗑️</button>
                    </div>
                </td>
            </tr>
        `).join('');

        tbody.querySelectorAll('.btn-action.edit').forEach((btn) => {
            btn.addEventListener('click', () => this.openStudentModal(btn.dataset.id));
        });
        tbody.querySelectorAll('.btn-action.delete').forEach((btn) => {
            btn.addEventListener('click', () => this.confirmDelete('student', btn.dataset.id));
        });
    }

    // Registrations Page
    async loadRegistrationsPage() {
        await Promise.all([
            this.loadEventsForFilter(['registrationsEventFilter']),
            this.loadStudentsForSelect(),
            this.loadTicketsForSelect()
        ]);
        await this.loadRegistrationsData();
    }

    async loadRegistrationsData() {
        if (!this.api.isLiveMode() || !this.dbAvailable) {
            this.data.registrations = [];
            this.renderEmptyTable('registrationsTableBody', 7);
            this.renderPagination('registrationsPagination', 0);
            return;
        }

        this.showLoading('registrationsTableContainer');
        try {
            const res = await this.api.getRegistrations();
            this.data.registrations = res.success ? res.data : [];
            this.renderFilteredRegistrations();
        } catch (err) {
            console.error('Failed to load registrations:', err);
            this.showToast('error', `Failed to load registrations: ${err.message}`);
            this.renderEmptyTable('registrationsTableBody', 7, err.message);
            this.renderPagination('registrationsPagination', 0);
        } finally {
            this.hideLoading('registrationsTableContainer');
        }
    }

    renderFilteredRegistrations() {
        let regs = this.data.registrations || [];
        if (this.filters.registrations.search) {
            const search = this.filters.registrations.search.toLowerCase();
            regs = regs.filter((r) =>
                this.formatFullName(r.student_first_name, r.student_last_name).toLowerCase().includes(search) ||
                (r.student_email || '').toLowerCase().includes(search)
            );
        }
        if (this.filters.registrations.event) {
            regs = regs.filter((r) => String(r.event_id) === String(this.filters.registrations.event));
        }
        if (this.filters.registrations.status) {
            const target = this.filters.registrations.status.toLowerCase();
            regs = regs.filter((r) => String(r.status || '').toLowerCase().trim() === target);
        }

        const { page, paginated, total } = this.paginateList('registrations', regs);
        this.pagination.registrations.page = page;
        this.renderRegistrationsTable(paginated);
        this.renderPagination('registrationsPagination', total);
    }

    renderRegistrationsTable(regs) {
        const tbody = document.getElementById('registrationsTableBody');
        if (!regs || regs.length === 0) {
            const msg = this.filters.registrations.search || this.filters.registrations.event || this.filters.registrations.status
                ? 'No registrations match your search or filter.'
                : 'No registrations found.';
            this.renderEmptyTable('registrationsTableBody', 7, msg);
            return;
        }
        tbody.innerHTML = regs.map((r) => `
            <tr>
                <td>${r.registration_id}</td>
                <td>${this.escapeHtml(this.formatFullName(r.student_first_name, r.student_last_name))}</td>
                <td>${this.escapeHtml(r.event_title || '—')}</td>
                <td>${this.escapeHtml(r.ticket_name || '—')}</td>
                <td>${this.formatDateTime(r.registration_time)}</td>
                <td>${this.renderStatusBadge(r.status)}</td>
                <td>
                    <div class="action-buttons">
                        <button type="button" class="btn-action edit" data-id="${r.registration_id}" title="Edit" aria-label="Edit registration ${r.registration_id}">✏️</button>
                        <button type="button" class="btn-action delete" data-id="${r.registration_id}" title="Delete" aria-label="Delete registration ${r.registration_id}">🗑️</button>
                    </div>
                </td>
            </tr>
        `).join('');

        tbody.querySelectorAll('.btn-action.edit').forEach((btn) => {
            btn.addEventListener('click', () => this.openRegistrationModal(btn.dataset.id));
        });
        tbody.querySelectorAll('.btn-action.delete').forEach((btn) => {
            btn.addEventListener('click', () => this.confirmDelete('registration', btn.dataset.id));
        });
    }

    // Attendance Page
    async loadAttendancePage() {
        await Promise.all([
            this.loadEventsForFilter(['attendanceEventFilter']),
            this.loadStudentsForSelect()
        ]);
        await this.loadAttendanceData();
        await this.loadRegistrationsForAttendanceSelect();
    }

    async loadAttendanceData() {
        if (!this.api.isLiveMode() || !this.dbAvailable) {
            this.data.attendance = [];
            this.renderEmptyTable('attendanceTableBody', 6);
            this.renderPagination('attendancePagination', 0);
            return;
        }

        this.showLoading('attendanceTableContainer');
        try {
            const res = await this.api.getAttendance();
            this.data.attendance = res.success ? res.data : [];
            this.renderFilteredAttendance();
        } catch (err) {
            console.error('Failed to load attendance:', err);
            this.showToast('error', `Failed to load attendance: ${err.message}`);
            this.renderEmptyTable('attendanceTableBody', 6, err.message);
            this.renderPagination('attendancePagination', 0);
        } finally {
            this.hideLoading('attendanceTableContainer');
        }
    }

    renderFilteredAttendance() {
        let records = this.data.attendance || [];
        if (this.filters.attendance.search) {
            const search = this.filters.attendance.search.toLowerCase();
            records = records.filter((a) =>
                this.formatFullName(a.student_first_name, a.student_last_name).toLowerCase().includes(search)
            );
        }
        if (this.filters.attendance.event) {
            records = records.filter((a) => String(a.event_id) === String(this.filters.attendance.event));
        }

        const { page, paginated, total } = this.paginateList('attendance', records);
        this.pagination.attendance.page = page;
        this.renderAttendanceTable(paginated);
        this.renderPagination('attendancePagination', total);
    }

    renderAttendanceTable(records) {
        const tbody = document.getElementById('attendanceTableBody');
        if (!records || records.length === 0) {
            const msg = this.filters.attendance.search || this.filters.attendance.event
                ? 'No attendance records match your search or filter.'
                : 'No attendance records found.';
            this.renderEmptyTable('attendanceTableBody', 6, msg);
            return;
        }
        tbody.innerHTML = records.map((a) => `
            <tr>
                <td>${a.attendance_id}</td>
                <td>${this.escapeHtml(this.formatFullName(a.student_first_name, a.student_last_name))}</td>
                <td>${this.escapeHtml(a.event_title || '—')}</td>
                <td>${this.formatDateTime(a.checkin_time)}</td>
                <td>${this.escapeHtml(this.formatFullName(a.checked_by_first_name, a.checked_by_last_name))}</td>
                <td>
                    <div class="action-buttons">
                        <button type="button" class="btn-action edit" data-id="${a.attendance_id}" title="Edit" aria-label="Edit attendance ${a.attendance_id}">✏️</button>
                        <button type="button" class="btn-action delete" data-id="${a.attendance_id}" title="Delete" aria-label="Delete attendance ${a.attendance_id}">🗑️</button>
                    </div>
                </td>
            </tr>
        `).join('');

        tbody.querySelectorAll('.btn-action.edit').forEach((btn) => {
            btn.addEventListener('click', () => this.openAttendanceModal(btn.dataset.id));
        });
        tbody.querySelectorAll('.btn-action.delete').forEach((btn) => {
            btn.addEventListener('click', () => this.confirmDelete('attendance', btn.dataset.id));
        });
    }

    // Payments Page
    async loadPaymentsPage() {
        await this.loadPaymentsData();
        await this.loadRegistrationsForPaymentSelect();
    }

    async loadPaymentsData() {
        if (!this.api.isLiveMode() || !this.dbAvailable) {
            this.data.payments = [];
            this.renderEmptyTable('paymentsTableBody', 10);
            this.renderPagination('paymentsPagination', 0);
            return;
        }

        this.showLoading('paymentsTableContainer');
        try {
            const res = await this.api.getPayments();
            this.data.payments = res.success ? res.data : [];
            this.renderFilteredPayments();
        } catch (err) {
            console.error('Failed to load payments:', err);
            this.showToast('error', `Failed to load payments: ${err.message}`);
            this.renderEmptyTable('paymentsTableBody', 10, err.message);
            this.renderPagination('paymentsPagination', 0);
        } finally {
            this.hideLoading('paymentsTableContainer');
        }
    }

    renderFilteredPayments() {
        let payments = this.data.payments || [];
        if (this.filters.payments.search) {
            const search = this.filters.payments.search.toLowerCase();
            payments = payments.filter((p) =>
                this.formatFullName(p.student_first_name, p.student_last_name).toLowerCase().includes(search) ||
                (p.event_title || '').toLowerCase().includes(search) ||
                (p.transaction_reference || '').toLowerCase().includes(search)
            );
        }
        if (this.filters.payments.status) {
            const target = this.filters.payments.status.toLowerCase();
            payments = payments.filter((p) => String(p.status || '').toLowerCase().trim() === target);
        }

        const { page, paginated, total } = this.paginateList('payments', payments);
        this.pagination.payments.page = page;
        this.renderPaymentsTable(paginated);
        this.renderPagination('paymentsPagination', total);
    }

    renderPaymentsTable(payments) {
        const tbody = document.getElementById('paymentsTableBody');
        if (!payments || payments.length === 0) {
            const msg = this.filters.payments.search || this.filters.payments.status
                ? 'No payments match your search or filter.'
                : 'No payment records found.';
            this.renderEmptyTable('paymentsTableBody', 10, msg);
            return;
        }
        tbody.innerHTML = payments.map((p) => `
            <tr>
                <td>${p.payment_id}</td>
                <td>#${p.registration_id}</td>
                <td>${this.escapeHtml(this.formatFullName(p.student_first_name, p.student_last_name))}</td>
                <td>${this.escapeHtml(p.event_title || '—')}</td>
                <td>${this.formatCurrency(p.amount)}</td>
                <td>${this.escapeHtml(p.payment_method || '—')}</td>
                <td>${this.formatDateTime(p.payment_time)}</td>
                <td>${this.renderStatusBadge(p.status || 'pending')}</td>
                <td>${this.escapeHtml(p.transaction_reference || '—')}</td>
                <td>
                    <div class="action-buttons">
                        <button type="button" class="btn-action edit" data-id="${p.payment_id}" title="Edit" aria-label="Edit payment ${p.payment_id}">✏️</button>
                        <button type="button" class="btn-action delete" data-id="${p.payment_id}" title="Delete" aria-label="Delete payment ${p.payment_id}">🗑️</button>
                    </div>
                </td>
            </tr>
        `).join('');

        tbody.querySelectorAll('.btn-action.edit').forEach((btn) => {
            btn.addEventListener('click', () => this.openPaymentModal(btn.dataset.id));
        });
        tbody.querySelectorAll('.btn-action.delete').forEach((btn) => {
            btn.addEventListener('click', () => this.confirmDelete('payment', btn.dataset.id));
        });
    }

    // Analytics Page
    async loadAnalyticsPage() {
        if (!this.api.isLiveMode() || !this.dbAvailable) {
            this.renderEmptyAnalytics();
            return;
        }

        try {
            const [participation, popularity, attendance, revenue, payments] = await Promise.all([
                this.api.getParticipation(),
                this.api.getEventPopularity(),
                this.api.getAttendanceAnalytics(),
                this.api.getRevenue(),
                this.api.getPaymentMethods()
            ]);

            if (participation.success) this.renderAnalyticsDept(participation.data);
            if (popularity.success) this.renderAnalyticsEvent(popularity.data);
            if (attendance.success) this.renderAnalyticsAttendance(attendance.data);
            if (revenue.success) this.renderAnalyticsRevenue(revenue.data);
            if (payments.success) this.renderAnalyticsPayments(payments.data);
        } catch (err) {
            console.error('Failed to load analytics:', err);
            this.showToast('error', `Failed to load analytics: ${err.message}`);
            this.renderEmptyAnalytics();
        }
    }

    renderEmptyAnalytics() {
        ['analyticsDeptBody', 'analyticsEventBody', 'analyticsAttendanceBody', 'analyticsRevenueBody', 'analyticsPaymentBody']
            .forEach((id) => this.renderEmptyTable(id, 4));
    }

    renderAnalyticsDept(data) {
        const tbody = document.getElementById('analyticsDeptBody');
        if (!data || data.length === 0) {
            this.renderEmptyTable('analyticsDeptBody', 4, 'No department participation data.');
            return;
        }
        tbody.innerHTML = data.map((d) => `
            <tr>
                <td>${this.escapeHtml(d.department_name)} (${this.escapeHtml(d.department_code)})</td>
                <td>${(d.total_students ?? 0).toLocaleString()}</td>
                <td>${(d.total_registrations ?? 0).toLocaleString()}</td>
                <td>${(d.participating_students ?? 0).toLocaleString()}</td>
            </tr>
        `).join('');
    }

    renderAnalyticsEvent(data) {
        const tbody = document.getElementById('analyticsEventBody');
        if (!data || data.length === 0) {
            this.renderEmptyTable('analyticsEventBody', 4, 'No event popularity data.');
            return;
        }
        tbody.innerHTML = data.map((e) => `
            <tr>
                <td>${this.escapeHtml(e.title)}</td>
                <td>${(e.registration_count ?? 0).toLocaleString()}</td>
                <td>${(e.unique_students ?? 0).toLocaleString()}</td>
                <td>${this.escapeHtml(e.venue_name || '—')}</td>
            </tr>
        `).join('');
    }

    renderAnalyticsAttendance(data) {
        const tbody = document.getElementById('analyticsAttendanceBody');
        if (!data || data.length === 0) {
            this.renderEmptyTable('analyticsAttendanceBody', 4, 'No attendance analytics data.');
            return;
        }
        tbody.innerHTML = data.map((e) => `
            <tr>
                <td>${this.escapeHtml(e.title)}</td>
                <td>${(e.registered_count ?? 0).toLocaleString()}</td>
                <td>${(e.attended_count ?? 0).toLocaleString()}</td>
                <td>${e.attendance_percentage ?? 0}%</td>
            </tr>
        `).join('');
    }

    renderAnalyticsRevenue(data) {
        const tbody = document.getElementById('analyticsRevenueBody');
        if (!data || data.length === 0) {
            this.renderEmptyTable('analyticsRevenueBody', 4, 'No revenue analytics data.');
            return;
        }
        tbody.innerHTML = data.map((e) => `
            <tr>
                <td>${this.escapeHtml(e.title)}</td>
                <td>${(e.total_registrations ?? 0).toLocaleString()}</td>
                <td>${this.formatCurrency(e.total_revenue)}</td>
                <td>${this.formatCurrency(e.average_payment)}</td>
            </tr>
        `).join('');
    }

    renderAnalyticsPayments(data) {
        const tbody = document.getElementById('analyticsPaymentBody');
        if (!data || data.length === 0) {
            this.renderEmptyTable('analyticsPaymentBody', 4, 'No payment method data.');
            return;
        }
        tbody.innerHTML = data.map((p) => `
            <tr>
                <td>${this.escapeHtml(p.payment_method || '—')}</td>
                <td>${(p.payment_count ?? 0).toLocaleString()}</td>
                <td>${this.formatCurrency(p.total_amount)}</td>
                <td>${this.formatCurrency(p.average_amount)}</td>
            </tr>
        `).join('');
    }

    // Dropdown Helpers (preserving filter selection across page revisits)
    async loadDepartmentsForSelect() {
        if (!this.api.isLiveMode() || !this.dbAvailable) return;
        try {
            const res = await this.api.getDepartments();
            if (res.success) {
                const select = document.getElementById('studentDepartment');
                const filter = document.getElementById('studentsDeptFilter');
                const options = res.data.map((d) => `<option value="${d.department_id}">${this.escapeHtml(d.department_name)}</option>`).join('');
                if (select) select.innerHTML = '<option value="">Select Department</option>' + options;
                if (filter) {
                    filter.innerHTML = '<option value="">All Departments</option>' + options;
                    this.restoreFilterSelect(filter, this.filters.students, 'department');
                }
            }
        } catch (err) {
            console.error('Failed to load departments:', err);
            this.showToast('error', `Failed to load departments: ${err.message}`);
        }
    }

    async loadOrganizersForSelect() {
        if (!this.api.isLiveMode() || !this.dbAvailable) return;
        try {
            const res = await this.api.getStudents();
            if (res.success) {
                const select = document.getElementById('eventOrganizer');
                const options = res.data.map((s) => `<option value="${s.student_id}">${this.escapeHtml(this.formatFullName(s.first_name, s.last_name))}</option>`).join('');
                if (select) select.innerHTML = '<option value="">Select Organizer</option>' + options;
            }
        } catch (err) {
            console.error('Failed to load organizers:', err);
            this.showToast('error', `Failed to load organizers: ${err.message}`);
        }
    }

    async loadVenuesForSelect() {
        if (!this.api.isLiveMode() || !this.dbAvailable) return;
        try {
            const res = await this.api.getVenues();
            if (res.success) {
                const select = document.getElementById('eventVenue');
                const options = res.data.map((v) => `<option value="${v.venue_id}">${this.escapeHtml(v.name)}</option>`).join('');
                if (select) select.innerHTML = '<option value="">Select Venue</option>' + options;
            }
        } catch (err) {
            console.error('Failed to load venues:', err);
            this.showToast('error', `Failed to load venues: ${err.message}`);
        }
    }

    async loadEventsForFilter(selectIds) {
        if (!this.api.isLiveMode() || !this.dbAvailable) return;
        try {
            const res = await this.api.getEvents();
            if (res.success) {
                const options = res.data.map((e) => `<option value="${e.event_id}">#${e.event_id} - ${this.escapeHtml(e.title)}</option>`).join('');
                selectIds.forEach((id) => {
                    const select = document.getElementById(id);
                    if (!select) return;
                    const isFilter = id.endsWith('Filter');
                    select.innerHTML = `<option value="">${isFilter ? 'All Events' : 'Select Event'}</option>` + options;
                    if (id === 'ticketsEventFilter') this.restoreFilterSelect(select, this.filters.tickets, 'event');
                    if (id === 'registrationsEventFilter') this.restoreFilterSelect(select, this.filters.registrations, 'event');
                    if (id === 'attendanceEventFilter') this.restoreFilterSelect(select, this.filters.attendance, 'event');
                });
            }
        } catch (err) {
            console.error('Failed to load events for select:', err);
            this.showToast('error', `Failed to load events list: ${err.message}`);
        }
    }

    restoreFilterSelect(selectEl, filterObj, filterKey) {
        const saved = filterObj[filterKey];
        if (!saved) return;
        const exists = Array.from(selectEl.options).some((opt) => opt.value === String(saved));
        if (exists) {
            selectEl.value = String(saved);
        } else {
            filterObj[filterKey] = '';
            selectEl.value = '';
        }
    }

    async loadStudentsForSelect() {
        if (!this.api.isLiveMode() || !this.dbAvailable) return;
        try {
            const res = await this.api.getStudents();
            if (res.success) {
                const selects = ['regStudent', 'attCheckedBy'];
                const options = res.data.map((s) => `<option value="${s.student_id}">${this.escapeHtml(this.formatFullName(s.first_name, s.last_name))}</option>`).join('');
                selects.forEach((id) => {
                    const select = document.getElementById(id);
                    if (select) {
                        const placeholder = id === 'attCheckedBy' ? 'Select Coordinator' : 'Select Student';
                        select.innerHTML = `<option value="">${placeholder}</option>` + options;
                    }
                });
            }
        } catch (err) {
            console.error('Failed to load students for select:', err);
            this.showToast('error', `Failed to load students list: ${err.message}`);
        }
    }

    async loadTicketsForSelect() {
        if (!this.api.isLiveMode() || !this.dbAvailable) return;
        try {
            const res = await this.api.getTickets();
            if (res.success) {
                const select = document.getElementById('regTicket');
                const options = res.data.map((t) => `<option value="${t.ticket_id}">${this.escapeHtml(t.name)} - ${this.escapeHtml(t.event_title || 'Event')} (${this.formatCurrency(t.price)}, ${t.quantity_available} left)</option>`).join('');
                if (select) select.innerHTML = '<option value="">Select Ticket</option>' + options;
            }
        } catch (err) {
            console.error('Failed to load tickets:', err);
            this.showToast('error', `Failed to load tickets list: ${err.message}`);
        }
    }

    async loadRegistrationsForAttendanceSelect(includeRegistrationId = null) {
        if (!this.api.isLiveMode() || !this.dbAvailable) return;
        try {
            const res = await this.api.getRegistrations();
            if (res.success) {
                const attendedRegIds = new Set((this.data.attendance || []).map((a) => String(a.registration_id)));
                const eligible = res.data.filter((r) => {
                    if (includeRegistrationId && String(r.registration_id) === String(includeRegistrationId)) {
                        return true;
                    }
                    return r.status === 'confirmed' && !attendedRegIds.has(String(r.registration_id));
                });
                const select = document.getElementById('attRegistration');
                const options = eligible.map((r) => {
                    const name = this.formatFullName(r.student_first_name, r.student_last_name);
                    const ticket = r.ticket_name ? ` - ${r.ticket_name}` : '';
                    return `<option value="${r.registration_id}">#${r.registration_id} - ${this.escapeHtml(name)} - ${this.escapeHtml(r.event_title || 'Event')}${this.escapeHtml(ticket)}</option>`;
                }).join('');
                if (select) select.innerHTML = '<option value="">Select Registration</option>' + options;
            }
        } catch (err) {
            console.error('Failed to load registrations for attendance:', err);
            this.showToast('error', `Failed to load registrations list: ${err.message}`);
        }
    }

    async loadRegistrationsForPaymentSelect(includeRegistrationId = null) {
        if (!this.api.isLiveMode() || !this.dbAvailable) return;
        try {
            const res = await this.api.getRegistrations();
            if (res.success) {
                const paidRegIds = new Set((this.data.payments || []).map((p) => String(p.registration_id)));
                const eligible = res.data.filter((r) => {
                    if (includeRegistrationId && String(r.registration_id) === String(includeRegistrationId)) {
                        return true;
                    }
                    return !paidRegIds.has(String(r.registration_id));
                });
                const select = document.getElementById('payRegistration');
                const options = eligible.map((r) => {
                    const name = this.formatFullName(r.student_first_name, r.student_last_name);
                    return `<option value="${r.registration_id}">#${r.registration_id} - ${this.escapeHtml(name)} - ${this.escapeHtml(r.event_title || 'Event')}</option>`;
                }).join('');
                if (select) select.innerHTML = '<option value="">Select Registration</option>' + options;
            }
        } catch (err) {
            console.error('Failed to load registrations for payment:', err);
            this.showToast('error', `Failed to load registrations list: ${err.message}`);
        }
    }

    // Modals
    async openEventModal(id = null) {
        this.modals.event = { mode: id ? 'edit' : 'add', id };
        const form = document.getElementById('eventForm');
        form.reset();
        document.getElementById('eventId').value = '';
        document.getElementById('eventModalTitle').textContent = id ? 'Edit Event' : 'Add Event';

        if (id) {
            const loaded = await this.loadEventForEdit(id);
            if (!loaded) return;
        }
        this.openModal('eventModal');
    }

    async loadEventForEdit(id) {
        if (!this.api.isLiveMode() || !this.dbAvailable) return false;
        try {
            const res = await this.api.getEvent(id);
            if (res.success) {
                const e = res.data;
                document.getElementById('eventId').value = e.event_id;
                document.getElementById('eventTitle').value = e.title;
                document.getElementById('eventDescription').value = e.description || '';
                document.getElementById('eventStartTime').value = this.formatDateTimeForInput(e.start_time);
                document.getElementById('eventEndTime').value = this.formatDateTimeForInput(e.end_time);
                document.getElementById('eventStatus').value = e.status;
                document.getElementById('eventOrganizer').value = e.organizer_id;
                document.getElementById('eventVenue').value = e.venue_id;
                return true;
            }
        } catch (err) {
            console.error('Failed to load event for edit:', err);
            this.showToast('error', `Failed to load event: ${err.message}`);
        }
        return false;
    }

    async openTicketModal(id = null) {
        this.modals.ticket = { mode: id ? 'edit' : 'add', id };
        const form = document.getElementById('ticketForm');
        form.reset();
        document.getElementById('ticketId').value = '';
        document.getElementById('ticketModalTitle').textContent = id ? 'Edit Ticket' : 'Add Ticket';

        if (id) {
            try {
                const res = await this.api.getTicket(id);
                if (res.success) {
                    const t = res.data;
                    document.getElementById('ticketId').value = t.ticket_id;
                    document.getElementById('ticketEvent').value = t.event_id;
                    document.getElementById('ticketName').value = t.name;
                    document.getElementById('ticketPrice').value = t.price;
                    document.getElementById('ticketQuantity').value = t.quantity_available;
                    document.getElementById('ticketSaleStart').value = this.formatDateTimeForInput(t.sale_start);
                    document.getElementById('ticketSaleEnd').value = this.formatDateTimeForInput(t.sale_end);
                }
            } catch (err) {
                this.showToast('error', `Failed to load ticket: ${err.message}`);
                return;
            }
        }
        this.openModal('ticketModal');
    }

    async openVenueModal(id = null) {
        this.modals.venue = { mode: id ? 'edit' : 'add', id };
        const form = document.getElementById('venueForm');
        form.reset();
        document.getElementById('venueId').value = '';
        document.getElementById('venueModalTitle').textContent = id ? 'Edit Venue' : 'Add Venue';

        if (id) {
            try {
                const res = await this.api.getVenue(id);
                if (res.success) {
                    const v = res.data;
                    document.getElementById('venueId').value = v.venue_id;
                    document.getElementById('venueName').value = v.name;
                    document.getElementById('venueCapacity').value = v.capacity;
                    document.getElementById('venueAddress').value = v.address || '';
                    document.getElementById('venueCity').value = v.city || '';
                    document.getElementById('venueState').value = v.state || '';
                    document.getElementById('venueCountry').value = v.country || '';
                    document.getElementById('venuePostalCode').value = v.postal_code || '';
                }
            } catch (err) {
                this.showToast('error', `Failed to load venue: ${err.message}`);
                return;
            }
        }
        this.openModal('venueModal');
    }

    async openDepartmentModal(id = null) {
        this.modals.department = { mode: id ? 'edit' : 'add', id };
        const form = document.getElementById('departmentForm');
        form.reset();
        document.getElementById('departmentId').value = '';
        document.getElementById('departmentModalTitle').textContent = id ? 'Edit Department' : 'Add Department';

        if (id) {
            try {
                const res = await this.api.getDepartment(id);
                if (res.success) {
                    const d = res.data;
                    document.getElementById('departmentId').value = d.department_id;
                    document.getElementById('departmentName').value = d.department_name;
                    document.getElementById('departmentCode').value = d.department_code;
                }
            } catch (err) {
                this.showToast('error', `Failed to load department: ${err.message}`);
                return;
            }
        }
        this.openModal('departmentModal');
    }

    async openStudentModal(id = null) {
        this.modals.student = { mode: id ? 'edit' : 'add', id };
        const form = document.getElementById('studentForm');
        form.reset();
        document.getElementById('studentId').value = '';
        document.getElementById('studentModalTitle').textContent = id ? 'Edit Student' : 'Add Student';

        if (id) {
            const loaded = await this.loadStudentForEdit(id);
            if (!loaded) return;
        }
        this.openModal('studentModal');
    }

    async loadStudentForEdit(id) {
        if (!this.api.isLiveMode() || !this.dbAvailable) return false;
        try {
            const res = await this.api.getStudent(id);
            if (res.success) {
                const s = res.data;
                document.getElementById('studentId').value = s.student_id;
                document.getElementById('studentFirstName').value = s.first_name;
                document.getElementById('studentLastName').value = s.last_name;
                document.getElementById('studentEmail').value = s.email;
                document.getElementById('studentPhone').value = s.phone || '';
                document.getElementById('studentDepartment').value = s.department_id;
                document.getElementById('studentYear').value = s.year_of_study;
                return true;
            }
        } catch (err) {
            console.error('Failed to load student for edit:', err);
            this.showToast('error', `Failed to load student: ${err.message}`);
        }
        return false;
    }

    async openRegistrationModal(id = null) {
        this.modals.registration = { mode: id ? 'edit' : 'add', id };
        const form = document.getElementById('registrationForm');
        form.reset();
        document.getElementById('registrationId').value = '';
        const studentSel = document.getElementById('regStudent');
        const ticketSel = document.getElementById('regTicket');
        studentSel.disabled = Boolean(id);
        ticketSel.disabled = Boolean(id);
        document.getElementById('registrationModalTitle').textContent = id ? 'Edit Registration' : 'New Registration';

        if (id) {
            try {
                const res = await this.api.getRegistration(id);
                if (res.success) {
                    const r = res.data;
                    document.getElementById('registrationId').value = r.registration_id;
                    studentSel.value = r.student_id;
                    ticketSel.value = r.ticket_id;
                    document.getElementById('regTime').value = this.formatDateTimeForInput(r.registration_time);
                    document.getElementById('regStatus').value = r.status;
                }
            } catch (err) {
                this.showToast('error', `Failed to load registration: ${err.message}`);
                return;
            }
        } else {
            document.getElementById('regTime').value = this.formatDateTimeForInput(new Date());
        }
        this.openModal('registrationModal');
    }

    async openAttendanceModal(id = null) {
        this.modals.attendance = { mode: id ? 'edit' : 'add', id };
        const form = document.getElementById('attendanceForm');
        form.reset();
        document.getElementById('attendanceId').value = '';
        const regSel = document.getElementById('attRegistration');
        regSel.disabled = Boolean(id);
        document.getElementById('attendanceModalTitle').textContent = id ? 'Edit Attendance' : 'Mark Attendance';

        if (id) {
            const record = (this.data.attendance || []).find((a) => String(a.attendance_id) === String(id));
            if (!record) {
                this.showToast('error', 'Attendance record not found');
                return;
            }
            await this.loadRegistrationsForAttendanceSelect(record.registration_id);
            document.getElementById('attendanceId').value = record.attendance_id;
            regSel.value = record.registration_id;
            document.getElementById('attCheckinTime').value = this.formatDateTimeForInput(record.checkin_time);
            document.getElementById('attCheckedBy').value = record.checked_by || '';
        } else {
            await this.loadRegistrationsForAttendanceSelect();
            document.getElementById('attCheckinTime').value = this.formatDateTimeForInput(new Date());
        }
        this.openModal('attendanceModal');
    }

    async openPaymentModal(id = null) {
        this.modals.payment = { mode: id ? 'edit' : 'add', id };
        const form = document.getElementById('paymentForm');
        form.reset();
        document.getElementById('paymentId').value = '';
        const regSel = document.getElementById('payRegistration');
        regSel.disabled = Boolean(id);
        document.getElementById('paymentModalTitle').textContent = id ? 'Edit Payment' : 'Record Payment';

        if (id) {
            try {
                const res = await this.api.getPayment(id);
                if (res.success) {
                    const p = res.data;
                    await this.loadRegistrationsForPaymentSelect(p.registration_id);
                    document.getElementById('paymentId').value = p.payment_id;
                    regSel.value = p.registration_id;
                    document.getElementById('payAmount').value = p.amount;
                    document.getElementById('payMethod').value = p.payment_method || 'card';
                    document.getElementById('payTime').value = this.formatDateTimeForInput(p.payment_time);
                    document.getElementById('payStatus').value = p.status || 'completed';
                    document.getElementById('payTxRef').value = p.transaction_reference || '';
                }
            } catch (err) {
                this.showToast('error', `Failed to load payment: ${err.message}`);
                return;
            }
        } else {
            await this.loadRegistrationsForPaymentSelect();
            document.getElementById('payTime').value = this.formatDateTimeForInput(new Date());
        }
        this.openModal('paymentModal');
    }

    openModal(modalId) {
        const modal = document.getElementById(modalId);
        const overlay = document.getElementById('modalOverlay');
        if (modal && overlay) {
            this.lastFocusedElement = document.activeElement;
            modal.classList.remove('hidden');
            overlay.classList.remove('hidden');
            document.body.style.overflow = 'hidden';
            setTimeout(() => {
                const firstFocusable = modal.querySelector('input:not([type="hidden"]):not(:disabled), select:not(:disabled), textarea:not(:disabled), button:not(.modal-close)');
                if (firstFocusable) firstFocusable.focus();
            }, 80);
        }
    }

    closeModal(modalId) {
        document.getElementById(modalId)?.classList.add('hidden');
        document.getElementById('modalOverlay')?.classList.add('hidden');
        document.body.style.overflow = '';
        if (modalId === 'confirmModal') {
            this.modals.confirm.callback = null;
        }
        if (this.lastFocusedElement && typeof this.lastFocusedElement.focus === 'function') {
            this.lastFocusedElement.focus();
            this.lastFocusedElement = null;
        }
    }

    closeAllModals() {
        document.querySelectorAll('.modal').forEach((m) => m.classList.add('hidden'));
        document.getElementById('modalOverlay')?.classList.add('hidden');
        document.body.style.overflow = '';
        this.modals.confirm.callback = null;
        if (this.lastFocusedElement && typeof this.lastFocusedElement.focus === 'function') {
            this.lastFocusedElement.focus();
            this.lastFocusedElement = null;
        }
    }

    trapModalFocus(e) {
        const openModal = document.querySelector('.modal:not(.hidden)');
        if (!openModal) return;
        const focusable = Array.from(openModal.querySelectorAll(
            'button:not(:disabled), input:not([type="hidden"]):not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'
        ));
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
        }
    }

    async withSubmitLock(form, task) {
        if (!this.api.isLiveMode() || !this.dbAvailable) {
            this.showToast('warning', 'Database is unavailable. Connect to MySQL to save changes.');
            return;
        }
        const submitBtn = form?.querySelector('button[type="submit"]');
        if (submitBtn) submitBtn.disabled = true;
        try {
            await task();
        } finally {
            if (submitBtn) submitBtn.disabled = false;
        }
    }

    // Form Handlers
    async handleEventSubmit(data, form) {
        const start = this.formatDateTimeForApi(data.start_time);
        const end = this.formatDateTimeForApi(data.end_time);
        if (start && end && end <= start) {
            this.showToast('error', 'End time must be later than start time');
            return;
        }

        await this.withSubmitLock(form, async () => {
            try {
                const { event_id, ...eventData } = data;
                eventData.start_time = start;
                eventData.end_time = end;
                eventData.organizer_id = parseInt(eventData.organizer_id, 10);
                eventData.venue_id = parseInt(eventData.venue_id, 10);

                const isEdit = this.modals.event.mode === 'edit' && this.modals.event.id;
                const res = isEdit
                    ? await this.api.updateEvent(this.modals.event.id, eventData)
                    : await this.api.createEvent(eventData);

                if (res.success) {
                    this.showToast('success', `Event ${isEdit ? 'updated' : 'created'} successfully`);
                    this.closeModal('eventModal');
                    await this.loadEventsData();
                }
            } catch (err) {
                this.showToast('error', err.message);
            }
        });
    }

    async handleTicketSubmit(data, form) {
        const saleStart = this.formatDateTimeForApi(data.sale_start);
        const saleEnd = this.formatDateTimeForApi(data.sale_end);
        if (saleStart && saleEnd && saleEnd < saleStart) {
            this.showToast('error', 'Sale end must not be earlier than sale start');
            return;
        }

        await this.withSubmitLock(form, async () => {
            try {
                const payload = {
                    event_id: parseInt(data.event_id, 10),
                    name: data.name,
                    price: parseFloat(data.price),
                    quantity_available: parseInt(data.quantity_available, 10),
                    sale_start: saleStart,
                    sale_end: saleEnd
                };

                const isEdit = this.modals.ticket.mode === 'edit' && this.modals.ticket.id;
                const res = isEdit
                    ? await this.api.updateTicket(this.modals.ticket.id, payload)
                    : await this.api.createTicket(payload);

                if (res.success) {
                    this.showToast('success', `Ticket ${isEdit ? 'updated' : 'created'} successfully`);
                    this.closeModal('ticketModal');
                    await this.loadTicketsData();
                }
            } catch (err) {
                this.showToast('error', err.message);
            }
        });
    }

    async handleVenueSubmit(data, form) {
        await this.withSubmitLock(form, async () => {
            try {
                const { venue_id, ...venueData } = data;
                venueData.capacity = parseInt(venueData.capacity, 10);

                const isEdit = this.modals.venue.mode === 'edit' && this.modals.venue.id;
                const res = isEdit
                    ? await this.api.updateVenue(this.modals.venue.id, venueData)
                    : await this.api.createVenue(venueData);

                if (res.success) {
                    this.showToast('success', `Venue ${isEdit ? 'updated' : 'created'} successfully`);
                    this.closeModal('venueModal');
                    await this.loadVenuesData();
                }
            } catch (err) {
                this.showToast('error', err.message);
            }
        });
    }

    async handleDepartmentSubmit(data, form) {
        await this.withSubmitLock(form, async () => {
            try {
                const { department_id, ...deptData } = data;
                const isEdit = this.modals.department.mode === 'edit' && this.modals.department.id;
                const res = isEdit
                    ? await this.api.updateDepartment(this.modals.department.id, deptData)
                    : await this.api.createDepartment(deptData);

                if (res.success) {
                    this.showToast('success', `Department ${isEdit ? 'updated' : 'created'} successfully`);
                    this.closeModal('departmentModal');
                    await this.loadDepartmentsData();
                }
            } catch (err) {
                this.showToast('error', err.message);
            }
        });
    }

    async handleStudentSubmit(data, form) {
        await this.withSubmitLock(form, async () => {
            try {
                const { student_id, ...studentData } = data;
                studentData.department_id = parseInt(studentData.department_id, 10);
                studentData.year_of_study = parseInt(studentData.year_of_study, 10);

                const isEdit = this.modals.student.mode === 'edit' && this.modals.student.id;
                const res = isEdit
                    ? await this.api.updateStudent(this.modals.student.id, studentData)
                    : await this.api.createStudent(studentData);

                if (res.success) {
                    this.showToast('success', `Student ${isEdit ? 'updated' : 'created'} successfully`);
                    this.closeModal('studentModal');
                    await this.loadStudentsData();
                }
            } catch (err) {
                this.showToast('error', err.message);
            }
        });
    }

    async handleRegistrationSubmit(data, form) {
        await this.withSubmitLock(form, async () => {
            try {
                const isEdit = this.modals.registration.mode === 'edit' && this.modals.registration.id;
                const payload = isEdit
                    ? {
                        registration_time: this.formatDateTimeForApi(data.registration_time),
                        status: data.status || 'confirmed'
                    }
                    : {
                        student_id: parseInt(data.student_id, 10),
                        ticket_id: parseInt(data.ticket_id, 10),
                        registration_time: this.formatDateTimeForApi(data.registration_time),
                        status: data.status || 'confirmed'
                    };

                const res = isEdit
                    ? await this.api.updateRegistration(this.modals.registration.id, payload)
                    : await this.api.createRegistration(payload);

                if (res.success) {
                    this.showToast('success', `Registration ${isEdit ? 'updated' : 'created'} successfully`);
                    this.closeModal('registrationModal');
                    await this.loadRegistrationsData();
                    await this.loadTicketsForSelect();
                }
            } catch (err) {
                this.showToast('error', err.message);
            }
        });
    }

    async handleAttendanceSubmit(data, form) {
        await this.withSubmitLock(form, async () => {
            try {
                const isEdit = this.modals.attendance.mode === 'edit' && this.modals.attendance.id;
                const payload = isEdit
                    ? {
                        checkin_time: this.formatDateTimeForApi(data.checkin_time),
                        checked_by: data.checked_by ? parseInt(data.checked_by, 10) : null
                    }
                    : {
                        registration_id: parseInt(data.registration_id, 10),
                        checkin_time: this.formatDateTimeForApi(data.checkin_time),
                        checked_by: data.checked_by ? parseInt(data.checked_by, 10) : null
                    };

                const res = isEdit
                    ? await this.api.updateAttendance(this.modals.attendance.id, payload)
                    : await this.api.createAttendance(payload);

                if (res.success) {
                    this.showToast('success', `Attendance ${isEdit ? 'updated' : 'recorded'} successfully`);
                    this.closeModal('attendanceModal');
                    await this.loadAttendanceData();
                }
            } catch (err) {
                this.showToast('error', err.message);
            }
        });
    }

    async handlePaymentSubmit(data, form) {
        await this.withSubmitLock(form, async () => {
            try {
                const isEdit = this.modals.payment.mode === 'edit' && this.modals.payment.id;
                const payload = {
                    amount: parseFloat(data.amount),
                    payment_method: data.payment_method,
                    payment_time: this.formatDateTimeForApi(data.payment_time),
                    status: data.status || 'completed',
                    transaction_reference: data.transaction_reference || null
                };
                if (!isEdit) {
                    payload.registration_id = parseInt(data.registration_id, 10);
                }

                const res = isEdit
                    ? await this.api.updatePayment(this.modals.payment.id, payload)
                    : await this.api.createPayment(payload);

                if (res.success) {
                    this.showToast('success', `Payment ${isEdit ? 'updated' : 'recorded'} successfully`);
                    this.closeModal('paymentModal');
                    await this.loadPaymentsData();
                }
            } catch (err) {
                this.showToast('error', err.message);
            }
        });
    }

    confirmDelete(type, id) {
        const messages = {
            event: 'Are you sure you want to delete this event? This cannot be undone.',
            ticket: 'Are you sure you want to delete this ticket category?',
            venue: 'Are you sure you want to delete this venue?',
            department: 'Are you sure you want to delete this department?',
            student: 'Are you sure you want to delete this student? This cannot be undone if they have registrations.',
            registration: 'Are you sure you want to delete this registration?',
            attendance: 'Are you sure you want to delete this attendance record?',
            payment: 'Are you sure you want to delete this payment record?'
        };

        this.modals.confirm = {
            callback: () => this.performDelete(type, id)
        };

        document.getElementById('confirmMessage').textContent = messages[type] || 'Are you sure?';
        this.openModal('confirmModal');
    }

    async performDelete(type, id) {
        if (!this.api.isLiveMode() || !this.dbAvailable) {
            this.showToast('warning', 'Database is unavailable. Connect to MySQL to delete data.');
            return;
        }

        try {
            let res;
            switch (type) {
                case 'event': res = await this.api.deleteEvent(id); break;
                case 'ticket': res = await this.api.deleteTicket(id); break;
                case 'venue': res = await this.api.deleteVenue(id); break;
                case 'department': res = await this.api.deleteDepartment(id); break;
                case 'student': res = await this.api.deleteStudent(id); break;
                case 'registration': res = await this.api.deleteRegistration(id); break;
                case 'attendance': res = await this.api.deleteAttendance(id); break;
                case 'payment': res = await this.api.deletePayment(id); break;
            }

            if (res && res.success) {
                this.showToast('success', `${type.charAt(0).toUpperCase() + type.slice(1)} deleted successfully`);
                switch (type) {
                    case 'event': await this.loadEventsData(); break;
                    case 'ticket': await this.loadTicketsData(); break;
                    case 'venue': await this.loadVenuesData(); break;
                    case 'department': await this.loadDepartmentsData(); break;
                    case 'student': await this.loadStudentsData(); break;
                    case 'registration': await this.loadRegistrationsData(); break;
                    case 'attendance': await this.loadAttendanceData(); break;
                    case 'payment': await this.loadPaymentsData(); break;
                }
            }
        } catch (err) {
            this.showToast('error', err.message);
        }
    }

    // Pagination Helpers
    paginateList(key, items) {
        const pagination = this.pagination[key];
        const total = items.length;
        pagination.total = total;
        const totalPages = Math.max(1, Math.ceil(total / pagination.limit));
        const safePage = Math.min(Math.max(1, pagination.page), totalPages);
        const start = (safePage - 1) * pagination.limit;
        return {
            page: safePage,
            total,
            paginated: items.slice(start, start + pagination.limit)
        };
    }

    renderPagination(containerId, total) {
        const container = document.getElementById(containerId);
        if (!container) return;

        const pageKey = containerId.replace('Pagination', '');
        const pagination = this.pagination[pageKey];
        if (!pagination) return;

        const totalPages = Math.ceil(total / pagination.limit);
        if (totalPages <= 1) {
            container.innerHTML = '';
            return;
        }

        let html = `<button type="button" class="pagination-btn" ${pagination.page === 1 ? 'disabled' : ''} data-page="${pagination.page - 1}" aria-label="Previous page">‹</button>`;

        const maxVisible = 5;
        let start = Math.max(1, pagination.page - Math.floor(maxVisible / 2));
        let end = Math.min(totalPages, start + maxVisible - 1);

        if (end - start + 1 < maxVisible) {
            start = Math.max(1, end - maxVisible + 1);
        }

        if (start > 1) {
            html += '<button type="button" class="pagination-btn" data-page="1">1</button>';
            if (start > 2) html += '<span class="pagination-ellipsis">…</span>';
        }

        for (let i = start; i <= end; i++) {
            html += `<button type="button" class="pagination-btn ${i === pagination.page ? 'active' : ''}" data-page="${i}">${i}</button>`;
        }

        if (end < totalPages) {
            if (end < totalPages - 1) html += '<span class="pagination-ellipsis">…</span>';
            html += `<button type="button" class="pagination-btn" data-page="${totalPages}">${totalPages}</button>`;
        }

        html += `<button type="button" class="pagination-btn" ${pagination.page === totalPages ? 'disabled' : ''} data-page="${pagination.page + 1}" aria-label="Next page">›</button>`;

        container.innerHTML = html;

        container.querySelectorAll('.pagination-btn[data-page]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const page = parseInt(btn.dataset.page, 10);
                if (page && page !== pagination.page) {
                    pagination.page = page;
                    switch (pageKey) {
                        case 'events': this.renderFilteredEvents(); break;
                        case 'tickets': this.renderFilteredTickets(); break;
                        case 'venues': this.renderFilteredVenues(); break;
                        case 'departments': this.renderFilteredDepartments(); break;
                        case 'students': this.renderFilteredStudents(); break;
                        case 'registrations': this.renderFilteredRegistrations(); break;
                        case 'attendance': this.renderFilteredAttendance(); break;
                        case 'payments': this.renderFilteredPayments(); break;
                    }
                }
            });
        });
    }

    // Toast Notifications
    showToast(type, message) {
        const container = document.getElementById('toastContainer');
        if (!container) return;

        const icons = {
            success: '✅',
            error: '❌',
            warning: '⚠️',
            info: 'ℹ️'
        };

        const safeType = this.sanitizeClass(type) || 'info';
        const toast = document.createElement('div');
        toast.className = `toast ${safeType}`;
        toast.innerHTML = `
            <span class="toast-icon" aria-hidden="true">${icons[safeType] || icons.info}</span>
            <span class="toast-message">${this.escapeHtml(message)}</span>
            <button type="button" class="toast-close" aria-label="Close notification">&times;</button>
        `;

        toast.querySelector('.toast-close').addEventListener('click', () => toast.remove());
        container.appendChild(toast);

        setTimeout(() => toast.remove(), 5000);
    }

    // Utility Functions
    updateDate() {
        const now = new Date();
        const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
        const dateEl = document.getElementById('currentDate');
        if (dateEl) {
            dateEl.textContent = now.toLocaleDateString('en-US', options);
        }
    }

    formatFullName(first, last) {
        const name = [first, last].filter((part) => part !== null && part !== undefined && String(part).trim() !== '').join(' ').trim();
        return name || '—';
    }

    sanitizeClass(token) {
        return String(token || '').toLowerCase().replace(/[^a-z0-9_-]/g, '');
    }

    renderStatusBadge(status) {
        const safeText = this.escapeHtml(status || 'unknown');
        const safeClass = this.sanitizeClass(status);
        return `<span class="status-badge ${safeClass}">${safeText}</span>`;
    }

    formatDateTime(isoString) {
        if (!isoString) return '—';
        const date = new Date(isoString);
        if (Number.isNaN(date.getTime())) return '—';
        return date.toLocaleString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    }

    formatDateTimeForInput(value) {
        if (!value) return '';
        const date = value instanceof Date ? value : new Date(value);
        if (Number.isNaN(date.getTime())) return '';
        const pad = (n) => String(n).padStart(2, '0');
        return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
    }

    /**
     * Converts an HTML datetime-local value (YYYY-MM-DDTHH:mm[:ss]) directly to
     * MySQL DATETIME format in local wall-clock time without UTC shifting.
     */
    formatDateTimeForApi(localString) {
        if (!localString) return null;
        const trimmed = String(localString).trim();
        if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)) {
            return `${trimmed.replace('T', ' ')}:00`;
        }
        if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(trimmed)) {
            return trimmed.replace('T', ' ');
        }
        const date = new Date(trimmed);
        if (Number.isNaN(date.getTime())) return null;
        const pad = (n) => String(n).padStart(2, '0');
        return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
    }

    formatCurrency(amount) {
        if (amount === null || amount === undefined) return '—';
        const num = Number(amount);
        if (!Number.isFinite(num)) return '—';
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'USD',
            minimumFractionDigits: 2
        }).format(num);
    }

    escapeHtml(text) {
        if (text === null || text === undefined) return '—';
        const div = document.createElement('div');
        div.textContent = String(text);
        return div.innerHTML;
    }

    renderEmptyTable(tbodyId, colCount, customMessage = null) {
        const tbody = document.getElementById(tbodyId);
        if (!tbody) return;
        const defaultMsg = (!this.api.isLiveMode() || !this.dbAvailable)
            ? 'Database connection unavailable. Start MySQL to view live records.'
            : 'No records available.';
        const message = customMessage || defaultMsg;
        tbody.innerHTML = `
            <tr>
                <td colspan="${colCount}">
                    <div class="empty-state">
                        <div class="empty-state-icon" aria-hidden="true">📭</div>
                        <h4>No data available</h4>
                        <p>${this.escapeHtml(message)}</p>
                    </div>
                </td>
            </tr>
        `;
    }
}

document.addEventListener('DOMContentLoaded', () => {
    window.app = new App();
});
