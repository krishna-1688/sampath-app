"""Generates supabase/seed_discovery.sql: a realistic demo catalogue for a Siruvachur
supermarket (Tamil + English names, aliases, sizes, prices) and SYNTHETIC order history
so recommendations have data. Prices are illustrative, not the shop's real prices.
Run: python3 make_seed.py > ../seed_discovery.sql"""
import random, uuid, json
random.seed(7)
U = lambda: str(uuid.uuid5(uuid.NAMESPACE_URL, 'sampath/' + str(random.random())))
def q(s): return "'" + str(s).replace("'", "''") + "'"

cats = [  # id, parent, ta, en
 (1,None,'அரிசி & மாவு','Rice & Flours'),(2,None,'பருப்பு & மசாலா','Dals & Spices'),(3,None,'எண்ணெய் & நெய்','Oil & Ghee'),
 (4,None,'பால், தயிர் & முட்டை','Milk, Curd & Eggs'),(5,None,'காய்கறி & பழம்','Vegetables & Fruits'),(6,None,'டீ, காபி & சர்க்கரை','Tea, Coffee & Sugar'),
 (7,None,'பிஸ்கட் & தின்பண்டம்','Biscuits & Snacks'),(8,None,'குளிர் பானங்கள்','Cold Drinks'),(9,None,'சோப் & சுத்தம்','Soap & Cleaning'),
 (10,None,'பூஜை பொருட்கள்','Pooja Items'),(11,None,'நூடுல்ஸ் & உடனடி உணவு','Noodles & Instant'),
 (12,1,'அரிசி','Rice'),(13,1,'மாவு','Atta & Flours'),(14,2,'பருப்பு','Dals'),(15,2,'மசாலா','Masala & Spices'),
]
# name_en, name_ta, brand, cat, aliases, [(size, mrp, price)]
P = [
 ('Ponni Boiled Rice','பொன்னி புழுங்கல் அரிசி','Sampath',12,['ponni','puzhungal arisi','boiled rice','chawal'],[('1 kg',62,58),('5 kg',305,285),('25 kg',1450,1375)]),
 ('Idli Rice','இட்லி அரிசி','Sampath',12,['idli arisi','idly rice'],[('1 kg',48,45),('5 kg',235,220)]),
 ('Basmati Rice','பாஸ்மதி அரிசி','India Gate',12,['basmati','biryani rice'],[('1 kg',140,129)]),
 ('Seeraga Samba Rice','சீரக சம்பா அரிசி','Sampath',12,['seeraga samba','jeera samba','biryani arisi'],[('1 kg',130,124)]),
 ('Raw Rice (Pachai Arisi)','பச்சரிசி','Sampath',12,['pachai arisi','raw rice','pongal rice'],[('1 kg',56,52),('5 kg',275,255)]),
 ('Chakki Atta','கோதுமை மாவு','Aashirvaad',13,['godhumai maavu','wheat flour','atta','chapati maavu'],[('1 kg',77,69),('5 kg',335,309)]),
 ('Maida','மைதா','Sampath',13,['maida maavu','all purpose flour'],[('500 g',30,28),('1 kg',58,54)]),
 ('Rava (Sooji)','ரவை','Sampath',13,['ravai','sooji','semolina','upma rava'],[('500 g',35,32),('1 kg',66,62)]),
 ('Rice Flour','அரிசி மாவு','Sampath',13,['arisi maavu','idiyappam maavu'],[('500 g',38,35)]),
 ('Besan','கடலை மாவு','Sampath',13,['kadalai maavu','gram flour','bajji maavu'],[('500 g',62,58)]),
 ('Toor Dal','துவரம் பருப்பு','Sampath',14,['thuvaram paruppu','toor','arhar','sambar paruppu','paruppu'],[('500 g',92,86),('1 kg',178,168)]),
 ('Urad Dal','உளுத்தம் பருப்பு','Sampath',14,['ulundhu','ulutham paruppu','urad','idli paruppu'],[('500 g',78,74),('1 kg',152,145)]),
 ('Moong Dal','பாசிப் பருப்பு','Sampath',14,['pasi paruppu','moong','pongal paruppu'],[('500 g',72,68)]),
 ('Chana Dal','கடலைப் பருப்பு','Sampath',14,['kadalai paruppu','bengal gram'],[('500 g',58,54)]),
 ('Turmeric Powder','மஞ்சள் தூள்','Aachi',15,['manjal thool','haldi','turmeric'],[('100 g',36,34),('200 g',70,66)]),
 ('Chilli Powder','மிளகாய் தூள்','Aachi',15,['milagai thool','mirchi powder','red chilli'],[('100 g',42,40),('250 g',98,92)]),
 ('Sambar Powder','சாம்பார் பொடி','Aachi',15,['sambar podi','sambar masala'],[('100 g',45,42),('200 g',88,82)]),
 ('Mustard Seeds','கடுகு','Sampath',15,['kadugu','rai'],[('100 g',18,16)]),
 ('Cumin Seeds','சீரகம்','Sampath',15,['jeeragam','jeera','seeragam'],[('100 g',62,58)]),
 ('Tamarind','புளி','Sampath',15,['puli','imli'],[('250 g',58,55),('500 g',110,104)]),
 ('Groundnut Oil','கடலை எண்ணெய்','Idhayam',3,['kadalai ennai','peanut oil','groundnut oil'],[('1 L',210,198),('5 L',1020,975)]),
 ('Gingelly Oil','நல்லெண்ணெய்','Idhayam',3,['nallennai','sesame oil','til oil','gingelly'],[('500 ml',190,180),('1 L',370,352)]),
 ('Sunflower Oil','சூரியகாந்தி எண்ணெய்','Gold Winner',3,['sunflower','refined oil','cooking oil'],[('1 L',165,152),('5 L',790,745)]),
 ('Ghee','நெய்','Aavin',3,['nei','ghee','desi ghee'],[('200 ml',140,140),('500 ml',345,335)]),
 ('Coconut Oil','தேங்காய் எண்ணெய்','Parachute',3,['thengai ennai','coconut oil','hair oil'],[('200 ml',96,92)]),
 ('Toned Milk','பால்','Aavin',4,['paal','doodh','milk','pal packet'],[('500 ml',27,27),('1 L',52,52)]),
 ('Full Cream Milk','கொழுப்பு நிறைந்த பால்','Arokya',4,['paal','doodh','full cream milk'],[('500 ml',43,43)]),
 ('Curd','தயிர்','Aavin',4,['thayir','dahi','yogurt'],[('500 g',35,35),('1 kg',68,66)]),
 ('Buttermilk','மோர்','Aavin',4,['mor','chaas','buttermilk'],[('200 ml',12,12)]),
 ('Paneer','பனீர்','Milky Mist',4,['paneer','cottage cheese'],[('200 g',99,95)]),
 ('Eggs','முட்டை','Namakkal Farm',4,['muttai','anda','egg'],[('6 pcs',42,40),('12 pcs',82,78),('30 pcs',198,189)]),
 ('Bread','ரொட்டி','Modern',4,['bread','rotti','pav'],[('400 g',45,45)]),
 ('Small Onion','சின்ன வெங்காயம்','Farm Fresh',5,['chinna vengayam','sambar onion','shallots','vengayam'],[('500 g',45,40),('1 kg',88,78)]),
 ('Big Onion','பெரிய வெங்காயம்','Farm Fresh',5,['periya vengayam','onion','pyaz'],[('1 kg',42,38)]),
 ('Tomato','தக்காளி','Farm Fresh',5,['thakkali','tamatar'],[('1 kg',36,32)]),
 ('Potato','உருளைக்கிழங்கு','Farm Fresh',5,['urulai kizhangu','aloo','urulaikilangu'],[('1 kg',42,38)]),
 ('Banana (Poovan)','பூவன் வாழைப்பழம்','Farm Fresh',5,['vazhaipazham','poovan','kela','banana'],[('6 pcs',36,32)]),
 ('Coconut','தேங்காய்','Farm Fresh',5,['thengai','nariyal'],[('1 pc',32,30)]),
 ('Curry Leaves','கறிவேப்பிலை','Farm Fresh',5,['karuveppilai','kadi patta'],[('1 bunch',10,8)]),
 ('Green Chilli','பச்சை மிளகாய்','Farm Fresh',5,['pachai milagai','hari mirch'],[('100 g',12,10)]),
 ('Tea Powder','டீ தூள்','3 Roses',6,['tea thool','chai patti','tea'],[('250 g',145,138),('500 g',285,270)]),
 ('Filter Coffee Powder','பில்டர் காபி தூள்','Narasus',6,['coffee podi','filter coffee','kaapi'],[('200 g',150,142)]),
 ('Instant Coffee','இன்ஸ்டன்ட் காபி','Bru',6,['bru','instant coffee','coffee'],[('50 g',160,152)]),
 ('Sugar','சர்க்கரை','Sampath',6,['sakkarai','cheeni','chini'],[('1 kg',48,46),('5 kg',235,225)]),
 ('Jaggery','வெல்லம்','Sampath',6,['vellam','gur','achu vellam','pongal vellam'],[('500 g',45,42),('1 kg',88,82)]),
 ('Marie Biscuit','மேரி பிஸ்கட்','Britannia',7,['marie','biscuit'],[('250 g',35,33)]),
 ('Glucose Biscuit','குளுக்கோஸ் பிஸ்கட்','Parle-G',7,['parle g','glucose biscuit','biscuit'],[('250 g',25,25),('800 g',85,80)]),
 ('Cream Biscuit','கிரீம் பிஸ்கட்','Sunfeast',7,['bourbon','cream biscuit'],[('150 g',35,32)]),
 ('Murukku','முறுக்கு','Sampath Homemade',7,['murukku','chakli','snacks'],[('200 g',60,55)]),
 ('Mixture','மிக்சர்','Sampath Homemade',7,['mixture','namkeen','karam'],[('200 g',55,50)]),
 ('Potato Chips','உருளைக்கிழங்கு சிப்ஸ்','Lays',7,['chips','lays','wafers'],[('52 g',20,20),('90 g',40,38)]),
 ('Chocolate Bar','சாக்லேட்','Cadbury Dairy Milk',7,['chocolate','dairy milk','choco'],[('23 g',20,20),('50 g',50,48)]),
 ('Cola Soft Drink','கோலா','Coca-Cola',8,['cold drink','coke','soft drink','cool drinks'],[('250 ml',20,20),('750 ml',40,38),('2 L',95,90)]),
 ('Lemon Soda Drink','லெமன் சோடா','Sprite',8,['cold drink','sprite','soft drink','cool drinks'],[('750 ml',40,38)]),
 ('Mango Drink','மாம்பழ ஜூஸ்','Maaza',8,['mango juice','maaza','cool drinks'],[('600 ml',38,35)]),
 ('Goli Soda','கோலி சோடா','Bovonto',8,['goli soda','panneer soda','bovonto','cool drinks'],[('200 ml',15,15)]),
 ('Bath Soap','குளியல் சோப்','Hamam',9,['soap','sopu','kuliyal soap'],[('100 g',38,36),('4 x 100 g',150,140)]),
 ('Detergent Powder','துணி சோப்பு தூள்','Surf Excel',9,['washing powder','detergent','surf'],[('500 g',75,70),('1 kg',145,138)]),
 ('Dishwash Bar','பாத்திரம் கழுவும் சோப்','Vim',9,['vim','dish soap','patram soap'],[('200 g',22,20)]),
 ('Toilet Cleaner','டாய்லெட் கிளீனர்','Harpic',9,['harpic','toilet cleaner'],[('200 ml',48,46),('500 ml',99,94),('1 L',190,180)]),
 ('Shampoo Sachet','ஷாம்பு','Clinic Plus',9,['shampoo','sachet'],[('16 x 5.5 ml',32,30)]),
 ('Toothpaste','பற்பசை','Colgate',9,['colgate','paste','toothpaste'],[('100 g',58,55),('200 g',110,104)]),
 ('Camphor','கற்பூரம்','Sampath',10,['karpooram','kapur','camphor'],[('50 g',70,65)]),
 ('Agarbatti','ஊதுபத்தி','Cycle',10,['oodhubathi','incense sticks','agarbathi'],[('1 pack',50,48)]),
 ('Lamp Oil','விளக்கு எண்ணெய்','Sampath',10,['vilakku ennai','deepam oil','pooja oil'],[('500 ml',95,90)]),
 ('Kumkum','குங்குமம்','Sampath',10,['kungumam','kumkum','sindoor'],[('25 g',20,20)]),
 ('Instant Noodles','நூடுல்ஸ்','Maggi',11,['maggi','noodles','2 minute noodles'],[('70 g',14,14),('280 g',60,58)]),
 ('Vermicelli','சேமியா','Anil',11,['semiya','semiyan','vermicelli','payasam'],[('200 g',30,28),('500 g',65,62)]),
 ('Ready Idli Dosa Batter','இட்லி தோசை மாவு','iD Fresh',11,['idli maavu','dosa maavu','batter'],[('1 kg',75,70)]),
 ('Cashew','முந்திரி','Sampath',15,['mundhiri','kaju','cashew'],[('100 g',120,112)]),
 ('Cardamom','ஏலக்காய்','Sampath',15,['elakkai','elaichi','cardamom'],[('10 g',35,32)]),
]
syn = [('doodh','milk'),('paal','milk'),('பால்','milk'),('dahi','curd'),('thayir','curd'),('chawal','rice'),('arisi','rice'),
 ('அரிசி','rice'),('cold drink','soft drink'),('cool drink','soft drink'),('cool drinks','soft drink'),('maavu','flour'),('godhumai','atta'),
 ('paruppu','dal'),('பருப்பு','dal'),('dhal','dal'),('ennai','oil'),('எண்ணெய்','oil'),('cooking oil','oil'),('sakkarai','sugar'),('cheeni','sugar'),
 ('muttai','eggs'),('anda','eggs'),('முட்டை','eggs'),('egg','eggs'),('vengayam','onion'),('pyaz','onion'),('thakkali','tomato'),('chai','tea'),
 ('kaapi','coffee'),('sopu','soap'),('namkeen','mixture'),('snacks','murukku mixture chips'),('maggi','noodles'),
 ('biskut','biscuit'),('pooja','camphor agarbatti kumkum'),('pongal','raw rice jaggery moong'),('payasam','vermicelli jaggery cashew cardamom')]
