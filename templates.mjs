// The template gallery. To add a game or video, add an entry here. See ADDING-TEMPLATES.md.
// Every number needs a file under "links" or a row in "claims" that supports it.
export const templates = [
  {
    id: 'tictactoe', title: 'Superintelligent Tic-Tac-Toe: Try to Beat It',
    summary: 'The contract says how to win, how to break ties, and never to lose a game that can be drawn. The best you can do is draw.',
    video: {src: 'assets/tictactoe.mp4', poster: 'assets/tictactoe-poster.webp', captions: 'assets/tictactoe.vtt', label: '32-second narrated demo'},
    stats: [['0', 'losses in 782 possible games'], ['760', 'of 760 boards correct'], ['2', 'pretrained models, one contract']],
    note: 'One edit to the tie-break moved its opening from square 0 to square 8. Undo moved it back.',
    action: {family: 'game', text: 'Open workbench'},
    liveAction: {href:'tictactoe-live.html',text:'Play actual model live'},
    modelRepo: 'https://huggingface.co/danaedwards/SmolLM2-135M-Contract-TicTacToe',
    links: [['Recorded run', 'evidence/tictactoe/recorded-run.json'], ['All 760 outputs', 'evidence/tictactoe/observations.json'], ['Path checker', 'evidence/tictactoe/path_check.py']]
  },
  {
    id: 'logic', title: 'Superintelligent Logic', panel: 'logic',
    summary: 'The contract is a small problem with a multiplication in it. The model finds whole numbers that fit, or reports that none exist.',
    modelRepo: 'https://huggingface.co/danaedwards/SmolLM2-135M-Contract-BoundedLogic',
    links: [['Recorded outputs and proof status', 'evidence/logic/recorded-outputs.json']]
  },
  {
    id: 'upgrade', title: 'Upgrade an AI', panel: 'sudoku',
    summary: 'The same small model, before and after compiling a 4×4 Sudoku contract. The 100 test puzzles were made after the compiled model was frozen.',
    modelRepo: 'https://huggingface.co/danaedwards/SmolLM2-135M-Contract-Sudoku',
    links: [['Puzzles', 'evidence/sudoku/benchmark100.json'], ['Original, best prompt', 'evidence/sudoku/baseline100.json'], ['Original, typed input', 'evidence/sudoku/base-typed100.json'], ['Compiled', 'evidence/sudoku/edited100.json'], ['Scoring code', 'evidence/sudoku/scoring.py'], ['Prompts', 'evidence/sudoku/prompts.py'], ['Original model', 'https://huggingface.co/HuggingFaceTB/SmolLM2-135M/tree/93efa2f097d58c2a74874c7e644dbc9b0cee75a2']]

  },
  {
    id: 'nim', title: 'Superintelligent Nim',
    summary: 'Three piles, take the last stone to win. The model goes first at (3, 4, 5), chooses its moves through neural weights, and wins a recorded free-cached game.',
    video: {src: 'assets/nim.mp4', poster: 'assets/nim-poster.webp', captions: 'assets/nim.vtt', label: '36-second narrated recording of actual model outputs'},
    stats: [['196', 'winning human paths from this start'], ['41/41', 'reachable model turns checked'], ['100/100', 'frozen positions, exact policy']],
    note: 'The 100-position edited test is teacher-forced; original natural and typed free-greedy baselines scored 0/100. The path result uses the observed teacher-forced policy, with a separate actual free-cached win. Not a universal cached-runtime proof.',
    modelRepo: 'https://huggingface.co/danaedwards/SmolLM2-135M-Contract-Nim',
    links: [['Actual game transcript', 'evidence/nim/observed-game.txt'], ['Benchmark summary', 'evidence/nim/benchmark-summary.json'], ['Original outputs', 'evidence/nim/benchmark-base.json'], ['Compiled outputs', 'evidence/nim/benchmark-edited.json'], ['Reachability replay','evidence/nim/reachable-replay.json'], ['Independent scoring','evidence/nim/independent-score.json'], ['Observed proof receipt','evidence/nim/observed-proof.txt']]
  },
  {
    id: 'dots', title: 'Superintelligent Dots & Boxes',
    summary: 'A two-by-two box grid. Each completed square earns a point and an extra turn. The model moves first and picks optimal edges directly from its weights.',
    video: {src: 'assets/dots.mp4', poster: 'assets/dots-poster.webp', captions: 'assets/dots.vtt', label: '39-second narrated recording of actual model outputs'},
    stats: [['3,024', 'winning human paths'], ['434/434', 'reachable model turns'], ['100/100', 'frozen optimal moves']],
    note: 'Original natural first-answer score 34/100 (generous multiple-answer scoring 95/100); same typed baseline 0/100. Compiled 100/100. All winning paths are conditioned on the qualified recorded model moves on this board, moving first.',
    modelRepo: 'https://huggingface.co/danaedwards/SmolLM2-135M-Contract-DotsAndBoxes',
    links: [['Observed path summary','evidence/dots/path-summary.json'], ['Actual game recording','evidence/dots/showcase.json'], ['Reachable model outputs','evidence/dots/reachable-observed.json'], ['Original strict answers','evidence/dots/base-strict-observed.json'], ['Original full benchmark','evidence/dots/base-observed.json'], ['Compiled benchmark','evidence/dots/edited-observed.json'], ['Independent scoring','evidence/dots/independent-score.json']]
  },
  {
    id: 'circuit', title: 'Circuit Claim: Invent a Game, Compile the Ability',
    summary: 'A synthesized game: alternate claiming cells on a 3×3 board. Completing a neighboring pair scores one point, and finishing a 2×2 square scores two. The actual model chooses its own cells.',
    video: {src: 'assets/circuit.mp4', poster: 'assets/circuit-poster.webp', captions: 'assets/circuit.vtt', label: '39-second narrated recording of actual model outputs'},
    stats: [['0', 'losses in 1,329 human paths'], ['100/100', 'frozen exact moves'], ['15–13', 'recorded game, AI second']],
    note: 'Same typed raw greedy benchmark: original 0/100, constrained digit baseline 17/100, compiled 100/100. The 1,329-path check uses observed model policy from both roles. Finite scope; ordinary logits matched on 12 controls only.',
    modelRepo: 'https://huggingface.co/danaedwards/SmolLM2-135M-Contract-CircuitClaim',
    links: [['Actual stock replay','evidence/circuit/compiled-observed.json'], ['Original outputs','evidence/circuit/original-observed.json'], ['Benchmark panel','evidence/circuit/panel.json'], ['Proof and scope','evidence/circuit/proof-summary.json'], ['Game transcript','evidence/circuit/game-transcript.json'], ['Reconstructed model replay','evidence/circuit/public-replay.json']]
  },
  {
    id: 'contract-loop', title: 'Specify → Synthesize → Verify → Run → Edit → Undo',
    summary: 'An actual local workbench run: change the bounds and product rule for two integers, then query the new checkpoint. Undo restores the exact original model bytes and answer.',
    video: {src: 'assets/contract-loop.mp4', poster: 'assets/contract-loop-poster.webp', captions: 'assets/contract-loop.vtt', label: '40-second narrated recording of the local contract loop'},
    stats: [['UNSAT', 'initial rule'], ['SAT', 'edited rule (1, 2)'], ['UNSAT', 'after exact undo']],
    note: 'Actual experimental model inference, not a live public compiler for arbitrary contracts. The ideal weight proof was accepted; the numerical certificate was refused. The scope and refusal are preserved in the recording.',
    links: [['Recorded raw tokens and model hashes','evidence/contract-loop/recorded-run.json']]
  },
  {
    id: 'exact-multiplication', title: 'Exact Multiplication: 32,000 × 32,000 Digits',
    summary: 'An actual Qwen3.5-0.8B derivative with a fixed neural decimal multiplication head produces a 64,000-digit product for fresh operands. Every digit matched an independent post-inference integer reference.',
    video: {src: 'assets/exact-multiplication.mp4', poster: 'assets/exact-multiplication-poster.webp', captions: 'assets/exact-multiplication.vtt', label: '45-second narrated recording of actual typed arithmetic'},
    stats: [['64k', 'exact output digits'], ['14.337s', 'warm CPU typed forward'], ['109', 'fixed FP64 head parameters']],
    note: 'Typed custom neural head, not ordinary Qwen chat or a stock decoder-only edit. The original weights remain unchanged. CPU timing excludes base load; operand length is not a like-for-like comparison with any other model.',
    modelRepo: 'https://huggingface.co/danaedwards/Qwen3.5-0.8B-Contract-ExactMultiplication',
    links: [['Extended actual outputs','evidence/multiplication/extended-receipt.json'], ['Fresh operands','evidence/multiplication/extended-operands.json'], ['Smaller qualification','evidence/multiplication/receipt.json'], ['Audit','evidence/multiplication/audit.json']]
  },
  {
    id: 'graph-reasoning', title: 'Exact Graph Reasoning', panel: 'facts',
    summary: 'Give the attached Qwen3.5-0.8B neural head a directed weighted graph. It computes every pairwise shortest-path distance, including unreachable vertices, without a host path solver.',
    facts: {eyebrow: 'Recorded actual qualification', number: '296,960 / 296,960', label: 'exact distances', rows: [['Frozen graphs','120/120'], ['Tested sizes','32, 48, 64 vertices'], ['Fixed FP32 coefficients','7'], ['Ordinary logit controls','4/4 bit-identical']]},
    note: 'Typed custom head (1–64 vertices, nonnegative integer weights 0–31). The original Qwen state remains unchanged. This is not an ordinary-chat benchmark, arbitrary hardware proof, or speed claim.',
    modelRepo: 'https://huggingface.co/danaedwards/Qwen3.5-0.8B-Contract-GraphReasoning',
    links: [['Actual matrices','evidence/graph/receipt.json'], ['Frozen graph inputs','evidence/graph/frozen-graphs.json'], ['Independent score','evidence/graph/independent-score.json']]
  },
  {
    id: 'qwen-sat', title: 'Exact Boolean Satisfiability',
    video: {src: 'assets/qwen-sat.mp4', poster: 'assets/qwen-sat-poster.webp', captions: 'assets/qwen-sat.vtt', label: '42-second narrated recording of actual typed SAT outputs'},
    summary: 'The attached Qwen3.5-0.8B neural Boolean head returns SAT with the first satisfying assignment, or UNSAT, for a bounded typed CNF formula.',
    stats: [['24/24', 'exact frozen test rows'], ['16/64', 'max variables/clauses'], ['4', 'fixed neural scalars']],
    note: '23 distinct formula encodings; 1,319,424 assignment rows evaluated. Exhaustive bounded neural evaluation, not a polynomial-time general SAT algorithm. At most three literals per clause. Custom typed head, not Qwen chat; original state and 3 ordinary logit controls unchanged.',
    modelRepo: 'https://huggingface.co/danaedwards/Qwen3.5-0.8B-Contract-SAT',
    links: [['Actual outputs and witnesses','evidence/qwen-sat/receipt.json'], ['Frozen inputs','evidence/qwen-sat/frozen-formulas.json'], ['Extended inputs','evidence/qwen-sat/extended-formulas.json'], ['Independent audit','evidence/qwen-sat/audit.json']]
  },
  {
    id: 'neural-adp', title: 'Neural Algebraic Dynamic Programming',
    video: {src: 'assets/neural-adp.mp4', poster: 'assets/neural-adp-poster.webp', captions: 'assets/neural-adp.vtt', label: '44-second narrated recording of actual typed sequence alignments'},
    summary: 'The attached Qwen3.5-0.8B neural head computes an optimal sequence alignment and its witness. Edit the scoring algebra while keeping the same grammar and topology.',
    stats: [['20/20', 'exact scores and witnesses'], ['16.7M', 'cells per largest run'], ['2/180', 'coefficients changed']],
    note: 'Largest sequences: 4,096 × 4,076, 16,703,468 cells per run; unit/weighted score 717/988. Two typed FP64 heads, not ordinary chat. Original Qwen state and three ordinary controls unchanged. Synthetic ASCII inputs; no biological accuracy, general benchmark or speed superiority claim.',
    modelRepo: 'https://huggingface.co/danaedwards/Qwen3.5-0.8B-Contract-NeuralADP',
    links: [['Actual alignments and scores','evidence/adp/qwen-receipt.json'], ['Frozen inputs','evidence/adp/frozen-inputs.json'], ['Independent audit','evidence/adp/audit-receipt.json']]
  }
];
export const upcoming = [];
// The model repositories were verified publicly accessible before launch.
export const modelRepositoriesPublic = true;

