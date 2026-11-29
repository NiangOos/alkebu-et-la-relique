// The nine kingdoms after the Lebu country, in the order of the journey: from the Sine down to Casamance,
// up through the hills of the south-east and back to the river with the Fouta-Toro.
// Each one has its own trial (trials.js), drawn from what that land is known for.
// Every line is [speaker, text], like the other dialogs. These facts still need a historian's check,
// like the rest of the game.

const GRIOT = "Le griot de la relique";

export const KINGDOMS = {
	// ---------- The Sine (Fatick): the laamb, Serer wrestling ----------
	fatick: {
		trial: "lutte",
		speaker: "Le champion de lutte",
		title: "Le combat du Sine",
		tip: "Garde l'équilibre du champion quand l'adversaire pousse. Quand le cercle doré se referme sur lui, attaque : trois prises et il touche le sable.",
		intro: [
			["Alkebu", "Un lutteur de pierre, les bras ouverts, comme s'il attendait son adversaire."],
			[GRIOT, "Nous sommes dans le Sine, au pays des Sérères. Ici, la lutte, le laamb, est bien plus qu'un sport : c'est une fête et une tradition."],
			[GRIOT, "Avant le combat, les tambours chantent. Puis les deux lutteurs s'empoignent, et le premier qui touche le sable a perdu."],
			[GRIOT, "Aide le champion : garde son équilibre, et attaque quand l'adversaire s'ouvre. Mais si tu tombes trois fois, il se rendort."],
			["Alkebu", "Que les tambours parlent !"],
		],
		retry: [3],
		story: [
			["Le champion de lutte", "Quel combat ! Merci, petite. Le sable du Sine se souvient de moi."],
			["Le champion de lutte", "Dans le Sine, les jeunes luttaient après les récoltes, de village en village. Le vainqueur rentrait chez lui en héros."],
			["Le champion de lutte", "Le royaume était gouverné par un roi, le bour Sine, depuis sa capitale, Diakhao."],
			["Le champion de lutte", "Aujourd'hui, la lutte est le sport le plus populaire du Sénégal. Les grands combats remplissent les stades."],
			["Le champion de lutte", "Et sur notre côte, à Joal, est né Léopold Sédar Senghor. Le Sine a donné au pays son premier président."],
			["Alkebu", "Le Sine a de la force à revendre !"],
		],
		lose: [
			["Le champion de lutte", "Trois fois dans le sable... Je sens la pierre qui revient."],
			["Le champion de lutte", "Un vrai lutteur se relève toujours. Reviens, petite."],
		],
		again: [["Le champion de lutte", "L'arène t'attendra toujours ici, Alkebu."]],
	},

	// ---------- The Saloum (Kaolack): the salt basins ----------
	kaolack: {
		trial: "sel",
		speaker: "La récolteuse de sel",
		title: "Les bassins du Saloum",
		tip: "Ouvre le canal d'un bassin pour le remplir d'eau salée. Le soleil la sèche : récolte quand le sel est blanc, ni avant, ni trop tard. Huit sacs avant le coucher du soleil.",
		intro: [
			["Alkebu", "Une femme de pierre, une bassine sur la tête... et tout autour, du sel qui brille."],
			[GRIOT, "Nous sommes au Saloum. Ici, on récolte le sel depuis toujours, dans les marais au bord du fleuve."],
			["La récolteuse de sel", "Petite, on remplit les bassins d'eau salée, et le soleil fait le reste. Mais il faut récolter au bon moment."],
			["La récolteuse de sel", "Trop tôt, ce n'est que de l'eau. Trop tard, le sel durcit et noircit. Aide-moi à remplir huit sacs avant la nuit."],
		],
		retry: [3],
		story: [
			["La récolteuse de sel", "Huit sacs ! Le sel brille, et ma mémoire avec lui. Merci, petite."],
			["La récolteuse de sel", "Le Saloum était un royaume puissant, gouverné par le bour Saloum depuis Kahone. Son sel partait loin vers l'intérieur des terres."],
			["La récolteuse de sel", "Aujourd'hui encore, des femmes récoltent le sel à la main, dans les marais autour de Kaolack et dans le delta."],
			["La récolteuse de sel", "Le delta du Saloum, avec ses bolongs, ses mangroves et ses îles de coquillages, est au patrimoine mondial depuis 2011."],
			["Alkebu", "Je ne regarderai plus jamais une pincée de sel de la même façon."],
		],
		lose: [
			["La récolteuse de sel", "La nuit tombe et les sacs sont vides... ma mémoire repart avec la marée."],
			["La récolteuse de sel", "Reviens quand tu veux, petite. Le soleil se lève tous les jours."],
		],
		again: [["La récolteuse de sel", "Le sel du Saloum te salue, Alkebu."]],
	},

	// ---------- The Ndoukoumane (Kaffrine): the stone circles of Wanar ----------
	kaffrine: {
		trial: "pierres",
		speaker: "La gardienne des pierres",
		title: "Le chant des pierres de Wanar",
		tip: "Écoute les pierres chanter, puis touche-les dans le même ordre. Le chant s'allonge à chaque fois. Trois erreurs, et les pierres se taisent.",
		intro: [
			["Alkebu", "Des pierres debout, en cercle... Qui les a dressées ici ?"],
			[GRIOT, "Ce sont les cercles de pierres de Wanar, dans le Ndoukoumane. Ils sont là depuis des siècles, parfois plus de mille ans."],
			["La gardienne des pierres", "On dit que ces pierres gardent la voix des anciens. Celle-là, en forme de lyre, est la plus mystérieuse."],
			["La gardienne des pierres", "Écoute leur chant et répète-le, petite. Si tu le chantes jusqu'au bout, les pierres se réveillent."],
		],
		retry: [3],
		story: [
			["La gardienne des pierres", "Les pierres se souviennent, et moi aussi. Merci, Alkebu."],
			["La gardienne des pierres", "Ces cercles de latérite ont été dressés par des peuples très anciens, entre le troisième siècle avant notre ère et le seizième siècle. Ils honoraient leurs morts."],
			["La gardienne des pierres", "On en compte plus d'un millier le long du fleuve Gambie, au Sénégal et en Gambie. Ils sont au patrimoine mondial depuis 2006."],
			["La gardienne des pierres", "Personne ne sait tout de ceux qui les ont dressés. C'est pour cela qu'il faut les protéger : elles parlent encore."],
			["Alkebu", "Des pierres qui chantent... Je les écouterai."],
		],
		lose: [
			["La gardienne des pierres", "Le chant s'est brisé... les pierres se taisent de nouveau."],
			["La gardienne des pierres", "Elles t'attendront. Elles ont l'habitude."],
		],
		again: [["La gardienne des pierres", "Les cercles veillent. Merci d'être passée, petite."]],
	},

	// ---------- The Kasa (Ziguinchor): Aline Sitoé Diatta, the rice and the dikes ----------
	ziguinchor: {
		trial: "digues",
		speaker: "Aline Sitoé Diatta",
		title: "Les digues du Kasa",
		tip: "La marée salée monte du bolong. Pose les digues de terre pour fermer les passages entre les palétuviers. Garde au moins douze rizières douces.",
		intro: [
			["Alkebu", "Une jeune femme de pierre, au milieu des rizières."],
			[GRIOT, "Nous sommes en Casamance, au pays du Kasa. Cette femme, c'est Aline Sitoé Diatta, qui a défendu le riz de son peuple."],
			[GRIOT, "Ici, les Diolas cultivent le riz depuis des siècles. Leurs digues de terre gardent l'eau douce de la pluie et arrêtent l'eau salée de la mer."],
			[GRIOT, "La marée monte ! Pose les digues aux bons endroits, avant que le sel n'entre dans les rizières."],
			["Alkebu", "Pas une goutte de sel dans le riz !"],
		],
		retry: [3],
		story: [
			["Aline Sitoé Diatta", "Les rizières respirent de nouveau. Merci, Alkebu."],
			["Aline Sitoé Diatta", "Je suis Aline Sitoé Diatta, née à Kabrousse vers 1920. Pendant la guerre, on voulait prendre notre riz et nos bêtes. J'ai dit à mon peuple de les garder."],
			["Aline Sitoé Diatta", "On m'a arrêtée en 1943 et envoyée loin, à Tombouctou. Mais ma parole est restée en Casamance."],
			["Aline Sitoé Diatta", "Aujourd'hui, le bateau qui relie Dakar à Ziguinchor porte mon nom, comme des écoles et un stade."],
			["Aline Sitoé Diatta", "Prends soin de la terre qui te nourrit, petite. C'est aussi une façon d'être libre."],
			["Alkebu", "Je m'en souviendrai, Aline Sitoé."],
		],
		lose: [
			["Aline Sitoé Diatta", "Le sel a pris les rizières... la pierre me reprend."],
			["Aline Sitoé Diatta", "Reviens. Les rizières savent attendre la prochaine pluie."],
		],
		again: [["Aline Sitoé Diatta", "Le Kasa te salue, Alkebu. Garde ton courage."]],
	},

	// ---------- The Kaabu (Sédhiou): the jali and his kora ----------
	sedhiou: {
		trial: "kora",
		speaker: "Le jali du Kaabu",
		title: "La kora du jali",
		tip: "Le jali joue sa corde, puis la tienne répond. Fais glisser l'anneau de cuir jusqu'à ce que les deux notes se confondent et que le battement s'arrête. Cinq cordes.",
		intro: [
			["Alkebu", "Un musicien de pierre... il tient un grand instrument à cordes."],
			[GRIOT, "C'est un jali, un griot mandingue, avec sa kora. Nous sommes au Kaabu, un grand royaume mandingue."],
			[GRIOT, "Sa kora s'est désaccordée pendant son long sommeil. On l'accorde en faisant glisser des anneaux de cuir le long du manche."],
			[GRIOT, "Écoute bien : quand deux notes sont presque pareilles, elles battent ensemble. Quand elles sont justes, le battement s'arrête."],
			["Alkebu", "J'ouvre grand les oreilles."],
		],
		retry: [3],
		story: [
			["Le jali du Kaabu", "Ma kora chante de nouveau ! Écoute, petite, je vais te raconter le Kaabu."],
			["Le jali du Kaabu", "On dit que le Kaabu est né au treizième siècle, quand Tiramakhan Traoré, un général de Soundiata Keïta, est venu vers l'ouest."],
			["Le jali du Kaabu", "Pendant des siècles, ses rois, les mansas, ont régné depuis Kansala, de la Gambie jusqu'à l'actuelle Guinée-Bissau."],
			["Le jali du Kaabu", "La kora a vingt et une cordes. Le jali en joue avec les pouces et les index, et chante l'histoire des familles par-dessus."],
			["Le jali du Kaabu", "Une histoire chantée ne meurt jamais, tant qu'il reste quelqu'un pour l'écouter."],
			["Alkebu", "Alors je l'écouterai, et je la raconterai."],
		],
		lose: [
			["Le jali du Kaabu", "Le chant a commencé sans nous... ma kora se tait."],
			["Le jali du Kaabu", "Une oreille s'entraîne, petite. Reviens."],
		],
		again: [["Le jali du Kaabu", "Reviens écouter la kora quand tu veux."]],
	},

	// ---------- The Fouladou (Kolda): Moussa Molo Baldé and the Fulani herd ----------
	kolda: {
		trial: "troupeau",
		speaker: "Moussa Molo Baldé",
		title: "Le troupeau du Fouladou",
		tip: "Les zébus fuient le berger. Place-toi derrière eux pour les pousser vers l'entrée de l'enclos d'épines. Tout le troupeau avant la nuit.",
		intro: [
			["Alkebu", "Un roi de pierre... et tout autour, des vaches aux grandes cornes qui se sont dispersées."],
			[GRIOT, "Nous sommes au Fouladou, le pays des Peuls de Haute-Casamance. Ce roi, c'est Moussa Molo Baldé."],
			[GRIOT, "Chez les Peuls, le troupeau est une richesse et une fierté. Le soir, le berger le ramène dans l'enclos d'épines."],
			[GRIOT, "Prends le bâton du berger. Les bêtes s'écartent de toi : pousse-les doucement vers l'entrée de l'enclos."],
			["Alkebu", "Allez, on rentre !"],
		],
		retry: [3],
		story: [
			["Moussa Molo Baldé", "Tout le troupeau est rentré ! Merci, petite, tu m'as tiré de mon sommeil."],
			["Moussa Molo Baldé", "Je suis Moussa Molo Baldé. Mon père, Alfa Molo, a fondé le royaume du Fouladou au dix-neuvième siècle, après la chute du Kaabu."],
			["Moussa Molo Baldé", "J'ai régné après lui, autour de Kolda. J'ai tenu tête aux Français et aux Anglais, puis je suis parti en exil en Gambie en 1903."],
			["Moussa Molo Baldé", "Le pulaar, notre langue, se parle dans toute l'Afrique de l'Ouest, partout où les Peuls ont mené leurs troupeaux."],
			["Moussa Molo Baldé", "Où que tu ailles, garde ta langue et tes racines avec toi."],
			["Alkebu", "Je les garderai."],
		],
		lose: [
			["Moussa Molo Baldé", "La nuit tombe et le troupeau est encore dehors... je me rendors."],
			["Moussa Molo Baldé", "Un bon berger a de la patience. Reviens, petite."],
		],
		again: [["Moussa Molo Baldé", "Le Fouladou te salue, Alkebu."]],
	},

	// ---------- The Bambouk (Kédougou): gold, hills and the Bedik villages ----------
	kedougou: {
		trial: "or",
		speaker: "L'ancienne du village bédik",
		title: "L'or du Bambouk",
		tip: "Fais tourner l'eau dans la calebasse : le sable léger part par-dessus le bord, l'or lourd reste au fond. Trop vite, l'or s'envole aussi. Trois calebasses.",
		intro: [
			["Alkebu", "Une vieille femme de pierre au bord d'une rivière... et des collines partout autour !"],
			[GRIOT, "Nous sommes dans le Bambouk, au sud-est du Sénégal. Ici vivent les Bédiks, les Bassaris et les Peuls."],
			["L'ancienne du village bédik", "Le Bambouk est le pays de l'or. Depuis des siècles, on le cherche dans les rivières avec une calebasse."],
			["L'ancienne du village bédik", "Fais tourner l'eau, petite. Pas trop doucement, pas trop fort : le sable doit partir, et l'or rester."],
		],
		retry: [3],
		story: [
			["L'ancienne du village bédik", "De l'or au fond de la calebasse ! Mes souvenirs brillent comme lui. Merci, petite."],
			["L'ancienne du village bédik", "L'or du Bambouk a fait la richesse des empires du Ghana et du Mali. Les marchands venaient de très loin pour lui."],
			["L'ancienne du village bédik", "Chez les Bédiks et les Bassaris, les fêtes d'initiation font grandir les jeunes. Les masques dansent, et tout le village chante."],
			["L'ancienne du village bédik", "Nos collines, nos villages et nos fêtes sont au patrimoine mondial depuis 2012. Mais c'est à nous de les faire vivre."],
			["Alkebu", "Je ne savais pas que le Sénégal avait des collines et de l'or !"],
		],
		lose: [
			["L'ancienne du village bédik", "L'or est reparti avec la rivière... mes souvenirs aussi."],
			["L'ancienne du village bédik", "Reviens, petite. L'or ne s'en va pas bien loin."],
		],
		again: [["L'ancienne du village bédik", "Les masques dansent pour toi, Alkebu."]],
	},

	// ---------- The Boundou (Tambacounda): the Niokolo-Koba ----------
	tamba: {
		trial: "photo",
		speaker: "Le garde du Niokolo-Koba",
		title: "Les animaux du Niokolo-Koba",
		tip: "Le garde te demande un animal. Attends qu'il sorte des herbes, cadre-le doucement, et prends la photo. Bouger trop vite les fait fuir. Cinq photos.",
		intro: [
			["Alkebu", "Un homme de pierre en uniforme, avec un appareil photo autour du cou."],
			[GRIOT, "C'est un garde du parc du Niokolo-Koba, le plus grand parc national du Sénégal. Nous sommes au Boundou, autour de Tambacounda."],
			["Le garde du Niokolo-Koba", "Petite ! Je dois recenser les animaux du parc, mais j'ai tout oublié. Aide-moi à les photographier."],
			["Le garde du Niokolo-Koba", "Ils se cachent dans les hautes herbes. Sois patiente, et bouge doucement : un geste brusque, et ils s'enfuient."],
		],
		retry: [3],
		story: [
			["Le garde du Niokolo-Koba", "Cinq belles photos ! Je me souviens de tout. Merci, petite exploratrice."],
			["Le garde du Niokolo-Koba", "Le Niokolo-Koba est au patrimoine mondial depuis 1981. Le fleuve Gambie le traverse."],
			["Le garde du Niokolo-Koba", "Il protège des lions, des chimpanzés, des hippopotames et l'élan de Derby, la plus grande antilope du monde."],
			["Le garde du Niokolo-Koba", "Le Boundou, lui, a été fondé par Malick Sy à la fin du dix-septième siècle. Ses almamys régnaient entre le fleuve Sénégal et la Falémé."],
			["Alkebu", "Je reviendrai voir les élans, promis."],
		],
		lose: [
			["Le garde du Niokolo-Koba", "Plus de pellicule... les traces s'effacent."],
			["Le garde du Niokolo-Koba", "Reviens quand tu veux, le parc ne bouge pas."],
		],
		again: [["Le garde du Niokolo-Koba", "Le parc veille. Bonne route, Alkebu."]],
	},

	// ---------- The Fouta-Toro (Matam): Thierno Souleymane Baal and the walo, the last kingdom ----------
	matam: {
		trial: "walo",
		speaker: "Thierno Souleymane Baal",
		title: "Semer au walo",
		tip: "Le fleuve se retire et découvre les champs. Sème quand la terre sort de l'eau, encore humide : pas dans la boue trop molle, pas dans la terre sèche. Six champs.",
		intro: [
			["Alkebu", "Un homme de pierre, un livre à la main, au bord du grand fleuve."],
			[GRIOT, "Nous voici au Fouta-Toro, le long du fleuve Sénégal. C'est le dernier royaume endormi de la relique."],
			[GRIOT, "Cet homme, c'est Thierno Souleymane Baal. Il a changé la façon dont on gouvernait le Fouta."],
			["Thierno Souleymane Baal", "Ici, on sème le walo : les terres que la crue a noyées. Quand le fleuve se retire, il laisse une terre humide et riche."],
			["Thierno Souleymane Baal", "Mais il faut semer au bon moment. Trop tôt, la graine pourrit. Trop tard, la terre est sèche. Montre-moi, petite."],
		],
		retry: [4],
		story: [
			["Thierno Souleymane Baal", "Le sorgho pousse sur le walo. Le fleuve chante de nouveau. Merci, Alkebu."],
			["Thierno Souleymane Baal", "Je suis Thierno Souleymane Baal. Au dix-huitième siècle, j'ai mené le mouvement qui a changé le pouvoir au Fouta-Toro."],
			["Thierno Souleymane Baal", "Je disais : choisissez un chef savant et juste. S'il s'enrichit au lieu de vous servir, remplacez-le."],
			["Thierno Souleymane Baal", "En 1776, le Fouta-Toro a choisi son premier almamy. Le pouvoir devait servir le peuple, et non l'inverse."],
			["Thierno Souleymane Baal", "Tu as réveillé les quatorze royaumes, petite. Maintenant, c'est toi qui portes leur mémoire."],
			["Alkebu", "Je connais mon histoire, maintenant. Et je vais la raconter."],
		],
		lose: [
			["Thierno Souleymane Baal", "Trop de graines perdues... le fleuve se tait."],
			["Thierno Souleymane Baal", "Le savoir demande de la patience. La crue reviendra, reviens aussi."],
		],
		again: [["Thierno Souleymane Baal", "Porte la mémoire des quatorze royaumes, Alkebu."]],
	},
};
