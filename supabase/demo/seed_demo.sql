-- DEMO DATA ONLY (Krishna, 22 Dec 2026: "add demo items … afterward we can remove test data").
-- 1000 products (SKU 'DEMO-…') and 50 users (phone +91888800xxxx, profiles.notes = 'demo-seed') of different kinds.
-- Remove everything with supabase/demo/remove_demo.sql. Never run on the pilot project after real customers join.
-- Prices here are made-up demo values, not shop prices.

-- 1. Products: names built from a base list × brand × pack, spread over the seeded categories.
with base(i, ta, en, cat, unit) as (values
  (1,'பொன்னி அரிசி','Ponni rice',1,'kg'),(2,'இட்லி அரிசி','Idli rice',1,'kg'),(3,'கோதுமை மாவு','Wheat atta',1,'kg'),(4,'ரவை','Rava',1,'g'),
  (5,'துவரம் பருப்பு','Toor dal',2,'kg'),(6,'உளுந்து','Urad dal',2,'kg'),(7,'கடலை பருப்பு','Chana dal',2,'kg'),(8,'மிளகாய் தூள்','Chilli powder',2,'g'),
  (9,'மஞ்சள் தூள்','Turmeric powder',2,'g'),(10,'நல்லெண்ணெய்','Gingelly oil',3,'L'),(11,'கடலை எண்ணெய்','Groundnut oil',3,'L'),(12,'நெய்','Ghee',3,'ml'),
  (13,'பால்','Milk',4,'ml'),(14,'தயிர்','Curd',4,'g'),(15,'முட்டை','Eggs',4,'pc'),(16,'தக்காளி','Tomato',5,'kg'),
  (17,'வெங்காயம்','Onion',5,'kg'),(18,'வாழைப்பழம்','Banana',5,'pc'),(19,'டீ தூள்','Tea powder',6,'g'),(20,'காபி தூள்','Coffee powder',6,'g'),
  (21,'சர்க்கரை','Sugar',6,'kg'),(22,'பிஸ்கட்','Biscuits',7,'g'),(23,'முறுக்கு','Murukku',7,'g'),(24,'மிக்சர்','Mixture',7,'g'),
  (25,'சோடா','Soda',8,'ml'),(26,'மாம்பழ ஜூஸ்','Mango drink',8,'ml')),
brands(j, b) as (values (1,'Sampath'),(2,'Aachi'),(3,'Sakthi'),(4,'Anil'),(5,'Gold Winner'),(6,'Idhayam'),(7,'Aavin'),(8,'Local'),(9,'Britannia'),(10,'Parle')),
n as (select g from generate_series(1, 1000) g),
p as (
  insert into products (name_ta, name_en, brand, aliases, category_id, description, in_delivery)
  select b.ta || case when n.g % 7 = 0 then ' (பெரிய பேக், குடும்பத்துக்கு ஏற்றது)' else '' end,
         b.en || ' ' || r.b || case when n.g % 7 = 0 then ' family saver pack' else '' end || ' #' || n.g,
         r.b, array['demo-seed', lower(b.en)], b.cat,
         case when n.g % 5 = 0 then 'Demo product ' || n.g || '. ' || repeat('Long description text. ', 1 + n.g % 4) else null end,
         n.g % 23 <> 0                                   -- about 4% hidden from delivery
  from n
  join base b on b.i = 1 + (n.g - 1) % 26
  join brands r on r.j = 1 + ((n.g - 1) / 26) % 10
  returning id, name_en)
insert into variants (product_id, size_label, sku, mrp, price, available, stock, max_qty, sort)
select p.id, sz.label, 'DEMO-' || split_part(p.name_en, '#', 2) || '-' || sz.k,
       round((20 + (hashtext(p.name_en) & 511) * sz.mult)::numeric, 0),
       round((20 + (hashtext(p.name_en) & 511) * sz.mult)::numeric * case when (hashtext(p.name_en) & 3) = 0 then 0.9 else 1 end, 0),
       (hashtext(p.name_en || sz.k) & 15) <> 0,            -- about 6% sold out
       case when (hashtext(p.name_en || sz.k) & 7) = 0 then 2 else 40 end,  -- some low stock
       case when sz.k = 3 then 5 else 10 end, sz.k
from p
cross join lateral (values (1, '500 g', 1.0), (2, '1 kg', 1.9), (3, '5 kg', 8.5)) as sz(k, label, mult)
where sz.k <= 1 + (hashtext(p.name_en) & 1) + (case when (hashtext(p.name_en) & 6) = 6 then 1 else 0 end);

-- 2. Users. The profiles row is made by the auth trigger; these accounts cannot sign in (no OTP), they only own data.
insert into auth.users (id, phone)
select ('de000000-0000-4000-8000-0000000000' || lpad(g::text, 2, '0'))::uuid, '+91888800' || lpad(g::text, 4, '0')
from generate_series(1, 50) g
on conflict (id) do nothing;

update profiles p set
  notes = 'demo-seed',
  name = (array['Revathi','Kannan','Lakshmi','Saravanan','Meena','Murugan','Selvi','Prakash','Devi','Arun',
                'Kavitha','Ramesh','Priya','Senthil','Anitha','Vijay','Malar','Ganesh','Uma','Karthik',
                'Sumathi','Bala','Divya','Mani','Jaya','Raja','Geetha','Siva','Nila','Ravi',
                'Rider Murugan','Rider Selvam','Rider Kumar','Rider Babu','Rider Durai','Rider Mohan',
                'Picker Valli','Picker Sundari','Picker Rani','Picker Latha',
                'Billing Selvi','Billing Kala','Billing Mala','Owner Demo',
                'Very long name customer Thiruvenkatasamy Balasubramanian','', 'Customer 47','Customer 48','Customer 49','Customer 50'])[g],
  role = case when g between 31 and 36 then 'rider' when g between 37 and 40 then 'picker'
              when g between 41 and 43 then 'billing' when g = 44 then 'owner' else 'customer' end,
  lang = case when g % 4 = 0 then 'en' else 'ta' end,
  blocked = (g = 49)
from generate_series(1, 50) g
where p.id = ('de000000-0000-4000-8000-0000000000' || lpad(g::text, 2, '0'))::uuid;

-- 3. Addresses: customers 1–30 one home, 1–10 also a second address, 46–50 none (new users), all inside zone A/B.
insert into addresses (user_id, label, village, landmark, lat, lng, km, zone, alt_phone)
select ('de000000-0000-4000-8000-0000000000' || lpad(g::text, 2, '0'))::uuid, 'home',
       (array['Melur','Pudhur','Keezhapalayam','Mettu Theru'])[1 + g % 4],
       'Demo landmark near temple ' || g, 11.23 + g * 0.001, 78.88 + g * 0.001, round((0.3 + g * 0.2)::numeric, 1),
       (select code from zones order by max_km limit 1),
       case when g % 6 = 0 then '+91777700' || lpad(g::text, 4, '0') else null end
from generate_series(1, 30) g;
insert into addresses (user_id, label, village, landmark, lat, lng, km, zone)
select ('de000000-0000-4000-8000-0000000000' || lpad(g::text, 2, '0'))::uuid, 'parents', 'Pudhur', 'Demo parents house ' || g,
       11.25, 78.9, 3.1, (select code from zones order by max_km desc limit 1)
from generate_series(1, 10) g;
