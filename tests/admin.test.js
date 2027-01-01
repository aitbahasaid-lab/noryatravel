// Depuis la racine du projet : node --test tests/admin.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
require('dotenv').config();
const pool = require('../config/db');
const admin = require('../controllers/adminController');
const verifierAdmin = require('../middleware/admin');

test('Gestion des voyages sur des tables MySQL temporaires', async t => {
  const db = await pool.getConnection();
  t.after(async () => {
    db.destroy();
    await pool.end();
  });
  // Les tables de cette connexion disparaissent à sa fermeture.
  for (const table of ['utilisateur','circuit','destination','etape','depart','reservation','paiement','message_contact']) {
    await db.query('CREATE TEMPORARY TABLE ?? AS SELECT * FROM ?? LIMIT 0', [table, table]);
  }
  t.mock.method(pool, 'query', db.query.bind(db));
  t.mock.method(pool, 'getConnection', async () => ({
    query: db.query.bind(db), beginTransaction: db.beginTransaction.bind(db),
    commit: db.commit.bind(db), rollback: db.rollback.bind(db), release() {}
  }));
  const res = {
    set() {}, status(code) { this.code = code; return this; },
    json(valeur) { this.valeur = valeur; }
  };
  await db.query("INSERT INTO utilisateur VALUES (1,'Test','Test','test@example.org','demo',NULL,'admin')");
  let autorise = false;
  await verifierAdmin({ utilisateur:{id:1} }, res, () => { autorise = true; });
  assert.ok(autorise);
  await db.query("UPDATE utilisateur SET role='client'");
  await verifierAdmin({ utilisateur:{id:1} }, res, () => assert.fail());
  assert.equal(res.code,403);

  await db.query("INSERT INTO circuit VALUES(1,'Test','',3,50,'actif')");
  await db.query("INSERT INTO depart VALUES(1,'2099-01-01','2099-01-03',4,50,1)");
  await db.query("INSERT INTO reservation VALUES(1,NOW(),2,100,'en_attente',1,1),(2,NOW(),2,100,'en_attente',1,1)");
  await db.query("INSERT INTO paiement VALUES(1,NOW(),100,'virement','en_attente',1),(2,NOW(),100,'especes','en_attente',2)");
  async function appel(fn, section, id, body, code = 200) {
    res.code = 200;
    await fn({params:{section,id},body},res);
    assert.equal(res.code,code);
    return res.valeur;
  }
  for (const section of ['bilan','circuits','etapes','destinations','departs','reservations','paiements','messages','clients']) {
    assert.ok(Array.isArray(await appel(admin.lister,section)));
  }
  await appel(admin.enregistrer,'circuits','1',{titre:'Voyage',duree:3,prix_base:150,description:'',statut:'inactif'});
  assert.equal((await appel(admin.lister,'circuits'))[0].titre,'Voyage');
  await appel(admin.supprimer,'departs','1',null,409);
  await appel(admin.traiterPaiement,'paiements','1',{statut:'valide'});
  await appel(admin.traiterPaiement,'paiements','1',{statut:'refuse'},409);
  await appel(admin.traiterPaiement,'paiements','2',{statut:'refuse'});
  await appel(admin.annuler,'reservations','2');
  await appel(admin.annuler,'reservations','2',null,409);
  assert.equal((await appel(admin.lister,'departs'))[0].places_disponibles,6);
  const [stats] = await appel(admin.lister,'bilan');
  assert.equal(stats.reservations,1);
  assert.equal(Number(stats.recettes),100);
});
