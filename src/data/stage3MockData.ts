import { IconName } from '../components/ui/iconPaths';

export type MainCategoryId =
  | 'dashboard'
  | 'cases-hub'
  | 'parents-hub'
  | 'referrals-hub'
  | 'audit-hub'
  | 'support-hub'
  | 'clearance-hub'
  | 'records-hub'
  | 'settings-hub';

export interface MainCategoryNavItem {
  id: MainCategoryId;
  stageNumber: number;
  icon: IconName;
  labelEn: string;
  labelTl: string;
  subLabelEn: string;
  subLabelTl: string;
  badgeKey?: 'cases' | 'parents' | 'concerns' | 'referrals' | 'ids';
}

/**
 * OPTION 1 NAVIGATION: 6 Clean, Spacious Main Categories in the Left Sidebar
 * Sub-pages appear as a locked-height horizontal sub-tab bar at the top of the workspace!
 */
export const MAIN_SIDEBAR_CATEGORIES: MainCategoryNavItem[] = [
  {
    id: 'dashboard',
    stageNumber: 2,
    icon: 'squaresFour',
    labelEn: 'Dashboard',
    labelTl: 'Dashboard',
    subLabelEn: 'Today’s work',
    subLabelTl: 'Gawain ngayong araw',
  },
  {
    id: 'cases-hub',
    stageNumber: 3,
    icon: 'folderOpen',
    labelEn: 'Cases',
    labelTl: 'Mga Kaso',
    subLabelEn: 'Cases & students',
    subLabelTl: 'Kaso at estudyante',
    badgeKey: 'cases',
  },
  {
    id: 'parents-hub',
    stageNumber: 3,
    icon: 'calendarCheck',
    labelEn: 'Parents',
    labelTl: 'Magulang',
    subLabelEn: 'Conferences',
    subLabelTl: 'Mga conference',
    badgeKey: 'parents',
  },
  {
    id: 'support-hub',
    stageNumber: 3,
    icon: 'warningCircle',
    labelEn: 'Concerns',
    labelTl: 'Mga Concern',
    subLabelEn: 'Reports & chats',
    subLabelTl: 'Report at chat',
    badgeKey: 'concerns',
  },
  {
    id: 'referrals-hub',
    stageNumber: 3,
    icon: 'usersThree',
    labelEn: 'Counselor',
    labelTl: 'Counselor',
    subLabelEn: 'Referral queue',
    subLabelTl: 'Para sa counselor',
    badgeKey: 'referrals',
  },
  {
    id: 'audit-hub',
    stageNumber: 3,
    icon: 'clipboardText',
    labelEn: 'Audit Trail',
    labelTl: 'Audit Trail',
    subLabelEn: 'Every change',
    subLabelTl: 'Bawat pagbabago',
  },
  {
    id: 'records-hub',
    stageNumber: 3,
    icon: 'chartBar',
    labelEn: 'Reports',
    labelTl: 'Reports',
    subLabelEn: 'Stats & monthly',
    subLabelTl: 'Stats at buwanan',
  },
  {
    id: 'settings-hub',
    stageNumber: 3,
    icon: 'gearSix',
    labelEn: 'Settings',
    labelTl: 'Settings',
    subLabelEn: 'PIN-protected',
    subLabelTl: 'May PIN',
  },
];

export interface StudentRecord {
  studentNumber: string;
  fullName: string;
  initials: string;
  gradeSection: string;
  sectionCode: string;
  parentName: string;
  parentRelationship: string;
  parentPhone: string;
  parentEmail: string;
  minorOffenseCount: number;
  majorOffenseCount: number;
  clearanceStatus:
    | 'Cleared'
    | 'Pending Conference'
    | 'Hold - Major Case'
    | 'Pending Reschedule'
    | 'Pending Follow-Up'
    | 'ID Confiscated'
    | 'Cleared with Warning'
    | 'Not set';
  priorOffensesEn: string;
  priorOffensesTl: string;
  /** when the student was added to the masterlist (ISO) */
  createdAt?: string;
  /** false = graduated / transferred / stopped (kept for history, hidden from new cases) */
  enrolled?: boolean;
  leftReason?: string;
  /** extra information from Settings › Student fields (e.g. Adviser) */
  extra?: Record<string, string>;
  /** Days the parent can come, e.g. 'Mon,Wed,Fri' (used by Smart Scheduling) */
  parentPrefDays?: string;
  /** 'AM' | 'PM' | '' */
  parentPrefTime?: string;
}

