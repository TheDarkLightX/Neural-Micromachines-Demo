"""Prompt candidates frozen before dev selection; benchmark never tunes prompts."""
def rows(p):return '\n'.join(' '.join(p[i:i+4]) for i in range(0,16,4))
RULES="Solve a 4x4 Sudoku. Use digits 1, 2, 3, and 4 once in every row, column and 2x2 box. Zeros are blanks. Keep all nonzero clues. If no completion exists, write UNSAT. Otherwise write four rows of four digits."
UNIQUE='1200341200400321';SOLUTION='1234341221434321';UNSAT='2140030102004010'
PROMPTS={
'single_instruction':lambda p:RULES+'\nPuzzle:\n'+rows(p)+'\nSolution:\n',
'two_shot':lambda p:RULES+'\nPuzzle:\n'+rows(UNIQUE)+'\nSolution:\n'+rows(SOLUTION)+'\n\nPuzzle:\n'+rows(UNSAT)+'\nSolution: UNSAT\n\nPuzzle:\n'+rows(p)+'\nSolution:\n',
'compact_fewshot':lambda p:"4x4 Sudoku: every row, column, and 2x2 box contains 1,2,3,4 once. 0 is blank. Output a valid complete 16-digit grid, or UNSAT if impossible.\nInput: "+UNIQUE+"\nOutput: "+SOLUTION+"\nInput: "+UNSAT+"\nOutput: UNSAT\nInput: 0000000000000000\nOutput: "+SOLUTION+"\nInput: "+p+"\nOutput:",
}
