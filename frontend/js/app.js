// Main Application Logic
// College Event Registration & Participation Analytics System

class App {
    constructor() {
        this.currentPage = 'dashboard';
        this.api = window.ApiClient;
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
            students: { page: 1, limit: 10, total: 0 },
            registrations: { page: 1, limit: 10, total: 0 },
            attendance: { page: 1, limit: 10, total: 0 }
        };
        this.filters = {
            events: { search: '', status: '' },
            students: { search: '', department: '' },
            registrations: { search: '', event: '', status: '' },
            attendance: { search: '', event: '' }
        };
        this.modals = {
            event: { mode: 'add', id: null },
            student: { mode: 'add', id: null },
            registration: { mode: 'add' },
            attendance: { mode: 'add' },
            confirm: { action: null, callback: null }
        };
        this.init();
    }

    init() {
        this.bindEvents();
        this.updateDate();
        setInterval(() => this.updateDate(), 60000);
        this.checkBackendHealth();
        this.loadPage('dashboard');
    }

    bindEvents() {
        // Sidebar navigation
        document.querySelectorAll('.nav-link').forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const page = link.dataset.page;
                if (page) this.loadPage(page);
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

        // Close sidebar on overlay click (mobile)
        document.addEventListener('click', (e) => {
            if (window.innerWidth <= 768 && sidebar && sidebar.classList.contains('open')) {
                if (!sidebar.contains(e.target) && sidebarToggle && !sidebarToggle.contains(e.target)) {
                    sidebar.classList.remove('open');
                }
            }
        });

        // Modal close buttons
        document.querySelectorAll('.modal-close, [id$="ModalCancel"]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const modal = e.target.closest('.modal');
                if (modal) this.closeModal(modal.id);
            });
        });

        // Modal overlay click to close
        const overlay = document.getElementById('modalOverlay');
        if (overlay) {
            overlay.addEventListener('click', () => this.closeAllModals());
        }

        // Form submissions
        this.bindForm('eventForm', (data) => this.handleEventSubmit(data));
        this.bindForm('studentForm', (data) => this.handleStudentSubmit(data));
        this.bindForm('registrationForm', (data) => this.handleRegistrationSubmit(data));
        this.bindForm('attendanceForm', (data) => this.handleAttendanceSubmit(data));

        // Action buttons
        const addEventBtn = document.getElementById('addEventBtn');
        if (addEventBtn) addEventBtn.addEventListener('click', () => this.openEventModal());

        const addStudentBtn = document.getElementById('addStudentBtn');
        if (addStudentBtn) addStudentBtn.addEventListener('click', () => this.openStudentModal());

        const addRegistrationBtn = document.getElementById('addRegistrationBtn');
        if (addRegistrationBtn) addRegistrationBtn.addEventListener('click', () => this.openRegistrationModal());

        const addAttendanceBtn = document.getElementById('addAttendanceBtn');
        if (addAttendanceBtn) addAttendanceBtn.addEventListener('click', () => this.openAttendanceModal());

        // Search and filter events
        this.bindSearch('eventsSearch', () => this.loadEventsTable());
        this.bindFilter('eventsStatusFilter', () => { this.pagination.events.page = 1; this.loadEventsTable(); });

        this.bindSearch('studentsSearch', () => this.loadStudentsTable());
        this.bindFilter('studentsDeptFilter', () => { this.pagination.students.page = 1; this.loadStudentsTable(); });

        this.bindSearch('registrationsSearch', () => this.loadRegistrationsTable());
        this.bindFilter('registrationsEventFilter', () => { this.pagination.registrations.page = 1; this.loadRegistrationsTable(); });
        this.bindFilter('registrationsStatusFilter', () => { this.pagination.registrations.page = 1; this.loadRegistrationsTable(); });

        this.bindSearch('attendanceSearch', () => this.loadAttendanceTable());
        this.bindFilter('attendanceEventFilter', () => { this.pagination.attendance.page = 1; this.loadAttendanceTable(); });

        // Confirm modal
        const confirmConfirm = document.getElementById('confirmModalConfirm');
        if (confirmConfirm) {
            confirmConfirm.addEventListener('click', () => {
                if (this.modals.confirm.callback) {
                    this.modals.confirm.callback();
                }
                this.closeModal('confirmModal');
            });
        }

        // Check DB button
        const checkDbBtn = document.getElementById('checkDbBtn');
        if (checkDbBtn) {
            checkDbBtn.addEventListener('click', () => this.checkBackendHealth(true));
        }

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                this.closeAllModals();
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
                handler(data);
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
                    if (key === 'events') this.pagination.events.page = 1;
                    else if (key === 'students') this.pagination.students.page = 1;
                    else if (key === 'registrations') this.pagination.registrations.page = 1;
                    else if (key === 'attendance') this.pagination.attendance.page = 1;
                    handler();
                }, 300);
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
                    this.filters.attendance = this.filters.attendance || {};
                    this.filters.attendance.event = e.target.value;
                    this.pagination.attendance.page = 1;
                }
                handler();
            });
        }
    }

    async checkBackendHealth(showToast = false) {
        try {
            const health = await this.api.checkHealth();
            const dbHealth = await this.api.checkDbHealth();

            const dbStatusEl = document.getElementById('dbStatus');
            if (dbStatusEl) {
                const indicator = dbStatusEl.querySelector('.status-indicator');
                const text = dbStatusEl.querySelector('.status-text');
                if (dbHealth.data?.available) {
                    indicator.classList.remove('offline');
                    indicator.classList.add('online');
                    text.textContent = 'Database Online';
                    document.getElementById('offlineNotice')?.classList.add('hidden');
                } else {
                    indicator.classList.remove('online');
                    indicator.classList.add('offline');
                    text.textContent = 'Database Offline';
                    document.getElementById('offlineNotice')?.classList.remove('hidden');
                }
            }

            if (showToast) {
                this.showToast(dbHealth.data?.available ? 'success' : 'warning',
                    dbHealth.data?.available ? 'Database connection is active' : 'Database connection unavailable');
            }
        } catch (err) {
            console.error('Health check failed:', err);
            if (showToast) {
                this.showToast('error', 'Failed to check backend health');
            }
        }
    }

    loadPage(page) {
        // Update nav
        document.querySelectorAll('.nav-link').forEach(link => {
            link.classList.toggle('active', link.dataset.page === page);
        });

        // Update pages
        document.querySelectorAll('.page').forEach(p => p.classList.add('hidden'));
        const pageEl = document.getElementById(`page-${page}`);
        if (pageEl) pageEl.classList.remove('hidden');

        // Update header
        const titles = {
            dashboard: { title: 'Dashboard', subtitle: 'Overview of college events and registrations' },
            events: { title: 'Events Management', subtitle: 'Manage college events, venues, and ticket categories' },
            students: { title: 'Student Management', subtitle: 'Manage student profiles and department assignments' },
            registrations: { title: 'Registration Management', subtitle: 'View and manage student event registrations' },
            attendance: { title: 'Attendance Management', subtitle: 'Record and manage event attendance' },
            analytics: { title: 'Analytics & Reports', subtitle: 'Insights on participation, attendance, and revenue' }
        };

        const titleData = titles[page] || { title: page, subtitle: '' };
        document.getElementById('pageTitle').textContent = titleData.title;
        document.getElementById('pageSubtitle').textContent = titleData.subtitle;

        this.currentPage = page;

        // Load page-specific data
        switch (page) {
            case 'dashboard':
                this.loadDashboard();
                break;
            case 'events':
                this.loadEventsPage();
                break;
            case 'students':
                this.loadStudentsPage();
                break;
            case 'registrations':
                this.loadRegistrationsPage();
                break;
            case 'attendance':
                this.loadAttendancePage();
                break;
            case 'analytics':
                this.loadAnalyticsPage();
                break;
        }
    }

    // Dashboard
    async loadDashboard() {
        if (!this.api.isLiveMode()) {
            this.setOfflineStats();
            return;
        }

        try {
            const [summary] = await Promise.all([
                this.api.getSummary()
            ]);

            if (summary.success) {
                document.getElementById('statStudents').textContent = summary.data.total_students.toLocaleString();
                document.getElementById('statEvents').textContent = summary.data.total_events.toLocaleString();
                document.getElementById('statRegistrations').textContent = summary.data.total_registrations.toLocaleString();
                document.getElementById('statAttendance').textContent = summary.data.total_attendance_records.toLocaleString();
                document.getElementById('statRevenue').textContent = this.formatCurrency(summary.data.total_revenue);
            }

            await this.loadDashboardTables();
        } catch (err) {
            console.error('Failed to load dashboard:', err);
            this.setOfflineStats();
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

    async loadDashboardTables() {
        if (!this.api.isLiveMode()) return;

        try {
            const [events, popularity, participation] = await Promise.all([
                this.api.getEvents(),
                this.api.getEventPopularity(),
                this.api.getParticipation()
            ]);

            if (events.success) {
                this.renderRecentEvents(events.data.slice(0, 5));
            }
            if (popularity.success) {
                this.renderPopularEvents(popularity.data.slice(0, 5));
            }
            if (participation.success) {
                this.renderDeptParticipation(participation.data);
            }
        } catch (err) {
            console.error('Failed to load dashboard tables:', err);
        }
    }

    renderRecentEvents(events) {
        const tbody = document.getElementById('recentEventsBody');
        if (!events || events.length === 0) {
            this.renderEmptyTable('recentEventsBody', 4);
            return;
        }
        tbody.innerHTML = events.map(e => `
            <tr>
                <td>${this.escapeHtml(e.title)}</td>
                <td>${this.escapeHtml(e.venue_name || '—')}</td>
                <td>${this.formatDateTime(e.start_time)}</td>
                <td><span class="status-badge ${e.status}">${e.status}</span></td>
            </tr>
        `).join('');
    }

    renderPopularEvents(events) {
        const tbody = document.getElementById('popularEventsBody');
        if (!events || events.length === 0) {
            this.renderEmptyTable('popularEventsBody', 3);
            return;
        }
        tbody.innerHTML = events.map(e => `
            <tr>
                <td>${this.escapeHtml(e.title)}</td>
                <td>${e.registration_count.toLocaleString()}</td>
                <td>${this.escapeHtml(e.venue_name || '—')}</td>
            </tr>
        `).join('');
    }

    renderDeptParticipation(departments) {
        const tbody = document.getElementById('deptParticipationBody');
        if (!departments || departments.length === 0) {
            this.renderEmptyTable('deptParticipationBody', 4);
            return;
        }
        tbody.innerHTML = departments.map(d => `
            <tr>
                <td>${this.escapeHtml(d.department_name)} (${this.escapeHtml(d.department_code)})</td>
                <td>${d.total_students.toLocaleString()}</td>
                <td>${d.total_registrations.toLocaleString()}</td>
                <td>${d.participating_students.toLocaleString()}</td>
            </tr>
        `).join('');
    }

    // Events Page
    async loadEventsPage() {
        await this.loadVenuesForSelect();
        await this.loadOrganizersForSelect();
        await this.loadEventsTable();
    }

    async loadEventsTable() {
        if (!this.api.isLiveMode()) {
            this.renderEmptyTable('eventsTableBody', 8);
            this.renderPagination('eventsPagination', 0);
            return;
        }

        try {
            const res = await this.api.getEvents();
            if (res.success) {
                let events = res.data;

                // Apply filters
                if (this.filters.events.search) {
                    const search = this.filters.events.search.toLowerCase();
                    events = events.filter(e =>
                        e.title.toLowerCase().includes(search) ||
                        e.venue_name?.toLowerCase().includes(search) ||
                        e.organizer_first_name?.toLowerCase().includes(search) ||
                        e.organizer_last_name?.toLowerCase().includes(search)
                    );
                }
                if (this.filters.events.status) {
                    events = events.filter(e =>
                        String(e.status || '').toLowerCase().trim() === this.filters.events.status.toLowerCase()
                    );
                }

                this.pagination.events.total = events.length;
                const start = (this.pagination.events.page - 1) * this.pagination.events.limit;
                const paginated = events.slice(start, start + this.pagination.events.limit);

                this.renderEventsTable(paginated);
                this.renderPagination('eventsPagination', this.pagination.events.total);
            }
        } catch (err) {
            console.error('Failed to load events:', err);
            this.renderEmptyTable('eventsTableBody', 8);
        }
    }

    renderEventsTable(events) {
        const tbody = document.getElementById('eventsTableBody');
        if (!events || events.length === 0) {
            this.renderEmptyTable('eventsTableBody', 8);
            return;
        }
        tbody.innerHTML = events.map(e => `
            <tr>
                <td>${e.event_id}</td>
                <td>${this.escapeHtml(e.title)}</td>
                <td>${this.escapeHtml(e.venue_name || '—')}</td>
                <td>${this.escapeHtml((e.organizer_first_name || '') + ' ' + (e.organizer_last_name || '')) || '—'}</td>
                <td>${this.formatDateTime(e.start_time)}</td>
                <td>${this.formatDateTime(e.end_time)}</td>
                <td><span class="status-badge ${e.status}">${e.status}</span></td>
                <td>
                    <div class="action-buttons">
                        <button class="btn-action edit" data-id="${e.event_id}" title="Edit">✏️</button>
                        <button class="btn-action delete" data-id="${e.event_id}" title="Delete">🗑️</button>
                    </div>
                </td>
            </tr>
        `).join('');

        // Bind action buttons
        tbody.querySelectorAll('.btn-action.edit').forEach(btn => {
            btn.addEventListener('click', () => this.openEventModal(btn.dataset.id));
        });
        tbody.querySelectorAll('.btn-action.delete').forEach(btn => {
            btn.addEventListener('click', () => this.confirmDelete('event', btn.dataset.id));
        });
    }

    // Students Page
    async loadStudentsPage() {
        await this.loadDepartmentsForSelect();
        await this.loadStudentsTable();
    }

    async loadStudentsTable() {
        if (!this.api.isLiveMode()) {
            this.renderEmptyTable('studentsTableBody', 7);
            this.renderPagination('studentsPagination', 0);
            return;
        }

        try {
            const res = await this.api.getStudents();
            if (res.success) {
                let students = res.data;

                // Apply filters
                if (this.filters.students.search) {
                    const search = this.filters.students.search.toLowerCase();
                    students = students.filter(s =>
                        s.first_name.toLowerCase().includes(search) ||
                        s.last_name.toLowerCase().includes(search) ||
                        s.email.toLowerCase().includes(search)
                    );
                }
                if (this.filters.students.department) {
                    students = students.filter(s => s.department_id == this.filters.students.department);
                }

                this.pagination.students.total = students.length;
                const start = (this.pagination.students.page - 1) * this.pagination.students.limit;
                const paginated = students.slice(start, start + this.pagination.students.limit);

                this.renderStudentsTable(paginated);
                this.renderPagination('studentsPagination', this.pagination.students.total);
            }
        } catch (err) {
            console.error('Failed to load students:', err);
            this.renderEmptyTable('studentsTableBody', 7);
        }
    }

    renderStudentsTable(students) {
        const tbody = document.getElementById('studentsTableBody');
        if (!students || students.length === 0) {
            this.renderEmptyTable('studentsTableBody', 7);
            return;
        }
        tbody.innerHTML = students.map(s => `
            <tr>
                <td>${s.student_id}</td>
                <td>${this.escapeHtml(s.first_name + ' ' + s.last_name)}</td>
                <td>${this.escapeHtml(s.email)}</td>
                <td>${this.escapeHtml(s.phone || '—')}</td>
                <td>${this.escapeHtml(s.department_name || '—')}</td>
                <td>${s.year_of_study}</td>
                <td>
                    <div class="action-buttons">
                        <button class="btn-action edit" data-id="${s.student_id}" title="Edit">✏️</button>
                        <button class="btn-action delete" data-id="${s.student_id}" title="Delete">🗑️</button>
                    </div>
                </td>
            </tr>
        `).join('');

        tbody.querySelectorAll('.btn-action.edit').forEach(btn => {
            btn.addEventListener('click', () => this.openStudentModal(btn.dataset.id));
        });
        tbody.querySelectorAll('.btn-action.delete').forEach(btn => {
            btn.addEventListener('click', () => this.confirmDelete('student', btn.dataset.id));
        });
    }

    // Registrations Page
    async loadRegistrationsPage() {
        await this.loadEventsForFilter();
        await this.loadStudentsForSelect();
        await this.loadTicketsForSelect();
        await this.loadRegistrationsTable();
    }

    async loadRegistrationsTable() {
        if (!this.api.isLiveMode()) {
            this.renderEmptyTable('registrationsTableBody', 7);
            this.renderPagination('registrationsPagination', 0);
            return;
        }

        try {
            const res = await this.api.getRegistrations();
            if (res.success) {
                let regs = res.data;

                // Apply filters
                if (this.filters.registrations.search) {
                    const search = this.filters.registrations.search.toLowerCase();
                    regs = regs.filter(r =>
                        (r.student_first_name + ' ' + r.student_last_name).toLowerCase().includes(search) ||
                        r.student_email.toLowerCase().includes(search)
                    );
                }
                if (this.filters.registrations.event) {
                    regs = regs.filter(r => r.event_id == this.filters.registrations.event);
                }
                if (this.filters.registrations.status) {
                    regs = regs.filter(r =>
                        String(r.status || '').toLowerCase().trim() === this.filters.registrations.status.toLowerCase()
                    );
                }

                this.pagination.registrations.total = regs.length;
                const start = (this.pagination.registrations.page - 1) * this.pagination.registrations.limit;
                const paginated = regs.slice(start, start + this.pagination.registrations.limit);

                this.renderRegistrationsTable(paginated);
                this.renderPagination('registrationsPagination', this.pagination.registrations.total);
            }
        } catch (err) {
            console.error('Failed to load registrations:', err);
            this.renderEmptyTable('registrationsTableBody', 7);
        }
    }

    renderRegistrationsTable(regs) {
        const tbody = document.getElementById('registrationsTableBody');
        if (!regs || regs.length === 0) {
            this.renderEmptyTable('registrationsTableBody', 7);
            return;
        }
        tbody.innerHTML = regs.map(r => `
            <tr>
                <td>${r.registration_id}</td>
                <td>${this.escapeHtml(r.student_first_name + ' ' + r.student_last_name)}</td>
                <td>${this.escapeHtml(r.event_title || '—')}</td>
                <td>${this.escapeHtml(r.ticket_name || '—')}</td>
                <td>${this.formatDateTime(r.registration_time)}</td>
                <td><span class="status-badge ${r.status}">${r.status}</span></td>
                <td>
                    <div class="action-buttons">
                        <button class="btn-action delete" data-id="${r.registration_id}" title="Delete">🗑️</button>
                    </div>
                </td>
            </tr>
        `).join('');

        tbody.querySelectorAll('.btn-action.delete').forEach(btn => {
            btn.addEventListener('click', () => this.confirmDelete('registration', btn.dataset.id));
        });
    }

    // Attendance Page
    async loadAttendancePage() {
        await this.loadEventsForFilter();
        await this.loadStudentsForSelect();
        await this.loadRegistrationsForSelect();
        await this.loadAttendanceTable();
    }

    async loadAttendanceTable() {
        if (!this.api.isLiveMode()) {
            this.renderEmptyTable('attendanceTableBody', 6);
            this.renderPagination('attendancePagination', 0);
            return;
        }

        try {
            const res = await this.api.getAttendance();
            if (res.success) {
                let records = res.data;

                // Apply filters
                if (this.filters.attendance.search) {
                    const search = this.filters.attendance.search.toLowerCase();
                    records = records.filter(a =>
                        (a.student_first_name + ' ' + a.student_last_name).toLowerCase().includes(search)
                    );
                }
                if (this.filters.attendance.event) {
                    records = records.filter(a => a.event_id == this.filters.attendance.event);
                }

                this.pagination.attendance.total = records.length;
                const start = (this.pagination.attendance.page - 1) * this.pagination.attendance.limit;
                const paginated = records.slice(start, start + this.pagination.attendance.limit);

                this.renderAttendanceTable(paginated);
                this.renderPagination('attendancePagination', this.pagination.attendance.total);
            }
        } catch (err) {
            console.error('Failed to load attendance:', err);
            this.renderEmptyTable('attendanceTableBody', 6);
        }
    }

    renderAttendanceTable(records) {
        const tbody = document.getElementById('attendanceTableBody');
        if (!records || records.length === 0) {
            this.renderEmptyTable('attendanceTableBody', 6);
            return;
        }
        tbody.innerHTML = records.map(a => `
            <tr>
                <td>${a.attendance_id}</td>
                <td>${this.escapeHtml(a.student_first_name + ' ' + a.student_last_name)}</td>
                <td>${this.escapeHtml(a.event_title || '—')}</td>
                <td>${this.formatDateTime(a.checkin_time)}</td>
                <td>${this.escapeHtml(a.checked_by_first_name + ' ' + a.checked_by_last_name) || '—'}</td>
                <td>
                    <div class="action-buttons">
                        <button class="btn-action delete" data-id="${a.attendance_id}" title="Delete">🗑️</button>
                    </div>
                </td>
            </tr>
        `).join('');

        tbody.querySelectorAll('.btn-action.delete').forEach(btn => {
            btn.addEventListener('click', () => this.confirmDelete('attendance', btn.dataset.id));
        });
    }

    // Analytics Page
    async loadAnalyticsPage() {
        if (!this.api.isLiveMode()) {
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
            this.renderEmptyAnalytics();
        }
    }

    renderEmptyAnalytics() {
        ['analyticsDeptBody', 'analyticsEventBody', 'analyticsAttendanceBody', 'analyticsRevenueBody', 'analyticsPaymentBody']
            .forEach(id => this.renderEmptyTable(id, 4));
    }

    renderAnalyticsDept(data) {
        const tbody = document.getElementById('analyticsDeptBody');
        tbody.innerHTML = (data || []).map(d => `
            <tr>
                <td>${this.escapeHtml(d.department_name)} (${this.escapeHtml(d.department_code)})</td>
                <td>${d.total_students.toLocaleString()}</td>
                <td>${d.total_registrations.toLocaleString()}</td>
                <td>${d.participating_students.toLocaleString()}</td>
            </tr>
        `).join('') || this.getEmptyRow(4);
    }

    renderAnalyticsEvent(data) {
        const tbody = document.getElementById('analyticsEventBody');
        tbody.innerHTML = (data || []).map(e => `
            <tr>
                <td>${this.escapeHtml(e.title)}</td>
                <td>${e.registration_count.toLocaleString()}</td>
                <td>${e.unique_students.toLocaleString()}</td>
                <td>${this.escapeHtml(e.venue_name || '—')}</td>
            </tr>
        `).join('') || this.getEmptyRow(4);
    }

    renderAnalyticsAttendance(data) {
        const tbody = document.getElementById('analyticsAttendanceBody');
        tbody.innerHTML = (data || []).map(e => `
            <tr>
                <td>${this.escapeHtml(e.title)}</td>
                <td>${e.registered_count.toLocaleString()}</td>
                <td>${e.attended_count.toLocaleString()}</td>
                <td>${e.attendance_percentage}%</td>
            </tr>
        `).join('') || this.getEmptyRow(4);
    }

    renderAnalyticsRevenue(data) {
        const tbody = document.getElementById('analyticsRevenueBody');
        tbody.innerHTML = (data || []).map(e => `
            <tr>
                <td>${this.escapeHtml(e.title)}</td>
                <td>${e.total_registrations.toLocaleString()}</td>
                <td>${this.formatCurrency(e.total_revenue)}</td>
                <td>${this.formatCurrency(e.average_payment)}</td>
            </tr>
        `).join('') || this.getEmptyRow(4);
    }

    renderAnalyticsPayments(data) {
        const tbody = document.getElementById('analyticsPaymentBody');
        tbody.innerHTML = (data || []).map(p => `
            <tr>
                <td>${this.escapeHtml(p.payment_method)}</td>
                <td>${p.payment_count.toLocaleString()}</td>
                <td>${this.formatCurrency(p.total_amount)}</td>
                <td>${this.formatCurrency(p.average_amount)}</td>
            </tr>
        `).join('') || this.getEmptyRow(4);
    }

    // Helpers for dropdowns
    async loadDepartmentsForSelect() {
        if (!this.api.isLiveMode()) return;
        try {
            const res = await this.api.getDepartments();
            if (res.success) {
                const select = document.getElementById('studentDepartment');
                const filter = document.getElementById('studentsDeptFilter');
                const options = res.data.map(d => `<option value="${d.department_id}">${this.escapeHtml(d.department_name)}</option>`).join('');
                if (select) select.innerHTML = '<option value="">Select Department</option>' + options;
                if (filter) filter.innerHTML = '<option value="">All Departments</option>' + options;
            }
        } catch (err) {
            console.error('Failed to load departments:', err);
        }
    }

    async loadOrganizersForSelect() {
        if (!this.api.isLiveMode()) return;
        try {
            const res = await this.api.getStudents();
            if (res.success) {
                const select = document.getElementById('eventOrganizer');
                const options = res.data.map(s => `<option value="${s.student_id}">${this.escapeHtml(s.first_name + ' ' + s.last_name)}</option>`).join('');
                if (select) select.innerHTML = '<option value="">Select Organizer</option>' + options;
            }
        } catch (err) {
            console.error('Failed to load organizers:', err);
        }
    }

    async loadVenuesForSelect() {
        if (!this.api.isLiveMode()) return;
        try {
            const res = await this.api.getVenues();
            if (res.success) {
                const select = document.getElementById('eventVenue');
                const options = res.data.map(v => `<option value="${v.venue_id}">${this.escapeHtml(v.name)}</option>`).join('');
                if (select) select.innerHTML = '<option value="">Select Venue</option>' + options;
            }
        } catch (err) {
            console.error('Failed to load venues:', err);
        }
    }

    async loadEventsForFilter() {
        if (!this.api.isLiveMode()) return;
        try {
            const res = await this.api.getEvents();
            if (res.success) {
                const filters = ['registrationsEventFilter', 'attendanceEventFilter'];
                const options = res.data.map(e => `<option value="${e.event_id}">${this.escapeHtml(e.title)}</option>`).join('');
                filters.forEach(id => {
                    const select = document.getElementById(id);
                    if (select) select.innerHTML = '<option value="">All Events</option>' + options;
                });
            }
        } catch (err) {
            console.error('Failed to load events for filter:', err);
        }
    }

    async loadStudentsForSelect() {
        if (!this.api.isLiveMode()) return;
        try {
            const res = await this.api.getStudents();
            if (res.success) {
                const selects = ['regStudent', 'attCheckedBy'];
                const options = res.data.map(s => `<option value="${s.student_id}">${this.escapeHtml(s.first_name + ' ' + s.last_name)}</option>`).join('');
                selects.forEach(id => {
                    const select = document.getElementById(id);
                    if (select) select.innerHTML = '<option value="">Select Student</option>' + options;
                });
            }
        } catch (err) {
            console.error('Failed to load students for select:', err);
        }
    }

    async loadTicketsForSelect() {
        if (!this.api.isLiveMode()) return;
        try {
            const res = await this.api.getTickets();
            if (res.success) {
                const select = document.getElementById('regTicket');
                const options = res.data.map(t => `<option value="${t.ticket_id}">${this.escapeHtml(t.name)} - ${this.escapeHtml(t.event_title || 'Event')} (${this.formatCurrency(t.price)})</option>`).join('');
                if (select) select.innerHTML = '<option value="">Select Ticket</option>' + options;
            }
        } catch (err) {
            console.error('Failed to load tickets:', err);
        }
    }

    async loadRegistrationsForSelect() {
        if (!this.api.isLiveMode()) return;
        try {
            const res = await this.api.getRegistrations();
            if (res.success) {
                const select = document.getElementById('attRegistration');
                const options = res.data.map(r => `<option value="${r.registration_id}">${this.escapeHtml(r.student_first_name + ' ' + r.student_last_name)} - ${this.escapeHtml(r.event_title || 'Event')}</option>`).join('');
                if (select) select.innerHTML = '<option value="">Select Registration</option>' + options;
            }
        } catch (err) {
            console.error('Failed to load registrations for select:', err);
        }
    }

    // Modals
    openEventModal(id = null) {
        this.modals.event = { mode: id ? 'edit' : 'add', id };
        const form = document.getElementById('eventForm');
        form.reset();
        document.getElementById('eventId').value = '';
        document.getElementById('eventModalTitle').textContent = id ? 'Edit Event' : 'Add Event';

        if (id) {
            this.loadEventForEdit(id);
        }
        this.openModal('eventModal');
    }

    async loadEventForEdit(id) {
        if (!this.api.isLiveMode()) return;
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
            }
        } catch (err) {
            console.error('Failed to load event for edit:', err);
        }
    }

    openStudentModal(id = null) {
        this.modals.student = { mode: id ? 'edit' : 'add', id };
        const form = document.getElementById('studentForm');
        form.reset();
        document.getElementById('studentId').value = '';
        document.getElementById('studentModalTitle').textContent = id ? 'Edit Student' : 'Add Student';

        if (id) {
            this.loadStudentForEdit(id);
        }
        this.openModal('studentModal');
    }

    async loadStudentForEdit(id) {
        if (!this.api.isLiveMode()) return;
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
            }
        } catch (err) {
            console.error('Failed to load student for edit:', err);
        }
    }

    openRegistrationModal() {
        this.modals.registration = { mode: 'add' };
        const form = document.getElementById('registrationForm');
        form.reset();
        document.getElementById('regTime').value = this.formatDateTimeForInput(new Date().toISOString());
        this.openModal('registrationModal');
    }

    openAttendanceModal() {
        this.modals.attendance = { mode: 'add' };
        const form = document.getElementById('attendanceForm');
        form.reset();
        document.getElementById('attCheckinTime').value = this.formatDateTimeForInput(new Date().toISOString());
        this.openModal('attendanceModal');
    }

    openModal(modalId) {
        const modal = document.getElementById(modalId);
        const overlay = document.getElementById('modalOverlay');
        if (modal && overlay) {
            modal.classList.remove('hidden');
            overlay.classList.remove('hidden');
            document.body.style.overflow = 'hidden';
            // Focus first input
            setTimeout(() => {
                const firstInput = modal.querySelector('input, select, textarea');
                if (firstInput) firstInput.focus();
            }, 100);
        }
    }

    closeModal(modalId) {
        const modal = document.getElementById(modalId);
        const overlay = document.getElementById('modalOverlay');
        if (modal) modal.classList.add('hidden');
        if (overlay) overlay.classList.add('hidden');
        document.body.style.overflow = '';
    }

    closeAllModals() {
        document.querySelectorAll('.modal').forEach(m => m.classList.add('hidden'));
        const overlay = document.getElementById('modalOverlay');
        if (overlay) overlay.classList.add('hidden');
        document.body.style.overflow = '';
    }

    // Form Handlers
    async handleEventSubmit(data) {
        if (!this.api.isLiveMode()) {
            this.showToast('warning', 'Live API mode is disabled. Enable it in config to save data.');
            return;
        }

        try {
            const { eventId, ...eventData } = data;
            eventData.start_time = this.formatDateTimeForApi(eventData.start_time);
            eventData.end_time = this.formatDateTimeForApi(eventData.end_time);
            eventData.organizer_id = parseInt(eventData.organizer_id);
            eventData.venue_id = parseInt(eventData.venue_id);

            let res;
            if (this.modals.event.mode === 'edit' && this.modals.event.id) {
                res = await this.api.updateEvent(this.modals.event.id, eventData);
            } else {
                res = await this.api.createEvent(eventData);
            }

            if (res.success) {
                this.showToast('success', `Event ${this.modals.event.mode === 'edit' ? 'updated' : 'created'} successfully`);
                this.closeModal('eventModal');
                this.loadEventsTable();
            } else {
                throw new Error(res.error || 'Failed to save event');
            }
        } catch (err) {
            this.showToast('error', err.message);
        }
    }

    async handleStudentSubmit(data) {
        if (!this.api.isLiveMode()) {
            this.showToast('warning', 'Live API mode is disabled. Enable it in config to save data.');
            return;
        }

        try {
            const { studentId, ...studentData } = data;
            studentData.department_id = parseInt(studentData.department_id);
            studentData.year_of_study = parseInt(studentData.year_of_study);

            let res;
            if (this.modals.student.mode === 'edit' && this.modals.student.id) {
                res = await this.api.updateStudent(this.modals.student.id, studentData);
            } else {
                res = await this.api.createStudent(studentData);
            }

            if (res.success) {
                this.showToast('success', `Student ${this.modals.student.mode === 'edit' ? 'updated' : 'created'} successfully`);
                this.closeModal('studentModal');
                this.loadStudentsTable();
            } else {
                throw new Error(res.error || 'Failed to save student');
            }
        } catch (err) {
            this.showToast('error', err.message);
        }
    }

    async handleRegistrationSubmit(data) {
        if (!this.api.isLiveMode()) {
            this.showToast('warning', 'Live API mode is disabled. Enable it in config to save data.');
            return;
        }

        try {
            const regData = {
                student_id: parseInt(data.student_id),
                ticket_id: parseInt(data.ticket_id),
                registration_time: this.formatDateTimeForApi(data.registration_time),
                status: data.status || 'confirmed'
            };

            const res = await this.api.createRegistration(regData);
            if (res.success) {
                this.showToast('success', 'Registration created successfully');
                this.closeModal('registrationModal');
                this.loadRegistrationsTable();
            } else {
                throw new Error(res.error || 'Failed to create registration');
            }
        } catch (err) {
            this.showToast('error', err.message);
        }
    }

    async handleAttendanceSubmit(data) {
        if (!this.api.isLiveMode()) {
            this.showToast('warning', 'Live API mode is disabled. Enable it in config to save data.');
            return;
        }

        try {
            const attData = {
                registration_id: parseInt(data.registration_id),
                checkin_time: this.formatDateTimeForApi(data.checkin_time),
                checked_by: data.checked_by ? parseInt(data.checked_by) : null
            };

            const res = await this.api.createAttendance(attData);
            if (res.success) {
                this.showToast('success', 'Attendance recorded successfully');
                this.closeModal('attendanceModal');
                this.loadAttendanceTable();
            } else {
                throw new Error(res.error || 'Failed to record attendance');
            }
        } catch (err) {
            this.showToast('error', err.message);
        }
    }

    confirmDelete(type, id) {
        const messages = {
            event: 'Are you sure you want to delete this event? This cannot be undone.',
            student: 'Are you sure you want to delete this student? This cannot be undone if they have registrations.',
            registration: 'Are you sure you want to delete this registration?',
            attendance: 'Are you sure you want to delete this attendance record?'
        };

        this.modals.confirm = {
            action: type,
            callback: () => this.performDelete(type, id)
        };

        document.getElementById('confirmMessage').textContent = messages[type] || 'Are you sure?';
        this.openModal('confirmModal');
    }

    async performDelete(type, id) {
        if (!this.api.isLiveMode()) {
            this.showToast('warning', 'Live API mode is disabled. Enable it in config to delete data.');
            return;
        }

        try {
            let res;
            switch (type) {
                case 'event': res = await this.api.deleteEvent(id); break;
                case 'student': res = await this.api.deleteStudent(id); break;
                case 'registration': res = await this.api.deleteRegistration(id); break;
                case 'attendance': res = await this.api.deleteAttendance(id); break;
            }

            if (res && res.success) {
                this.showToast('success', `${type.charAt(0).toUpperCase() + type.slice(1)} deleted successfully`);
                switch (type) {
                    case 'event': this.loadEventsTable(); break;
                    case 'student': this.loadStudentsTable(); break;
                    case 'registration': this.loadRegistrationsTable(); break;
                    case 'attendance': this.loadAttendanceTable(); break;
                }
            } else {
                throw new Error(res?.error || `Failed to delete ${type}`);
            }
        } catch (err) {
            this.showToast('error', err.message);
        }
    }

    // Pagination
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

        let html = '';
        // Previous
        html += `<button class="pagination-btn" ${pagination.page === 1 ? 'disabled' : ''} data-page="${pagination.page - 1}">‹</button>`;

        // Page numbers
        const maxVisible = 5;
        let start = Math.max(1, pagination.page - Math.floor(maxVisible / 2));
        let end = Math.min(totalPages, start + maxVisible - 1);

        if (end - start + 1 < maxVisible) {
            start = Math.max(1, end - maxVisible + 1);
        }

        if (start > 1) {
            html += `<button class="pagination-btn" data-page="1">1</button>`;
            if (start > 2) html += `<span class="pagination-ellipsis">…</span>`;
        }

        for (let i = start; i <= end; i++) {
            html += `<button class="pagination-btn ${i === pagination.page ? 'active' : ''}" data-page="${i}">${i}</button>`;
        }

        if (end < totalPages) {
            if (end < totalPages - 1) html += `<span class="pagination-ellipsis">…</span>`;
            html += `<button class="pagination-btn" data-page="${totalPages}">${totalPages}</button>`;
        }

        // Next
        html += `<button class="pagination-btn" ${pagination.page === totalPages ? 'disabled' : ''} data-page="${pagination.page + 1}">›</button>`;

        container.innerHTML = html;

        container.querySelectorAll('.pagination-btn[data-page]').forEach(btn => {
            btn.addEventListener('click', () => {
                const page = parseInt(btn.dataset.page);
                if (page && page !== pagination.page) {
                    pagination.page = page;
                    switch (pageKey) {
                        case 'events': this.loadEventsTable(); break;
                        case 'students': this.loadStudentsTable(); break;
                        case 'registrations': this.loadRegistrationsTable(); break;
                        case 'attendance': this.loadAttendanceTable(); break;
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

        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.innerHTML = `
            <span class="toast-icon">${icons[type] || icons.info}</span>
            <span class="toast-message">${this.escapeHtml(message)}</span>
            <button class="toast-close">&times;</button>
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

    formatDateTime(isoString) {
        if (!isoString) return '—';
        const date = new Date(isoString);
        return date.toLocaleString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    }

    formatDateTimeForInput(isoString) {
        if (!isoString) return '';
        const date = new Date(isoString);
        // Convert to local datetime-local format
        const offset = date.getTimezoneOffset() * 60000;
        const local = new Date(date.getTime() - offset);
        return local.toISOString().slice(0, 16);
    }

    formatDateTimeForApi(localString) {
        if (!localString) return null;
        // Convert local datetime-local to ISO string
        return new Date(localString).toISOString().slice(0, 19).replace('T', ' ');
    }

    formatCurrency(amount) {
        if (amount === null || amount === undefined) return '—';
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'USD',
            minimumFractionDigits: 2
        }).format(amount);
    }

    escapeHtml(text) {
        if (text === null || text === undefined) return '—';
        const div = document.createElement('div');
        div.textContent = String(text);
        return div.innerHTML;
    }

    renderEmptyTable(tbodyId, colCount) {
        const tbody = document.getElementById(tbodyId);
        if (tbody) {
            tbody.innerHTML = `<tr><td colspan="${colCount}" class="empty-state"><div class="empty-state"><div class="empty-state-icon">📭</div><h4>No data available</h4><p>Enable live API mode and configure database to load data.</p></div></td></tr>`;
        }
    }

    getEmptyRow(colCount) {
        return `<tr><td colspan="${colCount}" class="empty-state"><div class="empty-state"><div class="empty-state-icon">📭</div><h4>No data available</h4><p>Enable live API mode to load analytics.</p></div></td></tr>`;
    }
}

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.app = new App();
});