const router = require('express').Router();
const reservationController = require('../controllers/reservationController');
const verifierToken = require('../middleware/auth');

router.post('/api/reservations', verifierToken, reservationController.creerReservation);
router.get('/api/mes-reservations', verifierToken, reservationController.mesReservations);
router.get('/api/reservations/:id', verifierToken, reservationController.obtenirReservation);

router.patch('/api/reservations/:id/annulation', verifierToken, reservationController.annuler);

module.exports = router;
