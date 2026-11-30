const express = require('express');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

const frontendPath = path.resolve(__dirname, '..', 'frontend');
app.use(express.static(frontendPath));

const departmentRoutes = require('./routes/departmentRoutes');
const studentRoutes = require('./routes/studentRoutes');
const venueRoutes = require('./routes/venueRoutes');
const eventRoutes = require('./routes/eventRoutes');
const ticketRoutes = require('./routes/ticketRoutes');
const registrationRoutes = require('./routes/registrationRoutes');
const attendanceRoutes = require('./routes/attendanceRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');

app.use('/api/departments', departmentRoutes);
app.use('/api/students', studentRoutes);
app.use('/api/venues', venueRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/tickets', ticketRoutes);
app.use('/api/registrations', registrationRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/analytics', analyticsRoutes);

app.get('/api/health', (req, res) => {
    res.json({
        success: true,
        message: 'Backend is running',
        project: 'College Event Registration & Participation Analytics System'
    });
});

app.get('/api/health/db', (req, res) => {
    const { getDbStatus } = require('./config/db');
    const dbStatus = getDbStatus();
    res.json({
        success: true,
        message: 'Database health check',
        data: {
            configured: dbStatus.configured,
            available: dbStatus.available
        }
    });
});

const { errorHandler } = require('./middleware/errorHandler');
app.use(errorHandler);

// app.listen(PORT, () => {
//     console.log(`Server is running on http://localhost:${PORT}`);
//     console.log(`Health check: http://localhost:${PORT}/api/health`);
//     console.log(`Database health: http://localhost:${PORT}/api/health/db`);
//     console.log(`API endpoints registered:`);
//     console.log(`  /api/departments`);
//     console.log(`  /api/students`);
//     console.log(`  /api/venues`);
//     console.log(`  /api/events`);
//     console.log(`  /api/tickets`);
//     console.log(`  /api/registrations`);
//     console.log(`  /api/attendance`);
//     console.log(`  /api/payments`);
//     console.log(`  /api/analytics`);
// });

// process.on('unhandledRejection', (err) => {
//     console.error('Unhandled promise rejection:', err);
// });

const { testConnection } = require('./config/db');

app.listen(PORT, async () => {
    const dbConnected = await testConnection();
    console.log(`Server is running on http://localhost:${PORT}`);
    console.log(`Database connected: ${dbConnected}`);
    console.log(`Health check: http://localhost:${PORT}/api/health`);
    console.log(`Database health: http://localhost:${PORT}/api/health/db`);
    console.log(`API endpoints registered:`);
    console.log(`  /api/departments`);
    console.log(`  /api/students`);
    console.log(`  /api/venues`);
    console.log(`  /api/events`);
    console.log(`  /api/tickets`);
    console.log(`  /api/registrations`);
    console.log(`  /api/attendance`);
    console.log(`  /api/payments`);
    console.log(`  /api/analytics`);
});

process.on('unhandledRejection', (err) => {
    console.error('Unhandled promise rejection:', err);
});