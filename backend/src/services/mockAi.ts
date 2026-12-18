import { PortfolioData, SkillItem } from '../types.js';

export function parseResumeTextMock(rawText: string): PortfolioData {
  const lines = rawText.split('\n').map(l => l.trim()).filter(Boolean);

  // Extract Email
  const emailMatch = rawText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const email = emailMatch ? emailMatch[0] : '';

  // Extract Phone
  const phoneMatch = rawText.match(/(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/);
  const phone = phoneMatch ? phoneMatch[0] : '';

  // Extract Links
  const githubMatch = rawText.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/([a-zA-Z0-9_-]+)/i);
  const linkedinMatch = rawText.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/([a-zA-Z0-9_-]+)/i);

  // Extract Name (Usually the first non-empty line without special characters)
  let name = '';
  for (const line of lines.slice(0, 5)) {
    if (!line.includes('@') && !line.includes('http') && line.length < 35 && /^[a-zA-Z\s.'-]+$/.test(line)) {
      name = line;
      break;
    }
  }

  // Extract Location if present
  const locationMatch = rawText.match(/(?:San Francisco|New York|Seattle|Austin|Boston|London|Bengaluru|Berlin|Toronto|Chicago|Remote)[^,\n]*/i);
  const location = locationMatch ? locationMatch[0].trim() : '';

  // Extract Skills by keyword matching only — never invent entries
  const commonTech = [
    { name: 'TypeScript', category: 'Frontend' },
    { name: 'JavaScript', category: 'Frontend' },
    { name: 'React', category: 'Frontend' },
    { name: 'Next.js', category: 'Frontend' },
    { name: 'Vue', category: 'Frontend' },
    { name: 'Angular', category: 'Frontend' },
    { name: 'Tailwind CSS', category: 'Frontend' },
    { name: 'HTML', category: 'Frontend' },
    { name: 'CSS', category: 'Frontend' },
    { name: 'Node.js', category: 'Backend' },
    { name: 'Python', category: 'Backend' },
    { name: 'Java', category: 'Backend' },
    { name: 'Go', category: 'Backend' },
    { name: 'C++', category: 'Backend' },
    { name: 'FastAPI', category: 'Backend' },
    { name: 'Django', category: 'Backend' },
    { name: 'Express', category: 'Backend' },
    { name: 'GraphQL', category: 'Backend' },
    { name: 'PostgreSQL', category: 'Database' },
    { name: 'MySQL', category: 'Database' },
    { name: 'MongoDB', category: 'Database' },
    { name: 'Redis', category: 'Database' },
    { name: 'Docker', category: 'DevOps' },
    { name: 'Kubernetes', category: 'DevOps' },
    { name: 'AWS', category: 'Cloud' },
    { name: 'Azure', category: 'Cloud' },
    { name: 'GCP', category: 'Cloud' },
    { name: 'Git', category: 'Tools' },
    { name: 'TensorFlow', category: 'AI/ML' },
    { name: 'PyTorch', category: 'AI/ML' },
    { name: 'React Native', category: 'Mobile' },
    { name: 'Flutter', category: 'Mobile' },
  ];

  const extractedSkills: SkillItem[] = [];
  for (const tech of commonTech) {
    const regex = new RegExp(`\\b${tech.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
    if (regex.test(rawText)) {
      extractedSkills.push(tech);
    }
  }

  // Honest result: only what was actually found in the text.
  // Empty fields stay empty so the user fills them in the builder.
  return {
    personal: {
      name,
      headline: '',
      email,
      phone,
      location,
      profileImage: '',
    },
    about: '',
    skills: extractedSkills,
    education: [],
    experience: [],
    projects: [],
    certifications: [],
    achievements: [],
    research: [],
    social: {
      github: githubMatch ? `https://github.com/${githubMatch[1]}` : '',
      linkedin: linkedinMatch ? `https://linkedin.com/in/${linkedinMatch[1]}` : '',
      twitter: '',
      website: '',
    },
    contact: {
      email,
      phone,
    }
  };
}

export function assistTextMock(action: string, text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return 'Dynamic and results-driven software engineer specializing in scalable applications.';

  switch (action) {
    case 'professional':
      return `Experienced professional with demonstrated expertise in ${trimmed.replace(/^I am a |^Passionate /i, '')}. Committed to engineering excellence, scalable architectures, and cross-functional team leadership.`;
    case 'shorten':
      return trimmed.length > 80
        ? trimmed.split('.')[0] + '.'
        : trimmed;
    case 'engaging':
      return `Transforming ambitious concepts into elegant, high-impact digital solutions: ${trimmed}`;
    case 'improve':
    default:
      return `${trimmed.charAt(0).toUpperCase() + trimmed.slice(1)} Emphasizing proactive problem-solving, clean code aesthetics, and measurable impact.`;
  }
}

export function analyzeQualityMock(data: PortfolioData) {
  let score = 0;
  const checks: { label: string; passed: boolean; tip?: string }[] = [];

  // Name check
  if (data.personal?.name?.trim()) {
    score += 15;
    checks.push({ label: 'Full name provided', passed: true });
  } else {
    checks.push({ label: 'Missing full name', passed: false, tip: 'Add your full name in the Hero section' });
  }

  // Headline check
  if (data.personal?.headline?.trim()) {
    score += 10;
    checks.push({ label: 'Professional headline defined', passed: true });
  } else {
    checks.push({ label: 'Add a professional headline', passed: false, tip: 'Specify your target role (e.g. Full Stack Engineer)' });
  }

  // About check
  if (data.about && data.about.length > 40) {
    score += 15;
    checks.push({ label: 'Comprehensive About section', passed: true });
  } else {
    checks.push({ label: 'Expand About summary', passed: false, tip: 'Write 2-3 sentences highlighting your core passion and experience' });
  }

  // Skills check
  if (data.skills && data.skills.length >= 4) {
    score += 15;
    checks.push({ label: `${data.skills.length} technical skills cataloged`, passed: true });
  } else {
    checks.push({ label: 'Add at least 4 skills', passed: false, tip: 'List your core programming languages and frameworks' });
  }

  // Projects check
  if (data.projects && data.projects.length >= 2) {
    score += 20;
    checks.push({ label: `${data.projects.length} showcase projects added`, passed: true });
  } else {
    checks.push({ label: 'Add at least 2 showcase projects', passed: false, tip: 'Projects are the #1 thing recruiters review' });
  }

  // Social Links
  if (data.social?.github || data.social?.linkedin) {
    score += 15;
    checks.push({ label: 'Professional social links attached', passed: true });
  } else {
    checks.push({ label: 'Link GitHub or LinkedIn profile', passed: false, tip: 'Include your active GitHub or LinkedIn URL' });
  }

  // Experience / Education
  if (data.experience?.length > 0 || data.education?.length > 0) {
    score += 10;
    checks.push({ label: 'Work experience or academic background included', passed: true });
  } else {
    checks.push({ label: 'Add education or work experience', passed: false, tip: 'Add your college degree or internships' });
  }

  return {
    score: Math.min(100, score),
    checks,
    suggestions: checks.filter(c => !c.passed).map(c => c.tip || c.label)
  };
}
