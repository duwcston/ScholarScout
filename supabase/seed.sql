insert into scholarships (slug, name, provider, host_country, levels, fields, funding, coverage, eligibility, nationalities, duration, description, apply_url)
values ('chevening', 'Chevening Scholarships', 'UK Foreign, Commonwealth & Development Office', 'United Kingdom', array['Master']::text[], array['All']::text[], 'full', array['Tuition fees', 'Monthly living stipend', 'Return airfare', 'Visa and travel costs']::text[], array['Citizen of a Chevening-eligible country', 'Undergraduate degree', '2+ years of work experience', 'Return home for 2 years after the award']::text[], 'Chevening-eligible countries (160+)', '1 year', 'UK government''s global scholarship programme for future leaders, funding one-year master''s degrees at any UK university.', 'https://www.chevening.org/scholarships/');

insert into scholarships (slug, name, provider, host_country, levels, fields, funding, coverage, eligibility, nationalities, duration, description, apply_url)
values ('fulbright-foreign-student', 'Fulbright Foreign Student Program', 'U.S. Department of State', 'United States', array['Master', 'PhD']::text[], array['All']::text[], 'full', array['Tuition', 'Living stipend', 'Airfare', 'Health insurance']::text[], array['Apply through the Fulbright commission or U.S. embassy in your home country', 'Bachelor''s degree', 'Strong English proficiency']::text[], '150+ countries; deadlines and rules set per country', '1–2 years (master''s) / up to 4 years (PhD)', 'Flagship U.S. exchange scholarship for graduate study, research and teaching. Each country runs its own timeline.', 'https://foreign.fulbrightonline.org/');

insert into scholarships (slug, name, provider, host_country, levels, fields, funding, coverage, eligibility, nationalities, duration, description, apply_url)
values ('daad-epos', 'DAAD Scholarships for Master''s and PhD', 'German Academic Exchange Service (DAAD)', 'Germany', array['Master', 'PhD']::text[], array['Engineering', 'Natural Sciences', 'Social Sciences', 'Business & Economics', 'Environment & Agriculture', 'Medicine & Health']::text[], 'full', array['Monthly stipend (€934 master / €1,300 PhD)', 'Health insurance', 'Travel allowance', 'German language course']::text[], array['Bachelor''s degree with strong results', 'Typically 2+ years professional experience (development-related programs)', 'Admission to a participating German university']::text[], 'Developing and emerging countries (varies by program)', '12–48 months', 'Germany''s largest funder of international students. Use the DAAD database to find the exact program and deadline for your field.', 'https://www2.daad.de/deutschland/stipendium/datenbank/en/21148-scholarship-database/');

insert into scholarships (slug, name, provider, host_country, levels, fields, funding, coverage, eligibility, nationalities, duration, description, apply_url)
values ('erasmus-mundus', 'Erasmus Mundus Joint Masters', 'European Union', 'European Union', array['Master']::text[], array['All']::text[], 'full', array['Tuition', 'Travel and installation costs', 'Monthly living allowance (~€1,400)']::text[], array['Bachelor''s degree', 'Apply directly to each consortium''s program', 'Programme-specific language requirements']::text[], 'Worldwide', '1–2 years, study in 2+ European countries', 'Integrated master''s programs delivered by universities in several European countries, with full EU scholarships. Deadlines differ per program.', 'https://erasmus-plus.ec.europa.eu/opportunities/individuals/students/erasmus-mundus-joint-masters');

insert into scholarships (slug, name, provider, host_country, levels, fields, funding, coverage, eligibility, nationalities, duration, description, apply_url)
values ('gates-cambridge', 'Gates Cambridge Scholarship', 'Gates Cambridge Trust', 'United Kingdom', array['Master', 'PhD']::text[], array['All']::text[], 'full', array['Full University of Cambridge fees', 'Maintenance allowance', 'Airfare', 'Inbound visa costs']::text[], array['Non-UK citizen', 'Admission to University of Cambridge', 'Outstanding academic record, leadership potential, commitment to improving others'' lives']::text[], 'Any non-UK country', '1–4 years', 'Full-cost scholarships for outstanding applicants from outside the UK to study at the University of Cambridge.', 'https://www.gatescambridge.org/apply/');

