const message = document.getElementById('message');
const tableau = document.getElementById('tableau');
const corps = document.getElementById('corps-tableau');

function formaterDate(texte) {
  const [annee, mois, jour] = texte.slice(0, 10).split('-');
  return `${jour}/${mois}/${annee}`;
}

const libelles = { en_attente: 'En attente', confirmee: 'Confirmée', annulee: 'Annulée' };

function creerCelluleAction(r) {
  const td = document.createElement('td');

  if (r.statut === 'en_attente' && !r.statut_paiement) {
    const lien = document.createElement('a');
    lien.className = 'bouton';
    lien.href = 'paiement.html?id=' + r.id_reservation;
    lien.textContent = 'Payer';
    td.appendChild(lien);
  } else if (r.statut_paiement === 'en_attente') {
    td.textContent = 'Règlement en attente de réception';
  } else if (r.statut === 'confirmee') {
    td.textContent = 'Payée';
  } else {
    td.textContent = '—';
  }
  return td;
}

async function charger() {
  const token = localStorage.getItem('token');
  if (!token) {
    window.location.href = 'connexion.html';
    return;
  }

  message.textContent = 'Chargement...';

  try {
    const reponse = await fetch('/api/mes-reservations', {
      headers: { 'Authorization': 'Bearer ' + token }
    });

    if (reponse.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('prenom');
      window.location.href = 'connexion.html';
      return;
    }
    if (!reponse.ok) throw new Error('Réponse invalide du serveur');

    const reservations = await reponse.json();

    if (reservations.length === 0) {
      message.textContent = "Tu n'as pas encore de réservation.";
      return;
    }

    message.textContent = '';
    tableau.hidden = false;

    reservations.forEach((r) => {
      const tr = document.createElement('tr');
      const valeurs = [
        r.titre,
        formaterDate(r.date_depart),
        formaterDate(r.date_retour),
        r.nombre_personnes,
        Number(r.montant_total).toLocaleString('fr-FR') + ' MAD',
        libelles[r.statut] || r.statut
      ];
      valeurs.forEach((valeur) => {
        const td = document.createElement('td');
        td.textContent = valeur;
        tr.appendChild(td);
      });
      tr.appendChild(creerCelluleAction(r));
      corps.appendChild(tr);
    });
  } catch (erreur) {
    console.error(erreur);
    message.textContent = 'Impossible de charger tes réservations.';
  }
}

charger();