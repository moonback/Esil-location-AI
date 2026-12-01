-- ESIL-LOCATION — demonstration catalog (categories, products, images).
-- Company settings stay empty on purpose: fill them in from /admin/parametres.
-- Photos: Unsplash (free licence), to be replaced by your own photos from the admin.

insert into public.categories (name, slug, description, image_url, sort_order) values
  ('Mobilier', 'mobilier', 'Canapés, fauteuils, mange-debout et bars pour habiller vos espaces.', 'https://images.unsplash.com/photo-1567016432779-094069958ea5?w=1200&q=80', 1),
  ('Tables et chaises', 'tables-et-chaises', 'Tables rondes, rectangulaires et chaises pour vos dîners et cérémonies.', 'https://images.unsplash.com/photo-1519225421980-715cb0215aed?w=1200&q=80', 2),
  ('Sonorisation', 'sonorisation', 'Enceintes, micros et tables de mixage pour une diffusion claire.', 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=1200&q=80', 3),
  ('Éclairage', 'eclairage', 'Projecteurs, guirlandes et effets pour créer l''ambiance.', 'https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?w=1200&q=80', 4),
  ('Chapiteaux et tentes', 'chapiteaux-et-tentes', 'Tentes pliantes, chapiteaux de réception et planchers.', 'https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?w=1200&q=80', 5),
  ('Vaisselle', 'vaisselle', 'Assiettes, verrerie et couverts pour un service soigné.', 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=1200&q=80', 6),
  ('Décoration', 'decoration', 'Arches, nappes, chandeliers et accessoires de décoration.', 'https://images.unsplash.com/photo-1469371670807-013ccf25f16a?w=1200&q=80', 7),
  ('Matériel de réception', 'materiel-de-reception', 'Chafing dishes, fontaines et froid pour le service traiteur.', 'https://images.unsplash.com/photo-1555244162-803834f70033?w=1200&q=80', 8);

with data (category_slug, name, slug, short_description, description, features, price, stock, featured, image) as (
  values
  -- Mobilier
  ('mobilier', 'Canapé lounge 3 places', 'canape-lounge-3-places',
   'Canapé tissu gris clair pour espaces lounge et VIP.',
   'Canapé trois places au design épuré, idéal pour créer un espace lounge confortable lors de vos soirées, salons et réceptions. Housse en tissu déperlant, pieds en bois naturel.',
   '[{"label":"Dimensions","value":"210 × 85 × 80 cm"},{"label":"Places","value":"3"},{"label":"Matière","value":"Tissu déperlant gris clair"}]',
   9000, 6, true, 'https://images.unsplash.com/photo-1567016432779-094069958ea5?w=1200&q=80'),
  ('mobilier', 'Fauteuil lounge bois', 'fauteuil-lounge-bois',
   'Fauteuil en bois massif au style scandinave.',
   'Fauteuil confortable en bois massif, parfait pour compléter un salon lounge ou un coin détente.',
   '[{"label":"Dimensions","value":"70 × 75 × 78 cm"},{"label":"Matière","value":"Bois massif"}]',
   3500, 12, false, 'https://images.unsplash.com/photo-1503602642458-232111445657?w=1200&q=80'),
  ('mobilier', 'Mange-debout housse blanche', 'mange-debout-housse-blanche',
   'Table haute avec housse stretch blanche.',
   'Table haute pliante livrée avec sa housse stretch blanche, indispensable pour vos cocktails et vins d''honneur.',
   '[{"label":"Hauteur","value":"110 cm"},{"label":"Plateau","value":"Ø 80 cm"},{"label":"Housse","value":"Stretch blanche incluse"}]',
   1500, 40, false, 'https://images.unsplash.com/photo-1556125574-d7f27ec36a06?w=1200&q=80'),
  ('mobilier', 'Comptoir bar lumineux', 'comptoir-bar-lumineux',
   'Bar LED multicolore télécommandé.',
   'Comptoir bar rétroéclairé LED, couleurs programmables par télécommande. Fonctionne sur batterie ou secteur.',
   '[{"label":"Dimensions","value":"120 × 55 × 110 cm"},{"label":"Éclairage","value":"LED RGB, 16 couleurs"},{"label":"Autonomie","value":"8 h"}]',
   12000, 4, true, 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=1200&q=80'),

  -- Tables et chaises
  ('tables-et-chaises', 'Table ronde 180 cm', 'table-ronde-180-cm',
   'Table ronde 10 personnes pour vos dîners.',
   'Table ronde pliante de 180 cm de diamètre, jusqu''à 10 convives. Plateau robuste, pieds acier.',
   '[{"label":"Diamètre","value":"180 cm"},{"label":"Convives","value":"10"},{"label":"Hauteur","value":"74 cm"}]',
   1200, 60, true, 'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=1200&q=80'),
  ('tables-et-chaises', 'Table rectangulaire 180 × 75 cm', 'table-rectangulaire-180-x-75',
   'Table polyvalente pour buffets et banquets.',
   'Table rectangulaire pliante de 180 × 75 cm, idéale pour buffets, tables d''honneur et banquets.',
   '[{"label":"Dimensions","value":"180 × 75 cm"},{"label":"Convives","value":"6 à 8"}]',
   900, 80, false, 'https://images.unsplash.com/photo-1478146059778-26028b07395a?w=1200&q=80'),
  ('tables-et-chaises', 'Chaise Napoléon III transparente', 'chaise-napoleon-iii-transparente',
   'Chaise élégante en polycarbonate.',
   'Chaise Napoléon III en polycarbonate transparent, empilable. Un classique des mariages et galas.',
   '[{"label":"Matière","value":"Polycarbonate"},{"label":"Empilable","value":"Oui"}]',
   350, 300, true, 'https://images.unsplash.com/photo-1519225421980-715cb0215aed?w=1200&q=80'),
  ('tables-et-chaises', 'Chaise pliante blanche', 'chaise-pliante-blanche',
   'Chaise pliante pour cérémonies et conférences.',
   'Chaise pliante blanche légère, rapide à installer pour vos cérémonies laïques et conférences.',
   '[{"label":"Matière","value":"Résine blanche"},{"label":"Poids","value":"4 kg"}]',
   150, 400, false, 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=1200&q=80'),

  -- Sonorisation
  ('sonorisation', 'Pack sono 2 × 500 W', 'pack-sono-2-x-500-w',
   'Deux enceintes actives et pieds.',
   'Pack de sonorisation composé de deux enceintes actives 500 W, pieds et câblage. Jusqu''à 150 personnes.',
   '[{"label":"Puissance","value":"2 × 500 W RMS"},{"label":"Capacité","value":"150 personnes"},{"label":"Inclus","value":"Pieds, câbles"}]',
   15000, 5, true, 'https://images.unsplash.com/photo-1533174072545-7a4b6ad7a6c3?w=1200&q=80'),
  ('sonorisation', 'Micro sans fil main', 'micro-sans-fil-main',
   'Micro HF pour discours et animations.',
   'Micro main sans fil UHF avec récepteur, portée 80 m. Idéal pour discours et animations.',
   '[{"label":"Type","value":"UHF"},{"label":"Portée","value":"80 m"},{"label":"Autonomie","value":"10 h"}]',
   2500, 10, false, 'https://images.unsplash.com/photo-1501281668745-f7f57925c3b4?w=1200&q=80'),
  ('sonorisation', 'Table de mixage 8 voies', 'table-de-mixage-8-voies',
   'Console compacte avec effets intégrés.',
   'Table de mixage 8 voies avec égaliseur 3 bandes et effets intégrés, connexion Bluetooth.',
   '[{"label":"Voies","value":"8"},{"label":"Connectique","value":"XLR, Jack, Bluetooth"}]',
   6000, 4, false, 'https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?w=1200&q=80'),

  -- Éclairage
  ('eclairage', 'Projecteur LED PAR', 'projecteur-led-par',
   'Projecteur RGBW pour mise en lumière.',
   'Projecteur LED PAR RGBW, pilotable DMX ou en mode autonome. Parfait pour éclairer murs, arches et scènes.',
   '[{"label":"Couleurs","value":"RGBW"},{"label":"Contrôle","value":"DMX / autonome"},{"label":"Puissance","value":"18 × 10 W"}]',
   1800, 30, false, 'https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?w=1200&q=80'),
  ('eclairage', 'Guirlande guinguette 20 m', 'guirlande-guinguette-20-m',
   'Guirlande d''ampoules blanc chaud.',
   'Guirlande guinguette de 20 m avec 30 ampoules LED blanc chaud, utilisable en extérieur.',
   '[{"label":"Longueur","value":"20 m"},{"label":"Ampoules","value":"30 LED blanc chaud"},{"label":"Usage","value":"Intérieur / extérieur IP44"}]',
   2500, 25, true, 'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=1200&q=80'),
  ('eclairage', 'Machine à fumée', 'machine-a-fumee',
   'Effet de fumée pour la piste de danse.',
   'Machine à fumée 900 W avec télécommande, liquide fourni pour une soirée.',
   '[{"label":"Puissance","value":"900 W"},{"label":"Inclus","value":"Télécommande, 1 L de liquide"}]',
   4000, 6, false, 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=1200&q=80'),

  -- Chapiteaux et tentes
  ('chapiteaux-et-tentes', 'Tente pliante 3 × 3 m', 'tente-pliante-3-x-3',
   'Barnum pliant blanc, montage rapide.',
   'Tente pliante 3 × 3 m en aluminium avec toile blanche, montage en quelques minutes.',
   '[{"label":"Surface","value":"9 m²"},{"label":"Structure","value":"Aluminium"},{"label":"Côtés","value":"4 bâches incluses"}]',
   9000, 10, false, 'https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?w=1200&q=80'),
  ('chapiteaux-et-tentes', 'Chapiteau réception 5 × 10 m', 'chapiteau-reception-5-x-10',
   'Chapiteau 50 m² pour 50 invités assis.',
   'Chapiteau de réception de 50 m², toile ignifugée M2, fenêtres cristal. Montage par nos équipes.',
   '[{"label":"Surface","value":"50 m²"},{"label":"Capacité","value":"50 personnes assises"},{"label":"Toile","value":"Ignifugée M2"}]',
   45000, 3, true, 'https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?w=1200&q=80'),
  ('chapiteaux-et-tentes', 'Plancher modulaire (le m²)', 'plancher-modulaire-m2',
   'Plancher pour sol stable sous chapiteau.',
   'Plancher modulaire en dalles composites, vendu au mètre carré, pour un sol stable et propre.',
   '[{"label":"Unité","value":"1 m²"},{"label":"Matière","value":"Composite"}]',
   800, 200, false, 'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=1200&q=80'),

  -- Vaisselle
  ('vaisselle', 'Assiette plate porcelaine', 'assiette-plate-porcelaine',
   'Assiette blanche 27 cm.',
   'Assiette plate en porcelaine blanche de 27 cm, livrée propre et emballée.',
   '[{"label":"Diamètre","value":"27 cm"},{"label":"Matière","value":"Porcelaine"}]',
   40, 1000, false, 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=1200&q=80'),
  ('vaisselle', 'Verre à vin cristallin', 'verre-a-vin-cristallin',
   'Verre à pied 35 cl.',
   'Verre à vin en verre cristallin 35 cl, livré en casiers de 25.',
   '[{"label":"Contenance","value":"35 cl"},{"label":"Conditionnement","value":"Casiers de 25"}]',
   30, 1500, false, 'https://images.unsplash.com/photo-1511795409834-ef04bbd61622?w=1200&q=80'),
  ('vaisselle', 'Ménagère 3 pièces', 'menagere-3-pieces',
   'Couteau, fourchette et cuillère inox.',
   'Ménagère trois pièces en inox 18/10 : couteau, fourchette et cuillère.',
   '[{"label":"Pièces","value":"3"},{"label":"Matière","value":"Inox 18/10"}]',
   60, 1000, false, 'https://images.unsplash.com/photo-1478146059778-26028b07395a?w=1200&q=80'),

  -- Décoration
  ('decoration', 'Arche de cérémonie', 'arche-de-ceremonie',
   'Arche métallique à fleurir.',
   'Arche de cérémonie en métal doré, à décorer de fleurs et de voilages.',
   '[{"label":"Dimensions","value":"240 × 150 cm"},{"label":"Finition","value":"Métal doré"}]',
   12000, 3, true, 'https://images.unsplash.com/photo-1469371670807-013ccf25f16a?w=1200&q=80'),
  ('decoration', 'Nappe ronde blanche', 'nappe-ronde-blanche',
   'Nappe Ø 320 cm pour table de 180 cm.',
   'Nappe ronde blanche en polyester infroissable, tombant au sol pour table de 180 cm.',
   '[{"label":"Diamètre","value":"320 cm"},{"label":"Matière","value":"Polyester infroissable"}]',
   600, 120, false, 'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=1200&q=80'),
  ('decoration', 'Chandelier 5 branches', 'chandelier-5-branches',
   'Centre de table élégant.',
   'Chandelier 5 branches en métal argenté, bougies LED fournies.',
   '[{"label":"Hauteur","value":"60 cm"},{"label":"Bougies","value":"LED incluses"}]',
   800, 40, false, 'https://images.unsplash.com/photo-1511795409834-ef04bbd61622?w=1200&q=80'),

  -- Matériel de réception
  ('materiel-de-reception', 'Chafing dish inox', 'chafing-dish-inox',
   'Maintien au chaud pour buffet.',
   'Chafing dish rectangulaire en inox 9 L, avec brûleurs à gel.',
   '[{"label":"Contenance","value":"9 L"},{"label":"Chauffe","value":"2 brûleurs à gel"}]',
   1800, 20, false, 'https://images.unsplash.com/photo-1555244162-803834f70033?w=1200&q=80'),
  ('materiel-de-reception', 'Fontaine à boissons 8 L', 'fontaine-a-boissons-8-l',
   'Distributeur en verre avec robinet.',
   'Fontaine à boissons en verre de 8 L avec robinet inox, pour jus et cocktails.',
   '[{"label":"Contenance","value":"8 L"},{"label":"Matière","value":"Verre et inox"}]',
   1500, 15, false, 'https://images.unsplash.com/photo-1555244162-803834f70033?w=1200&q=80'),
  ('materiel-de-reception', 'Réfrigérateur vitrine', 'refrigerateur-vitrine',
   'Vitrine réfrigérée 350 L.',
   'Réfrigérateur vitrine 350 L, idéal pour boissons et desserts.',
   '[{"label":"Volume","value":"350 L"},{"label":"Température","value":"+2 à +8 °C"}]',
   6000, 4, false, 'https://images.unsplash.com/photo-1555244162-803834f70033?w=1200&q=80')
),
inserted as (
  insert into public.products (category_id, name, slug, short_description, description, features, daily_price_cents, stock_quantity, is_featured)
  select c.id, d.name, d.slug, d.short_description, d.description, d.features::jsonb, d.price, d.stock, d.featured
    from data d
    join public.categories c on c.slug = d.category_slug
  returning id, slug, name
)
insert into public.product_images (product_id, url, alt, sort_order)
select i.id, d.image, i.name, 0
  from inserted i
  join data d on d.slug = i.slug;
