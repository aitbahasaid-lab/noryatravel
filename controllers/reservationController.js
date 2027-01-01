const pool = require('../config/db');

exports.creerReservation = async (req, res) => {
  const idDepart = Number(req.body.id_depart);
  const nb = Number(req.body.nombre_personnes);

  if (!Number.isInteger(idDepart) || !Number.isInteger(nb) || nb < 1 || nb > 10) {
    return res.status(400).json({ erreur: 'Départ ou nombre de personnes invalide (1 à 10).' });
  }

  const connexion = await pool.getConnection();
  try {
    await connexion.beginTransaction();

    // FOR UPDATE verrouille la ligne : deux clients ne peuvent pas prendre la dernière place en même temps
    const [departs] = await connexion.query(
      "SELECT d.* FROM depart d JOIN circuit c USING(id_circuit) WHERE d.id_depart = ? AND c.statut='actif' FOR UPDATE", [idDepart]);
    const depart = departs[0];

    if (!depart) {
      await connexion.rollback();
      return res.status(404).json({ erreur: 'Départ introuvable.' });
    }
    if (new Date(depart.date_depart) <= new Date()) {
      await connexion.rollback();
      return res.status(400).json({ erreur: 'Ce départ est déjà passé.' });
    }
    if (depart.places_disponibles < nb) {
      await connexion.rollback();
      return res.status(409).json({
        erreur: `Il ne reste que ${depart.places_disponibles} place(s) pour ce départ.`
      });
    }

    const montantTotal = Number(depart.prix) * nb;

    const [resultat] = await connexion.query(
      `INSERT INTO reservation (nombre_personnes, montant_total, statut, id_utilisateur, id_depart)
       VALUES (?, ?, 'en_attente', ?, ?)`,
      [nb, montantTotal, req.utilisateur.id, idDepart]
    );

    await connexion.query(
      'UPDATE depart SET places_disponibles = places_disponibles - ? WHERE id_depart = ?',
      [nb, idDepart]
    );

    await connexion.commit();
    res.status(201).json({
      message: 'Réservation enregistrée.',
      id_reservation: resultat.insertId,
      montant_total: montantTotal
    });
  } catch (err) {
    await connexion.rollback();
    console.error(err);
    res.status(500).json({ erreur: 'Erreur serveur' });
  } finally {
    connexion.release();
  }
};

exports.mesReservations = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT r.id_reservation, r.date_reservation, r.nombre_personnes, r.montant_total, r.statut,
              d.date_depart, d.date_retour, c.titre, c.id_circuit,
              d.date_depart > CURRENT_DATE AS a_venir,
              (SELECT p.statut FROM paiement p
               WHERE p.id_reservation = r.id_reservation
               ORDER BY p.id_paiement DESC LIMIT 1) AS statut_paiement
       FROM reservation r
       JOIN depart d  ON d.id_depart  = r.id_depart
       JOIN circuit c ON c.id_circuit = d.id_circuit
       WHERE r.id_utilisateur = ?
       ORDER BY r.date_reservation DESC`,
      [req.utilisateur.id]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur serveur' });
  }
};

// ----- Une réservation du client connecté (pour la page de paiement) -----
exports.obtenirReservation = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT r.id_reservation, r.nombre_personnes, r.montant_total, r.statut,
              d.date_depart, d.date_retour, c.titre
       FROM reservation r
       JOIN depart d  ON d.id_depart  = r.id_depart
       JOIN circuit c ON c.id_circuit = d.id_circuit
       WHERE r.id_reservation = ? AND r.id_utilisateur = ?`,
      [req.params.id, req.utilisateur.id]
    );
    if (!rows[0]) return res.status(404).json({ erreur: 'Réservation introuvable.' });
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur serveur' });
  }
};

exports.annuler = async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) {
    return res.status(400).json({ erreur: 'Référence invalide.' });
  }
  // Une seule écriture conditionnelle pour restituer les places une seule fois.
  const [resultat] = await pool.query(
    `UPDATE reservation r
     JOIN depart d ON d.id_depart = r.id_depart
     LEFT JOIN paiement p ON p.id_reservation = r.id_reservation
       AND p.statut IN ('en_attente', 'valide')
     SET r.statut = 'annulee', d.places_disponibles = d.places_disponibles + r.nombre_personnes
     WHERE r.id_reservation = ? AND r.id_utilisateur = ?
       AND r.statut = 'en_attente' AND d.date_depart > CURRENT_DATE AND p.id_paiement IS NULL`,
    [id, req.utilisateur.id]);
  if (!resultat.affectedRows) {
    return res.status(409).json({ erreur: 'Annulation impossible. Actualise tes réservations.' });
  }
  res.json({ message: 'Réservation annulée et places libérées.' });
};
