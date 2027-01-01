const pool = require('../config/db');

module.exports = async function verifierAdmin(req, res, next) {
  res.set('Cache-Control', 'no-store');
  const [[compte]] = await pool.query(
    'SELECT role FROM utilisateur WHERE id_utilisateur = ?', [req.utilisateur.id]);
  if (compte?.role !== 'admin') {
    return res.status(403).json({ erreur: 'Cet espace est réservé aux administrateurs.' });
  }
  next();
};
