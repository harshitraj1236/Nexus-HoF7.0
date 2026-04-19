import React from 'react';

export function Footer() {
  return (
    <footer className="bg-slate-950 py-12 border-t border-slate-900">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between">
        <div className="flex items-center gap-2 mb-4 md:mb-0">
          <div className="w-6 h-6 bg-indigo-600 rounded flex items-center justify-center">
            <div className="w-2 h-2 bg-white rounded-full" />
          </div>
          <span className="font-bold text-lg tracking-tight text-white">Nexus</span>
        </div>
        <p className="text-slate-500 text-sm">
          © {new Date().getFullYear()} Nexus Platform. All rights reserved.
        </p>
        <div className="flex space-x-6 mt-4 md:mt-0">
          <a href="#" className="text-slate-500 hover:text-white transition-colors text-sm">Terms</a>
          <a href="#" className="text-slate-500 hover:text-white transition-colors text-sm">Privacy</a>
          <a href="#" className="text-slate-500 hover:text-white transition-colors text-sm">Security</a>
        </div>
      </div>
    </footer>
  );
}
