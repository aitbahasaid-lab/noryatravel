const pool = require('../config/db');

const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// ======================================================
// Contact
// ======================================================
exports.envoyerMessage = async (req, res) => {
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
};

// ======================================================
// Inscription / Connexion
// ======================================================
exports.inscription = async (req, res) => {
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
};

exports.connexion = async (req, res) => {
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

    res.json({ token, prenom: utilisateur.prenom, nom: utilisateur.nom, role: utilisateur.role });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur serveur' });
  }
};

exports.profil = async (req, res) => {
  const [[profil]] = await pool.query(
    'SELECT prenom, nom, email, telephone FROM utilisateur WHERE id_utilisateur = ?',
    [req.utilisateur.id]);
  if (!profil) return res.status(404).json({ erreur: 'Compte introuvable.' });
  res.json(profil);
};

exports.modifierProfil = async (req, res) => {
  const champ = cle => typeof req.body?.[cle] === 'string' ? req.body[cle].trim() : '';
  const prenom = champ('prenom'), nom = champ('nom'), telephone = champ('telephone');
  if (!prenom || !nom || prenom.length > 100 || nom.length > 100) {
    return res.status(400).json({ erreur: 'Indique un prénom et un nom de 100 caractères maximum chacun.' });
  }
  if (telephone && (!/^[+]?[0-9 ().-]+$/.test(telephone) || telephone.length > 20 ||
      telephone.replace(/[^0-9]/g, '').length < 6)) {
    return res.status(400).json({ erreur: 'Vérifie ton numéro de téléphone.' });
  }
  await pool.query('UPDATE utilisateur SET prenom = ?, nom = ?, telephone = ? WHERE id_utilisateur = ?',
    [prenom, nom, telephone || null, req.utilisateur.id]);
  return exports.profil(req, res);
};
