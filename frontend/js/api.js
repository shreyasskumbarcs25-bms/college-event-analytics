// API Integration Module
// Provides reusable fetch-based API functions for all backend endpoints

class ApiClient {
    constructor() {
        this.baseUrl = window.AppConfig?.apiBaseUrl || '/api';
        this.liveApiEnabled = window.AppConfig?.liveApiEnabled || false;
        this.requestTimeout = 15000;
    }

    async request(endpoint, options = {}) {
        const url = `${this.baseUrl}${endpoint}`;
        const config = {
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            },
            ...options
        };

        if (config.body && typeof config.body === 'object') {
            config.body = JSON.stringify(config.body);
        }

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), this.requestTimeout);
        config.signal = controller.signal;

        try {
            const response = await fetch(url, config);
            clearTimeout(timeoutId);

            let data;
            const contentType = response.headers.get('content-type');
            if (contentType && contentType.includes('application/json')) {
                data = await response.json();
            } else {
                data = await response.text();
            }

            if (!response.ok) {
                const error = new Error(data?.message || `HTTP ${response.status}`);
                error.status = response.status;
                error.data = data;
                throw error;
            }

            return data;
        } catch (err) {
            clearTimeout(timeoutId);
            if (err.name === 'AbortError') {
                throw new Error('Request timeout');
            }
            throw err;
        }
    }

    get(endpoint) {
        return this.request(endpoint, { method: 'GET' });
    }

    post(endpoint, body) {
        return this.request(endpoint, { method: 'POST', body });
    }

    put(endpoint, body) {
        return this.request(endpoint, { method: 'PUT', body });
    }

    delete(endpoint) {
        return this.request(endpoint, { method: 'DELETE' });
    }

    isLiveMode() {
        return this.liveApiEnabled;
    }

    setLiveMode(enabled) {
        this.liveApiEnabled = enabled;
    }

    async checkHealth() {
        return this.get('/health');
    }

    async checkDbHealth() {
        return this.get('/health/db');
    }

    // Department APIs
    getDepartments() {
        return this.get('/departments');
    }

    getDepartment(id) {
        return this.get(`/departments/${id}`);
    }

    createDepartment(data) {
        return this.post('/departments', data);
    }

    // Student APIs
    getStudents() {
        return this.get('/students');
    }

    getStudent(id) {
        return this.get(`/students/${id}`);
    }

    createStudent(data) {
        return this.post('/students', data);
    }

    updateStudent(id, data) {
        return this.put(`/students/${id}`, data);
    }

    deleteStudent(id) {
        return this.delete(`/students/${id}`);
    }

    // Venue APIs
    getVenues() {
        return this.get('/venues');
    }

    getVenue(id) {
        return this.get(`/venues/${id}`);
    }

    createVenue(data) {
        return this.post('/venues', data);
    }

    updateVenue(id, data) {
        return this.put(`/venues/${id}`, data);
    }

    // Event APIs
    getEvents() {
        return this.get('/events');
    }

    getEvent(id) {
        return this.get(`/events/${id}`);
    }

    createEvent(data) {
        return this.post('/events', data);
    }

    updateEvent(id, data) {
        return this.put(`/events/${id}`, data);
    }

    deleteEvent(id) {
        return this.delete(`/events/${id}`);
    }

    // Ticket APIs
    getTickets() {
        return this.get('/tickets');
    }

    getTicket(id) {
        return this.get(`/tickets/${id}`);
    }

    getTicketsByEvent(eventId) {
        return this.get(`/events/${eventId}/tickets`);
    }

    createTicket(data) {
        return this.post('/tickets', data);
    }

    // Registration APIs
    getRegistrations() {
        return this.get('/registrations');
    }

    getRegistration(id) {
        return this.get(`/registrations/${id}`);
    }

    createRegistration(data) {
        return this.post('/registrations', data);
    }

    getRegistrationsByEvent(eventId) {
        return this.get(`/events/${eventId}/registrations`);
    }

    getRegistrationsByStudent(studentId) {
        return this.get(`/students/${studentId}/registrations`);
    }
    deleteRegistration(id) {
        return this.delete(`/registrations/${id}`);
    }

    // Attendance APIs
    getAttendance() {
        return this.get('/attendance');
    }

    getAttendanceByRegistration(registrationId) {
        return this.get(`/registrations/${registrationId}/attendance`);
    }

    createAttendance(data) {
        return this.post('/attendance', data);
    }

    deleteAttendance(id) {
        return this.delete(`/attendance/${id}`);
    }

    // Payment APIs
    getPayments() {
        return this.get('/payments');
    }

    getPayment(id) {
        return this.get(`/payments/${id}`);
    }

    getPaymentByRegistration(registrationId) {
        return this.get(`/registrations/${registrationId}/payment`);
    }

    // Analytics APIs
    getSummary() {
        return this.get('/analytics/summary');
    }

    getParticipation() {
        return this.get('/analytics/participation');
    }

    getEventPopularity() {
        return this.get('/analytics/event-popularity');
    }

    getAttendanceAnalytics() {
        return this.get('/analytics/attendance');
    }

    getRevenue() {
        return this.get('/analytics/revenue');
    }

    getPaymentMethods() {
        return this.get('/analytics/payment-methods');
    }
}

window.ApiClient = new ApiClient();