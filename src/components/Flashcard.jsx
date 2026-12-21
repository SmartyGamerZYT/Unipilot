import React, { useState } from 'react';
import { RotateCw } from 'lucide-react';

export default function Flashcard({ front, back, label = 'Flashcard' }) {
  const [flipped, setFlipped] = useState(false);
  return <button type="button" className={`flip-card ${flipped ? 'is-flipped' : ''}`}
    aria-pressed={flipped} aria-label={`${flipped ? 'Show question' : 'Show answer'}: ${flipped ? back : front}`}
    onClick={() => setFlipped((value) => !value)}>
    <span className="flip-card-inner">
      {[[false, front, 'Question'], [true, back, 'Answer']].map(([answer, content, side]) =>
        <span key={side} aria-hidden={flipped !== answer} className={`flip-card-face ${answer ? 'flip-card-back' : 'flip-card-front'}`}>
          <span className="flip-card-heading"><span>{label}</span><span>{side}</span></span>
          <span className="flip-card-content">{content}</span>
          <span className="flip-card-footer"><RotateCw size={15} aria-hidden="true" /> {answer ? 'Flip to question' : 'Flip to answer'}</span>
        </span>)}
    </span>
  </button>;
}
