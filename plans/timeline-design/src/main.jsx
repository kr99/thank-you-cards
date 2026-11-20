import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { Timeline } from './Timeline.jsx';
import * as P from '../player.js';
import * as T from '../timeline.js';

const SAMPLE = [
  { id: 'a', kind: 'fade', lane: 'm', start: 0, duration: 2 },
  { id: 'b', kind: 'crawl', lane: 'm', start: 3, duration: 2 },
  { id: 'c', kind: 'blurBg', lane: 's', start: 1, duration: 2 },
];
const LANES = ['m', 's'];

function App() {
  const [timeline, setTimeline] = useState(SAMPLE);
  const [loop, setLoop] = useState(false);
  const [, force] = useState(0);
  const pl = useRef(P.createChipPlayer({ timeline: SAMPLE }));
  useEffect(() => { pl.current.replaceTimeline(timeline); }, [timeline]);
  useEffect(() => {
    let last = performance.now(), raf;
    const loopFn = now => { pl.current.tick(now - last); last = now; force(n => n + 1); raf = requestAnimationFrame(loopFn); };
    raf = requestAnimationFrame(loopFn);
    return () => cancelAnimationFrame(raf);
  }, []);
  // Each Lane edits only its own chips; the playback clock spans both.
  const onLaneChange = lane => next => setTimeline(all => T.sortByStart([...all.filter(x => x.lane !== lane), ...next]));
  const p = pl.current;
  return (
    <main data-testid="card-layout" className="mx-auto flex max-w-5xl flex-col gap-4 bg-slate-50 p-6">
      {LANES.map((lane, i) => (
        <Timeline key={lane} lane={lane} showTransport={i === 0}
          timeline={timeline.filter(x => x.lane === lane)} allChips={timeline}
          onChange={onLaneChange(lane)} playhead={p.t} playState={p.state} loop={loop}
          onPlay={() => p.play()} onPause={() => p.pause()} onSeek={s => p.seek(s)} onLoopChange={setLoop} />
      ))}
    </main>
  );
}

createRoot(document.getElementById('timeline-root')).render(<App />);
