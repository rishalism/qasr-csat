-- Catalog: outlets, QR codes, products and the default question set (local + production).

-- Outlets (trigger auto-creates a counter QR per outlet) ---------------------
insert into public.outlets (id, name, slug, city, address, phone) values
  ('0a1e0000-0000-4000-8000-000000000001', 'Qasar Laban Kochi', 'kochi', 'Kochi', 'MG Road, Ernakulam', '+91 484 401 2280'),
  ('0a1e0000-0000-4000-8000-000000000002', 'Qasar Laban Calicut', 'calicut', 'Calicut', 'Mavoor Road, Kozhikode', '+91 495 272 9914'),
  ('0a1e0000-0000-4000-8000-000000000003', 'Qasar Laban Malappuram', 'malappuram', 'Malappuram', 'Up Hill, Malappuram', '+91 483 273 6651');

-- Readable tokens for the counter QRs so local testing is easy
update public.qr_codes set token = 'kochi-counter' where outlet_id = '0a1e0000-0000-4000-8000-000000000001';
update public.qr_codes set token = 'calicut-counter' where outlet_id = '0a1e0000-0000-4000-8000-000000000002';
update public.qr_codes set token = 'mlp-counter' where outlet_id = '0a1e0000-0000-4000-8000-000000000003';

insert into public.qr_codes (outlet_id, placement, label, token) values
  ('0a1e0000-0000-4000-8000-000000000001', 'table', 'Table tents', 'kochi-table'),
  ('0a1e0000-0000-4000-8000-000000000001', 'takeaway', 'Takeaway box sticker', 'kochi-takeaway'),
  ('0a1e0000-0000-4000-8000-000000000001', 'delivery', 'Delivery bag insert', 'kochi-delivery'),
  ('0a1e0000-0000-4000-8000-000000000002', 'table', 'Table tents', 'calicut-table'),
  ('0a1e0000-0000-4000-8000-000000000002', 'takeaway', 'Takeaway box sticker', 'calicut-takeaway'),
  ('0a1e0000-0000-4000-8000-000000000003', 'table', 'Table tents', 'mlp-table'),
  ('0a1e0000-0000-4000-8000-000000000003', 'delivery', 'Delivery bag insert', 'mlp-delivery');

-- Products -----------------------------------------------------------------
insert into public.products (id, name, category, emoji, image_url, sort_order) values
  ('0b0d0000-0000-4000-8000-000000000001', '{"en":"Kunafa"}', 'Middle Eastern', '🍯', '/desserts/kunafa.jpg', 1),
  ('0b0d0000-0000-4000-8000-000000000002', '{"en":"Milk Cake"}', 'Laban', '🥛', '/desserts/milk-cake.jpg', 2),
  ('0b0d0000-0000-4000-8000-000000000003', '{"en":"Cheesecake"}', 'Cakes', '🍰', '/desserts/cheesecake.jpg', 3),
  ('0b0d0000-0000-4000-8000-000000000004', '{"en":"Chocolate Desserts"}', 'Chocolate', '🍫', '/desserts/chocolate.jpg', 4),
  ('0b0d0000-0000-4000-8000-000000000005', '{"en":"Ice Cream"}', 'Frozen', '🍨', '/desserts/ice-cream.jpg', 5),
  ('0b0d0000-0000-4000-8000-000000000006', '{"en":"Other Desserts"}', 'Other', '🍮', null, 6);

