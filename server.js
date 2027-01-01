const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
if (!process.env.JWT_SECRET?.trim()) {
  throw new Error('JWT_SECRET manque dans noryatravel/.env. Configure cette clé avant de démarrer le serveur.');
}
const express = require('express');

const app = express();
const PORT = 3000;

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());
app.use('/api/admin', require('./routes/adminRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));

app.use(require('./routes/circuitRoutes'));
app.use(require('./routes/authRoutes'));
app.use(require('./routes/reservationRoutes'));
app.use(require('./routes/paiementRoutes'));

app.listen(PORT, () => {
  console.log(`noryatravel sur http://localhost:${PORT}`);
});
