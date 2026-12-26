-- What's not working: photo complaints for Bhopal and Dehradun (docs/complaints.md).
-- Everything is in the private schema civic, which the hosted REST layer does not serve. Visitors reach it only through the
-- functions and the one view at the end of this file.
-- Never stored: an internet address, phone number, account or anything about the device. Two things are kept as one-way
-- scrambles: a random mark the phone made up (3 days, not linked to the complaint) and, for a "me too", that mark mixed with
-- the complaint's code, so two complaints cannot be linked through it.

CREATE FUNCTION civic.today() RETURNS date LANGUAGE sql STABLE AS $$ SELECT (now() AT TIME ZONE 'Asia/Kolkata')::date $$;
CREATE FUNCTION civic.scramble(p text) RETURNS bytea LANGUAGE sql IMMUTABLE AS $$ SELECT sha256(convert_to(p, 'UTF8')) $$;

CREATE TABLE civic.complaints (
    id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code         text NOT NULL UNIQUE CHECK (code ~ '^LIV-(BPL|DDN)-[A-HJKMNP-Z2-9]{6}$'),
    owner        bytea NOT NULL,                 -- scramble of the secret kept on the reporter's phone
    city         text NOT NULL CHECK (city IN ('bhopal', 'dehradun')),
    need         text NOT NULL CHECK (need IN ('water', 'water_dirty', 'sewage', 'garbage', 'drainage', 'roads', 'streetlight', 'power', 'animals', 'other', 'municipal')),
    what         text NOT NULL,                  -- for the department and the owner's review, never public
    area         text NOT NULL,
    area_ok      boolean NOT NULL DEFAULT false, -- a known place name, or approved by a person; only then public
    pin          text NOT NULL,
    ward         int,
    zone         int CHECK (zone BETWEEN 1 AND 21),
    name         text,                           -- only if typed; never public
    status       text NOT NULL DEFAULT 'uploading' CHECK (status IN ('uploading', 'registered', 'sent', 'escalated', 'fixed', 'no_update', 'removed')),
    hold         text,                           -- why it is kept out of the department's email until a person looks
    started_at   timestamptz NOT NULL DEFAULT now(),
    made_on      date NOT NULL DEFAULT civic.today(),
    last_on      date NOT NULL DEFAULT civic.today(),
    sent_on      date,
    closed_on    date,                           -- the department said it is done
    fixed_on     date,                           -- the resident said so, with a photo a person approved
    official_no  text, official_to text CHECK (official_to IN ('dept', 'cm')), official_on date,
    photo        uuid NOT NULL DEFAULT gen_random_uuid(),
    photo_place  uuid NOT NULL DEFAULT gen_random_uuid(),
    photo_after  uuid,
    after_on     date,                           -- the after-photo arrived and waits for approval
    look         bit(64) NOT NULL,               -- what the problem photo looks like (dHash), to refuse the same photo twice
    CHECK (city = 'dehradun' AND zone IS NULL AND ward BETWEEN 1 AND 100 AND pin ~ '^248\d{3}$'
           OR city = 'bhopal' AND ward BETWEEN 1 AND 85 AND pin ~ '^46[23]\d{3}$'
           OR ward IS NULL AND (city = 'dehradun' AND zone IS NULL AND pin ~ '^248\d{3}$' OR city = 'bhopal' AND pin ~ '^46[23]\d{3}$'))
);
CREATE INDEX complaints_city_idx ON civic.complaints (city, status, made_on);

