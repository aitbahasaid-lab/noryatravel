const pool = require('../config/db');

exports.listerCircuits = async (req, res) => {
  try {
    const [rows] = await pool.query("SELECT * FROM circuit WHERE statut = 'actif'");
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur serveur' });
  }
};

exports.obtenirCircuit = async (req, res) => {
  try {
    const [circuits] = await pool.query("SELECT * FROM circuit WHERE id_circuit = ? AND statut='actif'", [req.params.id]);
    if (circuits.length === 0) return res.status(404).json({ erreur: 'Circuit introuvable' });

    const [etapes] = await pool.query(
      `SELECT e.ordre, e.duree_sejour, e.description, d.nom, d.ville
       FROM etape e JOIN destination d ON d.id_destination = e.id_destination
       WHERE e.id_circuit = ? ORDER BY e.ordre`, [req.params.id]);

    const [departs] = await pool.query(
      'SELECT * FROM depart WHERE id_circuit = ? ORDER BY date_depart', [req.params.id]);

    res.json({ ...circuits[0], etapes, departs });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur serveur' });
  }
};
