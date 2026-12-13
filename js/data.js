// Contenu du site. Pour l'instant il est écrit ici ;
// à l'étape « base de données », il viendra de Supabase et sera modifiable depuis l'administration.
window.CDA_DATA = {
  formations: [
    {
      id: 'data-science',
      titre: 'Data Science',
      tag: 'Parcours 1 · recommandé pour débuter',
      outils: 'Python, pandas, Jupyter, matplotlib',
      description: "Découvrir l'analyse de données avec Python : lire un jeu de données, le nettoyer, l'explorer et en tirer des conclusions claires.",
      semaines: [
        'Découvrir la Data Science et Python',
        'Nettoyer et analyser des données',
        'Créer des graphiques et des visualisations',
        'Réaliser un projet pratique'
      ],
      projet: "analyser un jeu de données publiques sur l'agriculture ou l'économie du Congo et présenter les résultats dans un tableau de bord."
    },
    {
      id: 'business-intelligence',
      titre: 'Business Intelligence',
      tag: 'Parcours 2',
      outils: 'Excel, Power BI',
      description: "Transformer les chiffres d'une activité en tableaux de bord lisibles pour aider à décider : ventes, stocks, budgets.",
      semaines: [
        "Excel pour l'analyse : formules et tableaux croisés",
        'Préparer et relier des données',
        'Construire un tableau de bord Power BI',
        'Présenter des indicateurs à un décideur'
      ],
      projet: "concevoir le tableau de bord d'une petite entreprise congolaise (commerce, pharmacie, transport)."
    },
    {
      id: 'intelligence-artificielle',
      titre: 'Intelligence artificielle',
      tag: 'Parcours 3',
      outils: "IA générative, outils d'automatisation, Python",
      description: "Utiliser l'IA de façon professionnelle : rédiger, analyser, automatiser des tâches et créer un assistant simple.",
      semaines: [
        "Comprendre l'IA et ses limites",
        "Bien utiliser l'IA générative au travail",
        'Automatiser des tâches répétitives',
        'Créer un petit assistant intelligent'
      ],
      projet: "un assistant ou une automatisation qui répond à un besoin réel d'une association ou d'une entreprise locale."
    }
  ],

  projets: [
    { titre: 'Tableau de bord agricole', texte: 'Suivre les prix des produits vivriers sur les marchés de Brazzaville et Pointe-Noire.', icone: 'leaf' },
    { titre: "Observatoire de l'emploi des jeunes", texte: 'Analyser le chômage des jeunes à partir de données publiques.', icone: 'chart' },
    { titre: "Carte de l'accès à l'électricité", texte: 'Visualiser les zones où le solaire répondrait le mieux aux besoins.', icone: 'sun' },
    { titre: 'Gestion de stock pour pharmacies', texte: 'Un petit outil d\'analyse des ventes et des ruptures de stock.', icone: 'doc' }
  ],

  // Offres de stage, missions… (vide au départ)
  opportunites: []
};
