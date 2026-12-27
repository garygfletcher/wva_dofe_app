/** Only a server-checked version of the current letter may be marked wrong. */
export function crosswordFeedback(value: string, saved?: {value: string; correct: boolean}): 'correct' | 'incorrect' | 'unchecked' {
  if (!value || !saved || saved.value.toUpperCase() !== value.toUpperCase()) return 'unchecked';
  return saved.correct ? 'correct' : 'incorrect';
}
