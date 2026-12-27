export function placeRank(answers: Record<string,string>, locked: string[], target: string, rank: string) {
  if (locked.includes(target) || locked.some(id=>answers[id]===rank)) return answers;
  const next={...answers};
  for(const id of Object.keys(next))if(next[id]===rank)next[id]='';
  next[target]=rank;
  return next;
}