insert into scholarships (slug, name, provider, host_country, levels, fields, funding, coverage, eligibility, nationalities, duration, description, apply_url)
values ('rhodes', 'Rhodes Scholarship', 'Rhodes Trust', 'United Kingdom', array['Master', 'PhD']::text[], array['All']::text[], 'full', array['Oxford fees', 'Living stipend', 'Airfare']::text[], array['Citizen of an eligible constituency', 'Strong academic record', 'Leadership and service']::text[], 'Eligible constituencies (India, South Africa, Kenya, USA, etc.)', '2–3 years', 'The world''s oldest international scholarship, funding postgraduate study at the University of Oxford. Deadlines vary by constituency.', 'https://www.rhodeshouse.ox.ac.uk/scholarships/the-rhodes-scholarship/');

insert into scholarships (slug, name, provider, host_country, levels, fields, funding, coverage, eligibility, nationalities, duration, description, apply_url)
values ('commonwealth-masters', 'Commonwealth Master''s Scholarships', 'Commonwealth Scholarship Commission (UK)', 'United Kingdom', array['Master']::text[], array['Engineering', 'Natural Sciences', 'Social Sciences', 'Medicine & Health', 'Environment & Agriculture', 'Business & Economics']::text[], 'full', array['Tuition', 'Monthly stipend', 'Airfare', 'Thesis grant']::text[], array['Citizen of a low- or middle-income Commonwealth country', 'First-class or upper second-class degree', 'Cannot afford UK study without the award']::text[], 'Low and middle income Commonwealth countries', '1 year', 'Funds students from developing Commonwealth countries for master''s study in the UK, with development impact as a focus.', 'https://cscuk.fcdo.gov.uk/scholarships/commonwealth-masters-scholarships/');

insert into scholarships (slug, name, provider, host_country, levels, fields, funding, coverage, eligibility, nationalities, duration, description, apply_url)
values ('australia-awards', 'Australia Awards Scholarships', 'Australian Government (DFAT)', 'Australia', array['Master', 'PhD']::text[], array['All']::text[], 'full', array['Tuition', 'Return air travel', 'Living expenses contribution', 'Health cover']::text[], array['Citizen of an eligible Indo-Pacific, African or Middle Eastern country', 'Return home after study', 'Meet university admission requirements']::text[], 'Eligible developing countries', 'Up to 4 years', 'Long-term development scholarships for study at Australian universities. Dates vary by country.', 'https://www.dfat.gov.au/people-to-people/australia-awards/australia-awards-scholarships');

insert into scholarships (slug, name, provider, host_country, levels, fields, funding, coverage, eligibility, nationalities, duration, description, apply_url)
values ('mext', 'MEXT Scholarship (Japanese Government)', 'Ministry of Education, Culture, Sports, Science and Technology', 'Japan', array['Master', 'PhD']::text[], array['All']::text[], 'full', array['Tuition exemption', 'Monthly allowance (¥144,000–¥145,000)', 'Airfare']::text[], array['Under 35 years old', 'Apply via the Japanese embassy (or directly through a university)', 'Bachelor''s degree for master''s; master''s for PhD']::text[], 'Countries with Japanese diplomatic relations', '2–5 years', 'Fully funded Japanese Government scholarship for graduate students, including a Japanese-language preparatory year when needed.', 'https://www.studyinjapan.go.jp/en/planning/scholarships/');

insert into scholarships (slug, name, provider, host_country, levels, fields, funding, coverage, eligibility, nationalities, duration, description, apply_url)
values ('swedish-institute-sisgp', 'Swedish Institute Scholarships for Global Professionals', 'Swedish Institute', 'Sweden', array['Master']::text[], array['All']::text[], 'full', array['Tuition', 'Living allowance (SEK 15,000/month)', 'Travel grant', 'Insurance']::text[], array['Citizen of an eligible country', '3,000+ hours of work experience', 'Leadership experience', 'Admitted to a Swedish master''s program']::text[], 'Eligible countries in Africa, Asia, Europe and the Americas', '1–2 years', 'Scholarships for master''s studies in Sweden for professionals with leadership potential.', 'https://si.se/en/apply/scholarships/swedish-institute-scholarships-for-global-professionals/');

insert into scholarships (slug, name, provider, host_country, levels, fields, funding, coverage, eligibility, nationalities, duration, description, apply_url)
values ('gks', 'Global Korea Scholarship (GKS)', 'National Institute for International Education (NIIED)', 'South Korea', array['Master', 'PhD']::text[], array['All']::text[], 'full', array['Tuition', 'Monthly allowance (KRW 900,000–1,000,000)', 'Airfare', 'Korean language training (1 year)', 'Medical insurance']::text[], array['Under 40 years old', 'Bachelor''s degree for master''s; master''s for PhD', 'Apply via embassy or a Korean university']::text[], 'Worldwide (country quotas apply)', '3-4 years (includes 1 year of Korean language)', 'Korean government''s flagship scholarship covering a year of Korean language plus a full graduate degree.', 'https://www.studyinkorea.go.kr/en/main.do');