export const INITIAL_STUDENTS: StudentRecord[] = [
  {
    studentNumber: '2025-11042',
    fullName: 'Mateo R. Villanueva',
    initials: 'MV',
    gradeSection: 'Grade 12 · ICT-1',
    sectionCode: 'ICT-1',
    parentName: 'Mrs. Marites Villanueva',
    parentRelationship: 'Mother',
    parentPhone: '0917-842-3319',
    parentEmail: 'aicsmontalbansafeguard@gmail.com',
    minorOffenseCount: 2,
    majorOffenseCount: 0,
    clearanceStatus: 'Pending Conference',
    priorOffensesEn: '2 Minor Offenses (Tardiness, No ID) — 1 more triggers Major Case',
    priorOffensesTl: '2 Minor Offense (Late, Walang ID) — 1 pa ay Major Offense na',
  },
  {
    studentNumber: '2025-11098',
    fullName: 'Jansen K. Dela Cruz',
    initials: 'JD',
    gradeSection: 'Grade 11 · STEM-1',
    sectionCode: 'STEM-1',
    parentName: 'Mr. Roberto Dela Cruz',
    parentRelationship: 'Father',
    parentPhone: '0918-553-9104',
    parentEmail: 'aicsmontalbansafeguard@gmail.com',
    minorOffenseCount: 2,
    majorOffenseCount: 0,
    clearanceStatus: 'Pending Conference',
    priorOffensesEn: '2 Minor Offenses (Cutting Class, Uniform) — Early counseling advised',
    priorOffensesTl: '2 Minor Offense (Cutting, Uniform) — Kailangan ng counseling',
  },
  {
    studentNumber: '2025-12015',
    fullName: 'Althea M. Soriano',
    initials: 'AS',
    gradeSection: 'Grade 12 · ABM-1',
    sectionCode: 'ABM-1',
    parentName: 'Mrs. Rowena Soriano',
    parentRelationship: 'Mother',
    parentPhone: '0998-214-7760',
    parentEmail: 'aicsmontalbansafeguard@gmail.com',
    minorOffenseCount: 1,
    majorOffenseCount: 0,
    clearanceStatus: 'Pending Conference',
    priorOffensesEn: '1st Minor Offense (Improper Use of School ID)',
    priorOffensesTl: '1st Minor Offense (Maling Paggamit ng School ID)',
  },
  {
    studentNumber: '2025-11204',
    fullName: 'Kurt Justine P. Mendoza',
    initials: 'KM',
    gradeSection: 'Grade 11 · ICT-2',
    sectionCode: 'ICT-2',
    parentName: 'Mrs. Lorna Mendoza',
    parentRelationship: 'Guardian',
    parentPhone: '0927-609-4412',
    parentEmail: 'aicsmontalbansafeguard@gmail.com',
    minorOffenseCount: 0,
    majorOffenseCount: 1,
    clearanceStatus: 'Hold - Major Case',
    priorOffensesEn: 'Major Offense (Classroom Disruption & Disrespect)',
    priorOffensesTl: 'Major Offense (Kaguluhan sa Klase)',
  },
  {
    studentNumber: '2025-11310',
    fullName: 'Christian Jay B. Ramos',
    initials: 'CR',
    gradeSection: 'Grade 12 · ICT-2',
    sectionCode: 'ICT-2',
    parentName: 'Mrs. Evelyn Ramos',
    parentRelationship: 'Mother',
    parentPhone: '0917-339-8210',
    parentEmail: 'aicsmontalbansafeguard@gmail.com',
    minorOffenseCount: 2,
    majorOffenseCount: 0,
    clearanceStatus: 'Pending Reschedule',
    priorOffensesEn: '2 Minor Offenses — Missed parent conference yesterday',
    priorOffensesTl: '2 Minor Offense — Hindi nakadalo sa conference kahapon',
  },
  {
    studentNumber: '2025-11355',
    fullName: 'Renz Paolo D. Bautista',
    initials: 'RB',
    gradeSection: 'Grade 11 · GAS-1',
    sectionCode: 'GAS-1',
    parentName: 'Mr. Noel Bautista',
    parentRelationship: 'Father',
    parentPhone: '0908-112-904',
    parentEmail: 'aicsmontalbansafeguard@gmail.com',
    minorOffenseCount: 1,
    majorOffenseCount: 0,
    clearanceStatus: 'Pending Follow-Up',
    priorOffensesEn: '1st Minor Offense — Failed SMS delivery on parent number',
    priorOffensesTl: '1st Minor Offense — Bigo ang SMS sa numero ng magulang',
  },
  {
    studentNumber: '2025-11408',
    fullName: 'Princess Mae L. Aguilar',
    initials: 'PA',
    gradeSection: 'Grade 11 · HUMSS-1',
    sectionCode: 'HUMSS-1',
    parentName: 'Mrs. Glenda Aguilar',
    parentRelationship: 'Mother',
    parentPhone: '0919-740-5581',
    parentEmail: 'aicsmontalbansafeguard@gmail.com',
    minorOffenseCount: 1,
    majorOffenseCount: 0,
    clearanceStatus: 'ID Confiscated',
    priorOffensesEn: 'Parent not reached (4 days)',
    priorOffensesTl: '4 Araw nang nasa Guidance ang School ID',
  },
  {
    studentNumber: '2025-12088',
    fullName: 'Trisha Mae C. Pascual',
    initials: 'TP',
    gradeSection: 'Grade 12 · HUMSS-1',
    sectionCode: 'HUMSS-1',
    parentName: 'Mrs. Clarissa Pascual',
    parentRelationship: 'Mother',
    parentPhone: '0922-419-6032',
    parentEmail: 'aicsmontalbansafeguard@gmail.com',
    minorOffenseCount: 2,
    majorOffenseCount: 0,
    clearanceStatus: 'Cleared with Warning',
    priorOffensesEn: '2 Minor Offenses (Late Submission, Dress Code) — Parent notified',
    priorOffensesTl: '2 Minor Offense (Late Submission, Dress Code) — Naabisuhan na',
  },
];

