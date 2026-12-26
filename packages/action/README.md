# Sigil — Static SVG Backup Action

Fetches your GitHub stats with your own token and writes static SVG copies of the Sigil cards. No Sigil server required, so the images in your profile keep working even if the hosted API is down.

## Usage

```yaml
name: Update Sigil cards

on:
  schedule:
    - cron: "0 3 * * *"
  workflow_dispatch:

permissions:
  contents: write

jobs:
  sigil:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: askarthemasss/sigil/packages/action@main
        with:
          github-token: ${{ secrets.GITHUB_TOKEN }}
          username: ${{ github.repository_owner }}
          theme: obsidian
          output-dir: .sigil

      - name: Commit refreshed cards
        run: |
          git config user.name "github-actions[bot]"
          git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
          git add .sigil
          git diff --staged --quiet || git commit -m "chore: refresh Sigil cards"
          git push
```

The example refers to the current Sigil repository; pin a reviewed commit SHA instead of `main` if you require a reproducible Action version. Use a public profile repository when publishing cards. Only public repository metadata is requested; do not grant private-repository permissions to a token used for public cards. Contribution counters come from a rolling-year GitHub collection and reflect the API viewer's visibility; they are not lifetime totals. Discussion-answer achievements are marked unavailable. Review the generated SVGs before sharing.

Then reference the files from your profile README:

```md
![Sigil overview](.sigil/overview.svg)
![Sigil streak](.sigil/streak.svg)
```

## Inputs

| Input | Required | Default |
| --- | --- | --- |
| `github-token` | yes | — |
| `username` | yes | — |
| `theme` | no | `obsidian` |
| `output-dir` | no | `.sigil` |
| `cards` | no | all thirteen kinds |

`cards` accepts a comma-separated list of: `overview`, `streak`, `languages`, `heatmap`, `skyline`, `activity`, `achievements`, `repo`, `rhythm-dial`, `pinned-ledger`, `almanac`, `constellation`, `banner`.

## Outputs

| Output | Description |
| --- | --- |
| `files-written` | Number of SVGs written |

Calendar cards preserve missing dates as unavailable. Almanac reports only year-specific contribution metrics; PR and issue counters and repository lists distinguish unavailable data from verified zero.
