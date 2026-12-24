'use client';

/**
 * NP Sprout — Builder Left Sidebar
 * "Add Section" panel with categorised section cards.
 * Sections come from window.SPROUT_SECTIONS (public/builder/sprout-sections.js),
 * so the list renders once the engine reports ready.
 */

import { useEffect, useMemo, useState } from 'react';

interface SproutSection {
  label: string;
  icon: string;
  category: string;
  html: string;
}

interface SidebarProps {
  ready: boolean;
  onAddSection: (html: string) => void;
}

const CATEGORIES = ['All', 'Layout', 'Content', 'Conversion', 'Social Proof'];

export default function SproutBuilderSidebar({ ready, onAddSection }: SidebarProps) {
  const [activeCategory, setActiveCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [sections, setSections] = useState<Record<string, SproutSection>>({});

  useEffect(() => {
    if (ready) setSections((window as any).SPROUT_SECTIONS || {});
  }, [ready]);

  const visible = useMemo(
    () =>
      Object.entries(sections).filter(([, s]) => {
        const matchCat = activeCategory === 'All' || s.category === activeCategory;
        const matchSearch = !search || s.label.toLowerCase().includes(search.toLowerCase());
        return matchCat && matchSearch;
      }),
    [sections, activeCategory, search]
  );

  return (
    <aside className={`sprout-sidebar ${ready ? '' : 'is-loading'}`} aria-busy={!ready}>
      <div className="sprout-sidebar-header">
        <span className="sprout-sidebar-title">
          <i className="fas fa-plus-circle" /> Add Section
        </span>
      </div>

      <div className="sprout-sidebar-search">
        <i className="fas fa-search sprout-search-icon" />
        <input
          type="text"
          placeholder="Search sections..."
          value={search}
          disabled={!ready}
          onChange={(e) => setSearch(e.target.value)}
          className="sprout-search-input"
        />
      </div>

      <div className="sprout-sidebar-cats">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            disabled={!ready}
            className={`sprout-cat-btn ${activeCategory === cat ? 'active' : ''}`}
            onClick={() => setActiveCategory(cat)}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="sprout-section-list">
        {!ready && (
          <div className="sprout-sidebar-loading">
            <i className="fas fa-seedling fa-spin" /> Loading builder…
          </div>
        )}
        {ready && visible.length === 0 && (
          <div className="sprout-sidebar-loading">No sections match “{search}”.</div>
        )}
        {ready &&
          visible.map(([key, section]) => (
            <button
              key={key}
              className="sprout-section-card"
              onClick={() => onAddSection(section.html)}
              title={`Add ${section.label}`}
            >
              <span className="sprout-section-card-icon">
                <i className={`fas ${section.icon}`} />
              </span>
              <span className="sprout-section-card-label">{section.label}</span>
              <span className="sprout-section-card-add">
                <i className="fas fa-plus" />
              </span>
            </button>
          ))}
      </div>

      <div className="sprout-sidebar-footer">
        <p><i className="fas fa-mouse-pointer" /> Hover any block, then click it for the toolbar: edit text, change image, duplicate, delete, move up/down.</p>
        <p><i className="fas fa-arrows-alt" /> Drag sections to reorder. Save stores clean NP Sprout HTML.</p>
      </div>
    </aside>
  );
}
