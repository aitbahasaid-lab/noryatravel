const pool = require('../config/db');

// ----- Paiement (simulé) -----
exports.enregistrerPaiement = async (req, res) => {
  const idReservation = Number(req.body.id_reservation);
  const methode = req.body.methode_paiement;

  if (!Number.isInteger(idReservation) || !['carte', 'virement', 'especes'].includes(methode)) {
    return res.status(400).json({ erreur: 'Réservation ou mode de paiement invalide.' });
  }

  const connexion = await pool.getConnection();
  try {
    await connexion.beginTransaction();

    // La réservation doit appartenir au client connecté
    const [reservations] = await connexion.query(
      'SELECT r.*, d.date_depart > CURRENT_DATE AS a_venir FROM reservation r JOIN depart d ON d.id_depart = r.id_depart WHERE r.id_reservation = ? AND r.id_utilisateur = ? FOR UPDATE',
      [idReservation, req.utilisateur.id]
    );
    const reservation = reservations[0];

    if (!reservation) {
      await connexion.rollback();
      return res.status(404).json({ erreur: 'Réservation introuvable.' });
    }
    if (!reservation.a_venir || reservation.statut !== 'en_attente') {
      await connexion.rollback();
      return res.status(409).json({ erreur: 'Cette réservation ne peut plus être payée.' });
    }

    // Pas de double paiement
    const [existants] = await connexion.query(
      "SELECT id_paiement FROM paiement WHERE id_reservation = ? AND statut IN ('en_attente', 'valide')",
      [idReservation]
    );
    if (existants.length > 0) {
      await connexion.rollback();
      return res.status(409).json({ erreur: 'Un paiement existe déjà pour cette réservation.' });
    }

    const statutPaiement = methode === 'carte' ? 'valide' : 'en_attente';

    await connexion.query(
      `INSERT INTO paiement (montant, methode_paiement, statut, id_reservation)
       VALUES (?, ?, ?, ?)`,
      [reservation.montant_total, methode, statutPaiement, idReservation]
    );

    if (statutPaiement === 'valide') {
      await connexion.query(
        "UPDATE reservation SET statut = 'confirmee' WHERE id_reservation = ?",
        [idReservation]
      );
    }

    await connexion.commit();
    res.status(201).json({ message: 'Paiement enregistré.', statut_paiement: statutPaiement });
  } catch (err) {
    await connexion.rollback();
    console.error(err);
    res.status(500).json({ erreur: 'Erreur serveur' });
  } finally {
    connexion.release();
  }
};
