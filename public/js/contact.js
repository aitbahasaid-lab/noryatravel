const formulaire = document.getElementById('formulaire');
const retour = document.getElementById('retour');
const bouton = document.getElementById('bouton-envoi');

function afficherRetour(texte, succes) {
    retour.textContent = texte;
    retour.className = 'retour-formulaire ' + (succes ? 'succes' : 'erreur');
}

formulaire.addEventListener('submit', async (evenement) => {
    evenement.preventDefault(); // empêche le rechargement de la page

    const donnees = {
        nom: document.getElementById('nom').value.trim(),
        email: document.getElementById('email').value.trim(),
        sujet: document.getElementById('sujet').value.trim(),
        message: document.getElementById('message-texte').value.trim()
    };

    // Validation côté navigateur
    if (!donnees.nom || !donnees.email || !donnees.sujet || !donnees.message) {
        afficherRetour('Merci de remplir tous les champs.', false);
        return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(donnees.email)) {
        afficherRetour('Adresse email invalide.', false);
        return;
    }

    bouton.disabled = true;
    afficherRetour('Envoi en cours...', true);

    try {
        const reponse = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(donnees)
        });
        const resultat = await reponse.json();

        if (!reponse.ok) {
        afficherRetour(resultat.erreur || 'Une erreur est survenue.', false);
        } else {
        afficherRetour('Merci ! Ton message a bien été envoyé.', true);
        formulaire.reset();
        }
    } catch (erreur) {
        console.error(erreur);
        afficherRetour('Impossible de contacter le serveur.', false);
    } finally {
        bouton.disabled = false;
    }
});