export type HandbookClassification = 'Minor' | 'Less Serious' | 'Serious' | 'Grave';

export interface OffenseHandbookRule {
  policyCode: string;
  titleEn: string;
  titleTl: string;
  classification: HandbookClassification;
  dbCategory: 'Minor' | 'Major';
  sanction1stEn: string;
  sanction1stTl: string;
  sanction2ndEn: string;
  sanction2ndTl: string;
  sanction3rdEn: string;
  sanction3rdTl: string;
}

export const OFFENSE_HANDBOOK_RULES: OffenseHandbookRule[] = [
  // ── MINOR OFFENSES (DepEd / Student Handbook) ──
  {
    policyCode: 'MIN-01',
    titleEn: 'Habitual Tardiness & Late Gate Arrival',
    titleTl: 'Madalas na Pagkahuli sa Klase at Gate',
    classification: 'Minor',
    dbCategory: 'Minor',
    sanction1stEn: 'Verbal Reminder & Case Log Entry',
    sanction1stTl: 'Verbal Reminder at Tala sa Rekord',
    sanction2ndEn: 'If the last offense was also minor: Serious offense + Parent Conference & Counseling',
    sanction2ndTl: 'Kung minor din ang huli: Serious offense + Conference sa Magulang at Counseling',
    sanction3rdEn: 'Serious offense + Mandatory Parent Conference',
    sanction3rdTl: 'Serious offense + Mandatory Parent Conference',
  },
  {
    policyCode: 'MIN-02',
    titleEn: 'Improper Uniform / Dress Code & Haircut Violation',
    titleTl: 'Paglabag sa Tamang Uniporme at Gupit',
    classification: 'Minor',
    dbCategory: 'Minor',
    sanction1stEn: 'Temporary Gate Pass & Written Warning',
    sanction1stTl: 'Temporary Gate Pass at Written Warning',
    sanction2ndEn: 'If the last offense was also minor: Serious offense + Parent Conference',
    sanction2ndTl: 'Kung minor din ang huli: Serious offense + Conference sa Magulang',
    sanction3rdEn: 'Serious offense + Parent Conference',
    sanction3rdTl: 'Serious offense + Conference sa Magulang',
  },
  {
    policyCode: 'MIN-03',
    titleEn: 'Non-Wearing or Improper Use of School ID',
    titleTl: 'Hindi Pagsusuot o Maling Paggamit ng School ID',
    classification: 'Minor',
    dbCategory: 'Minor',
    sanction1stEn: 'Written warning and reminder to wear the school ID',
    sanction1stTl: 'Nakasulat na babala at paalala na isuot ang school ID',
    sanction2ndEn: 'If the last offense was also minor: Serious offense + Parent Conference',
    sanction2ndTl: 'Kung minor din ang huli: Serious offense + Conference sa Magulang',
    sanction3rdEn: 'Serious offense + Mandatory Parent Conference',
    sanction3rdTl: 'Serious offense + Mandatory Parent Conference',
  },
  {
    policyCode: 'MIN-04',
    titleEn: 'Classroom Disruption & Noise Infraction',
    titleTl: 'Kakulitan o Kaingayan sa Klase (Disruption)',
    classification: 'Minor',
    dbCategory: 'Minor',
    sanction1stEn: 'Verbal Admonition & Class Counseling',
    sanction1stTl: 'Verbal na Pangaral at Class Counseling',
    sanction2ndEn: 'Written Apology & Guidance Logging',
    sanction2ndTl: 'Nakasulat na Paumanhin at Tala sa Guidance',
    sanction3rdEn: 'Escalated to Serious + Parent Notification',
    sanction3rdTl: 'Escalated sa Serious + Paalala sa Magulang',
  },
  {
    policyCode: 'MIN-05',
    titleEn: 'Campus Littering & Waste Mismanagement',
    titleTl: 'Pagtatapon ng Kalat sa Campus (Littering)',
    classification: 'Minor',
    dbCategory: 'Minor',
    sanction1stEn: 'Campus Clean-up Duty (1 hour)',
    sanction1stTl: '1-Oras na Paglilinis sa Campus',
    sanction2ndEn: 'Written Undertaking & Community Service (3 hours)',
    sanction2ndTl: 'Kasulatan at 3-Oras na Community Service',
    sanction3rdEn: 'Parent Conference & Sanction',
    sanction3rdTl: 'Conference sa Magulang at Sanction',
  },
  {
    policyCode: 'MIN-06',
    titleEn: 'Unauthorized Smartphone / Gadget Use in Class',
    titleTl: 'Paggamit ng Cellphone sa Oras ng Klase',
    classification: 'Minor',
    dbCategory: 'Minor',
    sanction1stEn: 'Verbal Warning & Turn-over of device until class ends',
    sanction1stTl: 'Babala at Pag-turnover ng cellphone hanggang matapos ang klase',
    sanction2ndEn: 'Device held at Guidance Office until parent claims',
    sanction2ndTl: 'Itatabi sa Guidance hanggang kunin ng magulang',
    sanction3rdEn: 'Escalated to Serious Offense',
    sanction3rdTl: 'Itataas sa Serious Offense',
  },

  // ── MAJOR / SERIOUS OFFENSES (RA 10627 / DepEd DepEd Order No. 40, s. 2012) ──
  {
    policyCode: 'MAJ-01',
    titleEn: 'Physical Bullying, Assault, or Fighting (RA 10627)',
    titleTl: 'Physical Bullying, Away, o Pananakit (RA 10627)',
    classification: 'Serious',
    dbCategory: 'Major',
    sanction1stEn: 'Mandatory Parent Conference + Incident Report + Behavioral Counseling',
    sanction1stTl: 'Mandatory Parent Conference + Incident Report + Counseling',
    sanction2ndEn: 'Preventive Suspension (3-5 days) + Disciplinary Agreement (Kasunduan)',
    sanction2ndTl: '3-5 Araw na Suspension + Kasunduan sa Disiplina',
    sanction3rdEn: 'Disciplinary Board Hearing & Sanction Review',
    sanction3rdTl: 'Disciplinary Board Hearing at Sanction Review',
  },
  {
    policyCode: 'MAJ-02',
    titleEn: 'Cyberbullying & Social Media Harassment (RA 10627)',
    titleTl: 'Cyberbullying o Paninirang-Puri sa Social Media (RA 10627)',
    classification: 'Serious',
    dbCategory: 'Major',
    sanction1stEn: 'Immediate Parent Conference + Digital Conduct Contract + Formal Apology',
    sanction1stTl: 'Agarang Parent Conference + Digital Contract + Pormal na Paumanhin',
    sanction2ndEn: 'Suspension Warning + Mandatory Guidance Intervention',
    sanction2ndTl: 'Babala sa Suspension + Mandatory Guidance Intervention',
    sanction3rdEn: 'Disciplinary Board Evaluation',
    sanction3rdTl: 'Disciplinary Board Evaluation',
  },
  {
    policyCode: 'MAJ-03',
    titleEn: 'Vaping / Smoking on Campus & Electronic Cigarette Possession',
    titleTl: 'Vaping o Paninigarilyo sa Loob ng Campus',
    classification: 'Serious',
    dbCategory: 'Major',
    sanction1stEn: 'Confiscation of device + Mandatory Parent Conference + Substance Counseling',
    sanction1stTl: 'Kumpiska ng gamit + Mandatory Parent Conference + Counseling',
    sanction2ndEn: '3-Day Suspension + Health & Wellness Awareness Assignment',
    sanction2ndTl: '3-Araw na Suspension + Health & Wellness Task',
    sanction3rdEn: 'Disciplinary Board Hearing',
    sanction3rdTl: 'Disciplinary Board Hearing',
  },
  {
    policyCode: 'MAJ-04',
    titleEn: 'Extortion, Blackmail, or Threats to Students / Staff',
    titleTl: 'Panghihingi ng Pera (Extortion) o Pananakot',
    classification: 'Serious',
    dbCategory: 'Major',
    sanction1stEn: 'Restitution of Extorted Funds + Mandatory Parent Conference + Kasunduan',
    sanction1stTl: 'Pagsasauli ng Pera + Mandatory Parent Conference + Kasunduan',
    sanction2ndEn: '5-Day Suspension + Behavioral Probation',
    sanction2ndTl: '5-Araw na Suspension + Behavioral Probation',
    sanction3rdEn: 'Recommendation for Dismissal / Transfer',
    sanction3rdTl: 'Rekomendasyon para sa Dismissal o Paglipat',
  },
  {
    policyCode: 'MAJ-05',
    titleEn: 'Possession of Weapons, Bladed Objects, or Dangerous Contraband',
    titleTl: 'Matatalim na Bagay o Delikadong Gamit (Weapons)',
    classification: 'Grave',
    dbCategory: 'Major',
    sanction1stEn: 'Immediate Confiscation + Emergency Parent Summons + Security Review',
    sanction1stTl: 'Kumpiska agad + Emergency Parent Summons + Security Review',
    sanction2ndEn: 'Disciplinary Board Hearing & Preventive Suspension',
    sanction2ndTl: 'Disciplinary Board Hearing at Preventive Suspension',
    sanction3rdEn: 'Non-Readmission / Transfer to another institution',
    sanction3rdTl: 'Non-Readmission / Paglipat ng Paaralan',
  },
  {
    policyCode: 'MAJ-06',
    titleEn: 'Vandalism & Campus Property Defacement',
    titleTl: 'Pagsira sa Gamit ng Paaralan (Vandalism)',
    classification: 'Less Serious',
    dbCategory: 'Major',
    sanction1stEn: 'Full Restitution / Repair of Damaged Property + Parent Conference',
    sanction1stTl: 'Pagbabayad o Pag-ayos sa nasirang gamit + Parent Conference',
    sanction2ndEn: 'Campus Community Service + Written Contract',
    sanction2ndTl: 'Community Service + Kasunduan sa Disiplina',
    sanction3rdEn: 'Suspension warning and Disciplinary Board Action',
    sanction3rdTl: 'Babala sa Suspension at Disciplinary Board Action',
  },
  {
    policyCode: 'LSR-01',
    titleEn: 'Cutting Classes & Unauthorized Lab Absence',
    titleTl: 'Pag-cutting Classes at Hindi Pagpasok sa Lab',
    classification: 'Less Serious',
    dbCategory: 'Major',
    sanction1stEn: 'Parent Conference + Written Warning',
    sanction1stTl: 'Conference sa Magulang + Nakasulat na Babala',
    sanction2ndEn: 'Behavioral Contract (Kasunduan) + Parent Conference',
    sanction2ndTl: 'Kasunduan + Conference sa Magulang',
    sanction3rdEn: 'Suspension Warning & Disciplinary Hearing',
    sanction3rdTl: 'Babala sa Suspension at Disciplinary Hearing',
  },
  {
    policyCode: 'SER-01',
    titleEn: 'Classroom Disruption & Disrespect to Faculty',
    titleTl: 'Kaguluhan sa Klase at Kawalan ng Galang sa Guro',
    classification: 'Serious',
    dbCategory: 'Major',
    sanction1stEn: 'Mandatory Parent Conference + Written Apology & Kasunduan',
    sanction1stTl: 'Mandatory Parent Conference + Written Apology at Kasunduan',
    sanction2ndEn: '3-Day Preventive Suspension + Counseling Program',
    sanction2ndTl: '3-Araw na Suspension + Counseling Program',
    sanction3rdEn: 'Disciplinary Board Evaluation',
    sanction3rdTl: 'Disciplinary Board Evaluation',
  },
  {
    policyCode: 'GRV-01',
    titleEn: 'Tampering with School Records / Forging Parent Signature',
    titleTl: 'Pamemeke ng Pirman ng Magulang o School Records',
    classification: 'Grave',
    dbCategory: 'Major',
    sanction1stEn: 'Immediate Parent Summons + Behavioral Contract',
    sanction1stTl: 'Agarang Patawag sa Magulang + Kasunduan',
    sanction2ndEn: 'Disciplinary Board Hearing & Suspension',
    sanction2ndTl: 'Disciplinary Board Hearing at Suspension',
    sanction3rdEn: 'Non-Readmission / Transfer Recommendation',
    sanction3rdTl: 'Non-Readmission / Rekomendasyon sa Paglipat',
  },
];

