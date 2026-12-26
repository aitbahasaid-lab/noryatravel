const liste = document.getElementById('liste-circuits');
const message = document.getElementById('message');

async function chargerCircuits() {
    message.textContent = 'Chargement...';

    try {
        const reponse = await fetch('/api/circuits');
        if (!reponse.ok) throw new Error('Réponse invalide du serveur');

        const circuits = await reponse.json();

        if (circuits.length === 0) {
        message.textContent = 'Aucun circuit disponible pour le moment.';
        return;
        }

        message.textContent = '';
        circuits.forEach(afficherCircuit);
    } catch (erreur) {
        console.error(erreur);
        message.textContent = 'Impossible de charger les circuits. Réessaie plus tard.';
    }
    }

    function afficherCircuit(circuit) {
    const carte = document.createElement('article');
    carte.className = 'carte';

    const bandeau = document.createElement('div');
    bandeau.className = 'carte-bandeau';

    const corps = document.createElement('div');
    corps.className = 'carte-corps';

    const titre = document.createElement('h2');
    titre.textContent = circuit.titre;

    const duree = document.createElement('p');
    duree.className = 'duree';
    duree.textContent = circuit.duree + ' jours';

    const description = document.createElement('p');
    description.className = 'description';
    description.textContent = circuit.description;

    const prix = document.createElement('p');
    prix.className = 'prix';
    prix.textContent = 'À partir de ' + Number(circuit.prix_base).toLocaleString('fr-FR') + ' MAD';

    const lien = document.createElement('a');
    lien.className = 'bouton';
    lien.href = 'circuit.html?id=' + circuit.id_circuit;
    lien.textContent = 'Voir le détail';

    corps.append(titre, duree, description, prix, lien);
    carte.append(bandeau, corps);
    liste.appendChild(carte);
}

chargerCircuits();