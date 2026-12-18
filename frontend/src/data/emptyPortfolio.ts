import { PortfolioData } from '../types/portfolio';

/**
 * Honest, empty portfolio data skeleton.
 * Used for every real user portfolio so no fabricated sample
 * content (fake projects, employers, degrees, or stock photos)
 * ever leaks into a user's generated site.
 */
export function createEmptyPortfolioData(): PortfolioData {
  return {
    personal: {
      name: '',
      headline: '',
      email: '',
      phone: '',
      location: '',
      profileImage: '',
    },
    about: '',
    skills: [],
    education: [],
    experience: [],
    projects: [],
    certifications: [],
    achievements: [],
    research: [],
    social: {
      github: '',
      linkedin: '',
      twitter: '',
      website: '',
    },
    contact: {
      email: '',
      phone: '',
    },
  };
}