insert into scholarships (slug, name, provider, host_country, levels, fields, funding, coverage, eligibility, nationalities, duration, description, apply_url)
values ('csc-china', 'Chinese Government Scholarship (CSC)', 'China Scholarship Council', 'China', array['Master', 'PhD']::text[], array['All']::text[], 'full', array['Tuition waiver', 'Accommodation', 'Monthly stipend (CNY 3,000–3,500)', 'Medical insurance']::text[], array['Non-Chinese citizen in good health', 'Bachelor''s degree for master''s; master''s for PhD', 'Apply via embassy or university channel']::text[], 'Non-Chinese citizens', '2–4 years', 'Full scholarship for international graduate students at Chinese universities. Application deadlines vary by channel and university.', 'https://www.csc.edu.cn/laihua');

insert into scholarships (slug, name, provider, host_country, levels, fields, funding, coverage, eligibility, nationalities, duration, description, apply_url)
values ('vanier', 'Vanier Canada Graduate Scholarships', 'Government of Canada', 'Canada', array['PhD']::text[], array['Natural Sciences', 'Engineering', 'Medicine & Health', 'Social Sciences', 'Humanities & Arts']::text[], 'partial', array['CAD 50,000 per year for 3 years']::text[], array['Nominated by a Canadian university', 'Doctoral student with leadership and academic excellence', 'Open to Canadian and international students']::text[], 'Canadian and international', '3 years', 'Prestigious doctoral scholarship for students studying at a Canadian institution. Application is through the university''s nomination process.', 'https://vanier.gc.ca/en/home-accueil.html');

insert into scholarships (slug, name, provider, host_country, levels, fields, funding, coverage, eligibility, nationalities, duration, description, apply_url)
values ('knight-hennessy', 'Knight-Hennessy Scholars', 'Stanford University', 'United States', array['Master', 'PhD']::text[], array['All']::text[], 'full', array['Full tuition', 'Living stipend', 'Travel', 'Leadership programming']::text[], array['Bachelor''s degree earned within last 8 years', 'Apply to a Stanford graduate program', 'Demonstrated leadership']::text[], 'Worldwide', 'Up to 3 years', 'Graduate scholarship at Stanford with a cross-disciplinary leadership program, open to any Stanford graduate field.', 'https://knight-hennessy.stanford.edu/');

insert into scholarships (slug, name, provider, host_country, levels, fields, funding, coverage, eligibility, nationalities, duration, description, apply_url)
values ('clarendon', 'Clarendon Scholarships', 'University of Oxford', 'United Kingdom', array['Master', 'PhD']::text[], array['All']::text[], 'full', array['Tuition and college fees', 'Living expenses']::text[], array['Apply to a graduate course at Oxford by its January deadline', 'Outstanding academic achievement', 'Considered automatically upon application']::text[], 'Worldwide', 'Course length', 'Oxford''s flagship graduate scholarship, awarded to about 140 new students per year across all subjects.', 'https://www.ox.ac.uk/clarendon');

insert into scholarships (slug, name, provider, host_country, levels, fields, funding, coverage, eligibility, nationalities, duration, description, apply_url)
values ('eiffel', 'Eiffel Excellence Scholarship', 'Campus France / French Ministry for Europe and Foreign Affairs', 'France', array['Master', 'PhD']::text[], array['Engineering', 'Business & Economics', 'Law', 'Social Sciences', 'Natural Sciences']::text[], 'partial', array['Monthly allowance (€1,181 master / €1,400 PhD)', 'Return airfare', 'Health insurance', 'Cultural activities']::text[], array['Application submitted by a French higher-education institution', 'Under 30 (master''s) / under 35 (PhD)', 'Non-French citizen']::text[], 'Worldwide excluding France', '10–36 months', 'French government scholarship for international master''s and PhD students, nominated by the French host institution.', 'https://www.campusfrance.org/en/eiffel-scholarship-program-of-excellence');

