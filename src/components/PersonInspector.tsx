import React, { useEffect, useState } from 'react';
import {
  Briefcase,
  Calendar,
  ChevronRight,
  Edit3,
  Heart,
  ImagePlus,
  MapPin,
  Mic,
  MicOff,
  Phone,
  Plus,
  Save,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react';
import { FamilyTreeState, Person } from '../types';
import { useSpeechInput } from '../hooks/useSpeechInput';
import { compressImageFile } from '../utils/imageUtils';
import {
  getAncestors,
  getChildren,
  getDescendantCount,
  getSiblings,
} from '../utils/treeUtils';
import { parseVoiceUtterance } from '../utils/voiceParser';

interface PersonInspectorProps {
  state: FamilyTreeState;
  personId: string;
  initialEditMode?: boolean;
  onClose: () => void;
  onSelectPerson: (id: string) => void;
  onOpenSpotlight: (id: string) => void;
  onAddChild: (
    parentId: string,
    data: { name: string; spouse?: string; englishName?: string; notes?: string }
  ) => void;
  onUpdatePerson: (id: string, patch: Partial<Person>) => void;
  onUpdateMeta: (title: string, subtitle: string) => void;
  onDeletePerson: (id: string) => void;
  onOpenBulkStudio?: (parentId: string) => void;
}

type VoiceTarget = 'child' | 'spouseQuick' | 'editName' | 'editSpouse' | null;

export const PersonInspector: React.FC<PersonInspectorProps> = ({
  state,
  personId,
  initialEditMode = false,
  onClose,
  onSelectPerson,
  onOpenSpotlight,
  onAddChild,
  onUpdatePerson,
  onUpdateMeta,
  onDeletePerson,
  onOpenBulkStudio,
}) => {
  const person = state.people[personId];
  const isRoot = personId === state.rootId;

  const [isEditing, setIsEditing] = useState(initialEditMode);
  const [quickPanel, setQuickPanel] = useState<'none' | 'child' | 'spouse'>('none');
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Edit fields
  const [editName, setEditName] = useState('');
  const [editSpouse, setEditSpouse] = useState('');
  const [editEnglish, setEditEnglish] = useState('');
  const [editBirth, setEditBirth] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editOccupation, setEditOccupation] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editPhoto, setEditPhoto] = useState<string | undefined>(undefined);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [editStatus, setEditStatus] = useState<Person['status']>('living');
  const [editParentId, setEditParentId] = useState<string>('');
  const [editBannerSubtitle, setEditBannerSubtitle] = useState(state.meta.subtitle);

  // Add Child quick fields
  const [childName, setChildName] = useState('');
  const [childSpouse, setChildSpouse] = useState('');
  const [childEnglish, setChildEnglish] = useState('');

  // Add / Update Spouse quick field
  const [spouseInput, setSpouseInput] = useState('');

  const [voiceTarget, setVoiceTarget] = useState<VoiceTarget>(null);

  // Locked strictly to Telugu (te-IN)
  const speech = useSpeechInput({
    lang: 'te-IN',
    continuous: false,
    onFinalTranscript: (transcript) => {
      const parsed = parseVoiceUtterance(transcript);
      if (voiceTarget === 'child') {
        if (parsed.name) setChildName(parsed.name);
        if (parsed.spouse) setChildSpouse(parsed.spouse);
      } else if (voiceTarget === 'spouseQuick') {
        setSpouseInput(parsed.name || transcript.trim());
      } else if (voiceTarget === 'editName') {
        if (parsed.name) setEditName(parsed.name);
        if (parsed.spouse) setEditSpouse(parsed.spouse);
      } else if (voiceTarget === 'editSpouse') {
        setEditSpouse(transcript.trim());
      }
      setVoiceTarget(null);
    },
  });

  useEffect(() => {
    if (!person) return;
    setIsEditing(initialEditMode);
    setConfirmDelete(false);
    setQuickPanel('none');
    setEditName(person.name);
    setEditSpouse(person.spouse ?? '');
    setEditEnglish(person.englishName ?? '');
    setEditBirth(person.birthYear ?? '');
    setEditLocation(person.location ?? '');
    setEditOccupation(person.occupation ?? '');
    setEditPhone(person.phone ?? '');
    setEditNotes(person.notes ?? '');
    setEditPhoto(person.photoUrl);
    setPhotoError(null);
    setEditStatus(person.status ?? 'living');
    setEditParentId(person.parentId ?? '');
    setEditBannerSubtitle(state.meta.subtitle);
    setChildName('');
    setChildSpouse('');
    setChildEnglish('');
    setSpouseInput(person.spouse ?? '');
    speech.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [personId, initialEditMode]);

  if (!person) return null;

  const ancestors = getAncestors(state.people, person.id);
  const children = getChildren(state.people, person.id, true);
  const siblings = getSiblings(state.people, person.id, true);
  const totalDescendants = getDescendantCount(state.people, person.id, true);
  const parent = person.parentId ? state.people[person.parentId] : undefined;

  const allParents = Object.values(state.people)
    .filter((p) => p.id !== person.id)
    .sort((a, b) => {
      if (a.id === state.rootId) return -1;
      if (b.id === state.rootId) return 1;
      return a.code.localeCompare(b.code, undefined, { numeric: true });
    });

  const handlePhotoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPhotoBusy(true);
    setPhotoError(null);
    try {
      const compressed = await compressImageFile(file, 720, 0.8);
      setEditPhoto(compressed);
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Could not load photo.');
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editName.trim()) return;
    const patch: Partial<Person> = {
      name: editName.trim(),
      spouse: editSpouse.trim() || undefined,
      englishName: editEnglish.trim() || undefined,
      birthYear: editBirth.trim() || undefined,
      location: editLocation.trim() || undefined,
      occupation: editOccupation.trim() || undefined,
      phone: editPhone.trim() || undefined,
      notes: editNotes.trim() || undefined,
      status: editStatus,
      parentId: isRoot ? null : editParentId || person.parentId,
    };
    if (editPhoto !== person.photoUrl) {
      patch.photoUrl = editPhoto;
    }
    onUpdatePerson(person.id, patch);
    if (isRoot) {
      const title = editSpouse.trim()
        ? `${editName.trim()} - ${editSpouse.trim()}`
        : editName.trim();
      onUpdateMeta(title, editBannerSubtitle.trim() || 'వంశ వృక్షం');
    }
    setIsEditing(false);
  };

  const handleCreateChild = (e: React.FormEvent) => {
    e.preventDefault();
    if (!childName.trim()) return;
    onAddChild(person.id, {
      name: childName.trim(),
      spouse: childSpouse.trim() || undefined,
      englishName: childEnglish.trim() || undefined,
    });
    setChildName('');
    setChildSpouse('');
    setChildEnglish('');
  };

  const handleSaveSpouse = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = spouseInput.trim();
    onUpdatePerson(person.id, {
      spouse: cleaned || undefined,
    });
    if (isRoot) {
      const title = cleaned ? `${person.name} - ${cleaned}` : person.name;
      onUpdateMeta(title, state.meta.subtitle);
    }
    setQuickPanel('none');
  };

  const triggerMic = (target: VoiceTarget) => {
    if (speech.isListening && voiceTarget === target) {
      speech.stop();
      setVoiceTarget(null);
      return;
    }
    setVoiceTarget(target);
    speech.start();
  };

  const initialChar = person.name.trim().charAt(0) || 'మ';

  return (
    <aside
      className="glass-panel drawer-right"
      style={{
        position: 'fixed',
        top: 16,
        right: 16,
        bottom: 16,
        width: 392,
        maxWidth: 'calc(100vw - 32px)',
        borderRadius: 16,
        zIndex: 40,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
      aria-label="Person Details"
    >
      <div className="sheet-grab-handle" aria-hidden="true" />
      {/* Top Header */}
      <div
        style={{
          padding: '14px 18px 13px',
          borderBottom: '1px solid rgba(226, 184, 87, 0.18)',
          background: 'linear-gradient(180deg, rgba(226, 184, 87, 0.08) 0%, transparent 100%)',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 10,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 3,
              fontSize: 11,
              fontFamily: 'var(--font-ui)',
              color: 'var(--ink-muted)',
              maxWidth: '78%',
            }}
          >
            {ancestors.map((anc, idx) => (
              <React.Fragment key={anc.id}>
                {idx > 0 && <ChevronRight size={11} style={{ opacity: 0.5 }} />}
                <button
                  type="button"
                  onClick={() => onSelectPerson(anc.id)}
                  style={{
                    background: 'none',
                    border: 'none',
                    padding: '1px 3px',
                    cursor: 'pointer',
                    color: anc.id === person.id ? 'var(--gold-bright)' : 'var(--ink-secondary)',
                    fontWeight: anc.id === person.id ? 600 : 400,
                    fontSize: 11,
                    borderRadius: 4,
                  }}
                >
                  {anc.id === state.rootId ? 'మూలం' : anc.code}
                </button>
              </React.Fragment>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className={`btn-icon ${isEditing ? 'active' : ''}`}
              style={{ width: 32, height: 32 }}
              title="Edit details"
              onClick={() => {
                setIsEditing((v) => !v);
                setQuickPanel('none');
              }}
            >
              <Edit3 size={14} />
            </button>
            <button
              type="button"
              className="btn-icon"
              style={{ width: 32, height: 32 }}
              title="Close details"
              onClick={onClose}
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Identity Row (clickable photo opens Spotlight!) */}
        {person.photoUrl && !isEditing && (
          <button
            type="button"
            className="drawer-photo-hero"
            onClick={() => onOpenSpotlight(person.id)}
            title="Tap to open full-screen blurred spotlight"
          >
            <img src={person.photoUrl} alt={person.name} />
            <span className="drawer-photo-hint">Tap to highlight</span>
          </button>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: 13 }}>
          <button
            type="button"
            onClick={() => onOpenSpotlight(person.id)}
            title="Open Spotlight view"
            style={{
              width: 50,
              height: 50,
              borderRadius: '50%',
              flexShrink: 0,
              padding: 0,
              overflow: 'hidden',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background:
                person.status === 'child_death'
                  ? 'rgba(40, 44, 56, 0.9)'
                  : 'linear-gradient(135deg, #fae3a2 0%, #c08e2d 100%)',
              color: person.status === 'child_death' ? '#a69e8e' : '#1e1404',
              fontFamily: 'var(--font-display)',
              fontWeight: 800,
              fontSize: 21,
              border: '2px solid rgba(255, 240, 195, 0.5)',
            }}
          >
            {person.photoUrl ? (
              <img
                src={person.photoUrl}
                alt={person.name}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            ) : (
              initialChar
            )}
          </button>

          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 2 }}>
              <span
                style={{
                  fontFamily: 'var(--font-ui)',
                  fontSize: 11,
                  fontWeight: 700,
                  padding: '2px 7px',
                  borderRadius: 999,
                  background: 'rgba(226, 184, 87, 0.16)',
                  border: '1px solid rgba(226, 184, 87, 0.45)',
                  color: 'var(--gold-bright)',
                }}
              >
                {isRoot ? 'Root' : `#${person.code}`}
              </span>
              {person.status === 'child_death' && (
                <span
                  style={{
                    fontSize: 10.5,
                    padding: '2px 6px',
                    borderRadius: 999,
                    background: 'rgba(180, 160, 140, 0.15)',
                    color: 'var(--ink-secondary)',
                  }}
                >
                  Child death
                </span>
              )}
              {person.status === 'deceased' && (
                <span
                  style={{
                    fontSize: 10.5,
                    padding: '2px 6px',
                    borderRadius: 999,
                    background: 'rgba(180, 160, 140, 0.15)',
                    color: 'var(--ink-secondary)',
                  }}
                >
                  Late
                </span>
              )}
            </div>

            <div
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 18.5,
                fontWeight: 700,
                color: 'var(--ink-primary)',
                lineHeight: 1.25,
                wordBreak: 'break-word',
              }}
            >
              {person.name}
            </div>
            {person.spouse && (
              <div style={{ fontSize: 13.5, color: 'var(--gold-bright)', marginTop: 1 }}>
                / {person.spouse}
              </div>
            )}
            {person.englishName && (
              <div
                style={{
                  fontSize: 11.5,
                  fontFamily: 'var(--font-ui)',
                  color: 'var(--ink-muted)',
                  marginTop: 2,
                }}
              >
                {person.englishName}
              </div>
            )}
          </div>
        </div>

        {/* Always-visible Quick Action Buttons: Add Child + Add Spouse */}
        {!isEditing && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 13 }}>
            <button
              type="button"
              className={quickPanel === 'child' ? 'btn-gold' : 'btn-ghost'}
              style={{ fontSize: 12.5, padding: '8px 10px', minHeight: 38 }}
              onClick={() => setQuickPanel((q) => (q === 'child' ? 'none' : 'child'))}
            >
              <Plus size={14} /> Add Child
            </button>
            <button
              type="button"
              className={quickPanel === 'spouse' ? 'btn-gold' : 'btn-ghost'}
              style={{ fontSize: 12.5, padding: '8px 10px', minHeight: 38 }}
              onClick={() => {
                setSpouseInput(person.spouse ?? '');
                setQuickPanel((q) => (q === 'spouse' ? 'none' : 'spouse'));
              }}
            >
              <Heart size={13} /> {person.spouse ? 'Edit Spouse' : 'Add Spouse'}
            </button>
          </div>
        )}
      </div>

      {/* Scrollable Body */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '14px 18px 22px' }}>
        {isEditing ? (
          <form onSubmit={handleSaveEdit} style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
            {/* Photo Uploader (top 70% portrait on node card + full-screen spotlight!) */}
            <div className="photo-uploader-card">
              <div className="photo-uploader-preview">
                {editPhoto ? (
                  <img src={editPhoto} alt="Preview" />
                ) : (
                  <ImagePlus size={22} color="#e2b857" />
                )}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="field-label" style={{ marginBottom: 4 }}>
                  Person Photo (70% top card)
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <label className="btn-ghost" style={{ fontSize: 12, padding: '6px 10px', cursor: 'pointer' }}>
                    <ImagePlus size={13} /> {photoBusy ? 'Compressing…' : editPhoto ? 'Change' : 'Add Photo'}
                    <input
                      type="file"
                      accept="image/*"
                      style={{ display: 'none' }}
                      onChange={handlePhotoFile}
                      disabled={photoBusy}
                    />
                  </label>
                  {editPhoto && (
                    <button
                      type="button"
                      className="btn-ghost"
                      style={{ fontSize: 12, padding: '6px 10px', color: 'var(--danger)' }}
                      onClick={() => setEditPhoto(undefined)}
                    >
                      Remove
                    </button>
                  )}
                </div>
                {photoError && (
                  <div style={{ fontSize: 11, color: 'var(--danger)', marginTop: 4 }}>
                    {photoError}
                  </div>
                )}
              </div>
            </div>

            <div>
              <label className="field-label">{isRoot ? 'Founder 1 Name' : 'పేరు (Name)'}</label>
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  className="field-input"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className={`btn-icon ${speech.isListening && voiceTarget === 'editName' ? 'active' : ''}`}
                  onClick={() => triggerMic('editName')}
                  title="తెలుగులో పేరు చెప్పండి"
                >
                  {speech.isListening && voiceTarget === 'editName' ? (
                    <MicOff size={15} color="#ff8f70" />
                  ) : (
                    <Mic size={15} />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label className="field-label">{isRoot ? 'Founder 2 Name' : 'భార్య / భర్త (Spouse)'}</label>
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  className="field-input"
                  value={editSpouse}
                  onChange={(e) => setEditSpouse(e.target.value)}
                  placeholder="ఉదా: సత్తెమ్మ"
                />
                <button
                  type="button"
                  className={`btn-icon ${speech.isListening && voiceTarget === 'editSpouse' ? 'active' : ''}`}
                  onClick={() => triggerMic('editSpouse')}
                  title="తెలుగులో భార్య / భర్త పేరు చెప్పండి"
                >
                  {speech.isListening && voiceTarget === 'editSpouse' ? (
                    <MicOff size={15} color="#ff8f70" />
                  ) : (
                    <Mic size={15} />
                  )}
                </button>
              </div>
            </div>

            {isRoot && (
              <div>
                <label className="field-label">Banner Subtitle</label>
                <input
                  className="field-input"
                  value={editBannerSubtitle}
                  onChange={(e) => setEditBannerSubtitle(e.target.value)}
                  placeholder="వంశ వృక్షం"
                />
              </div>
            )}

            <div>
              <label className="field-label">English Name (Optional)</label>
              <input
                className="field-input"
                value={editEnglish}
                onChange={(e) => setEditEnglish(e.target.value)}
                placeholder="e.g. Marni Veerraju"
              />
            </div>

            {!isRoot && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <div>
                  <label className="field-label">Status</label>
                  <select
                    className="field-select"
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as Person['status'])}
                  >
                    <option value="living">Living</option>
                    <option value="deceased">Deceased / Late</option>
                    <option value="child_death">Child death</option>
                  </select>
                </div>
                <div>
                  <label className="field-label">Birth Year</label>
                  <input
                    className="field-input"
                    value={editBirth}
                    onChange={(e) => setEditBirth(e.target.value)}
                    placeholder="1978"
                  />
                </div>
              </div>
            )}

            {!isRoot && (
              <div>
                <label className="field-label">Parent (Move branch)</label>
                <select
                  className="field-select"
                  value={editParentId}
                  onChange={(e) => setEditParentId(e.target.value)}
                >
                  {allParents.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.id === state.rootId ? 'Root — ' : `${p.code}. `}
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <div>
                <label className="field-label">Village / City</label>
                <input
                  className="field-input"
                  value={editLocation}
                  onChange={(e) => setEditLocation(e.target.value)}
                />
              </div>
              <div>
                <label className="field-label">Occupation</label>
                <input
                  className="field-input"
                  value={editOccupation}
                  onChange={(e) => setEditOccupation(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className="field-label">Phone</label>
              <input
                className="field-input"
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                placeholder="+91 ..."
              />
            </div>

            <div>
              <label className="field-label">Notes / Memories</label>
              <textarea
                className="field-textarea"
                rows={3}
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
              />
            </div>

            {speech.isListening && (
              <div style={{ fontSize: 12, color: '#ffad96' }}>
                వింటోంది (తెలుగు)... {speech.interimText}
              </div>
            )}
            {speech.error && (
              <div style={{ fontSize: 12, color: 'var(--danger)' }}>{speech.error}</div>
            )}

            <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
              <button type="submit" className="btn-gold" style={{ flex: 1 }}>
                <Save size={14} /> Save changes
              </button>
              <button type="button" className="btn-ghost" onClick={() => setIsEditing(false)}>
                Cancel
              </button>
            </div>

            {!isRoot && (
              <div
                style={{
                  marginTop: 10,
                  paddingTop: 12,
                  borderTop: '1px solid rgba(228,116,116,0.2)',
                }}
              >
                {!confirmDelete ? (
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{
                      width: '100%',
                      color: 'var(--danger)',
                      borderColor: 'rgba(228,116,116,0.3)',
                    }}
                    onClick={() => setConfirmDelete(true)}
                  >
                    <Trash2 size={14} /> Delete person
                  </button>
                ) : (
                  <div
                    style={{
                      padding: 10,
                      borderRadius: 10,
                      background: 'rgba(228, 116, 116, 0.1)',
                      border: '1px solid rgba(228, 116, 116, 0.35)',
                    }}
                  >
                    <div style={{ fontSize: 12, color: '#ffb5b5', marginBottom: 8 }}>
                      Delete <strong>{person.name}</strong>
                      {totalDescendants > 0
                        ? ` and ${totalDescendants} descendant${totalDescendants === 1 ? '' : 's'}?`
                        : '?'}
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button
                        type="button"
                        className="btn-ghost"
                        style={{
                          flex: 1,
                          background: 'rgba(228,116,116,0.22)',
                          borderColor: 'var(--danger)',
                          color: '#fff',
                        }}
                        onClick={() => onDeletePerson(person.id)}
                      >
                        Yes, delete
                      </button>
                      <button
                        type="button"
                        className="btn-ghost"
                        onClick={() => setConfirmDelete(false)}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </form>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 15 }}>
            {/* Inline Quick Add Child (with Telugu voice mic!) */}
            {quickPanel === 'child' && (
              <form
                onSubmit={handleCreateChild}
                style={{
                  padding: 12,
                  borderRadius: 12,
                  background: 'rgba(226, 184, 87, 0.08)',
                  border: '1px solid rgba(226, 184, 87, 0.36)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    color: 'var(--gold-bright)',
                    fontFamily: 'var(--font-ui)',
                  }}
                >
                  పిల్లల పేరు జోడించండి ({isRoot ? 'Root' : person.code})
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input
                    className="field-input"
                    placeholder="తెలుగులో చెప్పండి లేదా టైప్ చేయండి"
                    value={childName}
                    onChange={(e) => setChildName(e.target.value)}
                    autoFocus
                    required
                  />
                  <button
                    type="button"
                    className={`btn-icon ${speech.isListening && voiceTarget === 'child' ? 'active' : ''}`}
                    style={{ width: 42, height: 42, flexShrink: 0 }}
                    onClick={() => triggerMic('child')}
                    title="తెలుగులో పేరు చెప్పండి"
                  >
                    {speech.isListening && voiceTarget === 'child' ? (
                      <MicOff size={17} color="#ff8f70" />
                    ) : (
                      <Mic size={17} />
                    )}
                  </button>
                </div>
                <input
                  className="field-input"
                  placeholder="భార్య / భర్త పేరు (ఐచ్ఛికం)"
                  value={childSpouse}
                  onChange={(e) => setChildSpouse(e.target.value)}
                />
                {speech.isListening && voiceTarget === 'child' && (
                  <div style={{ fontSize: 12, color: '#ffad96' }}>
                    వింటోంది (తెలుగు)... {speech.interimText}
                  </div>
                )}
                {speech.error && (
                  <div style={{ fontSize: 11.5, color: 'var(--danger)' }}>{speech.error}</div>
                )}
                <div style={{ display: 'flex', gap: 7 }}>
                  <button type="submit" className="btn-gold" style={{ flex: 1 }}>
                    <Plus size={14} /> Add Child
                  </button>
                  {onOpenBulkStudio && (
                    <button
                      type="button"
                      className="btn-ghost"
                      title="Open hands-free Telugu voice entry"
                      onClick={() => onOpenBulkStudio(person.id)}
                    >
                      <Mic size={14} /> Voice
                    </button>
                  )}
                </div>
              </form>
            )}

            {/* Inline Quick Add / Edit Spouse (with Telugu voice mic!) */}
            {quickPanel === 'spouse' && (
              <form
                onSubmit={handleSaveSpouse}
                style={{
                  padding: 12,
                  borderRadius: 12,
                  background: 'rgba(226, 184, 87, 0.08)',
                  border: '1px solid rgba(226, 184, 87, 0.36)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    color: 'var(--gold-bright)',
                    fontFamily: 'var(--font-ui)',
                  }}
                >
                  భార్య / భర్త పేరు ({person.name})
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input
                    className="field-input"
                    placeholder="తెలుగులో పేరు చెప్పండి (ఉదా: సత్తెమ్మ)"
                    value={spouseInput}
                    onChange={(e) => setSpouseInput(e.target.value)}
                    autoFocus
                  />
                  <button
                    type="button"
                    className={`btn-icon ${speech.isListening && voiceTarget === 'spouseQuick' ? 'active' : ''}`}
                    style={{ width: 42, height: 42, flexShrink: 0 }}
                    onClick={() => triggerMic('spouseQuick')}
                    title="తెలుగులో పేరు చెప్పండి"
                  >
                    {speech.isListening && voiceTarget === 'spouseQuick' ? (
                      <MicOff size={17} color="#ff8f70" />
                    ) : (
                      <Mic size={17} />
                    )}
                  </button>
                </div>
                {speech.isListening && voiceTarget === 'spouseQuick' && (
                  <div style={{ fontSize: 12, color: '#ffad96' }}>
                    వింటోంది (తెలుగు)... {speech.interimText}
                  </div>
                )}
                {speech.error && (
                  <div style={{ fontSize: 11.5, color: 'var(--danger)' }}>{speech.error}</div>
                )}
                <div style={{ display: 'flex', gap: 7 }}>
                  <button type="submit" className="btn-gold" style={{ flex: 1 }}>
                    <Save size={14} /> Save Spouse
                  </button>
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => setQuickPanel('none')}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            {/* Mini Lineage Stats */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <div
                style={{
                  padding: '7px 10px',
                  borderRadius: 9,
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px solid rgba(226,184,87,0.16)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontSize: 12,
                  fontFamily: 'var(--font-ui)',
                }}
              >
                <span style={{ color: 'var(--ink-muted)' }}>Direct children</span>
                <strong style={{ color: 'var(--gold-bright)', fontSize: 14 }}>
                  {children.length}
                </strong>
              </div>
              <div
                style={{
                  padding: '7px 10px',
                  borderRadius: 9,
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px solid rgba(226,184,87,0.16)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontSize: 12,
                  fontFamily: 'var(--font-ui)',
                }}
              >
                <span style={{ color: 'var(--ink-muted)' }}>Lineage total</span>
                <strong style={{ color: 'var(--gold-bright)', fontSize: 14 }}>
                  {totalDescendants}
                </strong>
              </div>
            </div>

            {/* Metadata details */}
            {(person.birthYear ||
              person.location ||
              person.occupation ||
              person.phone ||
              person.notes) && (
              <div
                style={{
                  padding: 12,
                  borderRadius: 11,
                  background: 'rgba(255,255,255,0.025)',
                  border: '1px solid rgba(226,184,87,0.16)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 7,
                  fontSize: 12.5,
                }}
              >
                {person.birthYear && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--ink-secondary)' }}>
                    <Calendar size={13} color="#e2b857" /> Born: {person.birthYear}
                  </div>
                )}
                {person.location && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--ink-secondary)' }}>
                    <MapPin size={13} color="#e2b857" /> {person.location}
                  </div>
                )}
                {person.occupation && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--ink-secondary)' }}>
                    <Briefcase size={13} color="#e2b857" /> {person.occupation}
                  </div>
                )}
                {person.phone && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--ink-secondary)' }}>
                    <Phone size={13} color="#e2b857" /> {person.phone}
                  </div>
                )}
                {person.notes && (
                  <div style={{ color: 'var(--ink-secondary)', lineHeight: 1.5, fontStyle: 'italic' }}>
                    {person.notes}
                  </div>
                )}
              </div>
            )}

            {/* Quick jump button when this node is a cross-branch marriage link (e.g. 5.1.1 -> 1.1..1.4, 6.2.1.1 -> 6.1.1.1) */}
            {(person.code === '5.1.1' || person.code === '6.2.1.1') && (() => {
              const targetCode = person.code === '5.1.1' ? '1' : '6.1.1.1';
              const target = Object.values(state.people).find((p) => p.code === targetCode);
              if (!target) return null;
              return (
                <button
                  type="button"
                  className="btn-gold"
                  style={{ width: '100%' }}
                  onClick={() => onSelectPerson(target.id)}
                >
                  <ChevronRight size={15} /> Jump to {target.code}. {target.name}
                </button>
              );
            })()}

            {/* Parent Jump Card */}
            {parent && (
              <div>
                <div className="field-label" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <User size={12} /> Parent
                </div>
                <button
                  type="button"
                  onClick={() => onSelectPerson(parent.id)}
                  style={{
                    width: '100%',
                    textAlign: 'left',
                    padding: '10px 12px',
                    borderRadius: 10,
                    background: 'rgba(255,255,255,0.03)',
                    border: '1px solid rgba(226,184,87,0.2)',
                    color: 'var(--ink-primary)',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <span style={{ fontSize: 13.5 }}>
                    <strong style={{ color: 'var(--gold-bright)', marginRight: 5 }}>
                      {parent.id === state.rootId ? 'Root' : `${parent.code}.`}
                    </strong>
                    {parent.name}
                    {parent.spouse ? ` / ${parent.spouse}` : ''}
                  </span>
                  <ChevronRight size={14} color="#e2b857" />
                </button>
              </div>
            )}

            {/* Children Section */}
            <div>
              <div className="field-label" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                <Users size={12} /> Children ({children.length})
              </div>

              {children.length === 0 ? (
                <div
                  style={{
                    padding: '14px 12px',
                    borderRadius: 10,
                    background: 'rgba(255,255,255,0.02)',
                    border: '1px dashed rgba(226,184,87,0.22)',
                    color: 'var(--ink-muted)',
                    fontSize: 12.5,
                    textAlign: 'center',
                  }}
                >
                  No children recorded yet. Tap <strong>Add Child</strong> above.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                  {children.map((ch) => {
                    const chKids = getChildren(state.people, ch.id, true).length;
                    const chTotal = getDescendantCount(state.people, ch.id, true);
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => onSelectPerson(ch.id)}
                        style={{
                          width: '100%',
                          textAlign: 'left',
                          padding: '10px 12px',
                          borderRadius: 10,
                          background:
                            ch.status === 'child_death'
                              ? 'rgba(255,255,255,0.018)'
                              : 'linear-gradient(135deg, rgba(226,184,87,0.06) 0%, rgba(255,255,255,0.02) 100%)',
                          border: '1px solid rgba(226,184,87,0.24)',
                          color: 'var(--ink-primary)',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 10,
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: 13.5, fontWeight: 500, lineHeight: 1.3 }}>
                            <strong style={{ color: 'var(--gold-bright)', marginRight: 6 }}>
                              {ch.code}.
                            </strong>
                            {ch.name}
                            {ch.spouse ? (
                              <span style={{ color: '#e6d3a0' }}> / {ch.spouse}</span>
                            ) : null}
                          </div>
                          <div
                            style={{
                              fontSize: 11,
                              color: 'var(--ink-muted)',
                              fontFamily: 'var(--font-ui)',
                              marginTop: 2,
                            }}
                          >
                            {ch.englishName ? `${ch.englishName} · ` : ''}
                            {chKids > 0
                              ? `${chKids} child${chKids === 1 ? '' : 'ren'} (${chTotal} total)`
                              : 'Click to view / add child or spouse'}
                          </div>
                        </div>
                        <ChevronRight size={15} color="#e2b857" style={{ flexShrink: 0 }} />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Siblings Chips */}
            {siblings.length > 0 && (
              <div>
                <div className="field-label">Siblings ({siblings.length})</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {siblings.map((sib) => (
                    <button
                      key={sib.id}
                      type="button"
                      className="btn-ghost"
                      style={{ fontSize: 12, padding: '6px 10px' }}
                      onClick={() => onSelectPerson(sib.id)}
                    >
                      <span style={{ color: 'var(--gold-bright)', fontWeight: 600 }}>
                        {sib.code}
                      </span>
                      {sib.name.split(' ')[0]}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
