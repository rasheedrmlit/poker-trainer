import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Icon from '../components/Icon';
import { CHAPTERS, LESSONS } from '../guide/lessons';

const STORAGE_KEY = 'poker_guide';

function loadProgress() {
  try {
    const { read = [], last = null } = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
    return { read, last };
  } catch {
    return { read: [], last: null };
  }
}

const pathTo = id => `/guide/${id}`;

/** Every lesson by chapter. `onPick` lets the phone version close itself. */
function ContentsList({ current, read, onPick }) {
  return (
    <nav aria-label="Lessons" className="space-y-5">
      {CHAPTERS.map(chapter => (
        <div key={chapter.title}>
          <div className="px-3 font-display text-base font-semibold g-strong">{chapter.title}</div>
          <ul className="mt-1">
            {chapter.lessons.map(lesson => {
              const here = lesson.id === current;
              return (
                <li key={lesson.id}>
                  <Link to={pathTo(lesson.id)} onClick={onPick} aria-current={here ? 'page' : undefined}
                    className="flex items-center gap-2 rounded px-3 py-1.5 text-sm hover:bg-[color:var(--g-fold)]"
                    style={here ? { background: 'var(--g-fold)', color: 'var(--g-strong)', fontWeight: 600 } : undefined}>
                    <span className="flex-1">{lesson.title}</span>
                    {read.includes(lesson.id) && <span className="g-muted" title="Read"><Icon name="check" size={14} /><span className="sr-only">Read</span></span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/** The contents page. */
function Overview({ progress }) {
  const next = LESSONS.find(l => l.id === progress.last) || LESSONS[0];
  const started = Boolean(progress.last);
  return (
    <div className="mx-auto max-w-5xl px-5 py-7 sm:px-8 lg:py-12">
      <header className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
        <div className="max-w-xl">
          <h1 className="font-display text-4xl font-semibold leading-none g-strong lg:text-5xl">Strategy guide</h1>
          <p className="mt-3 text-lg leading-relaxed">
            No-Limit Hold’em from the first deal to deep-stacked play. The charts are the coach’s own, and most lessons end with a hand for you to play.
          </p>
        </div>
        <Link to={pathTo(next.id)} className="btn btn-gold px-6 py-3">{started ? `Continue: ${next.title}` : 'Start at the beginning'}</Link>
      </header>
      <div className="mt-9 grid gap-x-12 gap-y-9 md:grid-cols-2 lg:mt-12">
        {CHAPTERS.map(chapter => (
          <section key={chapter.title}>
            <h2 className="font-display text-2xl font-semibold g-strong">{chapter.title}</h2>
            <p className="mt-1 text-[15px] g-muted">{chapter.blurb}</p>
            <ul className="mt-3">
              {chapter.lessons.map(lesson => (
                <li key={lesson.id} className="g-rule">
                  <Link to={pathTo(lesson.id)} className="group flex items-center gap-3 py-2.5 font-medium g-strong">
                    <span className="flex-1 underline-offset-4 group-hover:underline">{lesson.title}</span>
                    {progress.read.includes(lesson.id)
                      ? <span className="text-sm font-normal g-muted">Read</span>
                      : <span className="g-muted"><Icon name="chevron" size={15} /></span>}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

export default function Guide() {
  const navigate = useNavigate();
  const { lessonId } = useParams();
  const [progress, setProgress] = useState(loadProgress);
  const [showContents, setShowContents] = useState(false);
  const scroller = useRef(null);
  const end = useRef(null);

  const index = LESSONS.findIndex(l => l.id === lessonId);
  const lesson = LESSONS[index];
  const update = change => setProgress(before => {
    const after = { ...before, ...change(before) };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(after));
    return after;
  });

  const markRead = id => update(p => ({ read: p.read.includes(id) ? p.read : [...p.read, id] }));

  useEffect(() => {
    scroller.current?.scrollTo(0, 0);
    setShowContents(false);
    if (!lesson) return;
    update(() => ({ last: lesson.id }));
    // Reaching the foot of a lesson counts as having read it.
    const watcher = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) markRead(lesson.id);
    });
    if (end.current) watcher.observe(end.current);
    return () => watcher.disconnect();
  }, [lesson]);

  useEffect(() => {
    if (!showContents) return;
    const close = e => e.key === 'Escape' && setShowContents(false);
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [showContents]);

  const before = LESSONS[index - 1];
  const after = LESSONS[index + 1];
  const Body = lesson?.body;

  return (
    <div className="guide flex h-full w-full flex-col overflow-hidden">
      <div className="flex h-11 shrink-0 items-center gap-1 border-b px-2 lg:h-14 lg:px-4" style={{ borderColor: 'var(--g-line)' }}>
        <button onClick={() => navigate(lesson ? '/guide' : '/')} aria-label={lesson ? 'All lessons' : 'Back to home'}
          className="flex h-9 w-9 items-center justify-center rounded hover:bg-[color:var(--g-fold)]"><Icon name="back" /></button>
        <span className="min-w-0 flex-1 truncate font-display text-lg font-semibold g-strong">{lesson ? 'Strategy guide' : ''}</span>
        {lesson && (
          <button onClick={() => setShowContents(!showContents)} aria-expanded={showContents} className="flex items-center gap-2 rounded px-3 py-1.5 text-sm font-semibold lg:hidden">
            <Icon name={showContents ? 'close' : 'menu'} size={17} />Contents
          </button>
        )}
        <Link to="/hand-chart" className="flex items-center gap-2 rounded px-3 py-1.5 text-sm font-semibold hover:bg-[color:var(--g-fold)]"><Icon name="chart" size={17} />Hand chart</Link>
      </div>

      <div className="relative flex min-h-0 flex-1">
        {lesson && (
          <aside className="hidden w-72 shrink-0 overflow-y-auto border-r px-3 py-6 lg:block" style={{ borderColor: 'var(--g-line)' }}>
            <ContentsList current={lesson.id} read={progress.read} />
          </aside>
        )}
        {showContents && (
          <div className="absolute inset-0 z-20 overflow-y-auto px-4 py-4 lg:hidden" style={{ background: 'var(--g-page)' }}>
            <ContentsList current={lesson?.id} read={progress.read} onPick={() => setShowContents(false)} />
          </div>
        )}
        <main ref={scroller} className="min-w-0 flex-1 overflow-y-auto">
          {lesson ? (
            <article className="mx-auto max-w-3xl px-5 py-6 sm:px-8 lg:py-10">
              <p className="text-sm g-muted">{lesson.chapter}</p>
              <h1 className="mt-1 font-display text-3xl font-semibold leading-tight g-strong lg:text-[2.75rem]">{lesson.title}</h1>
              <div key={lesson.id} className="lesson mt-5"><Body /></div>
              <nav ref={end} aria-label="Previous and next lesson" className="mt-12 flex items-center justify-between gap-4 border-t pt-6" style={{ borderColor: 'var(--g-line)' }}>
                {before ? <Link to={pathTo(before.id)} className="g-link text-[15px]">{before.title}</Link> : <span />}
                {after
                  ? <Link to={pathTo(after.id)} onClick={() => markRead(lesson.id)} className="btn btn-gold px-5 py-2.5 text-right">Next: {after.title}</Link>
                  : <Link to="/" className="btn btn-gold px-5 py-2.5">Play some hands</Link>}
              </nav>
            </article>
          ) : <Overview progress={progress} />}
        </main>
      </div>
    </div>
  );
}
