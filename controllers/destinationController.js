const pool = require('../config/db');

exports.listerDestinations = async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM destination ORDER BY pays, ville');
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur serveur' });
  }
};
