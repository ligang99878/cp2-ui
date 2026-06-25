import React, { useState, useEffect, useRef, useCallback } from 'react';

import styles from './AIOrderEmpty.module.css';
import { JOKES } from './types';

interface AIOrderEmptyProps { isProcessing?: boolean; }

function getRandomJokeIndex(prev: number): number {
  let next: number;
  do { next = Math.floor(Math.random() * JOKES.length); } while (next === prev && JOKES.length > 1);
  return next;
}

const KEYFRAMES = `@keyframes aiOrderFloat { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-8px); } }`;

export default function AIOrderEmpty({ isProcessing = false }: AIOrderEmptyProps) {
  const [jokeText, setJokeText] = useState('');
  const [jokeIndex, setJokeIndex] = useState(() => Math.floor(Math.random() * JOKES.length));
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const charRef = useRef(0);

  const clear = useCallback(() => { if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; } }, []);

  const startTypewriter = useCallback((joke: string) => {
    clear(); charRef.current = 0; setJokeText('');
    timerRef.current = setInterval(() => {
      charRef.current += 1;
      if (charRef.current <= joke.length) setJokeText(joke.slice(0, charRef.current));
      else clear();
    }, 80);
  }, [clear]);

  useEffect(() => {
    if (isProcessing) void (async () => { await Promise.resolve(); const joke = JOKES[jokeIndex]; if (joke) startTypewriter(joke); })();
    else void (async () => { await Promise.resolve(); clear(); setJokeText(''); })();
    return clear;
  }, [isProcessing, jokeIndex, startTypewriter, clear]);

  useEffect(() => {
    if (!isProcessing) return;
    const t = setInterval(() => setJokeIndex(prev => getRandomJokeIndex(prev)), 10000);
    return () => clearInterval(t);
  }, [isProcessing]);

  return (
    <div className={styles.emptyContainer}>
      <style>{KEYFRAMES}</style>
      <img className={styles.floatingImage} src="/images/order-empty.png" alt="AI助手" width={124} height={122} />
      <div className={styles.emptyText}>
        {isProcessing ? jokeText : 'Hi，我是您的AI智能下单助手'}
      </div>
    </div>
  );
}