aff = [(14,12,1),(12,14,1),(15,14,.6),(6,4,1),(4,6,.6),(13,3,.6),(12,15,.5),(11,7,.4),(5,15,.5),(10,5,.4),(7,8,.6),(8,7,.6),(9,9,.3)]

out = ["-- GENERATED by seed-tools/make_seed.py. Demo data: illustrative prices and SYNTHETIC orders.",
       "insert into zones values ('A',3,300,10,500),('B',6,400,25,800),('C',10,500,40,1200);"]
for c in cats:
    out.append(f"insert into categories (id,parent_id,name_ta,name_en,sort) values ({c[0]},{c[1] or 'null'},{q(c[2])},{q(c[3])},{c[0]});")
out.append("select setval('categories_id_seq', 100);")
prod_ids, var_rows = [], []
for i,(en,ta,brand,cat,al,sizes) in enumerate(P):
    pid = U(); prod_ids.append((pid,cat,en))
    arr = "array[" + ",".join(q(a) for a in al) + "]::text[]"
    out.append(f"insert into products (id,name_en,name_ta,brand,category_id,aliases,in_delivery,created_at) values ({q(pid)},{q(en)},{q(ta)},{q(brand)},{cat},{arr},true, now() - interval '{90-i} days');")
    out.append(f"insert into product_images (product_id,kind,url) values ({q(pid)},'thumb','https://img.example.invalid/{pid[:8]}.webp');")
    for j,(s,mrp,pr) in enumerate(sizes):
        vid = U(); var_rows.append((vid,pid,pr,en,s))
        out.append(f"insert into variants (id,product_id,size_label,mrp,price,sort,sku) values ({q(vid)},{q(pid)},{q(s)},{mrp},{pr},{j},{q('SP'+str(i).zfill(3)+str(j))});")
