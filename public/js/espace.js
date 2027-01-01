async function requeteClient(url, method = 'GET', donnees) {
  const token = localStorage.getItem('token');
  const reponse = token && await fetch(url, {
    method,
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(donnees)
  });
  if (!reponse || reponse.status === 401) {
    localStorage.removeItem('token');
    localStorage.removeItem('prenom');
    location.replace('connexion.html?retour=' + location.pathname.split('/').pop());
    throw new Error('Connexion requise.');
  }
  const resultat = await reponse.json().catch(() => null);
  if (!reponse.ok || !resultat) throw new Error(resultat?.erreur || 'Service indisponible. Réessaie plus tard.');
  return resultat;
}
