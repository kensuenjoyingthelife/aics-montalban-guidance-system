// Generates a clean dummy masterlist: 1,500 Senior High students (750 Grade 11 + 750 Grade 12).
// Output: scripts/masterlist_1500.csv (for the app's Import Masterlist) + scripts/masterlist_1500.json.
// Does NOT touch the database. Run: node scripts/generate_masterlist_1500.mjs
import fs from 'fs';

// ---------- settings ----------
const PER_GRADE = 750;
const STRANDS = ['STEM', 'ABM', 'HUMSS', 'GAS', 'TVL-ICT'];
const SECTIONS_PER_STRAND = 3; // 750 / 5 strands = 150 per strand = 3 sections x 50
const PHONES = ['09677891074', '09932642464', '09940352091']; // test numbers given by the user
const EMAIL = 'khentandreitenchavez@gmail.com';
const MAX_PER_SURNAME = 8;
const MAX_PER_FIRST = 15;

// seeded random, so the same file comes out every run
let seed = 20261202;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const pick = (a) => a[Math.floor(rnd() * a.length)];
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ---------- names ----------
const SURNAMES = `ABAD ABAYA ABELLA ABELLANA ABRENICA ACOSTA ADVINCULA AGBAYANI AGCAOILI AGONCILLO AGUILAR AGUSTIN
ALCANTARA ALDANA ALFONSO ALMARIO ALMEDA ALONZO ALVAREZ AMANTE AMBROSIO ANDAYA ANGELES APOSTOL AQUINO ARAGON ARCEO
ARELLANO ARGUELLES ARIAS ARROYO ASUNCION ATIENZA AVILA AYSON BACANI BAGUIO BALAGTAS BALDOVINO BALUYOT BANAAG BARRERA
BARTOLOME BASILIO BATUNGBAKAL BAUTISTA BAYLON BELMONTE BENITEZ BERNARDO BITONG BONIFACIO BORJA BUENAVENTURA BUENAFLOR
CABALLERO CABRERA CALALANG CALDERON CAMACHO CAMPOS CANLAS CAPARAS CARANDANG CARPIO CASTILLO CASTRO CATACUTAN CAYABYAB
CELESTINO CHAN CHUA CO CONCEPCION CORDERO CORPUZ CRUZ CUSTODIO DABU DAGOHOY DALISAY DAVID DE CASTRO DE GUZMAN DE JESUS
DE LEON DE LOS REYES DE VERA DEL ROSARIO DELA CRUZ DELA PEÑA DELA ROSA DELOS SANTOS DIMAANO DIMACULANGAN DIZON DOMINGO
DUMLAO DURAN EBARLE ENRIQUEZ ESCALANTE ESGUERRA ESPINO ESPIRITU ESTRADA EUGENIO EVANGELISTA FAJARDO FELICIANO FERNANDEZ
FERRER FLORES FRANCISCO GABRIEL GALANG GALVEZ GAMBOA GARCIA GATCHALIAN GERONIMO GO GONZALES GUEVARRA GUTIERREZ HERNANDEZ
HERRERA IBARRA ILAGAN INFANTE JACINTO JAVIER JIMENEZ JOSE LABRADOR LACSON LAGMAN LAPID LARA LAUREL LAZARO LEGASPI LIM
LIWANAG LOPEZ LORENZO LUCERO LUMBAO LUNA MACAPAGAL MACARAEG MACASAET MADRIGAL MAGBANUA MAGLAQUI MAGNO MAGSAYSAY MALABANAN
MALLARI MANALANG MANALO MANANSALA MANGALINDAN MANUEL MARAÑON MARQUEZ MARTINEZ MATEO MEDINA MENDOZA MERCADO MIRANDA MOLINA
MONTEMAYOR MORALES NAVARRO NEPOMUCENO NICOLAS NOBLE OCAMPO OLIVAR ONG ORTEGA ORTIZ PABLO PADILLA PAGDANGANAN PALMA
PANGANIBAN PANGILINAN PASCUAL PATERNO PEREZ PINEDA PONCE PUNZALAN QUIAMBAO QUIMPO QUINTO QUIZON RAMIREZ RAMOS REYES
RIVERA ROBLES RODRIGUEZ ROJAS ROMERO ROQUE ROSALES ROXAS SALAZAR SALCEDO SALONGA SAMSON SAN JOSE SANCHEZ SANTIAGO
SANTOS SARMIENTO SAYSON SERRANO SIA SILVESTRE SISON SORIANO SUAREZ SY TABUENA TAGLE TALAG TAN TECSON TOLENTINO TORRES
TUAZON UMALI VALDEZ VALENCIA VALENZUELA VARGAS VELASCO VENTURA VERGARA VILLAFUERTE VILLAMOR VILLANUEVA VILLAR YAP YU
ZABALA ZAMORA ZULUETA`.split(/\s*\n\s*|\s+(?=[A-Z])/).flatMap((x) => x.split(/ (?=[A-Z]{2,}(?: |$))/)).map((s) => s.trim()).filter(Boolean);

