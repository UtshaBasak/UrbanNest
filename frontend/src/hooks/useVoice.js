import { useCallback, useEffect, useRef, useState } from 'react';
import { getLanguage } from '../i18n';

const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;

/** Speech to text by the browser itself, where it can. `onText` gets what was said. */
export const useVoice = (onText) => {
  const [listening, setListening] = useState(false);
  const [failed, setFailed] = useState(false);
  const running = useRef(null);
  useEffect(() => () => running.current?.abort(), []);

  const start = useCallback(() => {
    const voice = new Recognition();
    running.current = voice;
    voice.lang = getLanguage() === 'bn' ? 'bn-BD' : 'en-GB';
    voice.onresult = ({ results }) => onText(results[0][0].transcript.trim().replace(/[.।]$/, ''));
    voice.onerror = ({ error }) => setFailed(error !== 'aborted' && error !== 'no-speech');
    voice.onend = () => setListening(false);
    setFailed(false);
    setListening(true);
    voice.start();
  }, [onText]);
  const stop = useCallback(() => running.current?.stop(), []);
  return { isPossible: Boolean(Recognition), listening, failed, start, stop };
};
