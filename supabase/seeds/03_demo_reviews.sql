-- Demo customers and ~430 reviews over the last 90 days (local + production, by request).
-- Sample customers + 90 days of reviews ---------------------------------------
do $$
declare
  firsts text[] := array['Fathima','Anand','Muhammed','Aysha','Arjun','Nidhin','Sreelakshmi','Ameen','Hiba','Jithin',
                         'Anjali','Rizwan','Shahana','Vishnu','Neha','Faris','Gopika','Abhinav','Nasrin','Sanjay',
                         'Haritha','Irfan','Diya','Adil','Keerthana','Akhil','Lubna','Rahul','Sneha','Najeeb',
                         'Ashik','Meera','Shibili','Rinsha','Joel','Nourin','Fidha','Hrithik','Safa','Aravind'];
  lasts text[] := array['Rahman','Krishnan','Menon','Nair','Thomas','Joseph','Varghese','Ali','K','P',
                        'Ahammed','Babu','Suresh','Antony','Hameed','Mohan','Raj','Sherin','Prasad','Kunjumon'];
  outlet_ids uuid[] := array['0a1e0000-0000-4000-8000-000000000001','0a1e0000-0000-4000-8000-000000000002','0a1e0000-0000-4000-8000-000000000003']::uuid[];
  -- weighted rating pools per outlet (Kochi strongest, Malappuram needs work)
  pools int[][] := array[
    array[5,5,5,5,5,5,4,4,4,4,5,2,5,4,3],
    array[5,5,5,5,4,4,4,4,4,3,3,2,5,4,1],
    array[5,5,5,4,4,4,3,3,3,2,2,1,4,5,1]
  ];
  pos_comments text[] := array['The kunafa was perfectly crispy, loved it!','Milk cake is the best in town.',
    'Staff were super friendly and quick.','Great place to hang out with family.','Cheesecake was creamy and fresh.',
    'Worth every rupee, will come again.','Chocolate laban is a must try!','Nice ambience and quick service.', null, null, null];
  mid_comments text[] := array['Taste was okay but a bit too sweet.','Had to wait quite long at the counter.',
    'Good dessert but portion was small for the price.','Seating was full, please add more tables.', null, null];
  neg_comments text[] := array['Kunafa was soggy and cold.','Waited 25 minutes for a simple order.',
    'Staff were rude when I asked about the order.','Milk cake tasted stale today.','Packaging leaked during delivery.',
    'Too expensive for such a small portion.', 'Table was not clean.'];
  loved_ids text[] := array['taste','freshness','staff','speed','ambience','value','packaging'];
  loved_topics text[] := array['taste','freshness','staff','wait_time','ambience','price','packaging'];
  wrong_ids text[] := array['taste','too_sweet','not_fresh','slow_service','staff','price','portion','cleanliness','packaging'];
  wrong_topics text[] := array['taste','sweetness','freshness','wait_time','staff','price','portion','cleanliness','packaging'];
  product_ids uuid[];
  cust_ids uuid[] := '{}';
  i int; j int; k int;
  oi int; r int; cid uuid; rid uuid; qid uuid; ts timestamptz;
  pl public.qr_placement; comment text; topics text[]; picks text[]; prods uuid[];
  taste text; sent public.sentiment; st public.review_status;
  q record;
  handler uuid := (select user_id from public.profiles where role = 'outlet_manager' order by created_at limit 1);