export type CaseStatusType =
  | 'Open'
  | 'Under Review'
  | 'Conference Scheduled'
  | 'Pending Reschedule'
  | 'Conference Attended'
  | 'Sanction In Progress'
  | 'Resolved';

export interface DisciplineCaseRecord {
  caseCode: string;
  studentNumber: string;
  studentName: string;
  gradeSection: string;
  offenseTitleEn: string;
  offenseTitleTl: string;
  severity: string;
  status: CaseStatusType;
  reportedBy: string;
  incidentDate: string;
  notes: string;
  /** Same code on every case that came from one incident (group incident). */
  incidentCode?: string;
  /** Where the case is in the 7-step flow (features flowchart) */
  step?: CaseStep;
  studentCalledAt?: string | null;
  explanation?: string;
  parentNotifiedAt?: string | null;
  parentNotifiedHow?: string;
  decision?: string;
  sanction?: string;
  /** a sanction stays pending until the parent has been informed */
  sanctionStatus?: 'Pending parent notice' | 'Active' | 'Done' | '';
  decidedAt?: string | null;
  closedAt?: string | null;
  /** Closing note (kept in the old counseling_notes column; not counseling) */
  counselingNotes?: string;
  /** student who was affected (complainant). Staff-only: never in SMS or the parent copy of forms */
  affectedStudentNumber?: string;
  affectedStudentName?: string;
  /** who sat with the student during the explanation (adviser, parent, none) */
  explanationPresent?: string;
  /** the student chose not to give a statement */
  explanationRefused?: boolean;
  /** who came to the conference (mother, father, guardian) and the agreed points */
  conferenceAttendedBy?: string;
  conferenceMinutes?: string;
  /** decision made without the parent after repeated no-shows (reason is in the audit trail) */
  proceededWithoutParent?: boolean;
  /** same incident: decide only after every student's parent conference is done */
  waitForAll?: boolean;
  /** due process: the student was told what the complaint is (reporter not named) */
  complaintNoticedAt?: string | null;
  /** major offense / suspension: approved by the principal */
  principalApprovedBy?: string | null;
  principalApprovedAt?: string | null;
  /** appeal / request for reconsideration */
  appealRequestedAt?: string | null;
  appealBy?: string | null;
  appealReason?: string | null;
  appealResult?: string | null;
  appealNote?: string | null;
  /** day the sanction should be finished (YYYY-MM-DD) */
  sanctionEndDate?: string | null;
  /** Whether parent attended the conference or was a no-show */
  parentConferenceStatus?: 'Attended' | 'No-Show' | 'Pending';
  /** Parent summons count (1 = 1st Summons, 2 = 2nd Summons, etc. Unlimited tracking) */
  summonsCount?: number;
  /** History audit trail of summons and conference hearing attempts */
  summonsHistory?: {
    attempt: number;
    scheduledAt: string;
    targetDate: string;
    outcome: 'Attended' | 'No-Show' | 'Pending';
    notes?: string;
  }[];
  /** Parent summons & conference schedule timestamp */
  conferenceScheduledAt?: string | null;
  conferenceTargetDate?: string | null;
  /** when the case was logged (ISO) */
  createdAt?: string;
}

