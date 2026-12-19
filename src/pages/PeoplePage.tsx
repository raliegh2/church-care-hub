import { Fragment, useCallback, useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  CircleDashed,
  Edit3,
  MapPin,
  Plus,
  Search,
  StickyNote,
  UserRoundCheck,
} from 'lucide-react';
import { organizationId, backend } from '../lib/backend';
import type { AppRole, CareNote, Member, VisitRecord, Visitor } from '../types';

type Person = Visitor | Member;
type PersonType = 'visitor' | 'member';

function localDateTimeValue(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function lastSabbathStart(now = new Date()): Date {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  start.setDate(start.getDate() - (((start.getDay() + 1) % 7) || 7));
  return start;
}

function orderGroup(value: string): string {
  const time = new Date(value).getTime();
  if (time >= lastSabbathStart().getTime()) return 'Since last Sabbath';
  if (Date.now() - time <= 31 * 86_400_000) return 'Past month';
  return 'Earlier';
}

function orderGroupStarts(values: string[], index: number): boolean {
  return index === 0 || orderGroup(values[index]) !== orderGroup(values[index - 1]);
}

function orderDate(value: string): string {
  const date = new Date(value);
  return `${date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: date.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' })} · ${date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`;
}

function personName(type: PersonType, person: Person): string {
  return type === 'visitor'
    ? (person as Visitor).full_name
    : `${(person as Member).first_name} ${(person as Member).last_name}`;
}

function personContact(type: PersonType, person: Person): string {
  if (type === 'visitor') return (person as Visitor).optional_contact || 'No contact recorded';
  const member = person as Member;
  return member.phone || member.email || 'No contact recorded';
}

function personContext(type: PersonType, person: Person): string {
  if (type === 'visitor') {
    const visitor = person as Visitor;
    return `First visit ${new Date(`${visitor.first_visit_date}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
  }
  const member = person as Member;
  return member.ministry || member.address || 'Member record';
}

export function PeoplePage({ type, userId, role, initialPersonId = null }: { type: PersonType; userId: string; role: AppRole; initialPersonId?: string | null }) {
  const [people, setPeople] = useState<Person[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [hasNext, setHasNext] = useState(false);
  const [loadingPeople, setLoadingPeople] = useState(false);
  const peopleRequest = useRef(0);
  const careRequest = useRef(0);
  const [historyPage, setHistoryPage] = useState(0);
  const [hasMoreHistory, setHasMoreHistory] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [notes, setNotes] = useState<CareNote[]>([]);
  const [visits, setVisits] = useState<VisitRecord[]>([]);
  const [editing, setEditing] = useState<Person | null | undefined>(undefined);
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);
  const pendingWrites = useRef(new Map<string, { signature: string; id: string }>());
  function writeId(kind: string, payload: unknown) {
    const signature = JSON.stringify(payload);
    const previous = pendingWrites.current.get(kind);
    if (previous?.signature === signature) return previous.id;
    const id = crypto.randomUUID();
    pendingWrites.current.set(kind, { signature, id });
    return id;
  }

  const selected = people.find(person => person.id === selectedId) || null;

  useEffect(() => {
    const timer = window.setTimeout(() => { setSearch(query); setPage(0); }, 300);
    return () => window.clearTimeout(timer);
  }, [query]);
  useEffect(() => { setPage(0); setQuery(''); setSearch(''); }, [type]);

  const loadPeople = useCallback(async () => {
    const table = type === 'visitor' ? 'visitors' : 'members';
    const request = ++peopleRequest.current;
    setLoadingPeople(true);
    let builder = backend.from(table).select('*').eq('organization_id', organizationId).eq('active', true);
    if (initialPersonId) builder = backend.from(table).select('*').eq('organization_id', organizationId).eq('id', initialPersonId);
    const fields = type === 'visitor' ? ['full_name', 'optional_contact', 'address'] : ['first_name', 'last_name', 'email', 'phone', 'address', 'ministry'];
    const terms = search.replace(/[^\p{L}\p{N}\s@.+_-]/gu, '').trim().slice(0, 120).split(/\s+/).filter(Boolean).slice(0, 6);
    for (const term of terms) builder = builder.or(fields.map(field => `${field}.ilike.%${term}%`).join(','));
    const { data, error } = await builder.order('created_at', { ascending: false }).order('id', { ascending: false }).range(page * 50, page * 50 + 50);
    if (request !== peopleRequest.current) return;
    setLoadingPeople(false);
    if (error) {
      setIsError(true);
      setMessage(error.message);
      return;
    }
    setHasNext((data || []).length > 50);
    const next = (data || []).slice(0, 50) as Person[];
    setPeople(next);
    setSelectedId(current => current && next.some(person => person.id === current) ? current : next[0]?.id || null);
  }, [type, search, page, initialPersonId]);

  const loadCareRecord = useCallback(async (personId: string | null, historyOffset = 0) => {
    const request = ++careRequest.current;
    setLoadingHistory(true);
    if (!historyOffset) { setNotes([]); setVisits([]); setHasMoreHistory(false); setHistoryPage(0); }
    if (!personId) {
      setNotes([]);
      setVisits([]);
      setLoadingHistory(false);
      return;
    }
    const key = type === 'visitor' ? 'visitor_id' : 'member_id';
    const [notesResult, visitsResult] = await Promise.all([
      backend.from('care_notes').select('*').eq('organization_id', organizationId).eq(key, personId).order('created_at', { ascending: false }).order('id', { ascending: false }).range(historyOffset * 100, historyOffset * 100 + 100),
      backend.from('visit_records').select('*').eq('organization_id', organizationId).eq(key, personId).order('visited_at', { ascending: false }).order('id', { ascending: false }).range(historyOffset * 100, historyOffset * 100 + 100),
    ]);
    if (request !== careRequest.current) return;
    setLoadingHistory(false);
    if (notesResult.error || visitsResult.error) {
      setIsError(true);
      setMessage(notesResult.error?.message || visitsResult.error?.message || 'Unable to load the care record.');
      return;
    }
    setHasMoreHistory((notesResult.data || []).length > 100 || (visitsResult.data || []).length > 100);
    setHistoryPage(historyOffset);
    setNotes(current => historyOffset ? [...current, ...(notesResult.data || []).slice(0, 100) as CareNote[]] : (notesResult.data || []).slice(0, 100) as CareNote[]);
    setVisits(current => historyOffset ? [...current, ...(visitsResult.data || []).slice(0, 100) as VisitRecord[]] : (visitsResult.data || []).slice(0, 100) as VisitRecord[]);
  }, [type]);

  useEffect(() => { void loadPeople(); return () => { peopleRequest.current++; }; }, [loadPeople]);
  useEffect(() => { void loadCareRecord(selectedId); return () => { careRequest.current++; }; }, [loadCareRecord, selectedId]);
  const filtered = people;

  const selectedIndex = filtered.findIndex(person => person.id === selectedId);

  async function addNote(text: string, noteType: string) {
    if (!selected || !text.trim()) return false;
    const key = type === 'visitor' ? 'visitor_id' : 'member_id';
    const payload = {
      organization_id: organizationId,
      [key]: selected.id,
      note_text: text.trim(),
      note_type: noteType,
      status: 'open',
      visibility: type === 'visitor' ? 'assigned_team' : 'pastoral_team',
      created_by: userId,
    };
    const { error } = await backend.from('care_notes').upsert({ ...payload, id: writeId('note', payload) }, { onConflict: 'id', ignoreDuplicates: true });
    setIsError(Boolean(error));
    setMessage(error ? error.message : 'Support note saved.');
    if (!error) { pendingWrites.current.delete('note'); await loadCareRecord(selected.id); }
    return !error;
  }

  async function resolveNote(note: CareNote) {
    const nextStatus = note.status === 'resolved' ? 'open' : 'resolved';
    const { error } = await backend.from('care_notes').update({
      status: nextStatus,
      resolved_at: nextStatus === 'resolved' ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    }).eq('id', note.id);
    setIsError(Boolean(error));
    setMessage(error ? error.message : `Note marked ${nextStatus}.`);
    if (!error && selected) await loadCareRecord(selected.id);
  }

  async function recordVisit(visitedAt: string, outcome: string, summary: string) {
    if (!selected) return false;
    const key = type === 'visitor' ? 'visitor_id' : 'member_id';
    const visitTimestamp = new Date(visitedAt);
    if (Number.isNaN(visitTimestamp.getTime())) {
      setIsError(true);
      setMessage('Choose a valid visit date and time.');
      return false;
    }
    const payload = {
      organization_id: organizationId,
      [key]: selected.id,
      visited_at: visitTimestamp.toISOString(),
      visited_by: userId,
      outcome,
      summary: summary.trim() || null,
    };
    const { error } = await backend.from('visit_records').upsert({ ...payload, id: writeId('visit', payload) }, { onConflict: 'id', ignoreDuplicates: true });
    if (!error && type === 'member') {
      await backend.from('members').update({ last_contact_at: visitTimestamp.toISOString() }).eq('id', selected.id);
    }
    setIsError(Boolean(error));
    setMessage(error ? error.message : 'Visit recorded in the shared care history.');
    if (!error) { pendingWrites.current.delete('visit'); await loadCareRecord(selected.id); }
    return !error;
  }

  return (
    <>
      {message && <div className={`notice${isError ? ' error' : ''}`} role={isError ? 'alert' : 'status'}>{message}</div>}
      <section className="people-layout care-people-layout" aria-label={`${type === 'visitor' ? 'Visitor' : 'Member'} care workspace`}>
        <article className="panel people-list care-directory">
          <div className="section-heading directory-heading">
            <div>
              <h2>{type === 'visitor' ? 'Visitors' : 'Members'}</h2>
              <p>{filtered.length} {filtered.length === 1 ? 'record' : 'records'} in view</p>
            </div>
            <button className="primary" onClick={() => setEditing(null)}><Plus size={18} /> Add {type}</button>
          </div>
          <label className="search directory-search"><Search size={18} /><input value={query} maxLength={120} onChange={event => setQuery(event.target.value)} placeholder={`Search ${type === 'visitor' ? 'visitors' : 'members'}`} /></label>
          {initialPersonId && <a className="secondary" href={`#${type === 'visitor' ? 'visitors' : 'members'}`}>Show full directory</a>}
          <div className="action-row" aria-label="Directory pages">
            <button className="secondary" disabled={page === 0 || loadingPeople} onClick={() => setPage(value => value - 1)}>Previous</button>
            <span role="status">{loadingPeople ? 'Loading…' : `Page ${page + 1}`}</span>
            <button className="secondary" disabled={!hasNext || loadingPeople} onClick={() => setPage(value => value + 1)}>Next</button>
          </div>
          <div
            className={`rows person-rows${selectedIndex >= 0 ? ' has-selection' : ''}`}
            style={{ '--selection-offset': `${Math.max(selectedIndex, 0) * 76 + 38}px` } as CSSProperties}
          >
            <span className="selection-marker" aria-hidden="true" />
            {filtered.map(person => {
              const isSelected = selectedId === person.id;
              return (
                <button
                  key={person.id}
                  className={isSelected ? 'selected' : ''}
                  aria-pressed={isSelected}
                  onClick={() => setSelectedId(person.id)}
                >
                  <span className="person-row-copy"><strong>{personName(type, person)}</strong><small>{personContact(type, person)}</small></span>
                  <span className="person-row-context"><small>{personContext(type, person)}</small><ChevronRight className="row-chevron" size={17} /></span>
                </button>
              );
            })}
            {filtered.length === 0 && <div className="empty compact-empty">No matching records.</div>}
          </div>
        </article>

        <article className="panel person-detail">
          {selected ? (
            <PersonDetail
              key={selected.id}
              type={type}
              role={role}
              person={selected}
              notes={notes}
              visits={visits}
              onEdit={() => setEditing(selected)}
              onNote={addNote}
              onResolveNote={resolveNote}
              onVisit={recordVisit}
            />
          ) : <div className="empty">Add or select a {type} to review visits and support needs.</div>}
          {hasMoreHistory && <button className="secondary" disabled={loadingHistory} onClick={() => void loadCareRecord(selectedId, historyPage + 1)}>{loadingHistory ? 'Loading…' : 'Load older care history'}</button>}
        </article>
      </section>

      {editing !== undefined && (
        <PersonForm
          type={type}
          person={editing}
          userId={userId}
          close={() => setEditing(undefined)}
          done={async personId => {
            setEditing(undefined);
            await loadPeople();
            if (personId) setSelectedId(personId);
          }}
        />
      )}
    </>
  );
}

function PersonDetail({
  type,
  role,
  person,
  notes,
  visits,
  onEdit,
  onNote,
  onResolveNote,
  onVisit,
}: {
  type: PersonType;
  role: AppRole;
  person: Person;
  notes: CareNote[];
  visits: VisitRecord[];
  onEdit: () => void;
  onNote: (text: string, noteType: string) => Promise<boolean>;
  onResolveNote: (note: CareNote) => Promise<void>;
  onVisit: (visitedAt: string, outcome: string, summary: string) => Promise<boolean>;
}) {
  const [noteText, setNoteText] = useState('');
  const [noteType, setNoteType] = useState('support');
  const [visitedAt, setVisitedAt] = useState(localDateTimeValue());
  const [outcome, setOutcome] = useState('completed');
  const [visitSummary, setVisitSummary] = useState('');
  const [busy, setBusy] = useState(false);
  const member = type === 'member' ? person as Member : null;
  const visitor = type === 'visitor' ? person as Visitor : null;
  const lastVisit = visits[0];
  const openNotes = notes.filter(note => note.status !== 'resolved').length;

  useEffect(() => {
    setNoteText('');
    setVisitSummary('');
    setVisitedAt(localDateTimeValue());
  }, [person.id]);

  return (
    <div className="care-record" data-person-type={type}>
      <div className="section-heading person-heading">
        <div>
          <h2>{personName(type, person)}</h2>
          <p>{personContact(type, person)}</p>
        </div>
        <button className="secondary" onClick={onEdit}><Edit3 size={17} /> Edit</button>
      </div>

      <div className="care-status-grid" aria-label="Care summary">
        <article className={visits.length ? 'status-card visited' : 'status-card'}>
          {visits.length ? <CheckCircle2 /> : <CircleDashed />}
          <span>{visits.length ? 'Visited' : 'Not visited yet'}</span>
          <strong>{visits.length}</strong>
          <small>{lastVisit ? `Last: ${new Date(lastVisit.visited_at).toLocaleDateString()}` : 'No visit recorded'}</small>
        </article>
        <article className="status-card">
          <StickyNote />
          <span>Open support needs</span>
          <strong>{openNotes}</strong>
          <small>{notes.length} care notes loaded</small>
        </article>
      </div>

      <div className="person-facts" aria-label="Profile details">
        {(visitor?.address || member?.address) && <div className="person-fact address-fact"><MapPin size={17} /><span><small>Address</small><strong>{visitor?.address || member?.address}</strong></span></div>}
        {member?.ministry && <div className="person-fact"><span><small>Ministry</small><strong>{member.ministry}</strong></span></div>}
        {member?.birth_date && <div className="person-fact"><span><small>Birthday</small><strong>{new Date(`${member.birth_date}T00:00:00`).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}</strong></span></div>}
        {member?.joined_date && <div className="person-fact"><span><small>Joined</small><strong>{new Date(`${member.joined_date}T00:00:00`).toLocaleDateString()}</strong></span></div>}
        {visitor && <div className="person-fact"><span><small>First visit</small><strong>{new Date(`${visitor.first_visit_date}T00:00:00`).toLocaleDateString()}</strong></span></div>}
        {visitor && <div className="person-fact"><span><small>Contact consent</small><strong>{visitor.contact_consent ? 'Yes' : 'No'}</strong></span></div>}
        <div className="person-fact"><span><small>Workspace</small><strong>{role}</strong></span></div>
      </div>

      <section className="care-entry-grid">
        <form className="care-entry" onSubmit={async event => {
          event.preventDefault();
          if (busy) return;
          setBusy(true);
          try {
            if (await onVisit(visitedAt, outcome, visitSummary)) {
              setVisitSummary('');
              setVisitedAt(localDateTimeValue());
            }
          } finally { setBusy(false); }
        }}>
          <div className="subheading"><UserRoundCheck size={19} /><div><h3>Record a visit</h3><p>Identify when the person was visited and what happened.</p></div></div>
          <label>Date and time<input type="datetime-local" value={visitedAt} onChange={event => setVisitedAt(event.target.value)} required /></label>
          <label>Outcome<select value={outcome} onChange={event => setOutcome(event.target.value)}><option value="completed">Visit completed</option><option value="follow_up_required">Follow-up required</option><option value="no_answer">No answer / unable to meet</option></select></label>
          <label>Visit summary<textarea value={visitSummary} onChange={event => setVisitSummary(event.target.value)} placeholder="What was discussed, observed or agreed?" maxLength={2_000} /></label>
          <button className="primary" disabled={busy}>{busy ? 'Saving…' : 'Record visit'}</button>
        </form>

        <form className="care-entry" onSubmit={async event => {
          event.preventDefault();
          if (busy || !noteText.trim()) return;
          setBusy(true);
          try { if (await onNote(noteText, noteType)) setNoteText(''); }
          finally { setBusy(false); }
        }}>
          <div className="subheading"><StickyNote size={19} /><div><h3>Support needed</h3><p>Save a prayer request, practical need or next action.</p></div></div>
          <label>Note category<select value={noteType} onChange={event => setNoteType(event.target.value)}><option value="support">Support need</option><option value="prayer">Prayer request</option><option value="follow_up">Follow-up action</option><option value="practical_need">Practical assistance</option></select></label>
          <label>Care note<textarea value={noteText} onChange={event => setNoteText(event.target.value)} placeholder="Describe the support requested and the next responsible action." maxLength={4_000} required /></label>
          <button className="primary" disabled={busy || !noteText.trim()}>{busy ? 'Saving…' : 'Save support note'}</button>
        </form>
      </section>

      <section className="history-grid">
        <div>
          <div className="history-heading"><h3>Visit history</h3><span aria-label={`${visits.length} visits loaded`}>{visits.length}</span></div>
          <div className="timeline-list">
            {visits.map((visit, index) => (
              <Fragment key={visit.id}>
                {orderGroupStarts(visits.map(item => item.visited_at), index) && <h4 className="order-group">{orderGroup(visit.visited_at)}</h4>}
                <article>
                  <div className="order-line"><strong>{outcomeLabel(visit.outcome)}</strong><span className="order-leader" aria-hidden="true" /><time dateTime={visit.visited_at} title={new Date(visit.visited_at).toLocaleString()}>{orderDate(visit.visited_at)}</time></div>
                  {visit.summary && <p>{visit.summary}</p>}
                </article>
              </Fragment>
            ))}
            {visits.length === 0 && <p className="muted-copy">No visits have been recorded.</p>}
          </div>
        </div>
        <div>
          <div className="history-heading"><h3>Care notes</h3><span aria-label={`${notes.length} care notes loaded`}>{notes.length}</span></div>
          <div className="timeline-list">
            {notes.map((note, index) => (
              <Fragment key={note.id}>
                {orderGroupStarts(notes.map(item => item.created_at), index) && <h4 className="order-group">{orderGroup(note.created_at)}</h4>}
                <article className={note.status === 'resolved' ? 'resolved-note' : 'open-note'}>
                  <div className="order-line"><strong>{noteTypeLabel(note.note_type)}</strong><span className="order-leader" aria-hidden="true" /><time dateTime={note.created_at} title={new Date(note.created_at).toLocaleString()}>{orderDate(note.created_at)}</time></div>
                  <small className="order-status">{note.status === 'resolved' ? 'Resolved' : 'Open'}</small>
                  <p>{note.note_text}</p>
                  <button className="text-btn compact-action" onClick={() => void onResolveNote(note)}>{note.status === 'resolved' ? 'Reopen note' : 'Mark resolved'}</button>
                </article>
              </Fragment>
            ))}
            {notes.length === 0 && <p className="muted-copy">No support needs have been recorded.</p>}
          </div>
        </div>
      </section>
    </div>
  );
}

function PersonForm({
  type,
  person,
  userId,
  close,
  done,
}: {
  type: PersonType;
  person: Person | null;
  userId: string;
  close: () => void;
  done: (personId?: string) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const formRef = useRef<HTMLFormElement>(null);
  const closeRef = useRef(close);
  closeRef.current = close;
  const visitor = type === 'visitor' ? person as Visitor | null : null;
  const member = type === 'member' ? person as Member | null : null;

  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const form = formRef.current;
    const focusableSelector = 'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    form?.querySelector<HTMLElement>(focusableSelector)?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeRef.current();
        return;
      }
      if (event.key !== 'Tab' || !form) return;
      const focusable = Array.from(form.querySelectorAll<HTMLElement>(focusableSelector));
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      previousFocus?.focus();
    };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) || '').trim() || null;
    const payload = type === 'visitor' ? {
      full_name: text('full_name'),
      optional_contact: text('optional_contact'),
      address: text('address'),
      first_visit_date: text('first_visit_date'),
      contact_consent: form.get('contact_consent') === 'on',
      active: true,
    } : {
      first_name: text('first_name'),
      last_name: text('last_name'),
      email: text('email')?.toLowerCase() || null,
      phone: text('phone'),
      address: text('address'),
      ministry: text('ministry'),
      joined_date: text('joined_date'),
      birth_date: text('birth_date'),
      active: true,
    };

    const table = type === 'visitor' ? 'visitors' : 'members';
    const result = person
      ? await backend.from(table).update(payload).eq('id', person.id).select('id').single()
      : await backend.from(table).insert({ ...payload, organization_id: organizationId, created_by: userId }).select('id').single();
    setBusy(false);
    if (result.error) {
      setError(result.error.message);
      return;
    }
    await done(result.data?.id);
  }

  return (
    <div className="modal-backdrop" onMouseDown={event => {
      if (event.target === event.currentTarget) close();
    }}>
      <form ref={formRef} className="modal person-form-modal" role="dialog" aria-modal="true" aria-labelledby="person-form-title" onSubmit={submit}>
        <div><h2 id="person-form-title">{person ? 'Edit' : 'Add'} {type}</h2></div>
        {error && <div className="notice error" role="alert">{error}</div>}
        {type === 'visitor' ? (
          <>
            <label>Full name<input name="full_name" defaultValue={visitor?.full_name || ''} maxLength={200} required /></label>
            <label>Phone or email<input name="optional_contact" defaultValue={visitor?.optional_contact || ''} maxLength={254} /></label>
            <label>Address<input name="address" autoComplete="street-address" defaultValue={visitor?.address || ''} maxLength={500} /></label>
            <label>First visit date<input name="first_visit_date" type="date" defaultValue={visitor?.first_visit_date || new Date().toISOString().slice(0, 10)} required /></label>
            <label className="checkbox-label"><input name="contact_consent" type="checkbox" defaultChecked={visitor?.contact_consent || false} /> Person consented to follow-up contact</label>
          </>
        ) : (
          <>
            <div className="form-grid"><label>First name<input name="first_name" defaultValue={member?.first_name || ''} maxLength={100} required /></label><label>Last name<input name="last_name" defaultValue={member?.last_name || ''} maxLength={100} required /></label></div>
            <div className="form-grid"><label>Email<input name="email" type="email" defaultValue={member?.email || ''} maxLength={254} /></label><label>Phone<input name="phone" defaultValue={member?.phone || ''} maxLength={50} /></label></div>
            <label>Address<input name="address" defaultValue={member?.address || ''} maxLength={500} /></label>
            <div className="form-grid"><label>Date of birth<input name="birth_date" type="date" defaultValue={member?.birth_date || ''} /></label><label>Date joined<input name="joined_date" type="date" defaultValue={member?.joined_date || ''} /></label></div>
            <label>Ministry<input name="ministry" defaultValue={member?.ministry || ''} maxLength={100} /></label>
          </>
        )}
        <div className="action-row"><button type="button" className="secondary" onClick={close}>Cancel</button><button className="primary" disabled={busy}>{busy ? 'Saving…' : 'Save record'}</button></div>
      </form>
    </div>
  );
}

const OUTCOME_LABELS: Record<string, string> = {
  completed: 'Visit completed',
  follow_up_required: 'Follow-up required',
  no_answer: 'No answer / unable to meet',
};

const NOTE_TYPE_LABELS: Record<string, string> = {
  support: 'Support need',
  prayer: 'Prayer request',
  follow_up: 'Follow-up action',
  practical_need: 'Practical assistance',
};

function readableLabel(value: string): string {
  const words = value.replaceAll('_', ' ').trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : value;
}

function outcomeLabel(value: string): string {
  return OUTCOME_LABELS[value] ?? readableLabel(value);
}

function noteTypeLabel(value: string): string {
  return NOTE_TYPE_LABELS[value] ?? readableLabel(value);
}