CREATE TABLE civic.complaint_events (
    id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    complaint_id bigint NOT NULL REFERENCES civic.complaints ON DELETE CASCADE,
    on_day       date NOT NULL DEFAULT civic.today(),
    kind         text NOT NULL CHECK (kind IN ('registered', 'sent', 'number', 'still_open', 'dept_closed', 'after_photo', 'after_refused', 'fixed', 'no_update', 'removed')),
    note         jsonb NOT NULL DEFAULT '{}',    -- public: the department, the address it was sent to, a reason
    UNIQUE (complaint_id, on_day, kind)
);
CREATE TABLE civic.metoo (
    complaint_id bigint NOT NULL REFERENCES civic.complaints ON DELETE CASCADE,
    who          bytea NOT NULL,
    on_day       date NOT NULL DEFAULT civic.today(),
    PRIMARY KEY (complaint_id, who)
);
CREATE TABLE civic.phones (who bytea PRIMARY KEY, on_day date NOT NULL); -- a phone that complained in the last 3 days
CREATE TABLE civic.reports (
    id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    complaint_id bigint NOT NULL REFERENCES civic.complaints ON DELETE CASCADE,
    why          text NOT NULL, on_day date NOT NULL DEFAULT civic.today(), done boolean NOT NULL DEFAULT false
);
CREATE TABLE civic.pushes ( -- only for people who asked to be told; the address is their browser maker's, and goes when the complaint closes
    complaint_id bigint NOT NULL REFERENCES civic.complaints ON DELETE CASCADE,
    endpoint     text NOT NULL CHECK (length(endpoint) < 1000 AND endpoint ~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9.-]+\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)/'),
    due          boolean NOT NULL DEFAULT false,
    PRIMARY KEY (complaint_id, endpoint)
);
CREATE TABLE civic.areas (city text NOT NULL, area text NOT NULL, PRIMARY KEY (city, area)); -- place names safe to show, in small letters
INSERT INTO civic.areas (city, area) VALUES
    ('bhopal', 'aish bagh'), ('bhopal', 'aishbagh'), ('bhopal', 'amravad khurd'), ('bhopal', 'amrawad khurd'), ('bhopal', 'anand nagar'), ('bhopal', 'aradhana nagar'),
    ('bhopal', 'arera colony'), ('bhopal', 'arvind vihar'), ('bhopal', 'ashoka garden'), ('bhopal', 'ayodhya nagar'), ('bhopal', 'badwai'), ('bhopal', 'bagh farhat afza'),
    ('bhopal', 'bagmugalia'), ('bhopal', 'barkheda pathani'), ('bhopal', 'bawadia kalan'), ('bhopal', 'bawadiya kalan'), ('bhopal', 'bawaria kalan'), ('bhopal', 'bawariya kalan'),
    ('bhopal', 'bhanpur'), ('bhopal', 'bharat nagar'), ('bhopal', 'bhauri'), ('bhopal', 'bhel'), ('bhopal', 'bhel sangam'), ('bhopal', 'bhel sangam colony'),
    ('bhopal', 'bhel township'), ('bhopal', 'bhopal memorial hospital'), ('bhopal', 'bijli colony'), ('bhopal', 'chaar imli'), ('bhopal', 'chandbad'), ('bhopal', 'char imli'),
    ('bhopal', 'chhola'), ('bhopal', 'chuna bhatti'), ('bhopal', 'chunabhatti'), ('bhopal', 'danish kunj'), ('bhopal', 'danish nagar'), ('bhopal', 'gautam nagar'),
    ('bhopal', 'gopal nagar'), ('bhopal', 'govindpura'), ('bhopal', 'gulmohar'), ('bhopal', 'gulmohar colony'), ('bhopal', 'hathaikheda'), ('bhopal', 'hemu colony'),
    ('bhopal', 'ibrahimganj'), ('bhopal', 'idgah hills'), ('bhopal', 'indrapuri'), ('bhopal', 'islampura'), ('bhopal', 'jahangirabad'), ('bhopal', 'janki nagar'),
    ('bhopal', 'jatkhedi'), ('bhopal', 'kapda mill'), ('bhopal', 'karond'), ('bhopal', 'kasturba nagar'), ('bhopal', 'katara hills'), ('bhopal', 'khajuri kalan'),
    ('bhopal', 'kohefiza'), ('bhopal', 'kolar'), ('bhopal', 'kolar rd'), ('bhopal', 'kolar road'), ('bhopal', 'kotra'), ('bhopal', 'kotra sultanabad'),
    ('bhopal', 'm p nagar'), ('bhopal', 'm.p. nagar'), ('bhopal', 'maharana pratap nagar'), ('bhopal', 'manak vihar'), ('bhopal', 'mandakini colony'), ('bhopal', 'minal'),
    ('bhopal', 'minal residency'), ('bhopal', 'misrod'), ('bhopal', 'mp nagar'), ('bhopal', 'murli nagar'), ('bhopal', 'narela shankari'), ('bhopal', 'nariyal kheda'),
    ('bhopal', 'naveen nagar'), ('bhopal', 'navibagh'), ('bhopal', 'navjivan colony'), ('bhopal', 'neel sagar colony'), ('bhopal', 'neelbad'), ('bhopal', 'nehru nagar'),
    ('bhopal', 'nilbad'), ('bhopal', 'nishat colony'), ('bhopal', 'north tt nagar'), ('bhopal', 'nri colony'), ('bhopal', 'parthsarthi enclave'), ('bhopal', 'parthsarthy enclave'),
    ('bhopal', 'patel nagar'), ('bhopal', 'punjabi bagh'), ('bhopal', 'raghunath nagar'), ('bhopal', 'raj deo colony'), ('bhopal', 'rajdeo colony'), ('bhopal', 'ram nagar colony'),
    ('bhopal', 'rohit nagar'), ('bhopal', 'royal market'), ('bhopal', 'rusalli'), ('bhopal', 'saket nagar'), ('bhopal', 'sankhedi'), ('bhopal', 'semra'),
    ('bhopal', 'shahjahanabad'), ('bhopal', 'shahpura'), ('bhopal', 'shahpura sector a'), ('bhopal', 'shahpura sector a and b'), ('bhopal', 'shahpura sector b'), ('bhopal', 'shakti nagar'),
    ('bhopal', 'shivaji nagar'), ('bhopal', 'shivaji ngr'), ('bhopal', 'sona giri'), ('bhopal', 'sonagiri'), ('bhopal', 'south tt nagar'), ('bhopal', 't t nagar'),
    ('bhopal', 't.t. nagar'), ('bhopal', 'teela jamalpura'), ('bhopal', 'tila jamalpura'), ('bhopal', 'trilanga'), ('bhopal', 'tt nagar'), ('bhopal', 'tulsi nagar'),
    ('bhopal', 'vardhaman colony'), ('bhopal', 'vardhman colony'), ('bhopal', 'अमरावद खुर्द'), ('bhopal', 'अयोध्या नगर'), ('bhopal', 'अरविंद विहार'), ('bhopal', 'अरेरा कालोनी'),
    ('bhopal', 'अरेरा कॉलोनी'), ('bhopal', 'आनंद नगर'), ('bhopal', 'आराधना नगर'), ('bhopal', 'आशा निकेतन'), ('bhopal', 'इंदिरा गांधी'), ('bhopal', 'इंद्रपुरी'),
    ('bhopal', 'इब्राहिमगंज'), ('bhopal', 'इस्लामपुरा'), ('bhopal', 'ईदगाह हिल्स'), ('bhopal', 'एनआरआई कॉलोनी'), ('bhopal', 'एम.पी. नगर'), ('bhopal', 'एमपी नगर'),
    ('bhopal', 'एयरपोर्ट'), ('bhopal', 'ऐशबाग'), ('bhopal', 'कटारा'), ('bhopal', 'कटारा हिल्स'), ('bhopal', 'कपडा मिल'), ('bhopal', 'करोंद'),
    ('bhopal', 'कस्तूरबा'), ('bhopal', 'कस्तूरबा नगर'), ('bhopal', 'कान्हा कुंज'), ('bhopal', 'कुशाभाऊ ठाकरे'), ('bhopal', 'कोटरा'), ('bhopal', 'कोटरा सुल्तानाबाद'),
    ('bhopal', 'कोलार'), ('bhopal', 'कोलार रोड'), ('bhopal', 'कोह-ए-फिजा'), ('bhopal', 'खजूरीकलां'), ('bhopal', 'गीतांजली'), ('bhopal', 'गुरूनानक देव'),
    ('bhopal', 'गुलमोहर'), ('bhopal', 'गुलमोहर कॉलोनी'), ('bhopal', 'गोपाल नगर'), ('bhopal', 'गोविंदपुरा'), ('bhopal', 'गोविंदपुरा औद्योगिक क्षेत्र'), ('bhopal', 'गोस्वामी तुलसीदास'),
    ('bhopal', 'गौतम नगर'), ('bhopal', 'गौतमबुद्ध'), ('bhopal', 'चांदबढ'), ('bhopal', 'चार इमली'), ('bhopal', 'चूना भट्टी'), ('bhopal', 'चूनाभट्टी'),
    ('bhopal', 'छत्रपति शिवाजी'), ('bhopal', 'छोला'), ('bhopal', 'जवाहरलाल नेहरू'), ('bhopal', 'जहांगीराबाद'), ('bhopal', 'जाटखेड़ी'), ('bhopal', 'जानकी नगर'),
    ('bhopal', 'जे.पी. नगर'), ('bhopal', 'जैन मंदिर'), ('bhopal', 'टीटी नगर'), ('bhopal', 'टीला जमालपुरा'), ('bhopal', 'डाॅ. अम्बेडकर'), ('bhopal', 'डाॅ. राजेन्द्र प्रसाद'),
    ('bhopal', 'तुलसी नगर'), ('bhopal', 'त्रिलंगा'), ('bhopal', 'दशहरा मैदान अशोका गार्डन'), ('bhopal', 'दानिश कुंज'), ('bhopal', 'दानिश नगर'), ('bhopal', 'नरेला शंकरी'),
    ('bhopal', 'नवजीवन कॉलोनी'), ('bhopal', 'नवीन नगर'), ('bhopal', 'नवीबाग'), ('bhopal', 'नारियल खेड़ा'), ('bhopal', 'निशात कॉलोनी'), ('bhopal', 'नील सागर कॉलोनी'),
    ('bhopal', 'नीलबड़'), ('bhopal', 'नेहरू नगर'), ('bhopal', 'पंजाबी बाग'), ('bhopal', 'पंडित मदन मोहन मालवीय'), ('bhopal', 'पटेल नगर'), ('bhopal', 'पण्डित रविशंकर शुक्ल'),
    ('bhopal', 'पार्थसारथी एनक्लेव'), ('bhopal', 'बडवई'), ('bhopal', 'बरकतउल्लाह'), ('bhopal', 'बरखेड़ा पठानी'), ('bhopal', 'बरखेडा बी.एच.ई.एल.'), ('bhopal', 'बाग फरहत अफजा'),
    ('bhopal', 'बाग मुंशी हुसैन खां'), ('bhopal', 'बागमुगालिया'), ('bhopal', 'बाबू जगजीवन राम'), ('bhopal', 'बावड़िया कलां'), ('bhopal', 'बावड़ियाकलां'), ('bhopal', 'बिजली कॉलोनी'),
    ('bhopal', 'भानपुर'), ('bhopal', 'भारत नगर'), ('bhopal', 'भेल'), ('bhopal', 'भेल टाउनशिप'), ('bhopal', 'भेल संगम कॉलोनी'), ('bhopal', 'भोपाल मेमोरियल अस्पताल'),
    ('bhopal', 'भौंरी'), ('bhopal', 'मंदाकिनी कॉलोनी'), ('bhopal', 'महात्मा गांधी'), ('bhopal', 'महाराणा प्रताप'), ('bhopal', 'महाराणा प्रताप नगर'), ('bhopal', 'महारानी लक्ष्मी बाई'),
    ('bhopal', 'महावीर स्वामी'), ('bhopal', 'महावीरगिरी'), ('bhopal', 'माणक विहार'), ('bhopal', 'मानक विहार'), ('bhopal', 'मिसरोद'), ('bhopal', 'मीनाल'),
    ('bhopal', 'मीनाल रेसीडेंसी'), ('bhopal', 'मुरली नगर'), ('bhopal', 'मोती मस्जिद'), ('bhopal', 'मोतीलाल नेहरू'), ('bhopal', 'मौलाना अबुल कलाम आजाद'), ('bhopal', 'रघुनाथ नगर'),
    ('bhopal', 'रतनपुर सड़क'), ('bhopal', 'रवीन्द्र नाथ टैगौर'), ('bhopal', 'राजदेव कॉलोनी'), ('bhopal', 'राजीव गाँधी'), ('bhopal', 'रानी अवंतीबाई'), ('bhopal', 'रानी कमलापति'),
    ('bhopal', 'राम नगर कॉलोनी'), ('bhopal', 'राम मंदिर'), ('bhopal', 'रायल मार्केट'), ('bhopal', 'रूसल्ली'), ('bhopal', 'रोहित नगर'), ('bhopal', 'लाल बहादुर शास्त्री'),
    ('bhopal', 'वर्धमान कॉलोनी'), ('bhopal', 'शक्ति नगर'), ('bhopal', 'शाहजहाँनाबाद'), ('bhopal', 'शाहपुरा'), ('bhopal', 'शाहपुरा सेक्टर ए'), ('bhopal', 'शाहपुरा सेक्टर ए और बी'),
    ('bhopal', 'शाहपुरा सेक्टर बी'), ('bhopal', 'शिवाजी नगर'), ('bhopal', 'सनखेड़ी'), ('bhopal', 'सर्वधर्म कोलार'), ('bhopal', 'साकेत नगर'), ('bhopal', 'साकेत शक्ति'),
    ('bhopal', 'साधु बासवानी'), ('bhopal', 'सुभाष चन्द्र बोस'), ('bhopal', 'सेमरा'), ('bhopal', 'सोनागिरि'), ('bhopal', 'सोनागिरी'), ('bhopal', 'स्वामी विवेकानंद'),
    ('bhopal', 'हथाईखेड़ा'), ('bhopal', 'हेमू कॉलोनी');

