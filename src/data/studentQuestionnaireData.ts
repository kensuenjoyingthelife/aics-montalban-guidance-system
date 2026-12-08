export type LikertValue = 4 | 3 | 2 | 1;

export interface SurveyQuestionItem {
  id: string;
  numberLabel: string;
  en: string;
  tl: string;
}

export interface SurveySectionBlock {
  id: string;
  partBadge?: string;
  title: string;
  showInstructionsHeader?: boolean;
  items: SurveyQuestionItem[];
}

export const SURVEY_FORM_TITLE =
  'Guidance Office Management System with SMS-based Parent Follow-Up and Student Concern Reporting for Student Discipline. RESEARCH QUESTIONNAIRE FOR STUDENTS';

export const SURVEY_COVER_PARAGRAPHS: string[] = [
  'Greetings of Fortitude, Excellence & Uprightness!',
  'We are researchers from Colegio de Montalban under the Institute of Computer Studies, Bachelor of Science in Information Technology (BSIT).',
  'We are respectfully inviting you to participate in our research study entitled “Guidance Office Management System with SMS-based Parent Follow-Up and Student Concern Reporting for Student Discipline.”',
  "This study aims to develop a Guidance Office Management System that will help improve the management of student discipline records, reporting of student concerns, and communication between the school and parents or guardians. Specifically, the proposed system seeks to provide an organized and efficient way of recording and monitoring student disciplinary cases, submitting and managing student concerns, and sending SMS notifications to parents or guardians for follow-up regarding their child's behavior and disciplinary matters.",
  'In line with this, we are gathering information about the current processes, experiences, and challenges encountered in managing student discipline, handling student concerns, and communicating with parents or guardians. Your participation will help us identify the needs and requirements necessary for the development of the proposed system.',
  'Your participation will involve answering a set of questions through a questionnaire. You may be asked to share information based on your experiences and knowledge related to student discipline management, reporting student concerns, and parent or guardian communication.',
  'Please be assured that all information and personal data gathered will be treated with utmost confidentiality and handled in accordance with the Data Privacy Act of 2012 (Republic Act No. 10173). All responses will be used strictly for academic and research purposes only. Your participation is entirely voluntary, and you have the right to decline or withdraw your participation at any time without any consequences.',
];

export const SURVEY_CONTACT_RESEARCHER = 'Myka Angeline Caberto';

export const SURVEY_CLOSING_PARAGRAPHS: string[] = [
  'We sincerely hope for your participation and support. Your valuable responses and insights will contribute significantly to understanding the needs of the Guidance Office and developing a system that can support more organized student discipline management, efficient student concern reporting, and improved communication with parents or guardians.',
  'Thank you for your time and cooperation!',
];

export const SURVEY_PRIVACY_PARAGRAPHS: string[] = [
  'I am giving consent to the researchers to collect and process my personal information, including my email address, last name, first name, and middle name, and other details for the purpose of the research.',
  'My information will only be used for documentation, validation, and record-keeping related to this event. It will not be shared with any external parties or used for purposes other than academic purposes.',
  'All information collected will be handled in accordance with the Data Privacy Act of 2012 (Republic Act No. 10173).',
  'I confirm that I have read, understood, and agreed to the Data Privacy Agreement stated above.',
];

export const LIKERT_SCALE_OPTIONS: { value: LikertValue; short: string; label: string; color: string; barHex: string }[] = [
  { value: 4, short: '4', label: '4 – Strongly Agree', color: 'bg-emerald-600', barHex: '#059669' },
  { value: 3, short: '3', label: '3 – Agree', color: 'bg-sky-600', barHex: '#0284C7' },
  { value: 2, short: '2', label: '2 – Disagree', color: 'bg-amber-500', barHex: '#F59E0B' },
  { value: 1, short: '1', label: '1 – Strongly Disagree', color: 'bg-rose-600', barHex: '#E11D48' },
];

