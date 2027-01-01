const jwt = require('jsonwebtoken');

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

module.exports = verifierToken;