DO $$
DECLARE t text;
BEGIN
    FOREACH t IN ARRAY ARRAY['complaints', 'complaint_events', 'metoo', 'phones', 'reports', 'pushes', 'areas'] LOOP
        EXECUTE format('ALTER TABLE civic.%I ENABLE ROW LEVEL SECURITY', t);
        EXECUTE format('REVOKE ALL ON civic.%I FROM PUBLIC', t);
    END LOOP;
END $$;

-- The connection's scramble for one day, taken out of around_allow (0025) unchanged so that complaints can use it too.
CREATE FUNCTION around_who(p_day date) RETURNS bytea
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
    h    json := nullif(current_setting('request.headers', true), '')::json;
    addr text := trim(coalesce(h->>'cf-connecting-ip', regexp_replace(h->>'x-forwarded-for', '^.*,', ''), ''));
    me   bytea;
BEGIN
    -- one home or phone holds a whole IPv6 /64, so it counts as one connection
    BEGIN
        IF family(addr::inet) = 6 THEN addr := network(set_masklen(addr::inet, 64))::text; END IF;
    EXCEPTION WHEN invalid_text_representation THEN addr := ''; -- not an address
    END;
    DELETE FROM around_seen WHERE day < p_day;
    DELETE FROM around_salt WHERE day < p_day;
    INSERT INTO around_salt (day) VALUES (p_day) ON CONFLICT DO NOTHING;
    SELECT sha256(convert_to(s.salt || addr, 'UTF8')) INTO me FROM around_salt s WHERE s.day = p_day;
    RETURN me;