export const SURVEY_SECTIONS: SurveySectionBlock[] = [
  {
    id: 'part1_web',
    title: 'PART I. WEB APPLICATION FEATURES',
    showInstructionsHeader: true,
    items: [
      {
        id: 'w1',
        numberLabel: '1.',
        en: 'I can create an account using my student ID, and my details are matched with the student master list.',
        tl: 'Nagagawa kong gumawa ng account gamit ang aking student ID at tumutugma ang aking mga detalye sa student master list.',
      },
      {
        id: 'w2',
        numberLabel: '2.',
        en: 'I can sign in using my student ID and password.',
        tl: 'Nakakapag-sign in ako gamit ang aking student ID.',
      },
      {
        id: 'w3',
        numberLabel: '3.',
        en: 'The guided form helps me explain my concern clearly.',
        tl: 'Natutulungan ako ng guided form na maipaliwanag nang malinaw ang aking concern.',
      },
      {
        id: 'w4',
        numberLabel: '4.',
        en: 'I can mark my concern as urgent when needed.',
        tl: 'Maaari kong markahang urgent ang aking concern kapag kinakailangan.',
      },
      {
        id: 'w5',
        numberLabel: '5.',
        en: 'I can easily view the status of my submitted concern and its notifications.',
        tl: 'Madali kong nakikita ang status ng aking isinumiteng concern at ang mga notification nito.',
      },
      {
        id: 'w6',
        numberLabel: '6.',
        en: 'I can chat with the Guidance Office after my concern is approved.',
        tl: 'Nakaka-chat ko ang Guidance Office kapag na-approve na ang aking concern.',
      },
      {
        id: 'w7',
        numberLabel: '7.',
        en: 'The concern chat helps me communicate with the Guidance Office and receive the assistance I need.',
        tl: 'Nakatutulong ang concern chat upang makipag-ugnayan ako sa Guidance Office at matanggap ang tulong na kailangan ko.',
      },
    ],
  },
  {
    id: 'part2_mobile',
    title: 'PART II. MOBILE APPLICATION FEATURES',
    items: [
      {
        id: 'm1',
        numberLabel: '1.',
        en: 'I can use the same features available in the web application through the Android mobile application.',
        tl: 'Nagagamit ko sa Android mobile application ang parehong features na nasa web application.',
      },
      {
        id: 'm2',
        numberLabel: '2.',
        en: 'I can capture my identification photo and live personal photo using my phone camera.',
        tl: 'Nakukuha ko ang aking identification photo at live personal photo gamit ang camera ng aking phone.',
      },
      {
        id: 'm3',
        numberLabel: '3.',
        en: 'I can capture and submit photo evidence using my phone camera.',
        tl: 'Nakakakuha at nakakapag-submit ako ng photo evidence gamit ang camera ng aking phone.',
      },
      {
        id: 'm4',
        numberLabel: '4.',
        en: 'I receive in-app notifications about concern review results and chat replies.',
        tl: 'Nakakatanggap ako ng in-app notifications tungkol sa resulta ng review ng aking concern at mga reply sa chat.',
      },
    ],
  },
  {
    id: 'iso_functional',
    partBadge: 'PART III. SOFTWARE QUALITY BASED ON ISO/IEC 25010:2011',
    title: 'A. Functional Suitability',
    items: [
      {
        id: 'fa1',
        numberLabel: '1.',
        en: 'The system provides the functions I need to submit a concern.',
        tl: 'Ibinibigay ng system ang mga function na kailangan ko upang makapagsumite ng concern.',
      },
      {
        id: 'fa2',
        numberLabel: '2.',
        en: 'The information shown about my concern is correct.',
        tl: 'Tama ang impormasyong ipinapakita tungkol sa aking concern.',
      },
    ],
  },
  {
    id: 'iso_performance',
    title: 'B. Performance Efficiency',
    items: [
      {
        id: 'pe1',
        numberLabel: '1.',
        en: 'Pages open quickly.',
        tl: 'Mabilis bumukas ang mga page.',
      },
      {
        id: 'pe2',
        numberLabel: '2.',
        en: 'Sending a concern or photo does not take long.',
        tl: 'Hindi matagal ang pag-send ng concern o litrato.',
      },
    ],
  },
  {
    id: 'iso_usability',
    title: 'C. Usability',
    items: [
      {
        id: 'us1',
        numberLabel: '1.',
        en: 'I can use the system without assistance.',
        tl: 'Nagagamit ko ang system nang walang tulong ng iba.',
      },
      {
        id: 'us2',
        numberLabel: '2.',
        en: 'The words, instructions, and buttons are easy to understand.',
        tl: 'Madaling intindihin ang mga salita, instruction, at button.',
      },
    ],
  },
  {
    id: 'iso_reliability',
    title: 'D. Reliability',
    items: [
      {
        id: 're1',
        numberLabel: '1.',
        en: 'The system works without errors or crashes.',
        tl: 'Gumagana ang system nang walang error o crash.',
      },
      {
        id: 're2',
        numberLabel: '2.',
        en: 'My concerns and messages are saved and are not lost.',
        tl: 'Nase-save at hindi nawawala ang aking mga concern at message.',
      },
    ],
  },
  {
    id: 'iso_security',
    title: 'E. Security',
    items: [
      {
        id: 'se1',
        numberLabel: '1.',
        en: 'Only I can view my own concerns and messages.',
        tl: 'Ako lamang ang nakakakita ng sarili kong mga concern at message.',
      },
      {
        id: 'se2',
        numberLabel: '2.',
        en: 'I trust that my concerns and personal information are kept private.',
        tl: 'Tiwala ako na napapanatiling pribado ang aking mga concern at personal na impormasyon.',
      },
    ],
  },
];

export const ALL_SURVEY_QUESTIONS: (SurveyQuestionItem & { sectionId: string; sectionTitle: string; globalIndex: number })[] =
  SURVEY_SECTIONS.flatMap((sec) =>
    sec.items.map((item) => ({
      ...item,
      sectionId: sec.id,
      sectionTitle: sec.title,
      globalIndex: 0,
    }))
  ).map((q, idx) => ({ ...q, globalIndex: idx + 1 }));

export function interpretLikertMean(mean: number): { label: string; tone: 'emerald' | 'sky' | 'amber' | 'rose' } {
  if (mean >= 3.26) return { label: 'Strongly Agree', tone: 'emerald' };
  if (mean >= 2.51) return { label: 'Agree', tone: 'sky' };
  if (mean >= 1.76) return { label: 'Disagree', tone: 'amber' };
  return { label: 'Strongly Disagree', tone: 'rose' };
}