const MALE = `AARON ADRIAN ALDRIN ALEXIS ALJON ANDREI ANGELO ANTHONY ARVIN BENEDICT BENJAMIN BRYAN CARL CARLO CEDRIC CHRISTIAN
CHRISTOPHER DANIEL DARWIN DAVE DENNIS DOMINIC EDWARD ELIJAH EMMANUEL ENZO ERWIN ETHAN EZEKIEL FRANCIS GABRIEL GERALD
GIAN HAROLD IAN IVAN JACOB JAMES JASPER JAY JEROME JESSE JOHN PAUL JOHN MARK JONATHAN JOSE JOSHUA JUAN JULIUS JUSTIN
KARL KENNETH KEVIN KYLE LANCE LAWRENCE LEXTER LUIS MARCO MARK MATTHEW MICHAEL MIGUEL NATHAN NEIL NICO NOEL PATRICK
PAOLO RAFAEL RALPH RANDY RENZ RICHARD ROBERT RODEL ROMMEL RYAN SAMUEL SEAN STEPHEN TIMOTHY TRISTAN VINCENT XANDER
ZACHARY ZIAN JOHN LLOYD JAN CARLO KIAN RHENZ`.trim().split(/\s+(?=[A-Z])/);

const FEMALE = `ABIGAIL ALEXA ALTHEA ANDREA ANGEL ANGELICA ANNE ARIANNE BEA BEATRICE BIANCA CAMILLE CARMELA CATHERINE CHARMAINE
CHLOE CLARISSE DANICA DIANNE ELAINE ELLA ERICA FAITH FRANCINE GABRIELLE GLADYS GRACE HANNAH HAZEL IRISH ISABELLA JAMIE
JANELLE JASMINE JENNIFER JOANNA JOY JULIANA KAREN KATHLEEN KATRINA KIMBERLY KRISTINE LARA LEA LIZA LORRAINE MAE MARIA
MARICEL MARIEL MARY GRACE MARY JOY MAXINE MIKAELA MONICA NICOLE PATRICIA PAULINE PRINCESS MAE RACHEL REGINE RHEA
ROSE ANN SAMANTHA SARAH SHAINE SOFIA STEPHANIE TRISHA VANESSA VERONICA YSABEL ZOE JANINE KYLA LOVELY ALYSSA RICA
ANGELINE CZARINA DAPHNE`.trim().split(/\s+(?=[A-Z])/);

// compound names were split above ("JOHN PAUL" -> "JOHN","PAUL"); rebuild them
const fixCompound = (list, compounds) => {
  const out = [];
  for (let i = 0; i < list.length; i++) {
    const two = `${list[i]} ${list[i + 1] ?? ''}`;
    if (compounds.includes(two)) { out.push(two); i++; } else out.push(list[i]);
  }
  return [...new Set(out)];
};
const M = fixCompound(MALE, ['JOHN PAUL', 'JOHN MARK', 'JOHN LLOYD', 'JAN CARLO']);
const F = fixCompound(FEMALE, ['MARY GRACE', 'MARY JOY', 'PRINCESS MAE', 'ROSE ANN']);
const SUR = [...new Set(fixCompound(SURNAMES.join(' ').split(' '), [
  'DE CASTRO', 'DE GUZMAN', 'DE JESUS', 'DE LEON', 'DE VERA', 'DEL ROSARIO', 'DELA CRUZ', 'DELA PEÑA', 'DELA ROSA',
  'DELOS SANTOS', 'SAN JOSE',
]).concat()).values()].filter((s) => !['DE', 'LOS', 'REYES'].includes(s) || s === 'REYES');
// "DE LOS REYES" is three words; add it back
SUR.push('DE LOS REYES');
const SURNAME_LIST = [...new Set(SUR)];
const PARENT_FIRST_F = ['MARILOU', 'ROSARIO', 'TERESITA', 'LORNA', 'CORAZON', 'MARITES', 'ELENA', 'GLORIA', 'NORMA', 'LIZA', 'CRISTINA', 'JOCELYN', 'MYRNA', 'EVELYN', 'AMELIA', 'REMEDIOS', 'LETICIA', 'JOSEFINA', 'MARIBEL', 'ROWENA', 'SHIRLEY', 'DOLORES', 'ANALYN', 'GEMMA', 'JUDITH'];
const PARENT_FIRST_M = ['ROGELIO', 'ERNESTO', 'ROLANDO', 'EDGARDO', 'DANILO', 'RODOLFO', 'ARMANDO', 'REYNALDO', 'ALFREDO', 'BENJAMIN', 'RICARDO', 'FERNANDO', 'EDUARDO', 'ROMEO', 'NESTOR', 'VIRGILIO', 'ARNEL', 'JOEL', 'RONALDO', 'WILFREDO', 'MANUEL', 'ROBERTO', 'GERARDO', 'LEONARDO', 'SERGIO'];
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.replace(/[QXZ]/g, '').split('');

