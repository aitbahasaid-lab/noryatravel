const router = require('express').Router();
const circuitController = require('../controllers/circuitController');
const destinationController = require('../controllers/destinationController');

router.get('/api/circuits', circuitController.listerCircuits);
router.get('/api/circuits/:id', circuitController.obtenirCircuit);
router.get('/api/destinations', destinationController.listerDestinations);

module.exports = router;
