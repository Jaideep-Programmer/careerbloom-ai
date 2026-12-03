import type { SupportedLanguage } from '../shared/types.ts';

export const LANGUAGE_LABELS: Record<SupportedLanguage, string> = {
  en: 'English',
  hi: 'हिंदी',
  te: 'తెలుగు',
};

export const UI_COPY: Record<
  SupportedLanguage,
  {
    dashboard: string;
    discover: string;
    roadmap: string;
    skills: string;
    projects: string;
    opportunities: string;
    resume: string;
    readiness: string;
    twin: string;
    agent: string;
    agentGreeting: string;
    askPlaceholder: string;
    send: string;
    weeklyPlanTitle: string;
    nextBestActionTitle: string;
  }
> = {
  en: {
    dashboard: 'Dashboard',
    discover: 'Discover Career',
    roadmap: 'Adaptive GPS',
    skills: 'Skill DNA',
    projects: 'Project Lab',
    opportunities: 'Opportunity Radar',
    resume: 'Identity Studio',
    readiness: 'Job Readiness',
    twin: 'Digital Twin',
    agent: 'AI Career Agent',
    agentGreeting:
      'Ask me anything about your career path, weekly plan, exam schedule, skill gaps, projects, or applications.',
    askPlaceholder: 'Ask your Career Agent (e.g., "Build my weekly plan around exams")...',
    send: 'Ask Agent',
    weeklyPlanTitle: 'Weekly Action Plan',
    nextBestActionTitle: 'Next Best Action',
  },
  hi: {
    dashboard: 'डैशबोर्ड',
    discover: 'करियर खोज',
    roadmap: 'रोडमैप GPS',
    skills: 'स्किल DNA',
    projects: 'प्रोजेक्ट लैब',
    opportunities: 'अवसर रडार',
    resume: 'प्रोफाइल स्टूडियो',
    readiness: 'जॉब तैयारी',
    twin: 'डिजिटल ट्विन',
    agent: 'AI करियर एजेंट',
    agentGreeting:
      'अपने करियर लक्ष्य, साप्ताहिक योजना, परीक्षा समय, स्किल गैप, प्रोजेक्ट या आवेदन के बारे में पूछें।',
    askPlaceholder: 'अपने करियर एजेंट से पूछें (जैसे: "परीक्षा के अनुसार साप्ताहिक योजना बनाएं")...',
    send: 'पूछें',
    weeklyPlanTitle: 'साप्ताहिक कार्य योजना',
    nextBestActionTitle: 'अगला सर्वश्रेष्ठ कदम',
  },
  te: {
    dashboard: 'డ్యాష్‌బోర్డ్',
    discover: 'కెరీర్ అన్వేషణ',
    roadmap: 'రోడ్‌మ్యాప్ GPS',
    skills: 'స్కిల్ DNA',
    projects: 'ప్రాజెక్ట్ ల్యాబ్',
    opportunities: 'అవకాశాల రాడార్',
    resume: 'ప్రొఫైల్ స్టూడియో',
    readiness: 'ఉద్యోగ సిద్ధత',
    twin: 'డిజిటల్ ట్విన్',
    agent: 'AI కెరీర్ ఏజెంట్',
    agentGreeting:
      'మీ కెరీర్ లక్ష్యం, వారపు ప్రణాళిక, పరీక్షల షెడ్యూల్, స్కిల్ గ్యాప్‌లు, ప్రాజెక్టులు లేదా దరఖాస్తుల గురించి అడగండి.',
    askPlaceholder: 'మీ కెరీర్ ఏజెంట్‌ని అడగండి (ఉదా: "పరీక్షల ప్రకారం వారపు ప్రణాళిక తయారు చేయండి")...',
    send: 'అడగండి',
    weeklyPlanTitle: 'వారపు కార్యాచరణ ప్రణాళిక',
    nextBestActionTitle: 'తదుపరి ఉత్తమ అడుగు',
  },
};