for t,m in syn: out.append(f"insert into search_synonyms (term,maps_to) values ({q(t)},{q(m)});")
for a,b,w in aff: out.append(f"insert into category_affinity values ({a},{b},{w});")
# one product sold out to test availability handling
out.append("update variants set available=false where product_id=(select id from products where name_en='Paneer');")
# home sections
out += [
"insert into home_sections (kind,title_ta,title_en,sort) values ('banner_carousel','இன்றைய சலுகைகள்','Today''s offers',1);",
"insert into home_section_items (section_id,image,link,title_ta,title_en,sort) values (1,'https://img.example.invalid/pongal.webp','kit:1','பொங்கல் கிட் முன்பதிவு','Pre-order the Pongal kit',1),(1,'https://img.example.invalid/oil.webp','category:3','எண்ணெய் 5% தள்ளுபடி','5% off on oils',2);",
"insert into home_section_items (section_id,image,link,title_ta,title_en,sponsor,sort) values (1,'https://img.example.invalid/aachi.webp','category:15','மசாலா வாரம்','Masala week','Aachi',3);",
"insert into home_sections (kind,title_ta,title_en,sort) values ('list_photo_cta','உங்கள் பட்டியலை புகைப்படம் எடுங்கள்','Photo of your list',2);",
"insert into home_sections (kind,title_ta,title_en,sort) values ('buy_again','மீண்டும் வாங்க','Buy again',3);",
"insert into home_sections (kind,title_ta,title_en,sort) values ('category_grid','வகைகள்','Shop by category',4);",
"insert into home_sections (kind,title_ta,title_en,sort,rule) values ('product_rail','இன்று புதிய காய்கறி','Fresh today',5,'{\"source\":\"category\",\"category_id\":5}');",
"insert into home_sections (kind,title_ta,title_en,sort) values ('offers_rail','சிறந்த சலுகைகள்','Best offers',6);",
"insert into home_sections (kind,title_ta,title_en,sort) values ('recently_viewed','சமீபத்தில் பார்த்தவை','Recently viewed',7);",
"insert into home_sections (kind,title_ta,title_en,sort,zone_codes) values ('product_rail','நகர மக்களுக்கு','For Perambalur town',8,array['C']);",
"insert into home_section_items (section_id,product_id,sort) select (select id from home_sections where title_en='For Perambalur town'), id, row_number() over () from products where name_en in ('Basmati Rice','Paneer','Bread','Chocolate Bar');",
"insert into kits (name_ta,name_en,active,items) values ('பொங்கல் கிட்','Pongal kit',true,'[]');",
]
# promotions
oil5 = [v for v in var_rows if v[3]=='Sunflower Oil'][0][0]
soap = [v for v in var_rows if v[3]=='Bath Soap' and v[4]=='100 g'][0][0]
gift = [v for v in var_rows if v[3]=='Curry Leaves'][0][0]
out += [
f"insert into promotions (kind,title_ta,title_en,params) values ('category_percent','எண்ணெய் 5% தள்ளுபடி','5% off all oils (max ₹50)','{{\"category_id\":3,\"percent\":5,\"max_off\":50}}');",
f"insert into promotions (kind,title_ta,title_en,params) values ('buy_x_get_y','சோப் 3 வாங்கினால் 1 இலவசம்','Bath soap: buy 3 get 1 free','{{\"variant_id\":\"{soap}\",\"buy\":3,\"get\":1}}');",
f"insert into promotions (kind,title_ta,title_en,params) values ('free_gift_above','₹999க்கு மேல் கறிவேப்பிலை இலவசம்','Free curry leaves above ₹999','{{\"min_subtotal\":999,\"gift_variant_id\":\"{gift}\"}}');",
]
# synthetic customers + orders with baskets built from "recipes" so co-purchase is meaningful
users = [U() for _ in range(40)]
for k,u in enumerate(users):
    out.append(f"insert into auth.users (id) values ({q(u)}); insert into profiles (id,phone,name) values ({q(u)},'+9190000{k:05d}','Demo {k}');")
    out.append(f"insert into addresses (user_id,village,zone) values ({q(u)},'Village {k%6}','{'ABC'[k%3]}');")
