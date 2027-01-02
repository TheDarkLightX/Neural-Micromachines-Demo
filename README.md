# Neural Micromachines

Write a behavioral contract, compile it into neural weights, check the result, run the model, then edit or undo. Research by Dana Edwards.

- **Workbench** (`index.html`): two contract families. *Pattern rule* compiles, checks and runs in the browser with the published runtime. *Tic-Tac-Toe* replays a real recorded run on the public page, and runs live when the page is served by the private local workbench.
- **Live Tic-Tac-Toe** ([tictactoe-live.html](tictactoe-live.html)): explicit opt-in local edited checkpoint loading and actual full-model WASM SIMD inference; see [TICTACTOE-LIVE.md](TICTACTOE-LIVE.md). Visitors explicitly opt in to the pinned public model download or select their own exact local checkpoint.
- **Templates**: Tic-Tac-Toe, bounded logic, 4×4 Sudoku, Nim, Dots & Boxes, Circuit Claim, contract edit/undo, and Qwen3.5 typed heads for exact arithmetic, graph reasoning, Boolean SAT and neural ADP. Actual recordings and measured qualification panels have matching evidence in `evidence/`. The new Qwen heads are typed custom compositions, not ordinary-chat abilities.
- **Earlier labs**: [Life Lab](live.html), [SAT Lab](sat.html), [Life replay](life-replay.html), [SAT replay](sat-replay.html).

The compiler behind the recorded results is private and is not in this repository. Each guarantee covers its stated contract, model file and runtime.

## Run and check

```
python3 -m http.server 8000        # then open http://localhost:8000
node tests/check.mjs               # links, checksums, recordings, all 262,144 pattern contracts
node tests/check.mjs --release     # also fails while draft markers remain
# Optional browser regression with Playwright and installed Chromium:
python tests/check-gallery.py
```

The additional recorded evidence and media are pinned in `DEMO-SHA256SUMS`.

Verified public model repositories are linked in `templates.mjs`.

To add a game or video, see [ADDING-TEMPLATES.md](ADDING-TEMPLATES.md). Inter is used under the SIL Open Font License (`assets/inter-LICENSE.txt`).

## The earlier labs

- [Recorded experiment](https://thedarklightx.github.io/Neural-Micromachines-Demo/life-replay.html): 28 actual generated output boards and one-cell counterfactual, all independently matched.
- [Live browser experiment](https://thedarklightx.github.io/Neural-Micromachines-Demo/live.html): opt in to the pinned public SmolLM2-135M checkpoint, edit a 5×5 wrapping board, program a B/S rule, check all 512 local neighborhoods, and generate up to 25 successive boards through actual model inference.

- [Bounded propositional logic](https://thedarklightx.github.io/Neural-Micromachines-Demo/sat.html): enter exactly three clauses over four Boolean variables, compare actual frozen-host inference with an independent checked finite specification, or replay the 64 observed host tests.

The live mode uses a public direct interpolation method and an independently tested WebAssembly SIMD implementation of the frozen model. New coefficients implement the selected local rule; the pretrained checkpoint remains unchanged. The browser downloads the public model, not a private service. See [BUILD.md](BUILD.md) for numerical scope, model hash, runtime and validation details. Ordinary conventional software remains faster; the research focus is exact, checked neural computation. No private optimization or synthesis machinery is included.

The public SAT implementation uses the conventional direct circuit rather than any private optimizer. See [sat-README.md](sat-README.md) and [qualification evidence](sat-qualification.json). It accepts 274,625 legal formulas, not unrestricted SAT or SMT.
