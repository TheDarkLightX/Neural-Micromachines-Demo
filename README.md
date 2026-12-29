# Neural Life — verified neural computation

Research demonstration by Dana Edwards.

- [Recorded experiment](https://thedarklightx.github.io/Neural-Micromachines-Demo/): 28 actual generated output boards and one-cell counterfactual, all independently matched.
- [Live browser experiment](https://thedarklightx.github.io/Neural-Micromachines-Demo/live.html): opt in to the pinned public SmolLM2-135M checkpoint, edit a 5×5 wrapping board, program a B/S rule, check all 512 local neighborhoods, and generate up to 25 successive boards through actual model inference.

- [Bounded propositional logic](https://thedarklightx.github.io/Neural-Micromachines-Demo/sat.html): enter exactly three clauses over four Boolean variables, compare actual frozen-host inference with an independent checked finite specification, or replay the 64 observed host tests.

The live mode uses a public direct interpolation method and an independently tested WebAssembly SIMD implementation of the frozen model. New coefficients implement the selected local rule; the pretrained checkpoint remains unchanged. The browser downloads the public model, not a private service. See [BUILD.md](BUILD.md) for numerical scope, model hash, runtime and validation details. Ordinary conventional software remains faster; the research focus is exact, checked neural computation. No private optimization or synthesis machinery is included.

The public SAT implementation uses the conventional direct circuit rather than any private optimizer. See [sat-README.md](sat-README.md) and [qualification evidence](sat-qualification.json). It accepts 274,625 legal formulas, not unrestricted SAT or SMT.
