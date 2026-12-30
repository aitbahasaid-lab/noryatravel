const message = document.getElementById('message');
const contenu = document.getElementById('contenu');
const formulaire = document.getElementById('form-paiement');
const retour = document.getElementById('retour');
const bouton = document.getElementById('bouton-payer');

const id = new URLSearchParams(window.location.search).get('id');
const token = localStorage.getItem('token');

function formaterDate(texte) {
  const [annee, mois, jour] = texte.slice(0, 10).split('-');
  return `${jour}/${mois}/${annee}`;
}

function afficherRetour(texte, succes) {
  retour.textContent = texte;
  retour.className = 'retour-formulaire ' + (succes ? 'succes' : 'erreur');
}

async function charger() {
  if (!token) {
    window.location.href = 'connexion.html';
    return;
  }
  if (!id) {
    message.textContent = 'Aucune réservation sélectionnée.';
    return;
  }

  message.textContent = 'Chargement...';

  try {
    const reponse = await fetch('/api/reservations/' + encodeURIComponent(id), {
      headers: { 'Authorization': 'Bearer ' + token }
    });

    if (reponse.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('prenom');
      window.location.href = 'connexion.html';
      return;
    }
    if (reponse.status === 404) {
      message.textContent = 'Réservation introuvable.';
      return;
    }
    if (!reponse.ok) throw new Error('Réponse invalide du serveur');

    const r = await reponse.json();

    message.textContent = '';
    contenu.hidden = false;
    document.getElementById('titre').textContent = r.titre;
    document.getElementById('dates').textContent =
      `Du ${formaterDate(r.date_depart)} au ${formaterDate(r.date_retour)}`;
    document.getElementById('personnes').textContent = r.nombre_personnes + ' personne(s)';
    document.getElementById('montant').textContent =
      'Total à payer : ' + Number(r.montant_total).toLocaleString('fr-FR') + ' MAD';

    if (r.statut !== 'en_attente') {
      formulaire.hidden = true;
      message.textContent = 'Cette réservation est déjà traitée (statut : ' + r.statut + ').';
    }
  } catch (erreur) {
    console.error(erreur);
    message.textContent = 'Impossible de charger la réservation.';
  }
}

formulaire.addEventListener('submit', async (e) => {
  e.preventDefault();

  const methode = document.querySelector('input[name="methode"]:checked').value;

  bouton.disabled = true;
  afficherRetour('Paiement en cours...', true);

  try {
    const reponse = await fetch('/api/paiements', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + token
      },
      body: JSON.stringify({ id_reservation: Number(id), methode_paiement: methode })
    });
    const resultat = await reponse.json();

    if (reponse.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('prenom');
      window.location.href = 'connexion.html';
      return;
    }
    if (!reponse.ok) {
      afficherRetour(resultat.erreur || 'Une erreur est survenue.', false);
      bouton.disabled = false;
      return;
    }

    afficherRetour(
      resultat.statut_paiement === 'valide'
        ? 'Paiement validé, réservation confirmée !'
        : 'Paiement enregistré, en attente de réception.',
      true
    );
    setTimeout(() => { window.location.href = 'mes-reservations.html'; }, 1800);
  } catch (erreur) {
    console.error(erreur);
    afficherRetour('Impossible de contacter le serveur.', false);
    bouton.disabled = false;
  }
});

charger();