export const CASE_STEPS = [
  'Reported',
  'Student Called',
  'Explanation',
  'Schedule Conference',
  'Parent Conference Attendance',
  'Parent Notified',
  'Decision',
  'Follow-Up',
  'Closed',
] as const;
export type CaseStep = (typeof CASE_STEPS)[number];

export const MINOR_CASE_STEPS: CaseStep[] = [
  'Reported',
  'Student Called',
  'Explanation',
  'Decision',
  'Closed',
];

export const MAJOR_CASE_STEPS: CaseStep[] = [
  'Reported',
  'Student Called',
  'Explanation',
  'Schedule Conference',
  'Parent Conference Attendance',
  'Decision',
  'Follow-Up',
  'Closed',
];

export const INITIAL_DISCIPLINE_CASES: DisciplineCaseRecord[] = [
  {
    caseCode: 'CASE-2026-084',
    studentNumber: '2025-11042',
    studentName: 'Mateo R. Villanueva',
    gradeSection: 'Grade 12 · ICT-1',
    offenseTitleEn: 'Habitual Tardiness & Dress Code',
    offenseTitleTl: 'Madalas na Late at Dress Code',
    severity: '2nd Minor · Next is Major',
    status: 'Conference Scheduled',
    reportedBy: 'Prof. R. Macapagal',
    incidentDate: '2026-11-10',
    notes: '2nd minor violation this semester; parent conference scheduled today.',
  },
  {
    caseCode: 'CASE-2026-089',
    studentNumber: '2025-11098',
    studentName: 'Jansen K. Dela Cruz',
    gradeSection: 'Grade 11 · STEM-1',
    offenseTitleEn: 'Cutting Classes (2 Subjects)',
    offenseTitleTl: 'Nag-cutting Classes (2 Subject)',
    severity: '2nd Minor · Next is Major',
    status: 'Conference Scheduled',
    reportedBy: 'Prof. L. Salonga',
    incidentDate: '2026-11-10',
    notes: 'Skipped afternoon lab class; SMS & Gmail sent to father.',
  },
  {
    caseCode: 'CASE-2026-091',
    studentNumber: '2025-12015',
    studentName: 'Althea M. Soriano',
    gradeSection: 'Grade 12 · ABM-1',
    offenseTitleEn: 'Improper Use of School ID',
    offenseTitleTl: 'Maling Paggamit ng School ID',
    severity: '1st Minor Offense',
    status: 'Conference Scheduled',
    reportedBy: 'Campus Security Gate',
    incidentDate: '2026-11-09',
    notes: 'Lent school ID to classmate at main gate.',
  },
  {
    caseCode: 'CASE-2026-094',
    studentNumber: '2025-11204',
    studentName: 'Kurt Justine P. Mendoza',
    gradeSection: 'Grade 11 · ICT-2',
    offenseTitleEn: 'Classroom Disruption & Disrespect',
    offenseTitleTl: 'Kaguluhan sa Klase',
    severity: 'Major Offense · Conference Required',
    status: 'Conference Scheduled',
    reportedBy: 'Prof. D. Evangelista',
    incidentDate: '2026-11-09',
    notes: 'Mandatory parent conference required before returning to lab.',
  },
];

