export const SYSTEM_REPORT_TEMPLATES = [
  {
    code: 'PROGRESS_STANDARD',
    name: 'Standard progress report',
    reportType: 'PROGRESS',
    description: 'A balanced review of progress, goals and next steps.',
    sections: [
      { key: 'summary', title: 'Progress summary', defaultContent: '' },
      { key: 'goals_progress', title: 'Progress against goals', defaultContent: '' },
      { key: 'recommendations', title: 'Recommendations', defaultContent: '' },
    ],
  },
  {
    code: 'PROGRESS_CLINICAL',
    name: 'Clinical progress review',
    reportType: 'PROGRESS',
    description: 'Focus on clinical observations and response to intervention.',
    sections: [
      { key: 'summary', title: 'Clinical observations', defaultContent: '' },
      { key: 'goals_progress', title: 'Response to intervention', defaultContent: '' },
      { key: 'recommendations', title: 'Plan and recommendations', defaultContent: '' },
    ],
  },
  {
    code: 'DISCHARGE_SUMMARY',
    name: 'Discharge summary',
    reportType: 'DISCHARGE',
    description: 'Summarize outcomes and recommendations at discharge.',
    sections: [
      { key: 'summary', title: 'Presenting needs and outcomes', defaultContent: '{{chief_complaint}}' },
      { key: 'goals_progress', title: 'Goals achieved', defaultContent: '{{goals_list}}' },
      { key: 'recommendations', title: 'Home program and follow-up', defaultContent: '' },
    ],
  },
];

export const REPORT_TYPES = {
  INITIAL_ASSESSMENT: 'Initial assessment',
  PROGRESS: 'Progress report',
  DISCHARGE: 'Discharge report',
};
