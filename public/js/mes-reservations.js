const liste = document.querySelector('#liste');
const message = document.querySelector('#message');
const filtres = document.querySelector('.filtres');
const statuts = { en_attente: 'En attente', confirmee: 'Confirmée', annulee: 'Annulée' };
let reservations = [];
let filtre = 'toutes';

function date(valeur) {
  return new Date(valeur.slice(0, 10) + 'T12:00:00').toLocaleDateString('fr-FR', { dateStyle: 'medium' });
}

function carte(r) {
  const article = document.querySelector('#voyage').content.firstElementChild.cloneNode(true);
  const champ = selecteur => article.querySelector(selecteur);
  champ('small').textContent = 'N° ' + r.id_reservation + ' · Réservé le ' + date(r.date_reservation);
  champ('strong').textContent = statuts[r.statut];
  champ('strong').className = r.statut;
  champ('h2 a').textContent = r.titre;
  champ('h2 a').href = 'circuit.html?id=' + r.id_circuit;
  champ('.dates').textContent = date(r.date_depart) + ' → ' + date(r.date_retour);
  champ('b').textContent = r.nombre_personnes + (r.nombre_personnes > 1 ? ' voyageurs' : ' voyageur')
    + ' · ' + Number(r.montant_total).toLocaleString('fr-FR') + ' MAD';

  const suivi = champ('span');
  if (r.statut === 'annulee') {
    champ('.actions').hidden = true;
  } else if (r.statut_paiement === 'valide') {
    suivi.textContent = 'Paiement validé';
  } else if (r.statut_paiement === 'en_attente') {
    suivi.textContent = 'Règlement en attente de réception';
  } else if (!r.a_venir || r.statut !== 'en_attente') {
    suivi.textContent = r.a_venir ? 'Réservation confirmée' : 'Départ clôturé';
  } else {
    suivi.textContent = r.statut_paiement === 'refuse' ? 'Paiement refusé' : 'À régler';
    champ('.bouton').href = 'paiement.html?id=' + r.id_reservation;
    champ('.bouton').hidden = false;
    const bouton = champ('button');
    bouton.hidden = false;
    bouton.onclick = async () => {
      if (!confirm('Annuler « ' + r.titre + ' » du ' + date(r.date_depart) + ' ? Les places seront libérées.')) return;
      bouton.disabled = true;
      try {
        const resultat = await requeteClient('/api/reservations/' + r.id_reservation + '/annulation', 'PATCH');
        r.statut = 'annulee';
        afficher();
        message.textContent = resultat.message;
      } catch (erreur) {
        suivi.textContent = erreur.message;
        bouton.disabled = false;
      }
    };
  }
  return article;
}

function afficher() {
  const visibles = reservations.filter(r => filtre === 'toutes' || r.statut === filtre);
  message.textContent = !reservations.length ? 'Tu n’as pas encore de réservation.'
    : visibles.length ? '' : 'Aucune réservation pour ce filtre.';
  liste.replaceChildren(...visibles.map(carte));
}

for (const bouton of filtres.children) {
  bouton.onclick = () => {
    filtre = bouton.value;
    for (const autre of filtres.children) autre.setAttribute('aria-pressed', autre === bouton);
    afficher();
  };
}

requeteClient('/api/mes-reservations').then(resultat => {
  reservations = resultat;
  filtres.hidden = !reservations.length;
  afficher();
}).catch(erreur => { message.textContent = erreur.message; });