export const claims = [
  ['The default Tic-Tac-Toe model never loses', 'A checker followed every legal human reply, using only the moves the real model made. 782 complete games, 0 losses. A Lean proof covers the same result.', 'Other model files, compressed versions, other hardware, or boards that legal play from an empty board cannot reach.'],
  ['A newly compiled Tic-Tac-Toe contract matches its weights', 'A separate checker compared the compiled weights with the contract for all 19,683 board inputs and found 0 mismatches.', 'The check assumes ideal arithmetic. New versions do not inherit the 782-game result.'],
  ['The same contract compiles into two checkpoints', 'The highest-square contract was compiled into SmolLM2-135M and its Instruct version. The Instruct model also answered 78 of 78 test boards correctly.', 'Other models. Each one needs its own compile and checks.'],
  ['Changing = to ≤ turns UNSAT into SAT', 'Both answers are recorded outputs from real models, for the same numbers.', 'General constraint solving. The variables x and y run from 0 to 3.'],
  ['The logic contract reaches the weight tables with a proof', 'Lean accepted the steps from source to frames to weight tables, for the edited (≤) model with ideal arithmetic.', 'Real rounding. The numerical certificate was refused, and its limits were not relaxed.'],
  ['Compiling raised the Sudoku score to 100 of 100', 'A frozen set of 100 puzzles, scored from raw outputs. The original model got 50 with its best tested prompt and 0 with the typed input.', 'Every 4×4 puzzle, 9×9 Sudoku, or ability outside this contract. This is a sample, not a proof.'],
  ['Pattern rules compile live on this page', 'All 262,144 supported contracts were compiled with the published runtime. Each passed all 512 cases.', 'The private compiler. This family uses an open, direct method, and its check ships with the compiler.'],
  ['Nim wins from (3, 4, 5), with the model first', '41/41 reachable AI turns and 7,913 teacher-forced tokens match. The observed-policy tree has 196 winning paths; a separate actual free-cached game won. The 100-case compiled teacher-forced score was 100/100, versus 0/100 original free greedy.', 'Unqualified cached schedules, arbitrary starts, or a matched free-generation benchmark.'],
  ['Dots & Boxes wins every canonical human path', '434/434 reachable model choices were observed, inducing 3,024 winning terminal human paths. Compiled registered 100/100 exact optimal moves; original natural first answer 34/100, generous multiple-answer 95/100, same typed 0/100.', 'Other board sizes, moving second, or other runtime schedules.'],
  ['Circuit Claim never loses on the recorded game tree', 'Actual model outputs induce 1,329 terminal paths in both roles, zero losses. Frozen raw greedy accuracy 100/100 vs original 0/100 (17/100 constrained digit argmax).', 'Other rules, runtime schedules, all ordinary text.'],
  ['The recorded contract edit changes the answer and undo restores it', 'Same query yields UNSAT, SAT with (1, 2), then UNSAT; exact original checkpoint hash restored.', 'Arbitrary contract compilation on the public page. The numerical certificate was refused.'],
  ['A 109-parameter neural head multiplied two fresh 32,000-digit operands', 'Actual Qwen3.5-0.8B custom typed forward produced 64,000 exact digits in 14.337 seconds warmed CPU, with original state unchanged.', 'Ordinary chat accuracy, blanket model comparisons, base load time, other hardware.'],
  ['A seven-parameter neural graph head matched 296,960 distances', '120 frozen directed graphs with 32–64 vertices; all-pairs distances matched an independent reference after inference.', 'Other graph domains, hardware, or performance against conventional solvers.'],
  ['A four-parameter neural Boolean head matched 24 frozen SAT rows', '23 distinct formula encodings, exact first witness or UNSAT, at most 16 variables and 64 clauses.', 'Unbounded SAT, polynomial-time solving, ordinary chat.'],
  ['A neural ADP head matches optimal score and witness', '20/20 frozen cases, including 4,096 × 4,076 sequences; 16,703,468 cells per largest run. Two of 180 coefficients change the scoring algebra.', 'Unbounded or biological sequence alignment, general model superiority or speed.']
];
export const identity = [
  ['Original model', 'HuggingFaceTB/SmolLM2-135M, revision 93efa2f097d58c2a74874c7e644dbc9b0cee75a2'],
  ['Original model, SHA-256', '80521b40281d6ce74e35c9282c22539e75aa0ac8578892b2a59955ef78d55da1'],
  ['Tic-Tac-Toe default model, SHA-256', 'e8f90067833a3a35c8c9cba62b06e05532cba3bf05e49cc45406d93185bd04cb'],
  ['Tic-Tac-Toe edited model, SHA-256', '571269c654530c4ab3a43e68616c964d945e0f30d67e0b7345b9096c85e38bb4'],
  ['Same edited contract on the Instruct checkpoint, SHA-256', '3febc501d5a59987b9cbd9e23d0fb02ad45fbd49f745be09caebfd892ea0ed29'],
  ['Logic model with =, SHA-256', '5f6580d1bdf49a261f935087adf408b5c62d8574415c2a7522a165d20b6a9de9'],
  ['Logic model with ≤, SHA-256', '01f8c59eb4e980b881428c6ab17b245cfc67b71e15f74dc19cc705173a76ea80'],
  ['Sudoku model, SHA-256', '19d29737ad01cba6ef4bc278ff806f8a2c35bdc751befdf9a6aff0ee612831d6'],
  ['Nim model, SHA-256', '92acbc8d6973c5e2969c1f7173bdd18287ef5d4a9a503d88645d60c83ae4be90'],
  ['Dots & Boxes model, SHA-256', 'b194ae1e04cbc95fb0fa3886cec9a8feabafb0474c88486be2fe83cb5832cfec'],
  ['Circuit Claim model, SHA-256', 'f76a0649cab010c142e7ec258e6c19f9587fdd1f4722d60e66bca154f362e908'],
  ['Qwen base', 'Qwen/Qwen3.5-0.8B, revision 2fc06364715b967f1860aea9cf38778875588b17'],
  ['Qwen base model, SHA-256', '04b1c301231dd422b8860db31311ab2721511346a32cb1e079c4c4e5f1fe4696']
];
