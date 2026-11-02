const v = (value, label, color) => ({ value, label, color });

// storeAs: which part of an option forms save on a record.
//   "systemValue" — the code relies on it (e.g. caseType, priority); the label is display only.
//   "label"       — free text field (e.g. patient.preferredLanguage); the label is saved.
export const MASTER_TYPES = [
  {
    code: "DISORDER_TYPE",
    name: "Disorder Types",
    storeAs: "systemValue",
    systemValues: [
      v("ARTICULATION", "Articulation"),
      v("FLUENCY", "Fluency"),
      v("LANGUAGE", "Language"),
      v("VOICE", "Voice"),
      v("HEARING", "Hearing"),
      v("APHASIA", "Aphasia"),
      v("AUTISM_SPEECH", "Autism / Social Communication"),
      v("OTHER", "Other"),
    ],
  },
  {
    code: "PRIORITY",
    name: "Case Priorities",
    storeAs: "systemValue",
    systemValues: [
      v("LOW", "Low", "#16a34a"),
      v("MEDIUM", "Medium", "#d97706"),
      v("HIGH", "High", "#dc2626"),
    ],
  },
  {
    code: "LANGUAGE",
    name: "Languages",
    storeAs: "label",
    systemValues: [
      v("ENGLISH", "English"),
      v("HINDI", "Hindi"),
      v("MARATHI", "Marathi"),
      v("TAMIL", "Tamil"),
      v("TELUGU", "Telugu"),
      v("BENGALI", "Bengali"),
      v("GUJARATI", "Gujarati"),
      v("KANNADA", "Kannada"),
      v("MALAYALAM", "Malayalam"),
      v("OTHER", "Other"),
    ],
  },
  {
    code: "REFERRAL_SOURCE",
    name: "Referral Sources",
    storeAs: "label",
    systemValues: [
      v("SELF_FAMILY", "Self / family"),
      v("PAEDIATRICIAN", "Paediatrician"),
      v("ENT", "ENT specialist"),
      v("NEUROLOGIST", "Neurologist"),
      v("SCHOOL", "School / teacher"),
      v("HOSPITAL_OPD", "Hospital OPD"),
      v("OTHER", "Other"),
    ],
  },
  {
    code: "THERAPY_TYPE",
    name: "Therapy Types",
    storeAs: "label",
    systemValues: [
      v("ARTICULATION_THERAPY", "Articulation Therapy"),
      v("FLUENCY_THERAPY", "Fluency Therapy"),
      v("LANGUAGE_THERAPY", "Language Therapy"),
      v("VOICE_THERAPY", "Voice Therapy"),
      v("AUDITORY_VERBAL", "Auditory Verbal Therapy"),
      v("AAC", "Augmentative Communication"),
      v("ORAL_MOTOR", "Oral Motor Therapy"),
      v("OTHER", "Other"),
    ],
  },
  {
    code: "SESSION_GOAL",
    name: "Session Goals",
    storeAs: "label",
    systemValues: [
      v("SPEECH_CLARITY", "Speech Clarity"),
      v("LANGUAGE_COMPREHENSION", "Language Comprehension"),
      v("LANGUAGE_EXPRESSION", "Language Expression"),
      v("FLUENCY", "Fluency"),
      v("VOICE", "Voice"),
      v("SOCIAL_COMMUNICATION", "Social Communication"),
      v("FEEDING_SWALLOWING", "Feeding / Swallowing"),
      v("OTHER", "Other"),
    ],
  },
  {
    code: "DEPARTMENT",
    name: "Departments",
    storeAs: "label",
    systemValues: [
      v("SPEECH_LANGUAGE", "Speech & Language"),
      v("AUDIOLOGY", "Audiology"),
      v("OCCUPATIONAL_THERAPY", "Occupational Therapy"),
      v("PSYCHOLOGY", "Psychology"),
      v("SPECIAL_EDUCATION", "Special Education"),
      v("OTHER", "Other"),
    ],
  },
  {
    code: "SEVERITY_LEVEL",
    name: "Severity Levels",
    storeAs: "label",
    systemValues: [
      v("MILD", "Mild"),
      v("MODERATE", "Moderate"),
      v("SEVERE", "Severe"),
      v("PROFOUND", "Profound"),
    ],
  },
];

export const MASTER_TYPE_BY_CODE = Object.fromEntries(
  MASTER_TYPES.map((type) => [type.code, type]),
);
export const DEFAULT_MASTER_COLOR = "#d18f24";
