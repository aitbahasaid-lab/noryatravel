const router = require('express').Router();
const paiementController = require('../controllers/paiementController');
const verifierToken = require('../middleware/auth');

router.post('/api/paiements', verifierToken, paiementController.enregistrerPaiement);

module.exports = router;
