const $ = s => document.querySelector(s);
const sections = {
  bilan: 'Tableau de bord', reservations: 'Réservations', paiements: 'Paiements',
  circuits: 'Circuits', destinations: 'Destinations', etapes: 'Étapes',
  departs: 'Départs', clients: 'Clients', messages: 'Messages'
};
const colonnes = {
  reservations: 'id_reservation email titre date_depart nombre_personnes montant_total statut',
  paiements: 'id_paiement id_reservation email titre methode_paiement montant statut',
  circuits: 'titre duree prix_base statut',
  destinations: 'nom ville pays',
  etapes: 'titre ordre nom duree_sejour',
  departs: 'titre date_depart date_retour places_disponibles prix',
  clients: 'prenom nom email telephone',
  messages: 'date_envoi nom email sujet message'
};
const formulaires = {
  circuits: 'titre duree prix_base statut description',
  destinations: 'nom ville pays description',
  etapes: 'id_circuit id_destination ordre duree_sejour description',
  departs: 'id_circuit date_depart date_retour places_disponibles prix'
};
const labels = {
  id_reservation:'Réservation', id_paiement:'Paiement', email:'E-mail', titre:'Circuit',
  date_depart:'Départ', date_retour:'Retour', nombre_personnes:'Voyageurs', montant_total:'Total',
  statut:'Statut', methode_paiement:'Mode', montant:'Montant', duree:'Durée (jours)',
  prix_base:'Prix de base (MAD)', nom:'Nom', ville:'Ville', pays:'Pays', ordre:'Ordre',
  duree_sejour:'Séjour (jours)', places_disponibles:'Places libres', prix:'Prix (MAD)',
  prenom:'Prénom', telephone:'Téléphone', date_envoi:'Envoi', sujet:'Sujet', message:'Message',
  description:'Description', id_circuit:'Circuit', id_destination:'Destination'
};
const libelles = { en_attente:'En attente', confirmee:'Confirmée', annulee:'Annulée',
  valide:'Validé', refuse:'Refusé', actif:'Actif', inactif:'Inactif', carte:'Carte',
  especes:'Espèces', virement:'Virement' };
const mad = v => Number(v).toLocaleString('fr-FR') + ' MAD';
const info = $('#info');
const dialogue = $('dialog');
let section, lignes, page, version = 0;

function element(tag, contenu) {
  const el = document.createElement(tag);
  el.textContent = contenu;
  return el;
}
function sortir() {
  for (const cle of ['role','token','prenom']) localStorage.removeItem(cle);
  location.replace('/connexion.html');
}
$('#sortir').onclick = sortir;
async function api(chemin, method = 'GET', body) {
  const token = localStorage.getItem('token');
  if (!token) return sortir();
  const r = await fetch('/api/admin/' + chemin, {
    method, headers: { Authorization:'Bearer ' + token, 'Content-Type':'application/json' },
    body: JSON.stringify(body)
  });
  if (r.status === 401) return sortir();
  const data = await r.json().catch(() => null);
  if (!r.ok || !data) throw Error(data?.erreur || 'Service indisponible. Vérifie le serveur.');
  return data;
}

for (const [cle, texte] of Object.entries(sections)) {
  const a = element('a', texte);
  a.href = '#' + cle;
  $('nav').append(a);
}

function bilan(stats) {
  $('#bilan').replaceChildren();
  for (const [titre, valeur, cible] of [
    ['Paiements en attente',stats.attente,'paiements'], ['Réservations confirmées',stats.reservations,'reservations'],
    ['Circuits actifs',stats.circuits,'circuits'], ['Encaissements validés',mad(stats.recettes),'paiements']
  ]) {
    const a = element('a', titre);
    a.href = '#' + cible;
    a.append(element('b', valeur));
    $('#bilan').append(a);
  }
  $('#bilan').hidden = false;
}

async function charger(conserver = false) {
  const tour = ++version;
  dialogue.close();
  const cle = location.hash.slice(1);
  section = Object.hasOwn(sections, cle) ? cle : 'bilan';
  for (const lien of $('nav').children) {
    if (lien.hash === '#' + section) lien.setAttribute('aria-current','page');
    else lien.removeAttribute('aria-current');
  }
  $('h1').textContent = sections[section];
  info.textContent = 'Chargement…';
  $('#bilan').hidden = $('.bloc').hidden = $('#ajout').hidden = true;
  if (!conserver) {
    page = 0;
    $('input[type=search]').value = '';
  }
  try {
    const dashboard = section === 'bilan';
    const [rows, stats] = await Promise.all([api(dashboard ? 'reservations' : section), dashboard && api('bilan')]);
    if (tour !== version) return;
    if (dashboard) bilan(stats[0]);
    lignes = dashboard ? rows.slice(0, 5) : rows;
    $('.bloc h2').textContent = dashboard ? 'Dernières réservations' : sections[section] + ' (' + rows.length + ')';
    $('#ajout').hidden = !formulaires[section];
    $('.bloc').hidden = false;
    info.textContent = '';
    afficher();
  } catch (e) {
    if (tour === version) info.textContent = e.message;
  }
}

function format(k, v) {
  if (v == null) return '—';
  if (k.startsWith('date_')) return v.slice(0,10).split('-').reverse().join('/');
  if (['montant','montant_total','prix','prix_base'].includes(k)) return mad(v);
  if (['statut','methode_paiement'].includes(k)) return libelles[v] || v;
  return String(v);
}

