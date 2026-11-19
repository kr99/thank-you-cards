import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { Timeline } from './Timeline.jsx';
import * as P from '../player.js';

const SAMPLE = [
  { id: 'a', kind: 'fade', lane: 'm', start: 0, duration: 2 },
  { id: 'b', kind: 'fade', lane: 'm', start: 3, duration: 2 },
  { id: 'c', kind: 'fade', lane: 's', start: 1, duration: 2 },
];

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
  const p = pl.current;
  return <Timeline timeline={timeline} onChange={setTimeline} playhead={p.t} playState={p.state} loop={loop}
    onPlay={() => p.play()} onPause={() => p.pause()} onSeek={s => p.seek(s)} onLoopChange={setLoop} />;
}

createRoot(document.getElementById('timeline-root')).render(<App />);
