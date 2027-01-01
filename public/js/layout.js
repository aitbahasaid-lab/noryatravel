// Construit le header (barre de navigation) et le footer de toutes les pages.
// Pour modifier le menu, il suffit de changer ce fichier.
(function () {
  const liens = [
    { fichier: 'index.html', texte: 'Accueil', aussi: [''] },
    { fichier: 'destinations.html', texte: 'Destinations', aussi: [] },
    { fichier: 'circuits.html', texte: 'Circuits', aussi: ['circuit.html'] },
    { fichier: 'a-propos.html', texte: 'À propos', aussi: [] },
    { fichier: 'contact.html', texte: 'Contact', aussi: [] }
  ];

  const pageCourante = window.location.pathname.split('/').pop();

  function creerLien(href, texte, actif) {
    const a = document.createElement('a');
    a.href = href;
    a.textContent = texte;
    if (actif) a.className = 'active';
    return a;
  }

  // ----- Header -----
  const entete = document.getElementById('entete');
  if (entete) {
    entete.className = 'site-header';

    const logo = document.createElement('a');
    logo.className = 'logo';
    logo.href = 'index.html';
    logo.append('norya');
    const spanLogo = document.createElement('span');
    spanLogo.textContent = 'travel';
    logo.appendChild(spanLogo);

    const nav = document.createElement('nav');
    nav.setAttribute('aria-label', 'Navigation principale');

    liens.forEach((lien) => {
      const actif = pageCourante === lien.fichier || lien.aussi.includes(pageCourante);
      nav.appendChild(creerLien(lien.fichier, lien.texte, actif));
    });

    // Zone compte : connexion ou réservations/déconnexion
    const compte = document.createElement('span');
    compte.className = 'nav-compte';

    if (localStorage.getItem('token')) {
      if (localStorage.getItem('role') === 'admin') {
        compte.appendChild(creerLien('/admin/', 'Administration', false));
      }
      compte.appendChild(
        creerLien('mes-reservations.html', 'Mes réservations', pageCourante === 'mes-reservations.html'));

      compte.appendChild(creerLien('compte.html', 'Mon compte', pageCourante === 'compte.html'));

      const deconnexion = document.createElement('a');
      deconnexion.href = '#';
      deconnexion.className = 'bouton-compte';
      deconnexion.textContent = 'Déconnexion';
      deconnexion.addEventListener('click', (e) => {
        e.preventDefault();
        localStorage.removeItem('token');
        localStorage.removeItem('prenom');
        localStorage.removeItem('role');
        window.location.href = 'index.html';
      });
      compte.appendChild(deconnexion);
    } else {
      const connexion = creerLien('connexion.html', 'Connexion', false);
      connexion.className = 'bouton-compte';
      compte.appendChild(connexion);
    }

    nav.appendChild(compte);
    entete.append(logo, nav);
  }

  // ----- Footer -----
  const pied = document.getElementById('pied');
  if (pied) {
    pied.className = 'site-footer';
    const p = document.createElement('p');
    p.textContent = '© 2026 noryatravel – Projet de développement web';
    pied.appendChild(p);
  }
})();
