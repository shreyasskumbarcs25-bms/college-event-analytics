// Frontend Configuration
// Database live API mode is DISABLED by default.
// Set to true only when MySQL connection is configured and tested.

// const AppConfig = {
//     apiBaseUrl: '/api',
//     liveApiEnabled: false,
//     appTitle: 'College Event Registration & Participation Analytics System',
//     appShortName: 'College Events',
//     version: '1.0.0',
//     defaultPageSize: 10,
//     dateFormat: 'YYYY-MM-DD',
//     dateTimeFormat: 'YYYY-MM-DD HH:mm:ss'
// };
const AppConfig = {
    apiBaseUrl: '/api',
    liveApiEnabled: true,
    appTitle: 'College Event Registration & Participation Analytics System',
    appShortName: 'College Events',
    version: '1.0.0',
    defaultPageSize: 10,
    dateFormat: 'YYYY-MM-DD',
    dateTimeFormat: 'YYYY-MM-DD HH:mm:ss'
};

window.AppConfig = AppConfig;