-- Questions ----------------------------------------------------------------
insert into public.questions (id, outlet_id, type, prompt, options, is_required, sort_order, rating_min, rating_max, show_if) values
  ('0c0e0000-0000-4000-8000-000000000001', null, 'emoji', '{"en":"How was the taste?"}',
   '[{"id":"heavenly","label":{"en":"Heavenly"},"emoji":"🤤","polarity":"pos","topic":"taste"},
     {"id":"yummy","label":{"en":"Yummy"},"emoji":"😋","polarity":"pos","topic":"taste"},
     {"id":"okay","label":{"en":"Okay"},"emoji":"🙂","topic":"taste"},
     {"id":"not_for_me","label":{"en":"Not for me"},"emoji":"😕","polarity":"neg","topic":"taste"}]',
   true, 10, 1, 5, null),
  ('0c0e0000-0000-4000-8000-000000000002', null, 'products', '{"en":"Which desserts did you try?"}',
   '[]', false, 20, 1, 5, null),
  ('0c0e0000-0000-4000-8000-000000000003', null, 'multi', '{"en":"What did you love the most?"}',
   '[{"id":"taste","label":{"en":"Taste"},"emoji":"😋","polarity":"pos","topic":"taste"},
     {"id":"freshness","label":{"en":"Freshness"},"emoji":"✨","polarity":"pos","topic":"freshness"},
     {"id":"staff","label":{"en":"Friendly staff"},"emoji":"🤝","polarity":"pos","topic":"staff"},
     {"id":"speed","label":{"en":"Quick service"},"emoji":"⚡","polarity":"pos","topic":"wait_time"},
     {"id":"ambience","label":{"en":"Ambience"},"emoji":"🛋️","polarity":"pos","topic":"ambience"},
     {"id":"value","label":{"en":"Value for money"},"emoji":"💰","polarity":"pos","topic":"price"},
     {"id":"packaging","label":{"en":"Packaging"},"emoji":"🎁","polarity":"pos","topic":"packaging"}]',
   false, 30, 4, 5, null),
  ('0c0e0000-0000-4000-8000-000000000004', null, 'multi', '{"en":"What went wrong?"}',
   '[{"id":"taste","label":{"en":"Taste"},"emoji":"😖","polarity":"neg","topic":"taste"},
     {"id":"too_sweet","label":{"en":"Too sweet"},"emoji":"🍬","polarity":"neg","topic":"sweetness"},
     {"id":"not_fresh","label":{"en":"Not fresh"},"emoji":"🥀","polarity":"neg","topic":"freshness"},
     {"id":"slow_service","label":{"en":"Slow service"},"emoji":"🐢","polarity":"neg","topic":"wait_time"},
     {"id":"staff","label":{"en":"Staff behaviour"},"emoji":"😐","polarity":"neg","topic":"staff"},
     {"id":"price","label":{"en":"Too pricey"},"emoji":"💸","polarity":"neg","topic":"price"},
     {"id":"portion","label":{"en":"Small portion"},"emoji":"🤏","polarity":"neg","topic":"portion"},
     {"id":"cleanliness","label":{"en":"Cleanliness"},"emoji":"🧽","polarity":"neg","topic":"cleanliness"},
     {"id":"packaging","label":{"en":"Packaging"},"emoji":"📦","polarity":"neg","topic":"packaging"}]',
   true, 30, 1, 3, null),
  ('0c0e0000-0000-4000-8000-000000000005', null, 'single', '{"en":"How long did you wait?"}',
   '[{"id":"lt5","label":{"en":"Under 5 min"}},
     {"id":"5to10","label":{"en":"5 to 10 min"}},
     {"id":"10to20","label":{"en":"10 to 20 min"}},
     {"id":"gt20","label":{"en":"Over 20 min"}}]',
   false, 35, 1, 3,
   '{"question_id":"0c0e0000-0000-4000-8000-000000000004","op":"includes","value":"slow_service"}'),
  ('0c0e0000-0000-4000-8000-000000000006', null, 'yes_no', '{"en":"Would you visit us again?"}',
   '[]', false, 40, 1, 5, null),
  ('0c0e0000-0000-4000-8000-000000000007', null, 'long_text', '{"en":"Anything else you would like to tell us?"}',
   '[{"id":"s1","label":{"en":"Loved it, will be back!"}},
     {"id":"s2","label":{"en":"Please add more seating"}},
     {"id":"s3","label":{"en":"Try a less sweet option"}}]',
   false, 90, 1, 5, null),
  ('0c0e0000-0000-4000-8000-000000000008', '0a1e0000-0000-4000-8000-000000000001', 'emoji',
   '{"en":"How crunchy was the Kunafa?"}',
   '[{"id":"perfect","label":{"en":"Perfect crunch"},"emoji":"🤌","polarity":"pos","topic":"taste"},
     {"id":"soft","label":{"en":"A bit soft"},"emoji":"🫠","polarity":"neg","topic":"freshness"},
     {"id":"soggy","label":{"en":"Soggy"},"emoji":"😬","polarity":"neg","topic":"freshness"}]',
   false, 25, 1, 5,
   '{"question_id":"0c0e0000-0000-4000-8000-000000000002","op":"includes","value":"0b0d0000-0000-4000-8000-000000000001"}');

