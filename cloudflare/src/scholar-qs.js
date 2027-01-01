// School-published global QS positions, checked 2027-01-01. See tools/scholar-qs-sources.md.
// Editions belong to each source, not the date of publication or the current calendar year.
function fromPage(year, url, rows) {
  return rows.map(([id, name, rank]) => ({ id, name, rank, year, url }));
}

const ntu = 'https://www.ntu.edu.sg/about-us/facts-figures/university-rankings';
const ntuSubjectNews = 'https://www.ntu.edu.sg/news/detail/ntu-subjects-rank-among-world-s-best-in-qs-subject-rankings';
const ntuEngineering = 'https://www.ntu.edu.sg/admissions/undergraduate/programmes/by-college/college-of-engineering';
const melbourne = 'https://about.unimelb.edu.au/facts-and-figures';
const sydney = 'https://www.sydney.edu.au/about-us/our-world-rankings.html';

const schools = new Map([
  ['university-waterloo', {
    world: { rank: '113', year: '2027', url: 'https://uwaterloo.ca/news/waterloo-rises-2027-qs-world-university-rankings' },
    subjects: [
      ...fromPage('2026', 'https://uwaterloo.ca/engineering/news/waterloo-climbs-38th-qs-world-subject-rankings', [
        ['cs', 'Computer Science and Information Systems', '27'],
        ['ai', 'Data Science and Artificial Intelligence', '40'],
        ['ee', 'Electrical and Electronics Engineering', '30'],
        ['civil', 'Civil and Structural Engineering', '51-100'],
        ['chemical', 'Chemical Engineering', '89'],
        ['mech', 'Mechanical, Aeronautical and Manufacturing Engineering', '65'],
        ['architecture', 'Architecture and Built Environment', '51-100'],
        ['field-engineering', 'Engineering and Technology', '38'],
      ]),
      ...fromPage('2026', 'https://uwaterloo.ca/future-students/university-of-waterloo-ranking', [
        ['math', 'Mathematics', '29'],
      ]),
    ],
  }],
  ['university-british-columbia', {
    world: { rank: '45', year: '2027', url: 'https://www.ubc.ca/about/' },
    subjects: [
      ...fromPage('2026', 'https://www.cs.ubc.ca/about/numbers', [
        ['cs', 'Computer Science', '27'],
      ]),
      ...fromPage('2026', 'https://psych.ubc.ca/news/2026-ranking/', [
        ['psychology', 'Psychology', '21'],
      ]),
      ...fromPage('2026', 'https://www.grad.ubc.ca/node/115872', [
        ['sports', 'Sports-related subjects', '4'],
      ]),
      ...fromPage('2026', 'https://mining.ubc.ca/sites/default/files/2026-11/ubc-mining-grad-programs-webinar-nov-4-2026.pdf#page=7', [
        ['mining', 'Mineral & Mining Engineering', '7'],
      ]),
      ...fromPage('2026', 'https://engineering.ubc.ca/spotlight/why-engineering/one-of-canadas-best-engineering-programs', [
        ['field-engineering', 'Engineering & Technology', '29'],
      ]),
    ],
  }],
  ['university-toronto', {
    world: { rank: '32', year: '2027', url: 'https://www.utoronto.ca/about-u-of-t/quick-facts' },
    subjects: [
      ...fromPage('2026', 'https://www.engineering.utoronto.ca/about/annual-reports/by-the-numbers-2026/chapter-5-awards-rankings-2026/', [
        ['cs', 'Computer Science & Information Systems', '13'],
        ['ai', 'Data Science', '13'],
        ['ee', 'Electrical & Electronic Engineering', '16'],
        ['civil', 'Civil & Structural Engineering', '22'],
        ['chemical', 'Chemical Engineering', '30'],
        ['materials', 'Materials Science', '38'],
        ['mech', 'Mechanical, Aeronautical & Manufacturing Engineering', '35'],
        ['mining', 'Mineral & Mining Engineering', '13'],
        ['field-engineering', 'Engineering and Technology', '17'],
      ]),
      ...fromPage('2026', 'https://www.utoronto.ca/news/u-t-ranked-first-canada-among-top-17-globally-across-all-broad-subject-fields-qs', [
        ['nursing', 'Nursing', '4'],
        ['sports', 'Sports-related subjects', '6'],
        ['psychology', 'Psychology', '8'],
        ['education', 'Education and Training', '10'],
        ['english', 'English Language and Literature', '10'],
        ['philosophy', 'Philosophy', '10'],
        ['biology', 'Biological Sciences', '16'],
        ['communication', 'Communication and Media Studies', '21'],
        ['politics', 'Politics and International Studies', '22'],
      ]),
    ],
  }],
  ['university-oxford', {
    // The university's subject release does not establish an exact overall QS position.
    world: null,
    subjects: fromPage('2026', 'https://www.ox.ac.uk/news/2026-03-25-oxford-tops-qs-world-university-rankings-four-subjects-named-overall-top-humanities', [
      ['anatomy', 'Anatomy and Physiology', '1'],
      ['anthropology', 'Anthropology', '1'],
      ['geography', 'Geography', '1'],
      ['modern-languages', 'Modern Languages', '1'],
      ['field-arts', 'Arts and Humanities', '1'],
    ]),
  }],
  ['national-university-singapore-nus', {
    world: { rank: '10', year: '2027', url: 'https://masters.nus.edu.sg/home' },
    subjects: [
      ...fromPage('2026', 'https://www.comp.nus.edu.sg/news/nus-soc-4th-globally-in-computer-science-and-information-systems-3rd-in-data-science-ai-2026/', [
        ['cs', 'Computer Science and Information Systems', '4'],
        ['ai', 'Data Science and Artificial Intelligence', '3'],
      ]),
      ...fromPage('2026', 'https://cde.nus.edu.sg/news/six-nus-cde-programmes-in-the-global-top-10/', [
        ['civil', 'Civil & Structural Engineering', '2'],
        ['materials', 'Materials Science', '2'],
        ['chemical', 'Chemical Engineering', '3'],
        ['ee', 'Electrical & Electronics Engineering', '3'],
        ['mech', 'Mechanical, Aeronautical & Manufacturing Engineering', '3'],
        ['architecture', 'Architecture & Built Environment', '7'],
        ['art', 'Arts & Design', '19'],
      ]),
      ...fromPage('2026', 'https://news.nus.edu.sg/nus-leads-asia-in-the-qs-world-university-rankings-by-subject-2026/', [
        ['finance', 'Accounting & Finance', '10'],
        ['communication', 'Communication & Media Studies', '10'],
        ['sociology', 'Sociology', '10'],
        ['anatomy', 'Anatomy & Physiology', '7'],
        ['history', 'History', '9'],
        ['dentistry', 'Dentistry', '19'],
        ['music', 'Music', '26-50'],
        ['field-engineering', 'Engineering & Technology', '8'],
      ]),
    ],
  }],
  ['nanyang-technological-university-singapore-ntu', {
    world: { rank: '12', year: '2027', url: ntu },
    subjects: [
      ...fromPage('2026', 'https://www.ntu.edu.sg/computing/news-events/news/detail/no.-1-in-ai-worldwide--ntu-ccds-2026-rankings', [
        ['cs', 'Computer Science & Information Systems', '9'],
      ]),
      ...fromPage('2026', ntuSubjectNews, [
        ['ai', 'Data Science and Artificial Intelligence', '4'],
        ['ee', 'Electrical & Electronic Engineering', '4'],
        ['materials', 'Materials Science', '3'],
      ]),
      ...fromPage('2026', ntuEngineering, [
        ['chemical', 'Chemical Engineering', '6'],
      ]),
      ...fromPage('2026', ntuSubjectNews, [
        ['mech', 'Mechanical, Aeronautical & Manufacturing Engineering', '5'],
      ]),
      ...fromPage('2026', 'https://www.ntu.edu.sg/science/admissions', [
        ['math', 'Mathematics', '12'],
      ]),
      ...fromPage('2026', ntuEngineering, [
        ['chemistry', 'Chemistry', '8'],
      ]),
      ...fromPage('2026', ntuSubjectNews, [
        ['communication', 'Communication & Media Studies', '2'],
      ]),
      ...fromPage('2026', 'https://www.ntu.edu.sg/nie/news-events/news/detail/nie-ntu-singapore-ranked-8th-for-education-in-the-qs-world-university-rankings-2026-by-subject', [
        ['education', 'Education', '8'],
      ]),
      ...fromPage('2026', 'https://www.ntu.edu.sg/hass/news-events/news/detail/cohass-shows-up-strong-in-qs-world-university-rankings-by-subject-2026', [
        ['psychology', 'Psychology', '25'],
      ]),
      ...fromPage('2026', ntuEngineering, [
        ['field-engineering', 'Engineering & Technology', '10'],
      ]),
    ],
  }],
  ['university-hong-kong', {
    world: { rank: '11', year: '2027', url: 'https://www.hku.hk/en/about-hku' },
    subjects: fromPage('2026', 'https://admissions.hku.hk/explore/global-reputation', [
      ['ai', 'Data Science & Artificial Intelligence', '18'],
      ['civil', 'Civil & Structural Engineering', '20'],
      ['architecture', 'Architecture & Built Environment', '14'],
      ['dentistry', 'Dentistry', '2'],
      ['education', 'Education & Training', '5'],
      ['geography', 'Geography', '11'],
      ['finance', 'Accounting & Finance', '26'],
      ['law', 'Law & Legal Studies', '20'],
      ['english', 'English Language & Literature', '22'],
      ['sociology', 'Sociology', '24'],
      ['marketing', 'Marketing', '30'],
      ['nursing', 'Nursing', '30'],
    ]),
  }],
  ['university-melbourne', {
    world: { rank: '22', year: '2027', url: melbourne },
    subjects: fromPage('2026', melbourne, [
      ['cs', 'Computer Science & Information Systems', '31'],
      ['ai', 'Data Science & Artificial Intelligence', '31'],
      ['ee', 'Engineering - Electrical & Electronic', '43'],
      ['civil', 'Engineering - Civil & Structural', '29'],
      ['math', 'Mathematics', '44'],
      ['stats', 'Statistics & Operational Research', '51-100'],
      ['business', 'Business & Management Studies', '42'],
      ['finance', 'Accounting and Finance', '24'],
      ['economics', 'Economics and Econometrics', '43'],
      ['education', 'Education', '15'],
      ['law', 'Law', '11'],
      ['medicine', 'Medicine', '20'],
      ['psychology', 'Psychology', '20'],
      ['sports', 'Sports-related subjects', '=11'],
      ['music', 'Music', '26-50'],
      ['field-engineering', 'Engineering & Technology', '45'],
    ]),
  }],
  ['university-sydney', {
    world: { rank: '28', year: '2027', url: sydney },
    subjects: fromPage('2026', sydney, [
      ['math', 'Mathematics', '35'],
      ['finance', 'Accounting and finance', '27'],
      ['law', 'Law', '17'],
      ['medicine', 'Medicine', '26'],
      ['nursing', 'Nursing', '19'],
      ['pharmacy', 'Pharmacy and pharmacology', '20'],
      ['psychology', 'Psychology', '37'],
      ['sports', 'Sports-related subjects', '3'],
      ['vet', 'Veterinary science', '16'],
      ['english', 'English language and literature', '25'],
      ['geography', 'Geography', '24'],
    ]),
  }],
  ['massachusetts-institute-technology-mit', {
    world: { rank: '1', year: '2027', url: 'https://news.mit.edu/2026/qs-ranks-mit-worlds-no-1-university-0617' },
    subjects: fromPage('2026', 'https://news.mit.edu/2026/qs-world-university-rankings-rates-mit-no-1-12-subjects-0325', [
      ['cs', 'Computer Science and Information Systems', '1'],
      ['ai', 'Data Science and Artificial Intelligence', '1'],
      ['ee', 'Electrical and Electronic Engineering', '1'],
      ['chemical', 'Chemical Engineering', '1'],
      ['civil', 'Civil and Structural Engineering', '1'],
      ['materials', 'Materials Science', '1'],
      ['mech', 'Mechanical, Aeronautical, and Manufacturing Engineering', '1'],
      ['math', 'Mathematics', '1'],
      ['physics', 'Physics and Astronomy', '1'],
      ['biology', 'Biological Sciences', '2'],
      ['economics', 'Economics and Econometrics', '2'],
      ['marketing', 'Marketing', '2'],
      ['field-engineering', 'Engineering and Technology', '1'],
    ]),
  }],
  ['chinese-university-hong-kong-cuhk', {
    world: { rank: '18', year: '2027', url: 'https://admission.cuhk.edu.hk/introducing-cuhk/rankings/' },
    subjects: fromPage('2026', 'https://admission.cuhk.edu.hk/introducing-cuhk/rankings/', [
      ['nursing', 'Nursing', '6'],
      ['communication', 'Communication & Media Studies', '16'],
      ['geography', 'Geography', '21'],
      ['education', 'Education', '24'],
    ]),
  }],
  ['hong-kong-university-science-technology', {
    world: { rank: '33', year: '2027', url: 'https://hkust.edu.hk/qs-hong-kong-university-ranking.html' },
    subjects: fromPage('2026', 'https://hkust.edu.hk/about/ranking/engineering', [
      ['cs', 'Computer Science & Information Systems', '33'],
      ['ai', 'Data Science & Artificial Intelligence', '25'],
      ['ee', 'Electrical & Electronic Engineering', '33'],
      ['civil', 'Civil & Structural Engineering', '27'],
      ['mech', 'Mechanical Engineering', '41'],
      ['chemical', 'Chemical Engineering', '70'],
      ['field-engineering', 'Engineering & Technology', '40'],
    ]),
  }],
  ['ucl', {
    world: { rank: '=8', year: '2027', url: 'https://www.ucl.ac.uk/news/2026/jun/ucl-ranked-joint-eighth-qs-world-university-rankings-2027' },
    subjects: fromPage('2026', 'https://www.ucl.ac.uk/news/2026/mar/prestigious-qs-rankings-elevate-ucl-global-top-10-four-more-subjects', [
      ['education', 'Education', '1'],
      ['architecture', 'Architecture & Built Environment', '1'],
      ['biology', 'Biological Sciences', '9'],
      ['pharmacy', 'Pharmacy & Pharmacology', '3'],
      ['psychology', 'Psychology', '5'],
      ['medicine', 'Medicine', '6'],
    ]),
  }],
  ['university-warwick', {
    world: { rank: '68', year: '2027', url: 'https://warwick.ac.uk/fac/soc/pais/othernews/warwick-rises-in/' },
    subjects: fromPage('2026', 'https://warwick.ac.uk/news/pressreleases/warwick-surges-in/', [
      ['math', 'Mathematics', '28'],
      ['stats', 'Statistics & Operational Research', '27'],
      ['economics', 'Economics & Econometrics', '25'],
      ['business', 'Business & Management Studies', '35'],
      ['finance', 'Accounting & Finance', '39'],
    ]),
  }],
  ['imperial-college-london', {
    world: { rank: '2', year: '2027', url: 'https://www.imperial.ac.uk/study/student-life/reputation/' },
    subjects: fromPage('2026', 'https://www.imperial.ac.uk/study/student-life/reputation/', [
      ['chemical', 'Chemical Engineering', '4'],
      ['civil', 'Civil Engineering', '7'],
      ['mech', 'Mechanical Engineering', '9'],
      ['petroleum', 'Petroleum Engineering', '5'],
      ['math', 'Mathematics', '8'],
    ]),
  }],
  ['university-edinburgh', {
    world: { rank: '35', year: '2027', url: 'https://study.ed.ac.uk/undergraduate/rankings' },
    subjects: fromPage('2026', 'https://informatics.ed.ac.uk/about/our-reputation', [
      ['cs', 'Computer Science and Information Systems', '22'],
      ['ai', 'Data Science and Artificial Intelligence', '30'],
    ]),
  }],
  ['university-bristol', {
    world: { rank: '57', year: '2027', url: 'https://www.bristol.ac.uk/news/2026/june/university-of-bristol-ranked-8th-in-uk-in-latest-qs-world-university-rankings.html' },
    subjects: fromPage('2026', 'https://www.bristol.ac.uk/news/2026/march/record-number-of-university-of-bristol-subjects-ranked-among-the-top-20-in-the-world.html', [
      ['geography', 'Geography', '15'],
      ['geology', 'Geology', '17'],
      ['earth', 'Earth and Marine Sciences', '18'],
    ]),
  }],
  ['university-manchester', {
    world: { rank: '40', year: '2027', url: 'https://www.manchester.ac.uk/about/rankings/index.htm' },
    subjects: [
      ...fromPage('2026', 'https://www.manchester.ac.uk/study/undergraduate/courses/2027/03340/beng-chemical-engineering/', [
        // Keep the existing course label for saved selections (Chemical Engineering).
        ['chemical', 'Engineering - Chemical', '17'],
      ]),
      ...fromPage('2026', 'https://www.alliancembs.manchester.ac.uk/study/undergraduate/bsc-hons-accounting/', [
        ['finance', 'Accounting and Finance', '21'],
      ]),
    ],
  }],
  ['hong-kong-polytechnic-university', {
    world: { rank: '50', year: '2027', url: 'https://www.polyu.edu.hk/media/media-releases/2026/0618_polyu-rises-steadily-in-the-latest-qs-world-university-rankings-global-top-50/' },
    subjects: fromPage('2026', 'https://www.polyu.edu.hk/media/media-releases/2026/0325_polyu-ranked-top-30-globally-for-five-subjects-in-qs-world-university-rankings-by-subject-2026/', [
      ['civil', 'Civil & Structural Engineering', '18'],
      ['architecture', 'Architecture & Built Environment', '21'],
      ['nursing', 'Nursing', '18'],
      ['art', 'Art & Design', '24'],
    ]),
  }],
  ['city-university-hong-kong', {
    world: null,
    subjects: fromPage('2026', 'https://www.cs.cityu.edu.hk/about-us/recognitions-achievements', [
      ['cs', 'Computer Science and Information Systems', '67'],
    ]),
  }],
  ['mcgill-university', {
    world: { rank: '30', year: '2027', url: 'https://reporter.mcgill.ca/mcgill-remains-canadas-top-university-in-2027-qs-world-university-rankings/' },
    subjects: fromPage('2026', 'https://reporter.mcgill.ca/mcgill-among-worlds-best-universities-in-qs-rankings-by-subject/', [
      ['mining', 'Engineering - Mineral and Mining', '2'],
      ['math', 'Mathematics', '55'],
      ['business', 'Business & Management Studies', '44'],
      ['music', 'Music', '=13'],
      ['field-engineering', 'Engineering & Technology', '41'],
    ]),
  }],
  ['university-alberta', {
    world: { rank: '96', year: '2027', url: 'https://www.ualberta.ca/en/folio/2026/06/uofa-ranks-fourth-in-canada-and-among-worlds-top-100-in-latest-qs-rankings.html' },
    subjects: fromPage('2026', 'https://www.ualberta.ca/en/folio/2026/03/latest-qs-subject-rankings-highlight-u-of-a-growing-strength.html', [
      ['petroleum', 'Petroleum Engineering', '3'],
      ['mining', 'Mineral and Mining Engineering', '10'],
      ['sports', 'Sports-Related Subjects', '7'],
      ['nursing', 'Nursing', '9'],
    ]),
  }],
  ['mcmaster-university', {
    world: { rank: '174', year: '2027', url: 'https://discover.mcmaster.ca/our-story/rankings/' },
    subjects: fromPage('2026', 'https://discover.mcmaster.ca/our-story/rankings/', [
      ['anatomy', 'Anatomy & Physiology', '18'],
      ['medicine', 'Medicine', '31'],
      ['nursing', 'Nursing', '24'],
      ['sports', 'Sports-Related Subjects', '25'],
    ]),
  }],
  ['australian-national-university', {
    world: { rank: '29', year: '2027', url: 'https://systems.anu.edu.au/study/anu-world-rankings' },
    subjects: fromPage('2026', 'https://systems.anu.edu.au/study/anu-world-rankings', [
      ['cs', 'Computer Science & Information Systems', '48'],
      ['ai', 'Data Science & Artificial Intelligence', '44'],
      ['ee', 'Electrical & Electronic Engineering', '67'],
      ['math', 'Mathematics', '52'],
      ['field-engineering', 'Engineering & Technology', '=74'],
    ]),
  }],
  ['university-new-south-wales-unsw-sydney', {
    world: { rank: '19', year: '2027', url: 'https://www.unsw.edu.au/about-us/excellence/rankings-reputation' },
    subjects: fromPage('2026', 'https://www.unsw.edu.au/about-us/excellence/rankings-reputation', [
      ['cs', 'Computer Science & IT', '54'],
      ['ee', 'Electrical Engineering', '29'],
      ['civil', 'Civil and Structural Engineering', '22'],
      ['chemical', 'Chemical Engineering', '50'],
      ['mining', 'Minerals and Mining Engineering', '3'],
      ['mech', 'Mechanical Engineering', '46'],
    ]),
  }],
  ['university-queensland', {
    world: { rank: '=40', year: '2027', url: 'https://news.uq.edu.au/2026-06-uq-ranked-global-top-40' },
    subjects: fromPage('2026', 'https://www.eait.uq.edu.au/article/2026/03/uq-engineering-ranks-among-world%E2%80%99s-best', [
      ['mining', 'Mineral and Mining Engineering', '5'],
      ['chemical', 'Chemical Engineering', '36'],
    ]),
  }],
  ['monash-university', {
    world: { rank: '31', year: '2027', url: 'https://www.monash.edu/newsroom/news/2026/monash-achieves-highest-ever-position-in-qs-world-university-rankings-2027' },
    subjects: fromPage('2026', 'https://www.monash.edu/about/our-rankings', [
      ['mining', 'Mining and Mineral Engineering', '=11'],
      ['pharmacy', 'Pharmacy and Pharmacology', '2'],
      ['nursing', 'Nursing', '=19'],
      ['education', 'Education and Training', '18'],
    ]),
  }],
  ['eth-zurich', {
    world: { rank: '8', year: '2027', url: 'https://ethz.ch/en/news-and-events/eth-news/news/2026/06/global-qs-ranking.html' },
    subjects: fromPage('2026', 'https://ethz.ch/en/news-and-events/eth-news/news/2026/03/eth-zurich-still-the-worlds-best-university-in-earth-sciences.html', [
      ['ai', 'Data Science and Artificial Intelligence', '11'],
      ['civil', 'Civil and Structural Engineering', '4'],
      ['materials', 'Materials Sciences', '10'],
      ['environment', 'Environmental Science', '4'],
    ]),
  }],
  ['pennsylvania-state-university', {
    world: { rank: '=92', year: '2027', url: 'https://www.psu.edu/news/penn-state-global/story/penn-state-ranks-23rd-us-92nd-globally-2027-qs-world-university-rankings' },
    subjects: fromPage('2026', 'https://www.psu.edu/news/academics/story/penn-state-programs-shine-2026-qs-world-university-rankings-subject', [
      ['mech', 'Mechanical, Aeronautical, and Manufacturing Engineering', '42'],
      ['mining', 'Mineral and Mining Engineering', '6'],
      ['petroleum', 'Petroleum Engineering', '21'],
      ['materials', 'Materials Science', '24'],
    ]),
  }],
  ['university-california-davis', {
    world: null,
    subjects: fromPage('2026', 'https://www.ucdavis.edu/news/rankings-recognize-global-leadership-uc-davis-0', [
      ['civil', 'Engineering - Civil and Structural', '51-100'],
      ['vet', 'Veterinary Science', '2'],
      ['biology', 'Biological Sciences', '=43'],
      ['environment', 'Environmental Sciences', '=18'],
      ['economics', 'Economics and Econometrics', '=71'],
    ]),
  }],
  ['texas-am-university', {
    world: null,
    subjects: fromPage('2026', 'https://stories.tamu.edu/news/2026/04/07/texas-am-college-of-veterinary-medicine-rises-to-no-3-in-us-no-5-in-world-in-2026-qs-rankings/', [
      ['vet', 'Veterinary Science', '5'],
    ]),
  }],
  ['university-colorado-boulder', {
    world: null,
    subjects: fromPage('2026', 'https://www.colorado.edu/today/2026/03/25/cu-boulder-highly-rated-qs-world-university-subject-rankings', [
      ['geology', 'Geology', '=8'],
      ['geophysics', 'Geophysics', '8'],
      ['earth', 'Earth and Marine Sciences', '11'],
    ]),
  }],
]);

