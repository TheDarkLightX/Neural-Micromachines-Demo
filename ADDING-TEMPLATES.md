# Adding a game or video

Everything in the gallery comes from `templates.mjs`. Most additions need no other change.

1. Put the video in `assets/` as H.264 MP4, with a WebP poster (about 1120 px wide) and a WebVTT caption file.
2. Put the supporting files in `evidence/<name>/`. Include only files approved for release.
3. Add an entry to `templates`:

```js
{
  id: 'nim', title: 'Superintelligent Nim',
  summary: 'What the contract says, in one or two plain sentences.',
  video: {src: 'assets/nim.mp4', poster: 'assets/nim.webp', captions: 'assets/nim.vtt', label: '30-second narrated demo'},
  stats: [['0', 'losses in N possible games']],
  links: [['Recorded run', 'evidence/nim/run.json']]
}
```

4. Add a row to `claims`: the claim, its evidence, and what it does not cover.
5. Remove the name from `upcoming`.
6. Run `node tests/check.mjs`.

For a custom panel in place of a video, add a function to `panels` in `gallery.mjs` and name it with `panel`.

To make a contract compile in the workbench, add a family module like `family-game.mjs` and register it in `workbench.mjs`. A family shows results from its compiler, checker and model. It must never work out an answer itself.