// ---------- build students ----------
const TOTAL = PER_GRADE * 2;
const usedName = new Set();
const surCount = {};
const firstCount = {};
const people = [];
let guard = 0;
while (people.length < TOTAL) {
  if (++guard > 1e6) throw new Error('Not enough name variety');
  const female = people.length % 2 === 0;
  const first = pick(female ? F : M);
  const sur = pick(SURNAME_LIST);
  const key = `${sur}|${first}`;
  if (usedName.has(key) || (surCount[sur] || 0) >= MAX_PER_SURNAME || (firstCount[first] || 0) >= MAX_PER_FIRST) continue;
  if (first.length > 20 || sur.length > 15) continue;
  usedName.add(key);
  surCount[sur] = (surCount[sur] || 0) + 1;
  firstCount[first] = (firstCount[first] || 0) + 1;
  people.push({ sur, first, female, mi: pick(LETTERS) });
}
shuffle(people);

const rows = [];
let phoneTurn = 0;
for (const [g, prefix] of [['11', '25'], ['12', '26']]) {
  const group = people.splice(0, PER_GRADE);
  // keep 50/50 in every section: deal girls and boys alternately
  const girls = group.filter((p) => p.female);
  const boys = group.filter((p) => !p.female);
  const dealt = [];
  while (girls.length || boys.length) { if (girls.length) dealt.push(girls.pop()); if (boys.length) dealt.push(boys.pop()); }
  let n = 0;
  for (const strand of STRANDS) {
    for (let sec = 1; sec <= SECTIONS_PER_STRAND; sec++) {
      for (let k = 0; k < 50; k++) {
        const p = dealt[n];
        n++;
        const rel = rnd() < 0.55 ? 'Mother' : rnd() < 0.78 ? 'Father' : 'Guardian';
        const pSur = rel === 'Father' ? p.sur : rel === 'Mother' && rnd() < 0.3 ? p.sur : pick(SURNAME_LIST);
        const pFirst = rel === 'Father' ? pick(PARENT_FIRST_M) : rel === 'Mother' ? pick(PARENT_FIRST_F) : pick(rnd() < 0.5 ? PARENT_FIRST_F : PARENT_FIRST_M);
        const parentPhone = PHONES[phoneTurn % 3];
        const studentPhone = PHONES[(phoneTurn + 1) % 3];
        phoneTurn++;
        rows.push({
          studentNumber: `${prefix}-${String(n).padStart(4, '0')}`,
          surname: p.sur,
          firstName: p.first,
          mi: `${p.mi}.`,
          grade: `Grade ${g}`,
          section: `${strand} ${sec}`,
          parentName: `${pSur}, ${pFirst} ${pick(LETTERS)}.`,
          relationship: rel,
          parentPhone,
          parentEmail: EMAIL,
          studentPhone,
        });
      }
    }
  }
  // numbers follow a shuffled order inside the grade, so a section is not one block of numbers
}
// re-number each grade in shuffled order so neighbours in the file come from different sections
for (const prefix of ['25', '26']) {
  const grade = rows.filter((r) => r.studentNumber.startsWith(prefix));
  const nums = shuffle(grade.map((r) => r.studentNumber));
  grade.forEach((r, i) => (r.studentNumber = nums[i]));
}
rows.sort((a, b) => a.studentNumber.localeCompare(b.studentNumber));
// no two neighbouring rows may share a surname: swap student numbers until they are apart
for (let pass = 0; pass < 50; pass++) {
  let moved = false;
  for (let i = 1; i < rows.length; i++) {
    if (rows[i].surname !== rows[i - 1].surname) continue;
    const prefix = rows[i].studentNumber.slice(0, 2);
    const j = rows.findIndex((r, k) => Math.abs(k - i) > 2 && r.studentNumber.startsWith(prefix) && r.surname !== rows[i].surname
      && rows[k - 1]?.surname !== rows[i].surname && rows[k + 1]?.surname !== rows[i].surname
      && rows[i - 1].surname !== r.surname && rows[i + 1]?.surname !== r.surname);
    if (j < 0) continue;
    [rows[i].studentNumber, rows[j].studentNumber] = [rows[j].studentNumber, rows[i].studentNumber];
    [rows[i], rows[j]] = [rows[j], rows[i]];
    moved = true;
  }
  if (!moved) break;
}

