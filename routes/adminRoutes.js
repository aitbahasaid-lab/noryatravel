const router = require('express').Router();
const admin = require('../controllers/adminController');

router.use(require('../middleware/auth'), require('../middleware/admin'));
router.get('/:section', admin.lister);
router.post('/:section', admin.enregistrer);
router.put('/:section/:id', admin.enregistrer);
router.patch('/paiements/:id', admin.traiterPaiement);
router.patch('/reservations/:id', admin.annuler);
router.delete('/:section/:id', admin.supprimer);

router.use((err, req, res, next) => {
  console.error('Administration', err.code || err.message);
  res.status(500).json({ erreur: 'Opération impossible. Actualise la page et réessaie.' });
});

module.exports = router;
