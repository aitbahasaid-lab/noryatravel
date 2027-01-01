const retour = document.getElementById('retour');

function afficherRetour(texte, succes) {
  retour.textContent = texte;
  retour.className = 'retour-formulaire ' + (succes ? 'succes' : 'erreur');
}

async function envoyer(url, donnees) {
  const reponse = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(donnees)
  });
  const resultat = await reponse.json();
  return { ok: reponse.ok, resultat };
}

// ----- Inscription -----
const formInscription = document.getElementById('form-inscription');
if (formInscription) {
  formInscription.addEventListener('submit', async (e) => {
    e.preventDefault();

    const donnees = {
      nom: document.getElementById('nom').value.trim(),
      prenom: document.getElementById('prenom').value.trim(),
      email: document.getElementById('email').value.trim(),
      telephone: document.getElementById('telephone').value.trim(),
      mot_de_passe: document.getElementById('mot_de_passe').value
    };

    if (!donnees.nom || !donnees.prenom || !donnees.email || donnees.mot_de_passe.length < 8) {
      afficherRetour('Remplis les champs obligatoires (mot de passe : 8 caractères minimum).', false);
      return;
    }

    try {
      const { ok, resultat } = await envoyer('/api/inscription', donnees);
      if (!ok) {
        afficherRetour(resultat.erreur || 'Une erreur est survenue.', false);
        return;
      }
      afficherRetour('Compte créé ! Redirection vers la connexion...', true);
      setTimeout(() => { window.location.href = 'connexion.html'; }, 1500);
    } catch (erreur) {
      console.error(erreur);
      afficherRetour('Impossible de contacter le serveur.', false);
    }
  });
}

// ----- Connexion -----
const formConnexion = document.getElementById('form-connexion');
if (formConnexion) {
  formConnexion.addEventListener('submit', async (e) => {
    e.preventDefault();

    const donnees = {
      email: document.getElementById('email').value.trim(),
      mot_de_passe: document.getElementById('mot_de_passe').value
    };

    if (!donnees.email || !donnees.mot_de_passe) {
      afficherRetour('Remplis tous les champs.', false);
      return;
    }

    try {
      const { ok, resultat } = await envoyer('/api/connexion', donnees);
      if (!ok) {
        afficherRetour(resultat.erreur || 'Une erreur est survenue.', false);
        return;
      }
      // On garde le jeton pour les prochaines requêtes (réservation)
      localStorage.setItem('token', resultat.token);
      localStorage.setItem('prenom', resultat.prenom);
      localStorage.setItem('role', resultat.role);
      if (resultat.role === 'admin') {
        window.location.href = '/admin/';
        return;
      }
      const retour = new URLSearchParams(location.search).get('retour');
      window.location.href = ['compte.html', 'mes-reservations.html'].includes(retour) ? retour : 'circuits.html';
    } catch (erreur) {
      console.error(erreur);
      afficherRetour('Impossible de contacter le serveur.', false);
    }
  });
}
