const message = document.getElementById('message');
const detail = document.getElementById('detail');

// Lire l'id dans l'adresse : circuit.html?id=1
const id = new URLSearchParams(window.location.search).get('id');

function formaterDate(texte) {
  const [annee, mois, jour] = texte.slice(0, 10).split('-');
  return `${jour}/${mois}/${annee}`;
}

function formaterPrix(valeur) {
  return Number(valeur).toLocaleString('fr-FR') + ' MAD';
}

async function chargerCircuit() {
  if (!id) {
    message.textContent = 'Aucun circuit sélectionné.';
    return;
  }

  message.textContent = 'Chargement...';

  try {
    const reponse = await fetch('/api/circuits/' + encodeURIComponent(id));

    if (reponse.status === 404) {
      message.textContent = 'Circuit introuvable.';
      return;
    }
    if (!reponse.ok) throw new Error('Réponse invalide du serveur');

    const circuit = await reponse.json();
    afficher(circuit);
  } catch (erreur) {
    console.error(erreur);
    message.textContent = 'Impossible de charger le circuit.';
  }
}

function afficher(circuit) {
  message.textContent = '';
  detail.hidden = false;
  document.title = circuit.titre + ' – noryatravel';

  document.getElementById('titre').textContent = circuit.titre;
  document.getElementById('infos').textContent =
    circuit.duree + ' jours – à partir de ' + formaterPrix(circuit.prix_base);
  document.getElementById('description').textContent = circuit.description;

  // Étapes
  const listeEtapes = document.getElementById('etapes');
  circuit.etapes.forEach((etape) => {
    const li = document.createElement('li');
    li.textContent = `${etape.nom} (${etape.ville}) – ${etape.duree_sejour} jour(s) : ${etape.description}`;
    listeEtapes.appendChild(li);
  });

  // Départs
  const listeDeparts = document.getElementById('departs');
  const retourReservation = document.getElementById('retour-reservation');

  if (circuit.departs.length === 0) {
    listeDeparts.textContent = 'Aucun départ programmé pour le moment.';
    return;
  }

  circuit.departs.forEach((depart) => {
    const carte = document.createElement('article');
    carte.className = 'carte';

    const corps = document.createElement('div');
    corps.className = 'carte-corps';

    const dates = document.createElement('h2');
    dates.textContent = `${formaterDate(depart.date_depart)} → ${formaterDate(depart.date_retour)}`;

    const places = document.createElement('p');
    places.textContent = depart.places_disponibles + ' places disponibles';

    const prix = document.createElement('p');
    prix.className = 'prix';
    prix.textContent = formaterPrix(depart.prix) + ' / personne';

    const ligne = document.createElement('div');
    ligne.className = 'reserver-ligne';

    const champ = document.createElement('input');
    champ.type = 'number';
    champ.min = 1;
    champ.max = Math.max(1, Math.min(10, depart.places_disponibles));
    champ.value = 1;
    champ.setAttribute('aria-label', 'Nombre de personnes');

    const bouton = document.createElement('button');
    bouton.className = 'bouton';
    bouton.textContent = 'Réserver';
    if (depart.places_disponibles === 0) {
      bouton.disabled = true;
      bouton.textContent = 'Complet';
    }

    bouton.addEventListener('click', () =>
      reserver(depart.id_depart, Number(champ.value), bouton, retourReservation));

    ligne.append(champ, bouton);
    corps.append(dates, places, prix, ligne);
    carte.appendChild(corps);
    listeDeparts.appendChild(carte);
  });
}

async function reserver(idDepart, nombrePersonnes, bouton, zoneMessage) {
  const token = localStorage.getItem('token');

  // Pas connecté : direction la page de connexion
  if (!token) {
    window.location.href = 'connexion.html';
    return;
  }

  bouton.disabled = true;
  zoneMessage.className = 'retour-formulaire';
  zoneMessage.textContent = 'Réservation en cours...';

  try {
    const reponse = await fetch('/api/reservations', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + token
      },
      body: JSON.stringify({ id_depart: idDepart, nombre_personnes: nombrePersonnes })
    });
    const resultat = await reponse.json();

    if (reponse.status === 401) {
      localStorage.removeItem('token');
      window.location.href = 'connexion.html';
      return;
    }
    if (!reponse.ok) {
      zoneMessage.className = 'retour-formulaire erreur';
      zoneMessage.textContent = resultat.erreur || 'Une erreur est survenue.';
      bouton.disabled = false;
      return;
    }

    zoneMessage.className = 'retour-formulaire succes';
    zoneMessage.textContent = 'Réservation enregistrée ! Total : ' + formaterPrix(resultat.montant_total);
    setTimeout(() => {
    window.location.href = 'paiement.html?id=' + resultat.id_reservation;
    }, 1500);
  } catch (erreur) {
    console.error(erreur);
    zoneMessage.className = 'retour-formulaire erreur';
    zoneMessage.textContent = 'Impossible de contacter le serveur.';
    bouton.disabled = false;
  }
}

chargerCircuit();