import React, { useState } from 'react';
import { BookOpen, Download, Search, Layers, Grid, Table as TableIcon, RefreshCw, Share2, ExternalLink, Settings, ChevronDown, User, Check } from 'lucide-react';
import { ViewMode, FilterState } from '../types/book';

interface NavbarProps {
  viewMode: ViewMode;
  setViewMode: (mode: ViewMode) => void;
  filters: FilterState;
  setFilters: React.Dispatch<React.SetStateAction<FilterState>>;
  onOpenExport: () => void;
  totalBooks: number;
  onSyncDrive: () => void;
  isSyncingDrive: boolean;
  activePersona: string;
  personas: string[];
  onSelectPersona: (persona: string) => void;
  onSharePersonaUrl: () => void;
  spreadsheetId: string;
}

export const Navbar: React.FC<NavbarProps> = ({
  viewMode,
  setViewMode,
  filters,
  setFilters,
  onOpenExport,
  totalBooks,
  onSyncDrive,
  isSyncingDrive,
  activePersona,
  personas,
  onSelectPersona,
  onSharePersonaUrl,
  spreadsheetId,
}) => {
  const [isPersonaMenuOpen, setIsPersonaMenuOpen] = useState(false);

  const fullSheetUrl = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`;

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Top Row: Brand & Persona Selector */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between py-3 gap-3">
          
          {/* Brand & Persona Badge */}
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-amber-600 flex items-center justify-center text-white shadow-sm ring-4 ring-amber-50 shrink-0">
                <BookOpen className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-xl font-bold text-slate-900 tracking-tight leading-none">
                    Librería Digital
                  </h1>
                  
                  {/* Persona Selector Dropdown */}
                  <div className="relative">
                    <button
                      onClick={() => setIsPersonaMenuOpen(!isPersonaMenuOpen)}
                      className="flex items-center gap-1.5 px-3 py-1 bg-amber-100 hover:bg-amber-200/80 text-amber-900 border border-amber-300 rounded-full text-xs font-bold transition-all shadow-2xs"
                    >
                      <User className="w-3.5 h-3.5 text-amber-700" />
                      <span>{activePersona}</span>
                      <ChevronDown className="w-3 h-3 text-amber-700" />
                    </button>

                    {/* Dropdown Menu */}
                    {isPersonaMenuOpen && (
                      <div className="absolute left-0 mt-1.5 w-56 bg-white border border-slate-200 rounded-xl shadow-xl z-50 p-1.5 space-y-1 animate-in fade-in slide-in-from-top-2">
                        <div className="px-2.5 py-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100">
                          Seleccionar Página / Persona
                        </div>
                        {personas.map((persona) => {
                          const isSelected = activePersona.toLowerCase() === persona.toLowerCase();
                          return (
                            <button
                              key={persona}
                              onClick={() => {
                                onSelectPersona(persona);
                                setIsPersonaMenuOpen(false);
                              }}
                              className={`w-full text-left px-2.5 py-2 rounded-lg text-xs font-medium flex items-center justify-between transition-colors ${
                                isSelected
                                  ? 'bg-amber-50 text-amber-900 font-bold'
                                  : 'text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              <span>Librería de {persona}</span>
                              {isSelected && <Check className="w-3.5 h-3.5 text-amber-600" />}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                    {totalBooks} {totalBooks === 1 ? 'libro' : 'libros'}
                  </span>
                </div>

                <p className="text-xs font-medium mt-1 text-slate-500">
                  Catálogo de Google Drive • Página activa: <strong className="text-amber-700 font-semibold">{activePersona}</strong>
                </p>
              </div>
            </div>

            {/* Mobile View Toggle */}
            <div className="flex md:hidden items-center bg-slate-100 p-1 rounded-lg">
              <button
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded-md text-xs font-medium transition-colors ${
                  viewMode === 'grid' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                <Grid className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('table')}
                className={`p-1.5 rounded-md text-xs font-medium transition-colors ${
                  viewMode === 'table' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                <TableIcon className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('shelf')}
                className={`p-1.5 rounded-md text-xs font-medium transition-colors ${
                  viewMode === 'shelf' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                <Layers className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Search bar */}
          <div className="flex-1 max-w-md mx-0 md:mx-3">
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder={`Buscar libros de ${activePersona}...`}
                value={filters.query}
                onChange={(e) => setFilters((prev) => ({ ...prev, query: e.target.value }))}
                className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white transition-all"
              />
              {filters.query && (
                <button
                  onClick={() => setFilters((prev) => ({ ...prev, query: '' }))}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600 bg-slate-200 hover:bg-slate-300 rounded-full w-4 h-4 flex items-center justify-center"
                >
                  ✕
                </button>
              )}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center flex-wrap gap-2 justify-end">
            
            {/* View Switcher Desktop */}
            <div className="hidden md:flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200">
              <button
                onClick={() => setViewMode('grid')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
                  viewMode === 'grid'
                    ? 'bg-white text-slate-900 shadow-xs border border-slate-200/60 font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                title="Vista en cuadrícula"
              >
                <Grid className="w-3.5 h-3.5" />
                Cuadrícula
              </button>
              <button
                onClick={() => setViewMode('table')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
                  viewMode === 'table'
                    ? 'bg-white text-slate-900 shadow-xs border border-slate-200/60 font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                title="Vista en tabla de datos"
              >
                <TableIcon className="w-3.5 h-3.5" />
                Tabla
              </button>
              <button
                onClick={() => setViewMode('shelf')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
                  viewMode === 'shelf'
                    ? 'bg-white text-slate-900 shadow-xs border border-slate-200/60 font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                title="Vista por Estanterías y Baldas"
              >
                <Layers className="w-3.5 h-3.5" />
                Estanterías
              </button>
            </div>

            {/* Google Drive & Link Actions */}
            <div className="flex items-center gap-1.5">
              <button
                onClick={onSharePersonaUrl}
                className="flex items-center gap-1 px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 rounded-lg text-xs font-medium transition-colors"
                title={`Copiar enlace directo a la librería de ${activePersona}`}
              >
                <Share2 className="w-3.5 h-3.5 text-slate-600" />
                <span className="hidden lg:inline">Compartir URL</span>
              </button>

              <button
                onClick={onSyncDrive}
                disabled={isSyncingDrive}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg text-xs font-semibold transition-colors disabled:opacity-50"
                title="Sincronizar datos desde Google Sheets"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-emerald-600 ${isSyncingDrive ? 'animate-spin' : ''}`} />
                <span>Sincronizar Drive</span>
              </button>
            </div>

          </div>
        </div>
      </div>
    </header>
  );
};