// ---------- validate ----------
const problems = [];
const cells = rows.flatMap((r) => Object.values(r));
if (rows.length !== TOTAL) problems.push(`total ${rows.length}`);
if (cells.some((c) => typeof c !== 'string' || !c.trim() || c !== c.trim() || /\s{2}|[\r\n\t]/.test(c))) problems.push('blank or messy cell');
if (rows.some((r) => !/^09\d{9}$/.test(r.parentPhone) || !/^09\d{9}$/.test(r.studentPhone))) problems.push('bad phone');
if (rows.some((r) => r.parentPhone === r.studentPhone)) problems.push('parent phone = student phone');
if (new Set(rows.map((r) => r.studentNumber)).size !== TOTAL) problems.push('duplicate student number');
if (new Set(rows.map((r) => `${r.surname}|${r.firstName}`)).size !== TOTAL) problems.push('duplicate surname + first name');
if (rows.some((r) => r.firstName.length > 20 || r.surname.length > 15 || r.parentName.length > 35)) problems.push('name too long');
if (rows.some((r) => !/^[A-ZÑ .,-]+$/.test(`${r.surname}${r.firstName}${r.mi}${r.parentName}`))) problems.push('odd characters');
for (let i = 1; i < rows.length; i++) if (rows[i].surname === rows[i - 1].surname) { problems.push(`neighbour rows share surname at ${rows[i].studentNumber}`); break; }
const table = {};
for (const r of rows) table[`${r.grade} ${r.section}`] = (table[`${r.grade} ${r.section}`] || 0) + 1;
if (Object.values(table).some((v) => v !== 50)) problems.push('a section is not 50');

console.log('Total:', rows.length, '| Grade 11:', rows.filter((r) => r.grade === 'Grade 11').length, '| Grade 12:', rows.filter((r) => r.grade === 'Grade 12').length);
console.log('Unique surnames:', new Set(rows.map((r) => r.surname)).size, '| Unique first names:', new Set(rows.map((r) => r.firstName)).size);
console.log('Sections:', Object.keys(table).length, 'x 50 students each');
console.log('Problems:', problems.length ? problems : 'NONE');
if (problems.length) process.exit(1);

// ---------- write ----------
const header = ['Student Number', 'Surname', 'First Name', 'M.I.', 'Grade', 'Section', 'Parent/Guardian Name', 'Relationship', 'Parent Mobile', 'Parent Gmail', 'Student Mobile'];
const q = (v) => (/[",]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
const csv = [header.join(','), ...rows.map((r) => [r.studentNumber, r.surname, r.firstName, r.mi, r.grade, r.section, r.parentName, r.relationship, r.parentPhone, r.parentEmail, r.studentPhone].map(q).join(','))].join('\r\n');
fs.writeFileSync('scripts/masterlist_1500.csv', '﻿' + csv + '\r\n', 'utf8');
fs.writeFileSync('scripts/masterlist_1500.json', JSON.stringify(rows, null, 1));
console.log('Saved scripts/masterlist_1500.csv and scripts/masterlist_1500.json');
console.log('\nFirst 10 rows:');
console.table(rows.slice(0, 10).map((r) => ({ no: r.studentNumber, name: `${r.surname}, ${r.firstName} ${r.mi}`, class: `${r.grade} - ${r.section}`, parent: `${r.parentName} (${r.relationship})` })));