function afficher() {
  const cle = section === 'bilan' ? 'reservations' : section;
  const champs = colonnes[cle].split(' ');
  const q = $('input[type=search]').value.toLowerCase().trim();
  const donnees = lignes.filter(r => champs.some(k => format(k,r[k]).toLowerCase().includes(q)));
  const pages = Math.max(1, Math.ceil(donnees.length / 10));
  page = Math.min(page, pages - 1);
  const table = $('table');
  table.replaceChildren();
  const entete = table.createTHead().insertRow();
  for (const k of champs) entete.append(element('th', labels[k]));
  const actions = formulaires[section] || ['paiements','reservations'].includes(section);
  if (actions) entete.append(element('th','Actions'));
  const corps = table.createTBody();
  if (!donnees.length) {
    const cellule = corps.insertRow().insertCell();
    cellule.colSpan = entete.cells.length;
    cellule.textContent = q ? 'Aucun résultat.' : 'Aucune donnée pour le moment.';
  }
  for (const r of donnees.slice(page*10, page*10+10)) {
    const tr = corps.insertRow();
    for (const k of champs) {
      const td = tr.insertCell();
      const valeur = format(k,r[k]);
      if (k === 'statut') {
        const badge = element('em', valeur);
        badge.className = r[k];
        td.append(badge);
      } else td.textContent = valeur;
    }
    if (actions) ajouterActions(tr.insertCell(), r);
  }
  $('.bloc footer span').textContent = (page+1) + ' / ' + pages;
  $('#avant').disabled = !page;
  $('#apres').disabled = page+1 >= pages;
}
function ajouterActions(td, r) {
  const chemin = section + '/' + r['id_' + section.slice(0,-1)];
  function bouton(texte, action) {
    const b = element('button', texte);
    b.onclick = action;
    td.append(b);
  }
  function decision(texte, question, statut) {
    bouton(texte, async () => {
      if (!confirm(question)) return;
      const tour = version;
      for (const b of td.children) b.disabled = true;
      try {
        await api(chemin, statut ? 'PATCH' : 'DELETE', statut ? {statut} : undefined);
        if (tour === version) await charger(true);
      } catch (e) {
        if (tour === version) alert(e.message);
        for (const b of td.children) b.disabled = false;
      }
    });
  }
  if (formulaires[section]) {
    bouton('Modifier', () => editer(r, chemin));
    if (section !== 'circuits') decision('Supprimer', 'Supprimer cet élément de « ' + sections[section] + ' » ?');
  } else if (section === 'paiements' && r.statut === 'en_attente') {
    decision('Valider', 'Confirmer la réception de ' + mad(r.montant) + ' pour la réservation n° ' + r.id_reservation + ' ?', 'valide');
    decision('Refuser', 'Refuser le paiement n° ' + r.id_paiement + ' ?', 'refuse');
  } else if (r.annulable) decision('Annuler', 'Annuler la réservation n° ' + r.id_reservation + ' et libérer les places ?', 'annulee');
  else td.textContent = '—';
}

async function editer(r = {}, chemin = section) {
  const tour = version;
  const modifier = chemin !== section;
  const champs = formulaires[section].split(' ');
  const form = $('form');
  $('#champs').replaceChildren();
  $('dialog h2').textContent = sections[section] + (modifier ? ' · Modifier' : ' · Ajouter');
  $('dialog p').textContent = '';
  const submit = $('button[type=submit]');
  submit.disabled = true;
  dialogue.showModal();
  try {
    for (const k of champs) {
      const label = element('label', labels[k]);
      let input;
      if (['statut','id_circuit','id_destination'].includes(k)) {
        input = document.createElement('select');
        if (k === 'statut') {
          input.add(new Option('Actif','actif'));
          input.add(new Option('Inactif','inactif'));
        } else {
          const options = await api(k === 'id_circuit' ? 'circuits' : 'destinations');
          if (tour !== version || !dialogue.open) return;
          input.add(new Option('Choisir…',''));
          for (const o of options) input.add(new Option(o.titre || o.nom + ' · ' + o.ville, o[k]));
        }
      } else if (k === 'description') {
        input = document.createElement('textarea');
        input.maxLength = 15000;
      } else {
        input = document.createElement('input');
        if (k.startsWith('date_')) input.type = 'date';
        else if (['titre','nom','ville','pays'].includes(k)) input.maxLength = k === 'titre' ? 150 : 100;
        else {
          input.type = 'number';
          input.step = k.startsWith('prix') ? '0.01' : '1';
          input.min = k === 'places_disponibles' ? '0' : input.step;
        }
      }
      input.name = k;
      input.required = k !== 'description';
      input.value = r[k] ?? (k === 'pays' ? 'Maroc' : k === 'statut' ? 'actif' : '');
      label.append(input);
      $('#champs').append(label);
    }
    submit.disabled = false;
  } catch (e) { $('dialog p').textContent = e.message; return; }
  form.onsubmit = async event => {
    event.preventDefault();
    const data = {};
    for (const k of champs) {
      const input = form.elements.namedItem(k);
      data[k] = input.type === 'number' || k.startsWith('id_') ? Number(input.value) : input.value.trim();
    }
    if (modifier && section === 'departs') data.places_initiales = r.places_disponibles;
    submit.disabled = true;
    try {
      await api(chemin, modifier ? 'PUT' : 'POST', data);
      if (tour === version) await charger(modifier);
    } catch (e) { $('dialog p').textContent = e.message; }
    finally { submit.disabled = false; }
  };
}
$('#fermer').onclick = () => dialogue.close();
$('#ajout').onclick = () => editer();
$('input[type=search]').oninput = () => { page = 0; afficher(); };
$('#avant').onclick = () => { page--; afficher(); };
$('#apres').onclick = () => { page++; afficher(); };
window.onhashchange = () => charger();
charger();
