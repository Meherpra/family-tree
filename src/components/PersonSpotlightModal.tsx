import React, { useEffect } from 'react';
import {
  Briefcase,
  Calendar,
  ChevronRight,
  Edit3,
  Heart,
  ImagePlus,
  MapPin,
  Phone,
  Users,
  X,
} from 'lucide-react';
import { FamilyTreeState } from '../types';
import { getChildren, getDescendantCount } from '../utils/treeUtils';

interface PersonSpotlightModalProps {
  state: FamilyTreeState;
  personId: string;
  onClose: () => void;
  onOpenDetails: (id: string) => void;
  onOpenEdit: (id: string) => void;
  onSelectPerson: (id: string) => void;
}

/**
 * Creative full-screen blurred-background Spotlight pop-out:
 * - Entire surrounding screen is softly blurred & dimmed so only the portrait + details shine
 * - Top 70% of the regal gold-framed block displays the highlighted photo
 * - Bottom 30% displays the person's full details + quick actions
 */
export const PersonSpotlightModal: React.FC<PersonSpotlightModalProps> = ({
  state,
  personId,
  onClose,
  onOpenDetails,
  onOpenEdit,
  onSelectPerson,
}) => {
  const person = state.people[personId];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!person) return null;

  const isRoot = person.id === state.rootId;
  const parent = person.parentId ? state.people[person.parentId] : undefined;
  const directChildren = getChildren(state.people, person.id, true).length;
  const totalDescendants = getDescendantCount(state.people, person.id, true);
  const initialChar = person.name.trim().charAt(0) || 'మ';

  return (
    <div
      className="spotlight-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={`${person.name} spotlight`}
      onClick={onClose}
    >
      <div className="spotlight-halo" aria-hidden="true" />
      <div className="spotlight-card" onClick={(e) => e.stopPropagation()}>
        {/* Top 70% — Highlighted Full Portrait */}
        <div className="spotlight-photo-stage">
          {person.photoUrl ? (
            <img
              src={person.photoUrl}
              alt={person.name}
              className="spotlight-photo-img"
            />
          ) : (
            <div className="spotlight-photo-placeholder">
              <div className="spotlight-monogram">{initialChar}</div>
              <button
                type="button"
                className="btn-gold"
                style={{ marginTop: 14, padding: '8px 16px', fontSize: 12.5 }}
                onClick={() => onOpenEdit(person.id)}
              >
                <ImagePlus size={14} /> Add Photo
              </button>
            </div>
          )}

          {/* Soft bottom gradient fade into the details band */}
          <div className="spotlight-photo-vignette" aria-hidden="true" />

          {/* Floating code badge */}
          <div className="spotlight-code-pill">
            {isRoot ? 'Root Founders' : `#${person.code}`}
          </div>

          {/* Floating close button */}
          <button
            type="button"
            className="spotlight-close-btn"
            aria-label="Close spotlight"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        {/* Bottom 30% — Highlighted Identity & Details */}
        <div className="spotlight-details-band">
          <div className="spotlight-title-row">
            <div style={{ minWidth: 0, flex: 1 }}>
              <h2 className="spotlight-name">{person.name}</h2>
              {person.spouse && (
                <div className="spotlight-spouse">
                  <Heart size={13} color="#f6cf74" /> {person.spouse}
                </div>
              )}
              {person.englishName && (
                <div className="spotlight-english">{person.englishName}</div>
              )}
            </div>

            <div className="spotlight-counts">
              <Users size={13} color="#f6cf74" />
              <span>
                {directChildren} / {totalDescendants}
              </span>
            </div>
          </div>

          {(person.birthYear ||
            person.location ||
            person.occupation ||
            person.phone ||
            person.notes) && (
            <div className="spotlight-meta-chips">
              {person.birthYear && (
                <span className="spotlight-chip">
                  <Calendar size={12} color="#e2b857" /> {person.birthYear}
                </span>
              )}
              {person.location && (
                <span className="spotlight-chip">
                  <MapPin size={12} color="#e2b857" /> {person.location}
                </span>
              )}
              {person.occupation && (
                <span className="spotlight-chip">
                  <Briefcase size={12} color="#e2b857" /> {person.occupation}
                </span>
              )}
              {person.phone && (
                <span className="spotlight-chip">
                  <Phone size={12} color="#e2b857" /> {person.phone}
                </span>
              )}
            </div>
          )}

          {person.notes && <p className="spotlight-notes">{person.notes}</p>}

          <div className="spotlight-actions">
            <button
              type="button"
              className="btn-gold"
              style={{ flex: 1, fontSize: 12.5, padding: '8px 12px' }}
              onClick={() => onOpenDetails(person.id)}
            >
              <Users size={14} /> View Children ({directChildren})
            </button>
            <button
              type="button"
              className="btn-ghost"
              style={{ fontSize: 12.5, padding: '8px 12px' }}
              onClick={() => onOpenEdit(person.id)}
            >
              <Edit3 size={14} /> Edit
            </button>
            {parent && (
              <button
                type="button"
                className="btn-ghost"
                style={{ fontSize: 12, padding: '8px 10px' }}
                onClick={() => onSelectPerson(parent.id)}
                title={`Go to parent ${parent.code}. ${parent.name}`}
              >
                <ChevronRight size={14} /> {parent.id === state.rootId ? 'Root' : parent.code}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
