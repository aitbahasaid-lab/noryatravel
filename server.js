require('dotenv').config();
const express = require('express');
const path = require('path');
const mysql = require('mysql2/promise');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const app = express();
const PORT = 3000;

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  dateStrings: true
});

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());

const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// ======================================================
// Middleware : vérifie le jeton de connexion
// (doit être défini AVANT les routes protégées)
// ======================================================
function verifierToken(req, res, next) {
  const entete = req.headers.authorization || '';
  const token = entete.startsWith('Bearer ') ? entete.slice(7) : null;

  if (!token) return res.status(401).json({ erreur: 'Connexion requise.' });

  try {
    req.utilisateur = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch (err) {
    res.status(401).json({ erreur: 'Session expirée, reconnecte-toi.' });
  }
}

// ======================================================
// Circuits
// ======================================================
app.get('/api/circuits', async (req, res) => {
  try {
    const [rows] = await pool.query("SELECT * FROM circuit WHERE statut = 'actif'");
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur serveur' });
  }
});

app.get('/api/circuits/:id', async (req, res) => {
  try {
    const [circuits] = await pool.query('SELECT * FROM circuit WHERE id_circuit = ?', [req.params.id]);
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
});

// ======================================================
// Contact
// ======================================================
app.post('/api/contact', async (req, res) => {
  const { nom, email, sujet, message } = req.body;

  if (!nom || !email || !sujet || !message) {
    return res.status(400).json({ erreur: 'Tous les champs sont obligatoires.' });
  }
  if (!REGEX_EMAIL.test(email)) {
    return res.status(400).json({ erreur: 'Adresse email invalide.' });
  }
  if (message.length > 2000) {
    return res.status(400).json({ erreur: 'Message trop long (2000 caractères max).' });
  }

  try {
    await pool.query(
      'INSERT INTO message_contact (nom, email, sujet, message) VALUES (?, ?, ?, ?)',
      [nom.trim(), email.trim(), sujet.trim(), message.trim()]
    );
    res.status(201).json({ message: 'Message envoyé avec succès.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur serveur' });
  }
});

// ======================================================
// Inscription / Connexion
// ======================================================
app.post('/api/inscription', async (req, res) => {
  const { nom, prenom, email, telephone, mot_de_passe } = req.body;

  if (!nom || !prenom || !email || !mot_de_passe) {
    return res.status(400).json({ erreur: 'Nom, prénom, email et mot de passe sont obligatoires.' });
  }
  if (!REGEX_EMAIL.test(email)) {
    return res.status(400).json({ erreur: 'Adresse email invalide.' });
  }
  if (mot_de_passe.length < 8) {
    return res.status(400).json({ erreur: 'Le mot de passe doit contenir au moins 8 caractères.' });
  }

  try {
    const [existants] = await pool.query(
      'SELECT id_utilisateur FROM utilisateur WHERE email = ?', [email.trim()]);
    if (existants.length > 0) {
      return res.status(409).json({ erreur: 'Cet email est déjà utilisé.' });
    }

    const hash = await bcrypt.hash(mot_de_passe, 10);

    await pool.query(
      `INSERT INTO utilisateur (nom, prenom, email, mot_de_passe, telephone, role)
       VALUES (?, ?, ?, ?, ?, 'client')`,
      [nom.trim(), prenom.trim(), email.trim(), hash, telephone || null]
    );

    res.status(201).json({ message: 'Compte créé avec succès.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur serveur' });
  }
});

app.post('/api/connexion', async (req, res) => {
  const { email, mot_de_passe } = req.body;

  if (!email || !mot_de_passe) {
    return res.status(400).json({ erreur: 'Email et mot de passe obligatoires.' });
  }

  try {
    const [rows] = await pool.query(
      'SELECT * FROM utilisateur WHERE email = ?', [email.trim()]);
    const utilisateur = rows[0];

    // Même message dans les deux cas, pour ne pas révéler quels emails existent
    if (!utilisateur || !(await bcrypt.compare(mot_de_passe, utilisateur.mot_de_passe))) {
      return res.status(401).json({ erreur: 'Email ou mot de passe incorrect.' });
    }

    const token = jwt.sign(
      { id: utilisateur.id_utilisateur, role: utilisateur.role },
      process.env.JWT_SECRET,
      { expiresIn: '2h' }
    );

    res.json({ token, prenom: utilisateur.prenom, nom: utilisateur.nom });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur serveur' });
  }
});

// ======================================================
// Réservations (protégées par verifierToken)
// ======================================================
app.post('/api/reservations', verifierToken, async (req, res) => {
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
      'SELECT * FROM depart WHERE id_depart = ? FOR UPDATE', [idDepart]);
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
});

app.get('/api/mes-reservations', verifierToken, async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT r.id_reservation, r.date_reservation, r.nombre_personnes, r.montant_total, r.statut,
              d.date_depart, d.date_retour, c.titre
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
});

app.listen(PORT, () => {
  console.log(`noryatravel sur http://localhost:${PORT}`);
});