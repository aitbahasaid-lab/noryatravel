const formulaire = document.querySelector('form');
const message = document.querySelector('#message');

function afficher(profil) {
  for (const cle of ['prenom', 'nom', 'email', 'telephone']) {
    document.getElementById(cle).value = profil[cle] ?? '';
  }
  localStorage.setItem('prenom', profil.prenom);
  message.textContent = 'Bonjour ' + profil.prenom + ' !';
  formulaire.hidden = false;
}

formulaire.addEventListener('submit', async event => {
  event.preventDefault();
  const bouton = formulaire.querySelector('button');
  const retour = formulaire.querySelector('output');
  bouton.disabled = true;
  retour.textContent = 'Enregistrement…';
  try {
    const donnees = Object.fromEntries(new FormData(formulaire));
    afficher(await requeteClient('/api/compte', 'PUT', donnees));
    retour.textContent = 'Modifications enregistrées.';
  } catch (erreur) {
    retour.textContent = erreur.message;
  } finally {
    bouton.disabled = false;
  }
});

requeteClient('/api/compte').then(afficher).catch(erreur => {
  message.textContent = erreur.message;
});