export interface MasterlistPreviewRow {
  rowId: string;
  studentNumber: string;
  fullName: string;
  sectionCode: string;
  gradeSection: string;
  parentName: string;
  parentPhone: string;
  parentEmail: string;
  /** From an optional "Relationship" column (Mother / Father / Guardian ...) */
  parentRelationship?: string;
  /** From an optional "Student Mobile" column, saved in extra.student_phone */
  studentPhone?: string;
}

export const SAMPLE_MASTERLIST_IMPORT_BATCH: MasterlistPreviewRow[] = [
  {
    rowId: 'ROW-1',
    studentNumber: '2025-12104',
    fullName: 'Gabriel Angelo S. Mercado',
    sectionCode: 'ICT-1',
    gradeSection: 'Grade 12 · ICT-1',
    parentName: 'Mrs. Teresa Mercado',
    parentPhone: '0917-642-8819',
    parentEmail: 'aicsmontalbansafeguard@gmail.com',
  },
  {
    rowId: 'ROW-2',
    // Intentional duplicate student number to demonstrate Preview & Fix!
    studentNumber: '2025-11042',
    fullName: 'Bea Katrina L. Dizon',
    sectionCode: 'STEM-1',
    gradeSection: 'Grade 11 · STEM-1',
    parentName: 'Mr. Ferdinand Dizon',
    parentPhone: '0918-402-7193',
    parentEmail: 'aicsmontalbansafeguard@gmail.com',
  },
  {
    rowId: 'ROW-3',
    studentNumber: '2025-12119',
    fullName: 'Mark Joshua T. Enriquez',
    sectionCode: 'ABM-1',
    gradeSection: 'Grade 12 · ABM-1',
    parentName: 'Mrs. Celia Enriquez',
    // Intentional 10-digit incomplete phone number to demonstrate Preview & Fix!
    parentPhone: '0927-881-402',
    parentEmail: 'aicsmontalbansafeguard@gmail.com',
  },
  {
    rowId: 'ROW-4',
    studentNumber: '2025-12135',
    fullName: 'Hannah Nicole P. Salazar',
    sectionCode: 'HUMSS-1',
    gradeSection: 'Grade 11 · HUMSS-1',
    // Intentional missing parent name to demonstrate Preview & Fix!
    parentName: '',
    parentPhone: '0998-512-6604',
    parentEmail: 'aicsmontalbansafeguard@gmail.com',
  },
];
