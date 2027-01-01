const router = require('express').Router();
const authController = require('../controllers/authController');

router.post('/api/contact', authController.envoyerMessage);
router.post('/api/inscription', authController.inscription);
router.post('/api/connexion', authController.connexion);

const verifierToken = require('../middleware/auth');
router.get('/api/compte', verifierToken, authController.profil);
router.put('/api/compte', verifierToken, authController.modifierProfil);

module.exports = router;
