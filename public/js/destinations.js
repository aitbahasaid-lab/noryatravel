const liste = document.getElementById('liste-destinations');
const message = document.getElementById('message');

async function chargerDestinations() {
  message.textContent = 'Chargement...';

  try {
    const reponse = await fetch('/api/destinations');
    if (!reponse.ok) throw new Error('Réponse invalide du serveur');

    const destinations = await reponse.json();

    if (destinations.length === 0) {
      message.textContent = 'Aucune destination disponible pour le moment.';
      return;
    }

    message.textContent = '';
    destinations.forEach(afficherDestination);
  } catch (erreur) {
    console.error(erreur);
    message.textContent = 'Impossible de charger les destinations.';
  }
}

function afficherDestination(destination) {
  const carte = document.createElement('article');
  carte.className = 'carte';

  const bandeau = document.createElement('div');
  bandeau.className = 'carte-bandeau';

  const corps = document.createElement('div');
  corps.className = 'carte-corps';

  const titre = document.createElement('h2');
  titre.textContent = destination.nom;

  const lieu = document.createElement('p');
  lieu.className = 'duree';
  lieu.textContent = destination.ville + ', ' + destination.pays;

  const description = document.createElement('p');
  description.className = 'description';
  description.textContent = destination.description;

  corps.append(titre, lieu, description);
  carte.append(bandeau, corps);
  liste.appendChild(carte);
}

chargerDestinations();