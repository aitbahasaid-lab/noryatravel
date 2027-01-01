const pool = require('../config/db');

const listes = {
  bilan: `SELECT
    (SELECT COUNT(*) FROM circuit WHERE statut='actif') circuits,
    (SELECT COUNT(*) FROM reservation WHERE statut='confirmee') reservations,
    COUNT(CASE WHEN statut='en_attente' THEN 1 END) attente,
    COALESCE(SUM(CASE WHEN statut='valide' THEN montant END),0) recettes
    FROM paiement`,
  circuits: 'SELECT * FROM circuit ORDER BY titre',
  destinations: 'SELECT * FROM destination ORDER BY pays, ville, nom',
  etapes: `SELECT e.*, c.titre, d.nom FROM etape e JOIN circuit c USING(id_circuit)
           JOIN destination d USING(id_destination) ORDER BY c.titre, e.ordre`,
  departs: `SELECT d.*, c.titre FROM depart d JOIN circuit c USING(id_circuit)
            ORDER BY date_depart DESC`,
  clients: `SELECT id_utilisateur, nom, prenom, email, telephone FROM utilisateur
            WHERE role='client' ORDER BY nom, prenom`,
  messages: 'SELECT * FROM message_contact ORDER BY date_envoi DESC',
  reservations: `SELECT r.*, u.email, c.titre, d.date_depart,
    (r.statut='en_attente' AND d.date_depart>CURRENT_DATE AND NOT EXISTS
      (SELECT 1 FROM paiement p WHERE p.id_reservation=r.id_reservation
       AND p.statut IN ('valide','en_attente'))) AS annulable
    FROM reservation r JOIN utilisateur u USING(id_utilisateur)
    JOIN depart d USING(id_depart) JOIN circuit c USING(id_circuit)
    ORDER BY r.id_reservation DESC`,
  paiements: `SELECT p.*, u.email, c.titre, d.date_depart FROM paiement p
    JOIN reservation r USING(id_reservation) JOIN utilisateur u USING(id_utilisateur)
    JOIN depart d USING(id_depart) JOIN circuit c USING(id_circuit)
    ORDER BY p.id_paiement DESC`
};

exports.lister = async (req, res) => {
  const section = req.params.section;
  if (!Object.hasOwn(listes, section)) return res.sendStatus(404);
  const [rows] = await pool.query(listes[section]);
  res.json(rows);
};

const texte = max => v => typeof v === 'string' && v.trim().length > 0 && v.length <= max;
const description = v => typeof v === 'string' && v.length <= 15000;
const entier = v => Number.isInteger(v) && v > 0 && v <= 2147483647;
const prix = v => typeof v === 'number' && v > 0 && v < 1e8 && Number(v.toFixed(2)) === v;
const date = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) &&
  v >= '1000-01-01' && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().startsWith(v);

// Seuls ces noms de tables et de champs peuvent entrer dans les écritures SQL.
const catalogue = {
  circuits: ['circuit', { titre: texte(150), description, duree: entier, prix_base: prix,
    statut: v => ['actif', 'inactif'].includes(v) }],
  destinations: ['destination', { nom: texte(100), ville: texte(100), pays: texte(100), description }],
  etapes: ['etape', { id_circuit: entier, id_destination: entier, ordre: entier, duree_sejour: entier, description }],
  departs: ['depart', { id_circuit: entier, date_depart: date, date_retour: date,
    places_disponibles: v => v === 0 || entier(v), prix }]
};

function conflit(res, erreur = 'Cette opération est impossible. Actualise les données.') {
  return res.status(409).json({ erreur });
}

async function transaction(res, action) {
  const db = await pool.getConnection();
  try {
    await db.beginTransaction();
    const erreur = await action(db);
    if (erreur) {
      await db.rollback();
      return conflit(res, erreur);
    }
    await db.commit();
    res.json({ ok: true });
  } catch (err) {
    await db.rollback();
    if (err.errno === 1451 || err.errno === 1452) return conflit(res, 'Vérifie les éléments associés.');
    throw err;
  } finally {
    db.release();
  }
}

