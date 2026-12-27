import React, { useEffect, useState } from 'react';
import {
  FileText,
  Heart,
  Mic,
  MicOff,
  Plus,
  Sparkles,
  Undo2,
  UserPlus,
  X,
} from 'lucide-react';
import { FamilyTreeState } from '../types';
import { useSpeechInput } from '../hooks/useSpeechInput';
import { exportToOutlineText, findPersonByCode, parseOutlineText } from '../utils/treeUtils';
import { parseVoiceUtterance } from '../utils/voiceParser';

type StudioTab = 'voice' | 'form' | 'outline';
type AddMode = 'child' | 'spouse';

interface VoiceLogEntry {
  id: string;
  addedLabel: string;
  personId?: string;
}

interface EntryStudioProps {
  state: FamilyTreeState;
  defaultParentId: string;
  onClose: () => void;
  onAddChild: (
    parentId: string,
    data: { name: string; spouse?: string; englishName?: string; notes?: string }
  ) => { id: string; code: string; name: string };
  onSetSpouse: (personId: string, spouseName: string) => void;
  onBulkMergeOutline: (rawText: string) => number;
  onUndo: () => void;
  canUndo: boolean;
  onFocusPerson: (id: string) => void;
  onNotify: (msg: string) => void;
}

export const EntryStudio: React.FC<EntryStudioProps> = ({
  state,
  defaultParentId,
  onClose,
  onAddChild,
  onSetSpouse,
  onBulkMergeOutline,
  onUndo,
  canUndo,
  onFocusPerson,
  onNotify,
}) => {
  const [tab, setTab] = useState<StudioTab>('voice');
  const [addMode, setAddMode] = useState<AddMode>('child');
  const [parentId, setParentId] = useState(defaultParentId || state.rootId);
  const [handsFree, setHandsFree] = useState(true);
  const [voiceLog, setVoiceLog] = useState<VoiceLogEntry[]>([]);
  const [lastDraft, setLastDraft] = useState('');

  // Quick Form state
  const [formName, setFormName] = useState('');
  const [formSpouse, setFormSpouse] = useState('');
  const [formNotes, setFormNotes] = useState('');
  const [formMicTarget, setFormMicTarget] = useState<'name' | 'spouse' | null>(null);

  // Outline tab
  const [outlineText, setOutlineText] = useState('');

  useEffect(() => {
    if (defaultParentId && state.people[defaultParentId]) {
      setParentId(defaultParentId);
    }
  }, [defaultParentId, state.people]);

  useEffect(() => {
    if (tab === 'outline') {
      setOutlineText(exportToOutlineText(state));
    }
  }, [tab, state]);

  const sortedParents = Object.values(state.people).sort((a, b) => {
    if (a.id === state.rootId) return -1;
    if (b.id === state.rootId) return 1;
    return a.code.localeCompare(b.code, undefined, { numeric: true });
  });

  const handleVoiceUtterance = (raw: string) => {
    if (tab === 'form' && formMicTarget) {
      const parsed = parseVoiceUtterance(raw);
      if (formMicTarget === 'name') {
        setFormName(parsed.name || raw);
        if (parsed.spouse) setFormSpouse(parsed.spouse);
      } else {
        setFormSpouse(parsed.name || raw);
      }
      setFormMicTarget(null);
      return;
    }

    const parsed = parseVoiceUtterance(raw);
    if (parsed.isUndoCommand) {
      if (canUndo) {
        onUndo();
        onNotify('చివరి పేరు రద్దు చేయబడింది');
      }
      return;
    }

    if (!parsed.name) return;

    // Determine target person from spoken code if present
    let targetPersonId = parentId;
    if (parsed.parentCode) {
      const found = findPersonByCode(state.people, parsed.parentCode);
      if (found) {
        targetPersonId = found.id;
        setParentId(found.id);
      } else {
        onNotify(`నంబర్ "${parsed.parentCode}" కనపడలేదు`);
      }
    }

    const effectiveMode: AddMode = parsed.intent ?? addMode;

    if (!handsFree) {
      setLastDraft(raw);
      setAddMode(effectiveMode);
      setFormName(parsed.name);
      setFormSpouse(parsed.spouse ?? '');
      onNotify(`వినిపించింది: "${parsed.name}"`);
      return;
    }

    if (effectiveMode === 'spouse') {
      onSetSpouse(targetPersonId, parsed.name);
      const target = state.people[targetPersonId];
      setVoiceLog((prev) => [
        {
          id: `${Date.now()}_${Math.random()}`,
          addedLabel: `${target?.code === 'root' ? 'Root' : target?.code} జంట: ${parsed.name}`,
          personId: targetPersonId,
        },
        ...prev.slice(0, 14),
      ]);
      return;
    }

    const created = onAddChild(targetPersonId, {
      name: parsed.name,
      spouse: parsed.spouse,
    });

    setVoiceLog((prev) => [
      {
        id: `${Date.now()}_${Math.random()}`,
        addedLabel: `${created.code}. ${created.name}${parsed.spouse ? ` / ${parsed.spouse}` : ''}`,
        personId: created.id,
      },
      ...prev.slice(0, 14),
    ]);
  };

  // Locked strictly to Telugu (te-IN)
  const speech = useSpeechInput({
    lang: 'te-IN',
    continuous: tab === 'voice' && handsFree,
    onFinalTranscript: handleVoiceUtterance,
  });

  const handleManualAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) return;

    if (addMode === 'spouse') {
      onSetSpouse(parentId, formName.trim());
      const target = state.people[parentId];
      setVoiceLog((prev) => [
        {
          id: `${Date.now()}_${Math.random()}`,
          addedLabel: `${target?.code === 'root' ? 'Root' : target?.code} జంట: ${formName.trim()}`,
          personId: parentId,
        },
        ...prev.slice(0, 14),
      ]);
      setFormName('');
      setLastDraft('');
      return;
    }

    const created = onAddChild(parentId, {
      name: formName.trim(),
      spouse: formSpouse.trim() || undefined,
      notes: formNotes.trim() || undefined,
    });
    setVoiceLog((prev) => [
      {
        id: `${Date.now()}_${Math.random()}`,
        addedLabel: `${created.code}. ${created.name}${formSpouse.trim() ? ` / ${formSpouse.trim()}` : ''}`,
        personId: created.id,
      },
      ...prev.slice(0, 14),
    ]);
    setFormName('');
    setFormSpouse('');
    setFormNotes('');
    setLastDraft('');
  };

  const handleApplyOutline = () => {
    const items = parseOutlineText(outlineText);
    if (items.length === 0) {
      onNotify('నంబర్లతో ఉన్న పేర్లు ఇవ్వండి (ఉదా: 1.1.3 మార్ని రవి)');
      return;
    }
    const changed = onBulkMergeOutline(outlineText);
    onNotify(`${changed} పేర్లు ట్రీలో కలిపారు`);
  };

  const selectedParent = state.people[parentId];

  return (
    <aside
      className="glass-panel studio-left"
      style={{
        position: 'fixed',
        top: 68,
        left: 16,
        width: 344,
        maxHeight: 'calc(100vh - 150px)',
        borderRadius: 16,
        zIndex: 38,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
      aria-label="Telugu Voice Entry Studio"
    >
      <div className="sheet-grab-handle" aria-hidden="true" />
      {/* Header */}
      <div
        style={{
          padding: '13px 16px 10px',
          borderBottom: '1px solid rgba(226, 184, 87, 0.16)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Sparkles size={16} color="#fae3a2" />
          <span
            style={{
              fontFamily: 'var(--font-body)',
              fontWeight: 600,
              fontSize: 14,
              color: 'var(--gold-bright)',
            }}
          >
            తెలుగు వాయిస్ ఎంట్రీ
          </span>
        </div>
        <button
          type="button"
          className="btn-icon"
          style={{ width: 30, height: 30 }}
          onClick={() => {
            speech.stop();
            onClose();
          }}
          title="Close studio"
        >
          <X size={14} />
        </button>
      </div>

      {/* Mode Tabs */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr 1fr',
          gap: 5,
          padding: '10px 14px 6px',
        }}
      >
        <button
          type="button"
          className={`btn-ghost ${tab === 'voice' ? 'active' : ''}`}
          style={{ fontSize: 12, padding: '7px 8px' }}
          onClick={() => setTab('voice')}
        >
          <Mic size={13} /> మాట్లాడు
        </button>
        <button
          type="button"
          className={`btn-ghost ${tab === 'form' ? 'active' : ''}`}
          style={{ fontSize: 12, padding: '7px 8px' }}
          onClick={() => {
            speech.stop();
            setTab('form');
          }}
        >
          <UserPlus size={13} /> టైప్
        </button>
        <button
          type="button"
          className={`btn-ghost ${tab === 'outline' ? 'active' : ''}`}
          style={{ fontSize: 12, padding: '7px 8px' }}
          onClick={() => {
            speech.stop();
            setTab('outline');
          }}
        >
          <FileText size={13} /> లిస్ట్
        </button>
      </div>

      {/* Body */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '10px 14px 18px' }}>
        {tab !== 'outline' && (
          <>
            <div style={{ marginBottom: 10 }}>
              <label className="field-label">వ్యక్తిని ఎంచుకోండి (Person)</label>
              <select
                className="field-select"
                value={parentId}
                onChange={(e) => setParentId(e.target.value)}
              >
                {sortedParents.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.id === state.rootId ? 'మూలం — ' : `${p.code}. `}
                    {p.name}
                    {p.spouse ? ` / ${p.spouse}` : ''}
                  </option>
                ))}
              </select>
            </div>

            {/* Child vs Spouse switcher */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: 6,
                marginBottom: 12,
              }}
            >
              <button
                type="button"
                className={`btn-ghost ${addMode === 'child' ? 'active' : ''}`}
                style={{ fontSize: 12, padding: '7px 8px' }}
                onClick={() => setAddMode('child')}
              >
                <Plus size={13} /> Child (సంతానం)
              </button>
              <button
                type="button"
                className={`btn-ghost ${addMode === 'spouse' ? 'active' : ''}`}
                style={{ fontSize: 12, padding: '7px 8px' }}
                onClick={() => setAddMode('spouse')}
              >
                <Heart size={13} /> Spouse (జంట)
              </button>
            </div>
          </>
        )}

        {tab === 'voice' && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
            {/* Fixed Telugu indicator (no English options) */}
            <div
              style={{
                padding: '4px 12px',
                borderRadius: 999,
                background: 'rgba(226, 184, 87, 0.14)',
                border: '1px solid rgba(226, 184, 87, 0.36)',
                fontSize: 11.5,
                color: 'var(--gold-bright)',
                fontWeight: 600,
              }}
            >
              తెలుగు మైక్ (te-IN)
            </div>

            {/* Big Glowing Mic Orb */}
            <div style={{ padding: '6px 0 4px', textAlign: 'center' }}>
              <button
                type="button"
                className={`mic-orb ${speech.isListening ? 'listening' : ''}`}
                style={{ width: 80, height: 80 }}
                onClick={speech.toggle}
                title={speech.isListening ? 'ఆపండి' : 'తెలుగులో పేరు చెప్పండి'}
              >
                {speech.isListening ? <MicOff size={30} /> : <Mic size={30} />}
              </button>
              <div
                style={{
                  marginTop: 11,
                  fontSize: 13,
                  fontWeight: 500,
                  color: speech.isListening ? '#ffad96' : 'var(--gold-bright)',
                }}
              >
                {speech.isListening
                  ? 'వింటోంది... తెలుగులో పేరు చెప్పండి'
                  : addMode === 'spouse'
                    ? `${
                        selectedParent?.id === state.rootId ? 'మూలం' : selectedParent?.code
                      } భార్య/భర్త పేరు చెప్పండి`
                    : `${
                        selectedParent?.id === state.rootId ? 'మూలం' : selectedParent?.code
                      } పిల్లల పేరు చెప్పండి`}
              </div>
              {speech.interimText && (
                <div
                  style={{
                    marginTop: 6,
                    padding: '6px 10px',
                    borderRadius: 8,
                    background: 'rgba(255, 255, 255, 0.05)',
                    color: 'var(--ink-primary)',
                    fontSize: 13.5,
                    maxWidth: '100%',
                  }}
                >
                  {speech.interimText}
                </div>
              )}
              {!speech.supported && (
                <div style={{ marginTop: 8, fontSize: 11.5, color: 'var(--danger)' }}>
                  మైక్ కోసం Chrome లేదా Edge బ్రౌజర్ వాడండి.
                </div>
              )}
              {speech.error && (
                <div style={{ marginTop: 8, fontSize: 11.5, color: 'var(--danger)' }}>
                  {speech.error}
                </div>
              )}
            </div>

            {/* Auto-add switch */}
            <label
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '8px 11px',
                borderRadius: 10,
                background: 'rgba(255,255,255,0.03)',
                border: '1px solid rgba(226,184,87,0.18)',
                fontSize: 12,
                color: 'var(--ink-secondary)',
                cursor: 'pointer',
              }}
            >
              <span>వెంటనే ట్రీలో కలపండి</span>
              <input
                type="checkbox"
                checked={handsFree}
                onChange={(e) => setHandsFree(e.target.checked)}
                style={{ accentColor: '#e2b857', width: 16, height: 16 }}
              />
            </label>

            {/* Draft confirmation when hands-free is off */}
            {!handsFree && lastDraft && (
              <form
                onSubmit={handleManualAdd}
                style={{
                  width: '100%',
                  padding: 10,
                  borderRadius: 10,
                  background: 'rgba(226,184,87,0.07)',
                  border: '1px solid rgba(226,184,87,0.32)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 7,
                }}
              >
                <input
                  className="field-input"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="పేరు"
                />
                {addMode === 'child' && (
                  <input
                    className="field-input"
                    value={formSpouse}
                    onChange={(e) => setFormSpouse(e.target.value)}
                    placeholder="భార్య / భర్త (ఐచ్ఛికం)"
                  />
                )}
                <button type="submit" className="btn-gold">
                  <Plus size={14} /> ట్రీలో కలపండి
                </button>
              </form>
            )}

            {/* Telugu-only Voice Examples */}
            <div
              style={{
                width: '100%',
                padding: '10px 12px',
                borderRadius: 10,
                background: 'rgba(255,255,255,0.025)',
                border: '1px solid rgba(226,184,87,0.14)',
                fontSize: 12,
                lineHeight: 1.65,
                color: 'var(--ink-muted)',
              }}
            >
              <div style={{ color: 'var(--gold-bright)', fontWeight: 600, marginBottom: 4 }}>
                ఇలా చెప్పవచ్చు:
              </div>
              <div>• &ldquo;మార్ని రవి&rdquo; (ఎంచుకున్న వ్యక్తికి జోడిస్తుంది)</div>
              <div>• &ldquo;1.1.3 మార్ని లక్ష్మి&rdquo;</div>
              <div>• &ldquo;1.2 భార్య సత్తెమ్మ&rdquo; / &ldquo;భర్త సత్యం&rdquo;</div>
              <div>• &ldquo;మార్ని రాజు భార్య లక్ష్మి&rdquo;</div>
              <div>• &ldquo;రద్దు&rdquo; (చివరిది తీసివేయడానికి)</div>
            </div>

            {/* Live Added Log */}
            {voiceLog.length > 0 && (
              <div style={{ width: '100%' }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: 6,
                  }}
                >
                  <span className="field-label" style={{ margin: 0 }}>
                    జోడించినవి ({voiceLog.length})
                  </span>
                  {canUndo && (
                    <button
                      type="button"
                      className="btn-ghost"
                      style={{ fontSize: 11.5, padding: '4px 8px' }}
                      onClick={onUndo}
                    >
                      <Undo2 size={11} /> రద్దు
                    </button>
                  )}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  {voiceLog.map((entry) => (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => entry.personId && onFocusPerson(entry.personId)}
                      style={{
                        textAlign: 'left',
                        padding: '7px 9px',
                        borderRadius: 8,
                        background: 'rgba(127, 212, 154, 0.08)',
                        border: '1px solid rgba(127, 212, 154, 0.25)',
                        color: 'var(--ink-primary)',
                        fontSize: 12.5,
                        cursor: 'pointer',
                      }}
                    >
                      <span style={{ color: 'var(--success)', marginRight: 5 }}>✓</span>
                      {entry.addedLabel}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'form' && (
          <form onSubmit={handleManualAdd} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div>
              <label className="field-label">
                {addMode === 'spouse' ? 'భార్య / భర్త పేరు' : 'పేరు'}
              </label>
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  className="field-input"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder={addMode === 'spouse' ? 'ఉదా: సత్తెమ్మ' : 'ఉదా: మార్ని రవి'}
                  required
                />
                <button
                  type="button"
                  className={`btn-icon ${speech.isListening && formMicTarget === 'name' ? 'active' : ''}`}
                  style={{ width: 42, height: 42, flexShrink: 0 }}
                  onClick={() => {
                    if (speech.isListening && formMicTarget === 'name') {
                      speech.stop();
                      setFormMicTarget(null);
                    } else {
                      setFormMicTarget('name');
                      speech.start();
                    }
                  }}
                  title="తెలుగులో చెప్పండి"
                >
                  {speech.isListening && formMicTarget === 'name' ? (
                    <MicOff size={16} color="#ff8f70" />
                  ) : (
                    <Mic size={16} />
                  )}
                </button>
              </div>
            </div>

            {addMode === 'child' && (
              <>
                <div>
                  <label className="field-label">భార్య / భర్త (ఐచ్ఛికం)</label>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input
                      className="field-input"
                      value={formSpouse}
                      onChange={(e) => setFormSpouse(e.target.value)}
                      placeholder="ఉదా: లక్ష్మి"
                    />
                    <button
                      type="button"
                      className={`btn-icon ${speech.isListening && formMicTarget === 'spouse' ? 'active' : ''}`}
                      style={{ width: 42, height: 42, flexShrink: 0 }}
                      onClick={() => {
                        if (speech.isListening && formMicTarget === 'spouse') {
                          speech.stop();
                          setFormMicTarget(null);
                        } else {
                          setFormMicTarget('spouse');
                          speech.start();
                        }
                      }}
                      title="తెలుగులో చెప్పండి"
                    >
                      {speech.isListening && formMicTarget === 'spouse' ? (
                        <MicOff size={16} color="#ff8f70" />
                      ) : (
                        <Mic size={16} />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="field-label">గమనికలు (ఐచ్ఛికం)</label>
                  <input
                    className="field-input"
                    value={formNotes}
                    onChange={(e) => setFormNotes(e.target.value)}
                    placeholder="ఊరు, సంవత్సరం..."
                  />
                </div>
              </>
            )}

            {speech.isListening && (
              <div style={{ fontSize: 12, color: '#ffad96' }}>
                వింటోంది (తెలుగు)... {speech.interimText}
              </div>
            )}

            <button type="submit" className="btn-gold" style={{ marginTop: 2 }}>
              {addMode === 'spouse' ? (
                <>
                  <Heart size={14} /> జంట పేరు సేవ్ చేయండి
                </>
              ) : (
                <>
                  <Plus size={15} />{' '}
                  {selectedParent?.id === state.rootId ? 'మూలం' : selectedParent?.code} కి జోడించండి
                </>
              )}
            </button>
          </form>
        )}

        {tab === 'outline' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            <div style={{ fontSize: 12, color: 'var(--ink-muted)', lineHeight: 1.5 }}>
              మీ కాగితంలో ఉన్నట్టే నంబర్లతో పేర్లు పేస్ట్ చేయండి (`1.1.3 మార్ని రవి / లక్ష్మి`).
            </div>
            <textarea
              className="field-textarea"
              rows={13}
              value={outlineText}
              onChange={(e) => setOutlineText(e.target.value)}
              style={{ fontSize: 12.5, lineHeight: 1.55 }}
              placeholder={'1.1.3 మార్ని రవి / లక్ష్మి\n1.2.1 మార్ని సురేష్'}
            />
            <button type="button" className="btn-gold" onClick={handleApplyOutline}>
              <Sparkles size={14} /> లిస్ట్ ట్రీలో సింక్ చేయండి
            </button>
          </div>
        )}
      </div>
    </aside>
  );
};
