import React from 'react';
import { useParams, Link } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { usePortfolio } from '../context/PortfolioContext';
import { PortfolioRenderer } from '../components/portfolio/PortfolioRenderer';

export const PublicPortfolioPage: React.FC = () => {
  const { username } = useParams<{ username: string }>();
  const { portfolios } = usePortfolio();

  // Match a portfolio whose owner's name resembles the username slug.
  // No sample-data fallback: unknown usernames get an honest not-found state.
  const portfolio = portfolios.find(p =>
    p.portfolioData.personal.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') === username?.toLowerCase()
  );

  if (!portfolio) {
    return (
      <div className="min-h-screen bg-[#070a12] text-slate-100 flex items-center justify-center p-6">
        <div className="text-center space-y-4 max-w-md">
          <h1 className="text-2xl font-extrabold text-white">Portfolio not found</h1>
          <p className="text-sm text-slate-400">
            No published portfolio matches <span className="text-cyan-400 font-semibold">@{username}</span>.
          </p>
          <Link
            to="/create"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors"
          >
            Build Your Own Free →
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#070a12] relative">
      {/* Subtle branding banner */}
      <div className="py-2 px-4 bg-slate-950/90 border-b border-slate-800 flex items-center justify-between text-xs text-slate-400">
        <span className="flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
          <span>Created with <strong>PortfolioAI</strong></span>
        </span>
        <Link
          to="/create"
          className="text-indigo-400 hover:text-indigo-300 font-semibold hover:underline"
        >
          Build Your Own Free →
        </Link>
      </div>

      <PortfolioRenderer portfolio={portfolio} />
    </div>
  );
};
