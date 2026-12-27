const {test}=require('node:test');
const assert=require('node:assert/strict');
const {crosswordFeedback}=require('../lib/crossword-feedback.ts');
test('DECK stays neutral until checked, then green when saved correctly',()=>{
 for(const value of 'DECK'){
  assert.equal(crosswordFeedback(value),'unchecked');
  assert.equal(crosswordFeedback(value,{value:'',correct:false}),'unchecked');
  assert.equal(crosswordFeedback(value,{value,correct:true}),'correct');
 }
});
test('an old incorrect result does not colour a corrected unsaved letter red',()=>{
 assert.equal(crosswordFeedback('D',{value:'X',correct:false}),'unchecked');
 assert.equal(crosswordFeedback('X',{value:'X',correct:false}),'incorrect');
 assert.equal(crosswordFeedback('',{value:'X',correct:false}),'unchecked');
});