// Compatibility for English search keys. The UI should keep the id, not parse the label.
const subjectAliases = new Map([
  ['computer-science', 'cs'], ['computer-science-information-systems', 'cs'],
  ['data-science', 'ai'], ['data-science-artificial-intelligence', 'ai'],
  ['electrical-engineering', 'ee'], ['electrical-electronic-engineering', 'ee'],
  ['mechanical-engineering', 'mech'], ['mechanical-aeronautical-manufacturing-engineering', 'mech'],
  ['mathematics', 'math'], ['statistics-operational-research', 'stats'],
  ['engineering-technology', 'field-engineering'], ['arts-humanities', 'field-arts'],
  ['business-management-studies', 'business'], ['accounting-finance', 'finance'],
  ['economics-econometrics', 'economics'], ['art-design', 'art'],
]);

function empty(reason) {
  return { world: null, subjects: [], url: '', reason };
}

/**
 * Read one school snapshot. No I/O: options.fetch is reserved, never invoked.
 * An empty subject selects all verified entries, not all subjects offered.
 */
export async function lookupQS(slug, subject = '', options = {}) {
  if (typeof slug !== 'string' || slug.length > 120 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    return empty('请使用学校标识，而不是网址。');
  }
  if (typeof subject !== 'string' || subject.length > 96 || /[^a-zA-Z0-9,& -]/.test(subject)) {
    return empty('请使用学科标识或列表中的英文名称。');
  }
  const school = schools.get(slug);
  if (!school) return empty('暂未收录这所学校的校方排名资料。');

  const key = subject.trim().toLowerCase();
  const id = subjectAliases.get(key) ?? key;
  const world = school.world && { ...school.world };
  const subjects = school.subjects
    .filter(row => !key || row.id === id || row.name.toLowerCase() === key)
    .map(row => ({ ...row }));
  const url = world?.url ?? subjects[0]?.url ?? school.subjects[0].url;
  const result = { world, subjects, url };
  if (!world && !subjects.length) result.reason = '校方资料暂未核实该专业及综合名次。';
  else if (!world) result.reason = '仅核实了校方公布的学科名次，综合名次待核实。';
  else if (!subjects.length) result.reason = '校方快照未收录该学科，不代表未上榜。';
  return result;
}

// A discovery filter, not a ranking table or a list of degrees offered.
// Deduced from the same sourced records as the detail view so it cannot drift.
export function subjectIndex() {
  return Object.fromEntries([...schools].filter(([,v])=>v.subjects.length)
    .map(([slug,v])=>[slug,v.subjects.map(({id,name})=>({id,name}))]));
}
