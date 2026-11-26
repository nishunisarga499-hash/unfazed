/**
 * server.js – Entry point for the Unfazed backend.
 * Loads env, connects to MongoDB, mounts routes, starts HTTP + Socket.io server.
 */
require('dotenv').config();
const http = require('http');
const app = require('./src/app');
const connectDB = require('./src/config/db');
const { initSocket } = require('./src/sockets');
const { initReminderCron } = require('./src/services/reminderCron');
const { seedSubscriptionTierConfigs } = require('./src/seeds/seedTierConfigs');

const PORT = process.env.PORT || 5000;

(async () => {
  await connectDB();
  await seedSubscriptionTierConfigs();

  const server = http.createServer(app);
  initSocket(server);
  initReminderCron();

  server.listen(PORT, () => {
    console.log(`✅  Unfazed API running on port ${PORT} in ${process.env.NODE_ENV} mode`);
  });
})();