END $$;
CREATE OR REPLACE FUNCTION around_allow(p_day date, p_what text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
    me   bytea := around_who(p_day);
    used integer;
BEGIN
    -- the total comes first: its row lock makes a burst from one connection wait in line
    INSERT INTO around_seen AS s (day, who, what) VALUES (p_day, me, '*')
    ON CONFLICT (day, who, what) DO UPDATE SET n = s.n + 1 RETURNING s.n INTO used;
    IF used > 20 THEN RETURN false; END IF;
    INSERT INTO around_seen AS s (day, who, what) VALUES (p_day, me, p_what)
    ON CONFLICT (day, who, what) DO UPDATE SET n = s.n + 1 RETURNING s.n INTO used;
    RETURN used <= 3;
END $$;
-- Stops a script, not a neighbourhood: phones on one mobile network share addresses, so the caps are high.
CREATE FUNCTION civic.cap(p_what text, p_most int) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE used integer;
BEGIN
    INSERT INTO public.around_seen AS s (day, who, what) VALUES (civic.today(), public.around_who(civic.today()), p_what)
    ON CONFLICT (day, who, what) DO UPDATE SET n = s.n + 1 RETURNING s.n INTO used;
    IF used > p_most THEN RAISE EXCEPTION 'busy'; END IF;
END $$;

-- Phone numbers and email addresses are taken out of anything typed. The page does it first; this is for anyone who skips the page.
CREATE FUNCTION civic.redact(p text) RETURNS text LANGUAGE sql IMMUTABLE AS $$
    SELECT trim(regexp_replace(regexp_replace(regexp_replace(translate(p, '०१२३४५६७८९', '0123456789'),
        '[^\s@]+@[^\s@]+', '[removed]', 'g'), '\+?\d(?:[\s().-]*\d){7,}', '[removed]', 'g'), '\s+', ' ', 'g'))
$$;
-- Words that may name a private person, or abuse: a person reads it before the department does. A false alarm only costs a look.
CREATE FUNCTION civic.doubt(p text) RETURNS text LANGUAGE sql IMMUTABLE AS $$
    SELECT CASE
        WHEN p ~* '\m(chut\w*|madar\s?chod\w*|b(eh|ah?e)n\s?chod\w*|bhosd\w*|gaa?ndu?|randi|haraa?m\w*|kamin[ae]|fuck\w*|bastard|bitch|asshole)\M|चूति|मादरचोद|बहनचोद|भोसड़|गांडू|रंडी|हरामी|कमीन' THEN 'abusive word'
        WHEN p ~* '\m(mr|mrs|ms|shri|shree|smt|shrimati|kumari|neighbou?r\w*|padosi\w*|landlord|makan malik|owner)\M|श्री|सुश्री|पड़ोसी|मकान मालिक' THEN 'may name a person' END
$$;

CREATE FUNCTION civic.find(p_code text) RETURNS civic.complaints LANGUAGE plpgsql STABLE AS $$
DECLARE c civic.complaints;
BEGIN
    SELECT * INTO c FROM civic.complaints x WHERE x.code = upper(trim(p_code)) AND x.status <> 'uploading';
    IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
    RETURN c;
END $$;
CREATE FUNCTION civic.log(p_id bigint, p_kind text, p_note jsonb DEFAULT '{}') RETURNS void LANGUAGE sql AS $$
    INSERT INTO civic.complaint_events (complaint_id, kind, note) VALUES (p_id, p_kind, p_note)
    ON CONFLICT (complaint_id, on_day, kind) DO UPDATE SET note = excluded.note;
    UPDATE civic.pushes SET due = true WHERE complaint_id = p_id AND p_kind NOT IN ('registered', 'still_open', 'number', 'after_photo');
$$;
-- where an open complaint stands
CREATE FUNCTION civic.standing(c civic.complaints) RETURNS text LANGUAGE sql IMMUTABLE AS $$
    SELECT CASE WHEN c.official_to = 'cm' THEN 'escalated' WHEN c.sent_on IS NOT NULL THEN 'sent' ELSE 'registered' END
$$;
CREATE FUNCTION civic.has_photo(p uuid) RETURNS boolean LANGUAGE plpgsql STABLE AS $$
BEGIN
    RETURN EXISTS (SELECT 1 FROM storage.objects o WHERE o.bucket_id = 'complaints' AND o.name = p || '.jpg');
END $$;

-- ---------- what visitors can call

-- Step 1 of a complaint: the words. Answers with the code, the secret for this phone, and where the two photos go.
CREATE FUNCTION complaint_new(p_city text, p_need text, p_what text, p_area text, p_pin text, p_device text, p_look text,
                              p_ward int DEFAULT NULL, p_zone int DEFAULT NULL, p_name text DEFAULT NULL) RETURNS json
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_temp AS $$
DECLARE
    abc    text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
    secret text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
    v_look bit(64); v_code text; rnd bytea; c civic.complaints;
    v_what text := civic.redact(p_what); v_area text := civic.redact(p_area); v_name text := nullif(civic.redact(p_name), '');
BEGIN
    IF length(coalesce(p_device, '')) NOT BETWEEN 32 AND 80 OR coalesce(p_look, '') !~ '^[0-9a-f]{16}$' OR length(coalesce(v_what, '')) NOT BETWEEN 3 AND 140
       OR length(coalesce(v_area, '')) NOT BETWEEN 2 AND 60 OR length(v_name) > 60 THEN RAISE EXCEPTION 'bad_form'; END IF;
    IF EXISTS (SELECT 1 FROM civic.phones f WHERE f.who = civic.scramble(p_device) AND f.on_day > civic.today() - 3) THEN RAISE EXCEPTION 'too_soon'; END IF;
    PERFORM civic.cap('complaint', 50);
    v_look := ('x' || p_look)::bit(64);
    -- the same picture, even after another resize: at most 5 of its 64 marks differ
    IF EXISTS (SELECT 1 FROM civic.complaints x WHERE x.status NOT IN ('uploading', 'removed') AND x.made_on > civic.today() - 90
               AND bit_count(x.look # v_look) <= 5) THEN RAISE EXCEPTION 'same_photo'; END IF;
    LOOP
        rnd := uuid_send(gen_random_uuid());
        SELECT CASE p_city WHEN 'bhopal' THEN 'LIV-BPL-' WHEN 'dehradun' THEN 'LIV-DDN-' END || string_agg(substr(abc, get_byte(rnd, i) % 31 + 1, 1), '')
          INTO v_code FROM generate_series(0, 5) i;
        EXIT WHEN NOT EXISTS (SELECT 1 FROM civic.complaints x WHERE x.code = v_code);
    END LOOP;
    INSERT INTO civic.complaints (code, owner, city, need, what, area, area_ok, pin, ward, zone, name, look, hold)
    VALUES (v_code, civic.scramble(secret), p_city, p_need, v_what, v_area,
            EXISTS (SELECT 1 FROM civic.areas a WHERE a.city = p_city AND a.area = lower(v_area)),
            p_pin, p_ward, p_zone, v_name, v_look, civic.doubt(v_what || ' ' || v_area))
    RETURNING * INTO c;
    RETURN json_build_object('code', c.code, 'owner', secret, 'photo', c.photo || '.jpg', 'place', c.photo_place || '.jpg');
EXCEPTION WHEN check_violation OR not_null_violation THEN RAISE EXCEPTION 'bad_form';
END $$;

-- Step 2, once both photos are in: it becomes a complaint, and this phone's 3 days start.
CREATE FUNCTION complaint_done(p_code text, p_owner text, p_device text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_temp AS $$
DECLARE c civic.complaints;
BEGIN
    SELECT * INTO c FROM civic.complaints x WHERE x.code = p_code AND x.owner = civic.scramble(p_owner) AND x.status = 'uploading' FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
    IF NOT (civic.has_photo(c.photo) AND civic.has_photo(c.photo_place)) THEN RAISE EXCEPTION 'photo_missing'; END IF;
    IF length(coalesce(p_device, '')) NOT BETWEEN 32 AND 80 THEN RAISE EXCEPTION 'bad_form'; END IF;
    INSERT INTO civic.phones AS f (who, on_day) VALUES (civic.scramble(p_device), civic.today())
    ON CONFLICT (who) DO UPDATE SET on_day = excluded.on_day WHERE f.on_day <= civic.today() - 3;
    IF NOT FOUND THEN RAISE EXCEPTION 'too_soon'; END IF;
    UPDATE civic.complaints SET status = 'registered', made_on = civic.today(), last_on = civic.today() WHERE id = c.id;
    PERFORM civic.log(c.id, 'registered');
END $$;

-- What anyone may read. No text typed by a person except an approved place name.
CREATE VIEW public_complaints AS
SELECT c.code, c.city, c.need, CASE WHEN c.area_ok THEN c.area END AS area, c.pin, c.ward, c.zone, c.status,
       c.made_on, c.sent_on, c.closed_on, c.fixed_on, coalesce(c.fixed_on, (now() AT TIME ZONE 'Asia/Kolkata')::date) - c.made_on AS days,
       c.official_to, c.official_on, (SELECT count(*) FROM civic.metoo m WHERE m.complaint_id = c.id)::int AS metoo
  FROM civic.complaints c
 WHERE c.status NOT IN ('uploading', 'removed');

-- One complaint and its history. The official number is whole only for the phone that added it.
CREATE FUNCTION complaint_track(p_code text, p_owner text DEFAULT NULL) RETURNS json
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_temp AS $$
DECLARE c civic.complaints := civic.find(p_code); mine boolean := coalesce(c.owner = civic.scramble(p_owner), false);
BEGIN
    IF c.status = 'removed' THEN
        RETURN json_build_object('code', c.code, 'status', c.status, 'events',
            (SELECT json_agg(json_build_object('on', e.on_day, 'kind', e.kind, 'note', e.note)) FROM civic.complaint_events e WHERE e.complaint_id = c.id AND e.kind = 'removed'));
    END IF;
    RETURN (SELECT to_jsonb(v) FROM public.public_complaints v WHERE v.code = c.code) || jsonb_build_object(
        'mine', mine, 'after_on', CASE WHEN c.status <> 'fixed' THEN c.after_on END,
        'official_no', CASE WHEN mine THEN c.official_no WHEN length(c.official_no) > 6 THEN '…' || right(c.official_no, 3) WHEN c.official_no IS NOT NULL THEN '…' END,
        'events', (SELECT jsonb_agg(jsonb_build_object('on', e.on_day, 'kind', e.kind, 'note', e.note) ORDER BY e.on_day, e.id) FROM civic.complaint_events e WHERE e.complaint_id = c.id));
END $$;

-- What only the reporter's phone can say. after: asks to send an after-photo, and answers with where it goes.
CREATE FUNCTION complaint_say(p_code text, p_owner text, p_act text, p_no text DEFAULT NULL, p_to text DEFAULT NULL, p_on date DEFAULT NULL) RETURNS json
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_temp AS $$
DECLARE c civic.complaints := civic.find(p_code);
BEGIN
    IF c.owner IS DISTINCT FROM civic.scramble(p_owner) THEN RAISE EXCEPTION 'not_yours'; END IF;
    IF c.status IN ('fixed', 'removed') THEN RAISE EXCEPTION 'closed'; END IF;
    IF p_act = 'number' THEN
        IF coalesce(p_no, '') !~ '^[A-Za-z0-9/ -]{3,40}$' OR coalesce(p_to, '') NOT IN ('dept', 'cm') OR p_on IS NULL OR p_on > civic.today() OR p_on < c.made_on - 60 THEN RAISE EXCEPTION 'bad_form'; END IF;
        UPDATE civic.complaints SET official_no = trim(p_no), official_to = p_to, official_on = p_on WHERE id = c.id RETURNING * INTO c;
        PERFORM civic.log(c.id, 'number', jsonb_build_object('to', p_to, 'date', p_on));
    ELSIF p_act = 'still_open' THEN PERFORM civic.log(c.id, 'still_open');
    ELSIF p_act = 'dept_closed' THEN
        UPDATE civic.complaints SET closed_on = coalesce(closed_on, civic.today()) WHERE id = c.id;
        PERFORM civic.log(c.id, 'dept_closed', '{"by": "resident"}');
    ELSIF p_act = 'after' THEN
        -- a new place each time, so an earlier photo is never replaced silently
        UPDATE civic.complaints SET photo_after = gen_random_uuid(), after_on = NULL, started_at = now() WHERE id = c.id RETURNING * INTO c;
        RETURN json_build_object('photo', c.photo_after || '.jpg');
    ELSIF p_act = 'after_done' THEN
        IF c.photo_after IS NULL OR NOT civic.has_photo(c.photo_after) THEN RAISE EXCEPTION 'photo_missing'; END IF;
        UPDATE civic.complaints SET after_on = civic.today() WHERE id = c.id;
        PERFORM civic.log(c.id, 'after_photo');
    ELSE RAISE EXCEPTION 'bad_form';
    END IF;
    UPDATE civic.complaints SET last_on = civic.today(), status = civic.standing(c) WHERE id = c.id;
    RETURN NULL;
END $$;

CREATE FUNCTION complaint_metoo(p_code text, p_device text) RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_temp AS $$
DECLARE c civic.complaints := civic.find(p_code);
BEGIN
    IF c.status IN ('fixed', 'removed') THEN RAISE EXCEPTION 'closed'; END IF;
    IF length(coalesce(p_device, '')) NOT BETWEEN 32 AND 80 THEN RAISE EXCEPTION 'bad_form'; END IF;
    PERFORM civic.cap('metoo', 50);
    INSERT INTO civic.metoo (complaint_id, who) VALUES (c.id, civic.scramble(c.code || p_device)) ON CONFLICT DO NOTHING;
    IF FOUND THEN UPDATE civic.complaints SET last_on = civic.today(), status = civic.standing(c) WHERE id = c.id; END IF;
    RETURN (SELECT count(*) FROM civic.metoo m WHERE m.complaint_id = c.id);
END $$;

CREATE FUNCTION complaint_abuse(p_code text, p_why text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_temp AS $$
DECLARE c civic.complaints := civic.find(p_code);
BEGIN
    IF length(coalesce(p_why, '')) NOT BETWEEN 2 AND 200 THEN RAISE EXCEPTION 'bad_form'; END IF;
    PERFORM civic.cap('abuse', 10);
    INSERT INTO civic.reports (complaint_id, why) VALUES (c.id, civic.redact(p_why));
END $$;

CREATE FUNCTION complaint_push(p_code text, p_endpoint text, p_on boolean DEFAULT true) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_temp AS $$
DECLARE c civic.complaints := civic.find(p_code);
BEGIN
    IF NOT p_on THEN DELETE FROM civic.pushes WHERE complaint_id = c.id AND endpoint = p_endpoint; RETURN; END IF;
    IF c.status IN ('fixed', 'removed') THEN RAISE EXCEPTION 'closed'; END IF;
    PERFORM civic.cap('push', 20);
    IF (SELECT count(*) FROM civic.pushes p WHERE p.complaint_id = c.id) >= 200 THEN RAISE EXCEPTION 'busy'; END IF;
    INSERT INTO civic.pushes (complaint_id, endpoint) VALUES (c.id, p_endpoint) ON CONFLICT DO NOTHING;
EXCEPTION WHEN check_violation OR not_null_violation THEN RAISE EXCEPTION 'bad_form';
END $$;

-- True while a photo with this random name is expected. The bucket's only upload rule asks this.
CREATE FUNCTION complaint_upload_ok(p_name text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_temp AS $$
    SELECT EXISTS (SELECT 1 FROM civic.complaints c WHERE c.started_at > now() - interval '30 minutes'
        AND (c.status = 'uploading' AND p_name IN (c.photo || '.jpg', c.photo_place || '.jpg')
             OR c.status NOT IN ('uploading', 'fixed', 'removed') AND c.after_on IS NULL AND p_name = c.photo_after || '.jpg'))
$$;

-- The private bucket: photos only, 3 MB at most. Uploads by that rule, no reading, no replacing. Does nothing where there is no storage (tests, CI).
CREATE FUNCTION civic.open_bucket() RETURNS void LANGUAGE plpgsql AS $$
BEGIN
    IF to_regclass('storage.objects') IS NULL THEN RETURN; END IF;
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types) VALUES ('complaints', 'complaints', false, 3145728, ARRAY['image/jpeg'])
    ON CONFLICT (id) DO UPDATE SET public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
    DROP POLICY IF EXISTS "complaint photos in" ON storage.objects;
    CREATE POLICY "complaint photos in" ON storage.objects FOR INSERT TO anon, authenticated
        WITH CHECK (bucket_id = 'complaints' AND public.complaint_upload_ok(name));
END $$;
DO $$
BEGIN
    PERFORM civic.open_bucket();
EXCEPTION WHEN others THEN -- collection must not stop for this; docs/complaints.md says how to do it by hand
    RAISE WARNING 'complaints bucket not set up: %', SQLERRM;
END $$;

DO $$
DECLARE f text; r text;
BEGIN
    REVOKE ALL ON FUNCTION around_who(date) FROM PUBLIC;
    REVOKE ALL ON public_complaints FROM PUBLIC;
    REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA civic FROM PUBLIC;
    FOREACH f IN ARRAY ARRAY['complaint_new(text,text,text,text,text,text,text,int,int,text)', 'complaint_done(text,text,text)', 'complaint_track(text,text)',
        'complaint_say(text,text,text,text,text,date)', 'complaint_metoo(text,text)', 'complaint_abuse(text,text)', 'complaint_push(text,text,boolean)', 'complaint_upload_ok(text)'] LOOP
        EXECUTE 'REVOKE ALL ON FUNCTION ' || f || ' FROM PUBLIC';
        FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
            IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN EXECUTE 'GRANT EXECUTE ON FUNCTION ' || f || ' TO ' || r; END IF;
        END LOOP;
    END LOOP;
    FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
            EXECUTE 'REVOKE ALL ON FUNCTION around_who(date) FROM ' || r;
            EXECUTE 'REVOKE ALL ON ALL TABLES IN SCHEMA civic FROM ' || r;
            EXECUTE 'REVOKE ALL ON public_complaints FROM ' || r;
            EXECUTE 'GRANT SELECT ON public_complaints TO ' || r;
        END IF;
    END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';