insert into scholarships (slug, name, provider, host_country, levels, fields, funding, coverage, eligibility, nationalities, duration, description, apply_url)
values ('swiss-excellence', 'Swiss Government Excellence Scholarships', 'Swiss Confederation (SERI)', 'Switzerland', array['PhD']::text[], array['All']::text[], 'partial', array['Monthly stipend (CHF 1,920)', 'Tuition exemption', 'Health insurance', 'Housing allowance', 'Flight ticket']::text[], array['Master''s degree', 'Research proposal accepted by a Swiss professor', 'Apply via the Swiss embassy or your home country''s nominating authority']::text[], 'Eligible countries', 'Up to 3 years', 'Research and PhD scholarships in Switzerland for foreign researchers and artists.', 'https://www.sbfi.admin.ch/sbfi/en/home/education/scholarships-and-grants/swiss-government-excellence-scholarships.html');

insert into scholarships (slug, name, provider, host_country, levels, fields, funding, coverage, eligibility, nationalities, duration, description, apply_url)
values ('turkiye-burslari', 'Türkiye Scholarships', 'Presidency for Turks Abroad and Related Communities (YTB)', 'Türkiye', array['Master', 'PhD']::text[], array['All']::text[], 'full', array['Tuition', 'Monthly stipend', 'Accommodation', 'Health insurance', 'Roundtrip airfare', 'Turkish language course']::text[], array['Non-Turkish citizen', 'Under 30 (master''s) / under 35 (PhD)', 'Minimum 75% in previous degree']::text[], 'Worldwide excluding Türkiye', '2–4 years + 1 year language', 'Fully funded Turkish government scholarship for international students.', 'https://turkiyeburslari.gov.tr/');

insert into scholarships (slug, name, provider, host_country, levels, fields, funding, coverage, eligibility, nationalities, duration, description, apply_url)
values ('holland-scholarship', 'Holland Scholarship', 'Dutch Ministry of Education and participating universities', 'Netherlands', array['Master']::text[], array['All']::text[], 'partial', array['€5,000 one-time grant']::text[], array['Non-EEA citizen', 'Admitted to a participating Dutch institution', 'Not previously studied in the Netherlands']::text[], 'Non-EEA countries', 'First year', 'Contribution to study costs for international students at Dutch universities. Apply through your host institution.', 'https://www.studyinholland.nl/finances/holland-scholarship');

insert into scholarships (slug, name, provider, host_country, levels, fields, funding, coverage, eligibility, nationalities, duration, description, apply_url)
values ('singa', 'Singapore International Graduate Award (SINGA)', 'A*STAR, NTU, NUS, SUTD', 'Singapore', array['PhD']::text[], array['Natural Sciences', 'Engineering', 'Medicine & Health', 'Computer Science']::text[], 'full', array['Tuition', 'Monthly stipend (SGD 2,700–3,300)', 'Airfare grant', 'Settling-in allowance']::text[], array['Strong academic record', 'Bachelor''s or master''s in science or engineering', 'Research potential']::text[], 'Worldwide', '4 years', 'PhD award combining Singapore top research universities and A*STAR research institutes. Apply through the A*STAR scholarship applicant portal; deadline shown is from third-party sources, confirm on the official site.', 'https://www.a-star.edu.sg/Scholarships');

insert into scholarships (slug, name, provider, host_country, levels, fields, funding, coverage, eligibility, nationalities, duration, description, apply_url)
values ('msca-doctoral', 'Marie Skłodowska-Curie Doctoral Networks', 'European Commission', 'European Union', array['PhD']::text[], array['All']::text[], 'full', array['Salaried employment contract', 'Mobility allowance', 'Family allowance if eligible']::text[], array['Not yet awarded a doctorate', 'Must not have lived in the host country for more than 12 of the last 36 months', 'Apply to individual doctoral-network positions']::text[], 'Worldwide', '3 years', 'Paid PhD positions across Europe within international doctoral networks. Each position lists its own deadline.', 'https://marie-sklodowska-curie-actions.ec.europa.eu/');

insert into scholarships (slug, name, provider, host_country, levels, fields, funding, coverage, eligibility, nationalities, duration, description, apply_url)
values ('schwarzman', 'Schwarzman Scholars', 'Schwarzman Scholars, Tsinghua University', 'China', array['Master']::text[], array['Social Sciences', 'Business & Economics', 'Humanities & Arts']::text[], 'full', array['Tuition', 'Room and board', 'Round-trip travel', 'Health insurance', 'Stipend']::text[], array['Age 18–28', 'Bachelor''s degree', 'Leadership potential', 'English proficiency']::text[], 'Worldwide', '1 year', 'One-year master''s in Global Affairs at Tsinghua University in Beijing, fully funded.', 'https://www.schwarzmanscholars.org/admissions/');

