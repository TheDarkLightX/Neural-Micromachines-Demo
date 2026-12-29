# Neural Life browser execution

This page is a narrow, opt-in client-only model demonstration. Serve the files over HTTPS (or localhost) as static files. The browser downloads the exact public Apache-2.0 SmolLM2-135M checkpoint from its original publisher Hugging Face TB, pinned at revision 93efa2f097d58c2a74874c7e644dbc9b0cee75a2:
https://huggingface.co/HuggingFaceTB/SmolLM2-135M/tree/93efa2f097d58c2a74874c7e644dbc9b0cee75a2

Checkpoint SHA-256:
80521b40281d6ce74e35c9282c22539e75aa0ac8578892b2a59955ef78d55da1

The source checkpoint is BF16. The browser implementation expands its weights exactly to FP32 and performs the standard Llama-style architecture's 30 transformer layers, causal attention with KV cache, RMS normalization, gated SiLU MLP, and all 49,152 output logits in WebAssembly SIMD. This is a separate implementation, not identical operation order to PyTorch. It uses the same checkpoint; initial expansion is the only write to base weight storage. A final residual injection is explicitly enabled only for the finite binary board interface. The output is always the model's actual full-vocabulary argmax token.

## Files

- live.html: interactive board, rule editor, opt-in download, controls. Link from the existing recorded-demo page.
- life-runtime.mjs: checkpoint parsing, integrity checks, fixed token ABI, public rule interpolation, admission, full model runtime binding.
- life-worker.mjs: browser worker orchestration.
- neural-life-runtime.c: standalone newly written fixed-architecture WebAssembly source.
- neural-life.wasm: compiled SIMD module.
- life-protocol.f32: little-endian FP32 fixed numerical certificate-side protocol data derived from the public checkpoint. Format: four 576-vector input reader rows (token IDs 32,33,19,45), four scalar biases, then two 576-vector residual directions (IDs 32,33). No learned or changed base checkpoint; no search machinery is provided.

The fixed Life module computes:
q = center + 2 × sum(eight neighbors)
f(q) = ReLU(q−4) − ReLU(q−5) − ReLU(q−7) + ReLU(q−8).

The editable rule uses direct interpolation, not optimization. If y_q is the corresponding specified value for q=0,…,17, then:
f(q)=y_0+(y_1−y_0)q+Σ_{j=1}^{16}(y_{j+1}−2y_j+y_{j−1})ReLU(q−j).
The page displays the actual installed coefficients and admits the network only after checking all 512 binary neighborhoods. The generated board comes from real model token emissions; this check is not an output oracle. All target boards are 5×5 with wrap-around topology. The page rejects non-binary or nonpositive-margin attached emissions.

## Rebuild the WASM

Use Clang 19.1.2 and a compatible WebAssembly LLD linker (wasm-ld in PATH):
clang --target=wasm32 -O3 -msimd128 -fno-strict-aliasing -ffp-contract=off -fno-builtin -nostdlib -Wl,--no-entry -Wl,--allow-undefined -Wl,--export-all -Wl,--export-memory -Wl,--stack-first -Wl,-z,stack-size=1048576 neural-life-runtime.c -o neural-life.wasm

The browser checks the published WASM and protocol SHA-256 digests before loading. A different toolchain may change the WASM bytes; only the pinned compiled module has the comparison evidence below. If intentionally rebuilding a new release, qualify it and update the public integrity pin explicitly.

The model checkpoint is distributed by Hugging Face TB under Apache 2.0; see the upstream model card and license. This demo does not redistribute the checkpoint. No additional license claim is made for the demo source by this note.

## Browser validation scope

A Chromium 151 browser executed the actual page, dedicated worker and complete model forward path with correctly SHA-pinned public checkpoint bytes served from an offline local cache. Six independent 25-cell board fixtures and a seventh pause-boundary board matched the reference after emission. They included actual board feedback, user editing, and a Life versus HighLife rule comparison on the same input. All four numerical comparison positions (196,608 logits) in an independent PyTorch FP32 comparison had identical argmax, and max absolute logit difference was below 0.000046. The expanded base weight storage hash was unchanged across comparison calls. These comparisons do not establish universal numerical equivalence or general LLM programming.

The default WASM SIMD CPU runtime is the qualified mode. The tested WebGPU adapter was software (SwiftShader); no GPU acceleration claim. Browser timings were approximately 2–3 seconds per attached generation on the test host, not a promise for all devices. Conventional Life is far more efficient. The public checkpoint URL returned appropriate CORS headers in an independent request; the qualified browser run used the local cache copy to avoid repeatedly downloading that large file.

No private optimizer, synthesis search, Python source, hidden model asset, or experimental private research is included.
