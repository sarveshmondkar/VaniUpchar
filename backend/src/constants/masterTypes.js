const v = (value, label) => ({ value, label });

export const MASTER_TYPES = [
  { code: 'DISORDER_TYPE', name: 'Disorder Types', systemValues: [v('ARTICULATION', 'Articulation'), v('FLUENCY', 'Fluency'), v('LANGUAGE', 'Language'), v('VOICE', 'Voice'), v('HEARING', 'Hearing'), v('APHASIA', 'Aphasia'), v('AUTISM_SPEECH', 'Autism / Social Communication'), v('OTHER', 'Other')] },
  { code: 'THERAPY_TYPE', name: 'Therapy Types', systemValues: [v('ARTICULATION_THERAPY', 'Articulation Therapy'), v('FLUENCY_THERAPY', 'Fluency Therapy'), v('LANGUAGE_THERAPY', 'Language Therapy'), v('VOICE_THERAPY', 'Voice Therapy'), v('AUDITORY_VERBAL', 'Auditory Verbal Therapy'), v('AAC', 'Augmentative Communication'), v('ORAL_MOTOR', 'Oral Motor Therapy'), v('OTHER', 'Other')] },
  { code: 'SESSION_GOAL', name: 'Session Goals', systemValues: [v('SPEECH_CLARITY', 'Speech Clarity'), v('LANGUAGE_COMPREHENSION', 'Language Comprehension'), v('LANGUAGE_EXPRESSION', 'Language Expression'), v('FLUENCY', 'Fluency'), v('VOICE', 'Voice'), v('SOCIAL_COMMUNICATION', 'Social Communication'), v('FEEDING_SWALLOWING', 'Feeding / Swallowing'), v('OTHER', 'Other')] },
  { code: 'DEPARTMENT', name: 'Departments', systemValues: [v('SPEECH_LANGUAGE', 'Speech & Language'), v('AUDIOLOGY', 'Audiology'), v('OCCUPATIONAL_THERAPY', 'Occupational Therapy'), v('PSYCHOLOGY', 'Psychology'), v('SPECIAL_EDUCATION', 'Special Education'), v('OTHER', 'Other')] },
  { code: 'LANGUAGE', name: 'Languages', systemValues: [v('ENGLISH', 'English'), v('HINDI', 'Hindi'), v('MARATHI', 'Marathi'), v('TAMIL', 'Tamil'), v('TELUGU', 'Telugu'), v('BENGALI', 'Bengali'), v('GUJARATI', 'Gujarati'), v('KANNADA', 'Kannada'), v('MALAYALAM', 'Malayalam'), v('OTHER', 'Other')] },
  { code: 'SEVERITY_LEVEL', name: 'Severity Levels', systemValues: [v('MILD', 'Mild'), v('MODERATE', 'Moderate'), v('SEVERE', 'Severe'), v('PROFOUND', 'Profound')] },
];

export const MASTER_TYPE_BY_CODE = Object.fromEntries(MASTER_TYPES.map((type) => [type.code, type]));