insert into cycles (scholarship_id, intake_year, opens_on, deadline, basis)
select id, 2027, '2027-08-05', '2027-10-07', 'estimated' from scholarships where slug = 'chevening';

insert into cycles (scholarship_id, intake_year, opens_on, deadline, basis)
select id, 2027, '2027-02-01', '2027-05-31', 'estimated' from scholarships where slug = 'fulbright-foreign-student';

insert into cycles (scholarship_id, intake_year, opens_on, deadline, basis)
select id, 2027, '2027-08-01', '2027-10-31', 'estimated' from scholarships where slug = 'daad-epos';

insert into cycles (scholarship_id, intake_year, opens_on, deadline, basis)
select id, 2027, '2026-10-01', '2027-01-15', 'estimated' from scholarships where slug = 'erasmus-mundus';

insert into cycles (scholarship_id, intake_year, opens_on, deadline, basis)
select id, 2027, '2027-09-01', '2027-12-03', 'estimated' from scholarships where slug = 'gates-cambridge';

insert into cycles (scholarship_id, intake_year, opens_on, deadline, basis)
select id, 2027, '2027-06-01', '2027-08-15', 'estimated' from scholarships where slug = 'rhodes';

insert into cycles (scholarship_id, intake_year, opens_on, deadline, basis)
select id, 2026, '2026-09-15', '2026-12-15', 'estimated' from scholarships where slug = 'commonwealth-masters';

insert into cycles (scholarship_id, intake_year, opens_on, deadline, basis)
select id, 2027, '2027-02-01', '2027-04-30', 'estimated' from scholarships where slug = 'australia-awards';

insert into cycles (scholarship_id, intake_year, opens_on, deadline, basis)
select id, 2027, '2027-04-01', '2027-05-31', 'estimated' from scholarships where slug = 'mext';

insert into cycles (scholarship_id, intake_year, opens_on, deadline, basis)
select id, 2027, '2027-01-05', '2027-02-10', 'estimated' from scholarships where slug = 'swedish-institute-sisgp';

insert into cycles (scholarship_id, intake_year, opens_on, deadline, basis)
select id, 2027, '2027-02-12', '2027-02-25', 'estimated' from scholarships where slug = 'gks';

insert into cycles (scholarship_id, intake_year, opens_on, deadline, basis)
select id, 2027, '2027-01-10', '2027-04-30', 'estimated' from scholarships where slug = 'csc-china';

insert into cycles (scholarship_id, intake_year, opens_on, deadline, basis)
select id, 2027, '2027-08-01', '2027-11-05', 'estimated' from scholarships where slug = 'vanier';

insert into cycles (scholarship_id, intake_year, opens_on, deadline, basis)
select id, 2027, '2027-08-01', '2027-10-09', 'estimated' from scholarships where slug = 'knight-hennessy';

insert into cycles (scholarship_id, intake_year, opens_on, deadline, basis)
select id, 2027, '2026-09-15', '2027-01-20', 'estimated' from scholarships where slug = 'clarendon';

insert into cycles (scholarship_id, intake_year, opens_on, deadline, basis)
select id, 2027, '2026-10-15', '2027-01-08', 'estimated' from scholarships where slug = 'eiffel';

insert into cycles (scholarship_id, intake_year, opens_on, deadline, basis)
select id, 2027, '2027-07-01', '2027-09-30', 'estimated' from scholarships where slug = 'swiss-excellence';

insert into cycles (scholarship_id, intake_year, opens_on, deadline, basis)
select id, 2027, '2027-01-10', '2027-02-20', 'estimated' from scholarships where slug = 'turkiye-burslari';

insert into cycles (scholarship_id, intake_year, opens_on, deadline, basis)
select id, 2027, '2027-01-01', '2027-05-01', 'estimated' from scholarships where slug = 'holland-scholarship';

insert into cycles (scholarship_id, intake_year, opens_on, deadline, basis)
select id, 2026, null, '2026-12-01', 'estimated' from scholarships where slug = 'singa';

insert into cycles (scholarship_id, intake_year, opens_on, deadline, basis)
select id, 2027, '2026-11-01', '2027-03-01', 'estimated' from scholarships where slug = 'msca-doctoral';

insert into cycles (scholarship_id, intake_year, opens_on, deadline, basis)
select id, 2027, '2027-04-01', '2027-09-15', 'estimated' from scholarships where slug = 'schwarzman';
