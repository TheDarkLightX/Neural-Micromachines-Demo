# Live Tic-Tac-Toe: exact edited checkpoint, stock model operations

The public live page executes the actual released derivative model, not the recorded policy. It is a separate WebAssembly SIMD CPU implementation of the standard 35-layer Llama-style SmolLM2 architecture: 576 hidden width, 9 query heads, 3 KV heads, 64 head width, RMS normalization, causal attention, rotary positions, SwiGLU 1,536-wide feed-forward layers, and tied 49,152-token output vocabulary. No model-specific answer logic is in the WASM source; no residual injection, game-policy table, external solver, or inference server.

## Load

On the live page, choose the exact edited `model.safetensors` file on your device, then explicitly press **Load selected local file**. Nothing is uploaded. The browser requires HTTPS or localhost to verify SHA-256. The file is 339,867,520 bytes (about 324 MiB) and the expanded stock model needs about 610 MB in WASM memory, plus the loaded file and browser overhead. Allow roughly 1–1.5 GB free RAM; a desktop/laptop is recommended. The model stays in a dedicated worker; cancel/unload terminates the worker.

The researcher authorized the public model release. Remote download is available only after the visitor explicitly presses the download button. The immutable public revision is `16f99391739c23b4cf3c280428093f1ce08a4435` at [the model repository](https://huggingface.co/danaedwards/SmolLM2-135M-Contract-TicTacToe/tree/16f99391739c23b4cf3c280428093f1ce08a4435). The loader verifies the exact byte count and SHA-256 regardless of source and sends no credentials. A repository URL is not a substitute for verifying the bytes.

Edited checkpoint SHA-256:
`e8f90067833a3a35c8c9cba62b06e05532cba3bf05e49cc45406d93185bd04cb`

Base model: HuggingFaceTB/SmolLM2-135M, revision `93efa2f097d58c2a74874c7e644dbc9b0cee75a2`, Apache 2.0. The five additional standard transformer blocks implement the canonical normal-play game contract with lowest-index tie break. This page runs the fixed checkpoint; it does not recompile arbitrary game rules. The existing workbench remains available separately.

The exact SafeTensors payload has 317 tensors (45 added F32 tensors, 272 original BF16 tensors) and 152,215,488 stored scalar values. The browser validates every name, dtype, shape and contiguous data interval. F32 bit patterns are copied without modification; BF16 bit patterns become the identical representable FP32 values by placing their 16 bits in the high half of a 32-bit float. The expanded storage digest was independently matched and remained unchanged by the qualification inference calls.

## Actual inference, not replay

An input is nine individual board trit IDs `32 + trit`, then activation marker ID 4. Each query uses a fresh ten-token causal context. The model runs every layer, the final normalization and the full tied-vocabulary output projection, then selects the full-vocabulary argmax. The browser displays its raw token, logit margin and elapsed time. It checks board legality and terminates on illegal or nonfinite output rather than substituting moves. The browser host checks only normal game termination and user moves; it does not compute a strategy.

Before allowing play, four fixed actual reference-token self-checks run on the local device. Those expected tokens are used only to refuse numerical disagreement, never as game answers. The live engine never reads the recorded move table. If the checkpoint cannot be loaded, the linked recorded demo remains explicitly separate.

## Verification scope

The browser backend uses FP32 SIMD arithmetic in a different operation order from stock PyTorch FP32. A selected 50-board comparison (34 ongoing moves and 16 terminal boards, including empty board, center and corner) matched every recorded stock greedy token, with positive finite margins; see `evidence/tictactoe/browser-qualification.json`. Independent CPU tensor expansion matched the initial and final WASM model storage digest. This is not an exhaustive all-760 browser numerical proof or hardware guarantee. The previous stock reference's 782-path no-loss evidence remains scoped to its original recorded policy/runtime. A genuine browser file-selection test passed four local numerical self-checks plus two complete actual games in both roles (nine observed model turns, 9/9 reference token agreement), with wrong-sized and same-sized wrong-hash files rejected, no recorded policy access or external network. See `evidence/tictactoe/browser-ui-receipt.json`. An explicit opt-in streaming transport test served the actual checkpoint over loopback and passed one real move. The public immutable URL was independently checked anonymously: the origin response and final content response provide CORS headers and exact file length. The isolated test browser could not complete that external request (network error before HTTP response); full public-CDN browser download still requires confirmation on a working network.

Reproduce from the repository directory, using an exact local checkpoint:

```
node tests/check-live-tictactoe.mjs /path/to/model.safetensors comparison-receipt.json
# With Playwright and Chromium installed:
MODEL_PATH=/path/to/model.safetensors python tests/check-live-browser.py
MODEL_PATH=/path/to/model.safetensors python tests/check-live-remote.py
python tests/check-live-public-download.py
```

Rebuild the separate WASM module using Clang/LLD 15 (or compatible version):

```
clang --target=wasm32 -O3 -msimd128 -fno-strict-aliasing -ffp-contract=off -fno-builtin -nostdlib -Wl,--no-entry -Wl,--allow-undefined -Wl,--export-all -Wl,--stack-first -Wl,-z,stack-size=1048576 neural-tictactoe-runtime.c -o neural-tictactoe.wasm
```

A different compiler may change the WASM bytes. Requalify and update the pin only when intentionally releasing a changed binary.

No private compiler or checkpoint is distributed as part of the website.
