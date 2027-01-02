// The template gallery. To add a game or video, add an entry here. See ADDING-TEMPLATES.md.
// Every number needs a file under "links" or a row in "claims" that supports it.
export const templates = [
  {
    id: 'tictactoe', title: 'Superintelligent Tic-Tac-Toe: Try to Beat It',
    summary: 'The contract says how to win, how to break ties, and never to lose a game that can be drawn. The best you can do is draw.',
    video: {src: 'assets/tictactoe.mp4', poster: 'assets/tictactoe-poster.webp', captions: 'assets/tictactoe.vtt', label: '32-second narrated demo'},
    stats: [['0', 'losses in 782 possible games'], ['760', 'of 760 boards correct'], ['2', 'pretrained models, one contract']],
    note: 'One edit to the tie-break moved its opening from square 0 to square 8. Undo moved it back.',
    action: {family: 'game', text: 'Play it'},
    links: [['Recorded run', 'evidence/tictactoe/recorded-run.json'], ['All 760 outputs', 'evidence/tictactoe/observations.json'], ['Path checker', 'evidence/tictactoe/path_check.py']]
  },
  {
    id: 'logic', title: 'Superintelligent Logic', panel: 'logic',
    summary: 'The contract is a small problem with a multiplication in it. The model finds whole numbers that fit, or reports that none exist.',
    links: [['Recorded outputs and proof status', 'evidence/logic/recorded-outputs.json']]
  },
  {
    id: 'upgrade', title: 'Upgrade an AI', panel: 'sudoku',
    summary: 'The same small model, before and after compiling a 4×4 Sudoku contract. The 100 test puzzles were made after the compiled model was frozen.',
    links: [['Puzzles', 'evidence/sudoku/benchmark100.json'], ['Original, best prompt', 'evidence/sudoku/baseline100.json'], ['Original, typed input', 'evidence/sudoku/base-typed100.json'], ['Compiled', 'evidence/sudoku/edited100.json'], ['Scoring code', 'evidence/sudoku/scoring.py'], ['Prompts', 'evidence/sudoku/prompts.py'], ['Original model', 'https://huggingface.co/HuggingFaceTB/SmolLM2-135M/tree/93efa2f097d58c2a74874c7e644dbc9b0cee75a2']]
  }
];
export const upcoming = ['Nim', 'Dots and Boxes', 'Synthesized games'];

export const claims = [
  ['The default Tic-Tac-Toe model never loses', 'A checker followed every legal human reply, using only the moves the real model made. 782 complete games, 0 losses. A Lean proof covers the same result.', 'Other model files, compressed versions, other hardware, or boards that legal play from an empty board cannot reach.'],
  ['A newly compiled Tic-Tac-Toe contract matches its weights', 'A separate checker compared the compiled weights with the contract for all 19,683 board inputs and found 0 mismatches.', 'The check assumes ideal arithmetic. New versions do not inherit the 782-game result.'],
  ['The same contract compiles into two checkpoints', 'The highest-square contract was compiled into SmolLM2-135M and its Instruct version. The Instruct model also answered 78 of 78 test boards correctly.', 'Other models. Each one needs its own compile and checks.'],
  ['Changing = to ≤ turns UNSAT into SAT', 'Both answers are recorded outputs from real models, for the same numbers.', 'General constraint solving. The variables x and y run from 0 to 3.'],
  ['The logic contract reaches the weight tables with a proof', 'Lean accepted the steps from source to frames to weight tables, for the edited (≤) model with ideal arithmetic.', 'Real rounding. The numerical certificate was refused, and its limits were not relaxed.'],
  ['Compiling raised the Sudoku score to 100 of 100', 'A frozen set of 100 puzzles, scored from raw outputs. The original model got 50 with its best tested prompt and 0 with the typed input.', 'Every 4×4 puzzle, 9×9 Sudoku, or ability outside this contract. This is a sample, not a proof.'],
  ['Pattern rules compile live on this page', 'All 262,144 supported contracts were compiled with the published runtime. Each passed all 512 cases.', 'The private compiler. This family uses an open, direct method, and its check ships with the compiler.']
];
export const identity = [
  ['Original model', 'HuggingFaceTB/SmolLM2-135M, revision 93efa2f097d58c2a74874c7e644dbc9b0cee75a2'],
  ['Original model, SHA-256', '80521b40281d6ce74e35c9282c22539e75aa0ac8578892b2a59955ef78d55da1'],
  ['Tic-Tac-Toe default model, SHA-256', 'e8f90067833a3a35c8c9cba62b06e05532cba3bf05e49cc45406d93185bd04cb'],
  ['Tic-Tac-Toe edited model, SHA-256', '571269c654530c4ab3a43e68616c964d945e0f30d67e0b7345b9096c85e38bb4'],
  ['Same edited contract on the Instruct checkpoint, SHA-256', '3febc501d5a59987b9cbd9e23d0fb02ad45fbd49f745be09caebfd892ea0ed29'],
  ['Logic model with =, SHA-256', '5f6580d1bdf49a261f935087adf408b5c62d8574415c2a7522a165d20b6a9de9'],
  ['Logic model with ≤, SHA-256', '01f8c59eb4e980b881428c6ab17b245cfc67b71e15f74dc19cc705173a76ea80'],
  ['Sudoku model, SHA-256', '19d29737ad01cba6ef4bc278ff806f8a2c35bdc751befdf9a6aff0ee612831d6']
];
