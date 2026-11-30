const { app } = require('./backend/server');

(async () => {
    const server = await new Promise((resolve) => {
        const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const base = `http://127.0.0.1:${server.address().port}`;
    const endpoints = ['/api/analytics/summary', '/api/events', '/api/analytics/event-popularity', '/api/analytics/participation'];

    let failures = 0;
    for (let i = 0; i < 30; i += 1) {
        const results = await Promise.allSettled(endpoints.map((e) => fetch(base + e)));
        results.forEach((result, index) => {
            if (result.status === 'rejected') {
                failures += 1;
                console.log(`round ${i} ${endpoints[index]} rejected: ${result.reason}`);
            } else if (!result.value.ok) {
                failures += 1;
                console.log(`round ${i} ${endpoints[index]} HTTP ${result.value.status}`);
            }
        });
    }
    console.log(`completed 30 rounds x ${endpoints.length} requests; failures=${failures}`);
    server.closeAllConnections();
    server.close();
    process.exit(0);
})().catch((err) => { console.error(err); process.exit(1); });