begin
  select array_agg(id order by sort_order) into product_ids from public.products;

  for i in 1..180 loop
    insert into public.customers (name, phone_e164, email, consent_marketing, consent_whatsapp, first_seen_at, last_seen_at)
    values (
      firsts[1 + floor(random()*array_length(firsts,1))::int] || ' ' || lasts[1 + floor(random()*array_length(lasts,1))::int],
      '+91' || (array['98','97','94','90','81','79','62'])[1 + floor(random()*7)::int] || lpad((floor(random()*100000000))::text, 8, '0'),
      case when random() < 0.25 then 'guest' || i || '@example.com' end,
      random() < 0.4, random() < 0.35, now(), now() - interval '100 days'
    )
    on conflict (phone_e164) do nothing
    returning id into cid;
    if cid is not null then cust_ids := cust_ids || cid; end if;
  end loop;

  for i in 1..430 loop
    oi := case when random() < 0.42 then 1 when random() < 0.6 then 2 else 3 end;
    r := pools[oi][1 + floor(random()*15)::int];
    cid := cust_ids[1 + floor(power(random(), 1.6) * array_length(cust_ids,1))::int];
    ts := now() - (random() * interval '90 days');
    -- weekend & evening bias
    ts := date_trunc('day', ts) + interval '15 hours' + (random() * interval '7 hours');
    if extract(isodow from ts) in (6,7) and random() < 0.3 then ts := ts - interval '1 hour'; end if;

    select q2.placement into pl from public.qr_codes q2
      where q2.outlet_id = outlet_ids[oi] order by random() limit 1;

    picks := '{}'; topics := '{}';
    if r >= 4 then
      comment := pos_comments[1 + floor(random()*array_length(pos_comments,1))::int];
      for k in 1..(1 + floor(random()*3)::int) loop
        j := 1 + floor(random()*7)::int;
        if not (loved_ids[j] = any(picks)) then picks := picks || loved_ids[j]; topics := topics || loved_topics[j]; end if;
      end loop;
      taste := case when r = 5 then (array['heavenly','heavenly','yummy'])[1+floor(random()*3)::int] else 'yummy' end;
      sent := 'positive';
    elsif r = 3 then
      comment := mid_comments[1 + floor(random()*array_length(mid_comments,1))::int];
      j := (array[2,4,7,6])[1 + floor(random()*4)::int];
      picks := array[wrong_ids[j]]; topics := array[wrong_topics[j]];
      taste := 'okay'; sent := 'neutral';
    else
      comment := neg_comments[1 + floor(random()*array_length(neg_comments,1))::int];
      for k in 1..(1 + floor(random()*2)::int) loop
        j := 1 + floor(random()*9)::int;
        if not (wrong_ids[j] = any(picks)) then picks := picks || wrong_ids[j]; topics := topics || wrong_topics[j]; end if;
      end loop;
      taste := case when random() < 0.6 then 'not_for_me' else 'okay' end;
      sent := 'negative';
    end if;

    st := case
      when ts > now() - interval '3 days' then 'new'
      when r <= 2 and random() < 0.25 then 'in_review'
      when r <= 2 and random() < 0.15 then 'new'
      when r <= 3 then 'resolved'
      else (array['new','resolved','resolved'])[1+floor(random()*3)::int]::public.review_status
    end;

    insert into public.reviews (outlet_id, qr_id, placement, customer_id, rating, comment, sentiment, topics, status, created_at)
    values (outlet_ids[oi],
            (select id from public.qr_codes where outlet_id = outlet_ids[oi] and placement = pl limit 1),
            pl, cid, r, comment, sent, topics, st, ts)
    returning id into rid;

    -- products tried
    prods := '{}';
    for k in 1..(1 + floor(random()*2)::int) loop
      j := 1 + floor(power(random(), 1.3) * array_length(product_ids,1))::int;
      if not (product_ids[j] = any(prods)) then prods := prods || product_ids[j]; end if;
    end loop;
    insert into public.review_products (review_id, product_id) select rid, unnest(prods);

    -- answers (snapshot the question)
    for q in select * from public.questions where outlet_id is null or outlet_id = outlet_ids[oi] loop
      if r < q.rating_min or r > q.rating_max then continue; end if;
      if q.id = '0c0e0000-0000-4000-8000-000000000001' then
        insert into public.review_answers (review_id, question_id, question_snapshot, value)
        values (rid, q.id, jsonb_build_object('type', q.type, 'prompt', q.prompt, 'options', q.options), to_jsonb(taste));
      elsif q.id = '0c0e0000-0000-4000-8000-000000000002' then
        insert into public.review_answers (review_id, question_id, question_snapshot, value)
        values (rid, q.id, jsonb_build_object('type', q.type, 'prompt', q.prompt, 'options', q.options), to_jsonb(prods::text[]));
      elsif q.id in ('0c0e0000-0000-4000-8000-000000000003', '0c0e0000-0000-4000-8000-000000000004') then
        insert into public.review_answers (review_id, question_id, question_snapshot, value)
        values (rid, q.id, jsonb_build_object('type', q.type, 'prompt', q.prompt, 'options', q.options), to_jsonb(picks));
      elsif q.id = '0c0e0000-0000-4000-8000-000000000005' and 'slow_service' = any(picks) then
        insert into public.review_answers (review_id, question_id, question_snapshot, value)
        values (rid, q.id, jsonb_build_object('type', q.type, 'prompt', q.prompt, 'options', q.options),
                to_jsonb((array['10to20','gt20','5to10'])[1+floor(random()*3)::int]));
      elsif q.id = '0c0e0000-0000-4000-8000-000000000006' then
        insert into public.review_answers (review_id, question_id, question_snapshot, value)
        values (rid, q.id, jsonb_build_object('type', q.type, 'prompt', q.prompt, 'options', q.options), to_jsonb(r >= 3 or random() < 0.2));
      elsif q.id = '0c0e0000-0000-4000-8000-000000000007' and comment is not null then
        insert into public.review_answers (review_id, question_id, question_snapshot, value)
        values (rid, q.id, jsonb_build_object('type', q.type, 'prompt', q.prompt, 'options', q.options), to_jsonb(comment));
      elsif q.id = '0c0e0000-0000-4000-8000-000000000008' and '0b0d0000-0000-4000-8000-000000000001'::uuid = any(prods) then
        insert into public.review_answers (review_id, question_id, question_snapshot, value)
        values (rid, q.id, jsonb_build_object('type', q.type, 'prompt', q.prompt, 'options', q.options),
                to_jsonb(case when r >= 4 then 'perfect' when r = 3 then 'soft' else 'soggy' end));
      end if;
    end loop;

    -- handling trail for resolved negatives
    if r <= 2 and st <> 'new' then
      insert into public.review_events (review_id, actor_id, kind, body, created_at)
      values (rid, handler, 'contacted',
              'Called the customer, apologised and offered a fresh dessert on next visit.', ts + interval '5 hours');
      insert into public.review_events (review_id, actor_id, kind, from_status, to_status, created_at)
      values (rid, handler, 'status_change', 'new', st, ts + interval '6 hours');
    end if;

    -- scans: most scans convert, some do not
    for k in 1..(1 + floor(random()*1.8)::int) loop
      insert into public.qr_scans (qr_id, outlet_id, scanned_at)
      values ((select qr_id from public.reviews where id = rid), outlet_ids[oi], ts - (k * interval '2 minutes'));
    end loop;
  end loop;

  -- acknowledge alerts of resolved reviews
  update public.alerts a set acknowledged_at = r2.created_at + interval '6 hours',
    acknowledged_by = handler
  from public.reviews r2 where r2.id = a.review_id and r2.status = 'resolved';
  update public.reviews set resolved_at = created_at + interval '6 hours',
    resolved_by = handler where status = 'resolved';
end;
$$;