byname = {}
for vid,pid,pr,en,s in var_rows: byname.setdefault(en, []).append(vid)
baskets = [
 ['Toor Dal','Ponni Boiled Rice','Sambar Powder','Tamarind','Small Onion','Tomato','Curry Leaves'],
 ['Idli Rice','Urad Dal','Gingelly Oil','Coconut','Green Chilli'],
 ['Tea Powder','Sugar','Toned Milk','Marie Biscuit','Glucose Biscuit'],
 ['Filter Coffee Powder','Toned Milk','Sugar','Bread'],
 ['Raw Rice (Pachai Arisi)','Jaggery','Moong Dal','Ghee','Cashew','Cardamom'],
 ['Vermicelli','Jaggery','Cashew','Cardamom','Toned Milk'],
 ['Camphor','Agarbatti','Lamp Oil','Kumkum','Coconut','Banana (Poovan)'],
 ['Bath Soap','Detergent Powder','Dishwash Bar','Shampoo Sachet','Toothpaste'],
 ['Cola Soft Drink','Potato Chips','Mixture','Murukku'],
 ['Chakki Atta','Sunflower Oil','Potato','Big Onion','Curd'],
 ['Instant Noodles','Eggs','Bread','Chocolate Bar'],
 ['Groundnut Oil','Mustard Seeds','Cumin Seeds','Turmeric Powder','Chilli Powder'],
]
oid = 0
for u in users:
    for o in range(random.randint(2,7)):
        oid += 1
        items = set()
        for b in random.sample(baskets, random.randint(1,2)):
            items |= set(random.sample(b, random.randint(2, len(b))))
        if random.random() < .3: items.add(random.choice(P)[0])
        days = random.randint(1, 80)
        out.append(f"insert into orders (id,user_id,status,created_at,kind) values ({oid},{q(u)},'delivered',now() - interval '{days} days','items');")
        for it in items:
            vid = random.choice(byname[it]); pr = [v for v in var_rows if v[0]==vid][0][2]
            out.append(f"insert into order_items (order_id,variant_id,qty,price) values ({oid},{q(vid)},{random.randint(1,3)},{pr});")
out.append(f"select setval('orders_id_seq', {oid+1});")
out.append("refresh materialized view product_stats; refresh materialized view product_pairs;")
print("\n".join(out))
