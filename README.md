# Neural Life — verified neural computation

Research demonstration by Dana Edwards.

- [Recorded experiment](https://thedarklightx.github.io/Neural-Micromachines-Demo/): 28 actual generated output boards and one-cell counterfactual, all independently matched.
- [Live browser experiment](https://thedarklightx.github.io/Neural-Micromachines-Demo/live.html): opt in to the pinned public SmolLM2-135M checkpoint, edit a 5×5 wrapping board, program a B/S rule, check all 512 local neighborhoods, and generate up to 25 successive boards through actual model inference.

The live mode uses a public direct interpolation method and an independently tested WebAssembly SIMD implementation of the frozen model. New coefficients implement the selected local rule; the pretrained checkpoint remains unchanged. The browser downloads the public model, not a private service. See [BUILD.md](BUILD.md) for numerical scope, model hash, runtime and validation details. Ordinary conventional software remains faster; the research focus is exact, checked neural computation. No private optimization or synthesis machinery is included.