exports.enregistrer = async (req, res) => {
  const { section, id } = req.params;
  if (!Object.hasOwn(catalogue, section) || (id && !entier(Number(id)))) return res.sendStatus(404);
  const [table, regles] = catalogue[section];
  const champs = Object.keys(regles);
  const data = req.body || {};
  if (champs.some(k => !regles[k](data[k])) ||
      (table === 'depart' && data.date_retour < data.date_depart)) {
    return res.status(400).json({ erreur: 'Vérifie les champs, les montants et l’ordre des dates.' });
  }
  const valeurs = Object.fromEntries(champs.map(k => [k, typeof data[k] === 'string' ? data[k].trim() : data[k]]));
  return transaction(res, async db => {
    if (table === 'etape') {
      await db.query('SELECT id_circuit FROM circuit WHERE id_circuit=? FOR UPDATE', [data.id_circuit]);
      const [[doublon]] = await db.query(
        'SELECT id_etape FROM etape WHERE id_circuit=? AND ordre=? AND id_etape<>?',
        [data.id_circuit, data.ordre, id || 0]);
      if (doublon) return 'Ce numéro d’étape est déjà utilisé pour ce circuit.';
    }
    if (!id) {
      await db.query('INSERT INTO ?? SET ?', [table, valeurs]);
      return;
    }
    const cle = 'id_' + table;
    const [[avant]] = await db.query('SELECT * FROM ?? WHERE ??=? FOR UPDATE', [table, cle, id]);
    if (!avant) return 'Élément introuvable.';
    if (table === 'depart') {
      if (avant.places_disponibles !== data.places_initiales) return 'Les places ont changé. Actualise la page.';
      if (['id_circuit','date_depart','date_retour'].some(k => avant[k] !== valeurs[k])) {
        const [[lie]] = await db.query('SELECT 1 FROM reservation WHERE id_depart=? LIMIT 1', [id]);
        if (lie) return 'Ce départ a des réservations. Ses dates et son circuit sont fixes.';
      }
    }
    await db.query('UPDATE ?? SET ? WHERE ??=?', [table, valeurs, cle, id]);
  });
};

exports.supprimer = async (req, res) => {
  const { section, id } = req.params;
  if (!['etapes','destinations','departs'].includes(section) || !entier(Number(id))) return res.sendStatus(404);
  const [table] = catalogue[section];
  return transaction(res, async db => {
    if (table === 'depart') {
      await db.query('SELECT id_depart FROM depart WHERE id_depart=? FOR UPDATE', [id]);
      const [[lie]] = await db.query('SELECT 1 FROM reservation WHERE id_depart=? LIMIT 1', [id]);
      if (lie) return 'Ce départ est lié à des réservations.';
    }
    const [resultat] = await db.query('DELETE FROM ?? WHERE ??=?', [table, 'id_' + table, id]);
    if (!resultat.affectedRows) return 'Élément introuvable.';
  });
};

exports.traiterPaiement = async (req, res) => {
  const statut = req.body?.statut;
  const id = Number(req.params.id);
  if (!entier(id) || !['valide','refuse'].includes(statut)) return res.sendStatus(400);
  return transaction(res, async db => {
    const [[p]] = await db.query(
      `SELECT p.id_reservation FROM paiement p JOIN reservation r USING(id_reservation)
       WHERE p.id_paiement=? AND p.statut='en_attente' AND r.statut='en_attente' FOR UPDATE`, [id]);
    if (!p) return 'Paiement déjà traité ou réservation indisponible.';
    await db.query('UPDATE paiement SET statut=? WHERE id_paiement=?', [statut, id]);
    if (statut === 'valide') {
      await db.query("UPDATE reservation SET statut='confirmee' WHERE id_reservation=?", [p.id_reservation]);
    }
  });
};

exports.annuler = async (req, res) => {
  const id = Number(req.params.id);
  if (!entier(id)) return res.sendStatus(400);
  const [r] = await pool.query(
    `UPDATE reservation r JOIN depart d USING(id_depart)
     LEFT JOIN paiement p ON p.id_reservation=r.id_reservation AND p.statut IN ('valide','en_attente')
     SET r.statut='annulee', d.places_disponibles=d.places_disponibles+r.nombre_personnes
     WHERE r.id_reservation=? AND r.statut='en_attente' AND d.date_depart>CURRENT_DATE
       AND p.id_paiement IS NULL`, [id]);
  if (!r.affectedRows) return conflit(res);
  res.json({ ok: true });
};
