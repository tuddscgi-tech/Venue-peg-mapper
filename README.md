# Fishing Venue Mapper — Phase 2 Depth Points

Complete GitHub Pages project with the first rebuilt depth-survey component.

## Publish
1. Extract the ZIP.
2. Upload all files in this folder to the root of your GitHub repository.
3. Commit the changes.
4. In GitHub Settings → Pages, deploy from `main` and `/ (root)`.

## Depth points — Phase 2
- Toggle **Add depth points** on.
- Click anywhere on the peg photograph and enter the measurement in feet.
- Select a point in the list to highlight it.
- **Edit selected depth** changes its value.
- Click and drag a selected point on the photo to move it.
- **Delete selected depth** removes it.
- Points are saved per peg and included in JSON/ZIP venue exports.

This phase does not generate a gradient yet.


Phase 2 adds an optional IDW-interpolated depth gradient. Enable the Depth gradient layer. If Water surface polygons exist, the gradient is masked to those polygons; if none exist, it renders over the full image. The gradient is an authoring visualization.


Build version: **0.3.1**. This build adds a visible build badge and a dedicated Depth Gradient ON/OFF button.
